import type { Call, Passage } from "./types";

export const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;

/* The large leaves turn around the points where they meet the twig (one-call.html). */
const ORIGINS = ["15% 59.6%", "28.7% 63.7%", "40.7% 48.2%", "54.3% 53.4%", "66.5% 41.8%"];

export function Leaves({ call, look = "twigs", selected }: { call: Call; look?: string; selected?: Passage["criterion"] }) {
  const size = selected ? "" : "-s";
  return (
    <span className={look} aria-hidden="true">
      <img src={`/leaves/twig${size}.webp`} alt="" />
      {CRITERIA.map((k, i) => <img key={k} src={`/leaves/leaf-${i}-${call.criteria[k]}${size}.webp`} alt=""
        className={selected && `lf-${call.criteria[k]}${k === selected ? " on" : ""}`} style={selected && { transformOrigin: ORIGINS[i] }} />)}
    </span>
  );
}
