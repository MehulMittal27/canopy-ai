/* The NGO's own server: connected or not, and what it did this week. The markup comes from docs/design/pages/home.html. */
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function NodeCard({ api, words, place }: CardProps) {
  const { t } = words;
  const answer = useAnswer(() => api.node(), [api]);
  return (
    <Tile place={place} words={words} answer={answer}>
      {({ connected, done_this_week: count }) => (
        <>
          <img src="/scenes/own-server-small.webp" alt="" />
          <div className="nd"><h2>{place.title}</h2><span className={connected ? "on1" : "on1 off"}><i />{t(connected ? "server.connected" : "server.notConnected")}</span><p>{connected ? t("server.done", { count }) : t("server.notConnectedHelp")}</p></div>
          <button type="button" className="go" aria-label={t(connected ? "server.open" : "server.whatIsNeeded")} onClick={() => go("ngo", "server")}><i className="i i-arrow" aria-hidden="true" /></button>
        </>
      )}
    </Tile>
  );
}
