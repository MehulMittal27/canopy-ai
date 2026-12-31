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
    const overTheMenu = async () => expect(await card.evaluate((el) => el.getBoundingClientRect().bottom - document.querySelector(".rail")!.getBoundingClientRect().top)).toBeLessThanOrEqual(0);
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
    await expect(focus).toContainText(call.title);
    await overTheMenu();
    await columns([], titles(writing), [call.title, ...at("sent")], at("granted"));
    await expect(card).toContainText(words.applications.noAmount); // a call names a range, not what the NGO asks for
    await expect(card.getByRole("img")).toHaveAccessibleName(team.items.find((p: { id: string }) => p.id === call.owner).name);
    await expect(card.getByRole("button")).toHaveCount(0);

    await column(page, "writing").getByRole("button", { name: words.applications.open }).first().press("Enter");
    await expect(page).toHaveURL(`/funding/${writing[0].id}`);
  });
}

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
  test(`no text or button covers another one on the applications page: ${lang}`, async ({ page }) => {
    await startAt(page, "/applications", lang, NGOS[0].org.id);
    for (const { org, money } of NGOS) {
      await chooseNgo(page, org.name);
      await expect(page.locator(".kk")).toHaveCount(4);
      await expect(page.locator(".mb .q")).toHaveCount(money.quarters.length);
      await page.evaluate(() => document.fonts.ready);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        expect(await collisions(page), `${org.id} ${width} px`).toEqual([]);
      }
    }
  });
}
