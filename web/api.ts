/* The only file that talks to the backend. A page never calls fetch() itself. */
import type { Lang } from "./language";
import type { Application, Call, CallDetail, FirstQuestions, Home, Invitation, LayoutCard, Letter, Member, Money, News, NodeStatus, Note, Notification, Numbers, Org, OrgIn, OrgPatch, Rate, Source, Tasks } from "./types";

type List<T> = { items: T[] };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function visitorId() {
  const key = "canopy.visitor", kept = localStorage.getItem(key);
  if (kept) return kept;
  const id = crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

/** Without `org` for a person who has no NGO yet: then only the two addresses of the first questions answer */
export function canopy(options: { host: string; org?: string; lang: Lang; token?: () => Promise<string>; onGone?: (id: string) => void; readOnlyExample?: boolean }) {
  async function ask<T>(method: string, path: string, body?: unknown, org = options.org): Promise<T> {
    const headers: Record<string, string> = { "Accept-Language": options.lang };
    // Without a visitor ID the API shows the original examples, not changes someone made in the demo.
    if (!options.readOnlyExample) headers["X-Visitor-Id"] = visitorId();
    if (org) headers["X-Org"] = org;
    if (options.token) headers.Authorization = `Bearer ${await options.token()}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const answer = await fetch(options.host + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (org && answer.headers.has("X-Org-Missing")) options.onGone?.(org);
    if (!answer.ok) throw new ApiError(answer.status, (await answer.json().catch(() => ({ detail: answer.statusText }))).detail);
    return answer.json() as Promise<T>;
  }
  const get = <T>(path: string) => ask<T>("GET", path);
  return {
    // the nine cards of the home page
    home: () => get<Home>("/v1/me/home"),
    tasks: () => get<Tasks>("/v1/me/tasks"),
    numbers: () => get<Numbers>("/v1/numbers"),
    calls: () => get<List<Call> & { total: number }>("/v1/calls?sort=deadline"),
    news: (days = 7) => get<List<News>>(`/v1/news?days=${days}`),
    rate: (pair?: string) => get<Rate>(pair ? `/v1/rates?pair=${pair}` : "/v1/rates"), // without a pair: the one of the NGO
    node: () => get<NodeStatus>("/v1/node/status"),
    money: () => get<Money>("/v1/money?by=quarter"),
    letter: () => get<Letter>("/v1/letters/next"),
    // the other pages
    call: (id: string) => get<CallDetail>(`/v1/calls/${id}`),
    notes: (id: string) => get<List<Note>>(`/v1/calls/${id}/notes`),
    applications: () => get<List<Application>>("/v1/applications"),
    org: () => get<Org>("/v1/org"),
    team: () => get<List<Member>>("/v1/org/team"),
    invitations: () => get<List<Invitation>>("/v1/org/invitations"),
    sources: () => get<List<Source>>("/v1/org/sources"),
    notifications: () => get<List<Notification>>("/v1/me/notifications"),
    // a new NGO
    firstQuestions: () => get<FirstQuestions>("/v1/first-questions"),
    createOrg: (answers: OrgIn) => ask<Org>("POST", "/v1/orgs", answers),
    correctOrg: (id: string, answers: OrgIn) => ask<Org>("PUT", `/v1/orgs/${id}`, answers, id),
    // changes
    saveLayout: (cards: LayoutCard[]) => ask<LayoutCard[]>("PUT", "/v1/me/layout", cards),
    resetLayout: () => ask<LayoutCard[]>("PUT", "/v1/me/layout", []), // the next home() brings the cards every person starts with
    tickTask: (id: string, done: boolean) => ask<Tasks["items"][number]>("PATCH", `/v1/me/tasks/${id}`, { done }),
    setStep: (id: string, step: Call["step"], owner?: string) => ask<Call>("PATCH", `/v1/calls/${id}`, { step, owner }),
    setAmount: (id: string, amount: number) => ask<Application>("PUT", `/v1/calls/${id}/amount`, { amount }),
    addNote: (id: string, text: string) => ask<Note>("POST", `/v1/calls/${id}/notes`, { text }),
    share: (id: string, to: string[], note = "") => ask<{ sent_to: string[] }>("POST", `/v1/calls/${id}/share`, { to, note }),
    changeOrg: (change: OrgPatch) => ask<Org>("PATCH", "/v1/org", change),
    invite: (email: string) => ask<Invitation>("POST", "/v1/org/invitations", { email }),
    switchSource: (id: string, on: boolean) => ask<Source>("PATCH", `/v1/org/sources/${id}`, { on }),
    sendLetter: (id: string) => ask<Letter>("POST", `/v1/letters/${id}/send`),
  };
}
export type Canopy = ReturnType<typeof canopy>;
