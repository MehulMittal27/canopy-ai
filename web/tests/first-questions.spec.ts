/* The five first questions. What was asked for:
   "They open from 'New here? Bring your NGO' and 'Add an NGO', and end on the new home page. Amounts use the NGO's currency, not always euros."
   "Put both fields on the first question page, above the first question. If the person is already logged in, ask only for the NGO's name. 'Next' works once the fields are filled in." */
import type { Page } from "@playwright/test";
import { askApi, chooseNgo, collisions, expect, LANGS, logIn, MORNING, NGOS, plainTest, sameMarkup, startAt, test, VISITOR, WIDTHS, WORDS } from "./canopy";

const { start, login, top, menu, ngo } = WORDS.en;
const option = (page: Page, name: string) => page.locator(".opts").getByRole("button", { name, exact: true });
const next = (page: Page) => page.locator(".cta .btn").last();
const answer = async (page: Page, ...names: string[]) => {
  await expect(next(page)).toBeDisabled();
  for (const name of names) await option(page, name).click();
  await next(page).click();
};
/** "New here?", and question 1 for a person whom nobody knows yet */
const begin = async (page: Page, country: string) => {
  await page.goto("/log-in");
  await page.getByRole("button", { name: login.newHere }).click();
  await page.getByLabel(start.ngoName).fill("River Kitchens");
  await page.getByLabel(start.firstName).fill("Jonas");
  await answer(page, country);
};

test("\"New here?\" leads through the markup of the finished pages to the home page of the new NGO", async ({ page, ownApi }) => {
  await page.clock.setFixedTime(MORNING);
  await page.goto("/log-in");
  await page.getByRole("button", { name: login.newHere }).click();
  await expect(page.getByLabel(start.ngoName)).toBeFocused();
  await page.getByLabel(start.ngoName).fill("River Kitchens");
  await page.getByLabel(start.firstName).fill("Jonas");
  for (const [at, chosen] of ["Burundi", "Schools", "€10,000 to €50,000", "German e.V.", "2 weeks"].entries()) {
    await expect(page).toHaveURL(at ? `/first-questions/${at + 1}` : "/first-questions");
    await expect(page).toHaveTitle(`Canopy: ${Object.values<{ title: string }>([start.country, start.theme, start.amount, start.who, start.time])[at].title}`);
    await option(page, chosen).click();
    await sameMarkup(page, `first-questions-${at + 1}`, [".app"]);
    await next(page).click();
    await expect(page.getByRole("heading")).toBeFocused();
  }
  await sameMarkup(page, "first-questions-6", [".app"]);
  await next(page).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator(".t-brief h1")).toHaveText("Good morning, Jonas.");
  await expect(page.locator(".ngb")).toHaveText("RKRiver KitchensSchools");
  expect((await askApi("river-kitchens", "/v1/org", ownApi)).criteria).toEqual({ country: "Burundi", theme: "Schools", amount: { min: 10000, max: 50000, currency: "EUR" }, who: "German e.V.", time: { min_days: 14 } });
  await page.locator(".ngb").click();
  await expect(page.locator(".menu .nm")).toHaveText(["River KitchensSchools", top.addNgo]); // nobody gave this person another NGO
  await page.goBack();
  await expect(page).toHaveURL("/"); // the last question is over
  await page.reload();
  await expect(page.locator(".ngb")).toContainText("River Kitchens");
});

