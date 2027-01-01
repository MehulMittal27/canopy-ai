/* The public landing page: the finished design at three widths, one example across the page, and every action without a mouse. */
import type { Page } from "@playwright/test";
import type { BriefLine, CallDetail, News } from "../types";
import { askApi, cutOrCovered, expect, LANGS, NGOS, sameMarkup, test, WORDS } from "./canopy";

const widths = [1440, 900, 390];
const examples = ["schools", "animals", "water"] as const;

test("the signed-out page follows the finished landing page on desktop, tablet and phone", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".pin")).toHaveCount(4);
  await sameMarkup(page, "landing", [".bar0 nav", ".mini", ".any", ".ph", "#place", ".lv2 .crit", ".nl0", ".faq", ".fo"]);
  const finished = await page.context().newPage();
  await finished.goto(new URL("../../docs/design/pages/landing.html", import.meta.url).href);
  // The API's shorter eligibility passage can take one line less than the letter in the design.
  const boxes = (p: Page) => p.locator(".site > section, .bar0, .h0c, .mini, .shot, .spot, .lv2 .twigs, .map, .endc").evaluateAll(async (parts) => {
    await document.fonts.ready;
    return parts.map((part) => {
      const box = part.getBoundingClientRect();
      return [part.id || part.className, Math.round(box.x), Math.round(box.width), part.id === "leaves" ? undefined : Math.round(box.height)];
    });
  });
  for (const width of widths) {
    await Promise.all([page, finished].map((p) => p.setViewportSize({ width, height: 900 })));
    expect(await boxes(page), `${width} px`).toEqual(await boxes(finished));
  }
});

// The landing page promises all five answers and all four place names, not just the numbers.
const obscuredLabels = (page: Page, panel: string, label: string) => page.locator(panel).evaluate((panel, label) => {
  const frame = panel.getBoundingClientRect(), labels = [...panel.querySelectorAll(label)];
  const boxes = labels.map((el) => el.getBoundingClientRect());
  return labels.filter((el, index) => {
    const box = boxes[index], name = document.createRange();
    name.selectNodeContents(el.lastChild!);
    const clipped = box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom;
    const covered = boxes.some((b) => box !== b && box.left < b.right && b.left < box.right && box.top < b.bottom && b.top < box.bottom);
    return clipped || covered || !name.getBoundingClientRect().width;
  }).map((el) => el.textContent);
}, label);

for (const lang of LANGS) {
  test(`the intro clears the tree, the menu fits one line and every landing label fits: ${lang}`, async ({ page }) => {
    await page.goto("/");
    await page.locator(".bar0 .seg button").nth(LANGS.indexOf(lang)).press("Space");
    for (const [i, { org }] of NGOS.entries()) {
      await page.locator("#news .sw button").nth(i).press("Enter");
      await expect(page.locator(".shot img")).toHaveAttribute("src", `/site/home-${org.id}-${lang}.webp`);
      await expect(page.locator(".pin")).toHaveCount(4);
      await expect(page.locator(".spot .an")).toHaveCount(5);
      await page.evaluate(() => document.fonts.ready);
      for (const width of [360, 440, 441, 600, 760, 761, 820, 900, 1024, 1100, 1180, 1240, 1270, 1271, 1440]) {
        const sample = `${org.id} at ${width} px`;
        await page.setViewportSize({ width, height: 900 });
        if (width >= 441 && width <= 1270) {
          const gap = await page.locator(".h0").evaluate((intro) =>
            intro.querySelector(".scene")!.getBoundingClientRect().top - intro.querySelector(".h0c p")!.getBoundingClientRect().bottom);
          expect(gap, sample).toBeGreaterThanOrEqual(0);
        }
        const lines = await page.locator(".bar0 nav a:visible").evaluateAll((links) => links.map((link) => {
          const text = document.createRange();
          text.selectNodeContents(link);
          return text.getClientRects().length;
        }));
        expect(lines, sample).toEqual(width <= 1140 ? [] : [1, 1, 1, 1]);
        // On phones the three morning cards scroll horizontally, one card at a time.
        const parts = width < 761 ? ".site > :not(#morning), #morning h2" : ".site";
        await expect.poll(() => cutOrCovered(page, parts), { message: sample }).toEqual([]);
        expect(await obscuredLabels(page, ".spot", ".an"), sample).toEqual([]);
        for (const story of await page.locator(".nq").all()) {
          await story.press("Enter");
          await expect.poll(() => obscuredLabels(page, ".map", ".pin"), { message: sample }).toEqual([]);
        }
      }
    }
  });

  test(`all four switches change the picture, best call, answers and map together: ${lang}`, async ({ page }) => {
    const { landing } = WORDS[lang];
    await page.goto("/");
    await page.locator(".bar0 .seg button").nth(LANGS.indexOf(lang)).press("Space");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page).toHaveTitle(`Canopy: ${landing.hero.title.replace("\n", " ")}`);
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute("content", landing.hero.text);
    for (const [step, index] of [1, 0, 2, 1, 0].entries()) {
      const { org, home } = NGOS[index];
      if (step) await page.locator(".sw").nth(step - 1).getByRole("button", { name: landing.example.names[examples[index]] }).press("Enter");
      const best = home.brief.find((line: BriefLine) => line.kind === "call").ref.id;
      const call: CallDetail = await askApi(org.id, `/v1/calls/${best}`, undefined, lang);
      const news: News[] = (await askApi(org.id, "/v1/news", undefined, lang)).items.slice(0, 4);
      await expect(page.locator(".sw [aria-pressed=true]")).toHaveText(Array(4).fill(landing.example.names[examples[index]]));
      await expect(page.locator(".shot img")).toHaveAttribute("src", `/site/home-${org.id}-${lang}.webp`);
      await page.locator(".shot img").evaluate((image: HTMLImageElement) => image.decode());
      await expect(page.locator(".mini b, .mc b")).toHaveText([call.title, call.title]);
      await expect(page.locator(".m3 .big").first()).toHaveText(home.ready_at);
      await expect(page.locator(".spot .a1")).toContainText(org.criteria.theme[lang]);
      await expect(page.locator(".letter p")).toHaveText([call.funder, call.text]);
      await expect(page.locator(".nl0 .ti")).toHaveText(news.map((story) => story.title));
      await expect(page.locator(".pin")).toHaveText(news.map((story, i) => `${i + 1}${story.place.name}`));
      await expect(page.locator(".map svg")).toHaveAccessibleName(WORDS[lang].news.map.replace("{{countries}}", org.countries.map((c: { name: Record<string, string> }) => c.name[lang]).join(", ")));
    }
  });
}

