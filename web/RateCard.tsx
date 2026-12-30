/* The exchange rate of today, a small calculator and the last 30 days. The markup comes from docs/design/pages/home.html. */
import { useState } from "react";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

/* The line of the last days in a picture of 400 by 62: the lowest value at 50, the highest at 12 */
function line(days: number[]) {
  const low = Math.min(...days), high = Math.max(...days), step = 400 / Math.max(1, days.length - 1);
  return days.map((value, i) => `${(i * step).toFixed(1)} ${(50 - ((value - low) / (high - low || 1)) * 38).toFixed(1)}`).join("L");
}

export function RateCard({ api, words, place }: CardProps) {
  const { t, number, currency } = words;
  const answer = useAnswer(() => api.rate(), [api]);
  const [typed, setTyped] = useState<string>();
  return (
    <Tile place={place} words={words} answer={answer} head={<div className="hd"><div><h2>{place.title}</h2></div></div>}>
      {({ base, quote, value, amount, history }) => {
        const wanted = typed ?? String(amount), points = line(history);
        return (
          <>
            <div className="rt"><span className="big">{number(value)}</span><small>{t("rate.unit", { base, quote })}</small></div>
            <div className="cv"><label><input inputMode="numeric" maxLength={7} aria-label={t("rate.amount", { currency: currency(base, "name") })} value={wanted} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} />{currency(base, "narrowSymbol")}</label><span>= {number(Number(wanted) * value, { maximumFractionDigits: 0 })} {quote}</span></div>
            <svg className="spk" viewBox="0 0 400 62" preserveAspectRatio="none" aria-hidden="true">
              <path d={`M0 62L${points}L400 62Z`} fill="#e3f0da" />
              <path d={`M${points}`} fill="none" stroke="#3d8420" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          </>
        );
      }}
    </Tile>
  );
}
