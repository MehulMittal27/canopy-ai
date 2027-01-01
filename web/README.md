# The web app

The new web app, made with React, TypeScript and Vite. So far it has the public landing page, the log in page, the five first questions, the frame around every page, the home page with its nine cards, the funding list, the page of one call, the news, the applications and "Our NGO".

## Start it

The API must run on port 8000, see [`api/README.md`](../api/README.md). Then:

```bash
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. The API lets only the ports 5173 and 3000 in.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app on port 5173 and shows every change at once |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the app into `dist/` |
| `npm run preview` | Shows the built app on port 3000 |
| `npm test` | Opens the app in a browser and compares it with the finished pages. Run `npx playwright install chromium` once before. It starts the API with `uvicorn`, so the Python packages must be there |

## Landing page

At `/`, visitors see the [landing page](../docs/design/pages/landing.html). After log in, the same address shows Home. The language switch also changes the title, search description and picture of the app.

The page starts with Animals. Choosing Schools, Animals or Water changes every example together. The landing page reads the original examples without a visitor ID, so changes in the demo cannot alter the public page. “Bring your NGO” and the free seat open the first questions.

“Look inside” and the picture of the app open the chosen NGO directly in the demo. Otherwise both lead to `/log-in`, which is always available from the top of the page.

## On Vercel

With the repository connected at its root and `main` as the production branch, Vercel builds a preview for each pull request and updates the live site on merges to `main`.

[The two services](../vercel.json) share one address. FastAPI starts at `api.main:app` from the project root, where `requirements.txt` lives. It handles `/v1` and everything below it. The Vite site serves the other addresses, including direct links like `/funding/c1`.

The Vercel build leaves `VITE_API` empty, sets `VITE_STUB_ORGS` to the three example NGOs and sets `VITE_DEMO=true`. That last setting shows a reminder on every page, including log in, in the chosen language. On the log in page it also explains that both fields can stay empty. The local `.env` leaves it off.

**Use made-up data only.** Outside the landing page, each browser makes a random visitor ID with `crypto.randomUUID()`, keeps it in local storage and sends it with every API request. Other visitors get separate copies of the examples. Tabs in the same browser profile share a copy. Anyone with the ID can use it. It is not a real login.

Anything a visitor saves can disappear. Each API instance keeps only the 200 most recently used copies in memory. A restart, a different instance or a long gap between visits can bring back the original examples. If a new NGO is gone, the demo returns to the examples.

To check a preview without changing any data, run `CANOPY_PREVIEW=https://your-preview.vercel.app npx playwright test -c preview` in `web/` with the preview address. This checks direct demo entry, the three NGOs, the warning in all three languages, recovery when a created NGO disappears, API routing and a direct link before and after a reload.

## The log in is a stub

**There is no real log in yet.** `logInStub.ts` lets everybody in. It never reads, sends or keeps the email and the password. The NGOs of the person come from `VITE_STUB_ORGS` in `.env`, together with the ones that were created in this browser. Keycloak replaces this one file later.

These buttons are in the design, but what they open is not built yet, so they are switched off: "Forgot your password?" and "Read and change" on the Friday letter. The tab "Own server" has no button until there is something to open.

## The first questions

"New here? Bring your NGO" and "Add an NGO" open them, and they end on the home page of the new NGO. The first page also asks for the name of the NGO and the first name of the person. Somebody who is logged in gives only the name of the NGO. Every question has its own address (`/first-questions/3`), so the way back of the browser leads to the question before. A reload starts again with question 1.

The amounts are in the currency of the NGO. Only question 4 says who the NGO is. If that changes the currency, question 3 comes once more with the new amounts. The NGO is created after question 5. A person who goes back from the last page corrects the same NGO.

## The first day

Home says when the first calls will arrive, at the hour the NGO chose under Look. The three tasks open Look, Sources and Team. Use the circles to tick them off. The stool takes the place of the calls table. The numbers are under Arrange until there is something to count.

## One call

Open a call from Home, Funding or search. Choose a criterion to mark its passage in the text. A dashed box shows what the call does not say. Saving a call sets its step to Deciding. You can let it go again until work starts. The page of a call that does not exist says so and leads back to all calls.

The example API keeps saved calls and team notes in the visitor’s copy. It accepts a share with a note and confirms the recipients, but does not deliver messages or schedule reminders.

## News

