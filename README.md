<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/public/logo/canopy-name-white.svg">
    <img src="web/public/logo/canopy-name.svg" width="340" alt="Canopy">
  </picture>
</p>

<p align="center">Canopy does the searching for small NGOs, so they can spend their day with people.<br>We build it with Burundi Kids, our first NGO.</p>

<p align="center">
  <img src="docs/design/burundi-kids-home.webp" alt="The new home page for Burundi Kids: a greeting next to a big tree with people under it, four tasks for today, and the funding calls with their deadlines">
  <br><sub>The new home page for Burundi Kids. The people, calls, news and numbers in it are made up.</sub>
</p>

## It starts with Burundi Kids

[Burundi Kids](https://www.burundikids.org) is a small German NGO. It helps children and young people in Burundi go to school and learn a job. The team has six people: two in Cologne and four in Bujumbura.

Their work needs two things from outside: money for the projects, and news from Burundi they can trust. Today both cost a lot of time. Someone opens the pages of foundations and newspapers one by one and copies the links into the team chat. Good calls often turn up when it is almost too late to apply.

They brought this problem to the AI4Good Hackathon at TUM in June 2026, and our first version won their challenge. Now we are building the real Canopy together with them.

## What we build for them

| Burundi Kids needs | Canopy |
| --- | --- |
| To hear about funding calls in time | Reads the pages of funders every morning and plans each call until its deadline |
| To see quickly if a call fits | Checks five things: country, theme, amount, who can apply, and the deadline |
| News from Burundi it can trust | Reads only the sources the team has chosen and shows the news on a map |
| Money fast after a flood, or when food gets expensive | Connects the news with a fund that is open |
| One tool for Cologne and Bujumbura | Speaks German, French and English, and is made for phones and slow connections |

<table>
  <tr>
    <td width="33%"><img src="docs/design/burundi-kids-phone-home.webp" alt="The home page on a phone"></td>
    <td width="33%"><img src="docs/design/burundi-kids-phone-news.webp" alt="News on a map of Burundi, on a phone"></td>
    <td width="33%"><img src="docs/design/burundi-kids-phone-call.webp" alt="One funding call on a phone, with the important words marked"></td>
  </tr>
  <tr>
    <td valign="top"><sub>The morning in three sentences.</sub></td>
    <td valign="top"><sub>News on the map. A flood leads straight to a fund that is open.</sub></td>
    <td valign="top"><sub>One call. The words that decide are marked in the text.</sub></td>
  </tr>
</table>

## Two rules from Burundi Kids

1. **Better no information than wrong information.** The AI finds the sentences in a call, and fixed rules turn them into a rating. Every rating links to its sentence. If a call does not say something, Canopy says "not stated".
2. **Private stays private.** Emails and documents stay on the NGO's own server. They never reach the shared platform.

## Then for every small NGO

Burundi Kids is the first NGO, not the only one. The same pages also fit an NGO that looks after [animals](docs/design/home.webp) or brings [water to mountain villages](docs/design/home-other-ngo.webp). Each NGO chooses its own countries, topics, sources, languages and picture.

## Where we are

The design is finished, and an API with example data answers for every page. The web app has the public landing page, the log in page, the five first questions that bring a new NGO in, the home page with nine cards that every person arranges, the funding list, the news on a map, the applications and the settings of the NGO, in three languages. Open a call to see the passages behind its ratings, save it, share it or write a team note. The log in is only a stub that lets everybody in. Burundi Kids will test the home page first. The version from the hackathon is kept in `prototype/`.

## What is in here

| Folder | What it holds |
| --- | --- |
| [`api/`](api/README.md) | The API with example data for three made-up NGOs. "Lake Schools" has the same needs as Burundi Kids |
| [`web/`](web/README.md) | The web app: the landing page, the log in page, the first questions, the home page, the funding list, one call, the news, the applications and the settings of the NGO, styles, types, labels in three languages, maps and pictures |
| [`docs/`](docs/architecture.md) | The [architecture](docs/architecture.md), the [plan for the pages](docs/frontend.md) and [the design](docs/design/README.md), every screen as a picture and as a finished page |
| `tests/` | 315 tests for the API, the rules, the example data, the labels and the pages |
| [`prototype/`](prototype/README.md) | The app from the hackathon, for reference |

## Start the API

```bash
pip install -r requirements.txt -r requirements-dev.txt
uvicorn api.main:app --reload
```

Then open http://localhost:8000/docs. Every address has a button to try it out.

Run the tests with `pytest`.

## Start the web app

The API must run in another window. Then:

```bash
cd web
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 to try the three examples on the landing page. Choose **Log in**, leave both fields empty and press **Log in** to open Home. More is in [`web/README.md`](web/README.md).

## Who builds it

Volunteers from the TUM Social AI Club, together with Burundi Kids. Do you want to help? Open an issue, and we find a small first piece for you.
