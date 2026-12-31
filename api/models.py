"""The contract between the backend and the pages.

Every card of the design is filled by one of these answers. If a field changes here,
the OpenAPI file and the TypeScript types change with it (see README, "Change something").
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, model_validator

Rating = Literal["fit", "check", "unknown", "nofit"]
Criterion = Literal["country", "theme", "amount", "who", "time"]
Step = Literal["deciding", "writing", "sent", "granted"]
Card = Literal["brief", "tasks", "numbers", "calls", "places", "rate", "node", "money", "letter"]
OwnWords = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


# ---------- the NGO ----------
class Country(BaseModel):
    code: str = Field(pattern=r"^[A-Z]{2}$", description="Two letters, ISO 3166", examples=["KE"])
    name: OwnWords


class AmountRange(BaseModel):
    min: int | None = Field(description="Missing when the text only says 'up to'")
    max: int
    currency: str


class OrgRange(BaseModel):
    """What an NGO needs for a project. At least one of the two amounts is there."""

    min: int | None = Field(description="Null when every small amount is welcome")
    max: int | None = Field(description="Null when no amount is too much")
    currency: str


class TimeRule(BaseModel):
    min_days: int = Field(ge=0, description="The NGO needs at least this many days to apply")


class Criteria(BaseModel):
    """The five answers an NGO gives once. They decide every rating."""

    country: str
    theme: str
    amount: OrgRange
    who: str
    time: TimeRule


class Org(BaseModel):
    id: str
    name: str
    short: str = Field(description="Two letters for the small square in the top bar")
    legal_form: str
    field: str = Field(description="One line: what the NGO works on")
    countries: list[Country]
    languages: list[str]
    ready_at: str = Field(description="When the morning must be ready", examples=["06:00"])
    picture: str = Field(description="lake (changes with the time of day), lake-morning, lake-evening, village, savanna, mountains, or the address of the NGO's own photo")
    map: str | None = Field(description="Which map the page draws. Null while there is no map of these countries")
    criteria: Criteria


class Person(BaseModel):
    id: str
    name: str


class Member(Person):
    role: Literal["admin", "editor"]


class Invitation(BaseModel):
    """A colleague who should join. It is only stored, nobody gets a message."""

    email: str
    by: str = Field(description="Id of the person who invites")
    date: date


class Source(BaseModel):
    id: str
    name: str
    on: bool
    ok: bool = Field(description="False when the source did not answer in the last run")
    read_at: datetime | None = Field(description="Null with ok: a new source, nobody has read it yet")


# ---------- home ----------
class Ref(BaseModel):
    type: Literal["call", "news"]
    id: str


class BriefLine(BaseModel):
    kind: Literal["call", "news", "rule"]
    ref: Ref
    text: str = Field(description="One sentence or two. Words between ** are shown bold.")


class LayoutCard(BaseModel):
    card: Card
    w: int = Field(ge=3, le=12, description="Width in columns, the page has 12")
    h: int = Field(ge=2, le=12, description="Height in rows of 44 px")


class Home(BaseModel):
    date: date
    first_day: bool = Field(description="Before the first morning brief. Tomorrow’s hour is org.ready_at.")
    ready_at: str = Field(description="When this morning was ready. A new hour of the NGO counts from tomorrow")
    person: Person
    picture: str
    brief: list[BriefLine] = Field(max_length=3)
    layout: list[LayoutCard]


class Task(BaseModel):
    id: str
    text: str
    note: str
    due: date
    ref: Ref
    done: bool


class FirstTask(BaseModel):
    """The tab in Our NGO also names the label for this first task."""

    id: str
    tab: Literal["look", "sources", "team"]
    due: date
    done: bool


class CallNumbers(BaseModel):
    open: int
    fit: int
    check: int
    unknown: int
    nofit: int
    new: int = Field(description="Published in the last four days")


class NextDeadline(BaseModel):
    call: str
    title: str
    date: date
    days: int


class MoneyNumbers(BaseModel):
    currency: str
    asked: int
    granted: int
    waiting: int


class SourceNumbers(BaseModel):
    total: int
    answered: int
    failed: list[str] = Field(description="Names of the sources that did not answer")


class Numbers(BaseModel):
    calls: CallNumbers
    next_deadline: NextDeadline | None
    money: MoneyNumbers = Field(description="The last four quarters")
    sources: SourceNumbers


class Notification(BaseModel):
    who: str = Field(description="A person's id, or 'canopy'")
    text: str
    object: str
    days_ago: int


# ---------- funding calls ----------
class CriteriaResult(BaseModel):
    """One result per criterion. Missing information is 'unknown', never a guess."""

    country: Rating
    theme: Rating
    amount: Rating
    who: Rating
    time: Rating


class PlanStep(BaseModel):
    key: Literal["decide", "write", "check"]
    until: date


class Call(BaseModel):
    id: str
    title: str
    short: str = Field(description="Two or three words for small places")
    funder: str
    amount: AmountRange | None = Field(description="Null when the call names no amount")
    deadline: date | None = Field(description="Null when people can apply at any time")
    published: date
    new: bool
    url: str
    rating: Rating
    criteria: CriteriaResult
    plan: list[PlanStep] = Field(description="Empty when the call does not fit or is not clear")
    step: Step | None = Field(description="Null until somebody saves the call")
    owner: str | None


class Passage(BaseModel):
    """Where in the text a rating comes from."""

    criterion: Criterion
    rating: Rating
    start: int
    end: int
    page: int


class CallDetail(Call):
    text: str = Field(description="The text of the call in the asked language")
    passages: list[Passage]


class CallPatch(BaseModel):
    step: Step | None = None
    owner: str | None = None


class AmountIn(BaseModel):
    amount: int = Field(gt=0, description="What the NGO asked for, in the currency of the call")


class Note(BaseModel):
    who: str
    date: date
    text: str


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class ShareIn(BaseModel):
    to: list[str] = Field(min_length=1, description="Ids of the people")
    note: str = ""


class Application(BaseModel):
    id: str
    title: str
    funder: str
    step: Literal["sent", "granted"]
    amount: int | None = Field(description="What the NGO asked for. Null while nobody has said how much")
    currency: str
    date: date
    owner: str


# ---------- news ----------
class Place(BaseModel):
    name: str
    lat: float
    lon: float
    country: str


class News(BaseModel):
    id: str
    date: date
    level: Literal["now", "watch", "info"]
    topic: str
    title: str
    why: str = Field(description="One sentence: why this matters to this NGO")
    source: str
    url: str
    place: Place
    call: str | None = Field(description="Id of an open call that fits the story")


# ---------- the other cards ----------
class Quarter(BaseModel):
    quarter: str = Field(examples=["2026-Q4"])
    asked: int
    granted: int
    waiting: int


class Money(BaseModel):
    currency: str
    quarters: list[Quarter]


class Rate(BaseModel):
    base: str
    quote: str
    value: float
    amount: int = Field(description="The amount the page shows first")
    source: str
    date: date
    history: list[float] = Field(description="One value per day, oldest first")


class NodeStatus(BaseModel):
    """What the NGO's own server tells the cloud. Never a file name, never a text."""

    connected: bool
    done_this_week: int
    running: int
    waiting: int
    last_seen: datetime | None


