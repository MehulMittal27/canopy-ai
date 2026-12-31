/* Public demo: each browser keeps its own visitor id, also for writes and after a reload. */
import type { Page } from "@playwright/test";
import { expect, logIn, plainTest, WORDS } from "./canopy";

function requests(page: Page) {
  const ids = new Set<string>();
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/v1/")) ids.add(request.headers()["x-visitor-id"]);
  });
  return ids;
}

plainTest("two browsers do not share invitations", async ({ page, browser, baseURL }) => {
  const other = await browser.newPage({ baseURL, locale: "en" });
  const firstIds = requests(page), otherIds = requests(other);
  const email = "ana@example.org", { login, ngo } = WORDS.en;
  try {
    await logIn(page, "/our-ngo/team");
    const [visitor] = firstIds;
    expect(visitor).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    await page.getByRole("button", { name: ngo.invite }).click();
    await page.getByLabel(login.email).fill(email);
    await page.getByRole("button", { name: ngo.save, exact: true }).click();
    await expect(page.getByText(email)).toBeVisible();
    await page.reload();
    await expect(page.getByText(email)).toBeVisible();
    expect([...firstIds]).toEqual([visitor]);

    await logIn(other, "/our-ngo/team");
    await expect(other.getByRole("button", { name: ngo.invite })).toBeVisible();
    await expect(other.getByText(email)).toHaveCount(0);
    expect([...otherIds]).toEqual([expect.any(String)]);
    expect(otherIds.has(visitor)).toBe(false);
  } finally {
    await other.close();
  }
});
