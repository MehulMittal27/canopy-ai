/* What an NGO decides for itself, in five tabs. Every change is saved at once.
   The markup comes from docs/design/pages/our-ngo-look.html, our-ngo-sources.html and our-ngo-own-server.html. */
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { Canopy } from "./api";
import type { Label, Lang, Language } from "./language";
import { LanguageSwitch } from "./LanguageSwitch";
import { NgoCriteria } from "./NgoCriteria";
import { NgoTeam } from "./NgoTeam";
import { stay } from "./route";
import type { Org, Source } from "./types";
import { useAnswer, type Answer } from "./useAnswer";
import { useChoice } from "./useChoice";

const TABS = ["look", "criteria", "sources", "team", "server"] as const; // the first one stands behind /our-ngo
type Tab = (typeof TABS)[number];
const open = (tab: Tab) => stay("ngo", tab === TABS[0] ? undefined : tab);

export interface TabProps { api: Canopy; words: Language; org: Org; onChange: () => void }
interface Props extends Omit<TabProps, "org"> { tab?: string; org?: Org; onLang: (lang: Lang) => void; onArrange: () => void }

export function OurNgo({ tab: asked, api, words, org, onChange, onLang, onArrange }: Props) {
  const { t } = words, tab = TABS.find((name) => name === asked) ?? TABS[0];
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => { tabs.current?.children[TABS.indexOf(tab)].scrollIntoView({ block: "nearest", inline: "nearest" }); }, [tab, !org]); // on a phone the row of tabs is wider than the page
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.indexOf(tab), last = TABS.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open(TABS[to]);
    (e.currentTarget.children[to] as HTMLElement).focus();
  };
  if (!org) return <main className="card" aria-busy="true"><Waiting /></main>;
  const part = { api, words, org, onChange };
  return (
    <main className="card">
      <div className="hd"><div><h1>{org.name}</h1><p>{org.field}</p></div></div>
      <div ref={tabs} className="seg" role="tablist" aria-label={t("menu.ngo")} style={{ marginBottom: 16 }} onKeyDown={keys}>
        {TABS.map((name) => <button key={name} type="button" role="tab" aria-selected={name === tab} tabIndex={name === tab ? 0 : -1} onClick={() => open(name)}>{t(`ngo.${name}`)}</button>)}
      </div>
      {tab === "look" && <Look {...part} onLang={onLang} onArrange={onArrange} />}
      {tab === "criteria" && <NgoCriteria {...part} />}
      {tab === "sources" && <Sources {...part} />}
      {tab === "team" && <NgoTeam {...part} />}
      {tab === "server" && <Server {...part} />}
    </main>
  );
}

const Waiting = () => <div className="li" aria-hidden="true">{[1, 2, 3].map((i) => <div key={i} className="gh" style={{ height: 62 }} />)}</div>;

/** The part of a tab that asks the backend, while it loads and when it failed */
export function Asked<T>({ answer, words: { t }, children }: { answer: Answer<T>; words: Language; children: (data: T) => ReactNode }) {
  if (answer.error) return <div className="oops" role="alert"><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={answer.again}>{t("state.tryAgain")}</button></div>;
  return answer.data ? children(answer.data) : <Waiting />;
}

/* The name in the API, its label, the two halves of its small picture, and the class of that picture */
const PICTURES = [
  ["lake", "auto", ["lake-morning", "lake-evening"], "th half"],
  ...["lake-morning", "lake-evening"].map((name) => [name, name, [name, name], "th"] as const),
  ...["village", "savanna", "mountains"].map((name) => [name, name, [name, name], "th bl"] as const),
] as const;
const HOURS = ["06:00", "07:00", "08:00"];

