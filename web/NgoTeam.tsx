/* The people of the NGO, and who was invited. The markup comes from docs/design/pages/our-ngo-team.html. */
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { flushSync } from "react-dom";
import { Asked, type TabProps } from "./OurNgo";
import { useAnswer } from "./useAnswer";

const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/; // as in api/models.py

export function NgoTeam({ api, words }: TabProps) {
  const { t } = words;
  const answer = useAnswer(() => Promise.all([api.team(), api.invitations()]), [api]);
  const added = useRef<string>(undefined);
  useEffect(() => {
    if (added.current) document.getElementById(`invited-${added.current}`)?.focus();
    added.current = undefined;
  }, [answer.data]);
  const invite = async (address: string) => {
    added.current = (await api.invite(address)).email;
    answer.again();
  };
  return (
    <Asked answer={answer} words={words}>
      {([team, invitations]) => (
        <>
          {team.items.map(({ id, name, role }) => <div key={id} className="sr s4"><span className="av" aria-hidden="true">{name[0]}</span><div><h3>{name}</h3></div><span className="mut">{t(`ngo.${role}`)}</span><span /></div>)}
          {invitations.items.map(({ email }) => <div key={email} id={`invited-${email}`} className="sr s4" tabIndex={-1}><span className="av" aria-hidden="true">{email[0].toUpperCase()}</span><div><h3 style={{ overflowWrap: "anywhere" }}>{email}</h3></div><span className="mut">{t("ngo.invited")}</span><span /></div>)}
          <Invite words={words} onInvite={invite} />
        </>
      )}
    </Asked>
  );
}

function Invite({ words: { t }, onInvite }: Pick<TabProps, "words"> & { onInvite: (address: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [state, setState] = useState<"saving" | "failed" | "wrong">();
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    flushSync(() => { setOpen(false); setAddress(""); setState(undefined); });
    button.current?.focus();
  };
  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === "saving" || !address.trim()) return;
    if (!ADDRESS.test(address.trim())) return setState("wrong");
    setState("saving");
    try {
      await onInvite(address.trim());
    } catch {
      return setState("failed");
    }
    close();
  };
  const head = <div><h3>{t("ngo.invite")}</h3><p>{t("ngo.inviteHelp")}</p></div>;
  if (!open) return <div className="sr">{head}<div><button ref={button} type="button" className="btn" onClick={() => setOpen(true)}><i className="i i-plus" aria-hidden="true" />{t("ngo.invite")}</button></div></div>;
  return (
    <form className="sr" noValidate onSubmit={save} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      {head}
      <div>
        <div className="addn" style={{ marginTop: 0 }}><input type="email" autoFocus maxLength={254} placeholder={t("login.email")} aria-label={t("login.email")} aria-invalid={state === "wrong"} value={address} onChange={(e) => setAddress(e.target.value)} /></div>
        {(state === "wrong" || state === "failed") && <p role="alert" style={{ marginTop: 10 }}>{t(state === "wrong" ? "ngo.emailWrong" : "ngo.saveFailed")}</p>}
        <div className="cta" style={{ marginTop: 14 }}>
          <button type="submit" className="btn" aria-disabled={state === "saving" || !address.trim()}>{t("ngo.save")}</button>
          <button type="button" className="btn w" onClick={close}>{t("ngo.cancel")}</button>
        </div>
      </div>
    </form>
  );
}
