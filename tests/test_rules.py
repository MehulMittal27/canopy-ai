"""The rules, and the example data against the rules."""
from datetime import date

import pytest

from api import rules, store

T = date(2027, 1, 11)


@pytest.mark.parametrize("low,high,result", [(None, None, "unknown"), (20000, 60000, "fit"), (None, 100000, "fit"), (40000, 120000, "check"), (150000, 240000, "nofit"), (1000, 5000, "nofit")])
def test_amount(low, high, result):
    assert rules.rate_amount(low, high, 10000, 100000) == result


@pytest.mark.parametrize("low,high,result", [(None, None, "unknown"), (150000, 240000, "fit"), (40000, 120000, "fit"), (None, 60000, "nofit")])
def test_amount_for_an_ngo_without_a_largest_one(low, high, result):
    """The ask: "more than €100,000" is an answer to question 3, docs/design/pages/first-questions-3.html"""
    assert rules.rate_amount(low, high, 100000, None) == result


@pytest.mark.parametrize("deadline,result", [(None, "fit"), (date(2027, 1, 25), "fit"), (date(2027, 1, 24), "check"), (date(2027, 1, 10), "nofit")])
def test_time(deadline, result):
    assert rules.rate_time(deadline, T, 14) == result


def test_country_theme_who():
    assert rules.rate_country(None, {"BI"}) == "unknown"
    assert rules.rate_country({"BI", "RW"}, {"BI"}) == "fit"
    assert rules.rate_country({"PE"}, {"BI"}) == "nofit"
    assert rules.rate_theme({"schools", "sport"}, {"schools"}) == "check"
    assert rules.rate_who({"university"}, "german_ev") == "nofit"
    assert rules.rate_who({"german_ev"}, "german_ev", needs_partner=True) == "check"


def test_missing_information_is_never_a_fit():
    assert rules.overall({"country": "unknown", "theme": "fit"}) == "unknown"
    assert rules.overall({"country": "unknown", "amount": "nofit"}) == "nofit"
    assert rules.overall({"country": "fit", "who": "check"}) == "check"


@pytest.mark.parametrize("org", store.orgs())
def test_example_data_follows_the_rules(org):
    store.reset()
    today, limit = store.today(org), store.records(org)["org"]["criteria"]
    for c in store.records(org)["calls"]["items"]:
        end = date.fromisoformat(c["deadline"]) if c["deadline"] else None
        a = c["amount"] or {"min": None, "max": None}
        assert c["criteria"]["time"] == rules.rate_time(end, today, limit["time"]["min_days"]), c["id"]
        assert c["criteria"]["amount"] == rules.rate_amount(a["min"], a["max"], limit["amount"]["min"], limit["amount"]["max"]), c["id"]
        assert c["rating"] == rules.overall(c["criteria"]), c["id"]
        assert c["plan"] == rules.plan(end, today, c["rating"], c["step"]), c["id"]
