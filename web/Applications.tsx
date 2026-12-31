/* Every call the NGO works on, from the decision to the grant, and the money of the last two years. The markup comes from docs/design/pages/applications.html. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import { MoneyChart, MoneyHead } from "./MoneyChart";
import { go } from "./route";
import { State } from "./State";
import type { Application, Call } from "./types";
import { useAnswer, useLast } from "./useAnswer";
import { useDismiss } from "./useDismiss";

const STEPS = ["deciding", "writing", "sent", "granted"] as const;
const NEXT = { deciding: "writing", writing: "sent" } as const; // after that the funder decides
type Step = (typeof STEPS)[number];
type Before = keyof typeof NEXT;

interface Props { api: Canopy; words: Language; today?: string }

export function Applications({ api, words, today }: Props) {
  const { t } = words;
  const answer = useAnswer(async () => {
    const [calls, applications] = await Promise.all([api.calls(), api.applications()]);
    return { calls: calls.items, applications: applications.items };
  }, [api]);
  const team = useAnswer(() => api.team(), [api]);
  const last = useLast(answer.data), board = today ? last : undefined;
  const [latest, setLatest] = useState<{ id: string; from: Before }>(); // the last "Next step", until the person goes on
  const moved = useRef<string>(undefined);
  useEffect(() => {
    if (moved.current) document.getElementById(`application-${moved.current}`)?.focus(); // the pressed button is gone, its card is in another column
    moved.current = undefined;
  }, [answer.data]);
  const move = (id: string, step: Step) => {
    moved.current = id;
    answer.change(api.setStep(id, step));
  };
  const nextStep = ({ id }: Call, from: Before) => {
    if (answer.changing) return;
    setLatest({ id, from });
    move(id, NEXT[from]);
  };
  const owner = (id: string | null): ReactNode => {
    if (!id) return null;
    const name = team.data?.items.find((p) => p.id === id)?.name ?? "";
    return <span className="av s" role="img" aria-label={name}>{name[0]}</span>;
  };
  const cards = (step: Step) => {
    const frame = (id: string): Omit<CardProps, "children"> => ({
      id, step, words, busy: answer.changing, onGoOn: () => setLatest(undefined),
      onUndo: latest?.id === id && NEXT[latest.from] === step ? () => { if (!answer.changing) move(id, latest.from); } : undefined,
    });
    return step === "deciding" || step === "writing"
      ? board!.calls.filter((c) => c.step === step).map((c) => <CallCard key={c.id} call={c} today={today!} owner={owner(c.owner)} onNext={() => nextStep(c, step)} frame={frame(c.id)} />)
      : board!.applications.filter((a) => a.step === step).map((a) => <SentCard key={a.id} application={a} owner={owner(a.owner)} frame={frame(a.id)} />);
  };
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

interface CardProps { id: string; step: Step; words: Language; busy?: boolean; onUndo?: () => void; onGoOn: () => void; children: ReactNode }

/** The frame of every card. The message about its last step is the last thing in it, so that the Tab key reaches "Undo" from the card, and it stays until the person goes on. */
function Card({ id, step, words: { t }, busy, onUndo, onGoOn, children }: CardProps) {
  const card = useRef<HTMLElement>(null);
  useDismiss(!!onUndo, [card], (key) => {
    if (key) card.current?.focus(); // "Undo" may have had the focus
    onGoOn();
  }, "click");
  return (
    <article ref={card} className="kk" id={`application-${id}`} tabIndex={-1}>
      {children}
      {onUndo && <div className="toast" role="status"><span>{t("applications.moved", { step: t(`step.${step}`) })}</span><button type="button" className="btn w" aria-disabled={busy} onClick={onUndo}>{t("applications.undo")}</button></div>}
    </article>
  );
}

interface CallProps { call: Call; today: string; owner: ReactNode; onNext: () => void; frame: Omit<CardProps, "children"> }

function CallCard({ call, today, owner, onNext, frame }: CallProps) {
  const { id, title, short, funder, deadline } = call, { t, amount, date } = frame.words;
  return (
    <Card {...frame}>
      <h3>{title}</h3>
      <p className="mut">{`${funder}, ${amount(call.amount)}`}</p>
      <div className="kf">{owner}<span>{deadline ? `${t("calls.inDays", { count: daysBetween(today, deadline) })}, ${date(deadline)}` : t("calls.anyTimeLong")}</span></div>
      <div className="cta" style={{ marginTop: 14 }}>
        <button type="button" className="btn" aria-label={`${t("applications.next")}: ${short}`} aria-disabled={frame.busy} onClick={onNext}>{t("applications.next")}<i className="i i-arrow" aria-hidden="true" /></button>
        <button type="button" className="btn w" aria-label={`${t("applications.open")}: ${short}`} onClick={() => go("funding", id)}>{t("applications.open")}</button>
      </div>
    </Card>
  );
}

function SentCard({ application: { title, funder, step, amount, currency }, owner, frame }: { application: Application; owner: ReactNode; frame: Omit<CardProps, "children"> }) {
  const { t, money } = frame.words;
  return (
    <Card {...frame}>
      <h3>{title}</h3>
      <p className="mut">{funder}</p>
      <div className="kf">
        {owner}
        {amount === null ? <span>{t("applications.noAmount")}</span>
          : step === "granted" ? <span className="chip r-fit">{t("applications.granted", { amount: money(amount, currency) })}</span>
          : <span>{t("applications.asked", { amount: money(amount, currency) })}</span>}
      </div>
    </Card>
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
