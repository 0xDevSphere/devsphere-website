# Design System: DevSphere v4 — Client: DevSphere (Open Source & Web3 club, RV University)

Complete rebuild. Astro 7 static + Tailwind v4 + three.js. Content stays in `src/content/` (CMS.md).
References: MNEMOS-ZERO (monochrome print), Connect-enhanced-kde (hairline tile UI),
StartUp01 (burn intro), ecell-rvu.vercel.app (full-width wordmark, live IST clock),
dogstudio.co (persistent WebGL subject, big thin list rows).

## 0. Dials
VARIANCE: 8 | MOTION: 8 | DENSITY: 3

## 1. Atmosphere
A photocopied club zine on a dark screen: four ink-and-paper tones, square corners, heavy
expanded capitals, mono metadata. One point cloud lives behind the page and changes shape as
you read.

## 1b. Signature element (exactly one)
**The Unrolling Sphere**: the "sphere" in DevSphere is a three.js point cloud that unrolls
into the club's git branch graph, then an orbit, then closes again as you scroll.
Sustained in: every home section (`data-stage`), every sub-page header, the theme ink, and the
burn intro, which opens onto it. Vertical `git log --graph` on phones.

## 2. Palette (strict monochrome: no hue, no accent colour)
| Role | Dark | Light |
|---|---|---|
| paper, canvas | `#0C0C0B` | `#E6E6E2` |
| tile, Connect-style surface | `#121211` | `#DCDCD7` |
| ink, text, borders, solid buttons, points | `#E6E6E2` | `#0C0C0B` |
| ink-soft, secondary text, cloud points | `#9B9B98` | `#4A4A48` |
| rule, hairlines | `#2C2C2A` | `#B4B4B0` |

Emphasis comes from inversion (ink fill, paper text), never from a hue. Logos sit on a fixed
`#121211` tile because several are white-only.

## 3. Typography (two families)
- **Archivo** (variable, `wdth` 62–125): display in capitals at `font-stretch:125%` weight 800;
  big list rows at weight 200; body at 100%.
- **IBM Plex Mono**: labels, nav, metadata, times, hashes.
- Banned: Inter, Geist, serif italics, gradient text.

## 4. Components
- Radius 0 everywhere (`border-radius: 0 !important`).
- Buttons: 2px ink border, hard 4px offset `press` shadow that collapses on `:active`. Solid or line.
- Tiles: Connect-style hairline squares; hover draws a 2px ink outline. The lead tile is inverted.
- No eyebrow labels, kicker dots, index numbers or pointers near headings.
- Loading: the scene fades in after its first frame; content never waits for it.
- Error: no WebGL means no scene and no intro; the page is complete either way. 404 is `fatal: no such ref`.

## 5. Layout
`max-w-[1440px] px-5 md:px-10`. Hero `min-h-[100dvh]`. One column under 768px, no horizontal
scroll, tap targets ≥ 44px.

## 6. Motion
- **Burn intro** (home, every visit): the DEVSPHERE outlines (Archivo wdth 125 / wght 900,
  converted to paths in `Wordmark.astro`) are traced in ink glyph by glyph on a sheet that is the
  inverse of the theme. The burn is plain scroll: it is scrubbed by scroll position in both
  directions, so scrolling back up re-forms the sheet. It never collapses (StartUp01's shader and
  scrub, with GSAP replaced by an equivalent exponential catch-up). The header and hero are inert
  under the sheet, and the header slides in once the page is open. "Skip intro" smooth-scrolls
  past the runway. Off for reduced motion, `?nointro` and no JS.
- **Scene**: damped stage params, paused when hidden and while the sheet covers it, DPR ≤ 2,
  3600 points on phones and low-end devices, fades out past the last stage. The points gather
  from a scatter as the sheet burns, and the theme ink pushes them outward for a moment.
- **Ink bleed theme switch**: codemure's spread maths (directional lobes, boiling domain warp,
  tendrils, paper fibres, cleanup soak to the far corner) baked into 91 `clip-path: polygon()`
  keyframes on `::view-transition-new(root)`, 2.2s smootherstep, from the click point or from the
  toggle when using the keyboard. A colour cross-fade takes over without View Transitions or with
  reduced motion. Port of MNEMOS-ZERO's `viewInk.ts`.
- **Backdrop** (`lib/field.ts`): after Dogstudio, the Programs list owns colour. Hovering a
  program (scrolling to it on touch) cross-fades the whole backdrop to that program's deep
  gradient (blue, wine, indigo, slate) over 1.2s with a soft light behind the scene; every
  other section stays on the plain paper tone. No splashes.
- **Hero**: corner-bracket frame, tag strip, typed cursor. An optional illustration (line
  art on light paper) goes in `src/assets/hero/`; it is inverted to light lines in dark mode.
- CSS animates only transform/opacity; all motion sits behind `prefers-reduced-motion`.

## 7. Anti-patterns (BANNED)
Rounded corners · any accent hue (no green, no orange) · emojis · Inter · glows · gradient text ·
eyebrow tags and pills · decorative dots · index numbers beside headings · filler copy
("Elevate", "Seamless", "Scroll to explore") · invented stats · spinners · custom cursors.

## 8. Sources & licences
- Ink bleed: codemure-official/ink-bleed-theme-changer, MIT, `src/lib/LICENSE-codemure.txt`.
- Burn shader: Ksenia Kondrashova (CodePen, MIT), via StartUp01; `src/lib/burn.ts`.
- UI checks: `pnpm test:ui` (playwright-core + local Chrome) against the dev server.
- three.js (MIT). Archivo, IBM Plex Mono (SIL OFL) via fontsource.
- Content and photos: DevSphere, RV University.
