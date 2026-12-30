import { useCallback, useEffect, useState } from "react";

/** One card, one question to the backend. If it fails, only this card shows an error. */
export function useAnswer<T>(ask: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: Error }>({});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    let alive = true;
    setState({});
    ask().then((data) => alive && setState({ data }), (error: Error) => alive && setState({ error }));
    return () => { alive = false; };
  }, deps);
  useEffect(load, [load]);
  return { ...state, loading: !state.data && !state.error, again: load };
}

/** The last answer that arrived. Names stay on the page while the same question is asked again in another language. */
export function useLast<T>(data: T | undefined) {
  const [last, setLast] = useState(data);
  if (data !== undefined && data !== last) setLast(data);
  return data ?? last;
}
