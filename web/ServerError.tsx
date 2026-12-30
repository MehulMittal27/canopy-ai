/* The server does not answer. The markup comes from docs/design/pages/funding-error.html. */
import type { Language } from "./language";

export function ServerError({ words: { t }, onAgain }: { words: Language; onAgain: () => void }) {
  return (
    <main className="card">
      <section className="st" role="status">
        <div><img src="/scenes/lantern.webp" alt="" /></div>
        <div><h2>{t("state.error")}</h2><p>{t("state.errorHelp")}</p><button type="button" className="btn" onClick={onAgain}>{t("state.tryAgain")}</button></div>
      </section>
    </main>
  );
}
