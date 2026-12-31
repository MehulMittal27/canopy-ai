"""Every address answers for every NGO in every language, and the answer keeps the contract."""
import itertools
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from api import store
from api.main import app
from api.models import AmountRange

client = TestClient(app)
ORGS, LANGS = ("lake-schools", "savanna-vets", "mountain-water"), ("en", "de", "fr")
GETS = [r.path for r in app.routes if getattr(r, "methods", None) and "GET" in r.methods and r.path.startswith("/v1")]


@pytest.fixture(autouse=True)
def fresh():
    store.reset()


def ask(path, org="lake-schools", lang="en", method="GET", **kw):
    return client.request(method, path, headers={"X-Org": org, "Accept-Language": lang}, **kw)


@pytest.mark.parametrize("org,lang,path", list(itertools.product(ORGS, LANGS, GETS)))
def test_every_address_answers(org, lang, path):
    assert ask(path.replace("{call_id}", "c1"), org, lang).status_code == 200


@pytest.mark.parametrize("org,lang", list(itertools.product(ORGS, LANGS)))
def test_one_language_only(org, lang):
    for path in GETS:
        assert '"en":' not in ask(path.replace("{call_id}", "c1"), org, lang).text


@pytest.mark.parametrize("org,lang", list(itertools.product(ORGS, LANGS)))
def test_every_rating_points_to_its_passage(org, lang):
    for c in ask("/v1/calls", org, lang).json()["items"]:
        d = ask(f"/v1/calls/{c['id']}", org, lang).json()
        assert {p["criterion"] for p in d["passages"]} == {"country", "theme", "amount", "who", "time"}
        for p in d["passages"]:
            assert d["text"][p["start"]:p["end"]].strip()
            assert p["rating"] == c["criteria"][p["criterion"]]


@pytest.mark.parametrize("org,call,lang,amount,deadline", [
    ("savanna-vets", "c1", "en", "€15,000 to €50,000", "25 January 2027"),  # as in docs/design/pages/one-call.html
    ("savanna-vets", "c1", "de", "15.000 bis 50.000 €", "25. Januar 2027"),
    ("savanna-vets", "c1", "fr", "15 000 à 50 000 €", "25 janvier 2027"),
    ("mountain-water", "c4", "en", "up to €50,000", "5 March 2027"),
    ("mountain-water", "c4", "de", "bis zu 50.000 €", "5. März 2027"),
    ("mountain-water", "c4", "fr", "jusqu’à 50 000 €", "5 mars 2027"),
    ("mountain-water", "c1", "fr", "25 000 à 90 000 €", "1er février 2027"),
])
def test_a_call_writes_amounts_and_dates_as_people_do(org, call, lang, amount, deadline):
    """The ask: amounts and dates in a call read naturally in each language, and exactly these words are marked."""
    d = ask(f"/v1/calls/{call}", org, lang).json()
    marked = {p["criterion"]: d["text"][p["start"]:p["end"]] for p in d["passages"]}
    assert " ".join(marked["amount"].split()) == amount  # split() also takes the spaces that never end a line
    assert marked["time"] == deadline


@pytest.mark.parametrize("org", ORGS)
def test_numbers_match_the_lists(org):
    n, calls, src = ask("/v1/numbers", org).json(), ask("/v1/calls", org).json()["items"], ask("/v1/org/sources", org).json()["items"]
    assert n["calls"]["open"] == len(calls)
    for r in ("fit", "check", "unknown", "nofit"):
        assert n["calls"][r] == sum(c["rating"] == r for c in calls) == ask(f"/v1/calls?rating={r}", org).json()["total"]
    assert n["sources"]["answered"] == sum(s["ok"] for s in src)
    last4 = ask("/v1/money", org).json()["quarters"][-4:]
    assert n["money"]["granted"] == sum(q["granted"] for q in last4)


@pytest.mark.parametrize("org", ORGS)
def test_links_between_answers(org):
    calls, news = ({i["id"] for i in ask(p, org).json()["items"]} for p in ("/v1/calls", "/v1/news"))
    for n in ask("/v1/news", org).json()["items"]:
        assert n["call"] is None or n["call"] in calls
    refs = [t["ref"] for t in ask("/v1/me/tasks", org).json()["items"]] + [b["ref"] for b in ask("/v1/me/home", org).json()["brief"]]
    assert all(r["id"] in (calls if r["type"] == "call" else news) for r in refs)


