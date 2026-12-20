// Intro HUD, drawn on a 2D canvas that the burn shader samples as ink on its sheet,
// so the whole frame burns with the paper. Drawn in white; only alpha is used.
import { ONE, ONE_WIDTH, DEV, SPHERE, STACK_WIDTH, LINE_GAP } from "./wordmark";

const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const LINES = ["git init devsphere", "git remote add origin rvu", "git fetch --all", "ready."];
const STEPS = ["FORK", "COMMIT", "REVIEW", "MERGE"];
const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

type Glyph = { path: Path2D; len: number; dy: number };

function glyphs(src: string[], dy = 0): Glyph[] {
  // Path lengths for the ink trace; getTotalLength needs the path in the document.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  document.body.append(svg);
  const out = src.map((d) => {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d);
    svg.append(p);
    return { path: new Path2D(d), len: p.getTotalLength(), dy };
  });
  svg.remove();
  return out;
}

export function createHud() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const one = glyphs(ONE);
  const stack = [...glyphs(DEV), ...glyphs(SPHERE, 100 + LINE_GAP)];
  const ist = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "numeric", hour12: false });
  const t0 = performance.now();
  let w = 0;
  let h = 0;

  const size = (cw: number, ch: number, dpr: number) => {
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    w = cw;
    h = ch;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const font = (px: number, spacing = 0.2) => {
    ctx.font = `${px}px ${MONO}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px * spacing}px`;
  };
  const line = (pts: number[][], alpha = 1, width = 1) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const square = (x: number, y: number, s: number) => ctx.fillRect(x - s / 2, y - s / 2, s, s);

  /** progress: burn progress 0..1. */
  const draw = (progress: number) => {
    const t = performance.now() - t0;
    const mobile = w < 720;
    const m = mobile ? 12 : 26;
    const cx = w / 2;
    const cy = h * (mobile ? 0.47 : 0.5);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = "#fff";
    ctx.lineCap = "square";
    ctx.textBaseline = "middle";

    // Gear, top left: turns with the scroll.
    if (!mobile) {
      const gr = h * 0.3;
      const gx = w * 0.17;
      const gy = -h * 0.06;
      const rot = progress * 1.6 + t * 0.00004;
      ctx.globalAlpha = 0.13;
      ctx.beginPath();
      const teeth = 22;
      for (let i = 0; i <= teeth * 4; i++) {
        const a = rot + (i / (teeth * 4)) * Math.PI * 2;
        const r = i % 4 < 2 ? gr : gr * 0.9;
        i ? ctx.lineTo(gx + Math.cos(a) * r, gy + Math.sin(a) * r) : ctx.moveTo(gx + Math.cos(a) * r, gy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.moveTo(gx + gr * 0.72, gy);
      ctx.arc(gx, gy, gr * 0.72, 0, Math.PI * 2, true);
      ctx.fill("evenodd");
    }

    // Clock face, bottom right: the real time in Bengaluru.
    if (!mobile) {
      const cr = Math.min(w, h) * 0.3;
      const kx = w - 6;
      const ky = h - 4;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(kx, ky, cr, 0, Math.PI * 2);
      ctx.arc(kx, ky, cr * 0.97, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const r0 = i % 5 ? cr * 0.95 : cr * 0.92;
        line([[kx + Math.cos(a) * r0, ky + Math.sin(a) * r0], [kx + Math.cos(a) * cr * 0.97, ky + Math.sin(a) * cr * 0.97]], 0.32);
      }
      ctx.globalAlpha = 0.4;
      ctx.font = `600 ${Math.round(cr * 0.11)}px "Archivo Variable", serif`;
      ctx.textAlign = "center";
      ROMAN.forEach((n, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.translate(kx + Math.cos(a) * cr * 0.8, ky + Math.sin(a) * cr * 0.8);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(n, 0, 0);
        ctx.restore();
      });
      const [hh, mm] = ist.format(new Date()).split(":").map(Number);
      const ha = ((hh % 12) / 12 + mm / 720) * Math.PI * 2 - Math.PI / 2;
      const ma = (mm / 60) * Math.PI * 2 - Math.PI / 2;
      line([[kx, ky], [kx + Math.cos(ha) * cr * 0.5, ky + Math.sin(ha) * cr * 0.5]], 0.5, 3);
      line([[kx, ky], [kx + Math.cos(ma) * cr * 0.72, ky + Math.sin(ma) * cr * 0.72]], 0.5, 1.5);
    }

    // Frame: chamfered corners; the centre of the top edge dips, the bottom one rises.
    const c = 14;
    const L = m;
    const R = w - m;
    const T = m;
    const B = h - m;
    const a1 = w * (mobile ? 0.22 : 0.3);
    const a2 = w - a1;
    const d = mobile ? 8 : 12;
    line([
      [L + c, T], [a1, T], [a1 + d, T + d], [a2 - d, T + d], [a2, T], [R - c, T], [R, T + c],
      [R, B - c], [R - c, B], [a2, B], [a2 - d, B - d], [a1 + d, B - d], [a1, B], [L + c, B], [L, B - c],
      [L, T + c], [L + c, T],
    ], 0.85, 1.2);
    // Corner crosses and hatches.
    for (const [x, y] of [[L + 20, T + 20], [R - 20, T + 20], [L + 20, B - 20], [R - 20, B - 20]]) {
      line([[x - 6, y], [x + 6, y]], 0.7);
      line([[x, y - 6], [x, y + 6]], 0.7);
    }
    for (let i = 0; i < 4; i++) {
      const x = a1 + d + 30 + i * 9;
      line([[x, B - d - 6], [x + 5, B - d - 14]], 0.8, 2.5);
    }
    // Barcode under the bottom tab.
    if (!mobile) {
      for (let i = 0; i < 26; i++) {
        const x = cx - 52 + i * 4;
        line([[x, B - d - 7], [x, B - d - 7 - (((i * 7919) % 5) + 3)]], 0.6, (i * 31) % 3 ? 1 : 2);
      }
    }

    // Header row.
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
    font(mobile ? 11 : 13, 0.32);
    ctx.fillText("DEVSPHERE", L + (mobile ? 34 : 48), T + 34);
    ctx.textAlign = "right";
    font(mobile ? 10 : 12, 0.28);
    ctx.fillText("RV UNIVERSITY", R - (mobile ? 34 : 48), T + 34);
    if (!mobile) {
      const tw = ctx.measureText("RV UNIVERSITY").width;
      line([[R - 48 - tw - 70, T + 34], [R - 48 - tw - 16, T + 34]], 0.7);
    }

    // Terminal: typed once, cursor blinks after the last character.
    const tx = L + (mobile ? 26 : 70);
    const ty = T + (mobile ? 74 : 130);
    const lh = mobile ? 20 : 26;
    line([[tx - 18, ty - 14 + 16], [tx - 18, ty - 14], [tx - 2, ty - 14]], 0.8);
    line([[tx + 250, ty + lh * 3 + 14 - 16], [tx + 250, ty + lh * 3 + 14], [tx + 234, ty + lh * 3 + 14]], mobile ? 0 : 0.8);
    font(mobile ? 11 : 13, 0.04);
    ctx.textAlign = "left";
    ctx.globalAlpha = 0.9;
    let budget = Math.max(0, Math.floor((t - 300) / 34));
    let cursor: [number, number] = [tx, ty];
    LINES.forEach((ln, i) => {
      if (budget <= 0) return;
      const shown = "> " + ln.slice(0, Math.max(0, budget - 2));
      budget -= ln.length + 8;
      const y = ty + i * lh;
      ctx.fillText(shown, tx, y);
      cursor = [tx + ctx.measureText(shown).width + 4, y];
    });
    if (Math.floor(t / 530) % 2 === 0) ctx.fillRect(cursor[0], cursor[1] - 7, mobile ? 7 : 8, mobile ? 13 : 15);

    // Globe: rotating wireframe, tilted; back lines fainter.
    const gR = mobile ? w * 0.34 : Math.min(w * 0.2, h * 0.3);
    const tilt = 0.38;
    const spin = t * 0.00016 + progress * 2.4;
    const project = (lat: number, lon: number) => {
      const x = Math.cos(lat) * Math.sin(lon);
      const y0 = -Math.sin(lat);
      const z0 = Math.cos(lat) * Math.cos(lon);
      return [cx + x * gR, cy + (y0 * Math.cos(tilt) - z0 * Math.sin(tilt)) * gR, y0 * Math.sin(tilt) + z0 * Math.cos(tilt)];
    };
    const wire = (pts: number[][]) => {
      for (const front of [false, true]) {
        ctx.globalAlpha = front ? 0.75 : 0.2;
        ctx.lineWidth = front ? 1 : 0.8;
        ctx.beginPath();
        for (let i = 1; i < pts.length; i++) {
          if (pts[i][2] > 0 !== front) continue;
          ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.stroke();
      }
    };
    for (let k = 0; k < 8; k++) {
      const lon = (k / 8) * Math.PI + spin;
      wire(Array.from({ length: 65 }, (_, i) => project(-Math.PI / 2 + (i / 64) * Math.PI * 2, lon)));
    }
    for (const lat of [-1.05, -0.52, 0, 0.52, 1.05]) {
      wire(Array.from({ length: 73 }, (_, i) => project(lat, (i / 72) * Math.PI * 2)));
    }
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, gR, 0, Math.PI * 2);
    ctx.stroke();
    // Tick ring.
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2 + progress * 1.2;
      if (Math.sin(a * 1.5) < -0.3) continue;
      const r0 = gR * 1.26;
      const r1 = r0 + (i % 10 ? 4 : 10);
      line([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], 0.45);
    }
    // Orbit with two nodes.
    const rx = gR * 1.62;
    const ry = gR * 0.4;
    const ang = -0.36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    const ph = t * 0.00035 + progress * 3;
    square(Math.cos(ph) * rx, Math.sin(ph) * ry, 8);
    square(Math.cos(ph + Math.PI) * rx, Math.sin(ph + Math.PI) * ry, 8);
    ctx.restore();
    // Crosshair.
    line([[cx, cy - gR * 1.5], [cx, cy + gR * 1.5]], 0.55);
    square(cx, cy - gR * 1.18, 8);
    square(cx, cy + gR * 1.18, 8);

    // Wordmark, cleared behind and bracketed, traced in ink then filled.
    const set = mobile ? stack : one;
    const unitW = mobile ? STACK_WIDTH : ONE_WIDTH;
    const unitH = mobile ? 200 + LINE_GAP : 100;
    const ww = mobile ? w * 0.74 : Math.min(w * 0.56, 1040);
    const s = ww / unitW;
    const wh = unitH * s;
    const x0 = cx - ww / 2;
    const y0 = cy - wh / 2;
    const px = mobile ? 18 : 40;
    const py = mobile ? 16 : 30;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(x0 - px, y0 - py, ww + px * 2, wh + py * 2);
    ctx.globalCompositeOperation = "source-over";
    // Horizon line through the mark, with a pulse on the right.
    const hy = cy;
    line([[L + 40, hy], [x0 - px - 14, hy]], 0.6);
    const pr = x0 + ww + px + 14;
    const pulse: number[][] = [];
    for (let x = pr; x < R - 40; x += 3) {
      const u = (x - pr) / 120 - ((t * 0.0006) % 1.6) * 3;
      const k = Math.exp(-u * u * 6);
      pulse.push([x, hy - Math.sin((x - pr) * 0.45) * 16 * k]);
    }
    line(pulse, 0.75);
    const arm = mobile ? 22 : 46;
    const bx0 = x0 - px;
    const by0 = y0 - py;
    const bx1 = x0 + ww + px;
    const by1 = y0 + wh + py;
    for (const [x, y, sx, sy] of [[bx0, by0, 1, 1], [bx1, by0, -1, 1], [bx0, by1, 1, -1], [bx1, by1, -1, -1]]) {
      line([[x, y + sy * arm], [x, y], [x + sx * arm, y]], 1, mobile ? 2 : 3);
    }
    ctx.save();
    ctx.translate(x0, y0);
    ctx.scale(s, s);
    ctx.lineWidth = 1.6 / s;
    set.forEach((g, i) => {
      const start = 250 + i * 120;
      const draw = Math.min(1, Math.max(0, (t - start) / 800));
      const fill = Math.min(1, Math.max(0, (t - start - 650) / 450));
      ctx.save();
      ctx.translate(0, g.dy);
      ctx.globalAlpha = 1;
      ctx.setLineDash([g.len, g.len]);
      ctx.lineDashOffset = g.len * (1 - draw);
      if (draw > 0) ctx.stroke(g.path);
      ctx.setLineDash([]);
      ctx.globalAlpha = fill;
      if (fill > 0) ctx.fill(g.path);
      ctx.restore();
    });
    ctx.restore();

    // Counter: how far the sheet has burned.
    const digits = progress.toFixed(6);
    const cw = mobile ? 20 : 30;
    const chh = mobile ? 30 : 44;
    const cxr = mobile ? cx + (digits.length * (cw + 4)) / 2 : R - 48;
    const cyy = mobile ? B - 96 : T + 118;
    font(mobile ? 20 : 30, 0);
    ctx.textAlign = "center";
    [...digits].forEach((ch, i) => {
      const x = cxr - (digits.length - i) * (cw + 4);
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      if (ch !== ".") ctx.strokeRect(x, cyy - chh / 2, cw, chh);
      ctx.globalAlpha = 0.95;
      ctx.fillText(ch, x + cw / 2, cyy + 1);
    });

    // Steps: the branch moves through them as the sheet burns.
    if (!mobile) {
      const active = Math.min(3, Math.floor(progress * 4.0001));
      const sx = R - 200;
      const sy = cy + gR * 0.12;
      font(13, 0.22);
      STEPS.forEach((st, i) => {
        const y = sy + i * 40;
        ctx.globalAlpha = 1;
        if (i === active) {
          ctx.fillRect(sx - 6, y - 14, 152, 28);
          ctx.globalCompositeOperation = "destination-out";
        }
        ctx.textAlign = "left";
        ctx.fillText("[", sx, y);
        ctx.fillText(st, sx + 28, y);
        ctx.textAlign = "right";
        ctx.fillText("]", sx + 140, y);
        ctx.globalCompositeOperation = "source-over";
      });
    }
    ctx.globalAlpha = 1;
  };

  return { canvas, size, draw };
}
