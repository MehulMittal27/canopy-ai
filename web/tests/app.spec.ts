/* What the first step of the web app promises (docs/frontend.md, build order, step 1): the frame and the log in page have the markup
   of the finished pages, work in three languages, for every NGO of the example data and without a mouse, and the console stays clean. */
import { expect, test as base, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const file = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const json = (path: string) => JSON.parse(readFileSync(file(path), "utf-8"));
const LANGS = ["en", "de", "fr"] as const;
const WORDS = Object.fromEntries(LANGS.map((lang) => [lang, json(`web/words/${lang}.json`)]));
const NGOS = ["lake-schools", "savanna-vets", "mountain-water"].map((id) => json(`api/data/${id}.json`));

const test = base.extend<{ cleanConsole: void }>({
  cleanConsole: [async ({ page }, use) => {
    const said: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) said.push(m.text()); });
    page.on("pageerror", (e) => said.push(String(e)));
    await use();
    expect(said).toEqual([]);
  }, { auto: true }],
});

async function logIn(page: Page, path = "/") {
  await page.goto(path);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator(".ngb")).toBeVisible();
}
const chooseNgo = async (page: Page, name: string) => {
  await page.locator(".ngb").click();
  await page.locator(".menu").getByRole("button", { name }).click();
  await expect(page.locator(".ngb")).toContainText(name);
};

/* The tags, classes, names and texts of a part of a page. Left out: what a person typed, and the folder of a picture. */
const markup = (page: Page, part: string) => page.locator(part).evaluate((top) => {
  type Tag = { tag: string; text: string; is: Record<string, string>; inside: Tag[] };
  const read = (el: Element): Tag => ({
    tag: el.tagName,
    text: [...el.childNodes].map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : "")).join(" ").replace(/\s+/g, " ").trim(),
    is: Object.fromEntries([...el.attributes].filter((a) => !["value", "style"].includes(a.name)).map((a) => [a.name, a.name === "src" ? a.value.replace(/^.*web\/public/, "") : a.value])),
    inside: [...el.children].map(read),
  });
  return read(top);
});

/* The app may say more than the finished page, such as a name for an icon, but never less and nothing else. */
async function sameMarkup(app: Page, finished: string, parts: string[]) {
  const page = await app.context().newPage();
  await page.goto(pathToFileURL(file(`docs/design/pages/${finished}.html`)).href);
  for (const part of parts) {
    const wanted = await markup(page, part);
    await expect.poll(() => markup(app, part), { message: `${part} of ${finished}.html` }).toMatchObject(wanted);
  }
}

test("the log in page has the markup of the finished page", async ({ page }) => {
  await page.goto("/log-in");
  await sameMarkup(page, "log-in", [".app"]);
});

test("the bars and their menus have the markup of the finished pages", async ({ page }) => {
  await logIn(page);
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "home", [".rail", ".top"]);
  await page.locator(".ngb").click();
  await sameMarkup(page, "home-ngo-menu", [".top"]);
  await page.getByRole("searchbox").fill("rabies");
  await sameMarkup(page, "home-search", [".top"]);
  await page.getByRole("button", { name: "Notifications" }).click();
  await sameMarkup(page, "home-notifications", [".drawer"]);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Funding" }).click();
  await sameMarkup(page, "funding", [".rail", ".top"]);
  await chooseNgo(page, "Lake Schools"); // one of its sources did not answer
  await sameMarkup(page, "one-call-not-clear", [".rail", ".top"]);
});

