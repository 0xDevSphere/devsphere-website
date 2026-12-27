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

/** The apprenticeship, told in the order of a real contribution. Facts: src/content/pages/apprenticeship.md */
export const apprenticeship = [
  ["Fork", "Apply", "Any member can apply with one form."],
  ["Branch", "Get a mentor", "If you are selected, a core member works with you one on one."],
  ["Commit", "Do real work", "Tasks that matter, matched to your skills."],
  ["Review", "Earn points", "Every finished task counts. The best are featured each month."],
  ["Merge", "Lead", "After three months, you can apply for the core team."],
];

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
