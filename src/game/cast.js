// @ts-check
// The core team as figures, each read from their photo (src/assets/team): hair, glasses, beard, what they wear.
// Clothes stay in greys (the site is monochrome); skin keeps its own tone. Built on the figure kit's biped:
// `over` is the shirt under an open jacket, `hairLen` long hair, and the small marks (glasses, shades, beard, curls,
// tie, lanyard, stole) are extra parts drawn round the head and chest joints.
import { rampFrom } from './engine/pixelcore.js';

export const SKIN = {
  fair: rampFrom([0x3a2620, 0x7a5444, 0xb48a72, 0xdcb49a, 0xf2d6c2], 6),
  wheat: rampFrom([0x2e1e18, 0x6a4636, 0x9e7258, 0xc89a7c, 0xe4c0a4], 6),
  brown: rampFrom([0x24160f, 0x52342a, 0x80583f, 0xa87a5c, 0xcca084], 6),
  deep: rampFrom([0x1a100c, 0x3e281e, 0x64442f, 0x8a6248, 0xb0866a], 6),
};
export const CLOTH = {
  black: rampFrom([0x0c0d10, 0x1a1c21, 0x2c2f36, 0x40444d], 6),
  navy: rampFrom([0x101218, 0x1e222c, 0x323844, 0x4a5260], 6),
  charcoal: rampFrom([0x16171a, 0x2c2e33, 0x4a4d54, 0x6c7079], 6),
  slate: rampFrom([0x2e3034, 0x52555b, 0x7c8087, 0xa6aab0], 6),
  ash: rampFrom([0x50535a, 0x7c8087, 0xa8acb2, 0xcfd2d6], 6),
  white: rampFrom([0x7a7d82, 0xb8bbbf, 0xe2e4e6, 0xfafafa], 6),
  denim: rampFrom([0x101216, 0x1c2028, 0x2e343e], 5),
};
export const HAIR = rampFrom([0x08080a, 0x1c1c20, 0x34343a], 5);
const INK = 0x0a0c11;

/**
 * Look per person. Keys: skin, top, over (shirt under an open jacket), legs, hairLen, build, hem, sleeve,
 * marks: glasses | shades | beard | stubble | curls | tie | lanyard | stole.
 * @type {Record<string, { skin: number[], top: number[], over?: number[], legs: number[], hairLen?: number, build?: number, hem?: number, sleeve?: 'short' | 'long', H?: number, marks?: string[] }>}
 */
export const LOOKS = {
  // navy blazer open on a white shirt, glasses, a short beard, short dark hair
  harshul: { skin: SKIN.wheat, top: CLOTH.navy, over: CLOTH.white, legs: CLOTH.navy, build: 1.05, marks: ['glasses', 'stubble'] },
  // black suit, white shirt, dark tie, short black hair
  amith: { skin: SKIN.deep, top: CLOTH.black, over: CLOTH.white, legs: CLOTH.black, build: 1.1, marks: ['tie'] },
  // pale blue-grey short-sleeved top, dark jeans, long hair, slight
  priyanka: { skin: SKIN.brown, top: CLOTH.ash, legs: CLOTH.denim, sleeve: 'short', hairLen: 0.2, build: 0.85, H: -2, marks: [] },
  // white tee with dark trim, long wavy hair
  maziha: { skin: SKIN.brown, top: CLOTH.white, legs: CLOTH.charcoal, sleeve: 'short', hairLen: 0.22, build: 0.85, H: -2, marks: ['curls'] },
  // dark top, long hair past the shoulders
  rabiya: { skin: SKIN.wheat, top: CLOTH.charcoal, legs: CLOTH.black, hairLen: 0.2, build: 0.85, H: -2, marks: [] },
  // black blazer on a white top, long straight hair (faculty advisor)
  merin: { skin: SKIN.fair, top: CLOTH.black, over: CLOTH.white, legs: CLOTH.black, hairLen: 0.18, build: 0.95, H: -1, marks: [] },
  // black #buidler tee, curly hair, glasses, beard
  taufeeq: { skin: SKIN.brown, top: CLOTH.black, legs: CLOTH.charcoal, sleeve: 'short', build: 0.95, marks: ['curls', 'glasses', 'beard'] },
  // pale grey shirt, a lanyard, dark shades
  samarth: { skin: SKIN.brown, top: CLOTH.ash, legs: CLOTH.charcoal, build: 1, marks: ['shades', 'lanyard'] },
  // long dark kurta with a stole, curly hair, round shades
  ritam: { skin: SKIN.wheat, top: CLOTH.charcoal, legs: CLOTH.charcoal, hem: 0.16, build: 0.9, marks: ['curls', 'shades', 'stole'] },
  // white shirt, glasses, a moustache, short hair
  yashas: { skin: SKIN.brown, top: CLOTH.white, legs: CLOTH.black, build: 1.05, marks: ['glasses', 'stubble'] },
};

