# The plan for the pages

Every page loads from its own addresses, and an NGO can change its home page, criteria, sources and picture without code. The pages can be built one by one. [The design](design/README.md) has every screen as a picture and as a finished page.

## Sitemap

```mermaid
flowchart TD
  website["Landing page"] --> login["Log in"]
  website -->|Look inside in the demo| home["Home"]
  website --> start["Bring your NGO:<br/>five questions"]
  login --> home
  start --> home
  home --> funding["Funding"]
  home --> news["News"]
  home --> applications["Applications"]
  home --> ngo["Our NGO: look, criteria,<br/>sources, team, own server"]
  home --> onecall["One call"]
  funding --> onecall
  news --> onecall
  applications --> onecall
```

A person needs at most two clicks from home to any call.

## Two journeys

### Clara finds a call that fits

1. Clara opens Canopy at 08:10. Home greets her with three lines: the best call, the most urgent story and one change she should know.
2. She presses **Open the best call**. The call opens with its text and the five criteria beside it.
3. She presses a criterion. Canopy marks the passage in the text that proves it.
4. She presses **Save this call**. Canopy confirms it and names the reminders: 14, 7 and 2 days before the deadline.
5. She presses **Share**, chooses Paul, writes one sentence and sends it.

Done when the call stands under Applications as "Deciding", and Paul has a notification. Goal: under three minutes.

### Paul reads the news in five minutes

1. Paul opens Canopy on his phone. The number on the bell shows three new things.
2. He opens **News**. The map shows where something happened, the list shows what.
3. He presses a town on the map. The story about the flood lights up in the list.
4. The story carries a green button: **One open call fits**. He presses it and lands on the call for emergency aid.
5. He writes a note for the team: "Let us decide on Friday."

Done when he knows the five stories of the week and the team has his note.

## What each part loads

One part of a page asks one address. If an address fails, only its card shows an error. The API in this project answers all of them with example data.

"Data today" compares with the tables of the prototype (`prototype/supabase/migrations`).

| Part | Address | What comes back | Data today |
| --- | --- | --- | --- |
| Good morning | `GET /v1/me/home` | picture, first day or morning brief, the person's card layout | partly |
| Needs you today | `GET /v1/me/tasks`, `PATCH /v1/me/tasks/{id}` | task, due date, link to a call, a story or a tab in Our NGO | new |
| Four numbers | `GET /v1/numbers` | open calls, next deadline, money, sources | partly |
| Funding calls, funding list | `GET /v1/calls?sort=deadline` | title, funder, amount, deadline, plan, five criteria as `fit`, `check`, `unknown`, `nofit` | partly |
| One call | `GET /v1/calls/{id}` | full text, and for each criterion the passage and page | partly |
| Save, next step | `PATCH /v1/calls/{id}` | step and owner | new |
| Team notes | `GET`, `POST /v1/calls/{id}/notes` | name, date, text | new |
| Share | `POST /v1/calls/{id}/share` | people, note | new |
| Applications | `GET /v1/applications`, `PUT /v1/calls/{id}/amount` | sent and granted, with amount and currency. Deciding and writing are the step of a call | new |
| Asked for and granted | `GET /v1/money?by=quarter` | asked, granted, waiting per quarter | new |
| News and map | `GET /v1/news?days=7` | title in the person's language, source, date, place with coordinates, call that fits. Home shows the first three stories, News shows all | partly |
| Exchange rate | `GET /v1/rates` | the currency pair of the NGO, the rate of today and the last 30 days | new |
| Your own server | `GET /v1/node/status` | connected or not, counts, never a file name | new |
| Friday letter | `GET /v1/letters/next`, `POST /v1/letters/{id}/send` | draft, readers, sending day | partly |
| Notifications | `GET /v1/me/notifications` | who, what, when | new |
| Our NGO | `GET`, `PATCH /v1/org` | the settings in the next section | partly |
| First questions | `GET /v1/first-questions`, `POST /v1/orgs`, `PUT /v1/orgs/{id}` | the answers to choose from with the currency of every country, then the new NGO with its id. It starts with three tasks | new |
| Team | `GET /v1/org/team`, `GET`, `POST /v1/org/invitations` | the people of the NGO, and who was invited. An invitation is only stored | partly |
| Sources | `GET /v1/org/sources`, `PATCH /v1/org/sources/{id}` | on or off, last answer | new |
| Card layout | `PUT /v1/me/layout` | the saved order and sizes | there |

## What an NGO can change without code

All decisions of an NGO live in one record. The pages read this record, so no page has a name, a country or a time written into it.

```json
{
  "name": "Lake Schools",
  "countries": [{ "code": "BI", "name": "Burundi" }],
  "languages": ["de", "fr", "en"],
  "ready_at": "06:00",
  "picture": "lake",
  "criteria": {
    "country": "Burundi, Rwanda, Tanzania",
    "theme": "Primary schools, girls, health",
    "amount": { "min": 10000, "max": 100000, "currency": "EUR" },
    "who": "German non-profit (e.V.)",
    "time": { "min_days": 14 }
  }
}
```

