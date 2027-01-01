/* What happened this week where the NGO works, as a list and on a map. The markup comes from docs/design/pages/news.html. */
import { useEffect, useRef, useState } from "react";
import type { Canopy } from "./api";
import type { Label, Language } from "./language";
import { loadMap } from "./map";
import { NewsList } from "./NewsList";
import { NewsMap } from "./NewsMap";
import { stay } from "./route";
import { State } from "./State";
import type { News as Story, Org } from "./types";
import { useAnswer, useLast } from "./useAnswer";

const BAR = 90; // px at the lower edge of a phone, under the menu. See .app in canopy.css

interface Only { country?: string; topic?: string }
const fits = (story: Story, { country, topic }: Only) => (!country || story.place.country === country) && (!topic || story.topic === topic);

interface Props { id?: string; api: Canopy; words: Language; today?: string; org?: Org }

export function News({ id, api, words, today, org }: Props) {
  const { t } = words;
  const answer = useAnswer(() => api.news(), [api]), last = useLast(answer.data);
  const [only, setOnly] = useState<Only>({});
  const list = useRef<HTMLElement>(null);
  const stories = today && org ? last?.items : undefined;
  const shown = stories?.filter((n) => fits(n, only)) ?? [];
  const chosen = (shown.find((n) => n.id === id) ?? shown[0])?.id;
  const choose = (story: string) => stay("news", story);
  const show = (next: Only) => {
    setOnly(next);
    if (!stories?.some((n) => n.id === id && fits(n, next))) stay("news"); // the address never names a story that is not on the page
  };
  useEffect(() => {
    if (id && !shown.some((n) => n.id === id)) setOnly({}); // the search can open a story that the choice of a country or a topic hides
  }, [id]);
  useEffect(() => {
    const story = id && list.current?.querySelector(".on"), box = story && story.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight - BAR)) story.scrollIntoView({ block: "center" }); // on a phone the list is below the map
  }, [id, !stories]);
  return (
    <main className="nws">
      {org?.map === null ? null : org ? <MapCard stories={shown} chosen={chosen} org={org} words={words} onChoose={choose} /> : <section className="card nmap" aria-busy="true"><Waiting /></section>}
      <section className="card" ref={list} aria-busy={!stories && !answer.error}>
        <div className="hd">
          <div><h1>{t("menu.news")}</h1></div>
          {stories && org && org.countries.length > 1 && <Choice label={t("criterion.country")} all={t("news.all")} names={org.countries.map((c) => [c.code, c.name])} chosen={only.country} onChoose={(country) => show({ ...only, country })} />}
        </div>
        {answer.error ? <State picture="lantern" title={t("state.error")} help={t("state.errorHelp")} button={t("state.tryAgain")} onPress={answer.again} />
          : !stories || !today ? <div className="li" aria-hidden="true">{[1, 2, 3].map((i) => <div key={i} className="gh" style={{ height: 62 }} />)}</div>
          : (
            <>
              {stories.length > 0 && <Choice label={t("criterion.theme")} all={t("news.all")} names={[...new Set(stories.map((n) => n.topic))].map((name) => [name, t(`news.topic.${name}` as Label)])} chosen={only.topic} onChoose={(topic) => show({ ...only, topic })} below={12} />}
              <NewsList stories={shown} chosen={chosen} today={today} words={words} onChoose={choose} />
            </>
          )}
      </section>
    </main>
  );
}

interface ChoiceProps { label: string; all: string; names: [key: string, name: string][]; chosen?: string; onChoose: (key?: string) => void; below?: number }

const Choice = ({ label, all, names, chosen, onChoose, below }: ChoiceProps) => (
  <div className="cts" role="group" aria-label={label} style={{ marginBottom: below }}>
    <button type="button" aria-pressed={!chosen} onClick={() => onChoose()}>{all}</button>
    {names.map(([key, name]) => <button key={key} type="button" aria-pressed={key === chosen} onClick={() => onChoose(key)}>{name}</button>)}
  </div>
);

/** As tall as the map, so that the list below it on a phone does not jump when the map arrives */
const Waiting = () => <div className="map gh" />;

interface MapProps { stories: Story[]; chosen?: string; org: Org; words: Language; onChoose: (id: string) => void }

/** The shapes come from another address than the stories, so each part is there without the other. */
function MapCard({ stories, chosen, org, words, onChoose }: MapProps) {
  const { t } = words, { data, error, again } = useAnswer(() => loadMap(org.map), [org.map]);
  return (
    <section className="card nmap" aria-busy={!data && !error}>
      {error ? <div className="oops" role="alert" style={{ padding: 12 }}><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={again}>{t("state.tryAgain")}</button></div>
        : data ? <NewsMap showEveryName="tablet" shapes={data} stories={stories} chosen={chosen} org={org} words={words} onChoose={onChoose} />
        : <Waiting />}
    </section>
  );
}
