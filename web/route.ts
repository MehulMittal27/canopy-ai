/* Which page an address shows. The first part of the address names the page: /funding/c1 belongs to Funding. */
import { useSyncExternalStore } from "react";

const PATHS = { home: "/", funding: "/funding", news: "/news", applications: "/applications", ngo: "/our-ngo" } as const;
export type Page = keyof typeof PATHS;
export const PAGES = Object.keys(PATHS) as Page[];
export const LOG_IN = "/log-in";
export const FIRST_QUESTIONS = "/first-questions";

export const pageOf = (path: string): Page => PAGES.find((page) => PATHS[page] === `/${path.split("/")[1]}`) ?? "home";

/** What is open on a page: "c1" in /funding/c1 */
export const idOf = (path: string) => path.split("/")[2] || undefined;

/** Which of the first questions is open: 2 in /first-questions/2, and 6 for the page after the last one */
export const stepOf = (path: string) => (path === FIRST_QUESTIONS ? 1 : path.startsWith(`${FIRST_QUESTIONS}/`) ? Math.min(Math.max(Math.trunc(Number(idOf(path))) || 1, 1), 6) : undefined);

const listen = (tell: () => void) => {
  window.addEventListener("popstate", tell);
  return () => window.removeEventListener("popstate", tell);
};
export const usePath = () => useSyncExternalStore(listen, () => window.location.pathname);

const pathOf = (page: Page, id?: string) => (id ? `${PATHS[page]}/${id}` : PATHS[page]);

function open(path: string, instead = false) {
  if (path !== window.location.pathname || window.location.hash) window.history[instead ? "replaceState" : "pushState"](null, "", path);
  window.scrollTo(0, 0);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** `instead`: the address that is open now does not stay on the way back */
export const go = (page: Page, id?: string, instead?: boolean) => open(pathOf(page, id), instead);
/** Every question has its own address, so the way back of the browser leads to the question before */
export const goToStep = (step: number, instead?: boolean) => open(step === 1 ? FIRST_QUESTIONS : `${FIRST_QUESTIONS}/${step}`, instead);

/** Another part of the same page is open now. The address says so for a reload and for the way back, but the page stays where it is. */
export function stay(page: Page, id?: string) {
  window.history.replaceState(null, "", pathOf(page, id));
  window.dispatchEvent(new PopStateEvent("popstate"));
}
