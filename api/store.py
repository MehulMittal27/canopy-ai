"""Where the answers come from.

Today: three JSON files with example data. Later: Postgres.
Nothing outside this file knows the difference, so you can replace one function after the other.
"""
from __future__ import annotations

import copy
import json
import re
import unicodedata
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import date, timedelta
from functools import lru_cache
from itertools import count
from pathlib import Path
from threading import Lock
from uuid import UUID

from . import rules

LANGS = ("en", "de", "fr")
DATA = Path(__file__).parent / "data"
_example = {f.stem: json.loads(f.read_text("utf-8")) for f in sorted(DATA.glob("*.json"))}
SENT = ("sent", "granted")


@dataclass
class Examples:
    ngos: dict
    notes: dict[tuple[str, str], list[dict]] = field(default_factory=dict)
    layouts: dict[tuple[str, str], list[dict]] = field(default_factory=dict)
    invitations: dict[str, list[dict]] = field(default_factory=dict)
    asked: dict[tuple[str, str], int] = field(default_factory=dict)


_original = Examples(_example)
_current = ContextVar("examples", default=_original)
_lock = Lock()


@lru_cache(maxsize=200)
def _copy(visitor: UUID) -> Examples:
    return Examples(copy.deepcopy(_example))


@contextmanager
def visit(visitor: UUID | None):
    # Concurrent first requests for the same browser must all receive the same copy.
    with _lock:
        examples = _copy(visitor) if visitor else _original
    token = _current.set(examples)
    try:
        yield
    finally:
        _current.reset(token)


def reset() -> None:
    """Back to the example data (used by the tests)."""
    _copy.cache_clear()


def records(org: str) -> dict:
    return _current.get().ngos[org]


def orgs() -> list[str]:
    return list(_current.get().ngos)


def today(org: str) -> date:
    """The example data has a fixed day. A real backend returns date.today()."""
    return date.fromisoformat(records(org)["home"]["date"])


# ---------- a new NGO ----------
def is_new(org: str) -> bool:
    """Its first answers can still be corrected. In the example that is every NGO a person created, a real backend says no from the first morning on."""
    return org in _current.get().ngos and org not in _example


def add_org(answers: dict, lang: str, org: str | None = None) -> str:
    """Keeps a new NGO with one person, and gives back its id. With an id it starts that NGO again."""
    org, now = org or _new_id(answers["name"]), today(next(iter(_example)))
    person, quarter = {"id": _slug(answers["person"]) or "admin", "name": answers["person"]}, now.year * 4 + (now.month - 1) // 3
    _current.get().ngos[org] = {
        "org": {
            "id": org, "name": answers["name"], "short": _short(answers["name"]), "legal_form": answers["who"], "field": answers["theme"],
            "countries": answers["countries"], "languages": [lang], "ready_at": "06:00", "picture": "lake", "map": _map(answers["countries"]),
            "criteria": {"country": ", ".join(c["name"] for c in answers["countries"]), **{k: answers[k] for k in ("theme", "amount", "who", "time")}},
        },
        "team": {"items": [{**person, "role": "admin"}]},
        "home": {"date": now.isoformat(), "ready_at": "06:00", "person": person, "brief": [], "layout": copy.deepcopy(FIRST_CARDS)},
        "tasks": {"items": [{"id": f"first-{tab}", "tab": tab, "due": now.isoformat(), "done": False} for tab in ("look", "sources", "team")]},
        **{key: {"items": []} for key in ("calls", "applications", "news", "notifications")},
        "sources": {"items": _first_sources()},
        "money": {"currency": answers["amount"]["currency"], "quarters": [{"quarter": f"{q // 4}-Q{q % 4 + 1}", "asked": 0, "granted": 0, "waiting": 0} for q in range(quarter - 8, quarter)]},
        "rate": None,
        "node": {"connected": False, "done_this_week": 0, "running": 0, "waiting": 0, "last_seen": None},
        "letter": {"id": "d1", "for": person["name"], "send_on": (now + timedelta(days=(4 - now.weekday()) % 7)).isoformat(), "state": "draft", "points": []},
    }
    return org


