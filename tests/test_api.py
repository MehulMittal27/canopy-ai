"""Every address answers for every NGO in every language, and the answer keeps the contract."""
import itertools
import json
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from api import store
from api.main import app
from api.models import AmountRange

VISITOR = uuid4()
client = TestClient(app, headers={"X-Visitor-Id": str(VISITOR)})
ORGS, LANGS = ("lake-schools", "savanna-vets", "mountain-water"), ("en", "de", "fr")
GETS = [r.path for r in app.routes if getattr(r, "methods", None) and "GET" in r.methods and r.path.startswith("/v1")]


@pytest.fixture(autouse=True)
def fresh():
    store.reset()
    with store.visit(VISITOR):
        yield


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


def test_the_amount_of_a_sent_application_reaches_the_card_and_the_chart():
    """The ask: when a call goes to Sent, the NGO says how much it asked for. The card and the chart show it, and it can wait."""
    vets = lambda path, **how: ask(path, "savanna-vets", **how)
    step = lambda name: vets("/v1/calls/c1", method="PATCH", json={"step": name})
    amount = lambda value: vets("/v1/calls/c1/amount", method="PUT", json={"amount": value})
    before = vets("/v1/money").json()
    assert amount(36000).status_code == 409  # it is not sent yet
    step("sent")
    assert vets("/v1/money").json() == before  # nobody has said how much
    assert amount(36000).json()["amount"] == 36000
    assert [(a["id"], a["amount"], a["currency"]) for a in vets("/v1/applications").json()["items"]] == [("c1", 36000, "EUR"), ("p1", 42000, "EUR"), ("p2", 28000, "EUR")]
    after = vets("/v1/money").json()["quarters"]
    assert after == before["quarters"][1:] + [{"quarter": "2027-Q1", "asked": 36000, "granted": 0, "waiting": 36000}]
    assert vets("/v1/numbers").json()["money"] == {"currency": "EUR", "asked": 204000, "granted": 80000, "waiting": 78000}  # the last four quarters
    amount(40000)
    assert vets("/v1/money").json()["quarters"][-1]["asked"] == 40000  # corrected, not added
    step("granted")
    assert vets("/v1/money").json()["quarters"][-1] == {"quarter": "2027-Q1", "asked": 40000, "granted": 40000, "waiting": 0}
    assert ask("/v1/money", "lake-schools").json()["quarters"][-1]["quarter"] == "2026-Q4"
    step("writing")
    assert vets("/v1/money").json() == before
    step("sent")
    assert vets("/v1/applications").json()["items"][0]["amount"] is None


@pytest.mark.parametrize("amount", [0, -5000, None, "many"])
def test_an_amount_that_makes_no_sense_is_not_saved(amount):
    ask("/v1/calls/c4", method="PATCH", json={"step": "sent"})
    assert ask("/v1/calls/c4/amount", method="PUT", json={"amount": amount}).status_code == 422
    assert ask("/v1/applications").json()["items"][0]["amount"] is None


def test_an_amount_keeps_the_currency_of_its_call():
    """The ask: in the call's currency. The chart has one currency and never adds up two."""
    before = ask("/v1/money").json()
    store.find("lake-schools", "calls", "c4")["amount"]["currency"] = "CHF"
    ask("/v1/calls/c4", method="PATCH", json={"step": "sent"})
    asked = ask("/v1/calls/c4/amount", method="PUT", json={"amount": 45000}).json()
    assert (asked["amount"], asked["currency"]) == (45000, "CHF")
    assert ask("/v1/money").json() == before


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


def change(org="lake-schools", **what):
    return ask("/v1/org", org, method="PATCH", json=what)


def test_the_picture_and_the_hour_of_an_ngo_are_saved():
    """The ask: everything a person changes under "Our NGO" is saved. docs/design/pages/our-ngo-look.html"""
    assert change(picture="village", ready_at="08:00").status_code == 200
    ngo, home = ask("/v1/org").json(), ask("/v1/me/home").json()
    assert (ngo["picture"], ngo["ready_at"]) == ("village", "08:00")
    assert (home["picture"], home["ready_at"]) == ("village", "06:00")  # this morning was ready at six, the new hour counts from tomorrow
    assert change(ready_at="25:00").status_code == 422


