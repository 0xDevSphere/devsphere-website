// @ts-check
// Merge Quest: the DevSphere home page as a pixelcore level (pixelcore, MIT: engine/LICENSE).
// One plan per mood (night = dark theme, day = light) gives the picture and the collision; the sky and backdrop are
// painted stages. Scrolling sets a target x and an autopilot walks the hero there (jumping the branch's ledges);
// a key press hands the hero to the player until they let go. The page reads where the hero is (onTick) and shows
// the zone's panel; commits are pickups the page counts.
import planNight from './plan-night.json';
import planDay from './plan-day.json';
import {
  createApp, STEP, setFrame, bakeScene, blockoutScene, planGrid, planShapeBox, Z, FACE_MIN_H,
  rampFrom, buildPalette, registerPalette, hexToLinear,
  shapeMask, shapeFn, formRelief, formPlane, patternOf, paintSurface,
  createTilemap, createMoverWorld, createPlatformer, createPilot, createCamera, createHero,
  createWind, createLife, createLamp, createCollider, createTriggers,
  skyGradient, starField, discBody, cloudField, Plate, ridgeline, scallopLine, plateTexture, planeTones,
} from './engine/pixelcore.js';
import { COMMITS, NPCS, CREW as CREW_IDS, HERO_ID, START, GOAL } from './zones.js';
import { lookOf, CAST_RAMPS } from './cast.js';

const W = 480, H = 270;
const S = setFrame(W, H), px = S.px;

const COMMIT = [0x8c8a84, 0xd8d4c8, 0xf6f2e6];

