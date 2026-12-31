/* What a person sees in place of a list or a call that is not there: a picture, what happened, and what to do next.
   The markup comes from docs/design/pages/funding-empty.html. */
type Props = { picture: string; title: string; help: string } & (
  { button: string; onPress: () => void } | { button?: never; onPress?: never }
);

export const State = ({ picture, title, help, button, onPress }: Props) => (
  <section className="st" role="status"><div><img src={`/scenes/${picture}.webp`} alt="" /></div><div><h2>{title}</h2><p>{help}</p>{button && <button type="button" className="btn" onClick={onPress}>{button}</button>}</div></section>
);
