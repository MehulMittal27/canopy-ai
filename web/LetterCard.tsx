/* The letter that goes out on Friday. The markup comes from docs/design/pages/home.html. */
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function LetterCard({ api, words, place }: CardProps) {
  const { t, date } = words;
  const answer = useAnswer(() => api.letter(), [api]), letter = answer.data;
  const state = letter && (letter.state === "sent" ? t("letter.sent", { readers: letter.for }) : t("letter.draft", { date: date(letter.send_on, { weekday: "long", day: "numeric", month: "long" }) }));
  return (
    <Tile place={place} words={words} answer={answer} head={<><img className="dv" src="/scenes/dove-4.webp" alt="" /><div className="hd"><div><h2>{place.title}</h2>{state && <p role="status">{state}</p>}</div></div></>}>
      {({ id, state: now, points }) => (
        <>
          <div className="sheet"><ul>{points.map((point) => <li key={point}><span>{point}</span></li>)}</ul></div>
          {now === "draft" && (
            <div className="cta">
              <button type="button" className="btn w" disabled>{t("letter.change")}</button>
              <button type="button" className="btn" disabled={answer.changing} onClick={() => answer.change(api.sendLetter(id))}>{t("letter.send")}<i className="i i-send" aria-hidden="true" /></button>
            </div>
          )}
        </>
      )}
    </Tile>
  );
}
