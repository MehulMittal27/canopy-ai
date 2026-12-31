import { useState } from "react";

/** A choice this browser remembers, such as the language. While the kept value is not one of the choices, the first one counts. */
export function useKept<T extends string>(key: string, choices: readonly T[], first: T) {
  const [kept, setKept] = useState(() => localStorage.getItem(key));
  const keep = (next: T) => {
    localStorage.setItem(key, next);
    setKept(next);
  };
  return [choices.find((choice) => choice === kept) ?? first, keep] as const;
}