class Letter(BaseModel):
    id: str
    for_: str = Field(alias="for")
    send_on: date
    state: Literal["draft", "sent"]
    points: list[str]

    model_config = {"populate_by_name": True}


# ---------- lists ----------
class People(BaseModel):
    items: list[Member]


class Invitations(BaseModel):
    items: list[Invitation]


class Sources(BaseModel):
    items: list[Source]


class Tasks(BaseModel):
    items: list[Task | FirstTask]


class Calls(BaseModel):
    items: list[Call]
    total: int


class Notes(BaseModel):
    items: list[Note]


class Applications(BaseModel):
    items: list[Application]


class NewsList(BaseModel):
    items: list[News]


class Notifications(BaseModel):
    items: list[Notification]


class RangePatch(BaseModel):
    """In the currency the NGO already uses."""

    min: int | None = Field(default=None, ge=0, description="Missing when every small amount is welcome")
    max: int | None = Field(default=None, gt=0, description="Missing when no amount is too much")

    @model_validator(mode="after")
    def in_order(self):
        if not self.min and self.max is None:
            raise ValueError("One of the two amounts is needed.")
        if self.min is not None and self.max is not None and self.min > self.max:
            raise ValueError("The smallest amount is higher than the largest one.")
        return self


class CriteriaPatch(BaseModel):
    """Only the criteria that change. What a person writes counts in every language."""

    country: OwnWords | None = None
    theme: OwnWords | None = None
    amount: RangePatch | None = None
    who: OwnWords | None = None
    time: TimeRule | None = None


class OrgPatch(BaseModel):
    ready_at: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    picture: str | None = Field(default=None, min_length=1)
    criteria: CriteriaPatch | None = None


class FirstRange(RangePatch):
    """The first amounts of a new NGO. They decide its currency."""

    currency: str = Field(pattern=r"^[A-Z]{3}$", description="Three letters, ISO 4217", examples=["EUR"])


class CurrencyChoice(BaseModel):
    code: str = Field(description="Three letters, ISO 4217", examples=["KES"])
    countries: list[str] = Field(description="Every country that uses it, two letters, ISO 3166")
    steps: list[int] = Field(description="Question 3: up to the first amount, from one to the next, more than the last")


class FormChoice(BaseModel):
    key: Literal["german_ev", "austrian", "swiss", "french", "local"]
    currency: str | None = Field(description="The currency of an NGO of this form. Null for a local NGO: it has the one of the first country it chose")


class FirstQuestions(BaseModel):
    """What a person can choose from in the five first questions. The pages have the labels."""

    countries: list[str] = Field(description="The countries the page shows first. All of them are in `currencies`")
    themes: list[Literal["schools", "health", "water", "animals", "food", "climate", "women", "refugees"]]
    currency: str = Field(description="Question 3 is asked in it until question 4 says who the NGO is")
    currencies: list[CurrencyChoice]
    forms: list[FormChoice]
    min_days: list[int] = Field(description="Question 5, in days")


class OrgIn(BaseModel):
    """The names, and the answers to the five first questions. What a person writes counts in every language."""

    name: OwnWords
    person: OwnWords = Field(description="First name of the person who creates the NGO and looks after it. The real log in will know it")
    countries: list[Country] = Field(min_length=1)
    theme: OwnWords
    amount: FirstRange
    who: OwnWords
    time: TimeRule


class InvitationIn(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]


class TaskPatch(BaseModel):
    done: bool


class SourcePatch(BaseModel):
    on: bool
