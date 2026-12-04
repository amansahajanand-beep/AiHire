from __future__ import annotations

import logging
import os
from functools import lru_cache
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings

logger = logging.getLogger("hireai.db")


class Base(DeclarativeBase):
    pass


def _normalize_database_url(url: str) -> str:
    raw = (url or "").strip().strip('"').strip("'")
    if raw.upper().startswith("DATABASE_URL="):
        raw = raw.split("=", 1)[1].strip().strip('"').strip("'")
    if not raw:
        return _normalize_sqlite_url("sqlite:///./hireai.db")
    lower = raw.lower()
    if lower.startswith("http://") or lower.startswith("https://"):
        raise ValueError(
            "DATABASE_URL must be a Postgres URI (postgresql://...), not an https:// URL"
        )
    # SQLAlchemy 2.1 defaults bare postgresql:// to psycopg (v3); only psycopg2 is installed.
    for prefix in ("postgres://", "postgresql://"):
        if raw.startswith(prefix):
            raw = "postgresql+psycopg2://" + raw[len(prefix) :]
            break
    if lower.startswith("sqlite:///"):
        raw = _normalize_sqlite_url(raw)
    return raw


# backend/ (this file lives in backend/app/). Relative SQLite paths resolve against it, not the shell's cwd.
BACKEND_DIR = Path(__file__).resolve().parent.parent
_SQLITE_PREFIX = "sqlite:///"


def _is_serverless() -> bool:
    # Serverless hosts (Vercel, AWS Lambda) have a read-only app directory; only /tmp is writable there.
    return bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))


def _normalize_sqlite_url(url: str) -> str:
    """Turn a relative file URL (sqlite:///./hireai.db) into an absolute one.

    Locally that is <backend>/hireai.db (works on Windows, macOS and Linux); on serverless hosts it is /tmp.
    Absolute paths, in-memory databases and URL query strings are left as given.
    """
    rest = url[len(_SQLITE_PREFIX) :]
    path_part, sep, query = rest.partition("?")
    if not path_part or path_part.startswith(":memory:") or "mode=memory" in query:
        return url
    if path_part.startswith("/") or Path(path_part).is_absolute():
        return url
    base = Path("/tmp") if _is_serverless() else BACKEND_DIR
    return _SQLITE_PREFIX + (base / path_part).as_posix() + sep + query


def _ensure_sqlite_parent_dir(database_url: str) -> None:
    """Create the folder of a file-based SQLite database if it does not exist yet (never touches the file)."""
    try:
        parsed = make_url(database_url)
    except Exception:
        return
    db = parsed.database
    if parsed.get_backend_name() != "sqlite" or not db or db.startswith(":memory:") or parsed.query.get("mode") == "memory":
        return
    Path(db).parent.mkdir(parents=True, exist_ok=True)


def _resolve_database_url() -> str:
    settings = get_settings()
    for candidate in (
        settings.database_url,
        os.getenv("DATABASE_URL", ""),
        os.getenv("POSTGRES_URL", ""),
    ):
        if candidate and str(candidate).strip():
            return _normalize_database_url(str(candidate))
    return _normalize_database_url("")


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    database_url = _resolve_database_url()
    connect_args: dict = {}
    kwargs: dict = {"pool_pre_ping": True}
    if database_url.startswith("sqlite"):
        _ensure_sqlite_parent_dir(database_url)
        connect_args["check_same_thread"] = False
    else:
        kwargs["poolclass"] = NullPool
        connect_args["connect_timeout"] = 15
    logger.info("DB engine ready")
    return create_engine(database_url, connect_args=connect_args, **kwargs)


@lru_cache(maxsize=1)
def _session_factory():
    return sessionmaker(autocommit=False, autoflush=False, bind=get_engine())


class _EngineProxy:
    def __getattr__(self, name):
        return getattr(get_engine(), name)

    def begin(self):
        return get_engine().begin()

    def connect(self):
        return get_engine().connect()


engine = _EngineProxy()


def SessionLocal():
    return _session_factory()()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
