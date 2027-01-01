/* What the home page promises (docs/frontend.md, build order, step 2): nine cards that every person moves, resizes and removes,
   saved for the next visit, for every NGO, in three languages, with and without a mouse. */
import type { Page } from "@playwright/test";
import { askApi, chooseNgo, cutOrCovered, expect, LANGS, logIn, MORNING, NGOS, plainTest, sameMarkup, startAt, test, VISITOR, WORDS } from "./canopy";

const FIRST = ["brief", "tasks", "numbers", "calls", "places", "rate", "node", "money", "letter"]; // docs/frontend.md, the layout
const order = (page: Page) => page.locator(".grid > .tile").evaluateAll((all) => all.map((card) => card.id.replace("card-", "")));
const saved = async (host: string, org = "lake-schools"): Promise<{ card: string; w: number; h: number }[]> => (await askApi(org, "/v1/me/home", host)).layout;
const arrange = (page: Page) => page.getByRole("button", { name: "Arrange cards" }).click();

test("the home page has the markup of the finished pages", async ({ page }) => {
  await page.clock.setFixedTime(MORNING);
  await logIn(page);
  await sameMarkup(page, "home-lake", ["main"]);
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "home", ["main"]);
  await arrange(page);
  await sameMarkup(page, "home-move-the-cards", [".rail", ".top", ".tray", "main"]);
});

plainTest("one card that did not load has the markup of the finished page, and one press brings it back", async ({ page }) => {
  await page.clock.setFixedTime(MORNING);
  await page.route("**/v1/rates", (route) => route.abort());
  await logIn(page);
  await chooseNgo(page, "Savanna Vets");
  await sameMarkup(page, "home-one-card-failed", ["main"]);
  await page.unroute("**/v1/rates");
  await page.getByRole("button", { name: "Try again" }).click();
  await sameMarkup(page, "home", ["main"]);
});

for (const { org, home, tasks, news, rate, letter, node } of NGOS) {
  test(`every card shows what the API says about ${org.id}`, async ({ page }) => {
    const calls = (await askApi(org.id, "/v1/calls?sort=deadline")).items.filter((c: { rating: string }) => c.rating !== "nofit");
    await logIn(page);
    await chooseNgo(page, org.name);
    const texts = (all: { [key: string]: { en: string } }[], key: string) => all.map((one) => one[key].en);
    await expect(page.locator("#card-brief h1")).toContainText(`${home.person.name}.`);
    expect(await order(page)).toEqual(FIRST);
    await expect(page.locator("#card-tasks .tt b")).toHaveText(texts(tasks.items, "text"));
    await expect(page.locator("#card-calls .cn b")).toHaveText(calls.map((c: { title: string }) => c.title));
    await expect(page.locator("#card-places .nl b:first-child")).toHaveText(texts(news.items.slice(0, 3), "title")); // the rest is on the page "News"
    await expect(page.locator("#card-rate")).toContainText(`${rate.quote} for 1 ${rate.base}`);
    await page.locator("#card-rate input").fill("1000");
    await expect(page.locator("#card-rate .cv > span")).toHaveText(`= ${(1000 * rate.value).toLocaleString("en")} ${rate.quote}`);
    await expect(page.locator("#card-node .on1")).toHaveText(node.connected ? "Connected" : "Not connected yet");
    await expect(page.locator("#card-node .go")).toHaveAccessibleName("Your own server"); // the page it leads to
    await expect(page.locator("#card-letter .sheet li")).toHaveText(letter.points.map((p: { en: string }) => p.en));
  });
}

