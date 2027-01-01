import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { canopy } from "./api";
import { daysBetween, type Label, type Lang, type Language } from "./language";
import { LanguageSwitch } from "./LanguageSwitch";
import { CRITERIA, Leaves } from "./Leaves";
import { loadMap } from "./map";
import { NewsMap } from "./NewsMap";
import { answersOf } from "./NgoCriteria";
import { Passages, RATING_ICONS } from "./OneCall";
import { FIRST_QUESTIONS, LOG_IN } from "./route";
import type { Passage } from "./types";
import { useAnswer, useLast } from "./useAnswer";

const EXAMPLES = [
  { name: "schools", icon: "book", id: "lake-schools" },
  { name: "animals", icon: "paw", id: "savanna-vets" },
  { name: "water", icon: "drop", id: "mountain-water" },
] as const;
const CAUSES = ["education", "health", "animals", "water", "climate", "food", "women", "refugees", "culture", "nature", "disability", "yours"] as const;
const QUESTIONS = ["today", "topic", "country", "languages", "start", "trust"] as const;
type Example = typeof EXAMPLES[number];
type Criterion = Passage["criterion"];

// A switch replaces the whole example together, including the passages of the call in the morning brief.
async function readExample(host: string, example: Example, lang: Lang) {
  const api = canopy({ host, org: example.id, lang, readOnlyExample: true });
  const [org, home, news] = await Promise.all([api.org(), api.home(), api.news()]);
  const best = home.brief.find((line) => line.kind === "call");
  if (!best) throw new Error("The example has no call in its morning brief.");
  const [call, shapes] = await Promise.all([api.call(best.ref.id), loadMap(org.map)]);
  return { example, org, home, call, shapes, stories: news.items.slice(0, 4) };
}

type Sample = Awaited<ReturnType<typeof readExample>>;
interface Props { words: Language; host: string; onLang: (lang: Lang) => void; onLook?: (org: string) => void }

