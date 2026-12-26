# Design system: DevSphere, "The branch"

One page, Astro on Vercel. Content lives in `src/content/` and the admin panel (see CMS.md); the hero, apprenticeship steps and puzzles are in code.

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
festival) change what is outside. Scrolling (or Enter) burns the wall away in the raven's cold fire, starting at the pointer. The notice board on the first screen burns the same way; on touch screens it follows the finger (`TOUCH` in `src/story/notice.ts`). It is gone
for that visit and back on the next one (`src/story/welcome.ts`). Hidden on it: eyes in the knotholes, letters that switch off, a raven
that reacts, and a prompt that answers when you type (`help` lists some words).

## Seasons, festivals, sound
Seasons and festivals follow the date and dress the whole site: land, trees, weather, garlands, the raven's hat. One land colour family
per season. Each festival also changes the trees and what falls from the sky (petals, powder, leaves, snow, ash). Halloween is its own dark world:
red moon, dead trees, hooded people, and a skeleton raven (`mood.cursed`). The clock panel can try any of them; so can `?hour=21&season=autumn&festival=diwali`. Ambient sound (`src/story/sound.ts`, credits in
`public/sounds/CREDITS.md`) changes with hour, season and place, is muted until the visitor turns it on.

## Text
One line per section. The rest folds into a terminal strip (`.term`) that prints its lines when opened.

## Words inside the world
Some words belong to the scene: the headline on a screen, names painted on the workshop, barn, open-source building and
books, the notice on a cloth under a hot air balloon, a few lines from the raven, and the owl's short answer to each question.
Everything needed to understand or join the club is also normal page text, so nothing depends on the scene.

## Life
Students walk the lane, stop, sit, use phones, cheer when a lamp lights and wave at the pointer; wind turbines turn, solar panels and server racks stand by the road, drones carry parcels, sheep graze, boats sail, a train crosses the viaduct, chimneys smoke, trees and grass move
with the wind. The raven carries a soul lantern (cold blue fire); at the end it hangs in the tower and lights the beacon.

## Screens
Wide: words beside the scene. Tall (`STACK` in `src/story/light.ts`, same rule in `src/styles/phone.css`): scene on top, and each card held at the
bottom of the screen while the raven arrives, so no screen is empty. Sideways
phones: narrower cards. `node tests/ui.mjs sizes` checks every phone and tablet size, both ways up.

## Palette
Each colour has one job. Ink `#28325a`: words and structure · Paper `#fbf4e6`: reading · Straw `#e2b23c`: light and the main button ·
Teal `#2f6f86`: the raven's fire, Git and focus · Rose `#a83a63`: club news only. Night swaps the variables under `[data-sky="night"]` in `global.css`.
Muted, never neon. No green, no orange, no monochrome.

## Type
Jersey 10 (headings, buttons, names) and Familjen Grotesk (everything read). Nothing else.

## Boards
Every box is a wooden board with one frame (`--wood`, `--frame` in `base.css`), like the one with the headline. Never a plain box with a coloured
line on one side. In winter snow lies on them as an uneven drift. The team's two houses share one wall and one roof colour.

## Logo
The club's own mark (`src/components/Logo.astro`), top left on every page and as the browser icon. The raven is the guide, not the logo.

## Rules
Square corners · no index numbers or decorative dots near headings · no filler or invented numbers ·
text sits on paper cards, never on moving scenery except the hero headline · tap targets 44 px and up ·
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
- Puzzles: `src/lib/git.ts` is the rules, `src/story/puzzles.ts` the screen, `tests/git.test.ts` the proof. The arcade opens only from its button or its door, as a dialog; pressing a machine picks its puzzle.
- Paused when the tab is hidden. Reduced motion, no WebGL2 or no JS: the plain page on a gradient, complete.

## Licences
Ambient sounds: see `public/sounds/CREDITS.md`. Jersey 10 and Familjen Grotesk: SIL OFL via fontsource. Content and photos: DevSphere, RV University.
