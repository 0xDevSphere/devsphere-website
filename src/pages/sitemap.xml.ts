import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/** Every page a search engine should know. New files in src/content/pages appear by themselves. */
export const GET: APIRoute = async ({ site }) => {
  const paths = ["", ...(await getCollection("pages")).map((p) => p.id)];
  const urls = paths.map((p) => `<url><loc>${new URL(p, site)}</loc></url>`).join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { "content-type": "application/xml" } },
  );
};
