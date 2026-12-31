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

export function go(page: Page, id?: string) {
  const path = id ? `${PATHS[page]}/${id}` : PATHS[page];
  if (path !== window.location.pathname) window.history.pushState(null, "", path);
  window.scrollTo(0, 0);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
