/* Which page an address shows. The first part of the address names the page: /funding/c1 belongs to Funding. */
import { useSyncExternalStore } from "react";

const PATHS = { home: "/", funding: "/funding", news: "/news", applications: "/applications", ngo: "/our-ngo" } as const;
export type Page = keyof typeof PATHS;
export const PAGES = Object.keys(PATHS) as Page[];
export const LOG_IN = "/log-in";

export const pageOf = (path: string): Page => PAGES.find((page) => PATHS[page] === `/${path.split("/")[1]}`) ?? "home";

/** What is open on a page: "c1" in /funding/c1 */
export const idOf = (path: string) => path.split("/")[2] || undefined;

const listen = (tell: () => void) => {
  window.addEventListener("popstate", tell);
  return () => window.removeEventListener("popstate", tell);
};
export const usePath = () => useSyncExternalStore(listen, () => window.location.pathname);

const pathOf = (page: Page, id?: string) => (id ? `${PATHS[page]}/${id}` : PATHS[page]);

export function go(page: Page, id?: string) {
  const path = pathOf(page, id);
  if (path !== window.location.pathname) window.history.pushState(null, "", path);
  window.scrollTo(0, 0);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Another part of the same page is open now. The address says so for a reload and for the way back, but the page stays where it is. */
export function stay(page: Page, id?: string) {
  window.history.replaceState(null, "", pathOf(page, id));
  window.dispatchEvent(new PopStateEvent("popstate"));
}
