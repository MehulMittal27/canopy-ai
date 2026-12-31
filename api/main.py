"""Canopy example backend. Start it with:  uvicorn api.main:app --reload"""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import UUID4

from . import first_questions, store
from . import models as m


# The async dependency sets the request context before FastAPI copies it into worker threads.
async def visitor(request: Request, response: Response, x_visitor_id: Annotated[UUID4 | None, Header(description="Random browser id. Without it the examples are read-only.")] = None):
    if x_visitor_id is None and request.method not in ("GET", "HEAD"):
        raise HTTPException(403, "The examples are read-only without an X-Visitor-Id header.")
    response.headers["Cache-Control"] = "private, no-store"
    with store.visit(x_visitor_id):
        yield


app = FastAPI(
    dependencies=[Depends(visitor)],
    title="Canopy API",
    version="0.2.0",
    description="Everything the Canopy pages ask for. The answers are example data. All NGOs, people, calls, funders and news stories are made up.",
)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://localhost:3000"], allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Org-Missing"])


# ---------- who asks, for which NGO, in which language ----------
class Who:
    def __init__(self, org: str, lang: str, person: str):
        self.org, self.lang, self.person = org, lang, person


def language(accept_language: Annotated[str, Header(description="en, de or fr")] = "en") -> str:
    return next((p.strip()[:2].lower() for p in accept_language.split(",") if p.strip()[:2].lower() in store.LANGS), "en")


Lang = Annotated[str, Depends(language)]


def need_org(org: str) -> None:
    if org not in store.orgs():
        raise HTTPException(404, "This NGO does not exist, or you do not belong to it.", headers={"X-Org-Missing": "1"})


def who(lang: Lang, x_org: Annotated[str, Header(description="Which NGO. A person can belong to several.")] = "lake-schools") -> Who:
    """In the real backend this checks the Keycloak token and sets the NGO for row-level security."""
    need_org(x_org)
    return Who(x_org, lang, store.get(x_org, "home", lang)["person"]["id"])


Me = Annotated[Who, Depends(who)]


def need(item, what: str):
    if item is None:
        raise HTTPException(404, f"This {what} does not exist.")
    return item


# ---------- a new NGO ----------
@app.get("/v1/first-questions", response_model=m.FirstQuestions, tags=["NGO"], summary="What the five first questions offer")
def get_first_questions():
    return first_questions.offer()


@app.post("/v1/orgs", response_model=m.Org, status_code=201, tags=["NGO"], summary="Create an NGO")
def post_org(answers: m.OrgIn, lang: Lang):
    """Needs no `X-Org`: the answer has the id for it. The NGO starts with three tasks and no calls or news."""
    return store.get(store.add_org(answers.model_dump(), lang), "org", lang)


@app.put("/v1/orgs/{org_id}", response_model=m.Org, tags=["NGO"], summary="Correct the first answers")
def put_org(org_id: str, answers: m.OrgIn, lang: Lang):
    """For a person who goes back from the last page of the first questions. The NGO keeps its id and starts again with the new answers."""
    need_org(org_id)
    if not store.is_new(org_id):
        raise HTTPException(409, "This NGO has started already.")
    return store.get(store.add_org(answers.model_dump(), lang, org_id), "org", lang)


# ---------- the NGO ----------
@app.get("/v1/org", response_model=m.Org, tags=["NGO"], summary="Name, countries, picture and the five criteria")
def get_org(me: Me):
    return store.get(me.org, "org", me.lang)


@app.patch("/v1/org", response_model=m.Org, tags=["NGO"], summary="Change the picture, the hour or the criteria")
def patch_org(change: m.OrgPatch, me: Me):
    """A new amount or a new number of days gives every call a new rating, by the fixed rules."""
    store.change_org(me.org, change.model_dump())
    return store.get(me.org, "org", me.lang)


@app.get("/v1/org/team", response_model=m.People, tags=["NGO"], summary="The people of the NGO")
def get_team(me: Me):
    return store.get(me.org, "team", me.lang)


@app.get("/v1/org/invitations", response_model=m.Invitations, tags=["NGO"], summary="Colleagues who were invited")
def get_invitations(me: Me):
    return {"items": store.invitations(me.org)}


