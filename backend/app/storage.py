"""DigitalOcean Spaces (S3-compatible) storage helper for resume uploads."""

from __future__ import annotations

import re
import uuid
from functools import lru_cache
from urllib.parse import urlsplit, unquote

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.config import get_settings
from app.cache import signed_url_get, signed_url_set

# SigV4 presigned URLs are valid for at most 7 days. They are re-minted on every read (refresh_resume_url).
_MAX_PRESIGN_SECONDS = 60 * 60 * 24 * 7


class StorageError(RuntimeError):
    pass


@lru_cache
def _resolve() -> tuple[str, str, str]:
    """(endpoint, region, bucket). SPACES_ENDPOINT may be the regional URL or the Space's own URL
    (https://<space>.<region>.digitaloceanspaces.com); the region and Space name are read from it when needed."""
    s = get_settings()
    bucket = s.spaces_bucket.strip()
    region = s.spaces_region.strip() or "blr1"
    raw = s.spaces_endpoint.strip()
    if not raw:
        return f"https://{region}.digitaloceanspaces.com", region, bucket

    parts = urlsplit(raw if "//" in raw else f"https://{raw}")
    labels = (parts.hostname or "").split(".")
    if labels[-2:] == ["digitaloceanspaces", "com"] and len(labels) >= 3:
        region = labels[-3]
        if len(labels) >= 4:  # the Space name is part of the host: remember it, then strip it
            bucket = bucket or labels[0]
            labels = labels[-3:]
    return f"{parts.scheme or 'https'}://{'.'.join(labels)}", region, bucket


def _bucket() -> str:
    return _resolve()[2]


@lru_cache
def _client():
    s = get_settings()
    endpoint, region, bucket = _resolve()
    if not (s.spaces_key and s.spaces_secret and bucket):
        raise StorageError(
            "Resume storage is not configured. Set SPACES_KEY, SPACES_SECRET and SPACES_ENDPOINT "
            "(or SPACES_BUCKET + SPACES_REGION) in backend/.env"
        )
    return boto3.client(
        "s3",
        region_name=region,
        endpoint_url=endpoint,
        aws_access_key_id=s.spaces_key,
        aws_secret_access_key=s.spaces_secret,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "virtual"},
            connect_timeout=10,
            read_timeout=60,
            retries={"max_attempts": 3, "mode": "standard"},
        ),
    )


def _safe_filename(filename: str) -> str:
    name = filename.strip().replace("\\", "_").replace("/", "_")
    name = re.sub(r"[^\w.\- ()+]+", "_", name, flags=re.UNICODE)
    return name[:180] or "resume.pdf"


def build_object_path(client_id: str, job_code: str, candidate_id: str, filename: str) -> str:
    safe = _safe_filename(filename)
    return f"{client_id}/{job_code}/{candidate_id}_{safe}"


def normalize_object_path(object_path: str | None) -> str | None:
    """
    Turn stored paths/URLs into a bucket-relative object key.

    Handles: a duplicated bucket-name folder (bucket/file.pdf) and full URLs pasted into file_path / resume_url
    (presigned Spaces URLs carry the key in their path).
    """
    if not object_path:
        return None
    path = str(object_path).strip()
    if not path:
        return None

    if path.startswith("http"):
        path = unquote(urlsplit(path).path)

    path = path.lstrip("/")
    bucket = _bucket().strip("/")
    prefix = f"{bucket}/"
    while bucket and path.startswith(prefix):
        path = path[len(prefix):]
    return path or None


def _guess_mime(filename: str) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        return "application/pdf"
    if lower.endswith(".doc"):
        return "application/msword"
    if lower.endswith(".docx"):
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    return "application/octet-stream"


def upload_resume_bytes(
    *,
    content: bytes,
    filename: str,
    client_id: str,
    job_code: str,
    candidate_id: str,
    content_type: str | None = None,
) -> dict[str, str]:
    """
    Upload a resume to the private Space.
    Returns {file_path, resume_url, bucket}; resume_url is a presigned (expiring) link.
    """
    bucket = _bucket()
    object_path = build_object_path(client_id, job_code, candidate_id, filename)
    try:
        _client().put_object(
            Bucket=bucket,
            Key=object_path,
            Body=content,
            ContentType=content_type or _guess_mime(filename),
            ACL="private",
        )
    except (ClientError, BotoCoreError) as exc:
        raise StorageError(f"Resume upload failed: {exc}") from exc

    resume_url = create_signed_url(object_path)
    if not resume_url:
        raise StorageError("Resume uploaded but a download link could not be created")
    return {"bucket": bucket, "file_path": object_path, "resume_url": resume_url}


def create_signed_url(object_path: str, expires_in: int = _MAX_PRESIGN_SECONDS) -> str | None:
    key = normalize_object_path(object_path)
    if not key:
        return None
    try:
        return _client().generate_presigned_url(
            "get_object",
            Params={"Bucket": _bucket(), "Key": key},
            ExpiresIn=min(expires_in, _MAX_PRESIGN_SECONDS),
        )
    except Exception:  # noqa: BLE001 — a missing config or client error just means "no link"
        return None


def refresh_resume_url(file_path: str | None, current_url: str | None = None) -> str | None:
    """A fresh presigned URL for the stored resume (cached briefly), or None if it can't be built."""
    for raw in (file_path, current_url):
        key = normalize_object_path(raw)
        if not key:
            continue
        cached = signed_url_get(key)
        if cached:
            return cached
        signed = create_signed_url(key)
        if signed:
            signed_url_set(key, signed)
            return signed
    return None


def new_upload_id() -> str:
    return str(uuid.uuid4())


def download_resume_bytes(file_path: str) -> bytes:
    """Fetch a stored resume from the Space (used by the screening worker)."""
    key = normalize_object_path(file_path)
    if not key:
        raise StorageError(f"Unusable resume path: {file_path!r}")
    try:
        obj = _client().get_object(Bucket=_bucket(), Key=key)
        return obj["Body"].read()
    except (ClientError, BotoCoreError) as exc:
        raise StorageError(f"Resume download failed: {exc}") from exc
