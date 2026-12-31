/* docs/frontend.md, both journeys: a criterion points to its words, saving starts a decision,
   sharing reaches the chosen colleagues and a team note stays with its call. */
import type { CallDetail, Person } from "../types";
import { askApi, chooseNgo, expect, LANGS, logIn, NGOS, plainTest, sameMarkup, test, WORDS } from "./canopy";

test("the call, the save confirmation and the share dialog match the finished pages", async ({ page, ownApi }) => {
  await logIn(page, "/funding");
  await chooseNgo(page, "Savanna Vets");
  await page.goto("/funding/c1");
  // The example API has its own source text and starts without the design's sample note.
  await sameMarkup(page, "one-call", ["main > div > section:first-child .hd", ".letter + p", ".tl", ".addn", "aside.stack"]);
  await page.getByRole("button", { name: "Share" }).click();
  await page.getByRole("button", { name: "Amina" }).click();
  await sameMarkup(page, "one-call-share", [".veil"]);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.goto("/funding/c2");
  await page.getByRole("button", { name: "Save this call" }).click();
  await sameMarkup(page, "one-call-saved", [".toast", "aside.stack"]);
  expect((await askApi("savanna-vets", "/v1/calls/c2", ownApi)).owner).toBe("jonas");
});

test("missing facts stay gaps and a call without a deadline has only monthly reminders", async ({ page, ownApi }) => {
  await logIn(page, "/funding/c5");
  await sameMarkup(page, "one-call-not-clear", [".tl", "aside.stack"]);
  await expect(page.locator(".letter .gap")).toHaveText(["not stated", "not stated"]);
  await page.getByRole("button", { name: /Amount: not stated/ }).click();
  await expect(page.locator(".gap").last()).toHaveClass("gap on");
  await chooseNgo(page, "Savanna Vets");
  await page.goto("/funding/c5");
  await sameMarkup(page, "one-call-any-time", ["main > div > section:nth-child(2)", "aside.stack"]);
  await page.getByRole("button", { name: "Save this call" }).click();
  await expect(page.getByRole("status")).toContainText(WORDS.en.call.noDeadline);
  expect((await askApi("savanna-vets", "/v1/calls/c5", ownApi)).step).toBe("deciding");
});

/* The ask: a call that does not exist (404) says that it was not found, with stool.webp and a button to all calls. */
for (const [i, title] of ["This call was not found", "Diese Ausschreibung wurde nicht gefunden", "Cet appel est introuvable"].entries()) {
  plainTest(`a call that does not exist was not found, and one key leads to all calls: ${LANGS[i]}`, async ({ page }) => {
    const { state, call } = WORDS[LANGS[i]], said: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) said.push(m.text()); });
    await page.addInitScript(([lang, org]) => { localStorage.setItem("canopy.language", lang); localStorage.setItem("canopy.org", org); }, [LANGS[i], NGOS[i].org.id]);
    await page.goto("/funding/gone");
    await page.locator("form button[type=submit]").click();
    const main = page.getByRole("main");
    await expect(main.getByRole("heading")).toHaveText(title);
    await expect(main).toContainText(state.notFoundHelp);
    await expect(main.locator("img")).toHaveAttribute("src", "/scenes/stool.webp");
    await expect(main.getByRole("button")).toHaveText([call.back]);
    await main.getByRole("button").press("Enter");
    await expect(page).toHaveURL("/funding");
    await expect(page.locator(".fr")).toHaveCount(NGOS[i].calls.items.length);
    expect(said.filter((text) => !text.includes("404 (Not Found)"))).toEqual([]); // the browser itself writes this line about the answer
  });
}

plainTest("a call that does not come because the server is away can be asked for again", async ({ page }) => {
  await page.route("**/v1/calls/c1", (route) => route.abort());
  await logIn(page, "/funding/c1");
  await expect(page.getByRole("main").getByRole("heading")).toHaveText(WORDS.en.state.error);
  await page.unroute("**/v1/calls/c1");
  await page.getByRole("button", { name: WORDS.en.state.tryAgain }).click();
  await expect(page.locator(".h1c")).toHaveText(NGOS[0].calls.items.find((c: CallDetail) => c.id === "c1").title.en);
});

