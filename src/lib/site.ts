import { getCollection, getEntry, render } from "astro:content";

export async function settings() {
  const entry = await getEntry("settings", "site");
  if (!entry) throw new Error("src/content/data/settings.json is missing the 'site' entry");
  return entry.data;
}

export async function ordered<C extends "team" | "testimonials" | "faq" | "programs" | "log" | "partners">(name: C) {
  const items = await getCollection(name);
  return items.sort((a, b) => a.data.order - b.data.order);
}

/** The longer pages (src/content/pages), ready to show in a dialog. */
export async function documents() {
  const pages = await getCollection("pages");
  return Promise.all(
    pages.map(async (p) => ({
      id: p.id === "apprenticeship" ? "apprentice-guide" : p.id.split("/").pop()!,
      path: `/${p.id}`,
      title: p.data.title,
      deck: p.data.deck,
      Content: (await render(p)).Content,
    })),
  );
}
