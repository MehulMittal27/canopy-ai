/* What the NGO asked for and what was granted, one bar for each of the last eight quarters. The markup comes from docs/design/pages/home.html and applications.html. */
import type { Language } from "./language";
import type { Money } from "./types";

const YEAR = 4; // quarters
const share = (part: number, all: number) => (all ? part / all : 0);
const percent = (part: number, all: number) => `${(share(part, all) * 100).toFixed(4)}%`;

/** The line above the chart: its title and what the colours mean */
export const MoneyHead = ({ title, words: { t } }: { title: string; words: Language }) => (
  <div className="hd"><div><h2>{title}</h2></div><div className="keys"><span><i className="m0" />{t("money.asked")}</span><span><i className="m1" />{t("money.granted")}</span><span><i className="m2" />{t("money.waiting")}</span></div></div>
);

export function MoneyChart({ money: { currency, quarters }, words: { t, number, money } }: { money: Money; words: Language }) {
  const highest = Math.max(...quarters.map((q) => q.asked)), decided = (q: Money["quarters"][number]) => q.asked - q.waiting;
  // Only what a funder has decided counts. The year ends with the last decision: the first application of a new quarter would else push out the oldest quarter and change the percentage.
  const end = quarters.findLastIndex((q) => decided(q) > 0) + 1, year = quarters.slice(Math.max(end - YEAR, 0), end);
  const sum = (of: (q: Money["quarters"][number]) => number) => year.reduce((all, q) => all + of(q), 0);
  return (
    <div className="mw">
      <div className="ml"><span className="big">{end ? number(sum((q) => q.granted) / sum(decided), { style: "percent" }) : "–"}</span><p>{t("money.share")}</p></div>
      <div className="mb">
        {quarters.map((q, i) => {
          const [inYear, name] = q.quarter.split("-Q");
          const text = t("money.bar", { quarter: t("money.quarter", { number: name, year: inYear }), asked: money(q.asked, currency), granted: money(q.granted, currency) });
          return (
            <div key={q.quarter} className={i >= quarters.length - YEAR ? "y" : undefined} title={text}>
              <span className="q" role="img" aria-label={text} style={{ height: `${(share(q.asked, highest) * 86).toFixed(1)}%` }}><i className="w" style={{ height: percent(q.waiting, q.asked) }} /><i className="a" style={{ height: percent(q.granted, q.asked) }} /></span>
              <span className="x">{i === 0 || name === "1" ? inYear : ""}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
