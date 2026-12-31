import { ordered } from "./site";
import festivals from "../content/data/festivals.json";
import { siteSchema, type Site } from "./schema";
import { password, purge, store } from "./host/vercel"; // on Cloudflare: ./host/cloudflare, see astro.config.mjs
export { connected, keep, password, store } from "./host/vercel";

/** What the site shows before anyone saves in the admin panel: the files in src/content/data. */
async function builtIn(): Promise<Site> {
  const team = await ordered("team");
  return siteSchema.parse({
    version: 0,
    events: [],
    notice: { text: "", link: "", until: "" },
    team: team.map((m) => ({ id: m.id, ...m.data })),
    festivals,
  });
}
export const adminSite = async () => (await store.read()) ?? builtIn();
/** For the public page: a store problem must never take the page down. */
export const publicSite = async () => {
  try {
    return { live: siteSchema.parse(await adminSite()), sure: true }; // saved before a rule changed: checked again
  } catch (e) {
    console.error("store", e);
    return { live: await builtIn(), sure: false };
  }
};
/** The host keeps the home page near visitors; a save throws that copy away, so changes still show at once. */
export const forget = async () => {
  try {
    await purge();
  } catch (e) {
    console.error("purge", e);
  }
}; // the save already worked: at worst the old copy stays for about a minute. On a local server this does nothing.

export const digest = async (s: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
/** Kept with each session: a new password ends the ones made with the old. */
export const lock = async () => (await digest(password() ?? "")).toString();
const COOKIE = "devsphere_admin";
type Ctx = { cookies: import("astro").AstroCookies; request: Request; url: URL };
export const session = (c: Ctx) => c.cookies.get(COOKIE)?.value ?? "";
export const signIn = (c: Ctx, id: string) =>
  c.cookies.set(COOKIE, id, {
    httpOnly: true,
    secure: c.url.protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: 12 * 3600,
  });
export const signOut = (c: Ctx) => c.cookies.delete(COOKIE, { path: "/" });
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
/** Only this site's own pages may change anything. */
export const sameSite = (c: Ctx) => c.request.headers.get("origin") === c.url.origin;
/** Null when the caller is signed in and allowed; otherwise the refusal to send. */
export async function refuse(c: Ctx) {
  if (c.request.method !== "GET" && !sameSite(c)) return json({ error: "Wrong origin" }, 403);
  const id = session(c);
  return id && (await store.known(id, await lock())) ? null : json({ error: "Please sign in again" }, 401);
}