/* Without a mouse, in each language with another NGO, and with a country that is not on the first page */
const AMOUNTS = {
  en: { EUR: ["up to €10,000", "€10,000 to €50,000", "€50,000 to €100,000", "more than €100,000"], own: "more than KES 10,000,000" },
  de: { EUR: ["bis 10.000 €", "10.000 bis 50.000 €", "50.000 bis 100.000 €", "mehr als 100.000 €"], own: "mehr als 100.000 CHF" },
  fr: { EUR: ["jusqu’à 10 000 €", "10 000 à 50 000 €", "50 000 à 100 000 €", "plus de 100 000 €"], own: "plus de 100 000 000 F CFA" },
};
const CASES = {
  en: { find: "keny", country: "Kenya", form: "local", currency: "KES", name: "Kenyan shillings", min: 10_000_000 },
  de: { find: "osterr", country: "Österreich", form: "swiss", currency: "CHF", name: "Schweizer Franken", min: 100_000 },
  fr: { find: "cote d'iv", country: "Côte d’Ivoire", form: "local", currency: "XOF", name: "francs CFA (BCEAO)", min: 100_000_000 },
};
for (const [i, lang] of LANGS.entries()) {
  const { org, home } = NGOS[i], words = WORDS[lang], w = words.start, amounts = AMOUNTS[lang], wanted = CASES[lang];
  test(`"Add an NGO" asks ${home.person.name} in ${lang} and without a mouse, in the currency of the new NGO`, async ({ page, ownApi }) => {
    const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
    const focus = page.locator(":focus"), heading = page.getByRole("heading"), options = page.locator(".opts").first().locator("button");
    /** From the title to an option, and to "Next" */
    const choose = async (at: number, count: number) => {
      await expect(heading).toBeFocused();
      for (let i = 0; i <= at; i++) await press("Tab");
      await press("Space");
      await expect(focus).toHaveAttribute("aria-pressed", "true");
      for (let i = at; i <= count; i++) await press("Tab"); // the other options and "Back"
      await expect(focus).toHaveText(w.next);
      await press("Enter");
    };
    await startAt(page, "/", lang, org.id);
    await page.locator(".ngb").focus();
    await press("Enter", ...NGOS.map(() => "Tab"), "Tab");
    await expect(focus).toHaveText(words.top.addNgo);
    await press("Enter");

    await expect(page.locator(".sp-l input")).toHaveCount(1); // the API knows the first name
    await expect(focus).toHaveAccessibleName(w.ngoName);
    await page.keyboard.type("Hill Library");
    await expect(page.getByText(w.ngoName, { exact: true })).toBeVisible();
    await press("Enter");
    await expect(page).toHaveURL("/first-questions"); // no country yet
    await expect(heading).toHaveText(w.country.title);
    await expect(options).toHaveText([...["BI", "KE", "NP", "PE", "DE"].map((code) => new Intl.DisplayNames(lang, { type: "region" }).of(code)!), w.country.more]);
    await expect(next(page)).toBeDisabled();
    for (let i = 0; i < 6; i++) await press("Tab");
    await press("Enter");
    await expect(focus).toHaveAccessibleName(w.country.find);
    await page.keyboard.type("nowhere");
    await expect(page.getByRole("status")).toHaveText(w.country.none);
    await press("ControlOrMeta+a");
    await page.keyboard.type(wanted.find);
    await press("Enter");
    await expect(option(page, wanted.country)).toHaveAttribute("aria-pressed", "true");
    await expect(focus).toHaveValue(""); // ready for one more
    await press("Escape");
    await expect(focus).toHaveText(w.country.more);
    await press("Tab", "Enter");

    await expect(options).toHaveText(Object.values(w.theme.options));
    await choose(7, 8);
    await expect(page.locator("main p").first()).toHaveText(w.amount.help);
    await expect(options).toHaveText(amounts.EUR.map((text) => text.replace(/ (?=€)/, "\u00a0"))); // the NGO that was open counts in euros
    await choose(3, 4);
    await expect(options).toHaveText(Object.values(w.who.options));
    await choose(wanted.form === "swiss" ? 2 : 4, 5);

    // This NGO has another currency: the amount is asked once more, with the same answer pressed
    await expect(page).toHaveURL("/first-questions/3");
    await expect(page.getByRole("status")).toHaveText(w.amount.otherCurrency.replace("{{currency}}", wanted.name));
    await expect(options.nth(3)).toHaveText(amounts.own);
    await expect(options.nth(3)).toHaveAttribute("aria-pressed", "true");
    for (let i = 0; i < 6; i++) await press("Tab");
    await press("Enter");
    await expect(options).toHaveText([1, 2, 4, 8].map((count) => w.time[count === 1 ? "weeks_one" : "weeks_other"].replace("{{count}}", count)));
    await choose(0, 4);
    await expect(heading).toHaveText(w.ready.title);
    await expect(page.locator("main p")).toHaveText(w.ready.help.replace("{{time}}", "06:00"));
    await press("Tab", "Tab");
    await expect(focus).toHaveText(w.finish);
    await press("Enter");

    await expect(page.locator(".ngb")).toHaveText(`HLHill Library${w.theme.options.refugees}`);
    await expect(page.locator(".top .me")).toHaveAccessibleName(home.person.name);
    expect((await askApi("hill-library", "/v1/org", ownApi)).criteria).toEqual({
      country: wanted.country, theme: w.theme.options.refugees, amount: { min: wanted.min, max: null, currency: wanted.currency }, who: w.who.options[wanted.form], time: { min_days: 7 },
    });
    // The person keeps the other NGOs, also after the next log in
    for (const again of [false, true]) {
      if (again) await page.goto("/log-in");
      if (again) await page.locator("form button[type=submit]").click();
      await page.locator(".ngb").click();
      await expect(page.locator(".menu .nm > b")).toHaveText([...NGOS.map((n) => n.org.name), "Hill Library", words.top.addNgo]);
      await press("Escape");
    }
    await page.goto("/our-ngo/criteria");
    await chooseNgo(page, "Hill Library");
    await expect(page.locator(".sr").nth(2)).toContainText(amounts.own);
    await page.locator(".sr .btn").nth(2).click();
    await expect(page.getByLabel(words.ngo.smallestAmount)).toHaveValue(String(wanted.min));
    await expect(page.getByLabel(words.ngo.largestAmount)).toHaveValue("");
    await page.getByLabel(words.ngo.smallestAmount).fill(String(wanted.min * 2)); // still without a largest amount
    await press("Enter");
    await expect(page.locator(".sr").nth(2)).toContainText(amounts.own.replace("100", "200").replace("10,", "20,"));
  });
}

