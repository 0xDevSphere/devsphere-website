# Editing the site

## Admin panel: `/admin`

Events (press the days in the calendar, then *Add an event*), team and founders (add, remove, reorder, position, photo, GitHub, LinkedIn, Instagram, X), the balloon notice and
festival dates. Changes show on the site as soon as they are saved; no code and no rebuild.

- The password is a secret on the server, never in this repository. Set or change `ADMIN_PASSWORD` in Vercel under
  Settings, Environment Variables, then redeploy. Until it is set, nobody can sign in.
- The panel needs a database: in Vercel open Storage, add Upstash Redis and connect it to the project, then redeploy.
- On Cloudflare no database is needed: the data is in the Worker itself (`src/worker.ts`), and the password is a secret of the Worker (`pnpm wrangler secret put ADMIN_PASSWORD`).
  Without one the site still works and shows the files below. Previews that share the database change the real content.
- On your own computer: copy `.env.example` to `.env`, put a password there and run `pnpm db` (needs podman or docker). Git ignores `.env`.
- Five wrong tries lock that visitor out for 15 minutes. A sign-in lasts 12 hours.
- Press a name to open it. Any photo becomes a pixel portrait in the browser: move and zoom it, use "Clear behind" to drop a plain
  background, then press Use this portrait. The original photo is never uploaded.
- Saved something by mistake? Open "Earlier saves", load the version you want, look it over, then press Save. The last ten are kept.
- For social links a username is enough.
- Data is kept in Upstash Redis (`store` in `src/lib/store.ts`). The rules for it are in `src/lib/schema.ts`.

Everything else is edited in files:

## How content is stored

All editable content lives in `src/content/`. Components never hardcode copy.

| File | What it controls |
|---|---|
| `data/settings.json` | Site name, tagline, contact email, join and apprentice form links, socials |
| `data/festivals.json` | Festival dates by year. Eid dates are estimates: correct them in the admin panel |
| `data/team.json` | The starting team. Once the panel has saved, the panel's list is the one shown |
| `data/testimonials.json` | Member quotes |
| `data/faq.json` | FAQ |
| `data/programs.json` | "What we run" entries |
| `data/log.json` | Not shown at the moment |
| `data/partners.json` | Partner logo strip |
| `pages/*.md` | Apprenticeship, careers, code of conduct, scam warning (open as dialogs from the footer) |

Schemas are in `src/content.config.ts`. A bad edit fails the build, so a broken
entry never reaches production.
