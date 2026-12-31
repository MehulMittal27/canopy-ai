import { useCallback, useEffect, useRef, useState } from "react";

export interface Answer<T> {
  data?: T;
  error?: Error;
  loading: boolean;
  /** Asks once more. What is on the page stays until the new answer is there. */
  again: () => void;
  /** Waits for a change that was sent, then asks once more. A change that fails counts as an error of the card. */
  change: (sent: Promise<unknown>) => void;
  /** From the change until the new answer, so that nothing is sent twice */
  changing?: boolean;
}

/** One card, one question to the backend. If it fails, only this card shows an error. */
export function useAnswer<T>(ask: () => Promise<T>, deps: unknown[]): Answer<T> {
  const [state, setState] = useState<Pick<Answer<T>, "data" | "error" | "changing">>({});
  const round = useRef(0); // only the answer to the last question counts, an older one can arrive after it
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    const mine = ++round.current;
    const tell = (next: typeof state) => { if (mine === round.current) setState(next); };
    ask().then((data) => tell({ data }), (error: Error) => tell({ error }));
  }, deps);
  const asked = useRef(load);
  useEffect(() => {
    asked.current = load;
    setState({});
    load();
    return () => { round.current++; };
  }, [load]);
  const again = () => {
    setState(({ data }) => ({ data }));
    load();
  };
  const change = (sent: Promise<unknown>) => {
    setState((now) => ({ ...now, changing: true }));
    const still = (then: () => void) => () => { if (asked.current === load) then(); }; // not after a switch to another NGO
    sent.then(still(load), (error: Error) => still(() => setState({ error }))());
  };
  return { ...state, loading: !state.data && !state.error, again, change };
}

/** The last answer that arrived. Names stay on the page while the same question is asked again in another language. */
export function useLast<T>(data: T | undefined) {
  const [last, setLast] = useState(data);
  if (data !== undefined && data !== last) setLast(data);
  return data ?? last;
}