/** Every ramp the cast uses, for the page's palette. */
const RIM = rampFrom([0x16181c, 0x3c3e44, 0x6a6e76], 4); // glasses rim and lens
export const CAST_RAMPS = [...Object.values(SKIN), ...Object.values(CLOTH), HAIR, RIM];

/**
 * createHero options for one person.
 * @param {string} id @param {number} H the hero's height @param {any} base shared options (z, name, ground, face …)
 */
export function lookOf(id, H, base) {
  const L = LOOKS[id], m = new Set(L.marks ?? []);
  const parts = /** @type {Record<string, any>} */ ({});
  if (m.has('curls')) parts.curls = { ramp: HAIR, layer: 'head' };
  if (m.has('beard') || m.has('stubble')) parts.beard = { ramp: HAIR, layer: 'head' };
  if (m.has('glasses') || m.has('shades')) parts.specs = { ramp: RIM, layer: 'head' };
  if (m.has('tie')) parts.tie = { ramp: CLOTH.black, layer: 'body' };
  if (m.has('lanyard')) parts.lanyard = { ramp: CLOTH.black, layer: 'body' };
  if (m.has('stole')) parts.stole = { ramp: CLOTH.black, layer: 'body' };
  const h = H + (L.H ?? 0);
  return {
    ...base,
    H: h, skin: L.skin, top: L.top, legs: L.legs, hair: HAIR, brow: HAIR[0], outline: INK, head: 0.32,
    ...(L.over ? { over: L.over, overSpan: [0.62, (L.hem ?? 0.36) + 0.02] } : {}),
    ...(L.hairLen ? { hairLen: L.hairLen } : {}),
    ...(L.hem ? { hem: L.hem } : {}),
    build: L.build ?? 1, sleeve: L.sleeve ?? 'long',
    parts,
    /** @param {any} fig @param {any} J @param {string} layer */
    add(fig, J, layer) {
      const P = fig.part, hu = J.headU, hv = J.headV, r = J.headR;
      if (layer === 'head') {
        if (P.curls) {   // a crown of curls: hair standing above and behind the cap
          fig.ellipse(hu - r * 0.25, hv + r * 0.55, r * 0.95, r * 0.55, P.curls);
          fig.ellipse(hu - r * 0.8, hv + r * 0.1, r * 0.45, r * 0.6, P.curls);
        }
        if (P.beard) {   // along the jaw, front of the face
          const full = m.has('beard');
          fig.capsule(hu + r * 0.05, hv - r * 0.62, hu + r * 0.75, hv - r * 0.55, full ? 1.1 : 0.6, full ? 0.9 : 0.5, P.beard);
        }
        if (P.specs) {   // a lens in front of the eye and the arm back to the ear; shades are a solid dark lens
          const ev = hv + r * 0.08;
          if (m.has('shades')) fig.capsule(hu + r * 0.35, ev, hu + r * 0.85, ev, 0.9, 0.9, P.specs);
          else fig.line(hu + r * 0.3, ev + 1, hu + r * 0.9, ev + 1, P.specs);
          fig.line(hu - r * 0.2, ev + 0.5, hu + r * 0.3, ev + 0.5, P.specs);
        }
      } else if (layer === 'body') {
        const nu = J.neckU, nv = J.neckV, cu = J.chestU;
        if (P.tie) fig.line(nu + 1, nv - 1, cu + 1.5, J.hipV + h * 0.12, P.tie);
        if (P.lanyard) fig.line(nu + 0.5, nv - 0.5, cu + 1, J.chestV - h * 0.06, P.lanyard);
        if (P.stole) fig.capsule(nu + 0.5, nv, cu + 1, J.hipV - h * 0.02, 0.9, 0.9, P.stole);
      }
    },
  };
}
