/* Every call the NGO works on, from the decision to the grant, and the money of the last two years. The markup comes from docs/design/pages/applications.html. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type SubmitEvent } from "react";
import { flushSync } from "react-dom";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import { MoneyChart, MoneyHead } from "./MoneyChart";
import { NumberField } from "./NumberField";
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
  const [changes, setChanges] = useState(0); // one more after every saved change: then the chart asks again
  const moved = useRef<string>(undefined);
  useEffect(() => {
    const card = moved.current && document.getElementById(`application-${moved.current}`); // the pressed button is gone, its card is in another column
    if (card) {
      card.focus(); // brings the whole card into view, also above the menu of a phone
      card.querySelector("input")?.focus({ preventScroll: true });
    }
    moved.current = undefined;
  }, [answer.data]);
  const saved = () => setChanges((n) => n + 1);
  const move = (id: string, step: Step) => {
    moved.current = id;
    answer.change(api.setStep(id, step).then(saved));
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
      : board!.applications.filter((a) => a.step === step).map((a) => <SentCard key={a.id} application={a} owner={owner(a.owner)} frame={frame(a.id)}
          onEnter={board!.calls.some((c) => c.id === a.id) ? (amount) => api.setAmount(a.id, amount).then(saved) : undefined} />); // only a call of the list can get an amount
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
      <MoneyPart api={api} words={words} changes={changes} />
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

interface SentProps { application: Application; owner: ReactNode; frame: Omit<CardProps, "children">; onEnter?: (amount: number) => Promise<void> }

/** A call that was just sent asks for its amount at once. It can wait: then the card has a button for it. */
function SentCard({ application, owner, frame, onEnter }: SentProps) {
  const { title, funder, step, currency } = application, { t, money } = frame.words;
  const [amount, setAmount] = useState(application.amount);
  const [asking, setAsking] = useState<"skip" | "cancel" | undefined>(frame.onUndo && amount === null ? "skip" : undefined);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    flushSync(() => setAsking(undefined));
    button.current?.focus();
  };
  const enter = async (value: number) => {
    await onEnter!(value);
    setAmount(value);
    close();
  };
  const label = t(amount === null ? "applications.addAmount" : "funding.change");
  return (
    <Card {...frame}>
      <h3>{title}</h3>
      <p className="mut">{funder}</p>
      {onEnter && asking ? <AskAmount words={frame.words} currency={currency} known={amount} leave={t(asking === "skip" ? "applications.skip" : "ngo.cancel")} onEnter={enter} onLeave={close} /> : (
        <div className="kf" style={{ flexWrap: "wrap" }}>
          {owner}
          {amount !== null && (step === "granted" ? <span className="chip r-fit">{t("applications.granted", { amount: money(amount, currency) })}</span>
            : <span>{t("applications.asked", { amount: money(amount, currency) })}</span>)}
          {onEnter && <button ref={button} type="button" className="btn w" aria-label={`${label}: ${title}`} onClick={() => setAsking("cancel")}>{label}</button>}
        </div>
      )}
    </Card>
  );
}

interface AskProps { words: Language; currency: string; known: number | null; leave: string; onEnter: (amount: number) => Promise<void>; onLeave: () => void }

function AskAmount({ words: { t, currency: sign }, currency, known, leave, onEnter, onLeave }: AskProps) {
  const [typed, setTyped] = useState(String(known ?? ""));
  const [state, setState] = useState<"saving" | "failed">();
  const ready = Number(typed) > 0 && state !== "saving", question = t("applications.howMuch");
  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    setState("saving");
    try {
      await onEnter(Number(typed));
    } catch {
      setState("failed");
    }
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation(); // the message with "Undo" stays
    onLeave();
  };
  return (
    <form onSubmit={save} onKeyDown={keys} style={{ marginTop: 14 }}>
      <b aria-hidden="true">{question}</b>
      <div className="cv"><NumberField label={question} unit={sign(currency, "narrowSymbol")} digits={8} autoFocus value={typed} onChange={setTyped} /></div>
      {state === "failed" && <p role="alert" style={{ marginTop: 10 }}>{t("ngo.saveFailed")}</p>}
      <div className="cta" style={{ marginTop: 14 }}>
        <button type="submit" className="btn" aria-disabled={!ready}>{t("ngo.save")}</button>
        <button type="button" className="btn w" onClick={onLeave}>{leave}</button>
      </div>
    </form>
  );
}

/** The chart is there from the first application on. */
function MoneyPart({ api, words, changes }: { api: Canopy; words: Language; changes: number }) {
  const { t } = words, answer = useAnswer(() => api.money(), [api, changes]), money = useLast(answer.data);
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
