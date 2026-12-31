"""The fixed rules. A model may read a call and pull out facts, but it never decides a rating.

Four results: fit, check (a person must look), unknown (the call does not say), nofit.
"""
from __future__ import annotations

from datetime import date, timedelta


def rate_country(call: set[str] | None, org: set[str]) -> str:
    if call is None:
        return "unknown"
    return "fit" if call & org else "nofit"


def rate_theme(call: set[str] | None, org: set[str]) -> str:
    if call is None:
        return "unknown"
    shared = call & org
    return "nofit" if not shared else "fit" if shared == call else "check"


def rate_amount(low: int | None, high: int | None, org_min: int, org_max: int | None) -> str:
    """Without `org_max` no amount is too much for the NGO."""
    if low is None and high is None:
        return "unknown"
    low, high = low or 0, high if high is not None else low
    if high < org_min or (org_max is not None and low > org_max):
        return "nofit"
    return "check" if org_max is not None and high > org_max else "fit"


def rate_who(allowed: set[str] | None, legal_form: str, needs_partner: bool = False) -> str:
    if allowed is None:
        return "unknown"
    if legal_form not in allowed:
        return "nofit"
    return "check" if needs_partner else "fit"


def rate_time(deadline: date | None, today: date, min_days: int) -> str:
    if deadline is None:
        return "fit"
    left = (deadline - today).days
    return "nofit" if left < 0 else "check" if left < min_days else "fit"


def overall(criteria: dict[str, str]) -> str:
    """The weakest leaf decides."""
    for result in ("nofit", "unknown", "check"):
        if result in criteria.values():
            return result
    return "fit"


def plan(deadline: date | None, today: date, rating: str, step: str | None) -> list[dict]:
    """Decide, write, check: the three steps until the deadline."""
    if deadline is None or rating in ("nofit", "unknown"):
        return []
    left = (deadline - today).days
    check = 2 if left < 30 else 7
    steps = [] if step in ("writing", "sent", "granted") else [("decide", today + timedelta(days=4 if left < 30 else 11))]
    steps += [("write", deadline - timedelta(days=check)), ("check", deadline)]
    return [{"key": k, "until": d.isoformat()} for k, d in steps]