def test_new_criteria_are_saved_and_the_rules_rate_every_call_again():
    """The ask: a person can change the criteria. "These answers decide what Canopy brings you", docs/design/pages/our-ngo-criteria.html"""
    assert change(criteria={"theme": " Schools and books ", "amount": {"min": 10000, "max": 50000}, "time": {"min_days": 30}}).status_code == 200
    for lang in LANGS:  # nobody translates it, so the words of the person stand in every language
        assert ask("/v1/org", lang=lang).json()["criteria"]["theme"] == "Schools and books"
    now = ask("/v1/org").json()["criteria"]
    assert now["country"] == "Burundi, Rwanda, Tanzania"
    assert now["amount"] == {"min": 10000, "max": 50000, "currency": "EUR"}
    calls = {c["id"]: c for c in ask("/v1/calls").json()["items"]}
    assert {i: (c["criteria"]["amount"], c["criteria"]["time"], c["rating"]) for i, c in calls.items()} == {
        "c1": ("check", "check", "check"),  # 20,000 to 60,000, 18 days left
        "c2": ("check", "check", "check"),  # up to 100,000, 11 days left
        "c3": ("fit", "check", "check"),  # 10,000 to 25,000, 25 days left
        "c4": ("check", "fit", "check"),  # 30,000 to 80,000, 67 days left
        "c5": ("unknown", "fit", "unknown"),
        "c6": ("fit", "fit", "fit"),
        "c7": ("nofit", "fit", "nofit"),
    }
    assert change(criteria={"amount": {"max": 5000}}).json()["criteria"]["amount"] == {"min": None, "max": 5000, "currency": "EUR"}
    c1 = ask("/v1/calls/c1").json()
    assert (c1["rating"], c1["plan"]) == ("nofit", [])
    assert ask("/v1/numbers").json()["calls"] == {"open": 7, "fit": 0, "check": 1, "unknown": 1, "nofit": 5, "new": 2}  # only c2 has no lowest grant


def test_without_a_largest_amount_no_call_is_too_big():
    """The ask: the first questions offer "more than €100,000", docs/design/pages/first-questions-3.html"""
    assert change(criteria={"amount": {"min": 50000}}).json()["criteria"]["amount"] == {"min": 50000, "max": None, "currency": "EUR"}
    assert {c["id"]: c["criteria"]["amount"] for c in ask("/v1/calls").json()["items"]} == {
        "c1": "fit",  # 20,000 to 60,000
        "c2": "fit",  # up to 100,000
        "c3": "nofit",  # 10,000 to 25,000
        "c4": "fit",  # 30,000 to 80,000
        "c5": "unknown",
        "c6": "nofit",  # up to 15,000
        "c7": "fit",  # 150,000 to 240,000
    }


@pytest.mark.parametrize("criteria", [{"amount": {}}, {"amount": {"min": 50000, "max": 10000}}, {"amount": {"min": -1, "max": 10000}}, {"theme": "  "}, {"time": {"min_days": -1}}])
def test_criteria_that_make_no_sense_are_not_saved(criteria):
    before = ask("/v1/org").json()
    assert change(criteria=criteria).status_code == 422
    assert ask("/v1/org").json() == before


def test_a_source_that_is_switched_off_no_longer_counts():
    """docs/design/pages/our-ngo-sources.html. The weather service is the one that did not answer."""
    assert ask("/v1/numbers").json()["sources"] == {"total": 8, "answered": 7, "failed": ["Weather service"]}
    ask("/v1/org/sources/s8", method="PATCH", json={"on": False})
    assert ask("/v1/numbers").json()["sources"] == {"total": 7, "answered": 7, "failed": []}