@app.post("/v1/org/invitations", response_model=m.Invitation, status_code=201, tags=["NGO"], summary="Invite a colleague")
def post_invitation(invitation: m.InvitationIn, me: Me):
    """The invitation is only stored. Canopy sends no message."""
    return store.invite(me.org, me.person, invitation.email)


@app.get("/v1/org/sources", response_model=m.Sources, tags=["NGO"], summary="Which sources are read, and which did not answer")
def get_sources(me: Me):
    return store.get(me.org, "sources", me.lang)


@app.patch("/v1/org/sources/{source_id}", response_model=m.Source, tags=["NGO"], summary="Switch a source on or off")
def patch_source(source_id: str, change: m.SourcePatch, me: Me):
    source = need(store.find(me.org, "sources", source_id), "source")
    source["on"] = change.on
    return store.in_lang(source, me.lang)


# ---------- home ----------
@app.get("/v1/me/home", response_model=m.Home, tags=["Home"], summary="Card “Good morning”: the brief, the picture and the order of the cards")
def get_home(me: Me):
    return {
        **store.get(me.org, "home", me.lang), "first_day": store.is_new(me.org),
        "picture": store.records(me.org)["org"]["picture"], "layout": store.layout(me.org, me.person),
    }


@app.put("/v1/me/layout", response_model=list[m.LayoutCard], tags=["Home"], summary="Save the order and size of the cards")
def put_layout(cards: list[m.LayoutCard], me: Me):
    """An empty list brings back the cards every person starts with. The next `/v1/me/home` has them."""
    if len({c.card for c in cards}) != len(cards):
        raise HTTPException(422, "Each card can be on the page only once.")
    return store.save_layout(me.org, me.person, [c.model_dump() for c in cards])


@app.get("/v1/me/tasks", response_model=m.Tasks, tags=["Home"], summary="Card “Needs you today”")
def get_tasks(me: Me):
    return store.get(me.org, "tasks", me.lang)


@app.patch("/v1/me/tasks/{task_id}", response_model=m.Task | m.FirstTask, tags=["Home"], summary="Mark a task as done")
def patch_task(task_id: str, change: m.TaskPatch, me: Me):
    task = need(store.find(me.org, "tasks", task_id), "task")
    task["done"] = change.done
    return store.in_lang(task, me.lang)


@app.get("/v1/me/notifications", response_model=m.Notifications, tags=["Home"], summary="The list behind the bell")
def get_notifications(me: Me):
    return store.get(me.org, "notifications", me.lang)


@app.get("/v1/numbers", response_model=m.Numbers, tags=["Home"], summary="The four number cards")
def get_numbers(me: Me):
    return store.numbers(me.org, me.lang)


# ---------- funding calls ----------
@app.get("/v1/calls", response_model=m.Calls, tags=["Funding"], summary="Card “Funding calls and their deadlines”, and the funding page")
def get_calls(me: Me, sort: Literal["deadline", "published"] = "deadline", rating: Annotated[list[m.Rating] | None, Query()] = None, q: str = ""):
    items = store.get(me.org, "calls", me.lang)["items"]
    if rating:
        items = [c for c in items if c["rating"] in rating]
    if q:
        items = [c for c in items if q.lower() in f"{c['title']} {c['funder']}".lower()]
    if sort == "deadline":
        items.sort(key=lambda c: (c["deadline"] is None, c["deadline"] or ""))
    else:
        items.sort(key=lambda c: c["published"], reverse=True)
    return {"items": items, "total": len(items)}


@app.get("/v1/calls/{call_id}", response_model=m.CallDetail, tags=["Funding"], summary="One call with its text and the passage behind every rating")
def get_call(call_id: str, me: Me):
    call = store.in_lang(need(store.find(me.org, "calls", call_id), "call"), me.lang)
    text, passages = store.call_text(me.org, call, me.lang)
    return {**call, "text": text, "passages": passages}


@app.patch("/v1/calls/{call_id}", response_model=m.Call, tags=["Funding"], summary="Save a call, take the next step, or let it go (step: null)")
def patch_call(call_id: str, change: m.CallPatch, me: Me):
    call = need(store.find(me.org, "calls", call_id), "call")
    store.set_step(me.org, call, change.step, (change.owner or call["owner"] or me.person) if change.step else None)
    return store.in_lang(call, me.lang)


