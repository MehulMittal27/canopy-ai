/* Example of one finished card: the table with the plan until the deadline.
   The class names are the ones in canopy.css, so it looks exactly like the design. */
import type { Canopy, Lang } from "./api";
import type { Call } from "./types";
import { useAnswer } from "./useAnswer";

const DAYS_SHOWN = 84;
const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;
const STEP_COLOUR = { decide: "k0", write: "k1", check: "k2" };

export interface Words {
  title: string; head: [string, string, string, string]; rating: Record<Call["rating"], string>; step: Record<NonNullable<Call["step"]>, string>;
  any: string; save: string; days: (n: number) => string; leaves: (n: number) => string; amount: (a: Call["amount"]) => string; error: string; again: string;
}

const daysUntil = (today: string, day: string) => Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
const percent = (days: number) => Math.max(0, Math.min(100, (days / DAYS_SHOWN) * 100));

/* Five leaves on one branch, in the order of the criteria. Each leaf is its own picture with the same frame, so they are simply stacked. */
function Leaves({ call, label }: { call: Call; label: string }) {
  return (
    <span className="twigs sm" role="img" aria-label={label}>
      <img src="/leaves/twig-s.webp" alt="" />
      {CRITERIA.map((k, i) => <img key={k} src={`/leaves/leaf-${i}-${call.criteria[k]}-s.webp`} alt="" />)}
    </span>
  );
}

function Plan({ call, today, words, lang }: { call: Call; today: string; words: Words; lang: Lang }) {
  if (!call.deadline) return <div className="pl0t"><i className="pb ay" style={{ left: 0, width: "34%" }} /><span className="fl0" style={{ left: "30%" }}><b>{words.any}</b></span></div>;
  const left = daysUntil(today, call.deadline), end = percent(left), inside = left > 52;
  let from = 0;
  const bars = call.plan.length
    ? call.plan.map((p, i) => { const a = from, b = percent(daysUntil(today, p.until)); from = b; return <i key={p.key} className={`pb ${STEP_COLOUR[p.key]}${i === call.plan.length - 1 ? " r0" : ""}`} style={{ left: `${a}%`, width: `${b - a}%` }} />; })
    : [<i key="all" className={`pb r0 ${call.rating === "nofit" ? "nf" : "un"}`} style={{ left: 0, width: `${end}%` }} />];
  const flag = inside && call.plan.length > 1 ? percent(daysUntil(today, call.plan[call.plan.length - 2].until)) : end;
  return (
    <div className="pl0t">
      {bars}
      <span className={inside ? "fl0 in" : "fl0"} style={{ left: `${flag}%` }}><b>{words.days(left)}</b><small>{new Date(call.deadline).toLocaleDateString(lang, { day: "numeric", month: "short", timeZone: "UTC" })}</small></span>
    </div>
  );
}

export function CallsCard({ api, today, words, lang, onOpen }: { api: Canopy; today: string; words: Words; lang: Lang; onOpen: (id: string) => void }) {
  const { data, error, loading, again } = useAnswer(() => api.calls(), [api]);
  const save = (id: string) => api.setStep(id, "deciding").then(again);
  return (
    <section className="card tile t-calls w12 h9" aria-label={words.title} aria-busy={loading}>
      <div className="hd"><div><h2>{words.title}</h2></div></div>
      {error && <div className="oops"><p>{words.error}</p><button type="button" className="btn w" onClick={again}>{words.again}</button></div>}
      {loading && <div className="gh" style={{ flex: 1 }} />}
      {data && (
        <div className="ctw">
          <table className="ct">
            <thead><tr>{words.head.map((h, i) => <th key={h} scope="col" style={{ width: ["31%", "18.5%", "37.5%", "13%"][i] }}>{h}</th>)}</tr></thead>
            <tbody>
              {data.items.filter((c) => c.rating !== "nofit").map((c) => (
                <tr key={c.id}>
                  <td className="c0"><button type="button" className="cn" onClick={() => onOpen(c.id)}><b>{c.title}</b><small>{c.funder}, {words.amount(c.amount)}</small></button></td>
                  <td className="c1"><div className="fc"><Leaves call={c} label={words.leaves(CRITERIA.filter((k) => c.criteria[k] === "fit").length)} /><span className={`chip r-${c.rating}`}>{words.rating[c.rating]}</span></div></td>
                  <td className="c2"><Plan call={c} today={today} words={words} lang={lang} /></td>
                  <td className="c3">{c.step ? <span className="ns">{words.step[c.step]}</span> : <button type="button" className="sv1" onClick={() => save(c.id)}><i className="i i-mark" aria-hidden="true" />{words.save}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
