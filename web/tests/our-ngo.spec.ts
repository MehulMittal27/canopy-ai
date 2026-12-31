/* What the page "Our NGO" promises (docs/design/pages/our-ngo-look.html and the four after it): five tabs, and everything a person changes there
   is saved, for every NGO, in three languages, with and without a mouse. */
import type { Page } from "@playwright/test";
import { askApi, chooseNgo, collisions, expect, LANGS, logIn, NGOS, plainTest, sameMarkup, startAt, test, WIDTHS, WORDS } from "./canopy";

const TABS = ["look", "criteria", "sources", "team", "server"] as const;
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const row = (page: Page, title: string) => page.locator(".sr", { has: page.getByRole("heading", { name: title, exact: true }) });

test("the five tabs have the markup of the finished pages", async ({ page }) => {
  await logIn(page, "/our-ngo");
  await chooseNgo(page, "Savanna Vets");
  for (const [name, finished] of [["Look", "look"], ["Criteria", "criteria"], ["Sources", "sources"], ["Team", "team"], ["Own server", "own-server"]]) {
    await tab(page, name).click();
    await sameMarkup(page, `our-ngo-${finished}`, ["main"]);
  }
});

for (const [i, { org, sources, team, node }] of NGOS.entries()) {
  const lang = LANGS[i], words = WORDS[lang], w = words.ngo;
  test(`everything a person changes is still there after a reload, without a mouse: ${org.id}`, async ({ page, ownApi }) => {
    const ask = (path: string) => askApi(org.id, path, ownApi, lang);
    const focus = page.locator(":focus"), press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
    const named = (name: string) => page.locator("main").getByRole("button", { name, exact: true });
    await startAt(page, "/our-ngo", lang, org.id);
    await expect(page.locator("main h1")).toHaveText(org.name);

    // Look
    await named(w.pictureNames.village).focus();
    await press("Enter");
    await expect(named(w.pictureNames.village)).toHaveAttribute("aria-pressed", "true");
    await named("08:00").focus();
    await press("Space");
    await expect.poll(async () => { const now = await ask("/v1/org"); return [now.picture, now.ready_at]; }).toEqual(["village", "08:00"]);
    await page.reload();
    await expect(page.locator("main [aria-pressed=true]")).toHaveText([w.pictureNames.village, "08:00", lang.toUpperCase()]);
    await page.locator(".rail").getByRole("button", { name: words.menu.home, exact: true }).click();
    await expect(page.locator("#card-brief .pic img")).toHaveAttribute("src", "/scenes/village.webp");
    await page.goBack();

    // Criteria
    await tab(page, w.look).focus();
    await press("ArrowRight");
    await expect(focus).toHaveText(w.criteria);
    await expect(page).toHaveURL("/our-ngo/criteria");
    const change = async (criterion: string, ...typed: string[]) => {
      const name = words.criterion[criterion];
      await page.getByRole("button", { name: `${name}: ${words.funding.change}` }).focus();
      await press("Enter");
      for (const text of typed) { await press("ControlOrMeta+a"); await page.keyboard.type(text); await press("Tab"); }
      await press("Enter");
      await expect(focus).toHaveAccessibleName(`${name}: ${words.funding.change}`); // the keyboard goes on where it was
    };
    const before = await ask("/v1/numbers");
    await change("theme", "Libraries 2027");
    await change("amount", "5000", "9000");
    await change("time", "1");
    await expect.poll(async () => (await ask("/v1/org")).criteria).toEqual({ ...(await ask("/v1/org")).criteria, theme: "Libraries 2027", amount: { min: 5000, max: 9000, currency: "EUR" }, time: { min_days: 1 } });
    await page.reload();
    await expect(row(page, words.criterion.theme)).toContainText("Libraries 2027");
    await expect(row(page, words.criterion.amount)).toContainText({ en: "€5,000 to €9,000", de: "5.000 bis 9.000 €", fr: "5 000 à 9 000 €" }[lang]);
    await expect(row(page, words.criterion.time)).toContainText({ en: "At least 1 day to apply", de: "Mindestens 1 Tag für den Antrag", fr: "Au moins 1 jour pour postuler" }[lang]);
    expect((await ask("/v1/numbers")).calls.fit).toBeLessThan(before.calls.fit); // no example call gives so little
    await page.getByRole("button", { name: `${words.criterion.country}: ${words.funding.change}` }).click();
    await page.keyboard.type("nothing of this");
    await press("Escape");
    await expect(row(page, words.criterion.country)).toContainText(org.criteria.country[lang]);

    // Sources
    await tab(page, w.criteria).focus();
    await press("ArrowRight");
    const off = sources.items.find((s: { ok: boolean }) => s.ok), left = sources.items.filter((s: object) => s !== off), answered = left.filter((s: { ok: boolean }) => s.ok).length;
    await page.getByRole("switch", { name: off.name[lang] }).focus();
    await press("Space");
    await expect(row(page, off.name[lang])).toContainText(w.sourceOff);
    await expect(page.locator(".pill")).toHaveText(words.top.sources.replace("{{answered}}", answered).replace("{{total}}", left.length).replace("{{time}}", org.ready_at));
    await page.reload();
    await expect(page.getByRole("switch", { name: off.name[lang] })).not.toBeChecked();
    for (const { name, ok } of left) {
      await expect(page.getByRole("switch", { name: name[lang], exact: true })).toBeChecked();
      await expect(row(page, name[lang])).toContainText(ok ? w.sourceRead.replace("{{time}}", org.ready_at) : w.sourceFailed);
    }

    // Team
    await tab(page, w.sources).focus();
    await press("ArrowRight");
    await expect(named(w.invite)).toBeVisible();
    await press("Tab");
    await expect(focus).toHaveText(w.invite);
    await press("Enter");
    await page.keyboard.type("nora");
    await press("Enter");
    await expect(page.getByRole("alert")).toHaveText(w.emailWrong);
    await page.keyboard.type("@example.org");
    await press("Enter");
    await expect(focus).toHaveText(`Nnora@example.org${w.invited}`);
    await page.reload();
    await expect(page.locator(".sr h3")).toHaveText([...team.items.map((p: { name: string }) => p.name), "nora@example.org", w.invite]);
    expect((await ask("/v1/org/invitations")).items).toEqual([{ email: "nora@example.org", by: team.items[0].id, date: "2027-01-11" }]);

    // Own server, and round to the first tab again
    await tab(page, w.team).focus();
    await press("ArrowRight");
    await expect(page.locator(".on1")).toHaveText(node.connected ? words.server.connected : words.server.notConnected);
    await press("ArrowRight");
    await expect(focus).toHaveText(w.look);
    await expect(page).toHaveURL("/our-ngo");
  });
}

