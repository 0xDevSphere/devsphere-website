import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

// Every editable piece of the site lives in src/content/. Components never
// hardcode copy. A git-based CMS (see CMS.md) edits these files directly.

// The team here is the starting point; once someone saves in /admin, the saved copy is shown instead.
const team = defineCollection({
  loader: file("src/content/data/team.json"),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    group: z.enum(["core", "advisor"]),
    bio: z.string(),
    photo: z.string(), // the pixel portrait in public/team, made by scripts/portraits.py
    linkedin: z.url().optional(),
    github: z.url().optional(),
    instagram: z.url().optional(),
    x: z.url().optional(),
    order: z.number(),
  }),
});

const testimonials = defineCollection({
  loader: file("src/content/data/testimonials.json"),
  schema: z.object({
    name: z.string(),
    cohort: z.string(),
    quote: z.string(),
    order: z.number(),
  }),
});

const faq = defineCollection({
  loader: file("src/content/data/faq.json"),
  schema: z.object({ question: z.string(), short: z.string(), answer: z.string(), order: z.number() }),
});

const programs = defineCollection({
  loader: file("src/content/data/programs.json"),
  schema: z.object({
    title: z.string(),
    commit: z.string(),
    body: z.string(),
    points: z.array(z.string()),
    order: z.number(),
  }),
});

const log = defineCollection({
  loader: file("src/content/data/log.json"),
  schema: z.object({
    type: z.enum(["init", "feat", "merge", "docs", "chore", "fix"]),
    message: z.string(),
    order: z.number(),
  }),
});

const partners = defineCollection({
  loader: file("src/content/data/partners.json"),
  schema: z.object({ name: z.string(), logo: z.string(), day: z.string(), order: z.number() }), // logo: on dark, day: on light,
});

const pages = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    kicker: z.string(),
    deck: z.string(),
    description: z.string(),
    cta: z.object({ label: z.string(), href: z.string() }).optional(),
  }),
});

const settings = defineCollection({
  loader: file("src/content/data/settings.json"),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    email: z.email(),
    joinForm: z.url(),
    apprenticeForm: z.url(),
    socials: z.array(z.object({ label: z.string(), href: z.url() })),
  }),
});

export const collections = { team, testimonials, faq, programs, log, partners, pages, settings };
