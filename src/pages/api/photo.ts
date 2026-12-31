import type { APIRoute } from "astro";
import { json, refuse, store } from "../../lib/store";
export const prerender = false;

/** The browser has already cropped and shrunk the picture to a 72 px portrait; the original is never sent. */
export const POST: APIRoute = async (c) => {
  const no = await refuse(c);
  if (no) return no;
  const png = new Uint8Array(await c.request.arrayBuffer());
  if (png.length > 60_000 || ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => png[i] === b))
    return json({ error: "That is not a small PNG" }, 400);
  const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", png))]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  await store.putPhoto(id, png);
  return json({ photo: `/photo/${id}.png` });
};