export function Landing({ words, host, onLang, onLook }: Props) {
  const { t, lang } = words;
  const [example, choose] = useState<Example>(EXAMPLES[1]);
  const answer = useAnswer(() => readExample(host, example, lang), [host, example, lang]);
  const last = useLast(answer.data), sample = answer.error ? undefined : last;
  const shown = sample?.example ?? example;
  const title = t("landing.hero.title").replace("\n", " ");
  useEffect(() => { document.title = `Canopy: ${title}`; }, [title]);
  const inside = onLook ? {
    href: "/",
    onClick: (event: MouseEvent) => { event.preventDefault(); onLook(example.id); },
  } : { href: LOG_IN };
  const switcher = (
    <div className="sw" role="group" aria-label={t("landing.example.label")}>
      {EXAMPLES.map((item) => (
        <button key={item.id} type="button" aria-pressed={item === example} onClick={() => choose(item)}>
          <i className={`i i-${item.icon}`} aria-hidden="true" />{t(`landing.example.names.${item.name}`)}
        </button>
      ))}
    </div>
  );
  const waiting = answer.error
    ? <button type="button" className="btn w" onClick={answer.again}>{t("state.tryAgain")}</button>
    : <span role="status">{t("state.loading")}</span>;
  const preview = sample ? <CallPreview sample={sample} words={words} /> : waiting;
  return (
    <main className="c site" lang={lang} id="top" aria-busy={answer.loading}>
      <meta name="description" content={t("landing.hero.text")} />
      <section className="h0">
        <Lake time="morning" alt={t("landing.hero.pictureAlt")} />
        {[4, 2, 3, 1].map((bird, i) => <div key={bird} className={`fb b${i + 1}`} aria-hidden="true"><img src={`/scenes/dove-${bird}.webp`} alt="" /></div>)}
        <header className="bar0">
          <a className="lk0" href="#top" aria-label="Canopy"><img src="/logo/canopy-name.svg" alt="Canopy" width="162" /></a>
          <nav aria-label={t("landing.nav.label")}>
            <a href="#morning">{t("landing.nav.how")}</a><a href="#yours">{t("landing.nav.yours")}</a>
            <a href="#fence">{t("landing.nav.data")}</a><a href="#questions">{t("landing.nav.questions")}</a>
          </nav>
          <LanguageSwitch words={words} onLang={onLang} />
          <a className="btn" href={LOG_IN} aria-label={t("login.button")}><i className="i i-user" aria-hidden="true" /><span className="tx0">{t("login.button")}</span></a>
        </header>
        <div className="h0c">
          <h1>{title}</h1><p>{t("landing.hero.text")}</p>
          <div className="cta">
            <a className="btn lg" href={FIRST_QUESTIONS}>{t("landing.hero.join")}<i className="i i-arrow" aria-hidden="true" /></a>
            <a className="btn w lg" {...inside}>{t("landing.hero.look")}</a>
          </div>
        </div>
        <a className="tag dn seat0" href={FIRST_QUESTIONS}>{t("landing.hero.seat")}</a>
        <div className="mini"><p className="exl">{t("landing.example.label")}</p>{switcher}{preview}</div>
      </section>
      <section className="s1 any">
        <div><h2>{t("landing.any.title")}</h2><p>{t("landing.any.text")}</p></div>
        <ul>{CAUSES.map((cause) => <li key={cause} className={cause === "yours" ? "me" : undefined}>{t(`landing.any.causes.${cause}`)}</li>)}</ul>
      </section>
      <section className="s1" id="morning">
        <h2>{t("landing.morning.title")}</h2>
        <div className="m3">
          <article className="card">
            <div className="art" aria-hidden="true"><img className="po" src="/scenes/newspapers.webp" alt="" /></div>
            <span className="big">{sample?.home.ready_at}</span><p>{t("landing.morning.six")}</p>
          </article>
          <article className="card p">
            <div className="art"><div className="mc">{preview}</div></div>
            <span className="big">08:10</span><p>{t("landing.morning.eight")}</p>
          </article>
          <article className="card g">
            <div className="art" aria-hidden="true"><p className="bu">{t("landing.morning.ask")}</p><p className="bu r">{t("landing.morning.answer")}</p></div>
            <span className="big">08:15</span><p>{t("landing.morning.quarterPast")}</p>
          </article>
        </div>
      </section>
      <section className="s1 pan" id="yours">
        <div className="ph"><h2>{t("landing.yours.title")}</h2><p>{t("landing.yours.text")}</p>{switcher}</div>
        <a className="shot" {...inside} aria-label={t("landing.hero.look")}>
          <img src={`/site/home-${shown.id}-${lang}.webp`} alt={t("landing.yours.pictureAlt", { example: t(`landing.example.of.${shown.name}`) })} />
        </a>
      </section>
      <Answers words={words} sample={sample} switcher={switcher} waiting={waiting} />
      {sample && <FiveLeaves words={words} sample={sample} />}
      <ExamplesNews words={words} sample={sample} switcher={switcher} waiting={waiting} />
      <section className="s1 two card fe" id="fence">
        <picture><source media="(max-width: 760px)" srcSet="/scenes/own-server-small.webp" /><img src="/scenes/own-server.webp" alt={t("landing.fence.pictureAlt")} /></picture>
        <div className="tx">
          <h2>{t("landing.fence.title")}</h2><p>{t("landing.fence.text")}</p>
          <ul className="wh">
            <li><span className="ico"><i className="i i-news" aria-hidden="true" /></span><span><b>{t("landing.fence.canopy")}</b>{t("landing.fence.canopyText")}</span></li>
            <li className="g"><span className="ico"><i className="i i-lock" aria-hidden="true" /></span><span><b>{t("landing.fence.own")}</b>{t("landing.fence.ownText")}</span></li>
          </ul>
        </div>
      </section>
      <Faq words={words} />
      <section className="end" id="start">
        <Lake time="evening" alt={t("landing.end.pictureAlt")} />
        <div className="endc">
          <h2>{t("landing.end.title")}</h2><p>{t("landing.end.text")}</p>
          <div className="cta">
            <a className="btn w lg" href={FIRST_QUESTIONS}>{t("landing.end.join")}<i className="i i-arrow" aria-hidden="true" /></a>
            <a className="btn lg" href="https://github.com/MehulMittal27/canopy-ai">{t("landing.end.build")}</a>
          </div>
        </div>
      </section>
      <footer className="fo">
        <span className="lk0"><img src="/logo/canopy-name.svg" alt="Canopy" width="132" /></span>
        <span className="mut">{t("landing.pictures")}</span>
      </footer>
    </main>
  );
}

function Lake({ time, alt }: { time: "morning" | "evening"; alt: string }) {
  const scene = `/scenes/lake-${time}`;
  return (
    <picture>
      <source media="(max-width: 760px)" srcSet={`${scene}-phone.webp`} />
      <img className="scene" src={`${scene}.webp`} srcSet={`${scene}-small.webp 1440w, ${scene}.webp 2880w`} sizes="100vw" alt={alt} />
    </picture>
  );
}

function CallPreview({ sample: { call, home }, words: { t } }: { sample: Sample; words: Language }) {
  return (
    <>
      <span className="row1">
        <span className={`chip r-${call.rating}`}>{t(`rating.${call.rating}`)}</span>
        <span className="mut">{call.deadline ? t("landing.example.daysLeft", { count: daysBetween(home.date, call.deadline) }) : t("calls.anyTime")}</span>
      </span>
      <b>{call.title}</b><Leaves call={call} fullSize />
    </>
  );
}

interface PanelProps { words: Language; sample?: Sample; switcher: ReactNode; waiting: ReactNode }

