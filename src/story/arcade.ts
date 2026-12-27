// The arcade machines: paints the games of src/lib/games.ts, plays them by itself until somebody starts, keeps the scores.
import {
  BOXED,
  GAMES,
  H,
  SIGNS,
  W,
  boards,
  rank,
  still,
  type Calm,
  type Glide,
  type Kind,
  type Roofs,
  type Row,
  type Tower,
  type Tram,
} from "../lib/games";
import { Art, bayer, hash, toCanvas } from "./paint";
import { lantern, ravenFlying } from "./birds";
import { beast, burn, BOX, RISE } from "./city/beasts";
import { skyline } from "./city/art";

const INK = "#12132a",
  CREAM = "#fbf4e6",
  LAMP = "#ffe2a0",
  ROSE = "#f08bb0",
  TEAL = "#8fd6dd",
  WORD = "memorynullsudo<>=#0;";
const kept = new Map<string, HTMLCanvasElement>();
const art = (key: string, make: () => Art) => {
  let c = kept.get(key);
  if (!c) {
    if (kept.size > 700) kept.clear();
    kept.set(key, (c = toCanvas(make())));
  }
  return c;
};
type G = CanvasRenderingContext2D;
const words = (g: G, s: string, x: number, y: number, size: number, c: string, centre = false) => {
  const t = art(`${s}|${size}|${c}`, () => {
    const a = new Art(s.length * size * 0.62 + 6, size * 1.3);
    a.text(s, 1, 1, size, INK);
    a.text(s, 0, 0, size, c);
    return a;
  });
  g.font = `${size}px "Jersey 10"`;
  g.drawImage(t, Math.round(centre ? x - g.measureText(s).width / 2 : x), Math.round(y));
};
const box = (g: G, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** The night sky in steps, with stars. */
const sky = (g: G, tone: string[], seed: number) =>
  g.drawImage(
    art(`sky${seed}`, () => {
      const a = new Art(W, H);
      a.rect(
        0,
        0,
        W,
        H,
        (x, y) => tone[Math.min(tone.length - 1, Math.floor((y / H) * tone.length + bayer(x, y) - 0.5) | 0)] ?? tone[0],
      );
      for (let k = 0; k < 46; k++)
        a.rect(hash(k + seed) * W, hash(k * 3 + seed) * H * 0.6, 1, 1, k % 5 ? "#8a8fc0" : CREAM);
      return a;
    }),
    0,
    0,
  );
const NIGHT = ["#141a3d", "#1d2650", "#2b3566", "#453f72", "#6b4a74"];
const far = (g: G, shift: number, y: number, k: number) => {
  const t = art(`line${k}`, () => skyline(480, 90, k)),
    x = -(((shift % 480) + 480) % 480);
  g.drawImage(t, Math.round(x), y);
  g.drawImage(t, Math.round(x) + 480, y);
};
/** A wall with windows; some of them are lit. */
const facade = (w: number, h: number, seed: number, edge = LAMP) =>
  art(`wall${w}|${h}|${seed}|${edge}`, () => {
    const a = new Art(w, h);
    a.rect(0, 0, w, h, (x, y) =>
      x < 2 ? "#4a4474" : x > w - 4 ? "#1b1c3e" : y % 8 === 0 && (x + (y >> 3) * 5) % 11 < 9 ? "#262753" : "#2e2f60",
    );
    for (let y = 12; y < h - 6; y += 14)
      for (let x = 6; x < w - 8; x += 11) a.rect(x, y, 5, 7, hash(seed + x * 3 + y * 7) > 0.62 ? "!ffd98a" : "#1a1b3a");
    a.rect(0, 0, w, 3, edge);
    a.rect(0, 3, w, 2, "#17183a");
    return a;
  });
const flame = (g: G, x: number, y: number, t: number) => {
  const c = art(`fl${Math.floor(t / 8) % 3}`, () => lantern(9, Math.floor(t / 8) % 3));
  g.globalAlpha = 0.16;
  box(g, x - 10, y - 8, 20, 16, LAMP);
  box(g, x - 8, y - 10, 16, 20, LAMP);
  g.globalAlpha = 1;
  g.drawImage(c, Math.round(x - 5), Math.round(y - 7));
};
const letter = (g: G, x: number, y: number, k: number, c = ROSE) =>
  words(g, WORD[k % WORD.length], x, y - 7, 14, c, true);

const paint: { [K in Kind]: (g: G, s: never) => void } = {
  glide(g: G, s: Glide) {
    sky(g, NIGHT, 3);
    far(g, s.far * 0.15, 66, 0);
    far(g, s.far * 0.35 + 90, 76, 1);
    for (const q of s.gates) {
      const seed = q.w * 7 + Math.round(q.top),
        low = q.top + q.gap;
      g.save();
      g.translate(Math.round(q.x), Math.round(q.top));
      g.scale(1, -1); // it hangs from above
      g.drawImage(facade(q.w, 120, seed, "#8d86ab"), 0, 0);
      g.restore();
      g.drawImage(facade(q.w, 120, seed + 1, "#8d86ab"), Math.round(q.x), Math.round(low));
      if (q.flame !== null) flame(g, q.x + q.w / 2, q.top + q.gap * q.flame, s.t);
    }
    const f = s.v < 0.4 ? Math.floor(s.t / 4) % 8 : 2,
      b = art(`rv${f}`, () => ravenFlying(30, f, 8, { hero: true }));
    g.drawImage(b, Math.round(s.x - 18), Math.round(s.y - 20));
  },
  roofs(g: G, s: Roofs) {
    sky(g, NIGHT, 9);
    far(g, s.far * 0.12, 52, 0);
    far(g, s.far * 0.3 + 200, 66, 1);
    for (const r of s.roofs) {
      g.drawImage(facade(Math.round(r.w), 90, r.k, "#dfe9f4"), Math.round(r.x), Math.round(r.y));
      if (r.junk !== null)
        for (let k = 0; k < 5; k++)
          letter(
            g,
            r.x + r.junk + (k - 2) * 5,
            r.y - 5 - (k % 2) * 6 + Math.sin(s.t / 9 + k) * 1.5,
            k + Math.floor(s.t / 12),
          );
    }
    const f = s.down ? Math.floor(s.t / 3) % 8 : s.v < 0 ? 1 : 3,
      b = art(`fx${f}`, () => {
        const a = beast("fox", "run", f);
        for (let i = 0; i < a.d.length; i += 4) if (a.d[i + 3] === 90) a.d[i + 3] = 0; // no shadow in the air
        return a;
      });
    g.drawImage(b, Math.round(s.x - BOX.cx), Math.round(s.y - BOX.foot));
    for (let k = 0; k < 26; k++)
      box(
        g,
        (((hash(k) * 300 - s.far * (0.5 + hash(k * 3))) % 250) + 250) % 250,
        (hash(k * 7) * H + s.t * (0.3 + hash(k * 5) * 0.4)) % H,
        1,
        1,
        "#dfe9f4",
      );
  },
  tower(g: G, s: Tower) {
    sky(g, NIGHT, 5);
    const n = s.floors.length,
      up = Math.max(0, (n - 6) * 12),
      Y = (k: number) => 132 - k * 12 + up;
    far(g, 40, 62 + up * 0.25, 0);
    far(g, 200, 74 + up * 0.5, 1);
    for (let k = 0; k < 6; k++) {
      const y = ((k * 57 - 200 + up * 0.7) % 340) - 40;
      g.globalAlpha = 0.35;
      box(g, hash(k + 2) * 200 - 20, y, 52, 4, "#8a8fc0");
      box(g, hash(k + 2) * 200 - 10, y - 3, 30, 3, "#8a8fc0");
      g.globalAlpha = 1;
    }
    if (up < 60) box(g, 0, Y(0) + 12, W, 40, "#1a1b3a");
    const floor = (x: number, w: number, y: number, k: number, even: boolean) => {
      const W0 = Math.max(1, Math.round(w)),
        c = art(`fl${W0}|${k % 7}|${even}`, () => {
          const a = new Art(W0, 12);
          a.rect(0, 0, W0, 12, (_, j) => (j < 2 ? (even ? "#ffe2a0" : "#8d86ab") : j > 10 ? "#1b1c3e" : "#363768"));
          for (let i = 4; i < W0 - 6; i += 9) a.rect(i, 4, 5, 5, hash(i + k * 5) > 0.4 ? "!ffd98a" : "#1a1b3a");
          return a;
        });
      g.drawImage(c, Math.round(x), Math.round(y));
    };
    s.floors.forEach((f, k) => Y(k) < H + 12 && floor(f.x, f.w, Y(k), k, f.even));
    if (s.drop) floor(s.drop.x, s.drop.w, Y(n - 1) + s.drop.y, n - 1, false);
    if (!s.over) {
      const y = Y(n) - 5;
      box(g, s.now.x + s.now.w / 2, 0, 1, y, "#8d86ab"); // the crane
      floor(s.now.x, s.now.w, y, n, false);
    }
  },
  tram(g: G, s: Tram) {
    const Q = 12,
      top = 18;
    g.drawImage(
      art("square", () => {
        const a = new Art(W, H);
        a.rect(0, 0, W, H, "#171935");
        for (let y = 0; y < 11; y++)
          for (let x = 0; x < 20; x++) {
            a.rect(x * Q, top + y * Q, Q, Q, (x + y) % 2 ? "#23264c" : "#262a53");
            if (hash(x * 7 + y * 31) > 0.86) a.rect(x * Q + 3, top + y * Q + 4, 4, 1, "#343a6b");
          }
        return a;
      }),
      0,
      0,
    );
    const at = ([x, y]: [number, number]) => [x * Q, top + y * Q] as const;
    {
      const [x, y] = at(s.guest),
        hop = Math.floor(s.t / 16) % 2;
      g.globalAlpha = 0.2;
      box(g, x - 4, y - 4, 20, 20, LAMP);
      g.globalAlpha = 1;
      box(g, x + 4, y + 1 - hop, 4, 4, "#cf9d80");
      box(g, x + 3, y - hop, 6, 2, "#3b2a2c");
      box(g, x + 3, y + 5 - hop, 6, 5, "#8f4d6c");
      box(g, x + 3, y + 10 - hop, 2, 2, INK);
      box(g, x + 7, y + 10 - hop, 2, 2, INK);
      if (hop) box(g, x + 9, y + 1, 2, 4, "#8f4d6c"); // waves
    }
    for (const [k, j] of s.junk.entries()) {
      const [x, y] = at(j);
      letter(g, x + 6, y + 6, k * 3 + Math.floor(s.t / 20));
    }
    s.cars.forEach((c, k) => {
      const [x, y] = at(c),
        pop = s.t - s.got < 14 && k === s.cars.length - 1 ? 1 : 0;
      box(g, x + 1 - pop, y + 1 - pop, 10 + pop * 2, 10 + pop * 2, k ? "#8f2f52" : "#c2607f");
      box(g, x + 1, y + 1, 10, 2, k ? "#c2607f" : CREAM);
      box(g, x + 3, y + 5, 2, 3, LAMP);
      box(g, x + 7, y + 5, 2, 3, LAMP);
      if (!k) {
        const [i, j] = s.dir;
        box(g, x + 5 + i * 5, y + 5 + j * 5, 2, 2, "#fffbe8");
      }
    });
  },
  calm(g: G, s: Calm) {
    box(g, 0, 0, W, H, "#0f0f22");
    g.globalAlpha = 0.5;
    far(g, 120, 6, 0);
    g.globalAlpha = 1;
    // the animal, eaten by letters as long as it is afraid
    const u = s.part === "calm" ? 0 : Math.round((0.06 + 0.2 * (s.fear / s.most)) * 40) / 40,
      f = Math.floor(s.t / 14) % 8,
      pose = s.part === "calm" ? "sit" : "stand",
      shake = s.part === "dodge" ? Math.round(Math.sin(s.t * 0.9)) : 0;
    box(g, 84, 71, 72, 2, "#23264c");
    g.drawImage(
      art(`an${s.who}${pose}${f}|${u}`, () => burn(beast(s.who, pose, f), u, 5)),
      120 - BOX.cx + shake,
      72 - BOX.foot - RISE,
    );
    for (let k = 0; k < s.most; k++) box(g, 170 + k * 9, 30, 6, 6, k < s.fear ? ROSE : "#23264c"); // its fear
    for (let k = 0; k < 3; k++) box(g, 26 + k * 9, 30, 6, 6, k < s.lives ? LAMP : "#23264c"); // your light
    if (s.part === "dodge") {
      const { x, y, w, h } = BOXED;
      box(g, x - 2, y - 2, w + 4, h + 4, CREAM);
      box(g, x, y, w, h, "#0f0f22");
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      if (s.kind === 2) g.rect(0, 40, W, y - 42);
      g.clip();
      for (const b of s.bits) letter(g, b.x, b.y, b.k, "#ffc4d6");
      if (!s.safe || Math.floor(s.t / 5) % 2) flame(g, s.x, s.y, s.t);
      g.restore();
      return;
    }
    if (s.part === "calm") return words(g, `The ${s.who} is calm.`, W / 2, 100, 20, CREAM, true);
    words(g, SIGNS[s.sign][0], W / 2, 82, 20, CREAM, true);
    if (s.helped !== null && s.t % 400 && s.score >= 0)
      words(g, s.helped ? "That helped." : "That did not help.", W / 2, 14, 10, s.helped ? TEAL : ROSE, true);
    s.picks.forEach((p, k) => {
      const x = W / 6 + (k * W) / 3,
        on = k === s.pick;
      words(g, p, x, 116, 14, on ? LAMP : "#8d86ab", true);
      if (on) box(g, x - 24, 133, 48, 2, LAMP);
    });
  },
};

const KEY = "devsphere-scores",
  NAME = "devsphere-name";
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const keep = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {} // private mode: the scores last until the page closes
};