/* The texts are typed from the picture docs/design/home-other-ngo.webp. Only the percentage is newer: 100,000 granted of 183,000 asked for, and 25,000 of that still waits. */
test("the cards speak German, with German numbers, dates and amounts", async ({ page }) => {
  await page.clock.setFixedTime(MORNING);
  await logIn(page);
  await chooseNgo(page, "Mountain Water");
  await page.getByRole("button", { name: "Deutsch" }).click();
  const lines = async (part: string) => (await page.locator(part).allInnerTexts()).map((text) => text.replace(/\s+/g, " "));
  await expect.poll(() => lines("#card-brief h1")).toEqual(["Guten Morgen, Mira."]);
  await expect.poll(() => lines("#card-tasks .tt small")).toEqual(["heute", "bis 13. Jan.", "bis 18. Jan."]);
  await expect.poll(() => lines("#card-numbers .nb")).toEqual(["3 Ausschreibungen passen", "9 Tage bis zur nächsten Frist", "100.000 € in 12 Monaten bewilligt", "6 von 7 Quellen haben geantwortet"]);
  await expect.poll(() => lines("#card-calls .cn small")).toEqual([
    "Fonds Handwerk und Hygiene, 10.000 bis 30.000 €", "Stiftung Quellgrund, 25.000 bis 90.000 €", "Nordlicht Hilfsfonds, 10.000 bis 25.000 €",
    "Stiftung Gemeinsinn Süd, bis 50.000 €", "Stiftung Vierfeld, Betrag nicht angegeben", "Stiftung Kieselweg, 10.000 bis 15.000 €"]);
  await expect.poll(() => lines("#card-calls .way small")).toEqual(["20. Jan.", "1. Feb.", "12. Feb.", "5. März", "12. März"]);
  await expect.poll(() => lines("#card-rate .cv")).toEqual(["€ = 82.150 NPR"]);
  await expect.poll(() => lines("#card-money .big")).toEqual(["63 %"]);
  await expect.poll(() => lines("#card-letter .hd p")).toEqual(["Entwurf für Freitag, 15. Januar"]);
});

test("a person moves, resizes, removes and adds cards without a mouse, and finds them again", async ({ page, ownApi }) => {
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
  const on = (name: string) => expect(page.locator(":focus")).toHaveAccessibleName(name);
  const size = (card: string) => expect(page.locator(`#card-${card}`));
  await logIn(page);
  await page.getByRole("button", { name: "Arrange cards" }).focus();
  await press("Enter"); await on("Done");

  await page.getByRole("button", { name: "Move earlier: Needs you today" }).focus();
  await press("Enter"); await on("Move earlier: Needs you today"); // the first card now, and still under the finger
  expect((await order(page)).slice(0, 2)).toEqual(["tasks", "brief"]);
  await press("Enter"); // nothing is before the first card
  await press("Tab"); await on("Move later: Needs you today");
  await press("Enter", "Enter");
  expect((await order(page)).slice(0, 3)).toEqual(["brief", "numbers", "tasks"]);
  await press("Tab"); await on("Change size: Needs you today");
  await press("Enter"); await size("tasks").toHaveClass(/ w5 h7( |$)/);
  await press("Tab"); await on("Remove: Needs you today");
  await press("Enter"); await on("Remove: Funding calls and their deadlines"); // the card that took its place
  await expect(page.locator("#card-tasks")).toHaveCount(0);
  await page.getByRole("button", { name: "Add: Needs you today" }).focus();
  await press("Enter"); await on("Move earlier: Needs you today");
  const now = ["brief", ...FIRST.slice(2), "tasks"];
  expect(await order(page)).toEqual(now);
  await size("tasks").toHaveClass(/ w4 h8( |$)/);
  await expect.poll(async () => (await saved(ownApi)).map((c) => c.card)).toEqual(now);

  await page.getByRole("button", { name: "Done", exact: true }).focus();
  await press("Enter"); await on("Arrange cards");
  await expect(page.locator(".ctl")).toHaveCount(0);
  await page.reload();
  await expect.poll(() => order(page)).toEqual(now); // the empty cards of the first moment stand in the first order

  await chooseNgo(page, "Savanna Vets"); // every NGO keeps its own cards
  await expect(page.locator("#card-brief h1")).toContainText("Jonas");
  expect(await order(page)).toEqual(FIRST);
  await chooseNgo(page, "Lake Schools");
  await expect(page.locator("#card-brief h1")).toContainText("Clara");
  expect(await order(page)).toEqual(now);
  await arrange(page);
  await page.getByRole("button", { name: "Reset" }).focus();
  await press("Enter");
  await expect.poll(() => order(page)).toEqual(FIRST);
  await on("Reset");
});

