from __future__ import annotations

import re

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\w)(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?)\d{3}[\s-]?\d{4}(?!\w)")
_SECRET_RE = re.compile(r"\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})\b")

_BLOCKED_SQL_RE = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|MERGE|GRANT|REVOKE|REPLACE|EXEC|CALL|PRAGMA)\b",
    re.IGNORECASE,
)


def mask_pii(text: str) -> str:
    masked = _SECRET_RE.sub("[SECRET_REDACTED]", text)
    masked = _EMAIL_RE.sub("[EMAIL_REDACTED]", masked)
    masked = _PHONE_RE.sub("[PHONE_REDACTED]", masked)
    return masked


def validate_readonly_sql(query: str) -> tuple[bool, str]:
    cleaned = query.strip()
    if not cleaned:
        return False, "empty_query"

    without_trailing_semi = cleaned[:-1].strip() if cleaned.endswith(";") else cleaned
    if ";" in without_trailing_semi:
        return False, "multi_statement_not_allowed"

    first_token = without_trailing_semi.split(None, 1)[0].upper()
    if first_token not in ("SELECT", "WITH"):
        return False, "only_select_or_with_allowed"

    match = _BLOCKED_SQL_RE.search(without_trailing_semi)
    if match:
        return False, f"blocked_keyword:{match.group(1).upper()}"

    return True, "ok"