def test_save_next_step_and_let_go():
    assert ask("/v1/calls/c1", method="PATCH", json={"step": "deciding"}).json()["owner"] == "clara"
    assert ask("/v1/calls/c1").json()["step"] == "deciding"
    assert ask("/v1/calls/c1", method="PATCH", json={"step": None}).json()["owner"] is None


def test_the_next_step_takes_a_call_to_the_sent_applications():
    """The button "Next step" of docs/design/pages/applications.html: Deciding, Writing, Sent. The person who has the call keeps it."""
    step = lambda name: ask("/v1/calls/c1", "savanna-vets", method="PATCH", json={"step": name}).json()
    before = ask("/v1/applications", "savanna-vets").json()["items"]
    assert [p["key"] for p in ask("/v1/calls/c1", "savanna-vets").json()["plan"]] == ["decide", "write", "check"]
    assert [p["key"] for p in step("writing")["plan"]] == ["write", "check"]  # it is decided now
    assert ask("/v1/applications", "savanna-vets").json()["items"] == before
    assert step("sent")["owner"] == "jonas"
    sent, *rest = ask("/v1/applications", "savanna-vets", "de").json()["items"]
    assert sent == {"id": "c1", "title": "Mobile Kliniken für Arbeitstiere", "funder": "Stiftung Weidegrund", "step": "sent", "amount": None, "currency": "EUR", "date": "2027-01-11", "owner": "jonas"}
    assert [a["id"] for a in rest] == [a["id"] for a in before]


def test_layout_is_saved_per_person():
    cards = [{"card": "calls", "w": 12, "h": 9}, {"card": "brief", "w": 8, "h": 8}]
    assert ask("/v1/me/layout", method="PUT", json=cards).json() == cards
    assert ask("/v1/me/home").json()["layout"] == cards
    assert ask("/v1/me/layout", method="PUT", json=cards + cards[:1]).status_code == 422
    assert ask("/v1/me/layout", method="PUT", json=[{"card": "calls", "w": 99, "h": 9}]).status_code == 422


def test_an_empty_layout_brings_back_the_first_cards():
    """The button "Reset" of the home page (docs/design/pages/home-move-the-cards.html) sends an empty list."""
    first = json.loads((Path(__file__).parents[1] / "api" / "data" / "lake-schools.json").read_text("utf-8"))["home"]["layout"]
    ask("/v1/me/layout", method="PUT", json=[{"card": "calls", "w": 12, "h": 9}])
    ask("/v1/me/layout", method="PUT", json=[])
    assert ask("/v1/me/home").json()["layout"] == first


def test_an_amount_always_names_its_currency():
    """The rule for the pages: every currency comes from the API, none is written into the code."""
    with pytest.raises(ValidationError, match="currency"):
        AmountRange(min=10000, max=50000)


def test_tasks_notes_sources_letter():
    assert ask("/v1/me/tasks/t1", method="PATCH", json={"done": True}).json()["done"] is True
    assert ask("/v1/calls/c1/notes", method="POST", json={"text": "Let us decide on Friday."}).status_code == 201
    assert len(ask("/v1/calls/c1/notes").json()["items"]) == 1
    assert ask("/v1/calls/c1/share", method="POST", json={"to": ["paul"]}).status_code == 202
    assert ask("/v1/calls/c1/share", method="POST", json={"to": ["nobody"]}).status_code == 422
    assert ask("/v1/org/sources/s1", method="PATCH", json={"on": False}).json()["on"] is False
    assert ask("/v1/letters/d2/send", method="POST").json()["state"] == "sent"


def test_one_ngo_never_sees_another():
    ask("/v1/calls/c1", method="PATCH", json={"step": "deciding"})
    assert ask("/v1/calls/c1", "mountain-water").json()["step"] is None
    assert ask("/v1/org", "somebody-else").status_code == 404


def test_openapi_file_is_up_to_date():
    file = Path(__file__).parents[1] / "openapi.json"
    assert json.loads(file.read_text("utf-8")) == app.openapi(), "Run: python scripts/export.py"