test("a person whose NGO counts in Swiss francs is asked in Swiss francs", async ({ page, ownApi }) => {
  const swiss = { name: "River Gardens", person: "Ana", countries: [{ code: "PE", name: "Peru" }], theme: "Water", amount: { max: 50000, currency: "CHF" }, who: "Swiss association", time: { min_days: 28 } };
  await fetch(`${ownApi}/v1/orgs`, { method: "POST", headers: { ...VISITOR, "Content-Type": "application/json" }, body: JSON.stringify(swiss) });
  await page.addInitScript(() => localStorage.setItem("canopy.createdOrgsStub", "river-gardens"));
  await logIn(page);
  await chooseNgo(page, "River Gardens");
  await page.locator(".ngb").click();
  await page.getByRole("button", { name: top.addNgo }).click();
  await page.getByLabel(start.ngoName).fill("Hill Library");
  await answer(page, "Germany", "Kenya");
  await answer(page, "Water", "Food");
  await answer(page, "up to CHF 10,000");
  await answer(page, "Swiss association");
  await answer(page, "4 weeks"); // the same currency: nothing is asked twice
  await next(page).click();
  await expect(page.locator(".ngb")).toHaveText("HLHill LibraryWater, Food");
  const { countries, criteria } = await askApi("hill-library", "/v1/org", ownApi);
  expect(countries.map((c: { code: string }) => c.code)).toEqual(["DE", "KE"]);
  expect(criteria.amount).toEqual({ min: null, max: 10000, currency: "CHF" });
});

