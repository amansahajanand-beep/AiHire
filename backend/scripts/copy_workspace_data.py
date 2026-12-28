"""Copy jobs and screening data between two owner workspaces in local development."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import sqlite3
import uuid
from pathlib import Path

from sqlalchemy import func, inspect as sa_inspect, text

from app import storage
from app.config import get_settings
from app.database import SessionLocal, _resolve_database_url
from app.models import Candidate, Job, ScreenedProfile, User


def _stable_id(destination_id: str, kind: str, source_id: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"hirescop-copy:{destination_id}:{kind}:{source_id}"))


def _normalized_uuid(value: str) -> str:
    return str(uuid.UUID(str(value)))


def _row_values(row) -> dict:
    mapper = sa_inspect(type(row))
    return {attribute.key: getattr(row, attribute.key) for attribute in mapper.column_attrs}


def _workspace_user(db, email: str) -> User:
    user = db.query(User).filter(func.lower(User.email) == email.lower()).one_or_none()
    if user is None:
        raise ValueError(f"Workspace account was not found: {email}")
    if user.owner_id:
        raise ValueError(f"Account is not a workspace owner: {email}")
    return user


def _job_code(db, destination_id: str, source_job: Job, target_job_id: str) -> str:
    existing = db.get(Job, target_job_id)
    if existing is not None:
        if existing.user_id != destination_id:
            raise ValueError("A deterministic copied job ID is already owned by another workspace.")
        return existing.job_code

    attempt = 0
    while True:
        seed = f"{destination_id}:{source_job.id}:{attempt}".encode()
        code = f"JOB-{hashlib.sha256(seed).hexdigest()[:6].upper()}"
        collision = db.query(Job.id).filter(Job.job_code == code).scalar()
        if collision is None or collision == target_job_id:
            return code
        attempt += 1


def _local_file_key(raw: str | None) -> str:
    key = storage.normalize_object_path(raw)
    if not key:
        raise ValueError("A source resume has no usable local storage key.")
    return key


def _copy_file(source_key: str, destination_key: str, created_files: list[Path]) -> int:
    source_bytes = storage.read_local(source_key)
    target_path = storage._local_path(destination_key)
    if target_path.exists():
        if not target_path.is_file() or target_path.read_bytes() != source_bytes:
            raise FileExistsError(f"Destination resume already exists with different contents: {destination_key}")
        return 0

    target_path.parent.mkdir(parents=True, exist_ok=True)
    created_files.append(target_path)
    try:
        with target_path.open("xb") as target:
            target.write(source_bytes)
    except FileExistsError:
        if target_path.read_bytes() != source_bytes:
            raise
        created_files.remove(target_path)
        return 0
    return len(source_bytes)


def _remove_created_files(paths: list[Path]) -> None:
    root = storage._local_root()
    for path in reversed(paths):
        path.unlink(missing_ok=True)
        parent = path.parent
        while parent != root and root in parent.parents and parent.exists():
            try:
                parent.rmdir()
            except OSError:
                break
            parent = parent.parent


def _load_source(db, source_email: str):
    source = _workspace_user(db, source_email)
    jobs = db.query(Job).filter(Job.user_id == source.id).order_by(Job.id).all()
    candidates = db.query(Candidate).filter(Candidate.user_id == source.id).order_by(Candidate.id).all()
    profiles = (
        db.query(ScreenedProfile)
        .filter(ScreenedProfile.client_id == source.client_id)
        .order_by(ScreenedProfile.row_id)
        .all()
    )
    return source, jobs, candidates, profiles


def _validate_source(source: User, jobs: list[Job], candidates: list[Candidate], profiles: list[ScreenedProfile]) -> dict:
    job_by_id = {job.id: job for job in jobs}
    profile_by_id = {_normalized_uuid(profile.row_id): profile for profile in profiles}
    candidate_by_profile: dict[str, Candidate] = {}
    source_file_keys: dict[str, str] = {}

    if len(profile_by_id) != len(profiles):
        raise ValueError("Source contains duplicate screening profile IDs.")
    for candidate in candidates:
        if candidate.job_id not in job_by_id or candidate.client_id != source.client_id:
            raise ValueError(f"Candidate {candidate.id} is not associated with a source workspace job.")
        raw_result = candidate.raw_result if isinstance(candidate.raw_result, dict) else {}
        profile_ref = raw_result.get("profile_row_id")
        if not profile_ref:
            raise ValueError(f"Candidate {candidate.id} has no screening profile reference.")
        profile_id = _normalized_uuid(profile_ref)
        if profile_id not in profile_by_id or profile_id in candidate_by_profile:
            raise ValueError(f"Candidate {candidate.id} has a missing or duplicate screening profile reference.")
        candidate_by_profile[profile_id] = candidate
        profile = profile_by_id[profile_id]
        if profile.job_code != job_by_id[candidate.job_id].job_code or profile.client_id != source.client_id:
            raise ValueError(f"Candidate {candidate.id} and its screening profile disagree on workspace/job.")
        source_key = _local_file_key(candidate.file_path)
        if _local_file_key(profile.file_path) != source_key:
            raise ValueError(f"Candidate {candidate.id} and its screening profile disagree on resume path.")
        source_file_keys[candidate.id] = source_key

    if set(candidate_by_profile) != set(profile_by_id):
        raise ValueError("Some source screening profiles do not map to exactly one candidate.")
    return {
        "job_by_id": job_by_id,
        "profile_by_id": profile_by_id,
        "candidate_by_profile": candidate_by_profile,
        "source_file_keys": source_file_keys,
    }


def _table_count(db, table: str, column: str, value: str) -> int:
    return db.execute(text(f"SELECT count(*) FROM {table} WHERE {column} = :value"), {"value": value}).scalar_one()


def _report(db, source: User, destination: User, jobs: list[Job], candidates: list[Candidate], profiles: list[ScreenedProfile]) -> dict:
    validated = _validate_source(source, jobs, candidates, profiles)
    tables = set(sa_inspect(db.get_bind()).get_table_names())
    required = {"job_chunks", "job_profiles", "resume_chunks", "resume_profiles"}
    if not required.issubset(tables):
        raise ValueError("Required RAG tables are missing; refusing to copy a partial workspace.")

    job_ids = [job.id for job in jobs]
    candidate_ids = [candidate.id for candidate in candidates]
    job_chunks = 0
    job_profiles = 0
    resume_chunks = 0
    if job_ids:
        params = {f"id{i}": value for i, value in enumerate(job_ids)}
        in_clause = ", ".join(f":{key}" for key in params)
        job_chunks = db.execute(text(f"SELECT count(*) FROM job_chunks WHERE job_id IN ({in_clause})"), params).scalar_one()
        job_profiles = db.execute(text(f"SELECT count(*) FROM job_profiles WHERE job_id IN ({in_clause})"), params).scalar_one()
    if candidate_ids:
        params = {f"id{i}": value for i, value in enumerate(candidate_ids)}
        in_clause = ", ".join(f":{key}" for key in params)
        resume_chunks = db.execute(text(f"SELECT count(*) FROM resume_chunks WHERE candidate_id IN ({in_clause})"), params).scalar_one()
    resume_profiles = _table_count(db, "resume_profiles", "client_id", source.client_id)
    file_bytes = 0
    for key in validated["source_file_keys"].values():
        file_bytes += len(storage.read_local(key))

    hashes = {
        row[0]
        for row in db.execute(text("SELECT content_hash FROM resume_profiles WHERE client_id = :cid"), {"cid": source.client_id})
    }
    destination_hashes = {
        row[0]
        for row in db.execute(text("SELECT content_hash FROM resume_profiles WHERE client_id = :cid"), {"cid": destination.client_id})
    }
    return {
        "jobs": len(jobs),
        "candidates": len(candidates),
        "profiles": len(profiles),
        "resume_files": len(validated["source_file_keys"]),
        "resume_file_bytes": file_bytes,
        "job_chunks": job_chunks,
        "job_profiles": job_profiles,
        "resume_chunks": resume_chunks,
        "resume_profiles": resume_profiles,
        "resume_profiles_to_add": len(hashes - destination_hashes),
        "resume_profiles_already_present": len(hashes & destination_hashes),
    }


def _backup_database(database_path: Path, backup_path: Path) -> None:
    if backup_path.exists():
        raise FileExistsError(f"Backup path already exists: {backup_path}")
    backup_path.parent.mkdir(parents=True, exist_ok=True)
    source = sqlite3.connect(str(database_path))
    backup = sqlite3.connect(str(backup_path))
    try:
        source.backup(backup)
        result = backup.execute("PRAGMA integrity_check").fetchone()[0]
        if result != "ok":
            raise RuntimeError(f"Database backup integrity check failed: {result}")
    except Exception:
        backup.close()
        backup_path.unlink(missing_ok=True)
        raise
    finally:
        source.close()
        if backup:
            backup.close()


def _clone_workspace(db, source: User, destination: User, jobs: list[Job], candidates: list[Candidate],
                     profiles: list[ScreenedProfile], created_files: list[Path]) -> dict:
    validated = _validate_source(source, jobs, candidates, profiles)
    job_by_id = validated["job_by_id"]
    profile_by_id = validated["profile_by_id"]
    candidate_by_profile = validated["candidate_by_profile"]

    job_id_map = {job.id: _stable_id(destination.id, "job", job.id) for job in jobs}
    candidate_id_map = {candidate.id: _stable_id(destination.id, "candidate", candidate.id) for candidate in candidates}
    profile_id_map = {
        source_profile_id: _stable_id(destination.id, "profile", source_profile_id)
        for source_profile_id in profile_by_id
    }
    job_code_map = {
        job.id: _job_code(db, destination.id, job, job_id_map[job.id])
        for job in jobs
    }

    existing_jobs = {row.id: row for row in db.query(Job).filter(Job.id.in_(job_id_map.values())).all()}
    existing_candidates = {
        row.id: row for row in db.query(Candidate).filter(Candidate.id.in_(candidate_id_map.values())).all()
    }
    existing_profiles = {
        _normalized_uuid(row.row_id): row
        for row in db.query(ScreenedProfile).filter(
            ScreenedProfile.row_id.in_([profile_id_map[key] for key in profile_id_map])
        ).all()
    }
    for source_job in jobs:
        existing = existing_jobs.get(job_id_map[source_job.id])
        if existing and (existing.user_id != destination.id or existing.client_id != destination.client_id):
            raise ValueError("A deterministic copied job ID belongs to an unexpected destination record.")
    for source_candidate in candidates:
        existing = existing_candidates.get(candidate_id_map[source_candidate.id])
        if existing and (
            existing.user_id != destination.id
            or existing.client_id != destination.client_id
            or existing.job_id != job_id_map[source_candidate.job_id]
        ):
            raise ValueError("A deterministic copied candidate ID belongs to an unexpected destination record.")

    new_jobs = 0
    new_candidates = 0
    new_profiles = 0
    new_job_chunks = 0
    new_job_profiles = 0
    new_resume_chunks = 0
    new_resume_profiles = 0
    new_resume_files = 0
    new_resume_file_bytes = 0

    try:
        for source_job in jobs:
            target_id = job_id_map[source_job.id]
            if target_id in existing_jobs:
                continue
            values = _row_values(source_job)
            values.update(id=target_id, user_id=destination.id, client_id=destination.client_id,
                          job_code=job_code_map[source_job.id])
            db.add(Job(**values))
            new_jobs += 1

        db.flush()
        target_files: dict[str, tuple[str, str]] = {}
        for source_candidate in candidates:
            target_candidate_id = candidate_id_map[source_candidate.id]
            target_job_code = job_code_map[source_candidate.job_id]
            target_key = storage.build_object_path(
                destination.client_id, target_job_code, target_candidate_id,
                source_candidate.resume_filename or Path(validated["source_file_keys"][source_candidate.id]).name,
            )
            target_url = storage.create_signed_url(target_key)
            if not target_url:
                raise RuntimeError(f"Could not create a destination resume URL for candidate {source_candidate.id}.")
            target_files[source_candidate.id] = (target_key, target_url)

            existing = existing_candidates.get(target_candidate_id)
            if existing is not None:
                target_path = storage._local_path(target_key)
                if not target_path.is_file() or existing.file_path != target_key:
                    raise ValueError(f"Existing copied resume is missing or does not match candidate {source_candidate.id}.")
                continue

            source_key = validated["source_file_keys"][source_candidate.id]
            new_resume_file_bytes += _copy_file(source_key, target_key, created_files)
            new_resume_files += 1
            values = _row_values(source_candidate)
            raw_result = copy.deepcopy(values.get("raw_result") or {})
            source_profile_id = _normalized_uuid(raw_result["profile_row_id"])
            raw_result.update(
                client_id=destination.client_id,
                job_code=target_job_code,
                file_path=target_key,
                resume_url=target_url,
                profile_row_id=profile_id_map[source_profile_id],
            )
            values.update(
                id=target_candidate_id,
                user_id=destination.id,
                client_id=destination.client_id,
                job_id=job_id_map[source_candidate.job_id],
                file_path=target_key,
                resume_url=target_url,
                raw_result=raw_result,
            )
            db.add(Candidate(**values))
            new_candidates += 1

        db.flush()
        for source_profile_id, source_profile in profile_by_id.items():
            target_profile_id = profile_id_map[source_profile_id]
            existing = existing_profiles.get(target_profile_id)
            target_job = next((job for job in jobs if job.job_code == source_profile.job_code), None)
            if target_job is None:
                raise ValueError(f"Screening profile {source_profile_id} references an unknown job code.")
            target_candidate = candidate_by_profile[source_profile_id]
            target_key, target_url = target_files[target_candidate.id]
            if existing is not None:
                if existing.client_id != destination.client_id or existing.job_code != job_code_map[target_job.id]:
                    raise ValueError("A deterministic copied screening profile belongs to an unexpected destination record.")
                continue

            values = _row_values(source_profile)
            values.update(
                row_id=target_profile_id,
                client_id=destination.client_id,
                job_code=job_code_map[target_job.id],
                file_path=target_key,
                resume_url=target_url,
            )
            db.add(ScreenedProfile(**values))
            new_profiles += 1

        db.flush()

        for source_job in jobs:
            target_id = job_id_map[source_job.id]
            if target_id in existing_jobs:
                continue
            chunk_rows = db.execute(
                text("SELECT section, content, embedding FROM job_chunks WHERE job_id = :id"),
                {"id": source_job.id},
            ).mappings().all()
            if chunk_rows:
                db.execute(
                    text("INSERT INTO job_chunks (client_id, job_id, section, content, embedding) "
                         "VALUES (:client_id, :job_id, :section, :content, :embedding)"),
                    [
                        {"client_id": destination.client_id, "job_id": target_id, **dict(row)}
                        for row in chunk_rows
                    ],
                )
                new_job_chunks += len(chunk_rows)
            job_profile = db.execute(
                text("SELECT parsed FROM job_profiles WHERE job_id = :id"), {"id": source_job.id}
            ).first()
            if job_profile:
                db.execute(
                    text("INSERT INTO job_profiles (job_id, parsed) VALUES (:id, :parsed)"),
                    {"id": target_id, "parsed": job_profile.parsed},
                )
                new_job_profiles += 1

        for source_candidate in candidates:
            target_id = candidate_id_map[source_candidate.id]
            if target_id in existing_candidates:
                continue
            chunk_rows = db.execute(
                text("SELECT section, content, embedding FROM resume_chunks WHERE candidate_id = :id"),
                {"id": source_candidate.id},
            ).mappings().all()
            if chunk_rows:
                db.execute(
                    text("INSERT INTO resume_chunks (client_id, candidate_id, section, content, embedding) "
                         "VALUES (:client_id, :candidate_id, :section, :content, :embedding)"),
                    [
                        {"client_id": destination.client_id, "candidate_id": target_id, **dict(row)}
                        for row in chunk_rows
                    ],
                )
                new_resume_chunks += len(chunk_rows)

        existing_hashes = {
            row[0]
            for row in db.execute(
                text("SELECT content_hash FROM resume_profiles WHERE client_id = :id"),
                {"id": destination.client_id},
            )
        }
        source_cache = db.execute(
            text("SELECT content_hash, parsed, source_candidate_id FROM resume_profiles WHERE client_id = :id"),
            {"id": source.client_id},
        ).mappings().all()
        for row in source_cache:
            if row["content_hash"] in existing_hashes:
                continue
            source_candidate_id = row["source_candidate_id"]
            target_candidate_id = candidate_id_map.get(source_candidate_id) if source_candidate_id else None
            db.execute(
                text("INSERT INTO resume_profiles (client_id, content_hash, parsed, source_candidate_id) "
                     "VALUES (:client_id, :content_hash, :parsed, :source_candidate_id)"),
                {
                    "client_id": destination.client_id,
                    "content_hash": row["content_hash"],
                    "parsed": row["parsed"],
                    "source_candidate_id": target_candidate_id,
                },
            )
            existing_hashes.add(row["content_hash"])
            new_resume_profiles += 1

        return {
            "jobs": new_jobs,
            "candidates": new_candidates,
            "profiles": new_profiles,
            "job_chunks": new_job_chunks,
            "job_profiles": new_job_profiles,
            "resume_chunks": new_resume_chunks,
            "resume_profiles": new_resume_profiles,
            "resume_files": new_resume_files,
            "resume_file_bytes": new_resume_file_bytes,
        }
    except Exception:
        _remove_created_files(created_files)
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-email", required=True)
    parser.add_argument("--destination-email", required=True)
    parser.add_argument("--apply", action="store_true", help="Create a backup and perform the copy.")
    parser.add_argument("--backup-path", help="Required with --apply; path for the SQLite backup.")
    args = parser.parse_args()
    if args.source_email.lower() == args.destination_email.lower():
        parser.error("Source and destination accounts must differ.")
    if args.apply and not args.backup_path:
        parser.error("--backup-path is required with --apply.")
    if not args.apply and args.backup_path:
        parser.error("--backup-path can only be used with --apply.")

    database_url = _resolve_database_url()
    if not database_url.startswith("sqlite:///"):
        raise RuntimeError("This maintenance copy supports only the approved local SQLite database.")
    if get_settings().app_env.strip().lower() == "production" or not storage.is_local():
        raise RuntimeError("This maintenance copy supports only non-production local resume storage.")
    database_path = Path(database_url[len("sqlite:///"):])
    if not database_path.is_absolute():
        database_path = Path(__file__).resolve().parents[1] / database_path

    with SessionLocal() as db:
        source = _workspace_user(db, args.source_email)
        destination = _workspace_user(db, args.destination_email)
        if source.id == destination.id:
            raise ValueError("Source and destination resolve to the same workspace.")
        jobs, candidates = (
            db.query(Job).filter(Job.user_id == source.id).order_by(Job.id).all(),
            db.query(Candidate).filter(Candidate.user_id == source.id).order_by(Candidate.id).all(),
        )
        profiles = (
            db.query(ScreenedProfile)
            .filter(ScreenedProfile.client_id == source.client_id)
            .order_by(ScreenedProfile.row_id)
            .all()
        )
        summary = _report(db, source, destination, jobs, candidates, profiles)
        print(f"Source: {args.source_email} | Destination: {args.destination_email}")
        print("Read-only dry-run counts:", json.dumps(summary, sort_keys=True))
        if not args.apply:
            print("Dry run only. No database or file changes were made.")
            return

    backup_path = Path(args.backup_path).resolve()
    if backup_path.resolve() == database_path.resolve():
        raise ValueError("Backup path must not be the active database file.")
    _backup_database(database_path, backup_path)
    print(f"Verified SQLite backup: {backup_path}")

    created_files: list[Path] = []
    try:
        with SessionLocal() as db:
            with db.begin():
                source = _workspace_user(db, args.source_email)
                destination = _workspace_user(db, args.destination_email)
                jobs, candidates, profiles = _load_source(db, args.source_email)[1:]
                copied = _clone_workspace(db, source, destination, jobs, candidates, profiles, created_files)
                db.flush()
        print("Copy committed:", json.dumps(copied, sort_keys=True))
    except Exception:
        _remove_created_files(created_files)
        raise


if __name__ == "__main__":
    main()
