/* The log in page. The markup comes from docs/design/pages/log-in.html.
   Only the look is real. What happens on "Log in" is the stub in logInStub.ts. */
import { useEffect } from "react";
import type { Language } from "./language";
import { goToStep } from "./route";

interface Props { words: Language; demo: boolean; onLogIn: () => void }

export function LogIn({ words, demo, onLogIn }: Props) {
  const { t, lang } = words;
  useEffect(() => { document.title = `Canopy: ${t("login.button")}`; }, [t]);
  return (
    <div className="c app bare" lang={lang}>
      <main className="split">
        <form className="sp-l" onSubmit={(e) => { e.preventDefault(); onLogIn(); }}>
          <span className="lk0"><img src="/logo/canopy-name.svg" alt="Canopy" width="176" /></span>
          <h1>{t("login.title")}</h1>
          <p className="mut" style={{ marginBottom: 10 }}>{t("login.help")}</p>
          {demo && <small className="mut">{t("login.demo")}</small>}
          <label className="in"><i className="i i-mail" aria-hidden="true" /><input type="email" autoComplete="username" placeholder={t("login.email")} aria-label={t("login.email")} /></label>
          <label className="in"><i className="i i-lock" aria-hidden="true" /><input type="password" autoComplete="current-password" placeholder={t("login.password")} aria-label={t("login.password")} /></label>
          <button type="submit" className="btn lg">{t("login.button")}</button>
          <button type="button" className="btn w lg" onClick={() => goToStep(1)}>{t("login.newHere")}</button>
          <button type="button" className="lk" disabled>{t("login.forgot")}</button>
        </form>
        <div className="sp-r"><img src="/scenes/village-animals.webp" alt={t("picture.village-animals")} /></div>
      </main>
    </div>
  );
}
