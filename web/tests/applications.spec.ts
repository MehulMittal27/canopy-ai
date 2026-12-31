/* What the page "Applications" promises (docs/design/pages/applications.html): every call the NGO works on stands in one of four columns,
   "Next step" takes it to the next one, and a chart shows what was asked for and granted. */
import type { Page } from "@playwright/test";
import type { Application, Call } from "../types";
import { askApi, chooseNgo, collisions, expect, LANGS, logIn, NGOS, plainTest, sameMarkup, startAt, test, WIDTHS, WORDS } from "./canopy";

const STEPS = ["deciding", "writing", "sent", "granted"];
const column = (page: Page, step: string) => page.locator(".kc").nth(STEPS.indexOf(step));

test("the applications have the markup of the finished page", async ({ page }) => {
  await logIn(page, "/applications");
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "applications", ["main"]);
});

for (const [i, { org, team }] of NGOS.entries()) {
  const lang = LANGS[i], words = WORDS[lang];
  test(`the next step takes a call from the decision to the sent applications without a mouse: ${org.id}`, async ({ page, ownApi }) => {
    const ask = (path: string) => askApi(org.id, path, ownApi, lang);
    const calls: Call[] = (await ask("/v1/calls")).items, sent: Application[] = (await ask("/v1/applications")).items;
    const [call] = calls.filter((c) => c.step === "deciding"), writing = calls.filter((c) => c.step === "writing");
    const columns = async (...titles: string[][]) => { for (const [at, step] of STEPS.entries()) {
      await expect(column(page, step).locator("h3"), step).toHaveText(titles[at]);
      await expect(column(page, step).locator("h2"), step).toHaveText(`${words.step[step]}${titles[at].length}`);
    } };
    const titles = (of: { title: string }[]) => of.map((one) => one.title), at = (step: string) => titles(sent.filter((a) => a.step === step));
    const card = page.locator(".kk", { has: page.getByRole("heading", { name: call.title }) }), focus = page.locator(":focus");
    let arrive = () => {};
    const picture = new Promise<void>((now) => { arrive = now; });
    await page.route("**/stool.webp", async (route) => { await picture; await route.continue(); }); // the picture of the empty column comes after the card has moved
    const overTheMenu = async () => expect(await card.evaluate((el) => el.getBoundingClientRect().bottom - Math.min(...[".rail", ".toast"].map((part) => document.querySelector(part)!.getBoundingClientRect().top)))).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 844 }); // the menu of a phone covers the lower edge of the page
    await startAt(page, "/applications", lang, org.id);
    await columns([call.title], titles(writing), at("sent"), at("granted"));

    const steps: string[] = [];
    let twice = () => {};
    const pressed = new Promise<void>((now) => { twice = now; });
    await page.route(`**/v1/calls/${call.id}`, async (route) => {
      steps.push(route.request().postDataJSON().step);
      await pressed;
      await route.fallback();
    });
    await card.getByRole("button", { name: words.applications.next }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter"); // the answer to the first press is still on its way
    twice();
    await expect(focus).toContainText(call.title); // its button is gone, the keyboard goes on at its card
    arrive();
    await page.locator(".seat img").evaluate((img: HTMLImageElement) => img.decode());
    await overTheMenu();
    await columns([], titles(calls.filter((c) => c === call || c.step === "writing")), at("sent"), at("granted"));
    await expect(column(page, "deciding")).toContainText(words.applications.empty);
    expect(steps).toEqual(["writing"]);

    await page.keyboard.press("Tab");
    await expect(focus).toHaveAccessibleName(`${words.applications.next}: ${call.short}`);
    await page.keyboard.press("Enter");
    await expect(focus).toHaveAccessibleName(words.applications.howMuch); // a call names a range, not what the NGO asks for
    await overTheMenu();
    await columns([], titles(writing), [call.title, ...at("sent")], at("granted"));
    await page.keyboard.press("Escape");
    await expect(card.getByRole("img")).toHaveAccessibleName(team.items.find((p: { id: string }) => p.id === call.owner).name);
    await expect(card.getByRole("button")).toHaveText([words.applications.addAmount, words.applications.undo]); // the funder decides, there is no next step

    await column(page, "writing").getByRole("button", { name: words.applications.open }).first().press("Enter");
    await expect(page).toHaveURL(`/funding/${writing[0].id}`);
  });
}

