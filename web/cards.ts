/* The nine cards of the home page. A new card is one line here and one component.
   sizes: the steps of the size button as [columns, rows]. The first one is used when a person adds the card.
   smallest: how far a person can pull the corner. The page has 12 columns. */
import type { ComponentType } from "react";
import { BriefCard } from "./BriefCard";
import { CallsCard } from "./CallsCard";
import type { Label } from "./language";
import { LetterCard } from "./LetterCard";
import { MoneyCard } from "./MoneyCard";
import { NodeCard } from "./NodeCard";
import { NumbersCard } from "./NumbersCard";
import { PlacesCard } from "./PlacesCard";
import { RateCard } from "./RateCard";
import { TasksCard } from "./TasksCard";
import type { CardName, CardProps, Size } from "./Tile";

export const CARDS: Record<CardName, { Card: ComponentType<CardProps>; title: Label; sizes: Size[]; smallest: Size }> = {
  brief: { Card: BriefCard, title: "menu.home", sizes: [[8, 8], [12, 8]], smallest: [7, 7] },
  tasks: { Card: TasksCard, title: "tasks.title", sizes: [[4, 8], [5, 7]], smallest: [4, 6] },
  numbers: { Card: NumbersCard, title: "numbers.label", sizes: [[12, 2], [6, 4]], smallest: [6, 2] },
  calls: { Card: CallsCard, title: "calls.title", sizes: [[12, 9], [12, 7], [8, 9]], smallest: [8, 6] },
  places: { Card: PlacesCard, title: "news.title", sizes: [[8, 7], [7, 7], [12, 7]], smallest: [6, 6] },
  rate: { Card: RateCard, title: "rate.title", sizes: [[4, 4], [6, 4]], smallest: [4, 4] },
  node: { Card: NodeCard, title: "server.title", sizes: [[4, 3], [5, 3]], smallest: [4, 3] },
  money: { Card: MoneyCard, title: "money.title", sizes: [[7, 6], [6, 6], [12, 6]], smallest: [6, 5] },
  letter: { Card: LetterCard, title: "letter.title", sizes: [[5, 6], [6, 6]], smallest: [4, 6] },
};

export const FIRST_DAY_CARDS: typeof CARDS = {
  ...CARDS,
  calls: { ...CARDS.calls, sizes: [[12, 2], [8, 2]], smallest: [8, 2] },
};