/** Everything that differs between night and day: the plan's picture, its light, the painted air. @param {any} plan */
function mood(plan, name) {
  const night = name === 'night';
  const PLAY = (plan.planes.find((/** @type {any} */ p) => p.depth === 0 && p.name !== 'sky') ?? {}).name;
  const isSlab = (/** @type {any} */ s) => s.plane === PLAY && s.material?.cast === 'slab' && s.figure !== true;
  const B = blockoutScene(plan, { view: [W, H], figures: false });
  const ART = blockoutScene({ ...plan, shapes: plan.shapes.filter((/** @type {any} */ s) => !isSlab(s)) }, { view: [W, H], figures: false });
  const GRID = planGrid(plan, [W, H], { slopes: true });
  const slab = plan.shapes.filter(isSlab).sort((/** @type {any} */ a, /** @type {any} */ b) => b.shape.box?.[2] * b.shape.box?.[3] - a.shape.box?.[2] * a.shape.box?.[3])[0];
  const GR = (slab && plan.palette.ramps[slab.material.ramp]) || [0x2b313c, 0x454d5a, 0x5f6878, 0x848e9d, 0xa9b3c2];
  const GBODY = Math.min(GR.length - 2, Math.max(1, slab?.material.body ?? GR.length >> 1));
  const HAZE = plan.light.haze.color;
  const SKYT = night ? rampFrom([0x0c0d11, 0x121419, 0x181b21, 0x1f2229, 0x272a32, 0x30333c, 0x3a3d47, 0x444852], 8)
    : rampFrom([0x8e959d, 0xa0a6ad, 0xb0b5bb, 0xbec2c7, 0xcacdd1, 0xd4d7da, 0xdddfe1, 0xe5e6e8], 8);
  const STAR = [0x4c4f58, 0x8c909a, 0xe6e8ee];
  const MOON = rampFrom(night ? [0x4a4e56, 0x8a8e96, 0xcfcfca, 0xf4f2ea] : [0xc4c7cb, 0xd8dadc, 0xeceded, 0xfafafa], 6);
  const CLOUD = night ? rampFrom([0x16181d, 0x22252c, 0x31353e, 0x4a4e58], 4) : rampFrom([0xb4b8bd, 0xcdd0d3, 0xe6e7e9, 0xf6f6f6], 4);
  const STONE = night ? rampFrom([0x1a1c21, 0x2a2d34, 0x3c4049, 0x555963, 0x6e727c], 6) : rampFrom([0x6c7076, 0x868a90, 0x9ea2a7, 0xb4b7bb, 0xc8cacd], 6);
  const LEAF = night ? rampFrom([0x0c0d10, 0x16181c, 0x22252b, 0x30343b, 0x3e424a], 6) : rampFrom([0x50545a, 0x63676d, 0x777b80, 0x8b8f93, 0x9ea1a5], 6);
  const zOf = (/** @type {string} */ n) => (B.stack.planes.find((/** @type {any} */ p) => p.name === n) ?? { z: 0.7 }).z;
  const FAR_T = planeTones(STONE, zOf('far'), HAZE, 3), MID_T = planeTones(LEAF, zOf('mid'), HAZE, 3, { strength: 0.6 });

  /** @type {any} */
  const air = {
    name: 'air', paint(/** @type {any} */ ctx) {
      const L = ctx.layers.sky, seed = ctx.seed;
      skyGradient(L, 0, 0, L.w, L.h, SKYT, { seam: 5, warp: 7, curve: 1.3, glow: { x: 392, y: 40, r: 150, ry: 90, steps: 2 }, seed });
      if (night) starField(L, 0, 0, L.w, 150, STAR, { density: 9, emis: 60, seed, mask: (x, y) => Math.hypot(x - 392, y - 40) > 40 });
      discBody(L, 392, 40, 9, MOON, { light: [-0.5, -0.3], phase: night ? 0.2 : 0, spots: night ? 3 : 0, seed });
      const P = new Plate(L.w, L.h);
      cloudField(P, { top: 70, bottom: 120, cover: 0.32, cell: [130, 16], tones: { shade: 1, body: 2, lit: 3, rim: 4 }, light: [1, -0.6], seed: seed + 3 });
      cloudField(P, { top: 130, bottom: 165, cover: 0.4, cell: [90, 12], tones: { shade: 1, body: 2, lit: 3 }, light: [1, -0.6], seed: seed + 4 });
      P.flush(L, CLOUD);
    },
  };
  /** @type {any} */
  const backdrop = {
    name: 'backdrop', paint(/** @type {any} */ ctx) {
      const far = ctx.layers.far, mid = ctx.layers.mid, seed = ctx.seed;
      const A = new Plate(far.w, far.h);
      ridgeline(A, { base: 0.6, amp: 0.2, tone: 2, lit: 3, dark: 1, lightX: 1, x0: 760, x1: far.w, seed });
      A.flush(far, FAR_T);
      const M = new Plate(mid.w, mid.h);
      scallopLine(M, { base: 0.76, tone: 3, rMin: 9, rMax: 20, x0: 640, x1: mid.w, seed: seed + 1 });
      scallopLine(M, { base: 0.84, tone: 1, lit: 2, rMin: 6, rMax: 14, lightX: 1, x0: 700, x1: mid.w, seed: seed + 2 });
      plateTexture(M, 1, 2, seed, { amount: 0.3 });
      M.flush(mid, MID_T);
    },
  };
  /** The ground, from the grid's own tiles: strata on a relief body, the top two px facing up. @type {any} */
  const ground = {
    name: 'ground', paint(/** @type {any} */ ctx) {
      const P = ctx.layers.surface, s = ctx.surface, seed = ctx.seed;
      const body = shapeMask(s.solid, s.w, s.h), crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 2 ? 1 : 0));
      paintSurface(P, body, formRelief({ surface: s, round: px(8), bumps: [[0.02 / S.k, S.len(9)], [0.06 / S.k, S.len(4)]], seed }),
        { ramp: GR, body: GBODY, pattern: patternOf('courses', { cell: [px(46), px(7)], seed: seed + 1 }), wear: 0.35, occ: 255, seed: seed + 1 }, { z: Z.SURFACE });
      paintSurface(P, crust, formPlane({ pitch: 60 }), { ramp: GR, body: GBODY + 1, occ: 255 }, { z: Z.SURFACE, ztest: false });
    },
  };
  const palette = `quest-${name}`;
  registerPalette(palette, buildPalette({ colors: B.colors, ramps: [...CAST_RAMPS, COMMIT, SKYT, STAR, MOON, CLOUD, FAR_T, MID_T] }));
  const ENV = B.stack.apply({ ...B.env, palette, areas: [], bloom: { halo: 0 }, lights: { dither: 0.02 } });
  const LIGHTS = B.lamps.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const [w, h] = B.layerBox[l.layer], on = [0, 0];
    for (const s of plan.shapes) {
      const b = B.layerOf[s.plane] === l.layer && !s.figure && planShapeBox(s.shape), u = b && l.x / w - b[0], v = b && l.y / h - b[1];
      if (b && u >= 0 && u <= b[2] && v >= 0 && v <= b[3]) on[/light|opening/.test(s.role) ? 0 : 1]++;
    }
    return { name: `lamp${i + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', intensity: 1, ...(on[0] && on[1] ? { soft: true, intensity: 0.3 } : {}) };
  });
  return { B, GRID, ENV, LIGHTS, palette, stages: [air, backdrop, ground, ...ART.stages] };
}

/**
 * Mount the level on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {{ mood: 'night' | 'day', picked?: number[], onTick?: (x: number, manual: boolean) => void, onCommit?: (i: number) => void }} o
 */
export async function mountQuest(canvas, o) {
  const MOODS = { night: mood(planNight, 'night'), day: mood(planDay, 'day') };
  const { GRID } = MOODS.night; // one geometry for both moods
  const AH = px(26), HERO_H = AH >= 20 && AH < FACE_MIN_H + 2 ? FACE_MIN_H + 2 : AH;
  const END = Math.ceil(HERO_H / 2);
  const MAP = createTilemap(GRID, { inset: END });
  const groundAt = (/** @type {number} */ x, /** @type {number} */ y) => MAP.groundBelow(x, y - 2, H);
  // The hero is the tech lead; the rest of the core team stands round the fire (cast.js, from their photos).
  const HERO = createHero(lookOf(HERO_ID, HERO_H, { z: Z.HERO, name: 'hero', face: true, ground: groundAt }));
  const CREW = NPCS.map((x, i) => ({
    x, anim: /** @type {any} */ (null), fig: createHero(lookOf(CREW_IDS[i], HERO_H, { z: Z.ACTOR, name: `npc-${CREW_IDS[i]}`, face: true, ground: groundAt })),
  }));

  /** the first standing place at or after column x: [x, ground top] @param {number} x */
  const standAt = (x) => {
    for (let e = (END >> 3) + 1, tx = Math.max(e, Math.min(GRID.w - 1 - e, x >> 3)); tx < GRID.w - e; tx++)
      for (let ty = 1; ty < GRID.h; ty++) if (GRID.kinds[ty * GRID.w + tx] === 1 && GRID.kinds[(ty - 1) * GRID.w + tx] === 0) return [tx * 8 + 4, ty * 8];
    return [x, GRID.pxH - 8];
  };

  const picked = new Set(o.picked ?? []);
  let target = START, manualUntil = 0, tick = 0, last = { x: START, y: 240 }, current = /** @type {'night'|'day'} */ (o.mood);
  /** @type {{ i: number, at: number }[]} */ const flashes = [];

  // Keys reach the game only when focus is not on a control (Enter and Space keep working on links and buttons).
  const keys = {
    /** @param {string} type @param {(e: KeyboardEvent) => void} fn */
    addEventListener(type, fn) { addEventListener(type, (keys.map[type] = (e) => { if (!(/** @type {Element} */ (e.target))?.closest?.('a,button,input,textarea,select,summary,[contenteditable],dialog')) fn(/** @type {KeyboardEvent} */ (e)); })); },
    /** @param {string} type */
    removeEventListener(type) { removeEventListener(type, keys.map[type]); },
    /** @type {Record<string, any>} */ map: {},
  };

  /** @param {any} app */
  function sim(app) {
    const [sx, sy] = standAt(START);
    const cam = createCamera({ viewW: W, viewH: H, seed: app.seed });
    const world = createMoverWorld(MAP);
    const ctl = createPlatformer(world, sx - 4, sy - 16, { onEvent: (/** @type {string} */ t, /** @type {any} */ e) => app.events.emit(t, e) });
    const route = [{ to: target }];
    const pilot = createPilot(ctl, route);
    const wind = createWind({ x: S.len(10), gust: S.len(16), seed: app.seed });
    const zones = createTriggers({ spawn: { x: sx, y: sy } });
    COMMITS.forEach(([x, y], i) => !picked.has(i) && zones.add({ id: `c${i}`, kind: 'pickup', x: x - 3, y: y - 3, w: 6, h: 6, pad: 4 }));
    HERO.reset(ctl.anim.x, ctl.anim.y, 1);
    for (const n of CREW) { const [nx, ny] = standAt(n.x); n.fig.reset(nx, ny, -1); n.anim = { ...ctl.anim, x: nx, y: ny, vx: 0, vy: 0, grounded: true, state: 'idle', facing: -1 }; }
    cam.setScene({ pxW: GRID.pxW, pxH: GRID.pxH });
    cam.snap(ctl.body);
    const onTrigger = (/** @type {string} */ type, /** @type {any} */ z) => {
      if (type !== 'pickup') return;
      const i = Number(z.id.slice(1));
      picked.add(i);
      flashes.push({ i, at: tick });
      o.onCommit?.(i);
    };
    return { cam, world, ctl, route, pilot, wind, zones, onTrigger, life: /** @type {any} */ (null) };
  }

  /** @param {'night'|'day'} name @returns {any} */
  const scene = (name) => (/** @type {any} */ app) => {
    const M = MOODS[name];
    const baked = bakeScene({ grid: GRID, layers: M.B.stack.layers, stages: M.stages, view: [W, H], size: M.B.size, seed: M.B.seed });
    /** @type {any} */ let s;
    return {
      get camera() { return s.cam; },
      enter(/** @type {any} */ data) {
        s = sim(app);
        if (data?.x != null) { s.ctl.body.x = data.x - 4; s.ctl.body.y = data.y - 16; HERO.reset(data.x, data.y, 1); s.cam.snap(s.ctl.body); }
        s.life = createLife({ wind: s.wind, events: app.events, collider: createCollider({ tilemap: MAP }), view: [W, H], seed: app.seed, layers: M.B.stack });
        M.LIGHTS.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          const L = M.B.lamps[i], plane = M.B.stack.planes.find((/** @type {any} */ p) => p.name === L.layer);
          s.life.add(createLamp({ x: L.x, y: L.y, color: l.color, intensity: l.intensity, soft: l.soft, radius: L.radius, model: 'steady', important: i === 0, name: l.name, ...(plane ? { plane } : {}) }));
        });
        app.renderer.setEnvironment(M.ENV);
        app.renderer.preloadPalette(M.palette);
        app.setLayers(baked);
      },
      update(/** @type {number} */ dt) {
        tick++;
        const { world, ctl, route, pilot, wind, zones, life, cam } = s;
        const inp = app.input;
        if (inp.axisX() || inp.down('jump')) manualUntil = tick + 90; // the player has the hero; scrolling takes it back after 1.5 s idle
        const manual = tick < manualUntil;
        world.update(dt);
        if (!manual) {
          if (Math.abs(route[0].to - target) > 2) { route[0] = { to: target }; pilot.reset(); }
          // Far behind a fast scroll: cut to just short of the target and walk the rest.
          const d = target - ctl.anim.x;
          if (Math.abs(d) > 320) {
            const [nx, ny] = standAt(Math.round(target - Math.sign(d) * 140));
            ctl.body.x = nx - 4; ctl.body.y = ny - 16; ctl.vx = 0; ctl.vy = 0;
            HERO.reset(nx, ny, Math.sign(d));
            cam.snap(ctl.body);
          }
          pilot.update(dt);
        }
        ctl.update(dt, manual ? inp : pilot.input);
        if (ctl.body.y > GRID.pxH + px(40)) { const [nx, ny] = standAt(Math.round(ctl.anim.x)); ctl.body.x = nx - 4; ctl.body.y = ny - 40; }
        zones.update(ctl.body, s.onTrigger);
        HERO.update(dt, ctl.anim, wind.sample);
        for (const n of CREW) { n.anim.facing = ctl.anim.x < n.anim.x ? -1 : 1; n.fig.update(dt, n.anim, wind.sample); }
        life.actor(ctl.body, ctl.anim.vx, ctl.anim.vy);
        life.update(dt, cam);
        cam.update(dt, ctl.body);
        last = { x: ctl.anim.x, y: ctl.anim.y };
        o.onTick?.(ctl.anim.x, manual);
      },
      render(/** @type {any} */ r) {
        const { life } = s;
        life.draw(r.batch, 0, r.camera);
        for (const n of CREW) n.fig.draw(r);
        // Commits: a pale square that bobs and glints; taken, it flashes and rings out (scenes.md 8.26).
        r.batch.style({ z: Z.ACTOR, occ: 0, emis: 55, emisGI: null, outline: null, shade: 'flat' });
        COMMITS.forEach(([x, y], i) => {
          if (picked.has(i)) return;
          const bob = ((tick + i * 17) >> 4) % 2;
          r.batch.rect(x - 2, y - 2 - bob, 4, 4, COMMIT[1]).rect(x - 1, y - 1 - bob, 1, 1, COMMIT[2]);
        });
        r.fx.style({ blend: 'add', lit: false, gain: 1.2, z: 0 });
        COMMITS.forEach(([x, y], i) => { if (!picked.has(i) && (tick + i * 37) % 80 < 14) r.fx.star(x + 2, y - 3, 3, COMMIT[2], 0.8); });
        for (let k = flashes.length - 1; k >= 0; k--) {
          const f = flashes[k], tc = (tick - f.at) / 60, [x, y] = COMMITS[f.i];
          if (tc > 0.4) { flashes.splice(k, 1); continue; }
          if (tc < 0.22) r.fx.ring(x, y, 4 + tc * 90, 2, COMMIT[2], 0.8 * (1 - tc / 0.22));
          for (let g = 0; g < 4 && tc < 0.35; g++) { const a = g * 1.57 + 0.4, d = 6 + tc * 60; r.fx.star(x + Math.cos(a) * d, y + Math.sin(a) * d, tc < 0.15 ? 3 : 2, COMMIT[2], tc < 0.2 ? 1 : 0.5); }
          if (tc < 0.3) r.addLight({ x, y, color: [1, 0.97, 0.9], intensity: 0.8 * (1 - tc / 0.3), radius: 48, kind: 'point', soft: true });
        }
        HERO.draw(r);
        life.draw(r.batch, 1);
        life.drawFx(r.fx);
        life.lights(r);
        life.areas(M.ENV);
      },
      inspect() { const A = s.ctl.anim; return { x: Math.round(A.x), y: Math.round(A.y), target, picked: picked.size, mood: name }; },
    };
  };

  const app = await createApp({ canvas, width: W, height: H, seed: MOODS.night.B.seed, scenes: { night: scene('night'), day: scene('day') }, initial: current,
    input: { preset: 'platformer', source: keys }, rendererOptions: { depth: MOODS.night.B.stack.depth } });
  app.start();

  return {
    /** Where scrolling wants the hero (world px). @param {number} x */
    setTarget(x) { target = Math.max(START, Math.min(GOAL, x)); },
    /** Night or day: the same place, the hero where it stood. @param {'night'|'day'} m */
    setMood(m) {
      if (m === current) return;
      current = m;
      app.replace(m, last);
    },
    destroy() { app.stop(); app.input?.detach?.(); },
  };
}
