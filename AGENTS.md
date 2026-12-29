# Rules for coding agents

Read `README.md` first, then the page in `docs/` that fits the task.

## Where things are

- `api/` answers every page. The contract is `api/models.py`. After a change there, run `python scripts/export.py`.
- `web/` is the new web app. `web/api.ts` is the only file that talks to the backend. `web/canopy.css` holds all colours, corners and fonts.
- `docs/design/` has every screen as a picture and as a finished page. Copy the markup and the class names from there.
- `prototype/` is the old app from the hackathon. Read it for ideas. Do not build on it and do not change it.

## Rules

- No page has a name, a country, a language or a currency of one NGO written into it. That comes from the API.
- Example data is made up. Never put real people, real donors or real numbers of an NGO into the project. It is public.
- Keys and passwords never go into the project. Copy the `.env.example` of the part you work on and fill it in on your own computer.
- Fixed rules in `api/rules.py` decide a rating. An AI model never does.
- Every text exists in English, German and French, in `web/words/`.
- Run `pytest` before every commit.

## Commits

- The author of a commit is the person who asked for it.
- Never add a line such as "Co-authored-by" for an AI tool, and never commit in the name of one.
- One topic per commit, with a short title that says what is different now.