def test_an_invitation_is_only_stored():
    """The ask: a person can invite a colleague, and invitations are only stored, never sent."""
    invite = lambda email: ask("/v1/org/invitations", method="POST", json={"email": email})
    assert invite(" nora@example.org ").json() == {"email": "nora@example.org", "by": "clara", "date": "2027-01-11"}
    assert invite("Nora@example.org").status_code == 201
    assert [i["email"] for i in ask("/v1/org/invitations").json()["items"]] == ["nora@example.org"]
    assert ask("/v1/org/invitations", "savanna-vets").json()["items"] == []
    assert [(p["id"], p["role"]) for p in ask("/v1/org/team").json()["items"]] == [("clara", "admin"), ("paul", "editor"), ("ida", "editor")]
    for wrong in ("nora", "nora@example", "a b@example.org", ""):
        assert invite(wrong).status_code == 422


# The answers to the five first questions make an NGO (api/README.md, "A new NGO")
GARDENS = {
    "name": "River Gardens", "person": "Ana", "countries": [{"code": "PE", "name": "Peru"}, {"code": "KE", "name": "Kenya"}], "theme": "Water, food",
    "amount": {"min": 10000, "max": 50000, "currency": "CHF"}, "who": "Swiss association", "time": {"min_days": 28},
}


def create(lang="en", **other):
    return client.post("/v1/orgs", json={**GARDENS, **other}, headers={"Accept-Language": lang})


def test_a_new_ngo_has_the_answers_of_the_person_and_nothing_else():
    created = create("de")
    assert created.status_code == 201 and created.json() == ask("/v1/org", "river-gardens").json() == {
        "id": "river-gardens", "name": "River Gardens", "short": "RG", "legal_form": "Swiss association", "field": "Water, food",
        "countries": [{"code": "PE", "name": "Peru"}, {"code": "KE", "name": "Kenya"}], "languages": ["de"], "ready_at": "06:00", "picture": "lake", "map": "ea",
        "criteria": {"country": "Peru, Kenya", "theme": "Water, food", "amount": {"min": 10000, "max": 50000, "currency": "CHF"}, "who": "Swiss association", "time": {"min_days": 28}},
    }
    assert ask("/v1/org/team", "river-gardens").json()["items"] == [{"id": "ana", "name": "Ana", "role": "admin"}]
    home = ask("/v1/me/home", "river-gardens").json()
    assert home["person"] == {"id": "ana", "name": "Ana"} and home["brief"] == [] and not {"rate", "money", "letter"} & {c["card"] for c in home["layout"]}
    numbers = ask("/v1/numbers", "river-gardens").json()
    assert numbers["calls"]["open"] == 0 and numbers["next_deadline"] is None and numbers["sources"] == {"total": 3, "answered": 0, "failed": []}
    money = ask("/v1/money", "river-gardens").json()
    assert money["currency"] == "CHF" and [q["quarter"] for q in money["quarters"]] == [q["quarter"] for q in ask("/v1/money").json()["quarters"]]


@pytest.mark.parametrize("lang", LANGS)
def test_every_address_answers_for_a_new_ngo(lang):
    create()
    for path in GETS:
        answer = ask(path.replace("{call_id}", "c1"), "river-gardens", lang)
        assert answer.status_code == (404 if "{call_id}" in path or path == "/v1/rates" else 200), path
        assert '"en":' not in answer.text, path


def test_first_tasks_belong_to_one_ngo():
    """The first day: a tick follows the NGO across languages, never to another NGO."""
    first, other = create().json()["id"], create().json()["id"]
    home = ask("/v1/me/home", first).json()
    assert home["first_day"] and not any(ask("/v1/me/home", org).json()["first_day"] for org in ORGS)
    tasks = ask("/v1/me/tasks", first).json()["items"]
    assert [(task["tab"], task["due"], task["done"]) for task in tasks] == [(tab, home["date"], False) for tab in ("look", "sources", "team")]
    path = f"/v1/me/tasks/{tasks[1]['id']}"
    assert ask(path, first, "de", method="PATCH", json={"done": True}).json() == {**tasks[1], "done": True}
    assert [task["done"] for task in ask("/v1/me/tasks", first, "fr").json()["items"]] == [False, True, False]
    assert ask("/v1/me/tasks", other).json()["items"] == tasks


