/* The home page: the cards of the person in their order and size, and the buttons to arrange them.
   The markup comes from docs/design/pages/home.html and home-move-the-cards.html. */
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Canopy } from "./api";
import { CARDS, FIRST_DAY_CARDS } from "./cards";
import type { Language } from "./language";
import { Tile, type CardName, type Place, type Size } from "./Tile";
import type { Home as HomeAnswer, LayoutCard, Org } from "./types";
import type { Layout } from "./useLayout";

const PHONE = "(max-width: 760px)"; // canopy.css hides the button "Done" of the top bar there
const NAMES = Object.keys(CARDS) as CardName[];

interface Props { api: Canopy; words: Language; home: HomeAnswer; org: Org; layout: Layout; arranging: boolean; onDone: () => void }

export function Home({ api, words, home, org, layout, arranging, onDone }: Props) {
  const { t } = words, { cards, change, reset, tryAgain } = layout;
  const [held, setHeld] = useState<CardName>(), [over, setOver] = useState<CardName>();
  const [pulled, setPulled] = useState<LayoutCard>(); // the new size while a person still holds the corner
  const page = useRef<HTMLElement>(null);
  const choices = home.first_day ? FIRST_DAY_CARDS : CARDS;
  const away = NAMES.filter((name) => !cards.some((c) => c.card === name));

  /* The pressed button is gone after these changes. The keyboard goes on at the card that is now in its place. */
  const changeAndGoOn = (next: LayoutCard[], card: CardName, button: string) => {
    flushSync(() => change(next));
    page.current?.querySelector<HTMLElement>(`#card-${card} .ctl ${button}`)?.focus();
  };
  const move = (card: LayoutCard, to: number) => change(cards.filter((c) => c !== card).toSpliced(to, 0, card));
  const resize = (card: LayoutCard, [w, h]: Size) => change(cards.map((c) => (c === card ? { ...c, w, h } : c)));
  const nextSize = (card: LayoutCard) => {
    const { sizes } = choices[card.card];
    resize(card, sizes[(sizes.findIndex(([w, h]) => w === card.w && h === card.h) + 1) % sizes.length]);
  };
  const remove = (card: LayoutCard) => {
    const next = cards.filter((c) => c !== card);
    changeAndGoOn(next, next[Math.min(cards.indexOf(card), next.length - 1)].card, "button:last-child");
  };
  const add = (card: CardName) => {
    const [w, h] = choices[card].sizes[0];
    changeAndGoOn([...cards, { card, w, h }], card, "button");
  };
  const letGo = () => {
    setHeld(undefined);
    setOver(undefined);
  };

  const placeOf = (card: LayoutCard, i: number): Place => {
    const { title, smallest } = choices[card.card], now = pulled?.card === card.card ? pulled : card;
    return {
      card: card.card,
      title: t(title),
      size: [now.w, now.h],
      arrange: arranging ? {
        smallest,
        first: i === 0,
        last: i === cards.length - 1,
        only: cards.length === 1,
        over: over === card.card && held !== card.card,
        onMove: (by) => move(card, i + by),
        onNextSize: () => nextSize(card),
        onRemove: () => remove(card),
        onPull: ([w, h]) => setPulled({ ...card, w, h }),
        onPulled: ([w, h]) => {
          setPulled(undefined);
          if (w !== card.w || h !== card.h) resize(card, [w, h]);
        },
        onHold: () => setHeld(card.card),
        onOver: () => setOver(card.card),
        onDrop: () => {
          const dropped = cards.find((c) => c.card === held);
          if (dropped && dropped !== card) move(dropped, i);
          letGo();
        },
        onLetGo: letGo,
      } : undefined,
    };
  };

  return (
    <>
      {(arranging || tryAgain) && (
        <div className="tray">
          <b role="status">{t(tryAgain ? "state.errorHelp" : "home.arrangeHelp")}</b>
          {tryAgain && <button type="button" className="btn w" onClick={tryAgain}>{t("state.tryAgain")}</button>}
          {arranging && away.map((name) => <button key={name} type="button" className="btn w" aria-label={t("home.addCard", { card: t(choices[name].title) })} onClick={() => add(name)}><i className="i i-plus" aria-hidden="true" />{t(choices[name].title)}</button>)}
          {arranging && <button type="button" className="btn w" style={{ marginLeft: "auto" }} onClick={reset}>{t("home.reset")}</button>}
          {arranging && window.matchMedia(PHONE).matches && <button type="button" className="btn" onClick={onDone}>{t("home.done")}</button>}
        </div>
      )}
      <main className={arranging ? "grid arr" : "grid"} ref={page} onDragOver={(e) => { if (e.target === e.currentTarget) setOver(undefined); }}>
        {cards.map((card, i) => {
          const { Card } = choices[card.card];
          return <Card key={card.card} api={api} words={words} home={home} org={org} place={placeOf(card, i)} />;
        })}
      </main>
    </>
  );
}

/** The empty cards until the API says how this person arranged them */
export function HomeLoading({ words }: { words: Language }) {
  return (
    <main className="grid">
      {NAMES.map((card) => <Tile key={card} place={{ card, title: words.t(CARDS[card].title), size: CARDS[card].sizes[0] }} words={words} answer={{ loading: true, again: () => {} }} />)}
    </main>
  );
}
