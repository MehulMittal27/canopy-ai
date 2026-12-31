import { Fragment, useState } from "react";
import { ApiError, type Canopy } from "./api";
import { CallActions } from "./CallActions";
import type { Language } from "./language";
import { CRITERIA, Leaves } from "./Leaves";
import { go } from "./route";
import { ServerError } from "./ServerError";
import { State } from "./State";
import { TeamNotes } from "./TeamNotes";
import type { CallDetail, Home, Org, Passage } from "./types";
import { useAnswer, useLast } from "./useAnswer";

type Criterion = Passage["criterion"];
interface Props { id: string; api: Canopy; words: Language; home?: Home; org?: Org }

export function OneCall({ id, api, words, home, org }: Props) {
  const { t, amount } = words;
  const detail = useAnswer(() => api.call(id), [api, id]);
  const team = useAnswer(() => api.team(), [api]);
  const call = useLast(detail.data);
  const [selected, setSelected] = useState<Criterion>("country");
  if (detail.error instanceof ApiError && detail.error.status === 404) {
    return <main className="card"><State picture="stool" title={t("state.notFound")} help={t("state.notFoundHelp")} button={t("call.back")} onPress={() => go("funding")} /></main>;
  }
  if (detail.error) return <ServerError words={words} onAgain={detail.again} />;
  if (!call || !home || !org) return <main className="card" role="status">{t("state.loading")}</main>;
  const page = call.passages.find((p) => p.criterion === selected)?.page;
  const select = (criterion: Criterion) => {
    setSelected(criterion);
    // On a phone the criteria sit below the whole letter. Keep keyboard focus on the pressed button.
    const passage = document.getElementById(`passage-${criterion}`);
    if (!passage) return;
    const box = passage.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) passage.scrollIntoView({ block: "center" });
  };
  return (
    <main className="pg2">
      <div className="stack">
        <section className="card">
          <div className="hd" style={{ marginBottom: 20 }}>
            <div>
              <button type="button" className="btn w" onClick={() => go("funding")}><i className="i i-back" aria-hidden="true" />{t("call.back")}</button>
              <h1 className="h1c">{call.title}</h1>
              <p style={{ fontSize: 18, marginTop: 8 }}>{`${call.funder}, ${amount(call.amount)}`}</p>
            </div>
          </div>
          <div className="letter">
            <p style={{ fontWeight: 700 }}>{call.funder}</p>
            <Passages call={call} selected={selected} />
          </div>
          {page !== undefined && <p className="mut" style={{ marginTop: 12, fontSize: 15 }}>{t("call.source", { page, time: home.ready_at })}</p>}
        </section>
        <Timeline call={call} words={words} />
        <TeamNotes id={id} api={api} words={words} team={team} today={home.date} />
      </div>
      <aside className="stack">
        <CallActions call={call} words={words} api={api} home={home} team={team.data?.items} />
        <Criteria call={call} words={words} days={org.criteria.time.min_days} selected={selected} onSelect={select} />
      </aside>
    </main>
  );
}

export function Passages({ call, selected }: { call: CallDetail; selected: Criterion }) {
  // The API counts Unicode characters, not JavaScript's UTF-16 code units. Keep the source wording intact.
  const text = Array.from(call.text);
  const passages = call.passages.toSorted((a, b) => a.start - b.start);
  return (
    <p>
      {passages.map(({ criterion, rating, start, end }, i) => {
        const from = passages[i - 1]?.end ?? 0;
        const active = selected === criterion, gap = rating === "unknown";
        const Tag = gap || (criterion === "time" && !call.deadline && !active) ? "span" : "mark";
        const look = gap ? (active ? "gap on" : "gap") : active ? "on" : undefined;
        return (
          <Fragment key={criterion}>
            {start > from && <span>{text.slice(from, start).join("")}</span>}
            <Tag id={`passage-${criterion}`} className={look}>{text.slice(start, end).join("")}</Tag>
          </Fragment>
        );
      })}
      <span>{text.slice(passages.at(-1)?.end ?? 0).join("")}</span>
    </p>
  );
}

function Timeline({ call: { deadline, plan }, words: { t, date } }: { call: CallDetail; words: Language }) {
  const day = (until: string) => date(until, { day: "numeric", month: "long" });
  return (
    <section className="card">
      <div className="hd"><div><h2>{t("call.way")}</h2></div></div>
      {!deadline ? <p className="mut">{t("call.noDeadline")}</p> : (
        <ol className="tl">
          {plan.map(({ key, until }) => <li key={key}><b>{day(until)}</b>{t(key === "check" ? "call.checkDeadline" : `call.${key}`)}</li>)}
          {!plan.length && <li><b>{day(deadline)}</b>{t("call.deadline")}</li>}
        </ol>
      )}
    </section>
  );
}

export const RATING_ICONS = { fit: "i i-check", check: "i i-alert", unknown: undefined, nofit: "i i-x" };
interface CriteriaProps { call: CallDetail; words: Language; days: number; selected: Criterion; onSelect: (criterion: Criterion) => void }

function Criteria({ call, words: { t, reason }, days, selected, onSelect }: CriteriaProps) {
  const count = CRITERIA.filter((k) => call.criteria[k] === "fit").length;
  return (
    <section className="card">
      <div className="hd" style={{ marginBottom: 4 }}><div><h2>{t("leaves", { count })}</h2></div><span className={`chip r-${call.rating}`}>{t(`rating.${call.rating}`)}</span></div>
      <Leaves call={call} selected={selected} />
      <ul className="crit" style={{ margin: "12px -8px -6px" }}>
        {CRITERIA.map((k) => {
          const result = call.criteria[k], why = reason(k, result, days);
          return (
            <li key={k}>
              <button type="button" aria-pressed={k === selected} aria-describedby={`passage-${k}`} onClick={() => onSelect(k)}>
                <span className={`o ${result}`}><i className={RATING_ICONS[result]} aria-hidden="true" /></span>
                <span><b>{t("criterionResult", { criterion: t(`criterion.${k}`), result: t(`result.${result}`) })}</b>{why && <><br /><span className="mut">{why}</span></>}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
