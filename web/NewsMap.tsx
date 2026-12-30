/* The countries of the NGO, with a pin for every story. The markup comes from docs/design/pages/home.html. */
import type { CSSProperties } from "react";
import type { Language } from "./language";
import { nameSides, spotOn, type MapShapes } from "./map";
import type { News, Org } from "./types";

const SIDES = { right: "", left: "lf0", none: "bare" };

interface Props { shapes: MapShapes; stories: News[]; chosen?: string; org: Org; words: Language; onChoose: (id: string) => void }

export function NewsMap({ shapes, stories, chosen, org, words: { t }, onChoose }: Props) {
  const { w, h, land, borders, ours, provinces, countries, lakes } = shapes;
  const pins = stories.map((n) => ({ id: n.id, name: n.place.name, chosen: n.id === chosen, now: n.level === "now", ...spotOn(shapes, n.place) }));
  const sides = nameSides(pins);
  return (
    <div className="map" style={{ "--a": (w / h).toFixed(4) } as CSSProperties}>
      <div className="mf">
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t("news.map", { countries: org.countries.map((c) => c.name).join(", ") })}>
          <defs>
            <linearGradient id="ourland" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#cbe7b9" /><stop offset="1" stopColor="#9fcc80" /></linearGradient>
          </defs>
          <path d={land} fill="#ecefe8" />
          <path d={borders} fill="none" stroke="#cfd6ca" strokeWidth="1.2" />
          <path className="our" d={ours} fill="url(#ourland)" />
          <path d={provinces} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1" />
          <path d={Object.values(countries).join("")} fill="none" stroke="#fff" strokeWidth="2.4" />
          <path d={lakes} fill="#dbe6e1" stroke="#c3d2cb" strokeWidth=".8" />
        </svg>
        {pins.map((p, i) => (
          <button key={p.id} type="button" className={["pin", p.now && "now", SIDES[sides[p.id]]].filter(Boolean).join(" ")} aria-pressed={p.chosen} style={{ left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%` }} onClick={() => onChoose(p.id)}><span className="no">{i + 1}</span>{p.name}</button>
        ))}
      </div>
    </div>
  );
}
