from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database import Base, get_engine
from app import models  # noqa: F401 — register ORM models
from app.routers import admin, auth, automation, billing, blog, contact, jobs, local_files, screening, internal, workspace

logger = logging.getLogger("hireai")
settings = get_settings()


def _ensure_candidate_storage_columns() -> None:
    statements = [
        "ALTER TABLE candidates ADD COLUMN IF NOT EXISTS file_path TEXT",
        "ALTER TABLE candidates ADD COLUMN IF NOT EXISTS resume_url TEXT",
        "ALTER TABLE candidates ADD COLUMN IF NOT EXISTS skills JSONB",
        "ALTER TABLE candidates ADD COLUMN IF NOT EXISTS education JSONB",
        "ALTER TABLE candidates ADD COLUMN IF NOT EXISTS experience_history JSONB",
        'ALTER TABLE "Screened profile_Multitenent Profile screening" ADD COLUMN IF NOT EXISTS human_evaluation TEXT',
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS city VARCHAR(120)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS country VARCHAR(120)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS plan VARCHAR(60) NOT NULL DEFAULT 'Free'",
        "ALTER TABLE users ALTER COLUMN plan SET DEFAULT 'Free'",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_status VARCHAR(30) NOT NULL DEFAULT 'Active'",
    ]
    with get_engine().begin() as conn:
        for sql in statements:
            try:
                conn.execute(text(sql))
            except Exception:
                pass


def _ensure_user_tour_column() -> None:
    """Adds users.tour_completed to an existing database. Accounts that already exist get TRUE (they have been using the
    app, so they are not first-time users); new sign-ups are inserted with FALSE by the model. Works on Postgres and SQLite."""
    engine = get_engine()
    if any(c["name"] == "tour_completed" for c in inspect(engine).get_columns("users")):
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE users ADD COLUMN tour_completed BOOLEAN NOT NULL DEFAULT TRUE"))


def _ensure_user_verification_columns() -> None:
    """Adds the email-verification columns to an existing users table. Accounts that already exist get email_verified = TRUE
    (they have been signing in, so they must not be locked out); new sign-ups are inserted with FALSE by the model."""
    engine = get_engine()
    have = {c["name"] for c in inspect(engine).get_columns("users")}
    with engine.begin() as conn:
        if "email_verified" not in have:
            conn.execute(text("ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT TRUE"))
        for col, kind in (
            ("email_verification_token_hash", "VARCHAR(64)"),
            ("email_verification_expires_at", "TIMESTAMP"),
            ("email_verification_sent_at", "TIMESTAMP"),
        ):
            if col not in have:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {col} {kind}"))


def _ensure_user_workspace_columns() -> None:
    """Adds users.owner_id and users.role to an existing database. Every existing account is its own workspace owner
    (owner_id stays NULL) and an Admin. Works on Postgres and SQLite."""
    engine = get_engine()
    have = {c["name"] for c in inspect(engine).get_columns("users")}
    with engine.begin() as conn:
        if "owner_id" not in have:
            conn.execute(text("ALTER TABLE users ADD COLUMN owner_id VARCHAR(36)"))
        if "role" not in have:
            conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'Admin'"))


def _ensure_user_admin_column() -> None:
    """Adds users.is_super_admin to an existing database. Everyone already registered gets FALSE: nobody becomes an admin by upgrade.
    Works on Postgres and SQLite."""
    engine = get_engine()
    if any(c["name"] == "is_super_admin" for c in inspect(engine).get_columns("users")):
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE users ADD COLUMN is_super_admin BOOLEAN NOT NULL DEFAULT FALSE"))


def _ensure_session_columns() -> None:
    """Adds user_sessions.browser and .os to a table created before they existed, and fills them for the rows already there from
    the stored "Browser on OS" label (information that was recorded at login; nothing is guessed). Works on Postgres and SQLite."""
    engine = get_engine()
    names = {c["name"] for c in inspect(engine).get_columns("user_sessions")}
    with engine.begin() as conn:
        for col in ("browser", "os"):
            if col not in names:
                conn.execute(text(f"ALTER TABLE user_sessions ADD COLUMN {col} VARCHAR(40)"))
        rows = conn.execute(text("SELECT id, device FROM user_sessions WHERE browser IS NULL AND os IS NULL AND device IS NOT NULL")).all()
        for sid, device in rows:
            if " on " in device:
                browser, system = device.split(" on ", 1)
            elif device == "Unknown device":
                browser, system = None, None
            else:
                browser, system = device, None
            conn.execute(text("UPDATE user_sessions SET browser = :b, os = :o WHERE id = :i"), {"b": browser, "o": system, "i": sid})


def _ensure_blog_columns() -> None:
    """Adds the blog_posts columns that a table created before them does not have. An empty meta title or description means: use the
    post's own title and first lines. Works on Postgres and SQLite."""
    engine = get_engine()
    have = {c["name"] for c in inspect(engine).get_columns("blog_posts")}
    with engine.begin() as conn:
        for col, kind in (("meta_title", "VARCHAR(200) NOT NULL DEFAULT ''"), ("meta_description", "VARCHAR(300) NOT NULL DEFAULT ''"), ("faqs", "JSON NOT NULL DEFAULT '[]'"),
                          ("faqs_title", "VARCHAR(200) NOT NULL DEFAULT ''")):
            if col not in have:
                conn.execute(text(f"ALTER TABLE blog_posts ADD COLUMN {col} {kind}"))


def _init_db() -> None:
    Base.metadata.create_all(bind=get_engine())
    _ensure_user_tour_column()
    _ensure_user_admin_column()
    _ensure_session_columns()
    _ensure_user_verification_columns()
    _ensure_user_workspace_columns()
    _ensure_candidate_storage_columns()
    _ensure_blog_columns()
    from app.rag import store

    store.ensure_tables()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        _init_db()
        blog.sync_pages()
    except Exception:
        logger.exception("Database init failed at startup")
    from app.emailer import smtp_status

    st = smtp_status()  # safe summary: never contains the password
    logger.info(
        "SMTP %s (host=%s port=%s secure=%s user=%s password=%s, env file %s %s)",
        "configured" if st["configured"] else "NOT configured", st["smtp_host"], st["smtp_port"], st["smtp_secure"],
        st["smtp_user"], st["smtp_password"], st["env_file"], "found" if st["env_file_found"] else "NOT FOUND",
    )
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="HireAI Dashboard API — Auth, Jobs, RAG resume screening",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_request: Request, exc: SQLAlchemyError):
    logger.exception("Database error: %s", exc)
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Database unavailable. Check DATABASE_URL on Vercel "
            "(must be postgresql://... from Supabase, not an https:// URL).",
            "error": str(exc.__class__.__name__),
        },
    )


app.include_router(auth.router)
app.include_router(billing.router)
app.include_router(workspace.router)
app.include_router(automation.router)
app.include_router(jobs.router)
app.include_router(screening.router)
app.include_router(internal.router)
app.include_router(contact.router)
app.include_router(local_files.router)
app.include_router(admin.router)
app.include_router(blog.router)
app.include_router(blog.admin_router)


@app.get("/")
def root():
    return {
        "app": settings.app_name,
        "status": "ok",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    db_ok = False
    db_error = None
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        db_error = str(exc)[:300]
    return {
        "status": "healthy" if db_ok else "degraded",
        "database": "ok" if db_ok else "error",
        "database_error": db_error,
    }