def test_a_new_ngo_changes_its_own_things_only():
    create()
    assert ask("/v1/org", "river-gardens", method="PATCH", json={"criteria": {"amount": {"min": None, "max": 80000}, "theme": "Water"}}).json()["criteria"]["amount"] == {"min": None, "max": 80000, "currency": "CHF"}
    ask("/v1/org/sources/s1", "river-gardens", method="PATCH", json={"on": False})
    ask("/v1/org/invitations", "river-gardens", method="POST", json={"email": "ben@example.org"})
    assert ask("/v1/org/invitations", "river-gardens").json()["items"] == [{"email": "ben@example.org", "by": "ana", "date": "2027-01-11"}]
    for org in ORGS:
        assert ask("/v1/org/invitations", org).json()["items"] == [] and ask("/v1/org/sources", org).json()["items"][0]["on"]
    create(name="Hill Library")
    assert ask("/v1/org/sources", "hill-library").json()["items"][0]["on"] and ask("/v1/org", "hill-library").json()["criteria"]["theme"] == "Water, food"


def test_the_first_questions_offer_every_country_its_own_currency():
    """The ask: amounts use the NGO's currency, not always euros."""
    offer = client.get("/v1/first-questions").json()  # without X-Org: the person has no NGO yet
    currency = {country: c for c in offer["currencies"] for country in c["countries"]}
    assert len(currency) == sum(len(c["countries"]) for c in offer["currencies"]) == 197
    assert {code: currency[code]["code"] for code in offer["countries"]} == {"BI": "BIF", "KE": "KES", "NP": "NPR", "PE": "PEN", "DE": "EUR"}
    assert {f["key"]: f["currency"] for f in offer["forms"]} == {"german_ev": "EUR", "austrian": "EUR", "swiss": "CHF", "french": "EUR", "local": None}
    assert (currency["DE"]["steps"], currency["KE"]["steps"]) == ([10_000, 50_000, 100_000], [1_000_000, 5_000_000, 10_000_000])
    assert offer["currency"] == "EUR" and offer["min_days"] == [7, 14, 28, 56]


def test_a_person_who_goes_back_corrects_the_new_ngo():
    """The ask: the last page of the first questions has a "Back", docs/design/pages/first-questions-6.html"""
    create()
    answers = {**GARDENS, "name": "River Kitchens", "theme": "Food", "amount": {"min": 10_000_000, "currency": "KES"}}
    corrected = client.put("/v1/orgs/river-gardens", json=answers)
    assert corrected.status_code == 200 and corrected.json() == ask("/v1/org", "river-gardens").json()
    assert (corrected.json()["name"], corrected.json()["field"], corrected.json()["criteria"]["amount"]) == ("River Kitchens", "Food", {"min": 10_000_000, "max": None, "currency": "KES"})
    assert len(store.orgs()) == len(ORGS) + 1
    before = ask("/v1/org").json()
    assert client.put("/v1/orgs/lake-schools", json=answers).status_code == 409  # its first morning is long over
    assert client.put("/v1/orgs/somebody-else", json=answers).status_code == 404
    assert ask("/v1/org").json() == before and "somebody-else" not in store.orgs()


def test_two_ngos_can_have_the_same_name():
    ids = [create(name=name).json()["id"] for name in ("Lake Schools", "Lake Schools", "Écoles du Lac", "水")]
    assert ids == ["lake-schools-2", "lake-schools-3", "ecoles-du-lac", "ngo"]
    assert ask("/v1/org").json()["criteria"]["amount"]["currency"] == "EUR" and ask("/v1/org", "ngo").json()["name"] == "水"


@pytest.mark.parametrize("codes,map", [(["BI"], "bi"), (["MW"], "ea"), (["PE", "NP", "BI"], "np"), (["PE"], None)])
def test_the_first_country_with_a_map_decides_the_map(codes, map):
    assert create(countries=[{"code": code, "name": code} for code in codes]).json()["map"] == map


@pytest.mark.parametrize("wrong", [
    {"name": " "}, {"person": ""}, {"countries": []}, {"countries": [{"code": "Peru", "name": "Peru"}]}, {"theme": " "}, {"who": ""}, {"time": {"min_days": -1}},
    {"amount": {"currency": "EUR"}}, {"amount": {"min": 10000, "max": 50000}}, {"amount": {"min": 10000, "max": 50000, "currency": "euro"}}, {"amount": {"min": 60000, "max": 50000, "currency": "EUR"}},
])
def test_answers_that_make_no_sense_create_no_ngo(wrong):
    assert create(**wrong).status_code == 422
    assert tuple(sorted(store.orgs())) == tuple(sorted(ORGS))


