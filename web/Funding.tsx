/* All open calls, sorted by deadline, with the choice of one rating. The markup comes from docs/design/pages/funding.html,
   funding-loading.html, funding-empty.html and funding-error.html. */
import { useRef, useState } from "react";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import { CRITERIA, Leaves } from "./Leaves";
import { go } from "./route";
import type { Call, Org } from "./types";
import { useAnswer } from "./useAnswer";

type Rating = Call["rating"];
const RATINGS: { rating: Rating; colour: string }[] = [{ rating: "fit", colour: "#3d8420" }, { rating: "check", colour: "#e3d06f" }, { rating: "unknown", colour: "#c9cfc4" }, { rating: "nofit", colour: "#e6ebe1" }];

interface Props { api: Canopy; words: Language; today?: string; org?: Org }

export function Funding({ api, words, today, org }: Props) {
  const { t } = words;
  const answer = useAnswer(() => api.calls(), [api]);
  const [only, setOnly] = useState<Rating>();
  const choice = useRef<HTMLDivElement>(null);
  const showAll = () => {
    if (!only) return answer.again();
    setOnly(undefined);
    choice.current?.querySelector("button")?.focus(); // the button that was pressed is gone in a moment
  };
  const calls = today ? answer.data?.items : undefined;
  const count = (rating: Rating) => calls?.filter((c) => c.rating === rating).length;
  const shown = calls?.filter((c) => !only || c.rating === only) ?? [];
  const choices = [{ rating: undefined, name: t("news.all"), count: calls?.length }, ...RATINGS.map(({ rating }) => ({ rating, name: t(`rating.${rating}`), count: count(rating) }))];
  return (
    <main className="pg2">
      <div className="stack">
        <section className="card" aria-busy={!calls && !answer.error}>
          <div className="hd"><div><h1>{t("menu.funding")}</h1><p>{t("funding.help")}</p></div></div>
          <div className="seg" ref={choice} role="group" aria-label={t("menu.funding")} style={{ marginBottom: 14 }}>
            {choices.map((c) => <button key={c.name} type="button" aria-pressed={c.rating === only} onClick={() => setOnly(c.rating)}>{c.name}<small>{c.count}</small></button>)}
          </div>
          {answer.error ? <State picture="lantern" title={t("state.error")} help={t("state.errorHelp")} button={t("state.tryAgain")} onPress={answer.again} />
            : !calls || !today ? <Loading api={api} words={words} />
            : shown.length ? <ul className="li">{shown.map((c) => <Row key={c.id} call={c} today={today} words={words} onSave={(step) => answer.change(api.setStep(c.id, step))} />)}</ul>
            : <State picture="stool" title={t("state.empty")} help={t("state.emptyHelp", { time: org?.ready_at ?? "" })} button={t("state.showAll")} onPress={showAll} />}
        </section>
      </div>
      <aside className="stack">
        {!!calls?.length && <OpenCalls counts={RATINGS.map(({ rating }) => count(rating) ?? 0)} words={words} />}
        {org && <LookFor org={org} words={words} />}
      </aside>
    </main>
  );
}

function Row({ call, today, words: { t, amount }, onSave }: { call: Call; today: string; words: Language; onSave: (step: Call["step"]) => void }) {
  const { id, title, short, funder, deadline, rating, step } = call;
  const started = !!step && step !== "deciding"; // letting go would lose who writes and how far it is
  return (
    <li className="fr">
      <button type="button" onClick={() => go("funding", id)}>
        <Leaves call={call} />
        <span><b>{title}</b><span className="mut">{funder}, {amount(call.amount)}</span></span>
        <span className="d">{deadline ? daysBetween(today, deadline) : "∞"}<small>{t(deadline ? "calls.daysLeft" : "calls.anyTimeLong")}</small></span>
        <span><span className={`chip r-${rating}`}>{t(`rating.${rating}`)}</span></span>
      </button>
      <button type="button" className="ib sv" aria-pressed={!!step} aria-disabled={started} aria-label={`${t(step ? "call.saved" : "call.save")}: ${short}`} onClick={() => !started && onSave(step ? null : "deciding")}><i className="i i-mark" aria-hidden="true" /></button>
    </li>
  );
}

interface StateProps { picture: string; title: string; help: string; button: string; onPress: () => void }

const State = ({ picture, title, help, button, onPress }: StateProps) => (
  <section className="st" role="status"><div><img src={`/scenes/${picture}.webp`} alt="" /></div><div><h2>{title}</h2><p>{help}</p><button type="button" className="btn" onClick={onPress}>{button}</button></div></section>
);

function Loading({ api, words: { t } }: { api: Canopy; words: Language }) {
  const { data } = useAnswer(() => api.sources(), [api]);
  return (
    <>
      <section className="st" role="status"><div className="fl"><img src="/scenes/dove-1.webp" alt="" /></div><div><h2>{t("state.loading")}</h2>{data && <p>{t("state.loadingHelp", { count: data.items.filter((s) => s.on).length })}</p>}</div></section>
      <div className="li" aria-hidden="true">{[1, 2, 3].map((i) => <div key={i} className="gh" style={{ height: 92 }} />)}</div>
    </>
  );
}

const BARS = 26, EDGE = 86; // the bars stand on an arc from -86 to 86 degrees

/** How many of the open calls fit, as an arc. Every rating has as many bars as its share. */
function OpenCalls({ counts, words: { t } }: { counts: number[]; words: Language }) {
  const all = counts.reduce((sum, n) => sum + n, 0);
  const ends = counts.map((_, i) => Math.round((counts.slice(0, i + 1).reduce((sum, n) => sum + n, 0) / all) * BARS));
  const bars = Array.from({ length: BARS }, (_, i) => ({ turn: -EDGE + (i * 2 * EDGE) / (BARS - 1), colour: RATINGS[ends.findIndex((end) => i < end)].colour }));
  const line = t("funding.fitYou", { count: all });
  return (
    <section className="card">
      <h2>{t("funding.open")}</h2>
      <svg className="gauge" viewBox="-120 -112 240 128" role="img" aria-label={`${counts[0]} ${line}`}>
        {bars.map(({ turn, colour }) => <rect key={turn} x="-3.700" y="-104" width="7.400" height="30" rx="3" fill={colour} transform={`rotate(${turn})`} />)}
        <text x="0" y="-18" textAnchor="middle" fontSize="46" fontWeight="400" fill="#1a2019">{counts[0]}</text>
        <text x="0" y="4" textAnchor="middle" fontSize="13" fontWeight="600" fill="#5f675c">{line}</text>
      </svg>
      <div className="leg">{RATINGS.map(({ rating, colour }) => <span key={rating}><i style={{ background: colour }} />{t(`rating.${rating}`)}</span>)}</div>
    </section>
  );
}

/** The five criteria of the NGO */
function LookFor({ org: { criteria }, words: { t, amount } }: { org: Org; words: Language }) {
  const answers = { ...criteria, amount: amount(criteria.amount), time: t("ngo.minDays", { count: criteria.time.min_days }) };
  return (
    <section className="card">
      <div className="hd" style={{ marginBottom: 6 }}><div><h2>{t("funding.lookFor")}</h2></div><button type="button" className="btn w" onClick={() => go("ngo")}>{t("funding.change")}</button></div>
      <ul className="lk1">{CRITERIA.map((k) => <li key={k}><small>{t(`criterion.${k}`)}</small>{answers[k]}</li>)}</ul>
    </section>
  );
}
