import { getSecret } from "astro:env/server";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { ordered } from "./site";
import festivals from "../content/data/festivals.json";
import { siteSchema, type Site } from "./schema";

const TRIES = 5,
  LOCK = 15 * 60,
  STAY = 12 * 3600,
  KEEP = 10; // seconds; KEEP: earlier saves that can be brought back

export const password = () => getSecret("ADMIN_PASSWORD");
/** False on a copy of the site with no database: it shows the files in src/content/data and nobody can sign in. */
export const connected = () => !!getSecret("KV_REST_API_URL");
/** One Redis command over Upstash's web address. */
async function redis<T>(...command: (string | number)[]): Promise<T> {
  const r = await fetch(getSecret("KV_REST_API_URL")!, {
    method: "POST",
    headers: { authorization: `Bearer ${getSecret("KV_REST_API_TOKEN")}`, "content-type": "application/json" },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(5000),
  });
  const { result, error } = (await r.json()) as { result: T; error?: string };
  if (!r.ok || error) throw new Error(`redis ${command[0]}: ${error ?? r.status}`);
  return result;
}

// Scripts run in one piece, so two saves or two tries at once cannot slip past each other.
const WRITE = `local old = redis.call('GET', KEYS[1])
if (old and cjson.decode(old).version or 0) ~= tonumber(ARGV[1]) then return 0 end
if old then redis.call('LPUSH', KEYS[2], '{"site":' .. old .. ',"until":' .. ARGV[3] .. '}') redis.call('LTRIM', KEYS[2], 0, ARGV[4] - 1) end
redis.call('SET', KEYS[1], ARGV[2])
return 1`;
const KNOCK = `if tonumber(redis.call('GET', KEYS[1]) or 0) >= tonumber(ARGV[1]) then return redis.call('TTL', KEYS[1]) end
redis.call('INCR', KEYS[1]) redis.call('EXPIRE', KEYS[1], ARGV[2])
return 0`;

/** Everything the admin panel can change, plus its login sessions. */
export const store = {
  async read() {
    const s = connected() && (await redis<string | null>("GET", "site"));
    return s ? (JSON.parse(s) as Site) : undefined;
  },
  /** Saves only when nobody else saved since this copy was loaded. */
  async write(site: Site) {
    const next = { ...site, version: site.version + 1 };
    return (await redis<number>(
      "EVAL",
      WRITE,
      2,
      "site",
      "history",
      site.version,
      JSON.stringify(next),
      Date.now(),
      KEEP,
    ))
      ? next
      : null;
  },
  /** Earlier saves, newest first, each with the moment it was replaced. */
  history: async () =>
    (await redis<string[]>("LRANGE", "history", 0, -1)).map((s) => JSON.parse(s) as { site: Site; until: number }),

  // shortcut: replaced portraits are never deleted, tidy up if the store passes a few thousand photos
  putPhoto: (id: string, png: Uint8Array) => redis("SET", `photo:${id}`, Buffer.from(png).toString("base64")),
  async photo(id: string) {
    const s = await redis<string | null>("GET", `photo:${id}`);
    return s ? Buffer.from(s, "base64") : null;
  },

  /** Minutes left on this address's lock, or 0. Counts the try before the password is checked. */
  knock: async (ip: string) => Math.ceil((await redis<number>("EVAL", KNOCK, 1, `try:${ip}`, TRIES, LOCK)) / 60),
  async enter(ip: string) {
    const id = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await redis("SET", `session:${id}`, 1, "EX", STAY);
    await redis("DEL", `try:${ip}`);
    return id;
  },
  known: async (id: string) => !!(await redis<number>("EXISTS", `session:${id}`)),
  leave: (id: string) => redis("DEL", `session:${id}`),
};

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
    return { live: await adminSite(), sure: true };
  } catch (e) {
    console.error("store", e);
    return { live: await builtIn(), sure: false };
  }
};
/** Vercel keeps the home page near visitors; a save throws that copy away, so changes still show at once. */
export const forget = async () => {
  try {
    await dangerouslyDeleteByTag("home");
  } catch (e) {
    console.error("purge", e);
  }
}; // the save already worked: at worst the old copy stays for about a minute. On a local server this does nothing.

const COOKIE = "devsphere_admin";
type Ctx = { cookies: import("astro").AstroCookies; request: Request; url: URL };
export const session = (c: Ctx) => c.cookies.get(COOKIE)?.value ?? "";
export const signIn = (c: Ctx, id: string) =>
  c.cookies.set(COOKIE, id, {
    httpOnly: true,
    secure: c.url.protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: STAY,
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
  return id && (await store.known(id)) ? null : json({ error: "Please sign in again" }, 401);
}
