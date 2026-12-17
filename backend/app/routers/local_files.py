"""Serves resumes saved by the development-only local storage. Links are signed and expire, like Space presigned URLs."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app import storage

router = APIRouter(prefix="/api", tags=["local-files"])


@router.get("/local-files/{key:path}")
def local_file(key: str, exp: int = 0, sig: str = ""):
    try:
        if not storage.is_local():
            raise HTTPException(status_code=404, detail="Not found")
        if not storage.verify_local_signature(key, exp, sig):
            raise HTTPException(status_code=403, detail="This link is invalid or has expired")
        data = storage.read_local(key)
    except storage.StorageError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(content=data, media_type=storage.guess_mime(key), headers={"Cache-Control": "private, no-store"})
