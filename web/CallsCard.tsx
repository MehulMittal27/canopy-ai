/* Example of one finished card: the funding calls and the days until each deadline.
   The markup comes from docs/design/pages/home.html, the styles from canopy.css, the labels from words/. */
import type { CSSProperties } from "react";
import type { Canopy } from "./api";
import { daysBetween, plusDays, type Language } from "./language";
import type { Call, Person } from "./types";
import { useAnswer } from "./useAnswer";

const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;

/* Where a day sits in the chart. The last 92 px stay free for the number and the date of the longest trail. */
const place = (days: number, longest: number) => `calc((100% - 92px) * ${Math.min(1, days / longest).toFixed(4)})`;

/* The first day of every month between today and the longest deadline */
function monthStarts(today: string, longest: number, { date }: Language) {
  const starts: { name: string; at: string }[] = [];
  for (let i = 11; i <= longest; i++) {
    const day = plusDays(today, i);
    if (day.endsWith("-01")) starts.push({ name: date(day, { month: "long" }), at: place(i, longest) });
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
function Trail({ call, today, longest, words }: { call: Call; today: string; longest: number; words: Language }) {
  if (!call.deadline) return <div className="way"><i className="trl ay" /><b className="dot ay">{words.t("calls.anyTime")}</b></div>;
  const days = daysBetween(today, call.deadline), at = place(days, longest), kind = call.plan.length ? "" : " un";
  return (
    <div className="way">
      <i className={`trl${kind}`} style={{ width: at }} />
      <b className={`dot${kind}`} style={{ left: at }}>{days}</b>
      <small style={{ left: at }}>{words.date(call.deadline)}</small>
    </div>
  );
}

interface Props { api: Canopy; words: Language; today: string; people: Person[]; onOpen: (id: string) => void; onAll: () => void }

export function CallsCard({ api, words, today, people, onOpen, onAll }: Props) {
  const { t, amount } = words, title = t("calls.title");
  const { data, error, loading, again } = useAnswer(() => api.calls(), [api]);
  const save = (id: string) => api.setStep(id, "deciding").then(again);
  const calls = data ? data.items.filter((c) => c.rating !== "nofit") : [];
  const longest = Math.max(42, ...calls.map((c) => (c.deadline ? daysBetween(today, c.deadline) : 0)));
  const months = monthStarts(today, longest, words);
  const lines = { "--m1": months[0]?.at ?? "-9px", "--m2": months[1]?.at ?? "-9px", "--m3": months[2]?.at ?? "-9px" } as CSSProperties;
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  if (error) {
    return (
      <section className="card tile t-calls w12 h9" aria-label={title}>
        <div className="oops"><h2 style={{ color: "#1a2019" }}>{title}</h2><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={again}>{t("state.tryAgain")}</button></div>
      </section>
    );
  }
  return (
    <section className="card tile t-calls w12 h9" aria-label={title} aria-busy={loading}>
      <div className="hd"><div><h2>{title}</h2></div><button type="button" className="btn w" onClick={onAll}>{t("calls.all")}</button></div>
      {loading && <div className="gh" style={{ flex: 1 }} />}
      {data && (
        <div className="ctw">
          <table className="ct" style={lines}>
            <thead>
              <tr>
                <th scope="col" style={{ width: "33%" }}>{t("calls.call")}</th>
                <th scope="col" style={{ width: "19%" }}>{t("calls.fit")}</th>
                <th scope="col" style={{ width: "36%" }}><span className="mo"><span style={{ left: 0 }}>{t("calls.days")}</span>{months.map((m) => <span key={m.at} style={{ left: m.at }}>{m.name}</span>)}</span></th>
                <th scope="col" style={{ width: "12%" }}>{t("calls.next")}</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((c) => (
                <tr key={c.id}>
                  <td className="c0"><button type="button" className="cn" onClick={() => onOpen(c.id)}><b>{c.title}</b><small>{c.funder}, {amount(c.amount)}</small></button></td>
                  <td className="c1"><div className="fc"><Leaves call={c} /><span>{t(`rating.${c.rating}`)}</span></div></td>
                  <td className="c2"><Trail call={c} today={today} longest={longest} words={words} /></td>
                  <td className="c3">
                    {c.step ? <span className="ns"><span className="av s" role="img" aria-label={nameOf(c.owner)}>{nameOf(c.owner)[0]}</span>{t(`step.${c.step}`)}</span>
                      : <button type="button" className="sv0" onClick={() => save(c.id)} aria-label={`${t("call.save")}: ${c.short}`} title={t("calls.save")}><i className="i i-mark" aria-hidden="true" /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
