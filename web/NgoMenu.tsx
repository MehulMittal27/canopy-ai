/* The name of the NGO, and the menu to switch to another one. The markup comes from docs/design/pages/home-ngo-menu.html.
   On a phone the language switch is in this menu. */
import { useRef, useState } from "react";
import type { Lang, Language } from "./language";
import { LanguageSwitch } from "./LanguageSwitch";
import { goToStep } from "./route";
import type { Org } from "./types";
import { useDismiss } from "./useDismiss";

interface Props { words: Language; orgs: Org[]; org: string; onOrg: (id: string) => void; onLang: (lang: Lang) => void }

export function NgoMenu({ words, orgs, org, onOrg, onLang }: Props) {
  const { t } = words, chosen = orgs.find((o) => o.id === org);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  useDismiss(open, [box], (key) => (key ? close() : setOpen(false)));
  return (
    <div className="ngo" ref={box}>
      {chosen && (
        <button ref={button} type="button" className="ngb" aria-expanded={open} aria-label={`${t("top.switchNgo")}: ${chosen.name}`} onClick={() => setOpen(!open)}>
          <b className="sq">{chosen.short}</b>
          <span className="nm"><b>{chosen.name}</b><small>{chosen.field}</small></span>
          <i className="i i-down" aria-hidden="true" />
        </button>
      )}
      {open && (
        <div className="menu">
          {orgs.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === org} onClick={() => { onOrg(o.id); close(); }}><b className="sq">{o.short}</b><span className="nm"><b>{o.name}</b><small>{o.field}</small></span></button>
          ))}
          <button type="button" onClick={() => goToStep(1)}><b className="sq w"><i className="i i-plus" aria-hidden="true" /></b><span className="nm"><b>{t("top.addNgo")}</b></span></button>
          <LanguageSwitch words={words} onLang={onLang} />
        </div>
      )}
    </div>
  );
}