/* The ask: after "Next step" a short message with an "Undo" button that puts the call back where it was, with the keyboard too. */
for (const [i, { org }] of NGOS.entries()) {
  const lang = LANGS[i], words = WORDS[lang], w = words.applications;
  test(`"Undo" puts a call back where it was, without a mouse: ${org.id}`, async ({ page, ownApi }) => {
    const ask = async () => ({ calls: await askApi(org.id, "/v1/calls", ownApi, lang), sent: await askApi(org.id, "/v1/applications", ownApi, lang) });
    const before = await ask(), focus = page.locator(":focus"), message = page.locator(".toast");
    await startAt(page, "/applications", lang, org.id);
    for (const [from, to] of [["deciding", "writing"], ["writing", "sent"]]) {
      const [call] = before.calls.items.filter((c: Call) => c.step === from);
      const card = (step: string) => column(page, step).locator(".kk", { hasText: call.title });
      await card(from).getByRole("button", { name: w.next }).press("Enter");
      await expect(message.locator("span")).toHaveText(w.moved.replace("{{step}}", words.step[to]));
      await expect(page.locator(".kk:focus-within h3")).toHaveText(call.title);
      for (let tabs = 0; tabs < 5 && (await focus.textContent()) !== w.undo; tabs++) await page.keyboard.press("Tab");
      await expect(focus).toHaveText(w.undo);
      await expect(card(to)).toHaveCount(1);
      await page.keyboard.press("Enter");
      await expect(card(from)).toBeFocused();
      await expect(card(to)).toHaveCount(0);
      await expect(message).toHaveCount(0);
      expect(await ask()).toEqual(before);
    }
  });
}

test("the message about a step stays until the person goes on", async ({ page, ownApi }) => {
  void ownApi;
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, "/applications");
  const message = page.locator(".toast"), next = column(page, "deciding").getByRole("button", { name: WORDS.en.applications.next });
  const undo = message.getByRole("button", { name: WORDS.en.applications.undo });
  await next.click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(undo).toBeInViewport();
  await undo.focus();
  await page.keyboard.press("Escape");
  await expect(message).toHaveCount(0);
  await expect(column(page, "writing").locator(".kk").first()).toBeFocused();
  await column(page, "writing").getByRole("button", { name: WORDS.en.applications.next }).first().click();
  await expect(undo).toBeInViewport();
  await page.locator("h1").click();
  await expect(message).toHaveCount(0);
});

/* The ask: "Sending an application lowers the percentage at once, although the funder has not decided yet. Count only applications that were decided. The bars stay as they are."
   Granted of what was asked for in the last four quarters, without what waits. api/data: 104,000 of 242,000 - 30,000, 80,000 of 190,000 - 42,000, 100,000 of 183,000 - 25,000 */
for (const [i, { org }] of NGOS.entries()) {
  for (const lang of LANGS) {
    test(`an application that was sent leaves the percentage as it is, on both pages: ${org.id}, ${lang}`, async ({ page, ownApi: _ }) => {
      const percent = `${[49, 54, 63][i]}${{ en: "", de: "\u00a0", fr: "\u202f" }[lang]}%`, w = WORDS[lang].applications;
      await startAt(page, "/applications", lang, org.id);
      await expect(page.locator(".mw .big")).toHaveText(percent);
      await column(page, "writing").getByRole("button", { name: w.next }).first().click();
      await expect(page.locator(":focus")).toHaveAccessibleName(w.howMuch);
      await page.keyboard.type("90000");
      await page.keyboard.press("Enter");
      await expect(page.locator(".mb .q").last()).toHaveAccessibleName({ en: /2027.*€90,000/, de: /2027.*90\.000\s€/, fr: /2027.*90\s000\s€/ }[lang]); // the bars count it at once
      await expect(page.locator(".mw .big")).toHaveText(percent);
      await page.goto("/");
      await expect(page.locator("#card-money .big")).toHaveText(percent);
    });
  }
}