plainTest("a change that did not reach the server is not shown as saved", async ({ page }) => {
  const { ngo, criterion, funding } = WORDS.en;
  await logIn(page, "/our-ngo");
  const chosen = page.locator(".pics [aria-pressed=true]");
  await expect(chosen).toHaveText(ngo.pictureNames.auto);
  await page.route("**/v1/org{,/**}", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
  await page.getByRole("button", { name: ngo.pictureNames.savanna }).click();
  await expect(page.getByRole("alert")).toHaveText(ngo.saveFailed);
  await expect(chosen).toHaveText(ngo.pictureNames.auto);

  await tab(page, ngo.criteria).click();
  await page.getByRole("button", { name: `${criterion.amount}: ${funding.change}` }).click();
  await page.keyboard.type("900000");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText(ngo.amountOrder);
  await page.getByLabel(ngo.smallestAmount).fill("20000");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText(ngo.saveFailed);
  await expect(page.getByLabel(ngo.smallestAmount)).toHaveValue("20000"); // nothing has to be typed again

  await tab(page, ngo.sources).click();
  const radio = page.getByRole("switch").first();
  await radio.click();
  await expect(page.getByRole("alert")).toHaveText(ngo.saveFailed);
  await expect(radio).toBeChecked();
});

test("the last of several quick choices is the one that is saved", async ({ page, ownApi }) => {
  await logIn(page, "/our-ngo");
  let first = true;
  await page.route("**/v1/org", async (route) => {
    if (route.request().method() === "PATCH" && first) { first = false; await new Promise((later) => setTimeout(later, 300)); }
    await route.fallback();
  });
  const answered = (time: string) => page.waitForResponse((r) => r.request().method() === "PATCH" && r.request().postDataJSON().ready_at === time);
  const both = Promise.all([answered("07:00"), answered("08:00")]);
  await page.getByRole("button", { name: "07:00" }).click();
  await page.getByRole("button", { name: "08:00" }).click();
  await both;
  expect((await askApi("lake-schools", "/v1/org", ownApi)).ready_at).toBe("08:00");
  await expect(page.locator("main [aria-pressed=true]").nth(1)).toHaveText("08:00");
});

test("other pages lead to the tab they speak of, and another NGO opens on the same tab", async ({ page }) => {
  await logIn(page);
  await page.locator("#card-numbers .nb").last().click();
  await expect(page).toHaveURL("/our-ngo/sources");
  await page.goBack();
  await page.locator("#card-node .go").click();
  await expect(page.getByRole("tab", { selected: true })).toHaveText("Own server");
  await chooseNgo(page, "Mountain Water");
  await expect(page).toHaveURL("/our-ngo/server");
  await expect(page.locator(".on1")).toHaveText("Not connected yet");
  await page.locator(".pill").click();
  await expect(page).toHaveURL("/our-ngo/sources");
  await page.locator(".rail").getByRole("button", { name: "Funding" }).click();
  await page.locator("aside").getByRole("button", { name: "Change" }).click();
  await expect(page).toHaveURL("/our-ngo/criteria");
});

/* api/README.md, "A new NGO": it starts empty, and every page opens for it. Nobody has drawn a map of Peru. */
test("an NGO that was just created can open every page", async ({ page, ownApi }) => {
  const answers = { name: "River Gardens", person: "Ana", countries: [{ code: "PE", name: "Peru" }], theme: "Water, food", amount: { max: 50000, currency: "CHF" }, who: "Swiss association", time: { min_days: 28 } };
  const created = await (await fetch(`${ownApi}/v1/orgs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(answers) })).json();
  // The stub of the log in knows only the NGOs of the example, so the new one stands in the place of the first
  await page.route("**/v1/**", (route) => {
    const headers = route.request().headers();
    if (headers["x-org"] !== NGOS[0].org.id) return route.fallback();
    if (route.request().url().endsWith("/v1/org")) return route.fulfill({ json: { ...created, id: NGOS[0].org.id }, headers: { "Access-Control-Allow-Origin": "*" } });
    return route.fallback({ headers: { ...headers, "x-org": created.id } });
  });
  await logIn(page);
  await expect(page.locator(".ngb")).toContainText("River Gardens");
  await expect(page.locator("main .tile")).toHaveCount(6);
  await expect(page.locator(".t-places")).toContainText(WORDS.en.news.none);
  for (const [path, text] of [["/funding", WORDS.en.state.empty], ["/news", WORDS.en.news.none], ["/applications", WORDS.en.applications.empty], ["/our-ngo/criteria", "up to CHF"], ["/our-ngo/sources", WORDS.en.ngo.sourceNew], ["/our-ngo/team", "Ana"], ["/our-ngo/server", WORDS.en.server.notConnected]]) {
    await page.goto(path);
    await expect(page.locator("main")).toContainText(text);
    await expect(page.locator("main [aria-busy=true], main [role=alert], main .map")).toHaveCount(0);
  }
});

for (const width of [1440, 390]) {
  test(`"Arrange cards" opens the home page ready to arrange, and "Done" ends it: ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await logIn(page, "/our-ngo");
    await page.locator("main").getByRole("button", { name: "Arrange cards" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator(".ctl")).toHaveCount(9);
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.locator(".ctl")).toHaveCount(0);
  });
}

for (const lang of LANGS) {
  test(`no text or button covers another one in the five tabs: ${lang}`, async ({ page }) => {
    await startAt(page, "/our-ngo", lang, NGOS[0].org.id);
    for (const { org } of NGOS) {
      await chooseNgo(page, org.name);
      for (const name of TABS) {
        await tab(page, WORDS[lang].ngo[name]).click();
        await expect(page.locator(".sr").first()).toBeVisible();
        if (name === "criteria") for (const at of [4, 2, 0]) await page.locator(".sr .btn.w").nth(at).click(); // with the forms open
        if (name === "team") await page.locator(".sr .btn").click();
        await page.evaluate(() => document.fonts.ready);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          expect(await collisions(page), `${org.id} ${name} ${width} px`).toEqual([]);
        }
      }
    }
  });
}
