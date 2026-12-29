<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/public/logo/canopy-name-white.svg">
    <img src="web/public/logo/canopy-name.svg" width="340" alt="Canopy">
  </picture>
</p>

<p align="center">Canopy does the searching for small NGOs, so they can spend their day with people.</p>

![The home page of the new design, shown with a made-up NGO](docs/design/home-top.webp)

## What it does

Every morning a small NGO opens one page and sees:

- **Funding calls that fit.** Five criteria decide: country, theme, amount, who can apply, and the deadline. Every rating links to the passage in the call that proves it.
- **News that matters** where the NGO works, on a map and in its own language.
- **What needs a decision today**, with a plan until each deadline.

Canopy works for any topic and any country. The criteria, the sources, the languages (English, German, French) and the picture belong to the NGO.

## Two rules we build by

1. **Private stays private.** Emails and documents stay on the NGO's own server. They never reach the shared platform.
2. **Rules decide, not the AI.** The AI finds the passages. Fixed rules turn them into a rating. If a call does not say something, Canopy says "not stated".

## Where we are

We are building Canopy new. The design is finished, and an API with example data answers for every page. The new web app comes next. The first version from the hackathon is kept in `prototype/`.

## What is in here

| Folder | What it holds |
| --- | --- |
| [`api/`](api/README.md) | The API with example data for three made-up NGOs in three languages |
| [`web/`](web/README.md) | The start of the web app: styles, types, the logo, the leaves and one finished card |
| [`docs/`](docs/architecture.md) | The [architecture](docs/architecture.md), the [plan for the pages](docs/frontend.md) and [pictures of the design](docs/design) |
| `tests/` | 188 tests for the API, the rules and the example data |
| [`prototype/`](prototype/README.md) | The app from the hackathon, for reference |

## Start the API

```bash
pip install -r requirements.txt -r requirements-dev.txt
uvicorn api.main:app --reload
```

Then open http://localhost:8000/docs. Every address has a button to try it out.

Run the tests with `pytest`.

## Who builds it

Canopy started in June 2026 at the AI4Good Hackathon at TUM, with a challenge from two NGOs. Volunteers from the TUM Social AI Club build it now.
