/* "Asked for and granted" on the home page. The markup comes from docs/design/pages/home.html. */
import { MoneyChart, MoneyHead } from "./MoneyChart";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function MoneyCard({ api, words, place }: CardProps) {
  const answer = useAnswer(() => api.money(), [api]);
  return <Tile place={place} words={words} answer={answer} head={<MoneyHead title={place.title} words={words} />}>{(money) => <MoneyChart money={money} words={words} />}</Tile>;
}
