/* STUB: THIS IS NOT A LOG IN.
   It lets everybody in. It never reads, sends or keeps the email and the password a person types.
   The real log in (Keycloak) replaces this file: it brings the NGOs of the person and a token for the API.
   Until then the ids of the NGOs come from VITE_STUB_ORGS in .env. */

export interface Session {
  /** Ids of the NGOs the person belongs to */
  orgs: string[];
  token?: () => Promise<string>;
}

const KEY = "canopy.logInStub";

function session(): Session {
  const orgs = (import.meta.env.VITE_STUB_ORGS ?? "").split(",").filter(Boolean);
  if (!orgs.length) throw new Error("VITE_STUB_ORGS is empty. Copy web/.env.example to web/.env and start the app again.");
  return { orgs };
}

/** The session of this browser tab, so that a reload does not ask again */
export const currentSessionStub = () => (sessionStorage.getItem(KEY) ? session() : undefined);

export function logInStub(): Session {
  const mine = session();
  sessionStorage.setItem(KEY, "1");
  return mine;
}
