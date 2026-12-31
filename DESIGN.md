# Design system: DevSphere, "The branch"

One page, Astro on Cloudflare (preview) and Vercel. Content lives in `src/content/` and the admin panel (see CMS.md); the hero, apprenticeship steps and arcade games are in code.

## Dials
VARIANCE 7 | MOTION 7 | DENSITY 4

## Story (told by the picture, never by captions)
The power line is a Git branch: every pole is a commit. A raven carries one commit along it. Each place is dark until
the raven lands and lights its lamp, then powers on; the header counts the lamps; one more bird joins the flock at every stop; more windows light up across the valley.
At the end the raven lands on the tower and the beacon comes on. It set out alone and arrives with a flock: that is the club.

## Signature (exactly one)
**The branch you travel**: line, commits, flock and lights all follow how far you have come.

## Time
Sky, sun, moon phase and page colours follow the visitor's own clock (`CLOCK` in `src/story/light.ts`; night is 18:18 to
05:36). The clock in the header moves the valley to any
hour until it is told to use the visitor's time again. `?hour=21` in the address starts at another time.

## Welcome
A workshop wall with an LED sign, the raven sitting on it, and a window onto the real valley behind. Three choices (time, season,
festival) change what is outside. Scrolling (or Enter) burns the wall away in the raven's cold fire, starting at the pointer.  It is gone
for that visit and back on the next one (`src/story/welcome.ts`). Hidden on it: eyes in the knotholes, letters that switch off, a raven
that reacts, and a prompt that answers when you type (`help` lists some words).

## Seasons, festivals, sound
Seasons and festivals follow the date and dress the whole site: land, trees, weather, garlands, the raven's hat. One land colour family
per season. Each festival also changes the trees and what falls from the sky (petals, powder, leaves, snow, ash). Halloween is its own dark world:
red moon, dead trees, hooded people, and a skeleton raven (`mood.cursed`). The clock panel can try any of them; so can `?hour=21&season=autumn&festival=diwali`. Ambient sound (`src/story/sound.ts`, credits in
`public/sounds/CREDITS.md`) changes with hour, season and place, is muted until the visitor turns it on.

## Text
One line per section, and at most four short facts under it, always in sight. Only the owl's answers fold.

## Words inside the world
Some words belong to the scene: names painted on the workshop, barn, open-source building and
books, the notice on a cloth under a hot air balloon, a few lines from the raven, and the owl's short answer to each question.
Everything needed to understand or join the club is also normal page text, so nothing depends on the scene.

## Life
Students walk the lane, stop, sit, use phones, cheer when a lamp lights and wave at the pointer; wind turbines turn, solar panels and server racks stand by the road, drones carry parcels, sheep graze, boats sail, a train crosses the viaduct, chimneys smoke, trees and grass move
with the wind. The raven carries a soul lantern (cold blue fire); at the end it hangs in the tower and lights the beacon.

## Screens
Wide: words beside the scene. Tall (`STACK` in `src/story/light.ts`, same rule in `src/styles/phone.css`): scene on top, and the words held at the
bottom of the screen while the raven arrives, so no screen is empty. Sideways
phones: narrower columns. `node tests/ui.mjs sizes` checks every phone and tablet size, both ways up.

## Palette
Each colour has one job. Ink `#28325a`: words and structure · Paper `#fbf4e6`: windows that open · Veil `#dfe9ee`: what the scene fades to behind words · Straw `#e2b23c`: light and the main button ·
Teal `#2f6f86`: the raven's fire, Git and focus · Rose `#a83a63`: club news only. Night swaps the variables under `[data-sky="night"]` in `base.css`.
Muted, never neon. No green, no orange, no monochrome.

## Type
Jersey 10 (headings, buttons, names) and Familjen Grotesk (everything read). Nothing else.

## Words without boxes
No cards, frames or panels on the page. Words stand in the scene, and on their side there is only clear sky in the colours of the hour; below them the valley is back in full colour
(`shades()` in `src/story/index.ts`, the last shader in `shaders.ts`). Beside the scene the fade comes from the edge of the screen; on tall screens, and for the
team and the partners, it rises from below. The menu has the same fade under it, and words are cut where the menu begins. The raven and the owl speak in plain words
edged with `--veil`. Only things that open over the page (profiles, documents, the clock) are windows with a frame.