# Numbers, exchange rate, money and the letter start in the tray until there is something to count.
FIRST_CARDS = [
    {"card": card, "w": w, "h": h}
    for card, w, h in (("brief", 8, 7), ("tasks", 4, 7), ("calls", 12, 2), ("places", 8, 7), ("node", 4, 3))
]


def _slug(text: str) -> str:
    """Only a to z, digits and hyphens, because the id of an NGO travels in a header."""
    plain = unicodedata.normalize("NFKD", text.casefold()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def _new_id(name: str) -> str:
    first = _slug(name) or "ngo"
    return first if first not in _current.get().ngos else next(i for n in count(2) if (i := f"{first}-{n}") not in _current.get().ngos)


def _short(name: str) -> str:
    words = name.split()
    return (words[0][0] + words[1][0] if len(words) > 1 else name[:2]).upper()


def _map(countries: list[dict]) -> str | None:
    """The example has the maps its own NGOs need. The first country with a map decides."""
    maps = {c["code"]: ngo["org"]["map"] for ngo in _example.values() for c in ngo["org"]["countries"]}
    return next((maps[c["code"]] for c in countries if c["code"] in maps), None)


def _first_sources() -> list[dict]:
    """The sources that every NGO of the example has. All the others belong to one country."""
    lists = [ngo["sources"]["items"] for ngo in _example.values()]
    shared = [s["name"] for s in lists[0] if all(any(o["name"] == s["name"] for o in other) for other in lists[1:])]
    return [{"id": f"s{n}", "name": name, "on": True, "ok": True, "read_at": None} for n, name in enumerate(shared, 1)]


def in_lang(value, lang: str):
    """Texts are stored as {"en": …, "de": …, "fr": …}. Give back one language."""
    if isinstance(value, list):
        return [in_lang(v, lang) for v in value]
    if isinstance(value, dict):
        if set(value) == set(LANGS):
            return value[lang]
        return {k: in_lang(v, lang) for k, v in value.items()}
    return value


def get(org: str, key: str, lang: str):
    return in_lang(records(org)[key], lang)


def find(org: str, key: str, item_id: str) -> dict | None:
    return next((i for i in records(org)[key]["items"] if i["id"] == item_id), None)


# ---------- one call with its text ----------
_TEXT = {
    "en": ("Our topic: ", ". Projects can take place in ", ". Each grant is ", ". ", " can apply until ", " can apply at any time", "."),
    "de": ("Unser Thema: ", ". Projekte sind möglich in ", ". Die Förderung beträgt ", ". ", " können sich bewerben bis zum ", " können sich jederzeit bewerben", "."),
    "fr": ("Notre thème : ", ". Les projets peuvent avoir lieu dans ces pays : ", ". Montant de la subvention : ", ". ", " peuvent postuler jusqu’au ", " peuvent postuler à tout moment", "."),
}
_WHO = {
    "en": ("Non-profit organisations", "Universities and research institutes"),
    "de": ("Gemeinnützige Organisationen", "Universitäten und Forschungsinstitute"),
    "fr": ("Les organisations à but non lucratif", "Les universités et instituts de recherche"),
}
_NONE = {"en": "not stated", "de": "nicht angegeben", "fr": "non précisé"}
_RANGE = {"en": ("up to ", " to "), "de": ("bis zu ", " bis "), "fr": ("jusqu’à ", " à ")}
_THOUSANDS = {"en": ",", "de": ".", "fr": "\u202f"}  # \u202f and \u00a0 are spaces that never end a line
_SIGNS = {"EUR": "€"}  # every other currency is written with its code
_DATE = {"en": "{day} {month} {year}", "de": "{day}. {month} {year}", "fr": "{day} {month} {year}"}
_MONTHS = {
    "en": ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"),
    "de": ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"),
    "fr": ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"),
}


def _amount(amount: dict | None, lang: str) -> str:
    if amount is None:
        return _NONE[lang]
    code, (up_to, to) = amount["currency"], _RANGE[lang]
    sign = _SIGNS.get(code)
    # English: €15,000 to €50,000. German and French: 15.000 bis 50.000 €, with the sign only once.
    before, after = (sign or f"{code}\u00a0", "") if lang == "en" else ("", f"\u00a0{sign or code}")
    money = lambda value: before + f"{value:,}".replace(",", _THOUSANDS[lang])
    most = money(amount["max"]) + after
    return f"{money(amount['min'])}{to}{most}" if amount["min"] else up_to + most


def _date(day: str, lang: str) -> str:
    d = date.fromisoformat(day)
    day_of_month = "1er" if lang == "fr" and d.day == 1 else d.day  # French counts only the first day: 1er mars, 2 mars
    return _DATE[lang].format(day=day_of_month, month=_MONTHS[lang][d.month - 1], year=d.year)


def call_text(org: str, call: dict, lang: str) -> tuple[str, list[dict]]:
    """Builds an example text. In the real backend the text and the passages come from the reader."""
    t, crit, out, passages = _TEXT[lang], call["criteria"], "", []

    def add(text: str, criterion: str | None = None) -> None:
        nonlocal out
        if criterion:
            passages.append({"criterion": criterion, "rating": crit[criterion], "start": len(out), "end": len(out) + len(text), "page": 1})
        out += text

    where = ", ".join(c["name"] for c in get(org, "org", lang)["countries"])
    add(t[0]); add(call["title"], "theme"); add(t[1]); add(_NONE[lang] if crit["country"] == "unknown" else where, "country")
    add(t[2]); add(_amount(call["amount"], lang), "amount"); add(t[3]); add(_WHO[lang][crit["who"] == "nofit"], "who")
    if call["deadline"]:
        add(t[4]); add(_date(call["deadline"], lang), "time")
    else:
        add(t[5], "time")
    add(t[6])
    return out, passages


# ---------- applications ----------
def applications(org: str, lang: str) -> list[dict]:
    """The applications of the example, and before them every call that was sent since."""
    return in_lang(_sent(org) + records(org)["applications"]["items"], lang)


def _sent(org: str) -> list[dict]:
    """A call names a range and not what the NGO asked for, so the amount is open until a person enters it."""
    ngo = records(org)["org"]["criteria"]["amount"]
    return [
        {**{k: c[k] for k in ("id", "title", "funder", "step", "owner")}, "amount": _current.get().asked.get((org, c["id"])), "currency": (c["amount"] or ngo)["currency"], "date": today(org).isoformat()}
        for c in records(org)["calls"]["items"] if c["step"] in SENT
    ]


def set_amount(org: str, call_id: str, amount: int) -> None:
    _current.get().asked[(org, call_id)] = amount


def money(org: str) -> dict:
    """The last eight quarters. The quarter of today is one of them from the first amount on. An amount in another currency needs the rate of its day, so the example leaves it out."""
    currency, now = records(org)["money"]["currency"], today(org)
    quarters, name = copy.deepcopy(records(org)["money"]["quarters"]), f"{now.year}-Q{(now.month + 2) // 3}"
    for application in _sent(org):
        amount = application["amount"]
        if amount is None or application["currency"] != currency:
            continue
        if quarters[-1]["quarter"] != name:
            quarters = [*quarters[1:], {"quarter": name, "asked": 0, "granted": 0, "waiting": 0}]
        quarters[-1]["asked"] += amount
        quarters[-1]["granted" if application["step"] == "granted" else "waiting"] += amount
    return {"currency": currency, "quarters": quarters}


# ---------- numbers ----------
def numbers(org: str, lang: str) -> dict:
    """Counted from the lists, so that they follow every change of a criterion, a source or a step."""
    calls, year = records(org)["calls"]["items"], money(org)
    read = [s for s in records(org)["sources"]["items"] if s["on"]]
    ahead = [c for c in calls if c["deadline"] and c["rating"] in ("fit", "check") and c["step"] not in SENT]
    first = min(ahead, key=lambda c: c["deadline"], default=None)
    return in_lang({
        "calls": {"open": len(calls), **{r: sum(c["rating"] == r for c in calls) for r in ("fit", "check", "unknown", "nofit")}, "new": sum(c["new"] for c in calls)},
        "next_deadline": first and {"call": first["id"], "title": first["short"], "date": first["deadline"], "days": (date.fromisoformat(first["deadline"]) - today(org)).days},
        "money": {"currency": year["currency"], **{k: sum(q[k] for q in year["quarters"][-4:]) for k in ("asked", "granted", "waiting")}},
        "sources": {"total": len(read), "answered": sum(s["ok"] and s["read_at"] is not None for s in read), "failed": [s["name"] for s in read if not s["ok"]]},
    }, lang)


# ---------- changes ----------
def _given(change: dict) -> dict:
    return {k: v for k, v in change.items() if v is not None}


def change_org(org: str, change: dict) -> None:
    ngo, change = records(org)["org"], _given(change)
    criteria = _given(change.pop("criteria", {}))
    ngo.update(change)
    for key, value in criteria.items():
        if key == "amount":
            value = {**value, "currency": ngo["criteria"]["amount"]["currency"]}
        ngo["criteria"][key] = dict.fromkeys(LANGS, value) if isinstance(value, str) else value
    if criteria:
        _rate_calls(org)


def _rate_calls(org: str) -> None:
    """The example calls do not say which countries, themes and organisations they accept, so only the amount and the deadline get a new result."""
    limit = records(org)["org"]["criteria"]
    for call in records(org)["calls"]["items"]:
        amount = call["amount"] or {"min": None, "max": None}
        call["criteria"].update(
            amount=rules.rate_amount(amount["min"], amount["max"], limit["amount"]["min"] or 0, limit["amount"]["max"]),
            time=rules.rate_time(_deadline(call), today(org), limit["time"]["min_days"]),
        )
        call["rating"] = rules.overall(call["criteria"])
        set_step(org, call, call["step"], call["owner"])


def _deadline(call: dict) -> date | None:
    return date.fromisoformat(call["deadline"]) if call["deadline"] else None


def set_step(org: str, call: dict, step: str | None, owner: str | None) -> None:
    """The plan until the deadline follows the step: who writes has decided. A call that is no longer sent has no amount."""
    if step not in SENT:
        _current.get().asked.pop((org, call["id"]), None)
    call.update(step=step, owner=owner, plan=rules.plan(_deadline(call), today(org), call["rating"], step))


def invitations(org: str) -> list[dict]:
    return _current.get().invitations.get(org, [])


def invite(org: str, by: str, email: str) -> dict:
    """Only stored, nothing is sent. The same address stands in the list once."""
    known = next((i for i in invitations(org) if i["email"].lower() == email.lower()), None)
    if known is None:
        known = {"email": email, "by": by, "date": today(org).isoformat()}
        _current.get().invitations.setdefault(org, []).append(known)
    return known


def notes(org: str, call_id: str) -> list[dict]:
    return _current.get().notes.get((org, call_id), [])


def add_note(org: str, call_id: str, entry: dict) -> None:
    _current.get().notes.setdefault((org, call_id), []).append(entry)


def layout(org: str, person: str) -> list[dict]:
    return _current.get().layouts.get((org, person)) or records(org)["home"]["layout"]


def save_layout(org: str, person: str, cards: list[dict]) -> list[dict]:
    _current.get().layouts[(org, person)] = cards
    return cards
