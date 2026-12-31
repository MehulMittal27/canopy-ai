/* "Where you work, this week": three stories, and the same three on the map. The markup comes from docs/design/pages/home.html. */
import { useState } from "react";
import { loadMap } from "./map";
import { NewsList } from "./NewsList";
import { NewsMap } from "./NewsMap";
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function PlacesCard({ api, words, home, org, place }: CardProps) {
  const { t } = words;
  const answer = useAnswer(() => Promise.all([api.news(), loadMap(org.map)]), [api, org.map]);
  const [pressed, setPressed] = useState<string>(); // until a person presses one, the first story is open
  return (
    <Tile place={place} words={words} answer={answer} head={<div className="hd"><div><h2>{place.title}</h2></div><button type="button" className="btn w" onClick={() => go("news")}>{t("news.seeAll")}</button></div>}>
      {([{ items }, shapes]) => {
        const stories = items.slice(0, 3), chosen = pressed ?? stories[0]?.id;
        return (
          <div className="two1">
            <NewsList stories={stories} chosen={chosen} today={home.date} words={words} onChoose={setPressed} />
            {shapes && <NewsMap shapes={shapes} stories={stories} chosen={chosen} org={org} words={words} onChoose={setPressed} />}
          </div>
        );
      }}
    </Tile>
  );
}
