import { useRef, useState } from "react";

/** A choice that is on the page at once and then saved. If it cannot be saved, the page shows the saved one again and `failed` is true. */
export function useChoice<T>(saved: T, send: (value: T) => Promise<unknown>) {
  const [wanted, setWanted] = useState<{ value: T }>();
  const [failed, setFailed] = useState(false);
  const queue = useRef<Promise<void>>(Promise.resolve()); // one after the other, so that the last choice also arrives last
  const choose = (value: T) => {
    const mine = { value };
    setWanted(mine);
    setFailed(false);
    queue.current = queue.current.then(() => send(value)).then(() => {}, () => {
      setWanted((now) => (now === mine ? undefined : now)); // a later choice is still on its way
      setFailed(true);
    });
  };
  return { now: wanted ? wanted.value : saved, choose, failed };
}
