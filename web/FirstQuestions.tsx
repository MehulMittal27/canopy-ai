/* The five first questions and the page after them. They create an NGO: the first one of a person ("New here?" on the log in page)
   or one more ("Add an NGO" in the menu). The markup comes from docs/design/pages/first-questions-1.html to 6. */
import { useEffect, useId, useRef, useState } from "react";
import type { Canopy } from "./api";
import type { Language } from "./language";
import { CRITERIA } from "./Leaves";
import { go, goToStep } from "./route";
import { ServerError } from "./ServerError";
import type { FirstQuestions as Offer, Org, OrgRange } from "./types";
import { useAnswer } from "./useAnswer";

const PICTURES = [0, 1, 2, 3, 4, 5];
const FOUND = 8; // countries under the search field, the rest needs one more letter

interface Props {
  /** 1 to 5 are the questions, 6 is "Your place is ready" */
  step: number;
  api: Canopy;
  words: Language;
  /** This person has an NGO already: then the API knows the first name, and in which currency the person counts */
  loggedIn: boolean;
  /** The NGO exists from now on */
  onCreated: (org: string) => void;
  onReady: (org: string) => void;
}

interface Answers {
  name: string;
  person: string;
  countries: string[];
  themes: Offer["themes"];
  /** Which of the four amounts: 0 is up to the first step, 3 is more than the last one */
  level?: number;
  /** The currency the amount was chosen in */
  counted?: string;
  form?: Offer["forms"][number]["key"];
  days?: number;
}

const toggled = <T,>(all: T[], one: T) => (all.includes(one) ? all.filter((other) => other !== one) : [...all, one]);

const rangeOf = (level: number, steps: number[], currency: string): OrgRange => ({ min: steps[level - 1] ?? null, max: steps[level] ?? null, currency });

