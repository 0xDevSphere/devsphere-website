// The same as vercel.ts, for Cloudflare. astro.config.mjs swaps this file in when Cloudflare builds the site.
import { cache, env } from "cloudflare:workers";
import type { Store } from "../../worker";

const bindings = env as { STORE: { idFromName(n: string): string; get(id: string): Store }; ADMIN_PASSWORD?: string };
const at = () => bindings.STORE.get(bindings.STORE.idFromName("site"));
export const password = () => bindings.ADMIN_PASSWORD;
export const connected = () => true;

type Args<K extends "write" | "putPhoto" | "photo" | "knock" | "enter" | "known" | "leave"> = Parameters<Store[K]>;
export const store = {
  read: () => at().read(),
  write: (...a: Args<"write">) => at().write(...a),
  history: () => at().history(),
  putPhoto: (...a: Args<"putPhoto">) => at().putPhoto(...a),
  photo: (...a: Args<"photo">) => at().photo(...a),
  knock: (...a: Args<"knock">) => at().knock(...a),
  enter: (...a: Args<"enter">) => at().enter(...a),
  known: (...a: Args<"known">) => at().known(...a),
  leave: (...a: Args<"leave">) => at().leave(...a),
};

/** How long Cloudflare may answer from its copy of the home page. */
export const keep = { "Cloudflare-CDN-Cache-Control": "public, max-age=60, stale-while-revalidate=3600" };
export const purge = () => cache.purge({ purgeEverything: true });
