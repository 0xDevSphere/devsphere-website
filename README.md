# DevSphere

The website of DevSphere, RV University's open source and Web3 club.

**[Open the site](https://devsphere-web-web.kiseki-kiroku.workers.dev)**

![The raven flies through the valley from Holi to summer, Halloween, Diwali and Christmas](docs/media/seasons.gif)

One page, one valley. A raven carries a lantern along a power line and lights a lamp at every place it reaches: the
workshop, the hackathon barn, the open-source building, the arcade, the team's village. Everything you see is pixel art
drawn by code in the browser. There are no sprite sheets.

## Through the year

The valley follows the visitor's clock and calendar. On the welcome screen anyone can pick another time, season or festival.

| Holi | Halloween |
|---|---|
| ![Holi: blossom, powder colours and bunting around the old tree](docs/media/holi.png) | ![Halloween: a skeleton raven under a red moon, hooded people with candles](docs/media/halloween.png) |
| **Diwali** | **Christmas** |
| ![Diwali: lamps along the lane and sky lanterns over the open-source building](docs/media/diwali.png) | ![Christmas: snow, presents and a sleigh pulled by ravens](docs/media/christmas.png) |

## Story mode

[![The raven becomes a girl with a lantern in a city that has turned into letters](docs/media/story.png)](public/video/film.mp4)

Finish the five small quests on the page (the flag at the top; a box can also be ticked by hand) and a second world opens at `/city`, over the page. The raven waits in the street; press *Enter story mode* and a
65 second film plays with voices and a recorded score. Then you play.

**The Last Backup.** The whole world runs on one machine. Somebody gave an unsigned program full access, and it wrote over the city's memory. Everything it
touched turned into letters. You are the raven: walk the streets, turn the world over to its backup, and bring five blocks of memory home. At the end you design your own contribution card.

| | |
|---|---|
| ![The repaired city at night with the fox beside her](docs/media/city.png) | ![The backup: the same place as a snowy valley](docs/media/valley.png) |
| Walk with WASD, the arrow keys or a click. `E` acts, `Q` turns the world over, `Space` flies. | The fox is lost in the city, the wolf in the valley. Free them, and each walks with you in its own world. |

![The card maker: a live picture and its many choices](docs/media/card.png)

Press **Save** in the menu, or the story starts from the beginning next time. Only the end is kept by itself: whoever comes back then stands at the pier, and can play again or change the card. Phones are held sideways. To play without the quests, open `/city` yourself; `/city#film` starts with the film.

## Inside

| Welcome wall | Arcade |
|---|---|
| ![A wooden wall with the DevSphere sign, the raven and a window onto the valley](docs/media/welcome.png) | ![An arcade game with its keys and the best scores](docs/media/arcade.png) |
| Scroll and it burns away from your pointer. Type `help` on it. | Five small games: Glide, Calm, Roofs, Tower and Tram. Each plays by itself until you start it. Scores stay on your device. |

- An events calendar with days you can press, and a notice that flies under the balloon.
- Team portraits as pixel art.
- No boxes: words stand in clear sky, and the valley comes back below them.
- Slow devices get an easier picture by themselves.
- Ambient sound that changes with the hour, season and place. Muted until you turn it on.
- Works without motion, without WebGL and with the keyboard alone.

<p>
  <img src="docs/media/phone.png" width="280" alt="The workshop on a phone, autumn morning">
  <img src="docs/media/phone-night.png" width="280" alt="The hackathon barn on a phone, Christmas night">
</p>

## Run it

You need Node 22.23.4 or newer and pnpm.

```sh
pnpm install
cp .env.example .env             # then put any password in it, for the local admin panel
pnpm db                          # only for the admin panel: a local database, needs podman or docker
pnpm dev                         # http://localhost:4321
```

To see a certain moment, add it to the address: `?hour=21&season=autumn&festival=diwali`.

| Command | What it does |
|---|---|
| `pnpm build` | Checks the rules of the games, then builds the site into `dist/` |
| `pnpm test` | Checks the rules of the arcade games, and that each can be played |
| `pnpm test:ui` | Drives the page in Chrome, including 136 screen sizes. Needs the site running |
| `node tests/game.mjs` | Checks story mode: rules, controls, the film's player. Needs the site running |
| `node tests/walk.mjs` | Plays the whole story, following only the game's own directions. Needs the site running |
| `node scripts/film.mjs` | Records the film again (Chrome and ffmpeg). Needs the site running |
| `pnpm test:admin` | Signs in to the local admin panel, edits, and puts everything back. Needs the site running |

The site runs on two hosts from the same code. **Cloudflare** builds every push to `main` of this repository and shows it at the address above;
it takes no file over 25 MiB. **Vercel** is for the club's own address. What differs is in `src/lib/host/`. If the game rules or the build fail, nothing is published.
The browser tests run on GitHub at the same time ([Checks](.github/workflows/check.yml)); they report a problem but do not hold back
the hosts. The admin panel needs a password and a place for its data: see [CMS.md](CMS.md).

## Change what it says

Events, team, notices and festival dates are edited in the admin panel at `/admin`. Everything else is in
`src/content/`. [CMS.md](CMS.md) explains both.

## Where things are

To change a section, open its file in `src/components/sections/` and the style file with the same subject. To add one, create
the file, list it in `src/pages/index.astro`, and give it a place in `build()` in `src/story/index.ts`. Run `pnpm format` before you commit.

| Path | What is there |
|---|---|
| `src/pages/index.astro` | The home page: only the list of its parts, in order |
| `src/components/sections/` | One file for each section: hero, programs, calendar, team and so on |
| `src/components/shell/` | What surrounds them: header, footer, loader, welcome wall, dialogs |
| `src/components/seo/`, `src/lib/seo.ts` | What search engines read |
| `src/pages/[...page].astro` | Longer pages at their own address, from `src/content/pages/` |
| `src/scripts/` | What the page does in the browser, one file for each job; `home.ts` starts it |
| `src/styles/` | One file for each subject. `global.css` sets the order; phones are in `phone.css` |
| `src/story/` | The valley: engine (`index.ts`), shaders, hours and seasons (`light.ts`), world, birds, sound, arcade |
| `src/pages/city.astro`, `src/scripts/city.ts`, `src/story/city/` | Story mode: page, controls, and the city itself. Its texts are in `words.ts` |
| `src/lib/` | Game rules, stored content and its checks |
| `src/pages/admin.astro`, `src/scripts/admin/`, `src/pages/api/` | The admin panel and its server part |
| `docs/` | Requirements: [PRD.md](docs/PRD.md), [Word](docs/DevSphere-PRD.docx), [PDF](docs/DevSphere-PRD.pdf). Edit the first; `uv run --with python-docx scripts/prd.py` makes the other two |
| [DESIGN.md](DESIGN.md) | Colours, type and the rules of the world |

Built with Astro, on Cloudflare and Vercel. Sounds, music and voices: [credits](public/sounds/CREDITS.md). Fonts: Jersey 10 and Familjen Grotesk (SIL OFL).

## Licence

Copyright 2026 DevSphere, RV University. The code is free software under the [GNU GPL](LICENSE), version 3 or later: you may use, change
and share it, and if you share your version, its code must stay open under the same licence.
Photos and portraits of members, the DevSphere name and logo, and partner logos are not included. The sounds and fonts keep their own licences.
