import { useState } from "react";

/** A choice this browser remembers, such as the language. If the kept value is no longer one of the choices, the first one counts. */
export function useKept<T extends string>(key: string, choices: readonly T[], first: T) {
  const [value, setValue] = useState<T>(() => choices.find((choice) => choice === localStorage.getItem(key)) ?? first);
  const keep = (next: T) => {
    localStorage.setItem(key, next);
    setValue(next);
  };
  return [value, keep] as const;
}
