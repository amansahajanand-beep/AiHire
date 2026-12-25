"""Reconcile a destination workspace to a source workspace in local development."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sqlite3
import uuid
from pathlib import Path

from app import storage
from app.config import get_settings
from app.database import _resolve_database_url
from scripts.copy_workspace_data import _backup_database, _stable_id


SOURCE_EMAIL = "growth-inactive@hirescop.example"
DESTINATION_EMAIL = "growth@hirescop.example"


def _database_path() -> Path:
    url = _resolve_database_url()
    if not url.startswith("sqlite:///"):
        raise RuntimeError("This approved reconciliation supports only the local SQLite database.")
    if get_settings().app_env.strip().lower() == "production" or not storage.is_local():
        raise RuntimeError("This reconciliation supports only non-production local resume storage.")
    path = Path(url[len("sqlite:///"):])
    return path if path.is_absolute() else Path(__file__).resolve().parents[1] / path


def _account(conn: sqlite3.Connection, email: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM users WHERE lower(email) = ?", (email.lower(),)).fetchone()
    if row is None:
        raise ValueError(f"Account not found: {email}")
    if row["owner_id"] is not None:
        raise ValueError(f"Account is not a workspace owner: {email}")
    return row


def _json_value(value):
    return json.loads(value) if isinstance(value, str) else value


def _plan(conn: sqlite3.Connection) -> dict:
    source = _account(conn, SOURCE_EMAIL)
    destination = _account(conn, DESTINATION_EMAIL)
    if source["id"] == destination["id"]:
        raise ValueError("Source and destination resolve to the same workspace.")

    source_jobs = conn.execute("SELECT * FROM jobs WHERE user_id = ? ORDER BY id", (source["id"],)).fetchall()
    destination_jobs = conn.execute("SELECT * FROM jobs WHERE user_id = ? ORDER BY id", (destination["id"],)).fetchall()
    source_candidates = conn.execute("SELECT * FROM candidates WHERE user_id = ? ORDER BY id", (source["id"],)).fetchall()
    destination_candidates = conn.execute(
        "SELECT * FROM candidates WHERE user_id = ? ORDER BY id", (destination["id"],)
    ).fetchall()
    source_profiles = conn.execute(
        'SELECT * FROM "Screened profile_Multitenent Profile screening" WHERE "Client ID" = ?',
        (source["client_id"],),
    ).fetchall()
    destination_profiles = conn.execute(
        'SELECT * FROM "Screened profile_Multitenent Profile screening" WHERE "Client ID" = ?',
        (destination["client_id"],),
    ).fetchall()

    copied_job_ids = {_stable_id(destination["id"], "job", row["id"]) for row in source_jobs}
    copied_candidate_ids = {
        _stable_id(destination["id"], "candidate", row["id"]): row for row in source_candidates
    }
    extra_jobs = [row for row in destination_jobs if row["id"] not in copied_job_ids]
    extra_candidates = [row for row in destination_candidates if row["id"] not in copied_candidate_ids]
    if (len(source_jobs), len(source_candidates), len(source_profiles)) != (20, 300, 300):
        raise ValueError("Source counts changed from the reviewed reconciliation inventory.")
    if (len(destination_jobs), len(destination_candidates), len(destination_profiles)) != (21, 350, 350):
        raise ValueError("Destination counts changed from the reviewed reconciliation inventory.")
    if len(extra_jobs) != 1 or len(extra_candidates) != 50:
        raise ValueError("Destination-only job/candidate set differs from the approved inventory.")
    extra_job = extra_jobs[0]
    if any(row["job_id"] != extra_job["id"] for row in extra_candidates):
        raise ValueError("Destination-only candidates are not all associated with the approved extra job.")
    if (extra_job["id"], extra_job["job_code"]) != ("26696118-813e-42e4-b506-c3098ab2d7b4", "JOB-7DD653"):
        raise ValueError("Destination-only job identity differs from the approved inventory.")

    extra_candidate_ids = {row["id"] for row in extra_candidates}
    extra_profiles = [row for row in destination_profiles if row["Job code"] == extra_job["job_code"]]
    profile_refs = {
        str(uuid.UUID(str((_json_value(row["raw_result"]) or {})["profile_row_id"])))
        for row in extra_candidates
    }
    extra_profile_ids = {str(uuid.UUID(str(row["row_id"]))) for row in extra_profiles}
    if len(extra_profiles) != 50 or profile_refs != extra_profile_ids:
        raise ValueError("Destination-only screening profiles do not map exactly to the 50 extra candidates.")

    file_keys = {storage.normalize_object_path(row["file_path"]) for row in extra_candidates}
    kept_file_keys = {
        storage.normalize_object_path(row["file_path"])
        for row in destination_candidates
        if row["id"] not in extra_candidate_ids
    }
    if len(file_keys) != 50 or None in file_keys or file_keys & kept_file_keys:
        raise ValueError("Extra resume file paths are missing, duplicated, or shared with retained candidates.")
    for key in file_keys:
        if not storage._local_path(key).is_file():
            raise FileNotFoundError(f"Approved extra resume file is missing: {key}")

    source_candidate_ids = {row["id"] for row in source_candidates}
    source_cache = {
        row["content_hash"]: row
        for row in conn.execute(
            "SELECT content_hash, source_candidate_id, parsed FROM resume_profiles WHERE client_id = ?",
            (source["client_id"],),
        )
    }
    destination_cache = conn.execute(
        "SELECT content_hash, source_candidate_id, parsed FROM resume_profiles WHERE client_id = ?",
        (destination["client_id"],),
    ).fetchall()
    affected_cache = [row for row in destination_cache if row["source_candidate_id"] in extra_candidate_ids]
    if len(destination_cache) != 133 or len(affected_cache) != 49:
        raise ValueError("Resume-cache references differ from the approved 49-row inventory.")
    cache_replacements = 0
    cache_pointer_only = 0
    cache_updates = []
    for row in affected_cache:
        source_row = source_cache.get(row["content_hash"])
        if not source_row or source_row["source_candidate_id"] not in source_candidate_ids:
            raise ValueError("A destination cache entry has no source candidate mapping.")
        mapped_candidate_id = _stable_id(destination["id"], "candidate", source_row["source_candidate_id"])
        if mapped_candidate_id not in copied_candidate_ids:
            raise ValueError("A shared cache entry does not map to a copied destination candidate.")
        source_parsed = _json_value(source_row["parsed"])
        destination_parsed = _json_value(row["parsed"])
        replace_payload = source_parsed != destination_parsed
        cache_replacements += int(replace_payload)
        cache_pointer_only += int(not replace_payload)
        cache_updates.append({
            "content_hash": row["content_hash"],
            "parsed": source_row["parsed"] if replace_payload else row["parsed"],
            "source_candidate_id": mapped_candidate_id,
            "replace_payload": replace_payload,
        })
    if (cache_replacements, cache_pointer_only) != (45, 4):
        raise ValueError("Cache payload mismatch counts differ from the newly approved inventory.")

    for row in destination_cache:
        if row["source_candidate_id"] in extra_candidate_ids:
            continue
        source_row = source_cache.get(row["content_hash"])
        if source_row is None or _json_value(source_row["parsed"]) != _json_value(row["parsed"]):
            raise ValueError("A retained destination cache entry differs from its source counterpart.")
        source_candidate_id = source_row["source_candidate_id"]
        expected_candidate_id = (
            _stable_id(destination["id"], "candidate", source_candidate_id) if source_candidate_id else None
        )
        if row["source_candidate_id"] != expected_candidate_id:
            raise ValueError("A retained cache entry does not point to its source-mapped candidate.")

    job_chunks = conn.execute("SELECT count(*) FROM job_chunks WHERE job_id = ?", (extra_job["id"],)).fetchone()[0]
    job_profile = conn.execute("SELECT count(*) FROM job_profiles WHERE job_id = ?", (extra_job["id"],)).fetchone()[0]
    candidate_params = tuple(extra_candidate_ids)
    placeholders = ",".join("?" for _ in candidate_params)
    resume_chunks = conn.execute(
        f"SELECT count(*) FROM resume_chunks WHERE candidate_id IN ({placeholders})", candidate_params
    ).fetchone()[0]
    if (job_chunks, job_profile, resume_chunks) != (18, 1, 772):
        raise ValueError("Extra-job RAG record counts differ from the approved inventory.")

    return {
        "source": source,
        "destination": destination,
        "extra_job": extra_job,
        "extra_candidates": extra_candidates,
        "extra_profiles": extra_profiles,
        "extra_profile_ids": [str(uuid.UUID(str(row["row_id"]))).replace("-", "") for row in extra_profiles],
        "extra_candidate_ids": list(extra_candidate_ids),
        "file_keys": sorted(file_keys),
        "cache_updates": cache_updates,
        "job_chunks": job_chunks,
        "job_profile": job_profile,
        "resume_chunks": resume_chunks,
        "cache_replacements": cache_replacements,
        "cache_pointer_only": cache_pointer_only,
    }


def _move_files(plan: dict, quarantine: Path) -> list[tuple[Path, Path]]:
    root = quarantine.resolve()
    moved: list[tuple[Path, Path]] = []
    for key in plan["file_keys"]:
        original = storage._local_path(key)
        target = (root / key).resolve()
        if root not in target.parents or target.exists():
            raise ValueError(f"Unsafe or already-existing quarantine path: {target}")
        target.parent.mkdir(parents=True, exist_ok=True)
        original.replace(target)
        moved.append((original, target))
    return moved


def _restore_files(moved: list[tuple[Path, Path]]) -> None:
    for original, quarantined in reversed(moved):
        if original.exists():
            raise FileExistsError(f"Refusing to overwrite a file during rollback: {original}")
        original.parent.mkdir(parents=True, exist_ok=True)
        quarantined.replace(original)


def _apply(database_path: Path, backup: Path, quarantine: Path) -> dict:
    if backup.exists():
        raise FileExistsError(f"Backup already exists: {backup}")
    if quarantine.exists():
        raise FileExistsError(f"Quarantine directory already exists: {quarantine}")

    conn = sqlite3.connect(str(database_path), isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        plan = _plan(conn)
    finally:
        conn.close()
    _backup_database(database_path, backup)
    quarantine.mkdir(parents=True, exist_ok=False)
    moved: list[tuple[Path, Path]] = []
    committed = False
    conn = sqlite3.connect(str(database_path), isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        current = _plan(conn)
        if current["file_keys"] != plan["file_keys"]:
            raise ValueError("The approved file inventory changed during the operation.")
        moved = _move_files(current, quarantine)
        manifest = {
            "source_email": SOURCE_EMAIL,
            "destination_email": DESTINATION_EMAIL,
            "extra_job_id": current["extra_job"]["id"],
            "extra_candidate_ids": current["extra_candidate_ids"],
            "quarantined_files": [
                {"storage_key": key, "quarantine_path": str((quarantine / key).resolve())}
                for key in current["file_keys"]
            ],
        }
        (quarantine / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

        for update in current["cache_updates"]:
            result = conn.execute(
                "UPDATE resume_profiles SET parsed = ?, source_candidate_id = ? "
                "WHERE client_id = ? AND content_hash = ?",
                (update["parsed"], update["source_candidate_id"], current["destination"]["client_id"],
                 update["content_hash"]),
            )
            if result.rowcount != 1:
                raise RuntimeError("A resume-cache row changed or disappeared during reconciliation.")

        extra_job_id = current["extra_job"]["id"]
        candidate_ids = current["extra_candidate_ids"]
        params = tuple(candidate_ids)
        placeholders = ",".join("?" for _ in params)
        deleted = {
            "screening_profiles": conn.execute(
                'DELETE FROM "Screened profile_Multitenent Profile screening" WHERE row_id IN (' +
                ",".join("?" for _ in current["extra_profile_ids"]) + ")",
                tuple(current["extra_profile_ids"]),
            ).rowcount,
            "resume_chunks": conn.execute(
                f"DELETE FROM resume_chunks WHERE candidate_id IN ({placeholders})", params
            ).rowcount,
            "job_chunks": conn.execute("DELETE FROM job_chunks WHERE job_id = ?", (extra_job_id,)).rowcount,
            "job_profiles": conn.execute("DELETE FROM job_profiles WHERE job_id = ?", (extra_job_id,)).rowcount,
            "candidates": conn.execute(
                f"DELETE FROM candidates WHERE id IN ({placeholders}) AND user_id = ?",
                params + (current["destination"]["id"],),
            ).rowcount,
            "jobs": conn.execute(
                "DELETE FROM jobs WHERE id = ? AND user_id = ?", (extra_job_id, current["destination"]["id"])
            ).rowcount,
        }
        expected = {"screening_profiles": 50, "resume_chunks": 772, "job_chunks": 18,
                    "job_profiles": 1, "candidates": 50, "jobs": 1}
        if deleted != expected:
            raise RuntimeError(f"Deleted row counts differed from the approved inventory: {deleted}")

        dest_id = current["destination"]["id"]
        dest_client = current["destination"]["client_id"]
        final_counts = {
            "jobs": conn.execute("SELECT count(*) FROM jobs WHERE user_id = ?", (dest_id,)).fetchone()[0],
            "candidates": conn.execute("SELECT count(*) FROM candidates WHERE user_id = ?", (dest_id,)).fetchone()[0],
            "profiles": conn.execute(
                'SELECT count(*) FROM "Screened profile_Multitenent Profile screening" WHERE "Client ID" = ?',
                (dest_client,),
            ).fetchone()[0],
        }
        if final_counts != {"jobs": 20, "candidates": 300, "profiles": 300}:
            raise RuntimeError(f"Final destination totals are incorrect: {final_counts}")
        orphan_cache_refs = conn.execute(
            "SELECT count(*) FROM resume_profiles WHERE client_id = ? AND source_candidate_id IN (" +
            placeholders + ")",
            (dest_client,) + params,
        ).fetchone()[0]
        if orphan_cache_refs:
            raise RuntimeError("Some resume-cache entries still reference removed candidates.")
        conn.commit()
        committed = True
        return {
            "deleted": deleted,
            "final_counts": final_counts,
            "cache_replacements": current["cache_replacements"],
            "cache_pointer_only": current["cache_pointer_only"],
            "quarantined_files": len(moved),
        }
    except Exception:
        if conn.in_transaction:
            conn.rollback()
        if not committed:
            _restore_files(moved)
            (quarantine / "manifest.json").unlink(missing_ok=True)
            if quarantine.exists():
                for directory in sorted((p for p in quarantine.rglob("*") if p.is_dir()), reverse=True):
                    directory.rmdir()
                quarantine.rmdir()
        raise
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Apply the approved local reconciliation.")
    parser.add_argument("--backup-path")
    parser.add_argument("--quarantine-dir")
    args = parser.parse_args()
    if args.apply and (not args.backup_path or not args.quarantine_dir):
        parser.error("--backup-path and --quarantine-dir are required with --apply.")
    if not args.apply and (args.backup_path or args.quarantine_dir):
        parser.error("Backup and quarantine paths can only be used with --apply.")

    database_path = _database_path()
    if not database_path.is_file():
        raise FileNotFoundError(f"Configured local database file was not found: {database_path}")
    conn = sqlite3.connect(str(database_path))
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA query_only=ON")
        plan = _plan(conn)
        print(json.dumps({
            "source": SOURCE_EMAIL,
            "destination": DESTINATION_EMAIL,
            "destination_only_job": {
                "id": plan["extra_job"]["id"],
                "job_code": plan["extra_job"]["job_code"],
                "title": plan["extra_job"]["title"],
            },
            "destination_only_candidates": len(plan["extra_candidates"]),
            "destination_only_profiles": len(plan["extra_profiles"]),
            "destination_only_files": len(plan["file_keys"]),
            "job_chunks_to_remove": plan["job_chunks"],
            "job_profiles_to_remove": plan["job_profile"],
            "resume_chunks_to_remove": plan["resume_chunks"],
            "cache_payloads_to_replace": plan["cache_replacements"],
            "cache_pointers_to_remap": plan["cache_replacements"] + plan["cache_pointer_only"],
            "source_cache_entries_to_keep": 84,
            "final_destination": {"jobs": 20, "candidates": 300, "profiles": 300},
        }, sort_keys=True))
    finally:
        conn.close()
    if not args.apply:
        print("Read-only dry run; no account or file data changed.")
        return
    result = _apply(database_path, Path(args.backup_path).resolve(), Path(args.quarantine_dir).resolve())
    print("Reconciliation committed:", json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
