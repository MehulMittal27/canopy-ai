/* The five answers that decide every rating. Each row opens in place. The markup comes from docs/design/pages/our-ngo-criteria.html,
   the questions are the ones an NGO answers at the start (docs/design/pages/first-questions-1.html to 5). */
import { useRef, useState, type SubmitEvent } from "react";
import { flushSync } from "react-dom";
import type { Language } from "./language";
import { CRITERIA } from "./Leaves";
import { NumberField } from "./NumberField";
import type { TabProps } from "./OurNgo";
import type { CriteriaPatch, Passage } from "./types";

type Criterion = Passage["criterion"];

/** What the NGO looks for, in words */
export const answersOf = ({ criteria }: TabProps["org"], { t, amount }: Language): Record<Criterion, string> => ({ ...criteria, amount: amount(criteria.amount), time: t("ngo.minDays", { count: criteria.time.min_days }) });

export function NgoCriteria(props: TabProps) {
  const { t } = props.words;
  return (
    <>
      <p className="mut" style={{ padding: "0 4px 14px" }}>{t("ngo.criteriaHelp")}</p>
      {CRITERIA.map((criterion) => <Row key={criterion} criterion={criterion} {...props} />)}
    </>
  );
}

function Row({ criterion, ...props }: TabProps & { criterion: Criterion }) {
  const { words, org } = props, { t } = words, name = t(`criterion.${criterion}`);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    flushSync(() => setOpen(false));
    button.current?.focus();
  };
  if (open) return <Change criterion={criterion} name={name} onClose={close} {...props} />;
  return (
    <div className="sr s4">
      <span className="ico"><i className="i i-leaf" aria-hidden="true" /></span>
      <div><h3>{name}</h3></div>
      <span className="mut">{answersOf(org, words)[criterion]}</span>
      <button ref={button} type="button" className="btn w" aria-label={`${name}: ${t("funding.change")}`} onClick={() => setOpen(true)}>{t("funding.change")}</button>
    </div>
  );
}

function Change({ criterion, name, api, words: { t, currency }, org: { criteria }, onChange, onClose }: TabProps & { criterion: Criterion; name: string; onClose: () => void }) {
  const { amount, time } = criteria, digits = Math.max(8, ...[amount.min, amount.max].map((value) => String(value ?? "").length)); // some currencies need more
  const [typed, setTyped] = useState<string[]>(() => (criterion === "amount" ? [amount.min, amount.max].map((value) => String(value ?? "")) : [criterion === "time" ? String(time.min_days) : criteria[criterion]]));
  const [state, setState] = useState<"saving" | "failed" | "order">();
  const [first, second] = typed.map((text) => text.trim());
  const ready = state !== "saving" && (criterion === "amount" ? Number(first) > 0 || Number(second) > 0 : first !== "");
  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    if (criterion === "amount" && second && Number(first) > Number(second)) return setState("order");
    const change: CriteriaPatch = criterion === "amount" ? { amount: { min: first ? Number(first) : null, max: second ? Number(second) : null } }
      : criterion === "time" ? { time: { min_days: Number(first) } } : { [criterion]: first };
    setState("saving");
    try {
      await api.changeOrg({ criteria: change });
    } catch {
      return setState("failed");
    }
    onChange();
    onClose();
  };
  const type = (at: number, text: string) => setTyped(typed.with(at, text));
  const number = (at: number, label: string, unit: string, digits: number) => <NumberField label={label} unit={unit} digits={digits} autoFocus={at === 0} value={typed[at]} onChange={(text) => type(at, text)} />;
  return (
    <form className="sr" onSubmit={save} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div><h3>{name}</h3><p>{t(`start.${criterion}.title`)}</p></div>
      <div>
        {criterion === "amount" ? (
          <div className="cv" style={{ marginTop: 0 }}>
            {number(0, t("ngo.smallestAmount"), currency(amount.currency, "narrowSymbol"), digits)}
            <span>{t("ngo.amountTo")}</span>
            {number(1, t("ngo.largestAmount"), currency(amount.currency, "narrowSymbol"), digits)}
          </div>
        ) : criterion === "time" ? <div className="cv" style={{ marginTop: 0 }}>{number(0, t("start.time.title"), t("ngo.days", { count: Number(first) }), 3)}</div>
          : <div className="addn" style={{ marginTop: 0 }}><input aria-label={name} autoFocus maxLength={200} value={typed[0]} onChange={(e) => type(0, e.target.value)} /></div>}
        {(state === "failed" || state === "order") && <p role="alert" style={{ marginTop: 10 }}>{t(state === "order" ? "ngo.amountOrder" : "ngo.saveFailed")}</p>}
        <div className="cta" style={{ marginTop: 14 }}>
          <button type="submit" className="btn" aria-disabled={!ready}>{t("ngo.save")}</button>
          <button type="button" className="btn w" onClick={onClose}>{t("ngo.cancel")}</button>
        </div>
      </div>
    </form>
  );
}
