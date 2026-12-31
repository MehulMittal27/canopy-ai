/* Everything that changes with the language: labels, numbers, money and dates.
   The labels are in words/, one file per language with the same names in each. */
import de from "./words/de.json";
import en from "./words/en.json";
import fr from "./words/fr.json";
import type { OrgRange, Passage } from "./types";

export type Lang = "en" | "de" | "fr";

const WORDS = { en, de, fr };
const LOCALE: Record<Lang, string> = { en: "en-GB", de: "de-DE", fr: "fr-FR" };
export const LANGS = Object.keys(WORDS) as Lang[];

/** The name a language has for itself: English, Deutsch, Français. The browser writes some of them small. */
export function ownName(lang: Lang) {
  const name = new Intl.DisplayNames(lang, { type: "language" }).of(lang) ?? lang;
  return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
}

/* "tasks.count" is a label, "tasks.cuont" is an error while typing. Labels with _one and _other are asked without the ending. */
type Names<T, Path extends string = ""> = { [K in keyof T & string]: T[K] extends string ? `${Path}${K extends `${infer Name}_${"one" | "other"}` ? Name : K}` : Names<T[K], `${Path}${K}.`> }[keyof T & string];
export type Label = Names<typeof en>;

const DAY = 864e5;
const time = (day: string) => Date.parse(day.slice(0, 10));

export function language(lang: Lang) {
  const forms = new Intl.PluralRules(lang);
  const find = (name: string) => name.split(".").reduce<unknown>((all, part) => (all as Record<string, unknown> | undefined)?.[part], WORDS[lang]) as string | undefined;

  /** t("tasks.count", { done: 1, total: 4 }) is "1 of 4 done". With a count it takes the form for one or for many. */
  function t(label: Label, values: Record<string, string | number> = {}): string {
    const form = typeof values.count === "number" ? forms.select(values.count) : "other";
    const text = find(label) ?? find(`${label}_${form}`) ?? find(`${label}_other`) ?? label;
    return text.replace(/{{(\w+)}}/g, (_, name: string) => String(values[name] ?? ""));
  }
  const number = (value: number, look: Intl.NumberFormatOptions = { maximumFractionDigits: 2 }) => new Intl.NumberFormat(LOCALE[lang], look).format(value);
  const money = (value: number, currency: string) => number(value, { style: "currency", currency, maximumFractionDigits: 0 });
  /** The short sign of a currency, or its name in the form for many */
  const currency = (code: string, look: "narrowSymbol" | "name") => new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: code, currencyDisplay: look }).formatToParts(2).find((part) => part.type === "currency")?.value ?? code;
  const date = (day: string, look: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(time(day)).toLocaleDateString(LOCALE[lang], { timeZone: "UTC", ...look });
  /** The name of a country, from its two letters */
  const country = (code: string) => new Intl.DisplayNames(LOCALE[lang], { type: "region" }).of(code) ?? code;
  const amount = (a: OrgRange | null) => {
    if (!a) return t("amount.notStated");
    if (a.max === null) return t("amount.moreThan", { min: money(a.min ?? 0, a.currency) });
    const max = money(a.max, a.currency);
    if (!a.min) return t("amount.upTo", { max });
    const min = money(a.min, a.currency), signFirst = !/^\d/.test(min);
    return t("amount.range", { min: signFirst ? min : min.replace(/\D+$/, ""), max }); // a sign at the end stands only once, after the higher amount
  };
  const ago = (days: number) => (days === 0 ? t("ago.today") : days === 1 ? t("ago.yesterday") : t("ago.days", { count: days }));
  const reason = (criterion: Passage["criterion"], rating: Passage["rating"], days: number) => {
    const key = `reason.${criterion}.${rating}` as Label;
    return find(key) ? t(key, { days }) : undefined;
  };
  return { lang, t, ago, number, money, currency, country, date, amount, reason };
}
export type Language = ReturnType<typeof language>;

export const daysBetween = (from: string, to: string) => Math.round((time(to) - time(from)) / DAY);
export const plusDays = (day: string, days: number) => new Date(time(day) + days * DAY).toISOString().slice(0, 10);
