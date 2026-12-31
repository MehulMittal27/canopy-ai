/* "Needs you today": what to do, until when, and where it leads. The markup comes from docs/design/pages/home.html. */
import { go } from "./route";
import { Tile, type CardProps } from "./Tile";
import { useAnswer } from "./useAnswer";

export function TasksCard({ api, words, home, place }: CardProps) {
  const { t, date } = words;
  const answer = useAnswer(() => api.tasks(), [api]), tasks = answer.data?.items;
  const count = tasks && t("tasks.count", { done: tasks.filter((task) => task.done).length, total: tasks.length });
  return (
    <Tile place={place} words={words} answer={answer} look="g" head={<div className="hd"><div><h2>{place.title}</h2>{count && <p>{count}</p>}</div></div>}>
      {({ items }) => (
        <ul className="tk" data-first-day={home.first_day || undefined}>
          {items.map((item) => {
            const { id, due, done } = item;
            const task = "tab" in item ? t(`tasks.first.${item.tab}`) : item.text;
            const open = () => "tab" in item ? go("ngo", item.tab) : go(item.ref.type === "call" ? "funding" : "news", item.ref.id);
            return (
              <li key={id} className={done ? "done" : undefined}>
                <button type="button" className="tb" aria-pressed={done} aria-label={t("tasks.tick", { task })} onClick={() => answer.change(api.tickTask(id, !done))}><i className="i i-check" aria-hidden="true" /></button>
                <div className="tt"><b>{task}</b><small><span className={due <= home.date ? "due now" : "due"}>{due === home.date ? t("tasks.today") : t("tasks.by", { date: date(due) })}</span></small></div>
                <button type="button" className="go" aria-label={t("tasks.open", { task })} onClick={open}><i className="i i-arrow" aria-hidden="true" /></button>
              </li>
            );
          })}
        </ul>
      )}
    </Tile>
  );
}
