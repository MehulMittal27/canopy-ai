/* Every call the NGO works on, from the decision to the grant, and the money of the last two years. The markup comes from docs/design/pages/applications.html. */
import { useEffect, useRef, type ReactNode } from "react";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import { MoneyChart, MoneyHead } from "./MoneyChart";
import { go } from "./route";
import { State } from "./State";
import type { Application, Call } from "./types";
import { useAnswer, useLast } from "./useAnswer";

const STEPS = ["deciding", "writing", "sent", "granted"] as const;
const NEXT = { deciding: "writing", writing: "sent" } as const; // after that the funder decides

interface Props { api: Canopy; words: Language; today?: string }

export function Applications({ api, words, today }: Props) {
  const { t } = words;
  const answer = useAnswer(async () => {
    const [calls, applications] = await Promise.all([api.calls(), api.applications()]);
    return { calls: calls.items, applications: applications.items };
  }, [api]);
  const team = useAnswer(() => api.team(), [api]);
  const last = useLast(answer.data), board = today ? last : undefined;
  const moved = useRef<string>(undefined);
  useEffect(() => {
    if (moved.current) document.getElementById(`application-${moved.current}`)?.focus(); // the pressed button is gone, its card is in the next column
    moved.current = undefined;
  }, [answer.data]);
  const nextStep = ({ id }: Call, step: keyof typeof NEXT) => {
    if (answer.changing) return;
    moved.current = id;
    answer.change(api.setStep(id, NEXT[step]));
  };
  const owner = (id: string | null): ReactNode => {
    if (!id) return null;
    const name = team.data?.items.find((p) => p.id === id)?.name ?? "";
    return <span className="av s" role="img" aria-label={name}>{name[0]}</span>;
  };
  const cards = (step: (typeof STEPS)[number]) => step === "deciding" || step === "writing"
    ? board!.calls.filter((c) => c.step === step).map((c) => <CallCard key={c.id} call={c} today={today!} words={words} owner={owner(c.owner)} busy={answer.changing} onNext={() => nextStep(c, step)} />)
    : board!.applications.filter((a) => a.step === step).map((a) => <SentCard key={a.id} application={a} words={words} owner={owner(a.owner)} />);
  return (
    <main className="stack">
      <h1 className="pt">{t("menu.applications")}</h1>
      {answer.error ? <section className="card"><State picture="lantern" title={t("state.error")} help={t("state.errorHelp")} button={t("state.tryAgain")} onPress={answer.again} /></section> : (
        <div className="kan" aria-busy={!board}>
          {STEPS.map((step) => {
            const column = board && cards(step);
            return (
              <section key={step} className="kc">
                <h2>{t(`step.${step}`)}{column && <span className="ct1">{column.length}</span>}</h2>
                {!column ? <div className="gh" style={{ height: 180 }} />
                  : column.length ? column
                  : <div className="seat"><img src="/scenes/stool.webp" alt="" /><p>{t("applications.empty")}</p></div>}
              </section>
            );
          })}
        </div>
      )}
      <MoneyPart api={api} words={words} />
    </main>
  );
}

interface CallProps { call: Call; today: string; words: Language; owner: ReactNode; busy?: boolean; onNext: () => void }

function CallCard({ call, today, words: { t, amount, date }, owner, busy, onNext }: CallProps) {
  const { id, title, short, funder, deadline } = call;
  return (
    <article className="kk" id={`application-${id}`} tabIndex={-1}>
      <h3>{title}</h3>
      <p className="mut">{`${funder}, ${amount(call.amount)}`}</p>
      <div className="kf">{owner}<span>{deadline ? `${t("calls.inDays", { count: daysBetween(today, deadline) })}, ${date(deadline)}` : t("calls.anyTimeLong")}</span></div>
      <div className="cta" style={{ marginTop: 14 }}>
        <button type="button" className="btn" aria-label={`${t("applications.next")}: ${short}`} aria-disabled={busy} onClick={onNext}>{t("applications.next")}<i className="i i-arrow" aria-hidden="true" /></button>
        <button type="button" className="btn w" aria-label={`${t("applications.open")}: ${short}`} onClick={() => go("funding", id)}>{t("applications.open")}</button>
      </div>
    </article>
  );
}

function SentCard({ application: { id, title, funder, step, amount, currency }, words: { t, money }, owner }: { application: Application; words: Language; owner: ReactNode }) {
  return (
    <article className="kk" id={`application-${id}`} tabIndex={-1}>
      <h3>{title}</h3>
      <p className="mut">{funder}</p>
      <div className="kf">
        {owner}
        {amount === null ? <span>{t("applications.noAmount")}</span>
          : step === "granted" ? <span className="chip r-fit">{t("applications.granted", { amount: money(amount, currency) })}</span>
          : <span>{t("applications.asked", { amount: money(amount, currency) })}</span>}
      </div>
    </article>
  );
}

/** The chart is there from the first application on. */
function MoneyPart({ api, words }: { api: Canopy; words: Language }) {
  const { t } = words, answer = useAnswer(() => api.money(), [api]), money = useLast(answer.data);
  if (money && !money.quarters.some((q) => q.asked)) return null;
  return (
    <section className="card t-money mon2" aria-busy={!money && !answer.error}>
      <MoneyHead title={t("money.title")} words={words} />
      {answer.error ? <div className="oops" role="alert"><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={answer.again}>{t("state.tryAgain")}</button></div>
        : money ? <MoneyChart money={money} words={words} />
        : <div className="gh" style={{ flex: 1 }} />}
    </section>
  );
}