test("a person drags a card to another place and pulls its corner to another size", async ({ page, ownApi }) => {
  await logIn(page);
  await arrange(page);
  await page.setViewportSize({ width: 1440, height: 2100 }); // all cards at once: a page that scrolls while the mouse holds a card moves another card under it
  await page.locator("#card-node").dragTo(page.locator("#card-brief"), { targetPosition: { x: 40, y: 300 } });
  await expect.poll(() => order(page)).toEqual(["node", ...FIRST.filter((card) => card !== "node")]);
  await expect(page.locator(".over")).toHaveCount(0);

  const card = page.locator("#card-money"), grip = card.locator(".grip");
  const pull = async (columns: number, rows: number) => {
    await grip.scrollIntoViewIfNeeded();
    const at = (await grip.boundingBox())!, grid = (await page.locator(".grid").boundingBox())!;
    const x = at.x + at.width / 2, y = at.y + at.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + columns * ((grid.width + 14) / 12), y + rows * (44 + 14), { steps: 6 }); // the grid of canopy.css: 12 columns, rows of 44 px, gaps of 14 px
  };
  await pull(2, 1);
  await expect(card).toHaveClass(/ w9 h7( |$)/); // while the corner is still held
  expect((await saved(ownApi)).find((c) => c.card === "money")).toEqual({ card: "money", w: 7, h: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await saved(ownApi)).find((c) => c.card === "money")).toEqual({ card: "money", w: 9, h: 7 });
  await pull(-9, -9); // never smaller than its content needs, see web/cards.ts
  await page.mouse.up();
  await expect(card).toHaveClass(/ w6 h5( |$)/);
  expect((await order(page))[0]).toBe("node"); // pulling a corner drags no card

  await page.setViewportSize({ width: 900, height: 2600 }); // a card has the whole width here, and its height still follows the corner
  await pull(0, 1);
  await page.mouse.up();
  await expect(card).toHaveClass(/ w6 h6( |$)/);
});

test("one card always stays on the page", async ({ page, ownApi }) => {
  await logIn(page);
  await arrange(page);
  for (let left = FIRST.length; left > 1; left--) {
    await page.getByRole("button", { name: /^Remove:/ }).first().click();
    await expect(page.locator(".grid > .tile")).toHaveCount(left - 1);
  }
  const last = page.getByRole("button", { name: "Remove: Friday letter" });
  await expect(last).toHaveAttribute("aria-disabled", "true");
  await last.dispatchEvent("click");
  await expect(page.locator(".grid > .tile")).toHaveCount(1);
  await expect.poll(() => saved(ownApi)).toEqual([{ card: "letter", w: 5, h: 6 }]);
});

plainTest("a change that was not saved says so, and one press saves it", async ({ page }) => {
  let away = true;
  const sent: string[][] = [];
  await page.route("**/v1/me/layout", (route) => {
    sent.push(route.request().postDataJSON().map((c: { card: string }) => c.card));
    return away ? route.abort() : route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, json: route.request().postDataJSON() });
  });
  await logIn(page);
  await arrange(page);
  await page.getByRole("button", { name: "Move later: Home" }).click();
  const now = ["tasks", "brief", ...FIRST.slice(2)];
  await expect(page.locator(".tray")).toContainText(WORDS.en.state.errorHelp);
  expect(await order(page)).toEqual(now); // the page keeps what the person did
  away = false;
  await page.locator(".tray").getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".tray")).toHaveText(new RegExp(`^${WORDS.en.home.arrangeHelp}`));
  expect(sent).toEqual([now, now]);
});

test("a task, a call and the letter keep what a person did with them", async ({ page, ownApi }) => {
  await logIn(page);
  await expect(page.locator("#card-tasks .hd p")).toHaveText("0 of 4 done");
  await page.locator("#card-tasks .tb").first().press("Enter");
  await expect(page.locator("#card-tasks .hd p")).toHaveText("1 of 4 done");
  const row = page.locator("#card-calls tbody tr", { has: page.locator(".sv0") }).first(), title = await row.locator(".cn b").innerText();
  await row.locator(".sv0").press("Enter");
  await expect(page.locator(":focus")).toContainText(title); // its button made room for the next step
  await page.getByRole("button", { name: "Send now" }).press("Enter");
  await expect(page.getByRole("button", { name: "Send now" })).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#card-tasks .tb").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#card-calls tbody tr", { hasText: title }).locator(".ns")).toContainText("Deciding");
  await expect(page.locator("#card-letter .hd p")).toHaveText(/^The letter is on its way to: /);
  expect((await askApi("lake-schools", "/v1/letters/next", ownApi)).state).toBe("sent");
});

