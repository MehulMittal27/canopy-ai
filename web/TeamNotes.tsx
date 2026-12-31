import { useState, type SubmitEvent } from "react";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import type { People } from "./types";
import { useAnswer, type Answer } from "./useAnswer";

interface Props { id: string; api: Canopy; words: Language; team: Answer<People>; today: string }

export function TeamNotes({ id, api, words: { t, ago }, team, today }: Props) {
  const notes = useAnswer(() => api.notes(id), [api, id]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const retry = team.error ? team.again : notes.error ? notes.again : undefined;
  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await api.addNote(id, draft.trim());
      setDraft("");
      notes.again();
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };
  return (
    <section className="card">
      <div className="hd"><div><h2>{t("call.notes")}</h2></div></div>
      {retry && <div className="oops" role="alert"><p>{t("home.cardFailed")}</p><button type="button" className="btn w" onClick={retry}>{t("state.tryAgain")}</button></div>}
      {team.data && notes.data?.items.map(({ who, date, text }, i) => {
        const name = team.data?.items.find((p) => p.id === who)?.name ?? who;
        return <article className="nt tn" key={i}><span className="av" aria-hidden="true">{name[0]}</span><div><b>{name}</b><small>, {ago(daysBetween(date, today))}</small><br />{text}</div></article>;
      })}
      {failed && <p role="alert">{t("call.noteFailed")}</p>}
      <form className="addn" onSubmit={add}>
        <input placeholder={t("call.writeNote")} aria-label={t("call.writeNote")} maxLength={2000} value={draft} readOnly={sending} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="btn" aria-disabled={!draft.trim() || sending}>{t("call.addNote")}</button>
      </form>
    </section>
  );
}
