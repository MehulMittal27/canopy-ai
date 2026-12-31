/* The left bar and the top bar around every page. On a phone the left bar is at the bottom.
   The markup comes from docs/design/pages, the styles from canopy.css, the labels from words/. */
import { useRef, useState, type ReactNode } from "react";
import type { Canopy } from "./api";
import type { Lang, Language } from "./language";
import { LanguageSwitch } from "./LanguageSwitch";
import { NgoMenu } from "./NgoMenu";
import { Notifications } from "./Notifications";
import { go, PAGES, type Page } from "./route";
import { Search } from "./Search";
import type { Home, Org } from "./types";
import { useAnswer, useLast } from "./useAnswer";

const ICONS: Record<Page, string> = { home: "i-home", funding: "i-letter", news: "i-news", applications: "i-mark", ngo: "i-gear" };

interface Props {
  api: Canopy;
  words: Language;
  page: Page;
  orgs: Org[];
  org: string;
  home?: Home;
  /** One more after every saved change of the NGO */
  changes: number;
  arranging: boolean;
  onArrange: () => void;
  onOrg: (id: string) => void;
  onLang: (lang: Lang) => void;
  children: ReactNode;
}

export function Frame({ api, words, page, orgs, org, home, changes, arranging, onArrange, onOrg, onLang, children }: Props) {
  const { t, lang } = words;
  const notifications = useAnswer(() => api.notifications(), [api]);
  const [listOpen, setListOpen] = useState(false);
  const bell = useRef<HTMLButtonElement>(null);
  const name = home?.person.name, count = notifications.data?.items.length;
  return (
    <div className="c app" lang={lang}>
      <aside className="rail">
        <button type="button" className="logo" aria-label="Canopy" onClick={() => go("home")}><img src="/logo/canopy-tree-normal.svg" alt="" width="56" height="56" /></button>
        <nav aria-label={t("menu.label")}>
          {PAGES.map((p) => (
            <button key={p} type="button" className="n" aria-current={p === page ? "page" : undefined} onClick={() => go(p)}><i className={`i ${ICONS[p]}`} aria-hidden="true" />{t(`menu.${p}`)}</button>
          ))}
        </nav>
      </aside>
      <div className="body">
        <header className="top">
          <NgoMenu words={words} orgs={orgs} org={org} onOrg={onOrg} onLang={onLang} />
          <Search api={api} words={words} today={home?.date} />
          {page !== "home" && <SourcesRead key={org} api={api} words={words} changes={changes} />}
          <LanguageSwitch words={words} onLang={onLang} />
          {page === "home" && <button type="button" className="btn w ar" aria-pressed={arranging} aria-label={t(arranging ? "home.done" : "home.arrangeLabel")} disabled={!home} onClick={onArrange}><i className="i i-grid" aria-hidden="true" /><span className="px">{t(arranging ? "home.done" : "home.arrange")}</span></button>}
          <button ref={bell} type="button" className="ib" aria-label={t("top.notifications")} aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}><i className="i i-bell" aria-hidden="true" />{!!count && <b>{count}</b>}</button>
          <span className="av me" role="img" aria-label={name}>{name?.[0]}</span>
        </header>
        {children}
      </div>
      {listOpen && <Notifications api={api} words={words} answer={notifications} bell={bell} onClose={() => setListOpen(false)} />}
    </div>
  );
}

/** How many sources answered this morning, and when. Not there while no source was read. */
function SourcesRead({ api, words: { t }, changes }: { api: Canopy; words: Language; changes: number }) {
  const answer = useAnswer(() => api.sources(), [api, changes]), data = useLast(answer.data);
  const on = data?.items.filter((source) => source.on) ?? [];
  const time = on.map((source) => source.read_at ?? "").sort().at(-1)?.slice(11, 16);
  if (!time) return null;
  const answered = on.filter((source) => source.ok).length;
  const text = t("top.sources", { answered, total: on.length, time });
  return <button type="button" className="pill" aria-label={text} onClick={() => go("ngo", "sources")}><i className={`i ${answered < on.length ? "i-alert" : "i-check"}`} aria-hidden="true" /><span className="px">{text}</span></button>;
}
