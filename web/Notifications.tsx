/* The list behind the bell. The markup comes from docs/design/pages/home-notifications.html. */
import { useEffect, useRef, type RefObject } from "react";
import type { Canopy } from "./api";
import type { Language } from "./language";
import type { Notification } from "./types";
import { useAnswer } from "./useAnswer";
import { useDismiss } from "./useDismiss";

interface Props {
  api: Canopy;
  words: Language;
  /** Already asked by the bell, which shows how many there are */
  answer: { data?: { items: Notification[] }; error?: Error; again: () => void };
  bell: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

export function Notifications({ api, words: { t }, answer, bell, onClose }: Props) {
  const team = useAnswer(() => api.team(), [api]);
  const box = useRef<HTMLElement>(null), x = useRef<HTMLButtonElement>(null);
  const close = () => {
    onClose();
    bell.current?.focus();
  };
  useDismiss(true, [box, bell], (key) => (key ? close() : onClose()));
  useEffect(() => x.current?.focus(), []);
  const nameOf = (id: string) => (id === "canopy" ? "Canopy" : team.data?.items.find((p) => p.id === id)?.name ?? "");
  const ago = (days: number) => (days === 0 ? t("ago.today") : days === 1 ? t("ago.yesterday") : t("ago.days", { count: days }));
  const failed = answer.error ? answer : team.error ? team : null;
  return (
    <section className="drawer" aria-label={t("top.notifications")} ref={box}>
      <div className="hd"><div><h2>{t("top.notifications")}</h2></div><button ref={x} type="button" className="ib" aria-label={t("top.close")} onClick={close}><i className="i i-x" aria-hidden="true" /></button></div>
      {failed && <div className="oops"><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={failed.again}>{t("state.tryAgain")}</button></div>}
      {!failed && team.data && answer.data?.items.map((n) => (
        <article className="nt" key={`${n.who} ${n.object} ${n.days_ago}`}><span className={n.who === "canopy" ? "av d" : "av"}>{nameOf(n.who)[0]}</span><div><b>{nameOf(n.who)}</b> {n.text}<br /><b>{n.object}</b><br /><small>{ago(n.days_ago)}</small></div></article>
      ))}
    </section>
  );
}
