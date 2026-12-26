import { z } from "astro/zod";

const line = (max: number) => z.string().trim().min(1).max(max);
const link = z.union([z.literal(""), z.url({ protocol: /^https$/ })]).default(""); // https only: these become links on the public page
const day = z.iso.date();
export const FESTIVALS = ["newyear", "holi", "eid", "halloween", "diwali", "christmas"] as const;

export const siteSchema = z.object({
  version: z.number().int().min(0),
  events: z
    .array(
      z
        .object({
          id: line(40),
          title: line(80),
          date: day,
          until: z.union([z.literal(""), day]).default(""),
          time: z.string().trim().max(40).default(""),
          place: z.string().trim().max(80).default(""),
          link,
          note: z.string().trim().max(240).default(""),
          announce: z.boolean().default(true),
        })
        .refine((e) => !e.until || e.until >= e.date, {
          message: "The last day is before the first day",
          path: ["until"],
        }),
    )
    .max(300),
  notice: z.object({
    text: z.string().trim().max(90),
    link: z.union([z.string().regex(/^#[a-z-]+$/), link]),
    until: z.union([z.literal(""), day]),
  }),
  team: z
    .array(
      z.object({
        id: line(40),
        name: line(60),
        role: line(60),
        group: z.enum(["core", "advisor"]),
        bio: z.string().trim().max(240).default(""),
        photo: z
          .string()
          .regex(/^\/(team|photo)\/[\w-]+\.png$/)
          .or(z.literal("")),
        github: link,
        linkedin: link,
        instagram: link,
        x: link,
      }),
    )
    .max(60),
  festivals: z.array(
    z.object({
      id: z.enum(FESTIVALS),
      name: line(40),
      on: z.boolean(),
      before: z.number().int().min(0).max(14),
      after: z.number().int().min(0).max(14),
      dates: z.array(day).max(40),
    }),
  ),
});
export type Site = z.infer<typeof siteSchema>;

const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
/** The days each festival dresses the site: [id, name, first day, last day, the day itself]. */
export const spans = (f: Site["festivals"]) =>
  f
    .filter((x) => x.on)
    .flatMap((x) => x.dates.map((d) => [x.id, x.name, shift(d, -x.before), shift(d, x.after), d] as const));