export function startArcade(
  dialog: HTMLDialogElement,
  tell: (sel: number, won: boolean[], did: "pick" | "move" | "win") => void,
) {
  const $ = <T extends HTMLElement>(q: string) => dialog.querySelector<T>(q)!,
    tabs = [...dialog.querySelectorAll<HTMLButtonElement>("[data-game]")],
    screen = $<HTMLCanvasElement>("canvas"),
    g = screen.getContext("2d")!,
    play = $<HTMLButtonElement>("[data-play]"),
    entry = $<HTMLFormElement>("[data-entry]"),
    who = $<HTMLInputElement>("#who"),
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
    all = boards(read(KEY)),
    keys = new Set<string>();
  g.imageSmoothingEnabled = false;
  let n = 0,
    game: InstanceType<(typeof GAMES)[number]["make"]> = new GAMES[0].make(),
    mode: "demo" | "play" | "over" = "demo",
    wait = 0,
    last = 0,
    left = 0, // time that is not played yet
    frame = 0,
    input = still(),
    finger: { x: number; y: number; id: number } | null = null,
    fresh = -1;
  const say = (did: "pick" | "move" | "win") =>
    tell(
      n,
      GAMES.map((q) => all[q.id].length > 0),
      did,
    );
  const table = () => {
    const rows = all[GAMES[n].id];
    $("[data-board]").replaceChildren(
      ...Array.from({ length: 5 }, (_, i) => {
        const li = document.createElement("li"),
          r = rows[i];
        li.className = i === fresh ? "fresh" : "";
        li.append(
          Object.assign(document.createElement("span"), { textContent: r?.who ?? "" }),
          Object.assign(document.createElement("b"), { textContent: r ? String(r.score) : "" }),
        );
        return li;
      }),
    );
  };
  const draw = () => {
    (paint[GAMES[n].id] as (g: G, s: unknown) => void)(g, game);
    const blink = Math.floor(performance.now() / 550) % 2;
    if (mode === "play") return words(g, String(game.score), 6, 1, 20, CREAM);
    box(g, 0, 0, W, 34, "rgb(18 19 42 / 0.72)");
    words(g, GAMES[n].name.toUpperCase(), W / 2, 0, 30, LAMP, true);
    if (mode === "over") {
      box(g, 0, 50, W, 56, "rgb(18 19 42 / 0.86)");
      words(g, "GAME OVER", W / 2, 50, 30, CREAM, true);
      words(g, `${game.score} ${GAMES[n].unit}`, W / 2, 80, 20, LAMP, true);
    } else if (blink || calm) {
      box(g, W / 2 - 50, H - 23, 100, 21, "rgb(18 19 42 / 0.86)");
      words(g, "PRESS START", W / 2, H - 23, 20, CREAM, true);
    }
  };
  const demo = () => {
    mode = "demo";
    game = new GAMES[n].make();
    delete dialog.dataset.on;
    play.textContent = "Start";
    for (let k = 0; k < (calm ? 200 : 60); k++) game.step(game.bot());
  };
  const start = () => {
    if (entry.hidden === false) save();
    mode = "play";
    game = new GAMES[n].make();
    fresh = -1;
    table();
    dialog.dataset.on = "";
    play.textContent = "Stop";
    input = still();
    keys.clear();
    finger = null;
    screen.focus({ preventScroll: true });
    say("move");
  };
  const end = () => {
    mode = "over";
    dialog.dispatchEvent(new Event("played"));
    wait = 45; // whoever still presses does not start again by mistake
    delete dialog.dataset.on;
    play.textContent = "Play again";
    const id = GAMES[n].id,
      { at } = rank(all[id], { who: "", score: game.score });
    if (at < 0) return play.focus({ preventScroll: true });
    entry.hidden = false;
    who.value = read(NAME) ?? "";
    who.focus({ preventScroll: true });
    say("win");
  };
  const save = () => {
    const id = GAMES[n].id,
      row: Row = { who: who.value.trim().slice(0, 10) || "you", score: game.score },
      r = rank(all[id], row);
    entry.hidden = true;
    if (mode !== "over" || r.at < 0) return;
    all[id] = r.rows;
    fresh = r.at;
    keep(KEY, JSON.stringify(all));
    keep(NAME, row.who);
    table();
    say("pick");
  };
  entry.onsubmit = (e) => {
    e.preventDefault();
    save();
    play.focus({ preventScroll: true });
  };
  play.onclick = () => (mode === "play" ? (demo(), play.focus()) : start());
  const pick = (i: number) => {
    if (!entry.hidden) save();
    n = i;
    fresh = -1;
    const q = GAMES[i];
    tabs.forEach((t, k) => t.setAttribute("aria-pressed", String(k === i)));
    tabs[i].scrollIntoView({ block: "nearest", inline: "nearest" });
    $("[data-about]").textContent = q.about;
    $("[data-keys]").replaceChildren(
      ...q.keys.map(([k, what]) => {
        const p = document.createElement("p");
        p.append(Object.assign(document.createElement("kbd"), { textContent: k }), ` ${what}`);
        return p;
      }),
    );
    $("[data-touch]").textContent = q.touch;
    screen.setAttribute("aria-label", `${q.name}. ${q.about}`);
    demo();
    table();
    draw();
    say("pick");
  };
  tabs.forEach((t, i) => (t.onclick = () => pick(i)));

  // ---- hands
  const WAYS: Record<string, string> = { w: "arrowup", a: "arrowleft", s: "arrowdown", d: "arrowright" };
  dialog.addEventListener("keydown", (e) => {
    if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
    let k = e.key.toLowerCase();
    k = WAYS[k] ?? k;
    if (!/^(arrow(up|down|left|right)| |enter)$/.test(k)) return;
    if ((e.target as Element).closest("button")) return; // Stop and Leave are pressed like any button
    e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    const id = GAMES[n].id;
    if (k === " " || k === "enter" || (k === "arrowup" && (id === "roofs" || id === "glide"))) {
      input.hit = true;
      say("move");
    }
    if (k === "arrowleft") input.x = -1;
    if (k === "arrowright") input.x = 1;
    if (k === "arrowup") input.y = -1;
    if (k === "arrowdown") input.y = 1;
  });
  dialog.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    keys.delete(WAYS[k] ?? k);
  });
  addEventListener("blur", () => keys.clear());
  dialog.addEventListener("cancel", (e) => {
    if (mode !== "play") return;
    e.preventDefault(); // Escape stops the game first, then leaves the arcade
    demo();
    play.focus();
  });
  dialog.addEventListener("close", () => {
    if (!entry.hidden) save();
    demo();
  });
  screen.addEventListener("pointerdown", (e) => {
    if (mode !== "play") return wait ? undefined : start();
    e.preventDefault();
    screen.setPointerCapture(e.pointerId);
    finger = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const r = screen.getBoundingClientRect();
    input.hit = true;
    input.at = [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    say("move");
  });
  screen.addEventListener("pointermove", (e) => {
    if (mode !== "play" || finger?.id !== e.pointerId) return;
    const k = W / screen.clientWidth,
      dx = (e.clientX - finger.x) * k,
      dy = (e.clientY - finger.y) * k;
    if (GAMES[n].id === "tram") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return; // a swipe is one turn
      if (Math.abs(dx) > Math.abs(dy)) input.x = Math.sign(dx);
      else input.y = Math.sign(dy);
    } else {
      input.dx += dx * 1.15;
      input.dy += dy * 1.15;
    }
    finger = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  for (const e of ["pointerup", "pointercancel"] as const)
    screen.addEventListener(e, (p) => finger?.id === p.pointerId && (finger = null));

  const loop = (now: number) => {
    if (!dialog.open) return void (frame = 0);
    frame = requestAnimationFrame(loop);
    left = Math.min(0.1, left + (now - last) / 1000);
    last = now;
    while (left >= 1 / 60) {
      left -= 1 / 60;
      wait = Math.max(0, wait - 1);
      if (mode === "play") {
        const k = (a: string, b: string) => +keys.has(b) - +keys.has(a);
        input.x ||= k("arrowleft", "arrowright");
        input.y ||= k("arrowup", "arrowdown");
        input.hold = !!finger || keys.has(" ") || keys.has("enter") || keys.has("arrowup");
        game.step(input);
        input = still();
        if (game.over) end();
      } else if (mode === "demo" && !calm) {
        game.step(game.bot());
        if (game.over && ++wait > 40) demo();
        else if (game.over) wait++;
      }
    }
    draw();
  };
  const wake = () => {
    if (frame || !dialog.open) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  new MutationObserver(wake).observe(dialog, { attributeFilter: ["open"] });
  document.fonts.load('30px "Jersey 10"', "A").then(() => {
    kept.clear();
    draw();
  });
  pick(0);
  return { pick, state: () => ({ id: GAMES[n].id, mode, score: game.score, t: game.t }) };
}
