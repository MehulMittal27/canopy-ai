import { useEffect, useMemo, useState } from "react";
import { canopy } from "./api";
import { Applications } from "./Applications";
import { Frame } from "./Frame";
import { Funding } from "./Funding";
import { Home, HomeLoading } from "./Home";
import { LANGS, language, type Lang, type Language } from "./language";
import { LogIn } from "./LogIn";
import { currentSessionStub, logInStub, type Session } from "./logInStub";
import { News } from "./News";
import { OneCall } from "./OneCall";
import { go, idOf, LOG_IN, pageOf, usePath } from "./route";
import { ServerError } from "./ServerError";
import { useAnswer, useLast } from "./useAnswer";
import { useKept } from "./useKept";
import { useLayout } from "./useLayout";

const HOST = import.meta.env.VITE_API ?? "";

const browserLang = () => navigator.languages.map((name) => name.slice(0, 2) as Lang).find((name) => LANGS.includes(name)) ?? "en";

export function App() {
  const [session, setSession] = useState(currentSessionStub);
  const [lang, setLang] = useKept("canopy.language", LANGS, browserLang());
  const path = usePath(), words = useMemo(() => language(lang), [lang]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  if (session && path !== LOG_IN) return <Inside session={session} words={words} path={path} onLang={setLang} />;
  const logIn = () => {
    setSession(logInStub());
    if (path === LOG_IN) go("home");
  };
  return <LogIn words={words} onLogIn={logIn} />;
}

interface Props { session: Session; words: Language; path: string; onLang: (lang: Lang) => void }

/** Everything after the log in: the chosen NGO, and the page inside the frame */
function Inside({ session, words, path, onLang }: Props) {
  const { t, lang } = words, page = pageOf(path);
  const [org, setOrg] = useKept("canopy.org", session.orgs, session.orgs[0] ?? "");
  const [round, setRound] = useState(0); // one more after "Try again": then every part of the page asks again
  const askAs = (id: string) => canopy({ host: HOST, org: id, lang, token: session.token });
  const api = useMemo(() => askAs(org), [session, org, lang, round]);
  const { data, error } = useAnswer(() => Promise.all(session.orgs.map((id) => askAs(id).org())), [session, lang, round]);
  const orgs = useLast(data) ?? [], chosen = orgs.find((o) => o.id === org);
  const answer = useAnswer(async () => ({ of: org, ...(await api.home()) }), [api]);
  const last = useLast(answer.data), home = last?.of === org ? last : undefined; // never the home page of the NGO before
  const layout = useLayout(api, org, home?.layout);
  const [arranging, setArranging] = useState(false);
  useEffect(() => setArranging(false), [page, org]);
  const switchTo = (id: string) => {
    setOrg(id);
    go(page); // an opened call belongs to the NGO before
  };
  useEffect(() => { document.title = `Canopy: ${t(`menu.${page}`)}`; }, [t, page]);
  const content = () => {
    if (error ?? answer.error) return <ServerError words={words} onAgain={() => setRound(round + 1)} />;
    if (page === "home") return home && chosen ? <Home key={org} api={api} words={words} home={home} org={chosen} layout={layout} arranging={arranging} /> : <HomeLoading words={words} />;
    if (page === "funding") {
      const id = idOf(path);
      if (id) return <OneCall key={`${org}/${id}`} id={id} api={api} words={words} home={home} org={chosen} />;
      return <Funding key={org} api={api} words={words} today={home?.date} org={chosen} />;
    }
    if (page === "news") return <News key={org} id={idOf(path)} api={api} words={words} today={home?.date} org={chosen} />;
    if (page === "applications") return <Applications key={org} api={api} words={words} today={home?.date} />;
    return <main className="stack"><h1 className="pt">{t(`menu.${page}`)}</h1></main>;
  };
  return (
    <Frame api={api} words={words} page={page} orgs={orgs} org={org} home={home} arranging={arranging} onArrange={() => setArranging(!arranging)} onOrg={switchTo} onLang={onLang}>
      {content()}
    </Frame>
  );
}
