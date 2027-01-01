/* The countries of the NGO, with a pin for every story. The markup comes from docs/design/pages/home.html. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Language } from "./language";
import { placeEveryName, placePins, spotOn, type MapShapes, type Size } from "./map";
import type { News, Org } from "./types";

const TABLET = "(min-width: 761px) and (max-width: 1080px)"; // canopy.css makes .nmap as high as its shapes there

interface Props {
  shapes: MapShapes;
  stories: News[];
  chosen?: string;
  org: Org;
  words: Language;
  onChoose: (id: string) => void;
  showEveryName?: "always" | "tablet";
}

export function NewsMap({ shapes, stories, chosen, org, words: { t }, onChoose, showEveryName }: Props) {
  const { w, h, land, borders, ours, provinces, countries, lakes } = shapes;
  const shown = org.countries.filter((c) => countries[c.code]);
  // The regional shape has no internal seams. For a subset, return the other countries to the surrounding land.
  let edges = "", other = "";
  for (const [code, path] of Object.entries(countries)) {
    if (shown.some((c) => c.code === code)) edges += path;
    else other += path;
  }
  const pins = stories.map((n) => ({ id: n.id, name: n.place.name, chosen: n.id === chosen, now: n.level === "now", ...spotOn(shapes, n.place) }));
  const frame = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ map: Size; seen: Size }>();
  useLayoutEffect(() => {
    const sizeOf = (el: Element): Size => ({ wide: el.clientWidth, high: el.clientHeight });
    const measure = () => frame.current && setSize({ map: sizeOf(frame.current), seen: sizeOf(frame.current.parentElement!) });
    measure(); // before the first picture, or the pins would jump
    const watch = new ResizeObserver(measure);
    watch.observe(frame.current!);
    // The landing page can crop the same fixed-height map to a narrower window without resizing its shapes.
    watch.observe(frame.current!.parentElement!);
    return () => watch.disconnect();
  }, []);
  const allNames = showEveryName === "always" || (showEveryName === "tablet" && window.matchMedia(TABLET).matches);
  const places = allNames && size ? placeEveryName(pins, size.map, size.seen) : placePins(pins, size?.map);
  return (
    <div className="map" style={{ "--a": (w / h).toFixed(4) } as CSSProperties}>
      <div className="mf" ref={frame}>
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t("news.map", { countries: shown.map((c) => c.name).join(", ") })}>
          <defs>
            <linearGradient id="ourland" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#cbe7b9" /><stop offset="1" stopColor="#9fcc80" /></linearGradient>
            {other && <clipPath id="districts"><path d={edges} /></clipPath>}
          </defs>
          <path d={land + other} fill="#ecefe8" />
          <path d={borders + other} fill="none" stroke="#cfd6ca" strokeWidth="1.2" />
          <path className="our" d={other ? edges : ours} fill="url(#ourland)" />
          <path d={provinces} clipPath={other ? "url(#districts)" : undefined} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1" />
          <path d={edges} fill="none" stroke="#fff" strokeWidth="2.4" />
          <path d={lakes} fill="#dbe6e1" stroke="#c3d2cb" strokeWidth=".8" />
        </svg>
        {pins.map((p, i) => (
          <button key={p.id} type="button" className={["pin", p.now && "now", places[p.id].side === "left" && "lf0", places[p.id].hidden && "bare"].filter(Boolean).join(" ")} aria-pressed={p.chosen} style={{ left: `${places[p.id].x.toFixed(2)}%`, top: `${places[p.id].y.toFixed(2)}%` }} onClick={() => onChoose(p.id)}><span className="no">{i + 1}</span>{p.name}</button>
        ))}
      </div>
    </div>
  );
}
