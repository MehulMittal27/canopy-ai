/* web/README.md, On Vercel: check the deployed services without writing to the shared examples. */
import type { CallDetail } from "../types";
import { expect, logIn, NGOS, plainTest } from "../tests/canopy";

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
