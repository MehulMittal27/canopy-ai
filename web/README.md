# The web app

This is the start of the new web app. It holds everything that is shared by all pages.

| File | What it does |
| --- | --- |
| `canopy.css` | The styles of the design. All colours, corners and fonts are tokens in the first lines |
| `words/` | All labels in English, German and French |
| `language.ts` | Labels, money and dates in the language of the person |
| `types.ts` | The types of all answers. Made by `scripts/export.py`, never edited by hand |
| `api.ts` | The only file that talks to the backend |
| `cards.ts` | The nine cards of the home page and their sizes |
| `map.ts` | Puts the pins and their names on the map |
| `CallsCard.tsx`, `useAnswer.ts` | One finished card in React with loading and error state, as a pattern for the other eight |
| `public/fonts/` | The font |
| `public/logo/` | The logo, the app icon and the small icon for the browser tab |
| `public/leaves/` | The five leaves that rate a call |
| `public/maps/` | The shapes for the news map |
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

`org.map` in the answer of the API names the file. `spotOn()` turns the place of a story into a point on the map, and `nameSides()` finds the side of the pin with room for its name. The shapes come from [Natural Earth](https://www.naturalearthdata.com) and are free to use.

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
