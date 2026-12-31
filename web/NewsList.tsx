/* The stories, with the same numbers as on the map. One is open and says why it matters. The markup comes from docs/design/pages/home.html and news.html. */
import { daysBetween, type Language } from "./language";
import { go } from "./route";
import type { News } from "./types";

interface Props { stories: News[]; chosen?: string; today: string; words: Language; onChoose: (id: string) => void }

export function NewsList({ stories, chosen, today, words: { t, ago }, onChoose }: Props) {
  return (
    <ul className="nl">
      {!stories.length && <li>{t("news.none")}</li>}
      {stories.map((n, i) => (
        <li key={n.id} className={n.id === chosen ? "on" : undefined}>
          <button type="button" className="nq" aria-expanded={n.id === chosen} onClick={() => onChoose(n.id)}>
            <span className="no">{i + 1}</span>
            <span><b className="ti">{n.title}</b><small>{n.level === "now" && <span className="lv">{t("news.level.now")}</span>}{n.source}, {n.place.name}, {ago(daysBetween(n.date, today))}</small></span>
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
  );
}