def test_one_ngo_never_sees_another():
    ask("/v1/calls/c1", method="PATCH", json={"step": "deciding"})
    assert ask("/v1/calls/c1", "mountain-water").json()["step"] is None
    assert ask("/v1/org", "somebody-else").status_code == 404


# Public demo: a visitor sees only their own changes, even with the same X-Org and call ids.
def test_two_visitors_have_independent_examples():
    other = TestClient(app, headers={"X-Visitor-Id": str(uuid4())})
    original = TestClient(app)
    before = {path: original.get(path).json() for path in (
        "/v1/org", "/v1/org/invitations", "/v1/calls/c1", "/v1/calls/c1/notes", "/v1/me/home", "/v1/applications",
    )}
    client.post("/v1/org/invitations", json={"email": "ana@example.org"}).raise_for_status()
    client.post("/v1/calls/c1/notes", json={"text": "Check on Friday"}).raise_for_status()
    client.patch("/v1/org", json={"picture": "village"}).raise_for_status()
    client.patch("/v1/calls/c1", json={"step": "sent"}).raise_for_status()
    client.put("/v1/calls/c1/amount", json={"amount": 45000}).raise_for_status()
    client.put("/v1/me/layout", json=[{"card": "tasks", "w": 4, "h": 7}]).raise_for_status()
    created = create().json()["id"]
    for reader in (other, original):
        assert reader.get("/v1/org", headers={"X-Org": created}).status_code == 404
        assert {path: reader.get(path).json() for path in before} == before
    other.patch("/v1/calls/c1", json={"step": "writing"}).raise_for_status()
    assert other.post("/v1/orgs", json={**GARDENS, "person": "Sam"}).json()["id"] == created
    assert ask("/v1/me/home", created).json()["person"]["name"] == "Ana"
    assert ask("/v1/calls/c1").json()["step"] == "sent"
    assert ask("/v1/applications").json()["items"][0]["amount"] == 45000
    assert ask("/v1/me/home").json()["picture"] == "village"
    assert ask("/v1/calls/c1/notes").json()["items"][0]["text"] == "Check on Friday"
    invitations = ask("/v1/org/invitations")
    assert invitations.json()["items"][0]["email"] == "ana@example.org"
    assert "no-store" in invitations.headers["cache-control"]


def test_anonymous_demo_is_read_only():
    reader = TestClient(app)
    for method, path, body in [("PATCH", "/v1/org", {"picture": "village"}), ("POST", "/v1/orgs", GARDENS), ("PUT", "/v1/me/layout", [])]:
        answer = reader.request(method, path, json=body)
        assert answer.status_code == 403 and "X-Visitor-Id" in answer.json()["detail"]
    assert reader.get("/v1/org").json()["picture"] == "lake"
    assert reader.get("/v1/org", headers={"X-Visitor-Id": "not-a-uuid"}).status_code == 422


def test_the_201st_visitor_replaces_the_least_recently_used_copy():
    path = "/v1/org/invitations"
    older = TestClient(app, headers={"X-Visitor-Id": str(uuid4())})
    client.post(path, json={"email": "ana@example.org"}).raise_for_status()
    older.post(path, json={"email": "sam@example.org"}).raise_for_status()
    for _ in range(198):
        client.get("/v1/org", headers={"X-Visitor-Id": str(uuid4())}).raise_for_status()
    assert client.get(path).json()["items"][0]["email"] == "ana@example.org"
    client.get("/v1/org", headers={"X-Visitor-Id": str(uuid4())}).raise_for_status()
    assert older.get(path).json()["items"] == []
    assert client.get(path).json()["items"][0]["email"] == "ana@example.org"


def test_openapi_file_is_up_to_date():
    file = Path(__file__).parents[1] / "openapi.json"
    assert json.loads(file.read_text("utf-8")) == app.openapi(), "Run: python scripts/export.py"
