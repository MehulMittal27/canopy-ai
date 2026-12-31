/* What the tests share: the log in, the labels, the example data, the finished pages and an example API of their own. */
import { expect, test as plainTest, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export { expect, plainTest };

const file = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const json = (path: string) => JSON.parse(readFileSync(file(path), "utf-8"));
export const LANGS = ["en", "de", "fr"] as const;
export const WORDS = Object.fromEntries(LANGS.map((lang) => [lang, json(`web/words/${lang}.json`)]));
export const NGOS = ["lake-schools", "savanna-vets", "mountain-water"].map((id) => json(`api/data/${id}.json`));
const SHARED_API = "http://localhost:8000";

/* cleanConsole is in every test. ownApi is for a test that changes something: the API that all tests share keeps every change in its memory. */
export const test = plainTest.extend<{ cleanConsole: void; ownApi: string }>({
  cleanConsole: [async ({ page }, use) => {
    const said: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) said.push(m.text()); });
    page.on("pageerror", (e) => said.push(String(e)));
    await use();
    expect(said).toEqual([]);
  }, { auto: true }],
  ownApi: async ({ page }, use) => {
    const server = spawn("uvicorn", ["api.main:app", "--port", "0"], { cwd: file("."), stdio: ["ignore", "ignore", "pipe"] });
    try {
      const host = await new Promise<string>((found, failed) => {
        let said = "";
        server.once("error", failed);
        server.once("exit", () => failed(new Error(said)));
        server.stderr.on("data", (text) => {
          const [, url] = /running on (http:\S+)/.exec((said += text)) ?? [];
          if (url) found(url);
        });
      });
      await page.route(`${SHARED_API}/**`, (route) => route.continue({ url: route.request().url().replace(SHARED_API, host) }));
      await use(host);
    } finally {
      server.kill();
    }
  },
});

export const MORNING = new Date("2027-01-11T08:10:00"); // the finished pages say "Good morning"

export async function logIn(page: Page, path = "/") {
  await page.goto(path);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator(".ngb")).toBeVisible();
}
export const chooseNgo = async (page: Page, name: string) => {
  await page.locator(".ngb").click();
  await page.locator(".menu").getByRole("button", { name }).click();
  await expect(page.locator(".ngb")).toContainText(name);
};

/** What the API that all tests share says about one NGO */
export const askApi = async (org: string, path: string, host = SHARED_API, lang = "en") => (await fetch(host + path, { headers: { "X-Org": org, "Accept-Language": lang } })).json();

/* The tags, classes, names and texts of a part of a page. Left out: what a person typed, and the folder of a picture. */
const markup = (page: Page, part: string) => page.locator(part).evaluate((top) => {
  type Tag = { tag: string; text: string; is: Record<string, string>; inside: Tag[] };
  const read = (el: Element): Tag => ({
    tag: el.tagName,
    text: [...el.childNodes].map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : " ")).join("").replace(/\s+/g, " ").trim(),
    is: Object.fromEntries([...el.attributes].filter((a) => !["value", "style"].includes(a.name)).map((a) => [a.name, a.name === "src" ? a.value.replace(/^.*web\/public/, "") : a.value])),
    inside: [...el.children].map(read),
  });
  return read(top);
});

/* The app may say more than the finished page, such as a name for an icon, but never less and nothing else. */
export async function sameMarkup(app: Page, finished: string, parts: string[]) {
  const page = await app.context().newPage();
  await page.goto(pathToFileURL(file(`docs/design/pages/${finished}.html`)).href);
  for (const part of parts) {
    const wanted = await markup(page, part);
    await expect.poll(() => markup(app, part), { message: `${part} of ${finished}.html` }).toMatchObject(wanted);
  }
}

/** Logs in with a language and an NGO that this person chose before */
export async function startAt(page: Page, path: string, lang: string, org: string) {
  await page.addInitScript(([chosen, ngo]) => { localStorage.setItem("canopy.language", chosen); localStorage.setItem("canopy.org", ngo); }, [lang, org]);
  await page.goto(path);
  await page.locator("form button[type=submit]").click();
}

/** Texts and buttons of the page that cover each other, that stand outside their card, or that make the page scroll sideways. Left out: the names on a map, they are pins, and the tabs of "Our NGO", a row that scrolls on a phone. */
export const collisions = (page: Page) => page.evaluate(() => {
  const words = document.createRange(), box = (el: Element) => {
    if (el.matches("button, .chip, .av")) return el.getBoundingClientRect();
    words.selectNodeContents(el);
    return words.getBoundingClientRect();
  };
  const parts = [...document.querySelectorAll("main :is(h1, h2, h3, p, small, .ti, button, .keys, .big, .kf span)")].filter((el) => !el.closest(".map"));
  const found = document.documentElement.scrollWidth > innerWidth ? ["the page scrolls sideways"] : [];
  for (const [i, a] of parts.entries()) {
    const A = box(a), card = a.closest("li, .kk, .kc, .card")?.getBoundingClientRect();
    if (card && !a.matches("[role=tab]") && (A.left < card.left || A.right > card.right)) found.push(`outside its card: ${a.textContent}`);
    for (const b of parts.slice(i + 1)) {
      const B = box(b);
      if (!a.contains(b) && !b.contains(a) && Math.min(A.right, B.right) > Math.max(A.left, B.left) && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 3) found.push(`${a.textContent} covers ${b.textContent}`);
    }
  }
  return found;
});
export const WIDTHS = [390, 761, 900, 1081, 1180, 1440]; // px: a phone, and both sides of the steps in canopy.css