## Buttons
A flat block of ink with paper words, gold under the pointer. The second choice is only an outline. No shadows, no edges.

## Logo
The club's own mark (`src/components/Logo.astro`), top left on every page and as the browser icon. The raven is the guide, not the logo.

## Rules
Square corners · no index numbers or decorative dots near headings · no filler or invented numbers ·
text always has clear sky behind it, never bare moving scenery · tap targets 44 px and up ·
no copied layouts, art or code from reference sites.

## Scene (`src/story/`)
- `paint.ts` pixel painter · `world.ts` valley and buildings · `birds.ts` raven and owl · `index.ts` WebGL2 engine.
- Depth is real perspective: the `GROUND` shader finds each px's place on the valley floor (roads, furrows, river, rolling hills), and trees,
  houses and street lamps stand on it at nine distances (`ROWS`). The ground is drawn in strips between the rows, so hills hide what is behind them; `hill()` exists
  in both the shader and the code and must stay the same. Things are painted at the exact size of each, never scaled.
- Everything is painted in code while the loader runs, then drawn as textured quads at 1/2 to 1/4 resolution.
- A colour written `"!#rrggbb"` is a lamp: dark glass until its place is powered, then lit.
- To add a section: a `data-stop` element, and a perch (plus things, with `flag` set to the stop) in `build()`, in page order.
- Team portraits: `scripts/portraits.py` turns each photo into a 72 px portrait (same size, same eye line, same background).
- Arcade: `src/lib/games.ts` is the rules of the five games and a player for each, `src/story/arcade.ts` the screen, keys and scores, `tests/games.test.ts` the proof. A game plays itself until it is started. The arcade opens only from its button or its door, as a dialog; pressing a machine picks its game.
- A secret: three presses on the lit books in the old tree open the admin password window (`src/scripts/books.ts`). The server still checks the password.
- Paused when the tab is hidden. Reduced motion, no WebGL2 or no JS: the plain page on a gradient, complete.

## Slow devices
`src/story/pace.ts` watches the time of each frame in both worlds. Below 28 frames a second the picture is made with half the px, then with larger ones. It never steps down on a
device that keeps up, and the step is remembered for the visit.

## Story mode (`/city`, `src/story/city/`)
"The Last Backup": the whole world is one machine. The city is the running copy, the snowy valley its backup. Someone gave an unsigned program full access and it wrote over the
memory. She, the raven, brings five memory blocks home. Opens when the five quests on the main page are done.
- Letters are damage. Pixels are what is healthy or repaired.
- One step at a time: an arrow and a column of light always show where to go. Q turns the world over, 180 degrees.
- She frees the fox in the city and the wolf in the valley. Each walks with her in its own world, only after it is free.
- The home page opens story mode over itself, so its sound may start at once. First the raven in the street, then the film.
- A sign at every alley names the next street, light runs along the ground towards it, and the camera shows a street once when it opens.
- The crew holds copies, one of them changed: she compares three and trusts what two of them say. After that each of them has a short chat (`src/story/city/chats.ts`): it follows the role in the admin panel. Never invent facts about a person; those are in their profile.
- The contribution card (`src/story/card.ts`): `CHOICES` lists everything a visitor can pick, `GROUPS` under which tab; a new answer goes at the end of its list (cards are kept by number), "My own" stays last. Any name will do: not everyone has GitHub.
- The team in the valley (`src/story/city/crew.ts`): everyone looks like their own photo. A new member gets a made-up look until one is drawn.
- Nothing is saved until Save in the menu is pressed. Phones are asked to turn sideways.
- People set the size of everything: she is 69 px high, others 57. Doors are 73 to 76 px, a floor is 46, a street lamp 104. Make the building bigger, not only its door.
- `film.ts` is the shot list of the film and `film.json` what is said. `node scripts/film.mjs` films it frame by frame into `public/video/film.mp4`, and `film-small.mp4` for phones. It is filmed at dusk (`?film&hour=18.8`), when lamps are lit; the colours are named in the file (bt709), or players show them pale.
- `scripts/voices.py` speaks the lines with an open voice model and `scripts/score.py` plays the score from recorded instruments and real footsteps.

## Licences
Ambient sounds: see `public/sounds/CREDITS.md`. Jersey 10 and Familjen Grotesk: SIL OFL via fontsource. Content and photos: DevSphere, RV University.
