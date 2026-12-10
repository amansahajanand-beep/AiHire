import logging
import smtplib
from email.message import EmailMessage

from app.config import get_settings

logger = logging.getLogger("hireai.email")


def send_password_reset_email(to_email: str, name: str, reset_url: str) -> None:
    """Sends the reset link via SMTP. Without SMTP_HOST (local dev) the link is only logged."""
    s = get_settings()
    if not s.smtp_host:
        logger.warning("SMTP not configured; password reset link for %s: %s", to_email, reset_url)
        return

    msg = EmailMessage()
    msg["Subject"] = "Reset your HireAI password"
    msg["From"] = s.smtp_from or s.smtp_user
    msg["To"] = to_email
    msg.set_content(
        f"Hi {name},\n\nWe received a request to reset your HireAI password. "
        f"Use the link below within {s.password_reset_expire_minutes} minutes:\n\n{reset_url}\n\n"
        "If you didn't request this, you can ignore this email; your password won't change.\n"
    )
    try:
        if s.smtp_port == 465:
            server = smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=15)
        else:
            server = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15)
            server.starttls()
        with server:
            if s.smtp_user:
                server.login(s.smtp_user, s.smtp_password)
            server.send_message(msg)
    except Exception:
        logger.exception("Failed to send password reset email to %s", to_email)


def _smtp_connection(s):
    """Opens the SMTP connection from the settings: SMTP_SECURE=true -> implicit TLS, otherwise STARTTLS (Gmail: port 587)."""
    if s.smtp_secure or s.smtp_port == 465:
        return smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=15)
    server = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15)
    server.starttls()
    return server


def _verification_html(name: str, verify_url: str, hours: int) -> str:
    from html import escape

    n, u = escape(name or "there"), escape(verify_url, quote=True)
    return f"""<!doctype html><html><body style="margin:0;padding:0;background:#f4f2fe;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fe;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e3defb;border-radius:16px">
<tr><td style="padding:28px 32px 8px"><span style="font-size:24px;font-weight:700;color:#6b47e6;letter-spacing:-0.5px">HireScop</span></td></tr>
<tr><td style="padding:8px 32px 0"><h1 style="margin:0;font-size:22px;line-height:1.3">Verify your email address</h1></td></tr>
<tr><td style="padding:14px 32px 0;font-size:15px;line-height:1.6;color:#334155">Hi {n},<br><br>Thanks for creating your HireScop account. Please confirm that this is your email address so we can activate your account.</td></tr>
<tr><td style="padding:24px 32px" align="left"><a href="{u}" style="display:inline-block;background:#6b47e6;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:10px">Verify Email Address</a></td></tr>
<tr><td style="padding:0 32px;font-size:13px;line-height:1.6;color:#64748b">Or copy this link into your browser:<br><a href="{u}" style="color:#6b47e6;word-break:break-all">{u}</a></td></tr>
<tr><td style="padding:16px 32px 0;font-size:13px;line-height:1.6;color:#64748b">This link expires in {hours} hours and can be used only once. If you didn&#39;t create this account, you can safely ignore this email.</td></tr>
<tr><td style="padding:24px 32px 28px;border-top:1px solid #eee9fd;margin-top:20px;font-size:12px;color:#94a3b8">&copy; HireScop &middot; AI Recruitment Software</td></tr>
</table></td></tr></table></body></html>"""


def send_verification_email(to_email: str, name: str, verify_url: str) -> bool:
    """Sends the account-verification email through SMTP and returns True only when the SMTP server accepted it.
    The link carries the secret token, so it is never logged. Without SMTP_HOST nothing can be sent: returns False."""
    s = get_settings()
    if not s.smtp_host:
        logger.warning("SMTP is not configured (SMTP_HOST empty): verification email for %s was NOT sent", to_email)
        return False

    hours = s.email_verification_expire_hours
    msg = EmailMessage()
    msg["Subject"] = "Verify your HireScop email address"
    msg["From"] = s.smtp_from_email or s.smtp_from or s.smtp_user
    msg["To"] = to_email
    msg.set_content(
        f"Hi {name or 'there'},\n\nThanks for creating your HireScop account. Please verify your email address by opening "
        f"the link below. It expires in {hours} hours and can be used only once.\n\n{verify_url}\n\n"
        "If you didn't create this account, you can ignore this email.\n\nHireScop"
    )
    msg.add_alternative(_verification_html(name, verify_url, hours), subtype="html")
    try:
        server = _smtp_connection(s)
        with server:
            if s.smtp_user:
                server.login(s.smtp_user, s.smtp_password)
            refused = server.send_message(msg)
        return not refused
    except Exception as exc:
        logger.error("Failed to send verification email to %s (%s)", to_email, type(exc).__name__)
        return False


def smtp_status() -> dict:
    """Safe SMTP diagnostic: says what is configured without ever returning the password or the full sender/user address."""
    import os

    from app.config import ENV_FILE

    s = get_settings()

    def mask(addr: str) -> str:
        if "@" not in addr:
            return "set" if addr else "missing"
        local, _, domain = addr.rpartition("@")
        return f"{local[:2]}***@{domain.rstrip('> ')}"

    shadowed = [k for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_SECURE", "SMTP_FROM_EMAIL")
                if k in os.environ and not os.environ[k].strip()]
    return {
        "env_file": str(ENV_FILE),
        "env_file_found": ENV_FILE.is_file(),
        "smtp_host": s.smtp_host or "missing",
        "smtp_port": s.smtp_port,
        "smtp_secure": s.smtp_secure,
        "smtp_user": mask(s.smtp_user),
        "smtp_password": "set" if s.smtp_password else "missing",
        "smtp_from_email": mask(s.smtp_from_email or s.smtp_from or s.smtp_user),
        "frontend_url": s.frontend_url,
        "empty_os_env_vars_overriding_file": shadowed,
        "configured": bool(s.smtp_host and s.smtp_user and s.smtp_password),
    }


if __name__ == "__main__":  # python -m app.emailer  ->  prints the diagnostic (no secrets)
    import json

    print(json.dumps(smtp_status(), indent=2))