test("questions select answers, leaves point to passages and each FAQ answer opens and closes", async ({ page }) => {
  await page.goto("/");
  const criteria = ["country", "theme", "amount", "who", "time"];
  for (const [index, key] of criteria.entries()) {
    await page.locator(".qs button").nth(index).press("Enter");
    await expect(page.locator(".spot .on")).toHaveAttribute("id", `answer-${key}`);
    await page.locator(".crit button").nth(index).press("Space");
    await expect(page.locator(".letter mark.on")).toHaveAttribute("id", `passage-${key}`);
    await expect(page.locator(".lv2 .twigs img.on")).toHaveAttribute("src", `/leaves/leaf-${index}-fit.webp`);
  }
  const branch = page.locator(".lv2 .twigs"), box = (await branch.boundingBox())!;
  await branch.click({ position: { x: box.width / 2, y: box.height / 4 } });
  await expect(page.locator(".letter mark.on")).toHaveAttribute("id", "passage-amount");
  for (const { question, answer } of Object.values<{ question: string; answer: string }>(WORDS.en.landing.faq.items)) {
    const button = page.getByRole("button", { name: question, exact: true });
    if (await button.getAttribute("aria-expanded") === "false") await button.press("Enter");
    await expect(page.locator(".faq p")).toHaveText([answer]);
    await button.press("Space");
    await expect(page.locator(".faq p")).toHaveCount(0);
  }
});

test("each story and its pin select each other at every landing width", async ({ page }) => {
  await page.goto("/");
  for (const [i, { org }] of NGOS.entries()) {
    await page.locator("#news .sw button").nth(i).press("Enter");
    await expect(page.locator(".shot img")).toHaveAttribute("src", `/site/home-${org.id}-en.webp`);
    await expect(page.locator(".nl0 .ti").first()).toHaveText(NGOS[i].news.items[0].title.en);
    await page.evaluate(() => document.fonts.ready);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (let at = 0; at < 4; at++) {
        const pin = page.locator(".pin").nth(at), story = page.locator(".nq").nth(at);
        if (at % 2) await pin.press("Enter");
        else await story.press("Space");
        await expect(pin).toHaveAttribute("aria-pressed", "true");
        await expect(story).toHaveAttribute("aria-expanded", "true");
        await expect.poll(() => cutOrCovered(page, "#news"), { message: `${org.id}, ${width} px, pin ${at + 1}` }).toEqual([]);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
});

test("the project and signup links have their own destinations, and both previews require login outside the demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Build with us" })).toHaveAttribute("href", "https://github.com/MehulMittal27/canopy-ai");
  for (const link of [".h0c .btn:not(.w)", ".seat0", ".endc .btn.w"]) {
    await page.locator(link).press("Enter");
    await expect(page).toHaveURL("/first-questions");
    await expect(page.getByLabel(WORDS.en.start.ngoName)).toBeFocused();
    await page.goBack();
  }
  for (const link of [".h0c .btn.w", ".shot"]) {
    await page.locator(link).press("Enter");
    await expect(page).toHaveURL("/log-in");
    await expect(page.getByLabel(WORDS.en.login.email)).toBeVisible();
    await expect(page.getByText(WORDS.en.login.demo)).toHaveCount(0);
    await page.goBack();
  }
});
