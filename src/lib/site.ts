import { getCollection, getEntry } from "astro:content";

export async function settings() {
  const entry = await getEntry("settings", "site");
  if (!entry) throw new Error("src/content/data/settings.json is missing the 'site' entry");
  return entry.data;
}

export async function ordered<C extends "team" | "testimonials" | "faq" | "programs" | "log" | "partners">(name: C) {
  const items = await getCollection(name);
  return items.sort((a, b) => a.data.order - b.data.order);
}