test("the percentage waits for the first decision", async ({ page }) => {
  const quarters = ["2025-Q2", "2025-Q3", "2025-Q4", "2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4", "2027-Q1"].map((quarter, i) => ({ quarter, asked: i === 7 ? 20000 : 0, granted: 0, waiting: i === 7 ? 20000 : 0 }));
  await page.route("**/v1/money?*", (route) => route.fulfill({ json: { currency: "EUR", quarters }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await logIn(page, "/applications");
  await expect(page.locator(".mw .big")).toHaveText("–");
});

/* The ask: when a call goes to Sent, the person says how much the NGO asked for. They can skip it and add it later on the card.
   The card and the chart then show the amount, also after a reload. */
for (const [i, { org }] of NGOS.entries()) {
  const lang = LANGS[i], words = WORDS[lang], w = words.applications;
  test(`a sent call asks for its amount, and the card and the chart show it, without a mouse: ${org.id}`, async ({ page, ownApi }) => {
    const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
    const calls: Call[] = (await askApi(org.id, "/v1/calls", ownApi, lang)).items, call = calls.find((c) => c.step === "writing")!;
    const card = column(page, "sent").locator(".kk", { hasText: call.title }), focus = page.locator(":focus"), bars = page.locator(".mb .q");
    const names = () => bars.evaluateAll((all) => all.map((bar) => bar.getAttribute("aria-label")));
    await startAt(page, "/applications", lang, org.id);
    await expect(bars).toHaveCount(8);
    const before = await names();
    await column(page, "writing").getByRole("button", { name: w.next }).press("Enter");

    // not known yet
    await expect(focus).toHaveAccessibleName(w.howMuch);
    await press("Enter", "Tab", "Tab");
    await expect(focus).toHaveText(w.skip);
    await press("Enter");
    await expect(focus).toHaveAccessibleName(`${w.addAmount}: ${call.title}`);
    await page.reload();
    await expect(bars).toHaveCount(8);
    expect(await names()).toEqual(before);

    // later, first with a wrong number
    await card.getByRole("button", { name: w.addAmount }).press("Enter");
    await page.keyboard.type("3.600 €");
    await press("Enter");
    await expect(card).toContainText({ en: "€3,600 asked for", de: "3.600 € beantragt", fr: "3 600 € demandés" }[lang]);
    await expect(focus).toHaveAccessibleName(`${words.funding.change}: ${call.title}`);
    await press("Enter");
    await expect(focus).toHaveValue("3600");
    await press("End", "0", "Enter");
    const shown = async () => {
      await expect(card).toContainText({ en: "€36,000 asked for", de: "36.000 € beantragt", fr: "36 000 € demandés" }[lang]);
      await expect(bars.last()).toHaveAccessibleName({ en: /2027.*€36,000/, de: /2027.*36\.000\s€/, fr: /2027.*36\s000\s€/ }[lang]);
      expect((await names()).slice(0, -1)).toEqual(before.slice(1));
    };
    await shown();
    await page.reload();
    await shown();
  });
}

plainTest("an amount that did not reach the server is not shown as saved", async ({ page }) => {
  const { applications: w, ngo } = WORDS.en, calls = await askApi("lake-schools", "/v1/calls"), { items } = await askApi("lake-schools", "/v1/applications");
  const sent: Call = calls.items.find((c: Call) => c.step === "writing");
  await page.route("**/v1/calls?*", (route) => route.fulfill({ json: { ...calls, items: calls.items.map((c: Call) => (c.id === sent.id ? { ...c, step: "sent" } : c)) } }));
  await page.route("**/v1/applications", (route) => route.fulfill({ json: { items: [{ id: sent.id, title: sent.title, funder: sent.funder, step: "sent", owner: sent.owner, amount: null, currency: "EUR", date: "2027-01-11" }, ...items] } }));
  await page.route("**/v1/calls/*/amount", (route) => route.abort());
  await logIn(page, "/applications");
  const card = column(page, "sent").locator(".kk").first();
  await card.getByRole("button", { name: w.addAmount }).click();
  await page.keyboard.type("50000");
  await page.keyboard.press("Enter");
  await expect(card.getByRole("alert")).toHaveText(ngo.saveFailed);
  await expect(card.getByLabel(w.howMuch)).toHaveValue("50000"); // nothing has to be typed again
  await card.getByRole("button", { name: ngo.cancel }).click();
  await expect(card).not.toContainText("asked for");
});

plainTest("a step that could not be taken back is not shown as taken back", async ({ page }) => {
  const { applications: w, state, step } = WORDS.en, message = page.locator(".toast");
  let kept = "deciding"; // what the server knows, without changing the API that all tests share
  const calls = await askApi("lake-schools", "/v1/calls");
  await page.route("**/v1/calls?*", (route) => route.fulfill({ json: { ...calls, items: calls.items.map((c: Call) => (c.step === "deciding" ? { ...c, step: kept } : c)) } }));
  await page.route("**/v1/calls/*", async (route) => {
    const asked = route.request().postDataJSON().step;
    if (asked === "deciding") return route.abort();
    kept = asked;
    await route.fulfill({ json: {} });
  });
  await logIn(page, "/applications");
  await column(page, "deciding").getByRole("button", { name: w.next }).click();
  await message.getByRole("button", { name: w.undo }).click();
  await expect(page.locator(".st")).toContainText(state.error);
  await page.getByRole("button", { name: state.tryAgain }).click();
  await expect(column(page, "deciding").locator(".kk")).toHaveCount(0);
  await expect(message).toContainText(step.writing); // and it can be tried once more
});

plainTest("a step that did not reach the server is not shown as done", async ({ page }) => {
  await logIn(page, "/applications");
  await page.route("**/v1/calls/*", (route) => route.abort());
  await column(page, "deciding").getByRole("button", { name: WORDS.en.applications.next }).click();
  await expect(page.getByRole("status")).toContainText(WORDS.en.state.error);
  await expect(page.locator(".mb .q")).toHaveCount(8); // the chart is another question to the server
  await page.getByRole("button", { name: WORDS.en.state.tryAgain }).click();
  await expect(column(page, "deciding").locator(".kk")).toHaveCount(1);
});

/* api/README.md: until the first application is sent, there is no chart. */
test("an NGO that never asked for money sees four empty columns and no chart", async ({ page }) => {
  const { money } = NGOS[0];
  await page.route("**/v1/calls?*", (route) => route.fulfill({ json: { items: [] } }));
  await page.route("**/v1/applications", (route) => route.fulfill({ json: { items: [] } }));
  await page.route("**/v1/money*", (route) => route.fulfill({ json: { ...money, quarters: money.quarters.map((q: { quarter: string }) => ({ ...q, asked: 0, granted: 0, waiting: 0 })) } }));
  await logIn(page, "/applications");
  await expect(page.locator(".kc .seat")).toHaveText(STEPS.map(() => WORDS.en.applications.empty));
  await expect(page.getByRole("heading", { name: WORDS.en.money.title })).toHaveCount(0);
});

for (const lang of LANGS) {
  test(`no text or button covers another one on the applications page: ${lang}`, async ({ page, ownApi }) => {
    void ownApi;
    const w = WORDS[lang].applications;
    await startAt(page, "/applications", lang, NGOS[0].org.id);
    for (const { org, money } of NGOS) {
      await chooseNgo(page, org.name);
      await expect(page.locator(".kk")).toHaveCount(4);
      await expect(page.locator(".mb .q")).toHaveCount(money.quarters.length);
      await page.evaluate(() => document.fonts.ready);
      const everyWidth = async (state: string) => { for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        expect(await collisions(page), `${org.id} ${width} px ${state}`).toEqual([]);
      } };
      await everyWidth("as it starts");
      await column(page, "writing").getByRole("button", { name: w.next }).click();
      await page.getByRole("button", { name: w.skip }).click();
      await page.keyboard.press("Escape"); // the message with "Undo" lies over the page
      await everyWidth("without an amount");
      await column(page, "sent").getByRole("button", { name: w.addAmount }).click();
      await everyWidth("asking for the amount");
    }
  });
}
