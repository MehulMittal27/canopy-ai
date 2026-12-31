/* The first day: a new NGO gets its own hour, three things to do and only its countries in green. */
import type { Page } from "@playwright/test";
import { spotOn } from "../map";
import shapes from "../public/maps/ea.json" with { type: "json" };
import type { News } from "../types";
import { askApi, cutOrCovered, expect, LANGS, NGOS, startAt, test, VISITOR, WORDS } from "./canopy";

const widths = [1440, 900, 390];

async function firstDay(page: Page, host: string, lang: string, codes = ["KE"]) {
  const country = new Intl.DisplayNames(lang, { type: "region" }), { theme, who } = WORDS[lang].start;
  const made = await page.request.post(`${host}/v1/orgs`, { headers: { ...VISITOR, "Accept-Language": lang }, data: {
    name: "River Gardens", person: "Ana", countries: codes.map((code) => ({ code, name: country.of(code) })), theme: theme.options.water,
    amount: { min: 10000, max: 50000, currency: "EUR" }, who: who.options.german_ev, time: { min_days: 14 },
  } });
  const org = await made.json();
  await page.addInitScript((id) => localStorage.setItem("canopy.createdOrgsStub", id), org.id);
  await startAt(page, "/", lang, org.id);
  await expect(page.locator(".ngb")).toContainText(org.name);
  return org;
}

for (const lang of LANGS) {
  const words = WORDS[lang];
  test(`both names still have a label above them after typing: ${lang}`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem("canopy.language", chosen), lang);
    await page.goto("/first-questions");
    const { ngoName, firstName } = words.start;
    await page.getByLabel(ngoName).fill("River Gardens");
    await page.getByLabel(firstName).fill("Ana");
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const name of [ngoName, firstName]) {
        const label = page.getByText(name, { exact: true });
        await expect(label).toBeVisible();
        const box = (await label.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual((await page.getByLabel(name).boundingBox())!.y);
      }
      expect(await cutOrCovered(page, "main"), `${width} px`).toEqual([]);
    }
  });

  test(`the first day shows tomorrow’s hour, three tasks and a short calls card: ${lang}`, async ({ page, ownApi }) => {
    const org = await firstDay(page, ownApi, lang);
    const calls = page.locator("#card-calls"), tasks = page.locator("#card-tasks .tt b");
    await expect(page.locator("#card-brief")).toContainText(words.home.firstDay.replace("{{time}}", org.ready_at));
    await expect(tasks).toHaveText([words.tasks.first.look, words.tasks.first.sources, words.tasks.first.team]);
    await expect(calls.locator("img")).toHaveAttribute("src", "/scenes/stool.webp");
    await expect(calls.locator("p")).toHaveText(words.calls.first);
    await expect(calls.locator("table")).toHaveCount(0);
    await expect(page.locator("#card-numbers")).toHaveCount(0);
    await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const spare = await calls.evaluate((card) => card.clientHeight - card.querySelector(".st")!.clientHeight - parseFloat(getComputedStyle(card).paddingBlockStart) - parseFloat(getComputedStyle(card).paddingBlockEnd));
      expect(Math.abs(spare), `${width} px`).toBeLessThan(2);
      expect(await cutOrCovered(page, ".top, main"), `${width} px`).toEqual([]);
    }
  });
}

test("the first tasks open their own tabs, keep their ticks and follow a change of hour", async ({ page, ownApi }) => {
  await firstDay(page, ownApi, "en");
  const tasks = page.locator("#card-tasks li");
  for (const [title, tab] of [["Choose your home picture", "Look"], ["Check your sources", "Sources"], ["Invite a colleague", "Team"]]) {
    const row = tasks.filter({ hasText: title });
    await row.getByRole("button", { name: `Open: ${title}` }).click();
    await expect(page.getByRole("tab", { selected: true })).toHaveText(tab);
    if (tab === "Look") await page.getByRole("button", { name: "08:00" }).click();
    await page.locator("nav").getByRole("button", { name: "Home" }).click();
    await expect(page.locator("#card-brief")).toContainText("Canopy reads your sources tonight. Your first calls come tomorrow at 08:00.");
    const tick = row.getByRole("button", { name: `Mark as done: ${title}` });
    await tick.press("Space");
    await expect(tick).toHaveAttribute("aria-pressed", "true");
  }
  await page.reload();
  await expect(page.locator("#card-tasks .hd p")).toHaveText("3 of 3 done");
  await tasks.first().locator(".tb").click();
  await expect(page.locator("#card-tasks .hd p")).toHaveText("2 of 3 done");
});

test("the stool stays compact when the calls card is added back or made narrower", async ({ page, ownApi }) => {
  await firstDay(page, ownApi, "en");
  const calls = page.locator("#card-calls"), title = WORDS.en.calls.title;
  await expect(calls.locator("img")).toBeVisible();
  const first = (await calls.boundingBox())!;
  await page.getByRole("button", { name: "Arrange cards" }).click();
  await page.getByRole("button", { name: `Remove: ${title}` }).click();
  await page.getByRole("button", { name: `Add: ${title}` }).click();
  await expect(calls.locator("img")).toBeVisible();
  expect((await calls.boundingBox())!.height).toBe(first.height);
  await page.getByRole("button", { name: `Change size: ${title}` }).click();
  const narrow = (await calls.boundingBox())!;
  expect(narrow.width).toBeLessThan(first.width);
  expect(narrow.height).toBe(first.height);
});

test("a person can add numbers before the first morning and reset to the first cards", async ({ page, ownApi }) => {
  const { id } = await firstDay(page, ownApi, "en");
  await page.getByRole("button", { name: "Arrange cards" }).click();
  await page.getByRole("button", { name: "Add: Key numbers" }).click();
  await expect(page.locator("#card-numbers")).toContainText("0 of 3");
  await expect.poll(async () => (await askApi(id, "/v1/me/home", ownApi)).layout.at(-1).card).toBe("numbers");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#card-numbers")).toHaveCount(0);
});

/* The example stories give us real points inside all three countries of this map. */
const stories: News[] = NGOS.find(({ org }) => org.map === "ea").news.items;
const places = stories.map(({ place }) => {
  const { x, y } = spotOn(shapes, place);
  return { code: place.country, x: x * shapes.w / 100, y: y * shapes.h / 100 };
});
for (const [i, codes] of [["KE"], ["MW", "TZ"], ["PE", "KE", "MW"]].entries()) {
  test(`Home and News colour only the chosen countries: ${codes.join(", ")}`, async ({ page, ownApi }) => {
    const lang = LANGS[i];
    await firstDay(page, ownApi, lang, codes);
    for (const view of ["home", "news"]) {
      if (view === "news") await page.locator("nav").getByRole("button", { name: WORDS[lang].menu.news }).click();
      const area = page.locator(".map .our");
      await expect(area).toBeVisible();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const green = await area.evaluate((path, points) => points.map(({ x, y }) => path instanceof SVGPathElement && path.isPointInFill(new DOMPoint(x, y))), places);
        expect(green, `${view}, ${width} px`).toEqual(places.map(({ code }) => codes.includes(code)));
      }
    }
  });
}
