/* The frame around every card of the home page: its size, its name, what it shows while it loads or when it failed,
   and the buttons to arrange it. The markup comes from docs/design/pages/home.html, home-one-card-failed.html and home-move-the-cards.html. */
import { useRef, type DragEvent, type PointerEvent, type ReactNode } from "react";
import type { Canopy } from "./api";
import type { Language } from "./language";
import type { Home, LayoutCard, Org } from "./types";
import type { Answer } from "./useAnswer";

export type CardName = LayoutCard["card"];
export type Size = [columns: number, rows: number];

/** Where a card stands. The home page decides it, the card only hands it to its Tile. */
export interface Place {
  card: CardName;
  title: string;
  size: Size;
  /** Only while a person arranges the cards */
  arrange?: Arrange;
}

export interface Arrange {
  smallest: Size;
  /** The first card cannot move earlier, the last one not later, and one card stays on the page */
  first: boolean;
  last: boolean;
  only: boolean;
  /** Another card is held over this one */
  over: boolean;
  onMove: (by: -1 | 1) => void;
  onNextSize: () => void;
  onRemove: () => void;
  onPull: (size: Size) => void;
  /** The corner is let go at this size */
  onPulled: (size: Size) => void;
  onHold: () => void;
  onOver: () => void;
  onDrop: () => void;
  onLetGo: () => void;
}

/** What every card gets from the home page */
export interface CardProps { api: Canopy; words: Language; home: Home; org: Org; place: Place }

interface Props<T> {
  place: Place;
  words: Language;
  answer: Pick<Answer<T>, "data" | "error" | "loading" | "again">;
  /** One more class name, such as "g" for the green card */
  look?: string;
  /** The line above the content. It is there while the card loads. */
  head?: ReactNode;
  children?: (data: T) => ReactNode;
}

export function Tile<T>({ place, words, answer, look, head, children }: Props<T>) {
  const { card, title, size: [w, h], arrange } = place;
  const drag = arrange && {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData("text/plain", title); // Firefox moves nothing without data
      e.dataTransfer.effectAllowed = "move";
      arrange.onHold();
    },
    onDragOver: (e: DragEvent) => {
      e.preventDefault(); // allows the drop
      arrange.onOver();
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      arrange.onDrop();
    },
    onDragEnd: arrange.onLetGo,
  };
  return (
    <section className={["card tile", `t-${card}`, `w${w}`, `h${h}`, !answer.error && look, arrange?.over && "over"].filter(Boolean).join(" ")} id={`card-${card}`} aria-label={title} aria-busy={answer.loading} {...drag}>
      {arrange && <Controls title={title} arrange={arrange} words={words} />}
      {arrange && <Grip size={place.size} arrange={arrange} />}
      {answer.error ? (
        <Failed place={place} words={words} again={answer.again} />
      ) : (
        <>{head}{answer.data ? children?.(answer.data) : <div className="gh" style={{ flex: 1, gridColumn: "1/-1" }} />}</>
      )}
    </section>
  );
}

const EDGE: Partial<Record<CardName, string>> = { numbers: "0 22px", node: "0 12px" }; // canopy.css leaves these two without a normal edge

function Failed({ place: { card, title, size: [, h] }, words: { t }, again }: { place: Place; words: Language; again: () => void }) {
  const name = <h2 style={{ color: "#1a2019" }}>{title}</h2>, help = <p>{t("home.cardFailed")}</p>;
  const button = <button type="button" className="btn w" onClick={again}>{t("state.tryAgain")}</button>;
  const style = { gridColumn: "1/-1", padding: EDGE[card] };
  return h < 3 ? <div className="hd" style={{ ...style, margin: 0 }}><div>{name}{help}</div>{button}</div> : <div className="oops" style={style}>{name}{help}{button}</div>;
}

function Controls({ title: card, arrange: { first, last, only, onMove, onNextSize, onRemove }, words: { t } }: { title: string; arrange: Arrange; words: Language }) {
  // aria-disabled and not disabled: a button that switches itself off would lose the focus of the keyboard
  return (
    <div className="ctl">
      <button type="button" aria-label={t("home.moveEarlier", { card })} aria-disabled={first} onClick={() => !first && onMove(-1)}><i className="i i-left" aria-hidden="true" /></button>
      <button type="button" aria-label={t("home.moveLater", { card })} aria-disabled={last} onClick={() => !last && onMove(1)}><i className="i i-right" aria-hidden="true" /></button>
      <button type="button" aria-label={t("home.changeSize", { card })} onClick={onNextSize}><i className="i i-size" aria-hidden="true" /></button>
      <button type="button" aria-label={t("home.removeCard", { card })} aria-disabled={only} onClick={() => !only && onRemove()}><i className="i i-x" aria-hidden="true" /></button>
    </div>
  );
}

const MOST = 12; // columns and rows, see .w12 and .h12 in canopy.css

/** The corner a person pulls. The keyboard uses the button "Change size" instead. */
function Grip({ size: [w, h], arrange: { smallest, onPull, onPulled } }: { size: Size; arrange: Arrange }) {
  const pull = useRef<{ x: number; y: number; w: number; h: number; column: number; row: number }>(null);
  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    const tile = e.currentTarget.closest<HTMLElement>(".tile")!, grid = tile.parentElement!, look = getComputedStyle(grid);
    const gap = parseFloat(look.columnGap), column = (grid.clientWidth + gap) / MOST, row = parseFloat(look.gridAutoRows.replace("minmax(", "")) + gap;
    // On a narrow screen canopy.css gives some cards another size than the layout. There the corner changes nothing a person could see, so it stays.
    const steps = (shown: number, wanted: number, step: number) => (Math.abs(shown + gap - wanted * step) < 2 ? step : Infinity);
    pull.current = { x: e.clientX, y: e.clientY, w, h, column: steps(tile.offsetWidth, w, column), row: steps(parseFloat(getComputedStyle(tile).minHeight) || tile.offsetHeight, h, row) }; // a card that grew with its text still has its own rows as min-height
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const sizeAt = (e: PointerEvent, from: NonNullable<typeof pull.current>): Size => {
    const to = (start: number, way: number, least: number) => Math.min(MOST, Math.max(least, start + Math.round(way)));
    return [to(from.w, (e.clientX - from.x) / from.column, smallest[0]), to(from.h, (e.clientY - from.y) / from.row, smallest[1])];
  };
  const onMove = (e: PointerEvent) => { if (pull.current) onPull(sizeAt(e, pull.current)); };
  const onUp = (e: PointerEvent) => {
    if (pull.current) onPulled(e.type === "pointercancel" ? [pull.current.w, pull.current.h] : sizeAt(e, pull.current));
    pull.current = null;
  };
  // Without preventDefault the browser would drag the whole card instead. touchAction does the same for scrolling with a finger.
  return <button type="button" className="grip" tabIndex={-1} aria-hidden="true" style={{ touchAction: "none" }} onMouseDown={(e) => e.preventDefault()} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}><i className="i i-size" aria-hidden="true" /></button>;
}
