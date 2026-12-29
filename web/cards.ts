/* The nine cards of the home page. A new card is one line here and one component.
   sizes: the steps of the size button as [columns, rows]. The first one is used when a person adds the card.
   smallest: how far a person can pull the corner. The page has 12 columns. */
import type { Label } from "./language";
import type { LayoutCard } from "./types";

type Size = [columns: number, rows: number];

export const CARDS: Record<LayoutCard["card"], { title: Label; sizes: Size[]; smallest: Size }> = {
  brief: { title: "menu.home", sizes: [[8, 8], [12, 8]], smallest: [7, 7] },
  tasks: { title: "tasks.title", sizes: [[4, 8], [5, 7]], smallest: [4, 6] },
  numbers: { title: "numbers.label", sizes: [[12, 2], [6, 4]], smallest: [6, 2] },
  calls: { title: "calls.title", sizes: [[12, 9], [12, 7], [8, 9]], smallest: [8, 6] },
  places: { title: "news.title", sizes: [[8, 7], [7, 7], [12, 7]], smallest: [6, 6] },
  rate: { title: "rate.title", sizes: [[4, 4], [6, 4]], smallest: [4, 4] },
  node: { title: "server.title", sizes: [[4, 3], [5, 3]], smallest: [4, 3] },
  money: { title: "money.title", sizes: [[7, 6], [6, 6], [12, 6]], smallest: [6, 5] },
  letter: { title: "letter.title", sizes: [[5, 6], [6, 6]], smallest: [4, 6] },
};