The list and the map always show the same stories with the same numbers. The buttons for countries and topics leave out the rest. An NGO that works in one country gets no buttons for countries. The open story is part of the address (`/news/n2`), so search, the morning brief and the tasks can lead to it.

## Applications

The four columns are Deciding, Writing, Sent and Granted. "Next step" takes a call from Deciding to Writing and from there to Sent. After that the funder decides, so there is no button. A message with "Undo" puts the call back where it was. It stays until the person presses something else or goes on with the keyboard. A call that was just sent asks how much the NGO asked for, because a call names only a range. A person can skip that and add it later on the card. The amount is in the currency of the call, and the bars of the chart count it at once. The percentage beside them counts only what a funder has decided, so an application that waits does not lower it. The chart is there from the first application on.

## Our NGO

Five tabs: Look, Criteria, Sources, Team and Own server. The tab is part of the address (`/our-ngo/team`), and the arrow keys lead from one tab to the next. Everything a person changes there is saved at once. If the server does not answer, the page shows the old value again and says so.

A criterion opens in place. A new amount or a new number of days changes the ratings of the calls. The amount is always in the currency of the NGO.

An invitation is only stored, no message is sent. "Arrange cards" leads to the home page.

## The files

| File | What it does |
| --- | --- |
| `App.tsx`, `main.tsx` | The start: landing page, log in or frame, the chosen NGO and language, and the page inside |
| `route.ts` | Which page an address shows |
| `Frame.tsx` | The left bar and the top bar, with `NgoMenu.tsx`, `Search.tsx`, `LanguageSwitch.tsx` and `Notifications.tsx` |
| `Landing.tsx` | The public page with the three examples and links to the demo and first questions |
| `LogIn.tsx`, `logInStub.ts` | The log in page, and the stub behind it |
| `FirstQuestions.tsx` | The five first questions and the page after them |
| `ServerError.tsx` | What a person sees when the server does not answer |
| `State.tsx` | A picture, a sentence and a button in place of a list or a call that is not there |
| `canopy.css` | The styles of the design. All colours, corners and fonts are tokens in the first lines |
| `words/` | All labels in English, German and French |
| `language.ts` | Labels, money, dates and names of countries in the language of the person |
| `types.ts` | The types of all answers. Made by `scripts/export.py`, never edited by hand |
| `api.ts` | The only file that talks to the backend |
| `Home.tsx`, `useLayout.ts` | The home page: moves, resizes, removes and adds the cards, and saves every change at once |
| `cards.ts` | The nine cards of the home page, their titles and their sizes |
| `BriefCard.tsx`, `TasksCard.tsx`, `NumbersCard.tsx`, `CallsCard.tsx`, `PlacesCard.tsx`, `RateCard.tsx`, `NodeCard.tsx`, `MoneyCard.tsx`, `LetterCard.tsx` | One file for each card. Take `CallsCard.tsx` as the pattern for a new one |
| `Tile.tsx`, `useAnswer.ts` | The frame of every card: its size, what it shows while it loads or after an error, and the buttons to arrange it. `useAnswer.ts` asks the backend for one card |
| `Funding.tsx` | The list of all open calls |
| `OneCall.tsx` | The text, its marked passages, the five criteria and the plan until the deadline |
| `CallActions.tsx`, `TeamNotes.tsx` | Saving a call, sharing it with colleagues and writing team notes |
| `Applications.tsx` | The four columns from the decision to the grant, with the chart below |
| `NumberField.tsx` | A field for a whole number with its unit, for amounts and days |
| `MoneyChart.tsx` | What was asked for and granted, one bar for each quarter. Home and Applications share it |
| `Leaves.tsx` | The five leaves that rate a call |
| `News.tsx` | The page of the news: the choice of countries and topics, the list and the map |
| `NewsList.tsx`, `NewsMap.tsx`, `map.ts` | Home and News share the stories and map. The landing page uses the same map |
| `OurNgo.tsx`, `NgoCriteria.tsx`, `NgoTeam.tsx` | The five tabs of "Our NGO" |
| `useChoice.ts` | Shows a choice at once, saves it, and takes it back if that failed |
| `useDismiss.ts`, `useKept.ts` | Closing a menu, and remembering a choice in the browser |
| `tests/` | What the app must do, tested in a real browser |
| `public/fonts/` | The font |
| `public/logo/` | The logo, the app icon and the small icon for the browser tab |
| `public/leaves/` | The five leaves that rate a call |
| `public/maps/` | The shapes for the news map |
| `public/site/` | The nine pictures of Home, one per example and language |
| `public/scenes/` | The pictures: places, own server, first questions, empty screens |

