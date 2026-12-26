// The sound of story mode: recorded instruments (scripts/score.py). The valley and the city play the same piece at the
// same time, so when the world turns only the instruments change. Nothing is loaded before sound is switched on.
import EFFECTS from "./effects.json";

export type Cue = keyof typeof EFFECTS;
export type Mood = Partial<Record<"valley" | "city" | "broken" | "rain", number>>;
const LONG: Record<keyof Mood, number> = { valley: 80, city: 80, broken: 80, rain: 15.5 }; // each file has a second of its loop before and after

export function startMusic(buttons: HTMLElement[], on = false) {
  let ctx: AudioContext | null = null,
    out: GainNode,
    zero = 0,
    want: Mood = {},
    film: { s: AudioBufferSourceNode; g: GainNode; from: number } | null = null;
  const files = new Map<string, Promise<AudioBuffer | null>>(),
    ready = new Map<string, AudioBuffer>(),
    loops = new Map<string, GainNode>();
  const load = (name: string) => {
    if (!files.has(name))
      files.set(
        name,
        fetch(`/sounds/story/${name}.m4a`)
          .then((r) => r.arrayBuffer())
          .then((d) => ctx!.decodeAudioData(d))
          .then((b) => (ready.set(name, b), b))
          .catch((e) => (console.warn("sound", name, e), null)),
      );
    return files.get(name)!;
  };
  const play = (b: AudioBuffer, to: AudioNode, at = 0, long?: number) => {
    const s = ctx!.createBufferSource();
    s.buffer = b;
    s.connect(to);
    s.start(0, at, long);
    return s;
  };
  const gain = (v: number) => {
    const g = ctx!.createGain();
    g.gain.value = v;
    g.connect(out);
    return g;
  };
  const wake = () => {
    if (!on) return;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0.85;
      out.connect(ctx.destination);
      load("effects");
    }
    if (!document.hidden) ctx.resume().catch(() => {});
  };
  const cut = () => {
    if (!film) return;
    film.g.gain.setTargetAtTime(0, ctx!.currentTime, 0.25);
    film.s.stop(ctx!.currentTime + 1.5);
    film = null;
  };
  const show = () => buttons.forEach((b) => b.setAttribute("aria-pressed", String(on)));
  const set = (v: boolean) => {
    on = v;
    show();
    if (on) wake();
    else {
      cut();
      ctx?.suspend();
    }
  };
  buttons.forEach((b) => b.addEventListener("click", () => set(!on)));
  for (const e of ["pointerup", "keydown"]) document.addEventListener(e, wake, { passive: true }); // a browser may ask for a press first
  document.addEventListener("visibilitychange", () => (document.hidden ? ctx?.suspend() : wake()));
  show();
  wake();
  const running = () => on && ctx?.state === "running";
  return {
    set,
    /** Waits until a piece can play, but not long. */
    wait: (name: string) =>
      on && ctx ? Promise.race([load(name), new Promise((r) => setTimeout(r, 3000))]) : Promise.resolve(),
    /** How loud each layer should be now, 0 to 1. */
    mood(m: Mood) {
      want = m;
      if (!running()) return;
      for (const [k, v] of Object.entries(want) as [keyof Mood, number][])
        if (v > 0 && !loops.has(k)) {
          const g = gain(0);
          loops.set(k, g);
          load(k).then((b) => {
            if (!b) return;
            zero ||= ctx!.currentTime;
            const s = ctx!.createBufferSource();
            s.buffer = b;
            s.loop = true;
            s.loopStart = 1;
            s.loopEnd = 1 + LONG[k];
            s.connect(g);
            s.start(0, 1 + ((ctx!.currentTime - zero) % LONG[k])); // all at the same bar
          });
        }
      for (const [k, g] of loops) g.gain.setTargetAtTime(want[k as keyof Mood] ?? 0, ctx!.currentTime, 0.7);
    },
    cue(name: Cue, loud = 1) {
      const b = ready.get("effects");
      if (!running() || !b) return;
      const [at, long] = EFFECTS[name];
      play(b, gain(loud), at, long);
    },
    /** Keeps the film's music with its picture. Gives the second the music is at, if it plays. */
    film(t: number | null): number | null {
      if (t === null) return (cut(), null);
      if (!running()) return null;
      const b = ready.get("film");
      if (!b) return (void load("film"), null);
      if (!film && t < b.duration) {
        const g = gain(1);
        film = { g, s: play(b, g, t), from: ctx!.currentTime - t };
      }
      return film && ctx!.currentTime - film.from;
    },
    state: () => ({ on, running: !!running(), loaded: [...ready.keys()], film: !!film, want }),
  };
}