for (const lang of LANGS) {
  test(`the cards and the funding list fit on a phone: ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((chosen) => localStorage.setItem("canopy.language", chosen), lang);
    await page.goto("/log-in");
    await page.locator("form button[type=submit]").click();
    for (const { org, home } of NGOS) {
      await chooseNgo(page, org.name);
      for (const [entry, there] of [["home", "#card-letter .sheet li"], ["funding", ".fr"]]) {
        await page.locator(".rail").getByRole("button", { name: WORDS[lang].menu[entry], exact: true }).click();
        await expect(page.locator(there).first()).toBeVisible();
        if (entry === "home") await expect(page.locator("#card-brief h1")).toContainText(home.person.name);
        const wide = await page.evaluate(() => [...document.querySelectorAll("body, main > *, main h1, main h2, main b, main button")].filter((el) => el.getBoundingClientRect().right > innerWidth + 1 && !el.closest(".seg, .gauge, .map")).map((el) => el.outerHTML.slice(0, 80)));
        expect(wide, `${org.id} ${entry}`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      }
    }
  });
}

/* The ask: from 761 to 1440 px every name, funder, amount and next step on the calls card can be read in full, in any language.
   The card grows for this: no row covers another and nothing scrolls inside it.
   896 and 897 px are the two sides of the step in canopy.css from two lines for each call to a table.
   From 1081 px on every card has at least the rows of the layout, and on a wide screen exactly these. */
for (const lang of LANGS) {
  test(`the calls card cuts nothing off from a tablet to a wide screen: ${lang}`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem("canopy.language", chosen), lang);
    await page.goto("/log-in");
    await page.locator("form button[type=submit]").click();
    for (const { org, calls, home } of NGOS) {
      await chooseNgo(page, org.name);
      const shown = calls.items.filter((c: { rating: string }) => c.rating !== "nofit").map((c: { title: Record<string, string> }) => c.title[lang]);
      await expect(page.locator("#card-calls .cn b")).toHaveText(shown);
      await page.evaluate(() => document.fonts.ready);
      for (const width of [761, 896, 897, 900, 1080, 1081, 1180, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const seen = await page.locator("#card-calls").evaluate((card) => {
          const box = card.querySelector(".ctw")!, table = box.getBoundingClientRect(), words = document.createRange();
          const cut = [...card.querySelectorAll(".cn b, .cn small, .ns, .way small")].filter((el) => {
            words.selectNodeContents(el);
            const text = words.getBoundingClientRect(), cell = el.closest("td")!.getBoundingClientRect();
            return text.right > cell.right || text.right > table.right || text.bottom > cell.bottom || text.bottom > table.bottom;
          }).map((el) => el.textContent);
          const rows = [...card.querySelectorAll("tbody tr")].map((row) => row.getBoundingClientRect());
          const covered = rows.filter((row, i) => i > 0 && row.top < rows[i - 1].bottom - 0.5).length;
          return { cut, covered, scrolls: [box.scrollWidth > box.clientWidth, box.scrollHeight > box.clientHeight] };
        });
        expect(seen, `${org.id} ${width} px`).toEqual({ cut: [], covered: 0, scrolls: [false, false] });
        const seenHeights = await heights(page), wanted = rowsOf(home.layout);
        if (width > 1080) expect(seenHeights.filter(([, height], i) => height < wanted[i][1]), `${org.id} ${width} px`).toEqual([]);
        if (width === 1440) expect(seenHeights, org.id).toEqual(wanted);
      }
    }
  });
}

/* Every card but the calls: its height on the page, and the height of its rows in the layout. A row has 44 px, a gap 14 px (canopy.css). */
type Height = [card: string, px: number];
const heights = (page: Page) => page.locator(".tile:not(#card-calls)").evaluateAll((all) => all.map((card): Height => [card.id.replace("card-", ""), (card as HTMLElement).offsetHeight]));
const rowsOf = (layout: { card: string; h: number }[]) => layout.filter((c) => c.card !== "calls").map((c): Height => [c.card, c.h * 44 + (c.h - 1) * 14]);

/* The ask: from 761 to 1200 px nothing on Home and in the top bar is cut or covered, for every NGO and in every language. A card may grow taller for it.
   The widths are common tablets and laptops, and the two sides of the steps in canopy.css. On News the top bar also has the line about the sources. */
const TABLETS = [761, 820, 899, 900, 940, 941, 1024, 1080, 1081, 1130, 1180, 1181, 1200, 1340, 1341];
for (const lang of LANGS) {
  test(`nothing on the home page and in the top bar is cut or covered from a tablet to a laptop: ${lang}`, async ({ page }) => {
    await startAt(page, "/", lang, NGOS[0].org.id);
    for (const { org, home } of NGOS) {
      await chooseNgo(page, org.name);
      for (const [entry, parts, there] of [["news", ".top", ".nws .pin"], ["home", ".top, main", "#card-letter .sheet li"]]) {
        await page.locator(".rail").getByRole("button", { name: WORDS[lang].menu[entry], exact: true }).click();
        await expect(page.locator(there).first()).toBeVisible();
        if (entry === "news") await expect(page.locator(".pill")).toBeVisible();
        else for (const { card } of home.layout) await expect(page.locator(`#card-${card}`)).toHaveAttribute("aria-busy", "false");
        await page.evaluate(() => document.fonts.ready);
        for (const width of TABLETS) {
          await page.setViewportSize({ width, height: 900 });
          expect(await cutOrCovered(page, parts), `${org.id} ${entry} ${width} px`).toEqual([]);
        }
      }
    }
  });
}

