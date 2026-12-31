"""Where the answers come from.

Today: three JSON files with example data. Later: Postgres.
Nothing outside this file knows the difference, so you can replace one function after the other.
"""
from __future__ import annotations

import copy
import json
from datetime import date
from pathlib import Path

from . import rules

LANGS = ("en", "de", "fr")
DATA = Path(__file__).parent / "data"
_example = {f.stem: json.loads(f.read_text("utf-8")) for f in sorted(DATA.glob("*.json"))}
_db = copy.deepcopy(_example)
_notes: dict[tuple[str, str], list[dict]] = {}
_layouts: dict[tuple[str, str], list[dict]] = {}


def reset() -> None:
    """Back to the example data (used by the tests)."""
    global _db
    _db = copy.deepcopy(_example)
    _notes.clear()
    _layouts.clear()


def orgs() -> list[str]:
    return list(_db)


def today(org: str) -> date:
    """The example data has a fixed day. A real backend returns date.today()."""
    return date.fromisoformat(_db[org]["home"]["date"])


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
    return in_lang(_db[org][key], lang)


def find(org: str, key: str, item_id: str) -> dict | None:
    return next((i for i in _db[org][key]["items"] if i["id"] == item_id), None)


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
    """The applications of the example, and before them every call that was sent since. A call names a range and not what the NGO asked for, so its amount stays open."""
    ngo = _db[org]["org"]["criteria"]["amount"]
    sent = [
        {**{k: c[k] for k in ("id", "title", "funder", "step", "owner")}, "amount": None, "currency": (c["amount"] or ngo)["currency"], "date": today(org).isoformat()}
        for c in _db[org]["calls"]["items"] if c["step"] in ("sent", "granted")
    ]
    return in_lang(sent + _db[org]["applications"]["items"], lang)


# ---------- changes ----------
def set_step(org: str, call: dict, step: str | None, owner: str | None) -> None:
    """The plan until the deadline follows the step: who writes has decided."""
    end = date.fromisoformat(call["deadline"]) if call["deadline"] else None
    call.update(step=step, owner=owner, plan=rules.plan(end, today(org), call["rating"], step))


def notes(org: str, call_id: str) -> list[dict]:
    return _notes.setdefault((org, call_id), [])


def layout(org: str, person: str) -> list[dict]:
    return _layouts.get((org, person)) or _db[org]["home"]["layout"]


def save_layout(org: str, person: str, cards: list[dict]) -> list[dict]:
    _layouts[(org, person)] = cards
    return cards
