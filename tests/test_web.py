"""The labels, the maps, the pictures and the finished pages fit together with the API."""
import json
import math
import re
from pathlib import Path
from typing import get_args

import pytest

from api import first_questions
from api import models as m

ROOT = Path(__file__).parents[1]
PUBLIC = ROOT / "web" / "public"
NGOS = [json.loads(f.read_text("utf-8")) for f in sorted((ROOT / "api" / "data").glob("*.json"))]
PAGES = sorted((ROOT / "docs" / "design" / "pages").glob("*.html"))


def labels(lang):
    def flat(part, path=""):
        for name, value in part.items():
            if isinstance(value, dict):
                yield from flat(value, f"{path}{name}.")
            else:
                yield path + name, value

    return dict(flat(json.loads((ROOT / "web" / "words" / f"{lang}.json").read_text("utf-8"))))


def values(text):
    return set(re.findall(r"{{(\w+)}}", text))


@pytest.mark.parametrize("lang", ["de", "fr"])
def test_every_label_exists_in_every_language(lang):
    assert list(labels(lang)) == list(labels("en"))


@pytest.mark.parametrize("lang", ["de", "fr"])
def test_labels_use_the_same_values(lang):
    english = labels("en")
    assert [k for k, text in labels(lang).items() if values(text) != values(english[k])] == []


@pytest.mark.parametrize("lang", ["en", "de", "fr"])
def test_no_label_is_empty_or_names_an_ngo(lang):
    names = re.compile("|".join(n for ngo in NGOS for n in [ngo["org"]["name"], *[c["name"][lang] for c in ngo["org"]["countries"]]]))
    for key, text in labels(lang).items():
        assert text and not names.search(str(text)), key


TOPICS = {story["topic"] for ngo in NGOS for story in ngo["news"]["items"]}


@pytest.mark.parametrize("group, wanted", [("rating", get_args(m.Rating)), ("result", get_args(m.Rating)), ("criterion", get_args(m.Criterion)), ("step", get_args(m.Step)), ("news.level", ["now", "watch", "info"]), ("news.topic", TOPICS),
                                           ("start.theme.options", first_questions.THEMES), ("start.who.options", first_questions.FORMS)])
def test_every_value_of_the_api_has_a_label(group, wanted):
    known = labels("en")
    assert wanted and [v for v in wanted if f"{group}.{v}" not in known] == []


@pytest.mark.parametrize("ngo", NGOS, ids=lambda n: n["org"]["id"])
def test_every_place_of_the_news_is_on_the_map(ngo):
    shapes = json.loads((PUBLIC / "maps" / f"{ngo['org']['map']}.json").read_text("utf-8"))
    proj, height = shapes["proj"], lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    assert set(shapes["countries"]) == {c["code"] for c in ngo["org"]["countries"]}
    for story in ngo["news"]["items"]:
        place = story["place"]
        assert 0 < math.radians(place["lon"] - proj["lon0"]) * proj["k"] < shapes["w"]
        assert 0 < (height(proj["latTop"]) - height(place["lat"])) * proj["k"] < shapes["h"]


@pytest.mark.parametrize("ngo", NGOS, ids=lambda n: n["org"]["id"])
def test_every_ngo_has_its_picture(ngo):
    names = {"lake": ["lake-morning", "lake-evening"]}.get(ngo["org"]["picture"], [ngo["org"]["picture"]])
    for name in names:
        assert (PUBLIC / "scenes" / f"{name}.webp").exists() and f"picture.{name}" in labels("en")


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.stem)
def test_pages_only_use_files_of_the_project(page):
    links = re.findall(r'(?:src|href)="([^"]+)"', page.read_text("utf-8"))
    assert links and [x for x in links if not (page.parent / x).exists()] == []
