import { DurableObject } from "cloudflare:workers";
import { handle } from "@astrojs/cloudflare/handler";
import { part } from "./lib/part";
import type { Site } from "./lib/schema";

const TRIES = 5,
  LOCK = 15 * 60e3,
  STAY = 12 * 3600e3,
  KEEP = 10; // KEEP: earlier saves that can be brought back

/** Everything the admin panel can change, plus its login sessions. One instance, so every read sees the last save. */
export class Store extends DurableObject {
  read() {
    return this.ctx.storage.get<Site>("site");
  }
  /** Saves only when nobody else saved since this copy was loaded. */
  async write(site: Site) {
    const old = await this.read();
    if ((old?.version ?? 0) !== site.version) return null;
    if (old) {
      await this.ctx.storage.put(`old:${String(old.version).padStart(8, "0")}`, { site: old, until: Date.now() });
      const kept = [...(await this.ctx.storage.list({ prefix: "old:" })).keys()];
      if (kept.length > KEEP) await this.ctx.storage.delete(kept.slice(0, kept.length - KEEP));
    }
    const next = { ...site, version: site.version + 1 };
    await this.ctx.storage.put("site", next);
    return next;
  }

  /** Earlier saves, newest first, each with the moment it was replaced. */
  async history() {
    return [...(await this.ctx.storage.list<{ site: Site; until: number }>({ prefix: "old:" })).values()].reverse();
  }

  // shortcut: replaced portraits are never deleted, tidy up if the store passes a few thousand photos
  putPhoto(id: string, png: Uint8Array) {
    return this.ctx.storage.put(`photo:${id}`, png);
  }
  photo(id: string) {
    return this.ctx.storage.get<Uint8Array>(`photo:${id}`);
  }

  /** Minutes left on this address's lock, or 0. Counts the try before the password is checked. */
  async knock(ip: string) {
    const now = Date.now(),
      key = `try:${ip}`,
      t = await this.ctx.storage.get<{ n: number; until: number }>(key),
      live = t && t.until > now ? t : { n: 0, until: 0 };
    if (live.n >= TRIES) return Math.ceil((live.until - now) / 60e3);
    await this.ctx.storage.put(key, { n: live.n + 1, until: now + LOCK });
    return 0;
  }
  async enter(ip: string) {
    const now = Date.now();
    for (const [k, until] of await this.ctx.storage.list<number>({ prefix: "session:" }))
      if (until < now) await this.ctx.storage.delete(k);
    for (const [k, t] of await this.ctx.storage.list<{ until: number }>({ prefix: "try:" }))
      if (t.until < now || k === `try:${ip}`) await this.ctx.storage.delete(k);
    const id = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await this.ctx.storage.put(`session:${id}`, now + STAY);
    return id;
  }
  async known(id: string) {
    return ((await this.ctx.storage.get<number>(`session:${id}`)) ?? 0) > Date.now();
  }
  async leave(id: string) {
    await this.ctx.storage.delete(`session:${id}`);
  }
}

export default {
  async fetch(...[request, env, ctx]: Parameters<typeof handle>) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/video/")) return handle(request, env, ctx);
    const file = await env.ASSETS.fetch(new Request(request.url, { method: request.method })),
      r = new Response(file.body, file);
    r.headers.set("accept-ranges", "bytes");
    return part(r, request.headers.get("range"));
  },
};
