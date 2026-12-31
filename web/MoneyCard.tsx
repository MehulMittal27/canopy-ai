/* What the NGO asked for and what was granted, one bar for each of the last eight quarters. The markup comes from docs/design/pages/home.html. */
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

const YEAR = 4; // quarters
const share = (part: number, all: number) => (all ? part / all : 0);
const percent = (part: number, all: number) => `${(share(part, all) * 100).toFixed(4)}%`;

export function MoneyCard({ api, words, place }: CardProps) {
  const { t, number, money } = words;
  const answer = useAnswer(() => api.money(), [api]);
  const keys = <div className="keys"><span><i className="m0" />{t("money.asked")}</span><span><i className="m1" />{t("money.granted")}</span><span><i className="m2" />{t("money.waiting")}</span></div>;
  return (
    <Tile place={place} words={words} answer={answer} head={<div className="hd"><div><h2>{place.title}</h2></div>{keys}</div>}>
      {({ currency, quarters }) => {
        const highest = Math.max(...quarters.map((q) => q.asked)), last = quarters.slice(-YEAR);
        const sum = (what: "asked" | "granted") => last.reduce((all, q) => all + q[what], 0);
        return (
          <div className="mw">
            <div className="ml"><span className="big">{number(share(sum("granted"), sum("asked")), { style: "percent" })}</span><p>{t("money.share")}</p></div>
            <div className="mb">
              {quarters.map((q, i) => {
                const [year, name] = q.quarter.split("-Q");
                const text = t("money.bar", { quarter: t("money.quarter", { number: name, year }), asked: money(q.asked, currency), granted: money(q.granted, currency) });
                return (
                  <div key={q.quarter} className={i >= quarters.length - YEAR ? "y" : undefined} title={text}>
                    <span className="q" role="img" aria-label={text} style={{ height: `${(share(q.asked, highest) * 86).toFixed(1)}%` }}><i className="w" style={{ height: percent(q.waiting, q.asked) }} /><i className="a" style={{ height: percent(q.granted, q.asked) }} /></span>
                    <span className="x">{i === 0 || name === "1" ? year : ""}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }}
    </Tile>
  );
}
