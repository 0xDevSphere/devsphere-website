import type { APIRoute } from "astro";
import { connected, digest, json, lock, password, sameSite, session, signIn, signOut, store } from "../../lib/store";
export const prerender = false;

export const POST: APIRoute = async (c) => {
  if (!sameSite(c)) return json({ error: "Wrong origin" }, 403);
  const want = password();
  if (!want) return json({ error: "No admin password is set on the server yet" }, 503);
  if (!connected()) return json({ error: "No database is connected to the server yet" }, 503);
  const wait = await store.knock(c.clientAddress);
  if (wait) return json({ error: `Too many tries. Wait ${wait} minutes.` }, 429);
  const body = (await c.request.json().catch(() => null)) as { password?: unknown } | null,
    [a, b] = await Promise.all([digest(String(body?.password ?? "")), digest(want)]);
  if (a.reduce((bad, v, i) => bad | (v ^ b[i]), 0)) return json({ error: "Wrong password" }, 401);
  signIn(c, await store.enter(c.clientAddress, await lock()));
  return json({ ok: true });
};
export const DELETE: APIRoute = async (c) => {
  if (!sameSite(c)) return json({ error: "Wrong origin" }, 403);
  await store.leave(session(c));
  signOut(c);
  return json({ ok: true });
};
