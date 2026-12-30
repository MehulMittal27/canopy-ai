/* Finds open calls and the news of this week. The markup comes from docs/design/pages/home-search.html. */
import { useRef, useState, type KeyboardEvent } from "react";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import { go } from "./route";
import { useAnswer } from "./useAnswer";
import { useDismiss } from "./useDismiss";

/* A person who does not see the right line types one more letter. */
const MOST = 6;

interface Props { api: Canopy; words: Language; today?: string }

export function Search({ api, words, today }: Props) {
  const { t } = words;
  const [text, setText] = useState(""), [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const wanted = text.trim().toLocaleLowerCase(words.lang);
  useDismiss(open, [box], () => setOpen(false));
  const leave = () => {
    setText("");
    setOpen(false);
  };
  const onArrow = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    const stops = [...box.current!.querySelectorAll<HTMLElement>("input, .menu button")];
    stops[stops.indexOf(document.activeElement as HTMLElement) + step]?.focus();
    e.preventDefault();
  };
  return (
    <div className="find" ref={box} onKeyDown={onArrow}>
      <i className="i i-search" aria-hidden="true" />
      <input type="search" placeholder={t("top.search")} aria-label={t("top.searchHelp")} value={text} onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }} />
      {open && wanted && <Found api={api} words={words} today={today} wanted={wanted} onChosen={leave} />}
    </div>
  );
}

function Found({ api, words, today, wanted, onChosen }: Props & { wanted: string; onChosen: () => void }) {
  const { t, lang } = words;
  const calls = useAnswer(() => api.calls(), [api]), news = useAnswer(() => api.news(), [api]);
  const has = (...texts: string[]) => texts.join(" ").toLocaleLowerCase(lang).includes(wanted);
  const left = (deadline: string | null) => (!deadline ? t("calls.anyTime") : today ? t("calls.inDays", { count: daysBetween(today, deadline) }) : "");
  const found = [
    ...(calls.data?.items ?? []).filter((c) => has(c.title, c.funder)).map((c) => ({ key: `call ${c.id}`, icon: "i-letter", title: c.title, small: [c.funder, left(c.deadline)], open: () => go("funding", c.id) })),
    ...(news.data?.items ?? []).filter((n) => has(n.title, n.source, n.place.name)).map((n) => ({ key: `news ${n.id}`, icon: "i-news", title: n.title, small: [n.source, n.place.name], open: () => go("news", n.id) })),
  ].slice(0, MOST);
  const loading = calls.loading || news.loading, failed = calls.error ?? news.error;
  if (!found.length && loading) return null;
  return (
    <div className="menu">
      {found.map((f) => (
        <button key={f.key} type="button" onClick={() => { f.open(); onChosen(); }}><span className="ico"><i className={`i ${f.icon}`} aria-hidden="true" /></span><span className="nm"><b>{f.title}</b><small>{f.small.filter(Boolean).join(", ")}</small></span></button>
      ))}
      {!found.length && <p className="nm" role="status" style={{ padding: 10 }}><b>{failed ? t("state.error") : t("state.empty")}</b></p>}
    </div>
  );
}
