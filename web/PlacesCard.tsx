/* "Where you work, this week": three stories, and the same three on the map. The markup comes from docs/design/pages/home.html. */
import { useState } from "react";
import { daysBetween } from "./language";
import { loadMap } from "./map";
import { NewsMap } from "./NewsMap";
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function PlacesCard({ api, words, home, org, place }: CardProps) {
  const { t, ago } = words;
  const answer = useAnswer(() => Promise.all([api.news(), loadMap(org.map)]), [api, org.map]);
  const [pressed, setPressed] = useState<string>(); // until a person presses one, the first story is open
  return (
    <Tile place={place} words={words} answer={answer} head={<div className="hd"><div><h2>{place.title}</h2></div><button type="button" className="btn w" onClick={() => go("news")}>{t("news.seeAll")}</button></div>}>
      {([{ items }, shapes]) => {
        const stories = items.slice(0, 3), chosen = pressed ?? stories[0]?.id;
        return (
          <div className="two1">
            <ul className="nl">
              {!stories.length && <li>{t("news.none")}</li>}
              {stories.map((n, i) => (
                <li key={n.id} className={n.id === chosen ? "on" : undefined}>
                  <button type="button" className="nq" aria-expanded={n.id === chosen} onClick={() => setPressed(n.id)}>
                    <span className="no">{i + 1}</span>
                    <span><b className="ti">{n.title}</b><small>{n.level === "now" && <span className="lv">{t("news.level.now")}</span>}{n.source}, {n.place.name}, {ago(daysBetween(n.date, home.date))}</small></span>
                  </button>
                  {n.id === chosen && (
                    <div className="why">
                      <p>{n.why}</p>
                      <div className="cta">
                        {n.call && <button type="button" className="btn gr" onClick={() => go("funding", n.call!)}>{t("news.callFits")}<i className="i i-arrow" aria-hidden="true" /></button>}
                        <button type="button" className="btn w" onClick={() => window.open(n.url, "_blank", "noopener")}>{t("news.source")}</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <NewsMap shapes={shapes} stories={stories} chosen={chosen} org={org} words={words} onChoose={setPressed} />
          </div>
        );
      }}
    </Tile>
  );
}
