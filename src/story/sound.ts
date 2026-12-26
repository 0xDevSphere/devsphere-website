// The valley's sounds: loops that fade with the hour, the season and the place. Recordings from Moodist (public/sounds/CREDITS.md).
export type Place = { hour: number; inside: number; stop: number; season: string; fest: string };
type Mix = Partial<Record<string, number>>;
const KEY = "devsphere-sound",
  CALLS = new Set(["owl", "wolf"]); // calls: once in a while, not on a loop

/** How loud each recording should be, 0 to 1. */
export function mix({ hour, inside, stop, season, fest }: Place, burning = false): Mix {
  const night = hour < 5.6 || hour >= 18.8,
    dawn = hour >= 5 && hour < 9,
    cold = season === "winter",
    out = 1 - inside * 0.92,
    m: Mix = {};
  if (cold) {
    m["howling-wind"] = night ? 0.4 : 0.22;
    m.wind = 0.3;
  } else m["wind-in-trees"] = season === "autumn" ? 0.5 : 0.28;
  if (!night && !cold) m.birds = dawn ? 0.2 : season === "autumn" ? 0.06 : 0.12; // far off
  if (night && !cold) m.crickets = season === "summer" ? 0.55 : 0.35;
  if (night) m.owl = 0.3;
  if (!cold) m.river = 0.22;
  if (fest === "christmas") m.campfire = 0.3;
  if ((fest === "diwali" || fest === "newyear") && night) m.fireworks = 0.4;
  if (fest === "halloween") {
    delete m.birds;
    delete m["wind-in-trees"];
    m.wolf = 0.55;
    m.owl = 0.45;
    m["howling-wind"] = 0.6;
  }
  if (stop === 6 || (stop === 2 && cold)) m.campfire = 0.35; // by the oak, and by the barn in winter
  for (const k in m) m[k]! *= out;
  if (inside > 0) m.cafe = 0.55 * inside;
  if (burning) {
    for (const k in m) m[k]! *= 0.4;
    m.campfire = 1;
  }
  return m;
}

export function startSound(place: () => Place | undefined, buttons: HTMLElement[]) {
  let on = false,
    ctx: AudioContext | null = null,
    master: GainNode;
  try {
    on = localStorage.getItem(KEY) === "on";
  } catch {
    /* private mode */
  }
  const tracks = new Map<string, { gain: GainNode; buffer?: AudioBuffer; next: number }>();
  const show = () =>
    buttons.forEach((b) => {
      b.setAttribute("aria-pressed", String(on));
    });
  const load = async (name: string) => {
    const t = { gain: ctx!.createGain(), next: 0 } as { gain: GainNode; buffer?: AudioBuffer; next: number };
    t.gain.gain.value = 0;
    t.gain.connect(master);
    tracks.set(name, t);
    try {
      t.buffer = await ctx!.decodeAudioData(await (await fetch(`/sounds/${name}.mp3`)).arrayBuffer());
    } catch (e) {
      console.warn("sound", name, e);
      return;
    }
    if (!CALLS.has(name)) {
      const s = ctx!.createBufferSource();
      s.buffer = t.buffer;
      s.loop = true;
      s.loopStart = 0.06;
      s.loopEnd = t.buffer.duration - 0.06;
      s.connect(t.gain);
      s.start(0, Math.random() * (t.buffer.duration - 1));
    } else t.next = ctx!.currentTime + 4 + Math.random() * 10;
  };
  const tick = () => {
    if (!ctx || ctx.state !== "running") return;
    const p = place(),
      want = p && on ? mix(p, document.documentElement.dataset.burning === "1") : {};
    for (const [name, v] of Object.entries(want)) if (v! > 0.01 && !tracks.has(name)) load(name);
    for (const [name, t] of tracks) {
      t.gain.gain.setTargetAtTime(want[name] ?? 0, ctx.currentTime, 0.9);
      if (CALLS.has(name) && t.buffer && (want[name] ?? 0) > 0.05 && ctx.currentTime > t.next) {
        const s = ctx.createBufferSource();
        s.buffer = t.buffer;
        s.connect(t.gain);
        s.start();
        t.next = ctx.currentTime + t.buffer.duration + 18 + Math.random() * 25;
      }
    }
  };
  // browsers only allow sound after a press, so when it is on, the first one starts it
  const wake = () => {
    if (!on) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
    }
    if (!document.hidden) ctx.resume().then(tick);
  };
  for (const e of ["pointerup", "keydown", "click"]) document.addEventListener(e, wake, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume();
  });
  buttons.forEach((b) =>
    b.addEventListener("click", (e) => {
      on = !on;
      e.stopPropagation();
      try {
        localStorage.setItem(KEY, on ? "on" : "off");
      } catch {
        /* private mode */
      }
      show();
      if (on) wake();
      else ctx?.suspend();
    }),
  );
  setInterval(tick, 700);
  show();
  return {
    /** Short machine sounds for the arcade. */
    blip: (kind: "pick" | "move" | "win") => {
      if (!ctx || !on || ctx.state !== "running") return;
      const notes = { pick: [330, 440], move: [520], win: [523, 659, 784, 1047] }[kind];
      notes.forEach((f, i) => {
        const o = ctx!.createOscillator(),
          g = ctx!.createGain(),
          t = ctx!.currentTime + i * 0.09;
        o.type = "square";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.14);
        o.connect(g).connect(master);
        o.start(t);
        o.stop(t + 0.15);
      });
    },
    state: () => ({
      on,
      running: ctx?.state === "running",
      playing: [...tracks].filter(([, t]) => t.buffer).map(([n]) => n),
    }),
  };
}
