/* Example of one finished card: the funding calls and the days until each deadline.
   The class names are the ones in canopy.css, so it looks exactly like the design. */
import type { CSSProperties } from "react";
import type { Canopy, Lang } from "./api";
import type { Call } from "./types";
import { useAnswer } from "./useAnswer";

const DAY = 864e5;
const LOCALE: Record<Lang, string> = { en: "en-GB", de: "de-DE", fr: "fr-FR" };
const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;

export interface Words {
  title: string; all: string; head: [call: string, fit: string, days: string, next: string]; rating: Record<Call["rating"], string>; step: Record<NonNullable<Call["step"]>, string>;
  any: string; save: (title: string) => string; amount: (a: Call["amount"]) => string; error: string; again: string;
}

const daysUntil = (today: string, day: string) => Math.round((Date.parse(day) - Date.parse(today)) / DAY);

/* Where a day sits in the chart. The last 92 px stay free for the number and the date of the longest trail. */
const place = (days: number, longest: number) => `calc((100% - 92px) * ${Math.min(1, days / longest).toFixed(4)})`;

/* The first day of every month between today and the longest deadline */
function monthStarts(today: string, longest: number, lang: Lang) {
  const starts: { name: string; at: string }[] = [];
  for (let i = 11; i <= longest; i++) {
    const day = new Date(Date.parse(today) + i * DAY);
    if (day.getUTCDate() === 1) starts.push({ name: day.toLocaleDateString(LOCALE[lang], { month: "long", timeZone: "UTC" }), at: place(i, longest) });
  }
  return starts;
}

/* Five leaves on one branch, in the order of the criteria. Each leaf is its own picture with the same frame, so they are simply stacked. */
function Leaves({ call }: { call: Call }) {
  return (
    <span className="twigs sm" aria-hidden="true">
      <img src="/leaves/twig-s.webp" alt="" />
      {CRITERIA.map((k, i) => <img key={k} src={`/leaves/leaf-${i}-${call.criteria[k]}-s.webp`} alt="" />)}
    </span>
  );
}

/* A trail that gets darker until the deadline, with the days left at its end.
   A call that is not clear gets a dashed line. A call without a deadline gets a short trail that fades out. */
function Trail({ call, today, longest, any, lang }: { call: Call; today: string; longest: number; any: string; lang: Lang }) {
  if (!call.deadline) return <div className="way"><i className="trl ay" /><b className="dot ay">{any}</b></div>;
  const days = daysUntil(today, call.deadline), at = place(days, longest), kind = call.plan.length ? "" : " un";
  return (
    <div className="way">
      <i className={`trl${kind}`} style={{ width: at }} />
      <b className={`dot${kind}`} style={{ left: at }}>{days}</b>
      <small style={{ left: at }}>{new Date(call.deadline).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", timeZone: "UTC" })}</small>
    </div>
  );
}

export function CallsCard({ api, today, words, lang, onOpen, onAll }: { api: Canopy; today: string; words: Words; lang: Lang; onOpen: (id: string) => void; onAll: () => void }) {
  const { data, error, loading, again } = useAnswer(() => api.calls(), [api]);
  const save = (id: string) => api.setStep(id, "deciding").then(again);
  const calls = data ? data.items.filter((c) => c.rating !== "nofit") : [];
  const longest = Math.max(42, ...calls.map((c) => (c.deadline ? daysUntil(today, c.deadline) : 0)));
  const months = monthStarts(today, longest, lang);
  const lines = { "--m1": months[0]?.at ?? "-9px", "--m2": months[1]?.at ?? "-9px", "--m3": months[2]?.at ?? "-9px" } as CSSProperties;
  return (
    <section className="card tile t-calls w12 h9" aria-label={words.title} aria-busy={loading}>
      <div className="hd"><div><h2>{words.title}</h2></div><button type="button" className="btn w" onClick={onAll}>{words.all}</button></div>
      {error && <div className="oops"><p>{words.error}</p><button type="button" className="btn w" onClick={again}>{words.again}</button></div>}
      {loading && <div className="gh" style={{ flex: 1 }} />}
      {data && (
        <div className="ctw">
          <table className="ct" style={lines}>
            <thead>
              <tr>
                <th scope="col" style={{ width: "33%" }}>{words.head[0]}</th>
                <th scope="col" style={{ width: "19%" }}>{words.head[1]}</th>
                <th scope="col" style={{ width: "36%" }}><span className="mo"><span style={{ left: 0 }}>{words.head[2]}</span>{months.map((m) => <span key={m.at} style={{ left: m.at }}>{m.name}</span>)}</span></th>
                <th scope="col" style={{ width: "12%" }}>{words.head[3]}</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((c) => (
                <tr key={c.id}>
                  <td className="c0"><button type="button" className="cn" onClick={() => onOpen(c.id)}><b>{c.title}</b><small>{c.funder}, {words.amount(c.amount)}</small></button></td>
                  <td className="c1"><div className="fc"><Leaves call={c} /><span>{words.rating[c.rating]}</span></div></td>
                  <td className="c2"><Trail call={c} today={today} longest={longest} any={words.any} lang={lang} /></td>
                  <td className="c3">{c.step ? <span className="ns">{words.step[c.step]}</span> : <button type="button" className="sv0" onClick={() => save(c.id)} aria-label={words.save(c.title)}><i className="i i-mark" aria-hidden="true" /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
