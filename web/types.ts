/* Made by scripts/export.py from api/models.py. Do not edit by hand. */

export interface AmountIn {
  /** What the NGO asked for, in the currency of the call */
  amount: number;
}

export interface AmountRange {
  /** Missing when the text only says 'up to' */
  min: number | null;
  max: number;
  currency: string;
}

export interface Application {
  id: string;
  title: string;
  funder: string;
  step: "sent" | "granted";
  /** What the NGO asked for. Null while nobody has said how much */
  amount: number | null;
  currency: string;
  date: string;
  owner: string;
}

export interface Applications {
  items: Application[];
}

export interface BriefLine {
  kind: "call" | "news" | "rule";
  ref: Ref;
  /** One sentence or two. Words between ** are shown bold. */
  text: string;
}

export interface Call {
  id: string;
  title: string;
  /** Two or three words for small places */
  short: string;
  funder: string;
  /** Null when the call names no amount */
  amount: AmountRange | null;
  /** Null when people can apply at any time */
  deadline: string | null;
  published: string;
  new: boolean;
  url: string;
  rating: "fit" | "check" | "unknown" | "nofit";
  criteria: CriteriaResult;
  /** Empty when the call does not fit or is not clear */
  plan: PlanStep[];
  /** Null until somebody saves the call */
  step: "deciding" | "writing" | "sent" | "granted" | null;
  owner: string | null;
}

export interface CallDetail {
  id: string;
  title: string;
  /** Two or three words for small places */
  short: string;
  funder: string;
  /** Null when the call names no amount */
  amount: AmountRange | null;
  /** Null when people can apply at any time */
  deadline: string | null;
  published: string;
  new: boolean;
  url: string;
  rating: "fit" | "check" | "unknown" | "nofit";
  criteria: CriteriaResult;
  /** Empty when the call does not fit or is not clear */
  plan: PlanStep[];
  /** Null until somebody saves the call */
  step: "deciding" | "writing" | "sent" | "granted" | null;
  owner: string | null;
  /** The text of the call in the asked language */
  text: string;
  passages: Passage[];
}

export interface CallNumbers {
  open: number;
  fit: number;
  check: number;
  unknown: number;
  nofit: number;
  /** Published in the last four days */
  new: number;
}

export interface CallPatch {
  step?: "deciding" | "writing" | "sent" | "granted" | null;
  owner?: string | null;
}

export interface Calls {
  items: Call[];
  total: number;
}

export interface Country {
  /** Two letters, ISO 3166 */
  code: string;
  name: string;
}

/** The five answers an NGO gives once. They decide every rating. */
export interface Criteria {
  country: string;
  theme: string;
  amount: OrgRange;
  who: string;
  time: TimeRule;
}

/** Only the criteria that change. What a person writes counts in every language. */
export interface CriteriaPatch {
  country?: string | null;
  theme?: string | null;
  amount?: RangePatch | null;
  who?: string | null;
  time?: TimeRule | null;
}

/** One result per criterion. Missing information is 'unknown', never a guess. */
export interface CriteriaResult {
  country: "fit" | "check" | "unknown" | "nofit";
  theme: "fit" | "check" | "unknown" | "nofit";
  amount: "fit" | "check" | "unknown" | "nofit";
  who: "fit" | "check" | "unknown" | "nofit";
  time: "fit" | "check" | "unknown" | "nofit";
}

export interface CurrencyChoice {
  /** Three letters, ISO 4217 */
  code: string;
  /** Every country that uses it, two letters, ISO 3166 */
  countries: string[];
  /** Question 3: up to the first amount, from one to the next, more than the last */
  steps: number[];
}

/** What a person can choose from in the five first questions. The pages have the labels. */
export interface FirstQuestions {
  /** The countries the page shows first. All of them are in `currencies` */
  countries: string[];
  themes: ("schools" | "health" | "water" | "animals" | "food" | "climate" | "women" | "refugees")[];
  /** Question 3 is asked in it until question 4 says who the NGO is */
  currency: string;
  currencies: CurrencyChoice[];
  forms: FormChoice[];
  /** Question 5, in days */
  min_days: number[];
}

/** The first amounts of a new NGO. They decide its currency. */
export interface FirstRange {
  /** Missing when every small amount is welcome */
  min?: number | null;
  /** Missing when no amount is too much */
  max?: number | null;
  /** Three letters, ISO 4217 */
  currency: string;
}

/** The tab in Our NGO also names the label for this first task. */
export interface FirstTask {
  id: string;
  tab: "look" | "sources" | "team";
  due: string;
  done: boolean;
}

export interface FormChoice {
  key: "german_ev" | "austrian" | "swiss" | "french" | "local";
  /** The currency of an NGO of this form. Null for a local NGO: it has the one of the first country it chose */
  currency: string | null;
}

export interface Home {
  date: string;
  /** Before the first morning brief. Tomorrow’s hour is org.ready_at. */
  first_day: boolean;
  /** When this morning was ready. A new hour of the NGO counts from tomorrow */
  ready_at: string;
  person: Person;
  picture: string;
  brief: BriefLine[];
  layout: LayoutCard[];
}

