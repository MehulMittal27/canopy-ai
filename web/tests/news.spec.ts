/* What the page "News" promises (docs/frontend.md, second journey): the map shows where something happened, the list shows what,
   countries and topics leave out the rest, and "One open call fits" opens the call. */
import type { Page } from "@playwright/test";
import type { News } from "../types";
import { askApi, collisions, cutOrCovered, expect, LANGS, logIn, chooseNgo, NGOS, plainTest, sameMarkup, startAt, test, WIDTHS, WORDS } from "./canopy";

const titles = (page: Page) => page.locator(".nl .ti");
const pins = (page: Page) => page.locator(".nmap .pin");
const open = (page: Page) => page.locator(".nl [aria-expanded=true] .ti");
const choice = (page: Page, group: "country" | "theme", lang: string) => page.getByRole("group", { name: WORDS[lang].criterion[group], exact: true }).getByRole("button");

test("the news have the markup of the finished page", async ({ page }) => {
  await logIn(page, "/news");
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "news", ["main"]);
});

for (const [i, { org }] of NGOS.entries()) {
  const lang = LANGS[i], words = WORDS[lang].news;
  test(`the list and the map show the same stories for each country and topic of ${org.id}`, async ({ page }) => {
    const news: News[] = (await askApi(org.id, "/v1/news", undefined, lang)).items;
    const both = async (some: News[]) => {
      await expect(titles(page)).toHaveText(some.map((n) => n.title));
      await expect(pins(page)).toHaveText(some.map((n, at) => `${at + 1}${n.place.name}`));
      await expect(open(page)).toHaveText(some.slice(0, 1).map((n) => n.title));
      await expect(page.locator(".nl")).toContainText(some.length ? some[0].why : words.none);
    };
    await startAt(page, "/news", lang, org.id);
    await both(news);
    const topics = [...new Set(news.map((n) => n.topic))];
    await expect(choice(page, "theme", lang)).toHaveText([words.all, ...topics.map((topic) => words.topic[topic])]);
    for (const [at, topic] of topics.entries()) {
      await choice(page, "theme", lang).nth(at + 1).click();
      await both(news.filter((n) => n.topic === topic));
    }
    // with one country there is nothing to choose
    await expect(choice(page, "country", lang)).toHaveCount(org.countries.length > 1 ? org.countries.length + 1 : 0);
    if (org.countries.length === 1) return;
    const last = topics.at(-1);
    for (const [at, { code }] of org.countries.entries()) {
      await choice(page, "country", lang).nth(at + 1).click();
      await both(news.filter((n) => n.topic === last && n.place.country === code));
    }
    await choice(page, "theme", lang).first().click();
    await both(news.filter((n) => n.place.country === org.countries.at(-1).code));
  });

  test(`a person reads the news and opens the call that fits without a mouse: ${org.id}`, async ({ page }) => {
    const news: News[] = (await askApi(org.id, "/v1/news", undefined, lang)).items, story = news.find((n) => n.call)!, other = news.findIndex((n) => !n.call);
    await startAt(page, "/news", lang, org.id);
    await pins(page).nth(other).press("Enter");
    await expect(open(page)).toHaveText(news[other].title);
    await expect(pins(page).nth(other)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: words.callFits })).toHaveCount(0);
    await page.locator(".nq", { hasText: story.title }).press("Enter");
    await expect(page.locator(":focus")).toContainText(story.title);
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveAccessibleName(words.callFits);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`/funding/${story.call}`);
    await page.goBack();
    await expect(open(page)).toHaveText(story.title); // the way back leads to the story that was read
  });
}

test("the source of a story opens in a new tab", async ({ page }) => {
  const [first]: News[] = (await askApi("lake-schools", "/v1/news")).items;
  await page.context().route(first.url, (route) => route.fulfill({ body: "the source" }));
  await logIn(page, "/news");
  const tab = page.context().waitForEvent("page");
  await page.getByRole("button", { name: WORDS.en.news.source, exact: true }).press("Enter");
  await expect(await tab).toHaveURL(first.url);
});

