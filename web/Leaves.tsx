import type { Call } from "./types";

export const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;

/* Five leaves on one branch, in the order of the criteria. Each leaf is its own picture with the same frame, so they are simply stacked. */
export function Leaves({ call, look = "twigs" }: { call: Call; look?: string }) {
  return (
    <span className={look} aria-hidden="true">
      <img src="/leaves/twig-s.webp" alt="" />
      {CRITERIA.map((k, i) => <img key={k} src={`/leaves/leaf-${i}-${call.criteria[k]}-s.webp`} alt="" />)}
    </span>
  );
}
