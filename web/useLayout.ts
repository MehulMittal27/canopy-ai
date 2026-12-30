import { useRef, useState } from "react";
import type { Canopy } from "./api";
import type { LayoutCard } from "./types";

export interface Layout {
  cards: LayoutCard[];
  /** Shows the cards in a new order or size at once and saves them */
  change: (cards: LayoutCard[]) => void;
  /** Back to the cards every person starts with */
  reset: () => void;
  /** Only there when the last change was not saved: sends it once more */
  tryAgain?: () => void;
}

/** The cards on the home page of a person. `saved` is what the API had at the start, one layout for each NGO. */
export function useLayout(api: Canopy, org: string, saved: LayoutCard[] | undefined): Layout {
  const [mine, setMine] = useState<Record<string, LayoutCard[]>>({});
  const [failed, setFailed] = useState<{ org: string; tryAgain: () => void }>();
  const queue = useRef<Promise<void>>(Promise.resolve()); // one after the other, so that the last change also arrives last
  const show = (cards: LayoutCard[]) => setMine((all) => ({ ...all, [org]: cards }));
  const send = (job: () => Promise<unknown>) => {
    queue.current = queue.current.then(job).then(() => setFailed(undefined), () => setFailed({ org, tryAgain: () => send(job) }));
  };
  return {
    cards: mine[org] ?? saved ?? [],
    change: (cards) => {
      show(cards);
      send(() => api.saveLayout(cards));
    },
    reset: () => send(async () => {
      await api.resetLayout();
      show((await api.home()).layout);
    }),
    tryAgain: failed?.org === org ? failed.tryAgain : undefined,
  };
}
