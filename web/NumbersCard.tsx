/* Four numbers with one short line each. The markup comes from docs/design/pages/home.html. */
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function NumbersCard({ api, words, place }: CardProps) {
  const { t, number, money } = words;
  const answer = useAnswer(() => api.numbers(), [api]);
  return (
    <Tile place={place} words={words} answer={answer}>
      {({ calls, next_deadline: next, money: got, sources }) => [
        { big: number(calls.fit), line: t("numbers.fit", { count: calls.fit }), open: () => go("funding") },
        { big: next ? number(next.days) : "–", line: t("numbers.nextDeadline", { count: next?.days ?? 0 }), open: () => go("funding", next?.call) },
        { big: money(got.granted, got.currency), line: t("numbers.granted"), open: () => go("applications") },
        { big: t("numbers.partOf", { part: sources.answered, total: sources.total }), line: t("numbers.sources"), open: () => go("ngo", "sources") },
      ].map(({ big, line, open }) => <button key={line} type="button" className="nb" onClick={open}><span className="big">{big}</span><span className="s">{line}</span></button>)}
    </Tile>
  );
}
