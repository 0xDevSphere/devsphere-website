import { cache, env } from "cloudflare:workers";
import { ordered } from "./site";
import festivals from "../content/data/festivals.json";
import { siteSchema, type Site } from "./schema";
import type { Store } from "../worker";

const bindings = env as { STORE: { idFromName(n: string): string; get(id: string): Store }; ADMIN_PASSWORD?: string };
export const store = () => bindings.STORE.get(bindings.STORE.idFromName("site"));
export const password = () => bindings.ADMIN_PASSWORD;

/** What the site shows before anyone saves in the admin panel: the files in src/content/data. */
async function builtIn(): Promise<Site> {
  const team = await ordered("team");
  return siteSchema.parse({ version: 0, events: [], notice: { text: "", link: "", until: "" }, team: team.map((m) => ({ id: m.id, ...m.data })), festivals });
}
export const adminSite = async () => (await store().read()) ?? builtIn();
/** For the public page: a store problem must never take the page down. */
export const publicSite = async () => { try { return { live: await adminSite(), sure: true }; } catch (e) { console.error("store", e); return { live: await builtIn(), sure: false }; } };
/** Cloudflare keeps the home page near visitors; a save throws that copy away, so changes still show at once. */
export const forget = async () => { try { await cache.purge({ purgeEverything: true }); } catch (e) { console.error("purge", e); } }; // the save already worked: at worst the old copy stays for about a minute. The local server has no purge and no copy.

const COOKIE = "devsphere_admin";
type Ctx = { cookies: import("astro").AstroCookies; request: Request; url: URL };
export const session = (c: Ctx) => c.cookies.get(COOKIE)?.value ?? "";
export const signIn = (c: Ctx, id: string) => c.cookies.set(COOKIE, id, { httpOnly: true, secure: c.url.protocol === "https:", sameSite: "strict", path: "/", maxAge: 12 * 3600 });
export const signOut = (c: Ctx) => c.cookies.delete(COOKIE, { path: "/" });
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
/** Only this site's own pages may change anything. */
export const sameSite = (c: Ctx) => c.request.headers.get("origin") === c.url.origin;
/** Null when the caller is signed in and allowed; otherwise the refusal to send. */
export async function refuse(c: Ctx) {
  if (c.request.method !== "GET" && !sameSite(c)) return json({ error: "Wrong origin" }, 403);
  const id = session(c);
  return id && (await store().known(id)) ? null : json({ error: "Please sign in again" }, 401);
}
