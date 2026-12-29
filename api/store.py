"""Where the answers come from.

Today: three JSON files with example data. Later: Postgres.
Nothing outside this file knows the difference, so you can replace one function after the other.
"""
from __future__ import annotations

import copy
import json
from datetime import date
from pathlib import Path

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


def call_text(org: str, call: dict, lang: str) -> tuple[str, list[dict]]:
    """Builds an example text. In the real backend the text and the passages come from the reader."""
    t, crit, out, passages = _TEXT[lang], call["criteria"], "", []

    def add(text: str, criterion: str | None = None) -> None:
        nonlocal out
        if criterion:
            passages.append({"criterion": criterion, "rating": crit[criterion], "start": len(out), "end": len(out) + len(text), "page": 1})
        out += text

    a = call["amount"]
    where = ", ".join(c["name"] for c in get(org, "org", lang)["countries"])
    money = _NONE[lang] if a is None else f"{a['min'] or 0}–{a['max']} {a['currency']}"
    add(t[0]); add(call["title"], "theme"); add(t[1]); add(_NONE[lang] if crit["country"] == "unknown" else where, "country")
    add(t[2]); add(money, "amount"); add(t[3]); add(_WHO[lang][crit["who"] == "nofit"], "who")
    if call["deadline"]:
        add(t[4]); add(call["deadline"], "time")
    else:
        add(t[5], "time")
    add(t[6])
    return out, passages


# ---------- changes ----------
def notes(org: str, call_id: str) -> list[dict]:
    return _notes.setdefault((org, call_id), [])


def layout(org: str, person: str) -> list[dict]:
    return _layouts.get((org, person)) or _db[org]["home"]["layout"]


def save_layout(org: str, person: str, cards: list[dict]) -> list[dict]:
    _layouts[(org, person)] = cards
    return cards
