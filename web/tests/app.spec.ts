/* What the first step of the web app promises (docs/frontend.md, build order, step 1): the frame and the log in page have the markup
   of the finished pages, work in three languages, for every NGO of the example data and without a mouse, and the console stays clean. */
import { chooseNgo, expect, LANGS, logIn, MORNING, NGOS, plainTest, sameMarkup, test, WORDS } from "./canopy";

test("the log in page matches the finished page and shows the same village morning and evening", async ({ page }) => {
  for (const time of [MORNING, new Date("2027-01-11T20:10:00")]) {
    await page.clock.setFixedTime(time);
    await page.goto("/log-in");
    const scene = page.locator(".sp-r img");
    await expect(scene).toHaveAttribute("src", "/scenes/village-animals.webp");
    await scene.evaluate((img: HTMLImageElement) => img.decode());
    await sameMarkup(page, "log-in", [".app"]);
  }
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
    await expect(page.locator(".sp-r img")).toHaveAccessibleName(WORDS[lang].picture["village-animals"]);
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
  await page.goto("/log-in");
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
  await page.goto("/log-in");
  await page.getByLabel("Email").fill("jonas@example.org");
  await page.getByLabel("Password").fill("not-a-real-password");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ngb")).toBeVisible();
  await expect(page.locator(".ib > b")).toBeVisible();
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  expect(sent.some((r) => r.includes("/v1/org"))).toBe(true);
  for (const text of [kept, ...sent]) expect(text).not.toMatch(/jonas|not-a-real-password/);
});

plainTest("the page says when the server is away, and comes back with one press", async ({ page }) => {
  await page.route("**/v1/**", (route) => route.abort());
  await page.goto("/log-in");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("status")).toContainText("The light went out");
  await page.unroute("**/v1/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".ngb")).toContainText("Lake Schools");
  await expect(page.locator(".top .me")).toHaveAccessibleName("Clara");
  await expect(page.getByText("The light went out")).toHaveCount(0);
});