@app.put("/v1/calls/{call_id}/amount", response_model=m.Application, tags=["Funding"], summary="Say how much the NGO asked for")
def put_amount(call_id: str, asked: m.AmountIn, me: Me):
    """For a call that was sent. From then on the application and the card “Asked for and granted” have the amount."""
    call = need(store.find(me.org, "calls", call_id), "call")
    if call["step"] not in store.SENT:
        raise HTTPException(409, "This call was not sent yet.")
    store.set_amount(me.org, call_id, asked.amount)
    return next(a for a in store.applications(me.org, me.lang) if a["id"] == call_id)


@app.get("/v1/calls/{call_id}/notes", response_model=m.Notes, tags=["Funding"], summary="Notes of the team")
def get_notes(call_id: str, me: Me):
    need(store.find(me.org, "calls", call_id), "call")
    return {"items": store.notes(me.org, call_id)}


@app.post("/v1/calls/{call_id}/notes", response_model=m.Note, status_code=201, tags=["Funding"], summary="Write a note")
def post_note(call_id: str, note: m.NoteIn, me: Me):
    need(store.find(me.org, "calls", call_id), "call")
    entry = {"who": me.person, "date": store.today(me.org).isoformat(), "text": note.text}
    store.add_note(me.org, call_id, entry)
    return entry


@app.post("/v1/calls/{call_id}/share", status_code=202, tags=["Funding"], summary="Show a call to colleagues")
def post_share(call_id: str, share: m.ShareIn, me: Me):
    need(store.find(me.org, "calls", call_id), "call")
    team = {p["id"] for p in store.get(me.org, "team", me.lang)["items"]}
    if unknown := set(share.to) - team:
        raise HTTPException(422, f"Not in this team: {', '.join(sorted(unknown))}")
    return {"sent_to": share.to}


@app.get("/v1/applications", response_model=m.Applications, tags=["Funding"], summary="Applications that were sent or granted")
def get_applications(me: Me):
    return {"items": store.applications(me.org, me.lang)}


@app.get("/v1/money", response_model=m.Money, tags=["Funding"], summary="Card “Asked for and granted”")
def get_money(me: Me, by: Literal["quarter"] = "quarter"):
    return store.money(me.org)


# ---------- news ----------
@app.get("/v1/news", response_model=m.NewsList, tags=["News"], summary="Card “Where you work, this week”: list and map")
def get_news(me: Me, days: Annotated[int, Query(ge=1, le=90)] = 7, country: str | None = None, topic: str | None = None):
    now = store.today(me.org)
    keep = lambda n: (now - m.date.fromisoformat(n["date"])).days < days and (not country or n["place"]["country"] == country) and (not topic or n["topic"] == topic)
    return {"items": [n for n in store.get(me.org, "news", me.lang)["items"] if keep(n)]}


# ---------- the other cards ----------
@app.get("/v1/rates", response_model=m.Rate, tags=["Other cards"], summary="Card “Exchange rate”")
def get_rate(me: Me, pair: Annotated[str | None, Query(examples=["EUR-BIF"])] = None):
    rate = need(store.get(me.org, "rate", me.lang), "exchange rate")
    if pair and pair != f"{rate['base']}-{rate['quote']}":
        raise HTTPException(404, "The example has only one pair per NGO.")
    return rate


@app.get("/v1/node/status", response_model=m.NodeStatus, tags=["Other cards"], summary="Card “Your own server”")
def get_node(me: Me):
    return store.get(me.org, "node", me.lang)


@app.get("/v1/letters/next", response_model=m.Letter, tags=["Other cards"], summary="Card “Friday letter”")
def get_letter(me: Me):
    return store.get(me.org, "letter", me.lang)


@app.post("/v1/letters/{letter_id}/send", response_model=m.Letter, tags=["Other cards"], summary="Send the letter now")
def send_letter(letter_id: str, me: Me):
    letter = store.records(me.org)["letter"]
    if letter["id"] != letter_id:
        raise HTTPException(404, "This letter does not exist.")
    letter["state"] = "sent"
    return store.in_lang(letter, me.lang)
