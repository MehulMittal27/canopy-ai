import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { Canopy } from "./api";
import { daysBetween, type Language } from "./language";
import type { CallDetail, Home, Person } from "./types";

interface Props { call: CallDetail; words: Language; api: Canopy; home: Home; team?: Person[] }

export function CallActions({ call, words, api, home, team }: Props) {
  const { t, lang } = words;
  const [step, setStep] = useState(call.step);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState<Person[]>();
  const [notice, setNotice] = useState<"saved" | "failed" | string[]>();
  const saveButton = useRef<HTMLButtonElement>(null), shareButton = useRef<HTMLButtonElement>(null);
  const colleagues = team?.filter((p) => p.id !== home.person.id);
  useLayoutEffect(() => {
    if (!sharing) return;
    const behind = document.querySelectorAll<HTMLElement>(".app > .rail, .app > .body");
    behind.forEach((box) => { box.inert = true; });
    return () => {
      behind.forEach((box) => { box.inert = false; });
      shareButton.current?.focus();
    };
  }, [sharing]);
  // As in the funding list, letting go must never erase work already under way.
  const locked = saving || (!!step && step !== "deciding");
  const save = async () => {
    if (locked) return;
    setSaving(true);
    setNotice(undefined);
    try {
      const updated = await api.setStep(call.id, step ? null : "deciding");
      setStep(updated.step);
      if (updated.step) setNotice("saved");
    } catch {
      setNotice("failed");
    } finally {
      setSaving(false);
    }
  };
  const dismiss = () => {
    setNotice(undefined);
    (Array.isArray(notice) ? shareButton : saveButton).current?.focus();
  };
  const close = (names?: string[]) => {
    setSharing(undefined);
    if (names) setNotice(names);
  };
  return (
    <>
      <section className="card g">
        <span className="big" style={{ fontSize: 72, display: "block" }}>{call.deadline ? daysBetween(home.date, call.deadline) : "∞"}</span>
        <b>{t(call.deadline ? "calls.daysLeft" : "calls.anyTimeLong")}</b>
        <div className="cta" style={{ marginTop: 18 }}>
          <button ref={saveButton} type="button" className="btn w" aria-pressed={!!step} aria-disabled={locked} onClick={save}><i className="i i-mark" aria-hidden="true" />{t(step ? "call.saved" : "call.save")}</button>
          <button ref={shareButton} type="button" className="btn" disabled={!colleagues?.length || saving} onClick={() => { setNotice(undefined); setSharing(colleagues); }}><i className="i i-share" aria-hidden="true" />{t("call.share")}</button>
        </div>
      </section>
      {sharing && createPortal(<Share call={call} api={api} words={words} colleagues={sharing} onClose={close} />, document.querySelector(".app")!)}
      {notice && createPortal(
        <div className="toast" role="status">
          <span>{Array.isArray(notice) ? t("share.sent", { name: new Intl.ListFormat(lang).format(notice) })
            : notice === "failed" ? t("call.saveFailed") : t(call.deadline ? "call.savedHelp" : "call.noDeadline")}</span>
          <button type="button" className="btn w" autoFocus onClick={dismiss} onKeyDown={(e) => { if (e.key === "Escape") dismiss(); }}>{t("call.ok")}</button>
        </div>, document.querySelector(".app")!
      )}
    </>
  );
}

interface ShareProps { call: CallDetail; api: Canopy; words: Language; colleagues: Person[]; onClose: (names?: string[]) => void }

function Share({ call, api, words: { t }, colleagues, onClose }: ShareProps) {
  const [to, setTo] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const first = useRef<HTMLButtonElement>(null), cancel = useRef<HTMLButtonElement>(null);
  const everyone = to.length === colleagues.length;
  const toggle = (id: string) => setTo(to.includes(id) ? to.filter((other) => other !== id) : [...to, id]);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !sending) onClose();
    if (e.key !== "Tab") return;
    if (e.target === (e.shiftKey ? first : cancel).current) {
      e.preventDefault();
      (e.shiftKey ? cancel : first).current?.focus();
    }
  };
  const send = async () => {
    if (sending || !to.length) return;
    setSending(true);
    setFailed(false);
    try {
      const { sent_to } = await api.share(call.id, to, note.trim());
      onClose(colleagues.filter((p) => sent_to.includes(p.id)).map((p) => p.name));
    } catch {
      setFailed(true);
      setSending(false);
    }
  };
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget && !sending) onClose(); }}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="sh" onKeyDown={keys}>
        <h2 id="sh">{t("share.title")}</h2>
        <p className="mut">{call.title}</p>
        <div className="who" role="group" aria-label={t("share.title")}>
          {colleagues.map(({ id, name }, i) => (
            <button key={id} type="button" ref={i === 0 ? first : undefined} autoFocus={i === 0} aria-pressed={to.includes(id)} aria-disabled={sending} onClick={() => !sending && toggle(id)}><span className="av" aria-hidden="true">{name[0]}</span>{name}</button>
          ))}
          <button type="button" aria-pressed={everyone} aria-disabled={sending} onClick={() => !sending && setTo(everyone ? [] : colleagues.map((p) => p.id))}><span className="av" aria-hidden="true">+</span>{t("share.everyone")}</button>
        </div>
        <label style={{ fontWeight: 600 }}>{t("share.note")}<textarea rows={3} placeholder={t("share.noteHelp")} value={note} readOnly={sending} onChange={(e) => setNote(e.target.value)} /></label>
        {failed && <p role="alert">{t("share.failed")}</p>}
        <div className="cta">
          <button type="button" className="btn" aria-disabled={!to.length || sending} onClick={send}>{t("share.send")}</button>
          <button ref={cancel} type="button" className="btn w" aria-disabled={sending} onClick={() => !sending && onClose()}>{t("share.cancel")}</button>
        </div>
      </div>
    </div>
  );
}
