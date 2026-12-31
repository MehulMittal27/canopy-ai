/* What the funding list promises (docs/frontend.md, build order, step 2): all open calls sorted by deadline, one choice of a rating,
   a mark to save a call, and a clear page while it loads, when nothing matches and when the server is away. */
import type { Page } from "@playwright/test";
import { askApi, chooseNgo, expect, logIn, MORNING, NGOS, plainTest, sameMarkup, test, WORDS } from "./canopy";

type Call = { id: string; title: string; rating: string; deadline: string | null; step: string | null };
const titles = (page: Page) => page.locator(".fr b");

test("the funding list has the markup of the finished pages", async ({ page }) => {
  await page.clock.setFixedTime(MORNING);
  await logIn(page, "/funding");
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "funding", ["main"]);
  await page.getByRole("button", { name: /^Not clear/ }).click();
  await sameMarkup(page, "funding-empty", [".st", "aside.stack"]);
});

test("while the calls load, the list has the markup of the finished page", async ({ page }) => {
  await page.route("**/v1/calls?*", () => {}); // the answer never comes
  await logIn(page, "/funding");
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "funding-loading", ["main"]);
});

plainTest("when the calls do not come, the list has the markup of the finished page, and one press brings them", async ({ page }) => {
  await page.route("**/v1/calls?*", (route) => route.abort());
  await logIn(page, "/funding");
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "funding-error", ["main"]);
  await page.unroute("**/v1/calls?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await sameMarkup(page, "funding", ["main"]);
});

for (const { org } of NGOS) {
  test(`the list shows every open call of ${org.id} and keeps to the chosen rating`, async ({ page }) => {
    const calls: Call[] = (await askApi(org.id, "/v1/calls?sort=deadline")).items;
    const days = calls.map((c) => c.deadline ?? "9999"); // a call without a deadline stands last
    expect(days).toEqual(days.toSorted());
    await logIn(page, "/funding");
    await chooseNgo(page, org.name);
    await expect(titles(page)).toHaveText(calls.map((c) => c.title));
    for (const rating of ["fit", "check", "unknown", "nofit"]) {
      const some = calls.filter((c) => c.rating === rating);
      const choice = page.locator(".seg button", { hasText: WORDS.en.rating[rating] }).and(page.locator("main button"));
      await expect(choice).toHaveText(`${WORDS.en.rating[rating]}${some.length}`);
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
      await expect(titles(page)).toHaveText(some.map((c) => c.title));
      await expect(page.locator(".st")).toHaveCount(some.length ? 0 : 1);
    }
  });
}

test("a person chooses, saves and opens a call without a mouse", async ({ page, ownApi }) => {
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
  const on = (name: string | RegExp) => expect(page.locator(":focus")).toHaveAccessibleName(name);
  const step = async (id: string) => (await askApi("savanna-vets", "/v1/calls?sort=deadline", ownApi)).items.find((c: Call) => c.id === id).step;
  await logIn(page, "/funding");
  await chooseNgo(page, "Savanna Vets");
  await page.getByRole("button", { name: /^Check first/ }).focus();
  await press("Tab"); await on(/^Not clear/);
  await press("Enter");
  await page.getByRole("button", { name: "Show all calls" }).focus();
  await press("Enter"); await on(/^All/); // the pressed button is gone, the choice it changed is not
  await expect(titles(page)).toHaveCount(6);

  // saving goes back and forth while nobody works on the call
  await page.getByRole("button", { name: "Save this call: Rabies vaccines" }).focus();
  await press("Enter"); await on("We are on it: Rabies vaccines");
  await expect.poll(() => step("c2")).toBe("deciding");
  await press("Space"); await on("Save this call: Rabies vaccines");
  await expect.poll(() => step("c2")).toBeNull();

  // Amina already writes this one: one press must not lose that
  await page.getByRole("button", { name: "We are on it: Training" }).focus();
  await press("Enter");
  await expect(page.locator(":focus")).toHaveAttribute("aria-disabled", "true");
  expect(await step("c3")).toBe("writing");

  await page.locator(".fr > button:first-child").first().focus();
  await press("Enter");
  await expect(page).toHaveURL(/\/funding\/c1$/);
});