function Answers({ words, sample, switcher, waiting }: PanelProps) {
  const { t } = words;
  const [active, select] = useState<Criterion>("country");
  const answers = sample && answersOf(sample.org, words);
  const picture = sample?.org.picture === "lake" ? "lake-morning" : sample?.org.picture;
  return (
    <section className="s1 two rev" id="place">
      <div className="spot">
        {picture && <img src={`/scenes/${picture}.webp`} alt={t(`picture.${picture}` as Label)} />}
        {answers ? CRITERIA.map((key, i) => (
          <span key={key} id={`answer-${key}`} className={`an a${i}${key === active ? " on" : ""}`}><b>{i + 1}</b>{answers[key]}</span>
        )) : waiting}
      </div>
      <div className="tx">
        <h2>{t("landing.answers.title")}</h2><p>{t("landing.answers.text")}</p>{switcher}
        <ol className="qs">
          {CRITERIA.map((key, i) => (
            <li key={key}><button type="button" aria-pressed={key === active} aria-describedby={`answer-${key}`} onClick={() => select(key)}>
              <span className="big">{i + 1}</span>{t(`landing.answers.questions.${key}`)}
            </button></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function FiveLeaves({ words: { t, reason }, sample: { call, org } }: { words: Language; sample: Sample }) {
  const [active, select] = useState<Criterion>("country");
  const count = CRITERIA.filter((key) => call.criteria[key] === "fit").length;
  return (
    <section className="s1" id="leaves">
      <h2>{t("landing.leaves.title")}</h2>
      <div className="lv2">
        <div className="card">
          <div className="letter">
            <p style={{ fontWeight: 700 }}>{call.funder}</p>
            <Passages call={call} selected={active} />
          </div>
          <p className="lvp">{t("landing.leaves.text")}</p>
          <ul className="lgd" aria-label={t("landing.leaves.legend")}>
            {(["fit", "check", "unknown", "nofit"] as const).map((rating) => (
              <li key={rating}><img src={`/leaves/one-${rating}.webp`} alt="" />{t(`landing.leaves.names.${rating}`)}</li>
            ))}
          </ul>
        </div>
        <div className="card">
          <Leaves call={call} selected={active} label={count === CRITERIA.length ? t("landing.leaves.twigAlt") : t("leaves", { count })} onSelect={select} />
          <ul className="crit">
            {CRITERIA.map((key) => (
              <li key={key}>
                <button type="button" aria-pressed={key === active} aria-describedby={`passage-${key}`} onClick={() => select(key)}>
                  <span className={call.criteria[key] === "fit" ? "o" : `o ${call.criteria[key]}`}><i className={RATING_ICONS[call.criteria[key]]} aria-hidden="true" /></span>
                  <span><b>{t(`criterion.${key}`)}</b><br /><span className="mut">{reason(key, call.criteria[key], org.criteria.time.min_days)}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ExamplesNews({ words, sample, switcher, waiting }: PanelProps) {
  const { t, ago } = words;
  const [pressed, select] = useState<string>();
  const chosen = sample?.stories.find((story) => story.id === pressed)?.id ?? sample?.stories[0]?.id;
  return (
    <section className="s1 two card nw0" id="news">
      <div className="tx">
        <h2>{t("landing.news.title")}</h2><p>{t("landing.news.text")}</p>{switcher}
        <ul className="nl nl0">
          {sample?.stories.map((story, i) => (
            <li key={story.id} className={story.id === chosen ? "on" : undefined}>
              <button type="button" className="nq" aria-expanded={story.id === chosen} onClick={() => select(story.id)}>
                <span className="no">{i + 1}</span>
                <span>
                  <b className="ti">{story.title}</b>
                  <small>{story.source}, {story.place.name}, {ago(daysBetween(story.date, sample.home.date))}</small>
                  {story.id === chosen && story.call && <span className="evs"><i className="i i-leaf" aria-hidden="true" />{t("landing.news.fits")}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mut mx">{t("landing.news.note")}</p>
      </div>
      {!sample ? waiting : sample.shapes && <NewsMap showEveryName="always" shapes={sample.shapes} stories={sample.stories} chosen={chosen} org={sample.org} words={words} onChoose={select} />}
    </section>
  );
}

function Faq({ words: { t } }: { words: Language }) {
  const [active, select] = useState<string | undefined>(QUESTIONS[0]);
  return (
    <section className="s1 faq" id="questions">
      <h2>{t("landing.faq.title")}</h2>
      <div>
        {QUESTIONS.map((key) => (
          <article key={key} className={active === key ? "on" : undefined}>
            <h3><button type="button" aria-expanded={active === key} onClick={() => select(active === key ? undefined : key)}>
              {t(`landing.faq.items.${key}.question`)}<i className="i i-plus" aria-hidden="true" />
            </button></h3>
            {active === key && <p>{t(`landing.faq.items.${key}.answer`)}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
