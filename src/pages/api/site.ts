import type { APIRoute } from "astro";
import { siteSchema } from "../../lib/schema";
import { adminSite, forget, json, refuse, store } from "../../lib/store";
export const prerender = false;

export const GET: APIRoute = async (c) => (await refuse(c)) ?? json(await adminSite());
export const PUT: APIRoute = async (c) => {
  const no = await refuse(c);
  if (no) return no;
  const r = siteSchema.safeParse(await c.request.json().catch(() => null));
  if (!r.success) return json({ error: r.error.issues[0].message, path: r.error.issues[0].path }, 400);
  const saved = await store.write(r.data);
  if (saved) await forget();
  return saved
    ? json(saved)
    : json({ error: "Someone else saved while you were editing. Reload to get their changes first." }, 409);
};