The layout of the home page belongs to each person. It is a short list of cards with a width (of 12 columns) and a height:

```json
[
  { "card": "brief",   "w": 8,  "h": 8 },
  { "card": "tasks",   "w": 4,  "h": 8 },
  { "card": "numbers", "w": 12, "h": 2 },
  { "card": "calls",   "w": 12, "h": 9 },
  { "card": "places",  "w": 8,  "h": 7 },
  { "card": "rate",    "w": 4,  "h": 4 },
  { "card": "node",    "w": 4,  "h": 3 },
  { "card": "money",   "w": 7,  "h": 6 },
  { "card": "letter",  "w": 5,  "h": 6 }
]
```

Four rules keep it calm and easy to extend:

- **A card says one thing, once.** One number with one short line, or one short list. If a chart shows it, no text repeats it.
- **A new card is one file and one line.** The line in `web/cards.ts` names the card, its title and its sizes.
- **The look is one file.** Colours, corners and type are tokens in `web/canopy.css`.
- **The words are one file per language.** They are in `web/words/`. Nobody edits a page to change a text.

## Build order

Every step copies its markup from the finished pages of the design. A page is done when it looks like its picture on a wide screen and on a phone, loads everything from the API, and works in three languages.

1. **Frame and log in.** Left bar, top bar, tokens, three languages, log in through Keycloak.
2. **Home and funding list.** With the example data behind the real addresses, so the backend can replace them one by one.
3. **One call, save, share.** This closes the clickable path.
4. **Phone, empty and error screens.** Then a test on a slow phone connection.
5. **After that:** News, Applications, Our NGO, the first questions, the website, the own server.

## Usability checklist

| Topic | Done in the design | Test in the app |
| --- | --- | --- |
| Contrast | All text has at least 4.5 : 1 | Check again after every colour change |
| Colour | A rating always has a leaf shape, a colour and a word | One person with a red-green weakness |
| Buttons | At least 44 px high, also on a phone | With a thumb, on a small phone |
| Keyboard | Every action is a real button or link. Cards can be moved with arrow buttons, not only by dragging | One full journey without a mouse |
| Screen reader | Every icon button has a name, every picture has a text | One full journey with a screen reader |
| Languages | All labels in English, German and French, checked on wide and narrow screens | A native speaker reads the French |
| Phone | Bar at the bottom, one column, picture above the greeting | A small iPhone and a cheap Android |
| Slow connection | Phones get their own small pictures. Each card loads by itself | First page useful within 3 seconds on slow 4G |
| Movement | Moving pictures stop when a person asks for less movement | Check on one phone |
| Understanding | Short sentences, days left instead of dates | Two people from an NGO find a fitting call without help |

## Texts for first steps and empty screens

The tone is friendly, short and honest. A screen says what happened, what is safe, and what to do next.

| Where | English | German | French |
| --- | --- | --- | --- |
| Question 1, name of the NGO | What is your NGO called? | Wie heißt Ihre NGO? | Comment s’appelle votre ONG ? |
| Question 1, first name, not for a person who is logged in | What is your first name? | Wie ist Ihr Vorname? | Quel est votre prénom ? |
| Question 1 | Where do you work? | Wo arbeiten Sie? | Où travaillez-vous ? |
| Question 2 | What do you work on? | Woran arbeiten Sie? | Sur quoi travaillez-vous ? |
| Question 3 | How much do you need for a project? | Wie viel brauchen Sie für ein Projekt? | De combien avez-vous besoin par projet ? |
| Question 4 | Who are you? | Wer sind Sie? | Qui êtes-vous ? |
| Question 5 | How long do you need to apply? | Wie lange brauchen Sie für einen Antrag? | Combien de temps pour postuler ? |
| Finished | Your place is ready. The first letters arrive tomorrow at 06:00. | Ihr Platz ist fertig. Die ersten Briefe kommen morgen um 06:00 Uhr. | Votre place est prête. Les premières lettres arrivent demain à 06h00. |
| Loading | The letters are on their way | Die Briefe sind unterwegs | Les lettres arrivent |
| No call found | This seat is still free. Canopy looks again tomorrow at 06:00. | Dieser Platz ist noch frei. Canopy sucht morgen um 06:00 Uhr wieder. | Cette place est encore libre. Canopy cherchera de nouveau demain à 06h00. |
| Call does not exist | This call was not found. The list has every open call. | Diese Ausschreibung wurde nicht gefunden. In der Liste stehen alle offenen Ausschreibungen. | Cet appel est introuvable. Tous les appels ouverts sont dans la liste. |
| Server not reachable | The light went out. Your applications are safe. | Das Licht ist ausgegangen. Ihre Anträge sind sicher. | La lumière s'est éteinte. Vos demandes sont en sécurité. |
| No saved call yet | Save a call and it will wait here. | Gemerkte Ausschreibungen warten hier. | Les appels enregistrés vous attendent ici. |