export function FirstQuestions({ step, api, words, loggedIn, onCreated, onReady }: Props) {
  const { t, amount, country, currency: currencyName } = words;
  const { data, error, again } = useAnswer(() => Promise.all([api.firstQuestions(), loggedIn ? api.home() : undefined, loggedIn ? api.org() : undefined]), [api, loggedIn]);
  const [answers, setAnswers] = useState<Answers>({ name: "", person: "", countries: [], themes: [] });
  const [created, setCreated] = useState<Org>();
  const [state, setState] = useState<"saving" | "failed">();
  const title = useRef<HTMLHeadingElement>(null), field = useRef<HTMLInputElement>(null), id = useId();
  const set = (change: Partial<Answers>) => setAnswers((now) => ({ ...now, ...change }));

  const [offer, home, org] = data ?? [];
  const { countries, themes, level, counted, form, days } = answers;
  const name = answers.name.trim(), person = home?.person.name ?? answers.person.trim();
  // The currency follows who the NGO is. Until question 4 says so, it is the one the person counts in already.
  const chosenForm = offer?.forms.find(({ key }) => key === form);
  const own = chosenForm && (chosenForm.currency ?? offer?.currencies.find((c) => c.countries.includes(countries[0]))?.code);
  const currency = own ?? org?.criteria.amount.currency ?? offer?.currency ?? "";
  const steps = offer?.currencies.find((c) => c.code === currency)?.steps ?? [];
  const otherCurrency = counted !== undefined && counted !== currency;

  const answered = [!!name && !!person && countries.length > 0, themes.length > 0, level !== undefined, form !== undefined, days !== undefined, !!created];
  const open = answered.indexOf(false) + 1 || 6; // the first one without an answer: after a reload the answers are gone
  const shown = Math.min(step, open), question = CRITERIA[shown - 1];
  const heading = t(question ? `start.${question}.title` : "start.ready.title");
  useEffect(() => {
    if (step === 6 && loggedIn && !created) go("home", undefined, true); // the way back from the new home page
    else if (step > open) goToStep(open, true);
  }, [step, open]);
  useEffect(() => { document.title = `Canopy: ${heading}`; }, [heading]);
  useEffect(() => { (shown === 1 && !name ? field : title).current?.focus({ preventScroll: true }); }, [shown]);

  const create = async () => {
    if (level === undefined || form === undefined || days === undefined) return;
    const all = {
      name, person, countries: countries.map((code) => ({ code, name: country(code) })), theme: themes.map((key) => t(`start.theme.options.${key}`)).join(", "),
      amount: rangeOf(level, steps, currency), who: t(`start.who.options.${form}`), time: { min_days: days },
    };
    setState("saving");
    try {
      const made = await (created ? api.correctOrg(created.id, all) : api.createOrg(all));
      setCreated(made);
      onCreated(made.id);
    } catch {
      return setState("failed");
    }
    setState(undefined);
    goToStep(6);
  };
  const next = () => {
    if (!answered[shown - 1] || state === "saving") return;
    if (shown === 6) return onReady(created!.id);
    if (shown === 5) return void create();
    if (shown === 3) {
      set({ counted: currency });
      return goToStep(otherCurrency && form ? 5 : 4);
    }
    goToStep(shown === 4 && otherCurrency ? 3 : shown + 1);
  };
  const text = (key: "name" | "person", label: string, icon: string) => (
    <label>
      <small>{label}</small>
      <span className="in"><i className={`i ${icon}`} aria-hidden="true" /><input ref={key === "name" ? field : undefined} maxLength={200} autoComplete={key === "name" ? "organization" : "given-name"}
        value={answers[key]} onChange={(e) => set({ [key]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") next(); }} /></span>
    </label>
  );
  const option = (key: string | number, label: string, pressed: boolean, change: Partial<Answers>) => <button key={key} type="button" className="btn w" aria-pressed={pressed} onClick={() => set(change)}>{label}</button>;
  if (error) return <div className="c app bare" lang={words.lang}><ServerError words={words} onAgain={again} /></div>;
  return (
    <div className="c app bare" lang={words.lang}>
      <main className="split">
        <div className="sp-l">
          {shown === 1 && text("name", t("start.ngoName"), "i-team")}
          {shown === 1 && !loggedIn && text("person", t("start.firstName"), "i-user")}
          <span className="chip r-fit" style={{ alignSelf: "flex-start", marginTop: shown === 1 ? 14 : undefined }}>{question ? t("start.count", { step: shown }) : "5 / 5"}</span>
          <h1 ref={title} id={id} tabIndex={-1} style={{ outline: 0 }}>{heading}</h1>
          <p className="mut" style={{ fontSize: 18 }}>{question ? t(`start.${question}.help`) : t("start.ready.help", { time: created?.ready_at ?? "" })}</p>
          {shown === 3 && otherCurrency && <p role="status">{t("start.amount.otherCurrency", { currency: currencyName(currency, "name") })}</p>}
          {offer && question === "country" ? <Countries words={words} offer={offer} labelledBy={id} chosen={countries} onChange={(all) => set({ countries: all })} /> : (
            <div className="opts" role="group" aria-labelledby={id}>
              {question === "theme" && offer?.themes.map((key) => option(key, t(`start.theme.options.${key}`), themes.includes(key), { themes: toggled(themes, key) }))}
              {question === "amount" && steps.length > 0 && [...steps, 0].map((_, at) => option(at, amount(rangeOf(at, steps, currency)), level === at, { level: at }))}
              {question === "who" && offer?.forms.map(({ key }) => option(key, t(`start.who.options.${key}`), form === key, { form: key }))}
              {question === "time" && offer?.min_days.map((least) => option(least, t("start.time.weeks", { count: least / 7 }), days === least, { days: least }))}
            </div>
          )}
          {state === "failed" && question === "time" && <p role="alert">{t("ngo.saveFailed")}</p>}
          <div className="cta">
            {shown > 1 && <button type="button" className="btn w lg" onClick={() => goToStep(shown - 1)}>{t("start.back")}</button>}
            <button type="button" className="btn lg" disabled={!answered[shown - 1]} onClick={next}>{t(question ? "start.next" : "start.finish")}<i className="i i-arrow" aria-hidden="true" /></button>
          </div>
        </div>
        <div className="sp-r grow6">
          {PICTURES.map((at) => <img key={at} className={at === shown - 1 ? "on" : undefined} src={`/scenes/place-grows-${at}.webp`} alt="" />)}
        </div>
      </main>
    </div>
  );
}

/** Small letters without accents and signs, so that "cote d'ivoire" finds "Côte d’Ivoire" */
const plain = (text: string) => text.normalize("NFD").replace(/[^\p{L}\s]/gu, "").toLowerCase().trim();

/** Question 1: some countries at once, and all the others by their name */
function Countries({ words: { t, lang, country }, offer, labelledBy, chosen, onChange }: { words: Language; offer: Offer; labelledBy: string; chosen: string[]; onChange: (codes: string[]) => void }) {
  const [more, setMore] = useState<string[]>(() => chosen.filter((code) => !offer.countries.includes(code))); // found by name: they stay in the row, also when they are not chosen any more
  const [typed, setTyped] = useState<string>(); // undefined while the field is closed
  const field = useRef<HTMLInputElement>(null), button = useRef<HTMLButtonElement>(null);
  const row = [...offer.countries, ...more], wanted = plain(typed ?? "");
  const all = offer.currencies.flatMap((c) => c.countries).map((code) => ({ code, name: country(code) }));
  const found = wanted ? all.filter(({ name }) => plain(name).includes(wanted))
    .sort((a, b) => Number(plain(b.name).startsWith(wanted)) - Number(plain(a.name).startsWith(wanted)) || a.name.localeCompare(b.name, lang)).slice(0, FOUND) : [];
  const pill = (code: string, onClick: () => void) => <button key={code} type="button" className="btn w" aria-pressed={chosen.includes(code)} onClick={onClick}>{country(code)}</button>;
  const toggle = (code: string) => onChange(toggled(chosen, code));
  const take = (code: string) => {
    toggle(code);
    if (!row.includes(code)) setMore([...more, code]);
    setTyped("");
    field.current?.focus(); // the pressed button is gone, and the next name can follow
  };
  return (
    <>
      <div className="opts" role="group" aria-labelledby={labelledBy}>
        {row.map((code) => pill(code, () => toggle(code)))}
        <button ref={button} type="button" className="btn w" aria-expanded={typed !== undefined} onClick={() => setTyped(typed === undefined ? "" : undefined)}>{t("start.country.more")}</button>
      </div>
      {typed !== undefined && (
        <>
          <label className="in"><i className="i i-search" aria-hidden="true" /><input ref={field} autoFocus autoComplete="off" placeholder={t("start.country.find")} aria-label={t("start.country.find")} value={typed} onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && found[0]) take(found[0].code);
              if (e.key !== "Escape") return;
              setTyped(undefined);
              button.current?.focus();
            }} /></label>
          {wanted && <div className="opts" style={{ marginTop: 0 }}>{found.length ? found.map(({ code }) => pill(code, () => take(code))) : <p role="status">{t("start.country.none")}</p>}</div>}
        </>
      )}
    </>
  );
}
