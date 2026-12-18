from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Always backend/.env, whatever directory the server is started from (a relative ".env" would follow the terminal's cwd).
ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    app_name: str = "HireAI Dashboard API"
    app_env: str = "development"
    secret_key: str = "hireai-dev-secret"
    access_token_expire_minutes: int = 60 * 24
    database_url: str = "sqlite:///./hireai.db"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "https://ai-hire-theta.vercel.app,https://ai-hire-9or8.vercel.app"
    )
    # DigitalOcean Spaces (S3-compatible) for resume files. Keep the Space private.
    # Development only: STORAGE_BACKEND=local keeps resumes on disk under LOCAL_STORAGE_DIR (default backend/local_storage) instead
    # of in the Space. It is never chosen automatically and is refused when APP_ENV=production.
    storage_backend: str = ""
    local_storage_dir: str = "local_storage"
    spaces_key: str = ""
    spaces_secret: str = ""
    spaces_bucket: str = ""
    spaces_region: str = "blr1"
    spaces_endpoint: str = ""  # default: https://<region>.digitaloceanspaces.com
    # Local testing only: lets POST /api/billing/test-purchase activate a plan and issue an invoice without a payment.
    allow_test_purchases: bool = False
    # RAG screening: resumes are scored by vector similarity (Gemini embeddings + pgvector).
    gemini_api_key: str = ""
    gemini_embed_model: str = "gemini-embedding-001"
    gemini_chat_model: str = "gemini-3.1-flash-lite"
    embed_dim: int = 768
    # Upstash QStash: delivers one message per resume to POST {backend_public_url}/api/internal/screen-resume.
    backend_public_url: str = ""
    qstash_url: str = "https://qstash.upstash.io"
    qstash_token: str = ""
    qstash_current_signing_key: str = ""
    qstash_next_signing_key: str = ""
    # Redis (Upstash) cache. Empty REDIS_URL or CACHE_ENABLED=false turns caching off.
    redis_url: str = ""
    cache_enabled: bool = True
    cache_ttl_dashboard: int = 45
    cache_ttl_signed_url: int = 3600
    redis_key_prefix: str = "aihire:"

    # Where the React app is served; used to build links in emails (and checkout returns).
    frontend_url: str = "http://localhost:5173"
    workspace_invite_expire_days: int = 7
    # Outgoing email (password reset). Leave SMTP_HOST empty in dev: the reset link is logged instead.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    password_reset_expire_minutes: int = 30
    # SMTP_SECURE=true means implicit TLS (port 465); false (default) means STARTTLS on port 587, the Gmail setup.
    # SMTP_FROM_EMAIL is the sender of verification emails (falls back to SMTP_FROM, then SMTP_USER).
    smtp_secure: bool = False
    smtp_from_email: str = ""
    # Inbox that receives Contact-form messages. No default: while empty, POST /api/contact answers 503 and sends nothing.
    contact_to_email: str = ""
    # Email verification for new sign-ups: link lifetime, and the minimum gap between two sends to the same address.
    email_verification_expire_hours: int = 24
    email_verification_resend_seconds: int = 60

    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