/** A colleague who should join. It is only stored, nobody gets a message. */
export interface Invitation {
  email: string;
  /** Id of the person who invites */
  by: string;
  date: string;
}

export interface InvitationIn {
  email: string;
}

export interface Invitations {
  items: Invitation[];
}

export interface LayoutCard {
  card: "brief" | "tasks" | "numbers" | "calls" | "places" | "rate" | "node" | "money" | "letter";
  /** Width in columns, the page has 12 */
  w: number;
  /** Height in rows of 44 px */
  h: number;
}

export interface Letter {
  id: string;
  for: string;
  send_on: string;
  state: "draft" | "sent";
  points: string[];
}

export interface Member {
  id: string;
  name: string;
  role: "admin" | "editor";
}

export interface Money {
  currency: string;
  quarters: Quarter[];
}

export interface MoneyNumbers {
  currency: string;
  asked: number;
  granted: number;
  waiting: number;
}

export interface News {
  id: string;
  date: string;
  level: "now" | "watch" | "info";
  topic: string;
  title: string;
  /** One sentence: why this matters to this NGO */
  why: string;
  source: string;
  url: string;
  place: Place;
  /** Id of an open call that fits the story */
  call: string | null;
}

export interface NewsList {
  items: News[];
}

export interface NextDeadline {
  call: string;
  title: string;
  date: string;
  days: number;
}

/** What the NGO's own server tells the cloud. Never a file name, never a text. */
export interface NodeStatus {
  connected: boolean;
  done_this_week: number;
  running: number;
  waiting: number;
  last_seen: string | null;
}

export interface Note {
  who: string;
  date: string;
  text: string;
}

export interface NoteIn {
  text: string;
}

export interface Notes {
  items: Note[];
}

export interface Notification {
  /** A person's id, or 'canopy' */
  who: string;
  text: string;
  object: string;
  days_ago: number;
}

export interface Notifications {
  items: Notification[];
}

export interface Numbers {
  calls: CallNumbers;
  next_deadline: NextDeadline | null;
  /** The last four quarters */
  money: MoneyNumbers;
  sources: SourceNumbers;
}

export interface Org {
  id: string;
  name: string;
  /** Two letters for the small square in the top bar */
  short: string;
  legal_form: string;
  /** One line: what the NGO works on */
  field: string;
  countries: Country[];
  languages: string[];
  /** When the morning must be ready */
  ready_at: string;
  /** lake (changes with the time of day), lake-morning, lake-evening, village, savanna, mountains, or the address of the NGO's own photo */
  picture: string;
  /** Which map the page draws. Null while there is no map of these countries */
  map: string | null;
  criteria: Criteria;
}

/** The names, and the answers to the five first questions. What a person writes counts in every language. */
export interface OrgIn {
  name: string;
  /** First name of the person who creates the NGO and looks after it. The real log in will know it */
  person: string;
  countries: Country[];
  theme: string;
  amount: FirstRange;
  who: string;
  time: TimeRule;
}

export interface OrgPatch {
  ready_at?: string | null;
  picture?: string | null;
  criteria?: CriteriaPatch | null;
}

/** What an NGO needs for a project. At least one of the two amounts is there. */
export interface OrgRange {
  /** Null when every small amount is welcome */
  min: number | null;
  /** Null when no amount is too much */
  max: number | null;
  currency: string;
}

/** Where in the text a rating comes from. */
export interface Passage {
  criterion: "country" | "theme" | "amount" | "who" | "time";
  rating: "fit" | "check" | "unknown" | "nofit";
  start: number;
  end: number;
  page: number;
}

export interface People {
  items: Member[];
}

export interface Person {
  id: string;
  name: string;
}

export interface Place {
  name: string;
  lat: number;
  lon: number;
  country: string;
}

export interface PlanStep {
  key: "decide" | "write" | "check";
  until: string;
}

export interface Quarter {
  quarter: string;
  asked: number;
  granted: number;
  waiting: number;
}

/** In the currency the NGO already uses. */
export interface RangePatch {
  /** Missing when every small amount is welcome */
  min?: number | null;
  /** Missing when no amount is too much */
  max?: number | null;
}

export interface Rate {
  base: string;
  quote: string;
  value: number;
  /** The amount the page shows first */
  amount: number;
  source: string;
  date: string;
  /** One value per day, oldest first */
  history: number[];
}

export interface Ref {
  type: "call" | "news";
  id: string;
}

export interface ShareIn {
  /** Ids of the people */
  to: string[];
  note?: string;
}

export interface Source {
  id: string;
  name: string;
  on: boolean;
  /** False when the source did not answer in the last run */
  ok: boolean;
  /** Null with ok: a new source, nobody has read it yet */
  read_at: string | null;
}

export interface SourceNumbers {
  total: number;
  answered: number;
  /** Names of the sources that did not answer */
  failed: string[];
}

export interface SourcePatch {
  on: boolean;
}

export interface Sources {
  items: Source[];
}

export interface Task {
  id: string;
  text: string;
  note: string;
  due: string;
  ref: Ref;
  done: boolean;
}

export interface TaskPatch {
  done: boolean;
}

export interface Tasks {
  items: (Task | FirstTask)[];
}

export interface TimeRule {
  /** The NGO needs at least this many days to apply */
  min_days: number;
}
