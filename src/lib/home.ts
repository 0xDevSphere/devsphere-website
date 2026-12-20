// The home page around the level (src/game): scroll is the walk, the hero's place picks the panel, commits fill the
// contribution graph, milestones unlock badges. Progress is kept in localStorage.
// The game runs only with WebGL2 and motion allowed; otherwise the panels stay a plain page (html without .play).
import { ZONES, WINDOWS, STEPS, NPCS, CREW, HERO_ID, BOARDS, COMMITS, START, GOAL, zoneAt, nearest } from "../game/zones.js";

const RUN = 10; // screens of scroll for the whole walk
const KEY = "devsphere.quest";
const TITLES: Record<string, [string, string]> = {
  camp: ["main", "The camp"],
  programs: ["main", "Workshop hall"],
  track: ["apprentice/you", "The fork"],
  team: ["main", "Core team"],
  voices: ["main", "Notes"],
  partners: ["main", "Partners"],
  faq: ["main", "Issues"],
  gate: ["main", "git push"],
};
const BADGES: Record<string, string> = {
  "first-commit": "First commit",
  forked: "Forked",
  reviewed: "Reviewed",
  merged: "Merged",
  "met-team": "Met the team",
  shipped: "Pushed to main",
  "all-commits": "21 contributions",
};

type Saved = { picked: number[]; badges: string[] };
const load = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "");
    return { picked: Array.isArray(s.picked) ? s.picked.filter((n: unknown) => Number.isInteger(n)) : [], badges: Array.isArray(s.badges) ? s.badges : [] };
  } catch {
    return { picked: [], badges: [] };
  }
};

