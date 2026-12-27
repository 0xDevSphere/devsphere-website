// What the site needs from Vercel: the password, the database and the home page's cache. cloudflare.ts offers the same.
import { getSecret } from "astro:env/server";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import type { Site } from "../schema";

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
  /** `lock` is the password of now, as a digest. */
  async enter(ip: string, lock: string) {
    const id = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await redis("SET", `session:${id}`, lock, "EX", STAY);
    await redis("DEL", `try:${ip}`);
    return id;
  },
  known: async (id: string, lock: string) => (await redis<string | null>("GET", `session:${id}`)) === lock,
  leave: (id: string) => redis("DEL", `session:${id}`),
};

/** How long Vercel may answer from its copy of the home page. */
export const keep = {
  "Vercel-CDN-Cache-Control": "public, max-age=60, stale-while-revalidate=3600",
  "Vercel-Cache-Tag": "home",
};
export const purge = () => dangerouslyDeleteByTag("home");