for (const { org, home, team, calls } of NGOS) {
  test(`each leaf marks its exact passage in all three languages for ${org.id}`, async ({ page }) => {
    await logIn(page);
    await chooseNgo(page, org.name);
    await page.getByRole("button", { name: WORDS.en.home.openBest }).press("Enter");
    const id = home.brief.find((line: { kind: string }) => line.kind === "call").ref.id;
    await expect(page).toHaveURL(`/funding/${id}`);
    for (const lang of LANGS) {
      await page.locator(".top > .seg").getByText(lang.toUpperCase(), { exact: true }).press("Space");
      const call: CallDetail = await askApi(org.id, `/v1/calls/${id}`, undefined, lang);
      await expect(page.locator(".h1c")).toHaveText(call.title);
      await expect(page.locator(".letter p").last()).toHaveText(call.text);
      for (const p of call.passages) {
        const criterion = page.locator(".crit button").filter({ has: page.locator("b", { hasText: WORDS[lang].criterion[p.criterion] }) });
        await criterion.press("Enter");
        await expect(criterion).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".letter .on")).toHaveText(call.text.slice(p.start, p.end));
        await expect(page.locator(".twigs .on")).toHaveClass(`lf-${p.rating} on`);
      }
    }
  });

  test(`the team can save, share and leave a note by keyboard for ${org.id}`, async ({ page, ownApi }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
    const call = calls.items.find((c: CallDetail) => !c.step && c.deadline);
    const path = `/v1/calls/${call.id}`;
    const others: Person[] = team.items.filter((p: Person) => p.id !== home.person.id);
    await logIn(page, "/funding");
    await chooseNgo(page, org.name);
    await page.locator(".fr button").filter({ hasText: call.title.en }).press("Enter");
    await page.getByRole("button", { name: WORDS.en.call.back }).focus();
    await press("Tab");
    await expect(page.getByRole("textbox")).toBeFocused();
    const note = "Let us decide on Friday.";
    await page.keyboard.type(note);
    await press("Enter");
    await expect(page.locator(".tn")).toHaveText(`${home.person.name[0]}${home.person.name}, today${note}`);
    await press("Tab", "Tab");
    await expect(page.locator(":focus")).toHaveAccessibleName(WORDS.en.call.save);
    await press("Space");
    await expect(page.getByRole("status")).toContainText(WORDS.en.call.savedHelp);
    expect((await askApi(org.id, path, ownApi)).step).toBe("deciding");
    await press("Enter", "Tab", "Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: others[0].name })).toBeFocused();
    await press("Shift+Tab");
    await expect(dialog.getByRole("button", { name: WORDS.en.share.cancel })).toBeFocused();
    await press("Escape");
    await expect(page.getByRole("button", { name: WORDS.en.call.share })).toBeFocused();
    await press("Enter", "Space", "Tab", "Tab", "Tab");
    await expect(dialog.getByRole("textbox")).toBeFocused();
    const message = "Can you check the budget?";
    await page.keyboard.type(message);
    const sent = page.waitForRequest((r) => r.url().endsWith(`${path}/share`) && r.method() === "POST");
    await press("Tab", "Enter");
    expect((await sent).postDataJSON()).toEqual({ to: [others[0].id], note: message });
    await expect(page.getByRole("status")).toContainText(`Sent to ${others[0].name}.`);
    await press("Enter", "Enter", "Tab", "Tab", "Space");
    const all = page.waitForRequest((r) => r.url().endsWith(`${path}/share`) && r.method() === "POST");
    await press("Tab", "Tab", "Enter");
    expect((await all).postDataJSON().to).toEqual(others.map((p) => p.id));
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".tn")).toContainText(note);
    await page.getByRole("button", { name: WORDS.en.call.saved }).press("Enter");
    await expect(page.getByRole("button", { name: WORDS.en.call.save })).toBeVisible();
    await page.getByRole("button", { name: WORDS.en.call.back }).press("Enter");
    await expect(page).toHaveURL("/funding");
    const writing = calls.items.find((c: CallDetail) => c.step === "writing");
    await page.locator(".fr button").filter({ hasText: writing.title.en }).press("Enter");
    await expect(page.getByRole("button", { name: WORDS.en.call.saved })).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator(".tn")).toHaveCount(0);
  });
}
