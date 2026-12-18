"""Resume-upload limits per plan. Mirrors src/utils/planLimits.js (pricing page); unknown plans get the Free limits."""

_MAX_FILES = {"free": 10, "starter": 10, "growth": 50, "enterprise": 100}


def max_resumes_per_upload(plan: str | None) -> int:
    return _MAX_FILES.get((plan or "").strip().lower(), _MAX_FILES["free"])


# Size limits, the same ones the upload page shows (src/utils/planLimits.js): 2 MB per resume, and a batch total of
# (resumes allowed) x 2 MB, i.e. Free 20 MB, Starter 20 MB, Growth 100 MB, Enterprise 200 MB (its configured 100 resumes x 2 MB).
MAX_RESUME_BYTES = 2 * 1024 * 1024


def max_upload_total_bytes(plan: str | None) -> int:
    return max_resumes_per_upload(plan) * MAX_RESUME_BYTES


# Jobs an account may create, from the pricing page ("Create jobs"): Starter 10, Growth 20, Enterprise unlimited.
# The pricing page lists no number for Free, so Free is not capped here (None = no limit).
_MAX_JOBS = {"starter": 10, "growth": 20}


def max_jobs(plan: str | None) -> int | None:
    return _MAX_JOBS.get((plan or "").strip().lower())


# Users (seats) in one workspace, the owner included, from the pricing page "Users" row: Free 1, Starter 1, Growth 2, Enterprise 5.
_MAX_USERS = {"free": 1, "starter": 1, "growth": 2, "enterprise": 5}


def max_users(plan: str | None) -> int:
    return _MAX_USERS.get((plan or "").strip().lower(), _MAX_USERS["free"])


# Resume formats: Growth and Enterprise accept PDF + Word documents; Free and Starter are PDF only (pricing page "Resume format").
_ALLOWS_DOCS = {"growth", "enterprise"}


def allows_word_docs(plan: str | None) -> bool:
    return (plan or "").strip().lower() in _ALLOWS_DOCS
