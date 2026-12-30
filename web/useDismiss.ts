import { useEffect, useRef, type RefObject } from "react";

type Box = RefObject<HTMLElement | null>;

/** Closes an open menu on Escape, on a click outside and when the focus moves on. `boxes` are the menu and the button that opens it. */
export function useDismiss(open: boolean, boxes: Box[], close: (key?: "Escape") => void) {
  const latest = useRef({ boxes, close });
  useEffect(() => { latest.current = { boxes, close }; });
  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) => !latest.current.boxes.some((box) => box.current?.contains(target as Node));
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") latest.current.close("Escape"); };
    const onMove = (e: Event) => { if (outside(e.target)) latest.current.close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onMove);
    document.addEventListener("focusin", onMove);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onMove);
      document.removeEventListener("focusin", onMove);
    };
  }, [open]);
}
