# CMS readiness

The site is CMS-ready now; no CMS is installed yet.

## How content is stored

All editable content lives in `src/content/`. Components never hardcode copy.

| File | What it controls |
|---|---|
| `data/settings.json` | Site name, tagline, contact email, join and apprentice form links, socials |
| `data/team.json` | Core team and advisors (photo, role, links, order) |
| `data/testimonials.json` | Member quotes |
| `data/faq.json` | FAQ |
| `data/programs.json` | "What we run" entries |
| `data/log.json` | The `git log` panel in the hero |
| `data/partners.json` | Partner logo strip |
| `pages/*.md` | Apprenticeship, careers, code of conduct, scam warning |

Schemas are in `src/content.config.ts`. A bad edit fails the build, so a broken
entry never reaches production.

## Recommended CMS: Keystatic (git-based)

- Edits are commits to the repo, so Vercel rebuilds and redeploys automatically.
  Public pages stay static, with no database and no runtime cost.
- The admin UI lives at `/keystatic`, with login through GitHub.
- It maps onto the JSON and markdown files above with no migration.

## Steps when you are ready

1. `pnpm astro add @astrojs/vercel @astrojs/react @astrojs/markdoc`, then `pnpm add @keystatic/core @keystatic/astro`
2. Add the `keystatic()` integration and `adapter: vercel()` to `astro.config.mjs`.
   Keep `output: "static"`; only the admin route becomes on-demand.
3. Write `keystatic.config.ts` that mirrors `src/content.config.ts`, one
   collection or singleton per file above.
4. Create a GitHub App for the org (Keystatic walks you through it at `/keystatic`)
   and set `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET` and
   `KEYSTATIC_SECRET` in Vercel.

Alternatives: Decap CMS (git-based, no React needed, plainer UI), or a hosted
headless CMS such as Sanity. A hosted CMS needs a webhook that triggers Vercel
rebuilds, and it moves content out of the repo.