/* docs/design/pages/first-questions-6.html has a "Back" */
test("going back keeps every answer, and a new answer corrects the same NGO", async ({ page, ownApi }) => {
  await begin(page, "Kenya");
  await answer(page, "Water");
  await answer(page, "€50,000 to €100,000");
  await answer(page, "French association");
  await answer(page, "8 weeks");
  await expect(page.getByRole("heading")).toHaveText(start.ready.title);
  await page.goBack();
  await expect(option(page, "8 weeks")).toHaveAttribute("aria-pressed", "true");
  for (const [at, chosen] of [[4, "French association"], [3, "€50,000 to €100,000"], [2, "Water"], [1, "Kenya"]] as const) {
    await page.getByRole("button", { name: start.back }).click();
    await expect(page.locator(".chip")).toHaveText(start.count.replace("{{step}}", at));
    await expect(option(page, chosen)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByLabel(start.firstName)).toHaveValue("Jonas");
  await page.getByLabel(start.ngoName).fill(" River Library ");
  await option(page, "Kenya").click();
  await option(page, "Nepal").click();
  for (let step = 1; step <= 5; step++) await next(page).click();
  await expect(page.getByRole("heading")).toHaveText(start.ready.title);
  await next(page).click();
  await expect(page.locator(".ngb")).toContainText("River Library");
  const org = await askApi("river-kitchens", "/v1/org", ownApi); // the id it got the first time
  expect([org.name, org.criteria.country, org.criteria.time.min_days]).toEqual(["River Library", "Nepal", 56]);
  expect((await fetch(`${ownApi}/v1/org`, { headers: { ...VISITOR, "X-Org": "river-library" } })).status).toBe(404);
});

test("\"Next\" waits for the name of the NGO, the first name and a country", async ({ page }) => {
  await page.goto("/first-questions/4"); // nobody can start in the middle
  await expect(page).toHaveURL("/first-questions");
  const name = page.getByLabel(start.ngoName), person = page.getByLabel(start.firstName);
  await name.fill("River Kitchens");
  await person.fill("Jonas");
  await option(page, "Peru").click();
  await expect(next(page)).toBeEnabled();
  for (const field of [name, person]) {
    const typed = await field.inputValue();
    await field.fill("   ");
    await expect(next(page)).toBeDisabled();
    await field.fill(typed);
  }
  await option(page, "Peru").click();
  await expect(next(page)).toBeDisabled();
  expect(Number(await next(page).evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(1); // and it looks like it
  await option(page, "Peru").click();
  await person.press("Enter"); // as in the log in
  await expect(page).toHaveURL("/first-questions/2");
  await page.reload(); // the answers are gone
  await expect(page).toHaveURL("/first-questions");
  await expect(name).toHaveValue("");
});

plainTest("an NGO that did not reach the server is not shown as created, and two presses create one", async ({ page }) => {
  await begin(page, "Peru");
  await answer(page, "Water");
  await answer(page, "up to €10,000");
  await answer(page, "German e.V.");
  let sent = 0, arrive = () => {};
  const arrived = new Promise<void>((done) => { arrive = done; });
  await page.route("**/v1/orgs", async (route) => {
    if (!sent++) return route.abort();
    await arrived;
    await route.fulfill({ status: 201, headers: { "Access-Control-Allow-Origin": "*" }, json: { id: "lake-schools", ready_at: "07:00" } });
  });
  await answer(page, "1 week");
  await expect(page.getByRole("alert")).toHaveText(ngo.saveFailed);
  await expect(page).toHaveURL("/first-questions/5");
  await next(page).dblclick();
  arrive();
  await expect(page.locator("main p")).toHaveText(start.ready.help.replace("{{time}}", "07:00"));
  expect(sent).toBe(2);
});

plainTest("without the server the first questions say so, and one press brings them", async ({ page }) => {
  await page.route("**/v1/first-questions", (route) => route.abort());
  await page.goto("/first-questions");
  await expect(page.getByRole("status")).toContainText(WORDS.en.state.error);
  await page.unroute("**/v1/first-questions");
  await page.getByRole("button", { name: WORDS.en.state.tryAgain }).click();
  await expect(option(page, "Burundi")).toBeVisible();
});

/* The example API forgets a created NGO when it starts again. That must not lock the person out. */
plainTest("an NGO that is gone leaves the menu", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("canopy.createdOrgsStub", "gone"));
  await logIn(page);
  await page.locator(".ngb").click();
  await expect(page.locator(".menu .nm > b")).toHaveText([...NGOS.map((n) => n.org.name), top.addNgo]);
  await page.evaluate(() => { sessionStorage.setItem("canopy.sessionStub", "gone"); localStorage.setItem("canopy.org", "gone"); });
  await page.reload(); // a person who had no other NGO
  await page.getByRole("link", { name: login.button, exact: true }).click();
  await expect(page.getByRole("heading")).toHaveText(login.title);
  await page.getByRole("button", { name: login.button }).click();
  await expect(page.locator(".rail nav button").first()).toHaveText(menu.home);
});

for (const lang of LANGS) {
  test(`no text or button covers another one in the first questions: ${lang}`, async ({ page, ownApi: _ }) => {
    const w = WORDS[lang].start;
    await startAt(page, "/", lang, NGOS[0].org.id);
    await expect(page.locator(".ngb")).toBeVisible();
    await page.goto("/first-questions");
    await page.getByLabel(w.ngoName).fill("Hill Library");
    await page.getByRole("button", { name: w.country.more }).click();
    await page.getByLabel(w.country.find).fill("iran");
    await page.keyboard.press("Enter"); // the currency with the longest amounts
    await page.keyboard.type("a");
    const check = async (step: number | string) => {
      await page.evaluate(() => document.fonts.ready);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        expect(await collisions(page), `question ${step}, ${width} px`).toEqual([]);
      }
    };
    await check(1);
    for (const [step, chosen] of [[2, 0], [3, 2], [4, 4], ["3 again", 3], [5, 0]] as const) {
      await next(page).click();
      await expect(page.locator(".chip")).toHaveText(w.count.replace("{{step}}", String(step)[0]));
      await page.locator(".opts button").nth(chosen).click();
      await check(step);
    }
    await next(page).click();
    await expect(page.getByRole("heading")).toHaveText(w.ready.title);
    await check(6);
  });
}