for (const lang of LANGS) {
  test(`every label is in the chosen language: ${lang}`, async ({ page }) => {
    const { menu, top, login } = WORDS[lang], field = NGOS[0].org.field[lang];
    await logIn(page, "/news");
    await page.locator(".top > .seg").getByRole("button", { name: { en: "English", de: "Deutsch", fr: "Français" }[lang] }).click();
    for (const when of ["after the click", "after a reload"]) {
      await expect(page.locator(".rail nav button"), when).toHaveText([menu.home, menu.funding, menu.news, menu.applications, menu.ngo]);
      await expect(page.locator(".ngb small"), when).toHaveText(field);
      await expect(page.getByRole("searchbox", { name: top.searchHelp }), when).toHaveAttribute("placeholder", top.search);
      await expect(page.locator(".pill"), when).toHaveText(top.sources.replace("{{answered}}", "7").replace("{{total}}", "8").replace("{{time}}", "06:00"));
      await expect(page.locator("html"), when).toHaveAttribute("lang", lang);
      await expect(page, when).toHaveTitle(`Canopy: ${menu.news}`);
      await page.reload();
    }
    await page.goto("/log-in");
    await expect(page.locator("h1, form button")).toHaveText([login.title, login.button, login.newHere, login.forgot]);
  });

  test(`the five entries of the menu fit on a phone: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await logIn(page);
    await page.locator(".ngb").click();
    await page.locator(".menu .seg button").nth(LANGS.indexOf(lang)).click();
    await expect(page.locator(".rail nav button").first()).toHaveText(WORDS[lang].menu.home);
    const edges = await page.locator(".rail nav button").evaluateAll((all) => all.map((b) => [b.getBoundingClientRect().left, b.getBoundingClientRect().right, b.scrollWidth - b.clientWidth]));
    expect(edges).toHaveLength(5);
    for (const [left, right, cut] of edges) expect(left >= 0 && right <= 390 && cut <= 0).toBe(true);
  });
}

for (const { org, home, notifications, sources } of NGOS) {
  test(`the top bar shows what the API says about ${org.id}`, async ({ page }) => {
    await logIn(page, "/funding/c1");
    await chooseNgo(page, org.name);
    await expect(page).toHaveURL("/funding"); // a call that was open belongs to the NGO before
    await expect(page.locator(".ngb")).toHaveText(`${org.short}${org.name}${org.field.en}`);
    await expect(page.locator(".top .me")).toHaveAccessibleName(home.person.name);
    await expect(page.locator(".ib > b")).toHaveText(String(notifications.items.length));
    const answered = sources.items.filter((s: { ok: boolean }) => s.ok).length;
    await expect(page.locator(".pill")).toHaveText(`${answered} of ${sources.items.length} sources read at ${org.ready_at}`);
    await expect(page.locator(".pill > i")).toHaveClass(answered < sources.items.length ? "i i-alert" : "i i-check");
    await page.reload();
    await expect(page.locator(".ngb")).toContainText(org.name);
  });
}

test("the log in, the bars and their menus work without a mouse", async ({ page }) => {
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
  const on = (name: string) => expect(page.locator(":focus")).toHaveAccessibleName(name);
  await page.goto("/");
  await press("Tab"); await on("Email");
  await press("Tab"); await on("Password");
  await press("Tab"); await on("Log in");
  await press("Enter");
  await expect(page.locator(".ngb")).toBeVisible();
  for (const name of ["Canopy", "Home", "Funding"]) { await press("Tab"); await on(name); }
  await press("Enter");
  await expect(page).toHaveURL("/funding");
  await expect(page.locator("[aria-current=page]")).toHaveText("Funding");

  // the menu of the NGOs: Escape leaves it, Enter chooses, and the focus is back on its button
  await page.locator(".ngb").focus();
  await press("Enter", "Tab"); await on("LS Lake Schools Schools and children");
  await press("Escape"); await on("Switch NGO: Lake Schools");
  await expect(page.locator(".menu")).toHaveCount(0);
  await press("Enter", "Tab", "Tab", "Tab"); await on("MW Mountain Water Safe water for mountain villages");
  await press("Enter"); await on("Switch NGO: Mountain Water");

  // the search: the arrows walk through what was found, Enter opens it
  await press("Tab"); await on("Search calls and news");
  await page.keyboard.type("springs");
  await expect(page.locator(".find .menu button")).toHaveCount(1);
  await press("ArrowDown", "Enter");
  await expect(page).toHaveURL(/\/funding\/c1$/);
  await expect(page.locator(".find .menu")).toHaveCount(0);

  // the menu closes when the focus moves on
  await page.locator(".ngb").focus();
  await press("Enter", "Shift+Tab");
  await expect(page.locator(".menu")).toHaveCount(0);

  await page.getByRole("button", { name: "Deutsch" }).focus();
  await press("Space"); await on("Deutsch");
  await expect(page.locator(".rail .n").first()).toHaveText("Übersicht");
  await page.getByRole("button", { name: "Mitteilungen" }).focus();
  await press("Enter"); await on("Schließen");
  await press("Escape"); await on("Mitteilungen");
  await expect(page.locator(".drawer")).toHaveCount(0);
});

test("the stub of the log in sends and keeps nothing a person types", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${JSON.stringify(r.headers())} ${r.postData()}`));
  await page.goto("/");
  await page.getByLabel("Email").fill("jonas@example.org");
  await page.getByLabel("Password").fill("not-a-real-password");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ngb")).toBeVisible();
  await expect(page.locator(".ib > b")).toBeVisible();
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  expect(sent.some((r) => r.includes("/v1/org"))).toBe(true);
  for (const text of [kept, ...sent]) expect(text).not.toMatch(/jonas|not-a-real-password/);
});

base("the page says when the server is away, and comes back with one press", async ({ page }) => {
  await page.route("**/v1/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("status")).toContainText("The light went out");
  await page.unroute("**/v1/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".ngb")).toContainText("Lake Schools");
  await expect(page.locator(".top .me")).toHaveAccessibleName("Clara");
  await expect(page.getByRole("status")).toHaveCount(0);
});
