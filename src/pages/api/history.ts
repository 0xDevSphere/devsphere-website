import type { APIRoute } from "astro";
import { json, refuse, store } from "../../lib/store";
export const prerender = false;

/** Earlier saves for the admin panel. Bringing one back is a normal save of its content. */
export const GET: APIRoute = async (c) => (await refuse(c)) ?? json(await store().history());