The markup of every screen is ready in [`docs/design`](../docs/design/README.md).

## The font

The font is Urbanist. It has an open licence (`public/fonts/OFL.txt`) and comes from our own server:

```html
<link rel="stylesheet" href="/fonts/urbanist.css">
```

Do not load it from Google. That would send the address of every visitor to Google.

## The words

```ts
const { t, money, date } = language("en");
t("tasks.count", { done: 1, total: 4 });  // 1 of 4 done
t("calls.inDays", { count: 3 });          // 3 days
money(20000, "EUR");                      // €20,000
date("2027-01-22");                       // 22 Jan
```

`{{name}}` in a label is a value from the page. Two endings, `_one` and `_other`, are the forms for one and for many. All three files have the same names, and a test checks it. Names of countries, dates and money come from the browser, so they are not in the files.

## The maps

`org.map` in the answer of the API names the file. On the landing page, Home and News, only the countries in `org.countries` are green. `org.map` is null while nobody has drawn the countries of the NGO: then the news stand alone. `spotOn()` turns the place of a story into a point on the map, and `placePins()` finds the side of the pin with room for its name. On a tablet the landing page and News show every name in full: there `placeEveryName()` moves the pins until each name has its room. A pin that would lie under the chosen name or under another pin moves to the nearest free spot, so two towns close together can stand a few pixels off. The shapes come from [Natural Earth](https://www.naturalearthdata.com) and are free to use.

## The leaves

Each leaf stands for one criterion and has four states: `fit`, `check`, `unknown` and `nofit`. Every picture has the same frame. Put `twig.webp` first and the five leaves on top of it, and the branch is complete. Files ending in `-s` are the small ones for tables.

```html
<span class="twigs" role="img" aria-label="4 of 5 criteria fit">
  <img src="/leaves/twig.webp" alt="">
  <img src="/leaves/leaf-0-fit.webp" alt="">     <!-- country -->
  <img src="/leaves/leaf-1-fit.webp" alt="">     <!-- theme -->
  <img src="/leaves/leaf-2-check.webp" alt="">   <!-- amount -->
  <img src="/leaves/leaf-3-fit.webp" alt="">     <!-- who can apply -->
  <img src="/leaves/leaf-4-fit.webp" alt="">     <!-- deadline -->
</span>
```

The name of the file is the rating from the answer (`criteria.amount` is `check`), so no rule lives in the page.

## The scenes

All pictures are 3D scenes made with code. There are no stock photos, and no real person is in them.

Every NGO chooses the picture on its home page. The API sends the name in `picture`:

| `picture` | File |
| --- | --- |
| `lake` | `lake-morning.webp` from 5 to 17 o'clock, `lake-evening.webp` after that |
| `lake-morning`, `lake-evening` | The lake at the same hour all day |
| `village` | `village.webp` |
| `savanna` | `savanna.webp` |
| `mountains` | `mountains.webp` |
| an address | The NGO's own photo |

The other pictures have a fixed place:

| Where | File |
| --- | --- |
| Website, first and last screen | `lake-morning.webp` and `lake-evening.webp`. `-small` is for screens up to 1440 px, `-phone` for phones |
| Website, birds in the sky | `dove-1.webp` to `dove-4.webp` |
| Website, how Canopy reads the news | `newspapers.webp` |
| The five first questions | `place-grows-0.webp` to `place-grows-5.webp`. The place grows with every answer |
| Your own server | `own-server.webp`, and `own-server-small.webp` on the card |
| Loading | `dove-1.webp` |
| Friday letter | `dove-4.webp` |
| Nothing found | `stool.webp`, a free seat |
| Something went wrong | `lantern.webp`, a lamp without light |

## The logo

| Size of the tree | File |
| --- | --- |
| from 64 px | `canopy-tree.svg`, or `canopy-tree-people.svg` from 100 px |
| 28 to 64 px | `canopy-tree-normal.svg` |
| below 28 px | `canopy-tree-small.svg` |

With the name, use `canopy-name.svg`. Files with `white` are for green areas and calm pictures. Use one green, no shadow, and keep the height of one letter free on every side.