/* Search, brief and tasks lead to /news/<id>. */
test("the search opens its story, also when a country hides it", async ({ page }) => {
  const news: News[] = (await askApi("savanna-vets", "/v1/news")).items, [first] = news, far = news.findLast((n) => n.place.country !== first.place.country)!;
  let bring = () => {};
  const map = new Promise<void>((now) => { bring = now; });
  await page.route("**/maps/*.json", async (route) => { await map; await route.continue(); }); // the map is slower than the news
  await page.setViewportSize({ width: 390, height: 844 });
  await startAt(page, `/news/${far.id}`, "en", "savanna-vets");
  await expect(open(page)).toHaveText(far.title);
  bring();
  await expect(pins(page)).toHaveCount(news.length);
  await expect(open(page)).toBeInViewport(); // on a phone the list stands below the map
  for (let twice = 0; twice < 2; twice++) {
    await choice(page, "country", "en").nth(1).click();
    await expect(open(page)).toHaveText(first.title);
    await page.getByRole("searchbox").fill(far.title);
    await page.locator(".find .menu button").click();
    await expect(open(page)).toHaveText(far.title);
    await expect(titles(page)).toHaveCount(news.length);
  }
});

plainTest("without the map the news are still there, and one press brings the map", async ({ page }) => {
  await page.route("**/maps/*.json", (route) => route.abort());
  await logIn(page, "/news");
  await expect(titles(page)).toHaveCount(NGOS[0].news.items.length);
  await page.unroute("**/maps/*.json");
  await page.locator(".nmap").getByRole("button", { name: WORDS.en.state.tryAgain }).click();
  await expect(pins(page)).toHaveCount(NGOS[0].news.items.length);
});

/* The ask: "News, 761 to 1024 px: the map cuts the names of places near its edge, for example Bujumbura and Sindhupalchok. Show every name in full." 1080 px is the last width of that layout. */
for (const { org, news } of NGOS) {
  for (const lang of LANGS) {
    test(`the map of the news shows every place name in full on a tablet, whichever story is open: ${org.id}, ${lang}`, async ({ page }) => {
      const count = news.items.length;
      // Open at the tablet width. After a resize the first pin is already pressed while the map still has its old measurements.
      for (const [at, width] of [761, 820, 900, 1024, 1080].entries()) {
        await page.setViewportSize({ width, height: 900 });
        if (at === 0) await startAt(page, "/news", lang, org.id);
        else await page.goto("/news");
        await expect(pins(page)).toHaveCount(count);
        await page.evaluate(() => document.fonts.ready);
        for (let i = 0; i < count; i++) {
          await pins(page).nth(i).press("Enter");
          await expect(pins(page).nth(i)).toHaveAttribute("aria-pressed", "true");
          expect(await cutOrCovered(page, ".nmap"), `${width} px, story ${i + 1}`).toEqual([]);
          const names = await pins(page).evaluateAll((all) => all.map((pin) => {
            const text = document.createRange();
            text.selectNodeContents(pin.lastChild!);
            const { left, right, top, bottom } = text.getBoundingClientRect();
            return { left, right, middle: (top + bottom) / 2 };
          }));
          for (const [at, a] of names.entries()) {
            expect(a.right - a.left, `${width} px, story ${i + 1}: ${news.items[at].place.name}`).toBeGreaterThan(30); // not hidden
            for (const b of names.slice(at + 1)) expect(a.right <= b.left || b.right <= a.left || Math.abs(a.middle - b.middle) >= 14, `${width} px, story ${i + 1}: names ${at + 1} on another one`).toBe(true); // 14 px: the size of the letters
          }
        }
      }
    });
  }
}

/* Savanna Vets works in three countries, so its line of buttons is the longest. */
for (const lang of LANGS) {
  test(`no text or button covers another one on the news page: ${lang}`, async ({ page }) => {
    await startAt(page, "/news", lang, "savanna-vets");
    await expect(titles(page)).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      expect(await collisions(page), `${width} px`).toEqual([]);
    }
  });
}