export function mountHome(quest: HTMLElement): () => void {
  const root = document.documentElement;
  const canvas = quest.querySelector<HTMLCanvasElement>("[data-quest-canvas]")!;
  const gl2 = !!document.createElement("canvas").getContext("webgl2");
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!gl2 || !motion || /[?&]text\b/.test(location.search)) return () => {};
  root.classList.add("play", "has-ch");

  const saved = load();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* private mode: progress lasts this visit */
    }
  };
  const intro = () => (root.dataset.intro === "on" ? innerHeight : 0);
  const view = canvas.parentElement!;
  const size = () => {
    quest.style.height = `${intro() + (RUN + 1) * innerHeight}px`;
    const dpr = devicePixelRatio || 1;
    const k = Math.max(1, Math.ceil(Math.max((view.clientWidth * dpr) / 480, (view.clientHeight * dpr) / 270)));
    canvas.style.width = `${(480 * k) / dpr}px`;
    canvas.style.height = `${(270 * k) / dpr}px`;
  };
  const top = () => quest.getBoundingClientRect().top + scrollY;
  const xToScroll = (x: number) => top() + intro() + ((x - START) / (GOAL - START)) * RUN * innerHeight;
  const scrollToX = () => START + Math.min(1, Math.max(0, (scrollY - top() - intro()) / (RUN * innerHeight))) * (GOAL - START);

  const panels = new Map([...quest.querySelectorAll<HTMLElement>("[data-zone]")].map((p) => [p.dataset.zone!, p]));
  const items = (list: string) => [...quest.querySelectorAll<HTMLElement>(`[data-list="${list}"] > [data-item]`)];
  const lists = { programs: items("programs"), steps: items("steps"), team: items("team"), voices: items("voices") };
  const cells = [...quest.querySelectorAll<HTMLElement>("[data-graph] > li")];
  const count = quest.querySelector("[data-count]")!;
  const branch = quest.querySelector("[data-branch]")!;
  const toast = quest.querySelector<HTMLElement>("[data-toast]")!;
  const num = document.querySelector("[data-ch-num]");
  const name = document.querySelector("[data-ch-name]");
  const chSteps = [...document.querySelectorAll<HTMLButtonElement>("[data-ch-step]")];
  const quoteAt = quest.querySelector("[data-quote-at]");

  let zone = "";
  let quote = 0;
  let quoteShift = 0;
  let toastTimer = 0;

  const pick = (list: HTMLElement[], i: number) => list.forEach((el, j) => el.classList.toggle("is-on", j === i));
  const showQuote = (i: number) => {
    quote = ((i % lists.voices.length) + lists.voices.length) % lists.voices.length;
    pick(lists.voices, quote);
    if (quoteAt) quoteAt.textContent = String(quote + 1);
  };
  const say = (text: string) => {
    toast.textContent = text;
    toast.classList.remove("is-on");
    void toast.offsetWidth;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-on"), 2600);
  };
  const award = (id: string) => {
    if (saved.badges.includes(id)) return;
    saved.badges.push(id);
    save();
    paintBadges();
    say(`Badge unlocked // ${BADGES[id]}`);
  };
  const paintBadges = () => quest.querySelectorAll<HTMLElement>("[data-badge]").forEach((b) => b.classList.toggle("is-on", saved.badges.includes(b.dataset.badge!)));
  const paintGraph = () => {
    cells.forEach((c, i) => c.classList.toggle("is-on", saved.picked.includes(i)));
    count.textContent = String(saved.picked.length);
  };

  const onTick = (x: number, manual: boolean) => {
    const z = zoneAt(x);
    if (z !== zone) {
      zone = z;
      panels.forEach((p, k) => p.classList.toggle("is-on", k === z));
      const [b, t] = TITLES[z];
      branch.textContent = b;
      if (num) num.textContent = b;
      if (name) name.textContent = t;
      root.dataset.zone = z;
      chSteps[0] && (chSteps[0].disabled = z === ZONES[0][0]);
      chSteps[1] && (chSteps[1].disabled = z === ZONES[ZONES.length - 1][0]);
    }
    // By position, not zone: a fast scroll can carry the hero past a step without standing in the track.
    const reached = STEPS.filter((s) => x >= s).length;
    if (reached >= 1) award("forked");
    if (reached >= 3) award("reviewed");
    if (reached >= 4) award("merged");
    if (z === "programs") {
      const i = nearest(WINDOWS, x, 70);
      if (i >= 0) pick(lists.programs, i);
    } else if (z === "track")
      lists.steps.forEach((el, j) => {
        el.classList.toggle("is-done", j < reached);
        el.classList.toggle("is-on", j === reached - 1);
      });
    else if (z === "team") {
      // beside someone: their card; between people: the hero's own (the tech lead)
      const i = nearest(NPCS, x, 30);
      const id = i >= 0 ? CREW[i] : HERO_ID;
      lists.team.forEach((el) => el.classList.toggle("is-on", el.dataset.id === id));
    } else if (z === "voices") {
      const i = nearest(BOARDS, x, 70);
      if (i >= 0 && i + quoteShift !== quote) showQuote(i + quoteShift);
    }
    if (x > NPCS[NPCS.length - 1]) award("met-team");
    if (x > GOAL - 40) award("shipped");
    // The player walks the hero: the page scrolls along so the two never disagree.
    if (manual) {
      const y = xToScroll(x);
      if (Math.abs(y - scrollY) > 2) scrollTo(0, y);
    }
  };

  let quest3: { setTarget(x: number): void; setMood(m: "night" | "day"): void; destroy(): void } | null = null;
  let dead = false;
  const mood = () => (root.dataset.theme === "light" ? "day" : "night");
  const onScroll = () => quest3?.setTarget(scrollToX());
  const onTheme = () => quest3?.setMood(mood());
  const onResize = () => {
    size();
    onScroll();
  };

  // Previous / next zone on the set's keys.
  const onStep = (e: Event) => {
    const d = Number((e.currentTarget as HTMLElement).dataset.chStep);
    const i = Math.min(ZONES.length - 1, Math.max(0, ZONES.findIndex(([k]) => k === zone) + d));
    const [, a, b] = ZONES[i];
    scrollTo({ top: xToScroll(Math.max(START, Math.min(GOAL, (a + b) / 2))), behavior: "smooth" });
  };
  chSteps.forEach((b) => b.addEventListener("click", onStep));

  // Touch pad: hold a key, as the keyboard would.
  const pad = quest.querySelector<HTMLElement>("[data-pad]");
  const press = (e: PointerEvent, down: boolean) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-key]");
    if (!b) return;
    e.preventDefault();
    dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code: b.dataset.key }));
  };
  const onDown = (e: PointerEvent) => press(e, true);
  const onUp = (e: PointerEvent) => press(e, false);
  pad?.addEventListener("pointerdown", onDown);
  pad?.addEventListener("pointerup", onUp);
  pad?.addEventListener("pointercancel", onUp);
  pad?.addEventListener("pointerleave", onUp);

  quest.querySelectorAll<HTMLButtonElement>("[data-quote]").forEach((b) =>
    b.addEventListener("click", () => {
      quoteShift += Number(b.dataset.quote);
      showQuote(quote + Number(b.dataset.quote));
    }),
  );

  size();
  paintGraph();
  paintBadges();
  onTick(START, false);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  document.addEventListener("themechange", onTheme);

  import("../game/quest.js")
    .then(({ mountQuest }) =>
      mountQuest(canvas, {
        mood: mood(),
        picked: saved.picked,
        onTick,
        onCommit: (i) => {
          if (saved.picked.includes(i)) return;
          saved.picked.push(i);
          save();
          paintGraph();
          if (saved.picked.length === 1) award("first-commit");
          else if (saved.picked.length === COMMITS.length) award("all-commits");
        },
      }),
    )
    .then((q) => {
      if (dead) return q.destroy();
      quest3 = q;
      root.classList.add("play-ready");
      onScroll();
    })
    .catch((err) => {
      // The engine failed to start: fall back to the plain page.
      console.warn("quest:", err);
      root.classList.remove("play", "has-ch");
    });

  return () => {
    dead = true;
    quest3?.destroy();
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", onResize);
    document.removeEventListener("themechange", onTheme);
    chSteps.forEach((b) => b.removeEventListener("click", onStep));
    root.classList.remove("play", "play-ready", "has-ch");
    clearTimeout(toastTimer);
  };
}
