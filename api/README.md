# The API

A small backend that answers every address the new design asks for. The frontend can start on it today. The backend can replace the example data one function at a time.

All NGOs, people, calls, funders and news stories in the example data are made up.

## Try it

Run these commands in the main folder of the project:

```bash
pip install -r requirements.txt -r requirements-dev.txt
uvicorn api.main:app --reload
curl -H "X-Org: savanna-vets" -H "Accept-Language: de" "http://localhost:8000/v1/calls?sort=deadline"
```

`X-Org` chooses the NGO: `lake-schools`, `savanna-vets` or `mountain-water`. `Accept-Language` chooses the language: `en`, `de` or `fr`.

## Visitor copies

Without `X-Visitor-Id`, reads show the unchanged examples. Changes return `403` with an explanation. The browser sends the same random UUID (version 4) on every request. An invalid ID returns `422`.

Each ID has its own NGOs, invitations, notes, pictures, application steps and other changes. The example API keeps at most 200 visitor copies in memory per instance. A read or a write counts as a visit. When a new visitor needs room, the least recently used copy goes first. A restart or a different instance can also lose changes. A missing NGO returns `404` with `X-Org-Missing: 1`, so the demo can return to the examples without confusing it with a missing call.

**Use made-up data only.** The ID separates visitors but does not prove who they are. Anyone with the ID can read or change that copy.

## The files

| File | What it does |
| --- | --- |
| `api/models.py` | The contract: every field of every answer |
| `api/main.py` | 26 addresses |
| `api/first_questions.py` | What a person can choose from in the first questions, and the currency of every country |
| `api/rules.py` | The fixed rules for the five criteria and for the plan until the deadline |
| `api/store.py` | Where the answers come from. The only file that changes when Postgres arrives |
| `api/data/` | Example data for three NGOs in three languages |
| `openapi.json`, `web/types.ts` | Made from the models by `scripts/export.py`. Never edit them by hand |
| `tests/` | 314 tests. They also check that the example data follows the rules, and that labels, maps and pages fit to it |

## Where each card gets its data

The page takes the order and the size of the cards from the answer of `/v1/me/home`. A person who moves a card saves the new order with `PUT /v1/me/layout`. An empty list brings back the cards every person starts with.

"Have" means the column exists in the tables of the prototype (`prototype/supabase/migrations`).

| Card | Address | Have | Still needed |
| --- | --- | --- | --- |
| Good morning | `/v1/me/home` | `dashboard_layouts.layout_json` for the order of the cards | Three sentences per morning. Rules choose them: the best call, the most urgent story, one change to know. A model only writes the wording |
| Needs you today | `/v1/me/tasks` | – | A table `tasks`. Rows come from two rules (a decision date is near, a story has the level "now") or from a person |
| Four numbers | `/v1/numbers` | Counts from `funding_opportunities` | A log of every source run. The example counts its lists on every request |
| Funding calls | `/v1/calls` | `funding_opportunities`: `title`, `funder`, `amount_min`, `amount_max`, `amount_currency`, `deadline`, `published_date`, `source_url`, `raw_text` | One row per criterion (result, passage, page), `step`, `owner`, titles in English and French |
| Where you work | `/v1/news` | `news_items`: `headline`, `source`, `source_url`, `topic`, `published_at`, `ai_priority` (red, amber, green are now, watch, info), `ai_why_relevant` | Place with latitude and longitude, link to a fitting call |
| Exchange rate | `/v1/rates` | – | One value per day and currency pair, stored by a daily job |
| Your own server | `/v1/node/status` | – | The heartbeat of the private node: counts and status, never a file name |
| Asked for and granted | `/v1/money` | – | A table `applications` with amount, step and dates. The quarters are one query |
| Friday letter | `/v1/letters/next` | The function `news-digest` already writes a summary | A draft per week, the list of readers, sending |

`PUT /v1/calls/{id}/amount` says how much the NGO asked for with a call that was sent. The example counts it in the quarter of today, and takes it back when the call is no longer sent. The card has one currency, so an amount in another one stays on its application and is not added up.

## A new NGO

`GET /v1/first-questions` says what the five questions offer: the countries, the themes, the amounts, the forms of an NGO and the days. A project needs other amounts in shillings than in euros, so every currency has its own three steps. The currency follows who the NGO is: an association counts in the currency of its country, a local NGO in the one of the first country it chose.

`POST /v1/orgs` takes the name of the NGO, the first name of the person and the answers to the five first questions. It needs no `X-Org`: the answer has the id for it.

```bash
visitor=$(python -c 'import uuid; print(uuid.uuid4())')
curl -X POST http://localhost:8000/v1/orgs -H "X-Visitor-Id: $visitor" -H "Content-Type: application/json" -d '{
  "name": "River Gardens", "person": "Ana", "countries": [{"code": "KE", "name": "Kenya"}], "theme": "Water",
  "amount": {"min": 10000, "max": 50000, "currency": "EUR"}, "who": "German e.V.", "time": {"min_days": 14}}'
```

The NGO starts with three tasks, but no calls, news or applications. Nobody has read a source yet. It belongs to this visitor’s copy. This is what the pages must know:

- One of the two amounts can be missing. Without `max` no call is too big for the NGO.
- `PUT /v1/orgs/{id}` corrects the answers of a person who goes back. It answers 409 for the three NGOs of the example.
- `/v1/me/home` says `first_day` until the first morning. The greeting uses `ready_at` from `/v1/org`, because a change of hour applies tomorrow.
- `/v1/me/tasks` gives each first task a `tab` in Our NGO (`look`, `sources` or `team`) instead of a call or news story. The page uses that tab to find the label. The same `PATCH` saves a tick for either kind of task.
- The first layout leaves out the numbers, the exchange rate, "Asked for and granted" and the Friday letter. People can add these cards under Arrange.
- `/v1/rates` answers 404, because nobody has chosen a currency pair.
- `map` is null when the example has no map of its countries. It has Burundi, Kenya, Malawi, Nepal and Tanzania.
- It reads the three sources that every NGO of the example has. Their `read_at` is null until the first run.

## What the page "Our NGO" changes

| What | Address | What the example does |
| --- | --- | --- |
| Picture, hour, criteria | `PATCH /v1/org` | A new amount or a new number of days gives every call a new rating, by the rules in `api/rules.py`. The example calls do not say which countries, themes and organisations they accept, so a change there is saved and changes no rating. The currency of the NGO stays |
| Sources | `PATCH /v1/org/sources/{id}` | Switches one source on or off |
| Colleagues | `GET`, `POST /v1/org/invitations` | An invitation is only stored. Canopy sends no message |

**Do not type a real email address.** Anyone using the same visitor ID can read the stored invitations.

## Replace the example data

1. Take one function in `api/store.py`, for example the calls.
2. Read the rows from Postgres instead of the JSON file.
3. Run `pytest`. If the tests are green, the page looks the same as before.

In `api/main.py` the function `who()` stands for the log in. Later it checks the Keycloak token and sets the NGO for row-level security, so that no address can ever return data of another NGO.

## Change something

- **A new field:** add it in `api/models.py`, then run `python scripts/export.py`. The API description and the TypeScript types follow.
- **A new card:** one address, one line in the list of cards, one component like `web/CallsCard.tsx`.
- **A new language:** one more key next to `en`, `de` and `fr` in the data, and one more file with the words of the pages.
- **Another NGO:** one more file in `api/data/`. No page has a name, a country or a currency written into it.
