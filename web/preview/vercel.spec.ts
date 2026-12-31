/* web/README.md, On Vercel: check the deployed services without saving changes on the preview. */
import type { CallDetail } from "../types";
import { expect, LANGS, logIn, NGOS, plainTest, WORDS } from "../tests/canopy";

const baseURL = process.env.CANOPY_PREVIEW;
if (!baseURL) throw new Error("Set CANOPY_PREVIEW to the preview address.");
plainTest.use({ baseURL, locale: "en" });

plainTest("a direct link loads the call from the same address, also after a reload", async ({ page }) => {
  const title = NGOS[0].calls.items.find((call: CallDetail) => call.id === "c1").title.en;
  const answers: string[] = [];
  page.on("response", (response) => { if (response.ok()) answers.push(response.url()); });

  await logIn(page, "/funding/c1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  expect(answers).toContain(new URL("/v1/calls/c1", baseURL).href);
  await page.locator(".ngb").click();
  await expect(page.locator(".ngo [aria-pressed] .nm b")).toHaveText(NGOS.map(({ org }) => org.name));

  await page.reload();
  await expect(page).toHaveURL("/funding/c1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});

plainTest("unknown API paths get a JSON error, not the site", async ({ request }) => {
  for (const path of ["/v1", "/v1/", "/v1/missing"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(response.headers()["content-type"], path).toContain("application/json");
  }
});

/* The public warning belongs on both the bare pages and the signed-in pages, in the chosen language. */
for (const lang of LANGS) {
  plainTest(`the Vercel demo warns against real data: ${lang}`, async ({ page }) => {
    await page.addInitScript((code) => localStorage.setItem("canopy.language", code), lang);
    const notice = page.getByRole("contentinfo");
    await page.goto("/log-in");
    await expect(notice).toHaveText(WORDS[lang].demo);
    await page.goto("/first-questions");
    await expect(notice).toHaveText(WORDS[lang].demo);
    await page.goto("/");
    await page.getByRole("button", { name: WORDS[lang].login.button, exact: true }).click();
    await expect(page.locator(".ngb")).toBeVisible();
    await expect(notice).toHaveText(WORDS[lang].demo);
  });
}

/* Public demo: even a session with only a created NGO must recover when the API loses its copy. */
plainTest("a forgotten NGO gives way to the examples without an error page", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("canopy.createdOrgsStub", "river-gardens");
    localStorage.setItem("canopy.org", "river-gardens");
    sessionStorage.setItem("canopy.sessionStub", "river-gardens");
  });
  await page.reload();
  await expect(page.locator(".ngb")).toContainText(NGOS[0].org.name);
  await page.locator(".ngb").click();
  await expect(page.locator(".ngo [aria-pressed] .nm b")).toHaveText(NGOS.map(({ org }) => org.name));
  await expect(page.getByText(WORDS.en.state.error)).toHaveCount(0);
});
