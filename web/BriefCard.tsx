/* "Good morning": the morning brief and the picture of the NGO. The markup comes from docs/design/pages/home.html and home-lake.html. */
import type { Label } from "./language";
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import type { BriefLine } from "./types";

const ICONS: Record<BriefLine["kind"], string> = { call: "i-leaf", news: "i-news", rule: "i-rules" };
const open = ({ ref }: BriefLine) => go(ref.type === "call" ? "funding" : "news", ref.id);

/* Words between ** are bold. A number stays on one line with the word after it. */
const bold = (text: string) => text.replace(/(\d) /g, "$1\u00a0").split("**").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

export function BriefCard({ words, home, org, place }: CardProps) {
  const { t, date } = words, hour = new Date().getHours(), light = hour >= 5 && hour < 17;
  const best = home.brief.find((line) => line.kind === "call");
  return (
    <Tile place={place} words={words} answer={{ data: home, loading: false, again: () => {} }}>
      {() => (
        <>
          <div className="br">
            <p className="date">{date(home.date, { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1>{t(light ? "home.morning" : "home.evening", { name: home.person.name })}</h1>
            {home.first_day ? <p className="bl">{t("home.firstDay", { time: org.ready_at })}</p> : (
              <>
                <ul className="bl">
                  {home.brief.map((line) => (
                    <li key={line.text}><button type="button" onClick={() => open(line)}><span className="ic"><i className={`i ${ICONS[line.kind]}`} aria-hidden="true" /></span><span className="tx">{bold(line.text)}</span></button></li>
                  ))}
                </ul>
                <div className="cta">{best && <button type="button" className="btn" onClick={() => open(best)}>{t("home.openBest")}<i className="i i-up" aria-hidden="true" /></button>}</div>
              </>
            )}
          </div>
          <Picture name={home.picture} light={light} t={t} />
        </>
      )}
    </Tile>
  );
}

const CUT_OUT = ["village", "savanna", "mountains"]; // these stand free on the white card, the others fill their side

function Picture({ name, light, t }: { name: string; light: boolean; t: CardProps["words"]["t"] }) {
  const scene = name === "lake" ? (light ? "lake-morning" : "lake-evening") : name;
  if (scene.includes("/")) return <div className="pic"><img src={scene} alt={t("ngo.pictureNames.own")} /></div>;
  return <div className={CUT_OUT.includes(scene) ? "pic bk" : "pic"}><img src={`/scenes/${scene}.webp`} alt={t(`picture.${scene}` as Label)} /></div>;
}
