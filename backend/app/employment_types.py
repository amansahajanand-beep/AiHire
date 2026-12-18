"""Employment types of a job. The DB column stays one string ("Full-time, Contract"), so existing single-value jobs keep
working untouched; the API accepts and returns a list."""

OPTIONS = ["Full-time", "Part-time", "Contract", "Internship"]
_CANON = {o.lower(): o for o in OPTIONS}
DEFAULT = "Full-time"
SEPARATOR = ", "


def parse(stored: str | None) -> list[str]:
    """Stored string (or legacy single value) -> list. Tolerant: unknown legacy values are kept as they are."""
    parts = [p.strip() for p in (stored or "").split(",") if p.strip()]
    return parts or [DEFAULT]


def normalize(value: str | list[str] | None) -> list[str]:
    """Client input (a list, or a string with one or more comma-separated types) -> canonical, de-duplicated list in the
    fixed option order. Empty/None -> the default. Raises ValueError for a type that is not an option."""
    if value is None:
        return [DEFAULT]
    items = value if isinstance(value, list) else str(value).split(",")
    wanted: set[str] = set()
    for raw in items:
        name = str(raw).strip()
        if not name:
            continue
        canon = _CANON.get(name.lower())
        if canon is None:
            raise ValueError(f"Unknown employment type '{name[:40]}'. Choose from: {', '.join(OPTIONS)}.")
        wanted.add(canon)
    return [o for o in OPTIONS if o in wanted] or [DEFAULT]


def join(types: list[str]) -> str:
    return SEPARATOR.join(types)
