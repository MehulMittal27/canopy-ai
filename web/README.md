# The web app

This is the start of the new web app. It holds everything that is shared by all pages.

| File | What it does |
| --- | --- |
| `canopy.css` | The styles of the design. All colours, corners and fonts are tokens in the first lines |
| `types.ts` | The types of all answers. Made by `scripts/export.py`, never edited by hand |
| `api.ts` | The only file that talks to the backend |
| `CallsCard.tsx`, `useAnswer.ts` | One finished card in React with loading and error state, as a pattern for the other eight |
| `public/logo/` | The logo, the app icon and the small icon for the browser tab |
| `public/leaves/` | The five leaves that rate a call |

The font is [Urbanist](https://fonts.google.com/specimen/Urbanist).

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

## The logo

| Size of the tree | File |
| --- | --- |
| from 64 px | `canopy-tree.svg`, or `canopy-tree-people.svg` from 100 px |
| 28 to 64 px | `canopy-tree-normal.svg` |
| below 28 px | `canopy-tree-small.svg` |

With the name, use `canopy-name.svg`. Files with `white` are for green areas and calm pictures. Use one green, no shadow, and keep the height of one letter free on every side.