/* The same ask, on the map: places close together keep a number each to see and to press, also when another story is open. */
for (const { org } of NGOS) {
  test(`no pin on the home page covers another one, whichever story is open: ${org.id}`, async ({ page }) => {
    await startAt(page, "/", "en", org.id);
    const pins = page.locator("#card-places .pin");
    await expect(pins).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [761, 1180]) {
      await page.setViewportSize({ width, height: 900 });
      for (const at of [1, 2, 0]) {
        await pins.nth(at).click();
        await expect(pins.nth(at)).toHaveAttribute("aria-pressed", "true");
        expect(await cutOrCovered(page, "main"), `${width} px, story ${at + 1}`).toEqual([]);
      }
    }
  });
}

/* A card that grew with its text can still be made larger at its corner. */
test("the corner of a card that grew still changes its rows", async ({ page, ownApi }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await startAt(page, "/", "de", "mountain-water");
  const places = page.locator("#card-places"), rows = async () => (await askApi("mountain-water", "/v1/me/home", ownApi)).layout.find((c: { card: string }) => c.card === "places").h;
  await expect(places.locator(".pin").first()).toBeVisible();
  expect(await places.evaluate((card) => (card as HTMLElement).offsetHeight)).toBeGreaterThan(7 * 44 + 6 * 14);
  await page.locator(".top .ar").click();
  const corner = places.locator(".grip");
  await corner.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await corner.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2, y + height / 2 + 2 * 58, { steps: 4 });
  await page.mouse.up();
  await expect.poll(rows).toBe(9);
});

test("a card beside the calls card keeps its size when the calls grow", async ({ page, ownApi }) => {
  const layout = [{ card: "calls", w: 8, h: 7 }, { card: "tasks", w: 4, h: 8 }, { card: "rate", w: 4, h: 4 }, { card: "node", w: 4, h: 3 }];
  await fetch(`${ownApi}/v1/me/layout`, { method: "PUT", headers: { ...VISITOR, "X-Org": "lake-schools", "Content-Type": "application/json" }, body: JSON.stringify(layout) });
  await page.setViewportSize({ width: 1280, height: 900 });
  await logIn(page);
  await expect(page.locator("#card-calls .cn").first()).toBeVisible();
  expect(await page.locator("#card-calls").evaluate((card) => (card as HTMLElement).offsetHeight)).toBeGreaterThan(7 * 44 + 6 * 14);
  expect(await heights(page)).toEqual(rowsOf(layout));
});

test("where every call fits on one line, the calls card stands as on the finished page", async ({ page }) => {
  const boxes = (from: Page) => from.locator("#card-calls").evaluate(async (card) => {
    await document.fonts.ready;
    const { x, y } = card.getBoundingClientRect();
    return [card, ...card.querySelectorAll("h2, th, tr, .btn, .cn b, .cn small, .twigs, .dot, .way small, .ns, .sv0")].map((el) => {
      const box = el.getBoundingClientRect();
      return [el.textContent!.replace(/\s+/g, ""), Math.round(box.x - x), Math.round(box.y - y), Math.round(box.width), Math.round(box.height)];
    });
  });
  await logIn(page);
  await chooseNgo(page, "Savanna Vets");
  await expect(page.locator("#card-calls .cn")).toHaveCount(5);
  const finished = await page.context().newPage();
  await finished.goto(new URL("../../docs/design/pages/home.html", import.meta.url).href);
  const wanted = await boxes(finished);
  expect(wanted[0][4]).toBe(9 * 44 + 8 * 14); // not taller than its nine rows
  expect(await boxes(page)).toEqual(wanted);
});
