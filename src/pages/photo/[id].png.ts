import type { APIRoute } from "astro";
import { store } from "../../lib/store";
export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const png = /^[0-9a-f]{24}$/.test(params.id ?? "") && (await store.photo(params.id!));
  return png
    ? new Response(png as BodyInit, {
        headers: {
          "content-type": "image/png",
          "cache-control": "public, max-age=31536000, immutable",
          "x-content-type-options": "nosniff",
        },
      })
    : new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
};
