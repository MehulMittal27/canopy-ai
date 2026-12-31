/* STUB: THIS IS NOT A LOG IN.
   It lets everybody in. It never reads, sends or keeps the email and the password a person types.
   The real log in (Keycloak) replaces this file: it brings the NGOs of the person and a token for the API.
   Until then the ids of the NGOs come from VITE_STUB_ORGS in .env, and from the NGOs that were created in this browser. */

export interface Session {
  /** Ids of the NGOs the person belongs to */
  orgs: string[];
  token?: () => Promise<string>;
}

const KEY = "canopy.sessionStub"; // the session of this browser tab, so that a reload does not ask again
const CREATED = "canopy.createdOrgsStub"; // stays in the browser, so that the next log in finds the new NGO
const read = (kept: Storage, key: string) => (kept.getItem(key) ?? "").split(",").filter(Boolean);
const write = (kept: Storage, key: string, ids: string[]) => (ids.length ? kept.setItem(key, [...new Set(ids)].join()) : kept.removeItem(key));

export function currentSessionStub(): Session | undefined {
  const orgs = read(sessionStorage, KEY);
  return orgs.length ? { orgs } : undefined;
}

const examples = (import.meta.env.VITE_STUB_ORGS ?? "").split(",").filter(Boolean);

export function logInStub() {
  if (!examples.length) throw new Error("VITE_STUB_ORGS is empty. Copy web/.env.example to web/.env and start the app again.");
  write(sessionStorage, KEY, [...examples, ...read(localStorage, CREATED)]);
  return currentSessionStub();
}

/** The person created an NGO and belongs to it from now on */
export function joinStub(id: string) {
  write(sessionStorage, KEY, [...read(sessionStorage, KEY), id]);
  write(localStorage, CREATED, [...read(localStorage, CREATED), id]);
}

/** The example API forgets the created NGOs when it starts again. Then they leave the session. Says no for any other NGO. */
export function leaveStub(gone: string) {
  // Another tab may already have removed the NGO from local storage.
  if (examples.includes(gone)) return false;
  if (!read(localStorage, CREATED).includes(gone) && !read(sessionStorage, KEY).includes(gone)) return false;
  for (const [kept, key] of [[sessionStorage, KEY], [localStorage, CREATED]] as const) write(kept, key, read(kept, key).filter((id) => id !== gone));
  return true;
}
