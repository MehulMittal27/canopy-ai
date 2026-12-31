import type { Call, Passage } from "./types";

export const CRITERIA = ["country", "theme", "amount", "who", "time"] as const;

/* The large leaves turn around the points where they meet the twig (one-call.html). */
const ORIGINS = ["15% 59.6%", "28.7% 63.7%", "40.7% 48.2%", "54.3% 53.4%", "66.5% 41.8%"];

type Criterion = Passage["criterion"];
interface Props {
  call: Call;
  look?: string;
  selected?: Criterion;
  fullSize?: boolean;
  label?: string;
  onSelect?: (criterion: Criterion) => void;
}

// The five transparent pictures overlap the whole frame. A tap goes to the closest leaf centre in the 1040 × 464 artwork.
const CENTRES = [[250, 185], [445, 350], [540, 130], [715, 285], [850, 155]];
function leafAt({ currentTarget, clientX, clientY }: React.MouseEvent) {
  const box = currentTarget.getBoundingClientRect();
  const x = (clientX - box.left) * 1040 / box.width, y = (clientY - box.top) * 464 / box.height;
  const distances = CENTRES.map(([cx, cy]) => Math.hypot(x - cx, y - cy));
  return CRITERIA[distances.indexOf(Math.min(...distances))];
}

export function Leaves({ call, look = "twigs", selected, fullSize, label, onSelect }: Props) {
  const size = selected || fullSize ? "" : "-s";
  return (
    <span className={look} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}
      onClick={onSelect && ((event) => onSelect(leafAt(event)))}>
      <img src={`/leaves/twig${size}.webp`} alt="" />
      {CRITERIA.map((k, i) => <img key={k} src={`/leaves/leaf-${i}-${call.criteria[k]}${size}.webp`} alt=""
        className={selected && `lf-${call.criteria[k]}${k === selected ? " on" : ""}`} style={selected && { transformOrigin: ORIGINS[i] }} />)}
    </span>
  );
}
