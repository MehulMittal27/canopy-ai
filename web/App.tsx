import { useEffect, useMemo, useState } from "react";
import { canopy } from "./api";
import { Applications } from "./Applications";
import { FirstQuestions } from "./FirstQuestions";
import { Frame } from "./Frame";
import { Funding } from "./Funding";
import { Home, HomeLoading } from "./Home";
import { LANGS, language, type Lang, type Language } from "./language";
import { Landing } from "./Landing";
import { LogIn } from "./LogIn";
import { currentSessionStub, joinStub, leaveStub, logInStub, type Session } from "./logInStub";
import { News } from "./News";
import { OneCall } from "./OneCall";
import { OurNgo } from "./OurNgo";
import { go, idOf, LOG_IN, pageOf, stepOf, usePath } from "./route";
import { ServerError } from "./ServerError";
import { useAnswer, useLast } from "./useAnswer";
import { useKept } from "./useKept";
import { useLayout } from "./useLayout";

const DEMO = import.meta.env.VITE_DEMO === "true";
const HOST = import.meta.env.VITE_API ?? "";

const browserLang = () => navigator.languages.map((name) => name.slice(0, 2) as Lang).find((name) => LANGS.includes(name)) ?? "en";

export function App() {
  const [session, setSession] = useState(currentSessionStub);
  const [lang, setLang] = useKept("canopy.language", LANGS, browserLang());
  const [org, setOrg] = useKept("canopy.org", session?.orgs ?? [], session?.orgs[0] ?? "");
  const path = usePath(), step = stepOf(path), words = useMemo(() => language(lang), [lang]);
  const inQuestions = step !== undefined;
  const forget = (gone: string) => {
    if (!leaveStub(gone)) return;
    const next = currentSessionStub() ?? (DEMO ? logInStub() : undefined);
    setSession(next);
    if (DEMO && (gone === org || inQuestions)) {
      if (next) setOrg(next.orgs[0]);
      go("home", undefined, true);
    }
  };
  const api = useMemo(() => canopy({ host: HOST, org, lang, token: session?.token, onGone: forget }), [session, org, lang, inQuestions]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const ready = (created: string) => {
    setSession(currentSessionStub());
    setOrg(created);
    go("home");
  };
  const logIn = (example?: string) => {
    setSession(logInStub());
    if (example) setOrg(example);
    if (example || path === LOG_IN) go("home");
  };
  const page = step
    ? <FirstQuestions step={step} api={api} words={words} loggedIn={!!session} onCreated={joinStub} onReady={ready} />
    : session && path !== LOG_IN
      ? <Inside key={session.orgs.join(",")} session={session} org={org} words={words} path={path} onLang={setLang} onOrg={setOrg} onGone={forget} />
      : path === "/"
        ? <Landing words={words} host={HOST} onLang={setLang} onLook={DEMO ? logIn : undefined} />
        : <LogIn words={words} demo={DEMO} onLogIn={logIn} />;
  if (!DEMO) return page;
  return (
    <div className="c demo" lang={lang}>
      {page}
      <footer className="foot"><span>{words.t("demo")}</span></footer>
    </div>
  );
}

interface Props {
  session: Session;
  org: string;
  words: Language;
  path: string;
  onLang: (lang: Lang) => void;
  onOrg: (id: string) => void;
  /** The API does not know this NGO of the person */
  onGone: (id: string) => void;
}

/** Everything after the log in: the chosen NGO, and the page inside the frame */
function Inside({ session, org, words, path, onLang, onOrg, onGone }: Props) {
  const { t, lang } = words, page = pageOf(path);
  const [round, setRound] = useState(0); // one more after "Try again": then every part of the page asks again
  const [changes, setChanges] = useState(0); // one more after every saved change under "Our NGO": then the frame and the home page ask again, and the open tab stays
  const askAs = (id: string) => canopy({ host: HOST, org: id, lang, token: session.token, onGone });
  const api = useMemo(() => askAs(org), [session, org, lang, round]);
  const { data, error } = useAnswer(() => Promise.all(session.orgs.map((id) => askAs(id).org())), [session, lang, round, changes]);
  const orgs = useLast(data) ?? [], chosen = orgs.find((o) => o.id === org);
  const answer = useAnswer(async () => ({ of: org, ...(await api.home()) }), [api, changes]);
  const last = useLast(answer.data), home = last?.of === org ? last : undefined; // never the home page of the NGO before
  const layout = useLayout(api, org, home?.layout);
  const [arranging, setArranging] = useState(false);
  useEffect(() => { if (page !== "home") setArranging(false); }, [page]);
  const switchTo = (id: string) => {
    onOrg(id);
    setArranging(false);
    go(page, page === "ngo" ? idOf(path) : undefined); // an opened call belongs to the NGO before, but every NGO has the same tabs
  };
  const arrange = () => {
    setArranging(true);
    go("home");
  };
  useEffect(() => { document.title = `Canopy: ${t(`menu.${page}`)}`; }, [t, page]);
  const content = () => {
    if (error ?? answer.error) return <ServerError words={words} onAgain={() => setRound(round + 1)} />;
    if (page === "home") return home && chosen ? <Home key={org} api={api} words={words} home={home} org={chosen} layout={layout} arranging={arranging} onDone={() => setArranging(false)} /> : <HomeLoading words={words} />;
    if (page === "funding") {
      const id = idOf(path);
      if (id) return <OneCall key={`${org}/${id}`} id={id} api={api} words={words} home={home} org={chosen} />;
      return <Funding key={org} api={api} words={words} today={home?.date} org={chosen} />;
    }
    if (page === "news") return <News key={org} id={idOf(path)} api={api} words={words} today={home?.date} org={chosen} />;
    if (page === "applications") return <Applications key={org} api={api} words={words} today={home?.date} />;
    return <OurNgo key={org} tab={idOf(path)} api={api} words={words} org={chosen} onChange={() => setChanges((n) => n + 1)} onLang={onLang} onArrange={arrange} />;
  };
  return (
    <Frame api={api} words={words} page={page} orgs={orgs} org={org} home={home} changes={changes} arranging={arranging} onArrange={() => setArranging(!arranging)} onOrg={switchTo} onLang={onLang}>
      {content()}
    </Frame>
  );
}
