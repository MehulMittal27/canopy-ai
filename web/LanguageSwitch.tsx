import { LANGS, ownName, type Lang, type Language } from "./language";

export function LanguageSwitch({ words: { t, lang }, onLang }: { words: Language; onLang: (lang: Lang) => void }) {
  return (
    <div className="seg" role="group" aria-label={t("top.language")}>
      {LANGS.map((l) => <button key={l} type="button" aria-pressed={l === lang} aria-label={ownName(l)} onClick={() => onLang(l)}>{l.toUpperCase()}</button>)}
    </div>
  );
}