function Look({ api, words, org, onChange, onLang, onArrange }: TabProps & Pick<Props, "onLang" | "onArrange">) {
  const { t } = words;
  const picture = useChoice(org.picture, (name) => api.changeOrg({ picture: name }).then(onChange));
  const hour = useChoice(org.ready_at, (time) => api.changeOrg({ ready_at: time }).then(onChange));
  const failed = <p role="alert" style={{ marginTop: 10 }}>{t("ngo.saveFailed")}</p>;
  return (
    <>
      <div className="sr">
        <div><h3>{t("ngo.picture")}</h3><p>{t("ngo.pictureHelp")}</p></div>
        <div>
          <div className="pics" role="group" aria-label={t("ngo.picture")}>
            {PICTURES.map(([name, label, halves, look]) => (
              <button key={name} type="button" aria-pressed={name === picture.now} onClick={() => picture.choose(name)}><span className={look}>{halves.map((scene, i) => <img key={i} src={`/scenes/${scene}.webp`} alt="" />)}</span>{t(`ngo.pictureNames.${label}` as Label)}</button>
            ))}
          </div>
          {picture.failed && failed}
        </div>
      </div>
      <div className="sr">
        <div><h3>{t("ngo.readyAt")}</h3><p>{t("ngo.readyAtHelp")}</p></div>
        <div>
          <div className="seg" role="group" aria-label={t("ngo.readyAt")}>
            {[...new Set([...HOURS, org.ready_at])].sort().map((time) => <button key={time} type="button" aria-pressed={time === hour.now} onClick={() => hour.choose(time)}>{time}</button>)}
          </div>
          {hour.failed && failed}
        </div>
      </div>
      <div className="sr"><div><h3>{t("top.language")}</h3><p>{t("ngo.languageHelp")}</p></div><div><LanguageSwitch words={words} onLang={onLang} /></div></div>
      <div className="sr"><div><h3>{t("home.arrangeLabel")}</h3><p>{t("ngo.cardsHelp")}</p></div><div><button type="button" className="btn" onClick={onArrange}><i className="i i-grid" aria-hidden="true" />{t("home.arrangeLabel")}</button></div></div>
    </>
  );
}

function Sources({ api, words, onChange }: TabProps) {
  const answer = useAnswer(() => api.sources(), [api]);
  return <Asked answer={answer} words={words}>{({ items }) => items.map((source) => <SourceRow key={source.id} source={source} words={words} onSwitch={(on) => api.switchSource(source.id, on).then(onChange)} />)}</Asked>;
}

function SourceRow({ source: { name, on, ok, read_at }, words: { t }, onSwitch }: { source: Source; words: Language; onSwitch: (on: boolean) => Promise<void> }) {
  const { now, choose, failed } = useChoice(on, onSwitch);
  return (
    <div className="sr s4">
      <button type="button" className="tog" role="switch" aria-checked={now} aria-label={name} onClick={() => choose(!now)}><i /></button>
      <div><h3>{name}</h3></div>
      {failed ? <span className="mut bad" role="alert">{t("ngo.saveFailed")}</span>
        : !now ? <span className="mut">{t("ngo.sourceOff")}</span>
        : ok && read_at ? <span className="mut">{t("ngo.sourceRead", { time: read_at.slice(11, 16) })}</span>
        : ok ? <span className="mut">{t("ngo.sourceNew")}</span>
        : <span className="mut bad">{t("ngo.sourceFailed")}</span>}
    </div>
  );
}

function Server({ api, words }: TabProps) {
  const { t } = words, answer = useAnswer(() => api.node(), [api]);
  return (
    <Asked answer={answer} words={words}>
      {({ connected, done_this_week: count }) => (
        <div className="sr nd1">
          <div>
            <span className={connected ? "on1" : "on1 off"}><i />{t(connected ? "server.connected" : "server.notConnected")}</span>
            <h3 style={{ fontSize: 26, margin: "12px 0 8px" }}>{t("server.title")}</h3>
            <p>{connected ? t("server.done", { count }) : t("server.notConnectedHelp")}</p>
            {connected && <p style={{ marginTop: 8 }}>{t("server.help")}</p>}
            <button type="button" className="btn" style={{ marginTop: 18 }} disabled>{t(connected ? "server.open" : "server.whatIsNeeded")}</button>
          </div>
          <img src="/scenes/own-server.webp" alt="" />
        </div>
      )}
    </Asked>
  );
}
