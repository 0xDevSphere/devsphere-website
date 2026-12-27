// Starts the game and joins it to the page: the words, the map, the panels, the sounds and the card at the end.
import { startCity, type Facts } from "../story/city/index";
import { startTalk } from "../story/city/talk";
import { iso, nice, startCalendar, type Span } from "../story/calendar";
import { ACCENT, bigCard, CHOICES, paintCard, PAPER, type Card, type Choice } from "../story/card";
import { startCircuit } from "../story/city/circuit";
import { line } from "../story/city/film";
import { startMusic } from "../story/city/music";
import { open } from "./dialogs";
import "./choose";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const facts = JSON.parse($("#facts").textContent!) as Facts & {
  events: {
    title: string;
    date: string;
    until: string;
    time: string;
    place: string;
    link: string;
    note: string;
    announce: boolean;
  }[];
  feasts: Span[];
  notice: { text: string; link: string; until: string };
};
facts.season = document.documentElement.dataset.season!;
facts.fest = document.documentElement.dataset.fest!;
let game: Awaited<ReturnType<typeof startCity>> = null;

// the home page sends people here with #film once the lantern is home; it stays open for whoever has been here
const came = location.hash,
  has = (k: string) => {
    try {
      return !!localStorage.getItem(k);
    } catch {
      return false; // storage blocked: only the way through the home page
    }
  },
  unlocked = came === "#film" || came === "#loud" || has("devsphere-story") || has("devsphere-save");
for (const e of document.querySelectorAll<HTMLElement>("[data-film]")) e.hidden = !unlocked;
$("[data-locked]").hidden = unlocked;
// pressed on the home page: the club was introduced there, so this is the title of the story
document.documentElement.toggleAttribute("data-door", window !== parent && unlocked);

// The film goes first on the line: the game's sounds (4 MB) wait until it has a lead, and are there before it ends.
const filmFirst = async () => {
  const busy = () =>
    !film.error &&
    (root.hasAttribute("data-watch") ? film.currentTime < 20 : film.preload === "auto" && film.readyState < 4);
  while (busy()) await new Promise((r) => setTimeout(r, 250));
};
const sound = startMusic([...document.querySelectorAll<HTMLElement>("[data-sound]")], false, filmFirst);
const talk = startTalk($(".talk"), () => {});
$(".talk").addEventListener("click", (e) => {
  if (!(e.target as Element).closest("[data-picks]")) talk.press();
});
startCalendar($("#events"), () => facts.events, facts.feasts);
startCircuit($<HTMLDialogElement>("#circuit"), (did) => {
  if (did === "won") return game?.won();
  sound.cue(did === "lamp" ? "restore" : "lamp");
});

// the next event of the coming month, otherwise the club's notice
const news = $(".news"),
  today = iso(new Date()),
  soon = iso(new Date(Date.now() + 31 * 864e5)),
  next = facts.events
    .filter((e) => e.announce && (e.until || e.date) >= today && e.date <= soon)
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
if (next) news.textContent = `${next.title}, ${next.date <= today ? "on now" : nice(next.date)}`;
else if (facts.notice.text && (facts.notice.until || "9999") >= today) {
  news.textContent = facts.notice.text;
  if (/^https:/.test(facts.notice.link)) {
    news.removeAttribute("data-open");
    news.onclick = () => window.open(facts.notice.link, "_blank", "noopener");
  }
}
news.hidden = !news.textContent;
// another season or festival: the city is built again in it
for (const s of document.querySelectorAll<HTMLSelectElement>("[data-dress]")) {
  const q = new URLSearchParams(location.search);
  s.value = q.get(s.dataset.dress!) ?? "";
  s.onchange = () => {
    if (s.value) q.set(s.dataset.dress!, s.value);
    else q.delete(s.dataset.dress!);
    location.search = q.toString();
  };
}

$("[data-open=map]").addEventListener("click", () => mark(), true);
const mark = () => {
  const s = game?.state();
  if (s?.unsaved) $("[data-keep]").textContent = "Save";
  for (const b of document.querySelectorAll<HTMLElement>("[data-go]"))
    b.toggleAttribute("data-done", !!s && (b.dataset.go === "pier" ? s.ended : s.done.includes(b.dataset.go!)));
};
const map = $<HTMLDialogElement>("#map");
// the film: a video over the game, which waits behind it
const root = document.documentElement,
  film = $<HTMLVideoElement>("#film");
// a phone or a slow line gets the lighter film (not by `downlink`: Chrome says 1.6 to every new visitor)
const { effectiveType = "4g" } =
  (navigator as Navigator & { connection?: { effectiveType?: string } }).connection ?? {};
if (Math.min(screen.width, screen.height) < 600 || effectiveType !== "4g") film.src = "/video/film-small.mp4";
else if (film.canPlayType('video/mp4; codecs="av01.0.09M.10, mp4a.40.2"') === "probably")
  film.src = "/video/film-av1.mp4";
let seen = false;
const play = () => {
  if (film.error) film.load(); // it could not be fetched before: ask again
  return film.play().catch(() => {}); // a browser may want a press first: then the Play button stays
};
// a phone is held sideways here
const upright = matchMedia("(orientation: portrait) and (pointer: coarse)"),
  held = () => upright.matches && !root.hasAttribute("data-tall"),
  turnable = document.fullscreenEnabled && "lock" in screen.orientation; // not on an iPhone
$("[data-wide]").hidden = !turnable;
$("[data-wide]").onclick = async () => {
  try {
    await root.requestFullscreen();
    await (screen.orientation as ScreenOrientation & { lock(way: string): Promise<void> }).lock("landscape");
  } catch {} // then the visitor turns it
};
$("[data-tall]").onclick = () => {
  root.setAttribute("data-tall", "");
  if (root.hasAttribute("data-watch")) play();
};
upright.onchange = () => {
  if (root.hasAttribute("data-watch")) held() ? film.pause() : play();
};
const watch = () => {
  map.close();
  talk.close();
  root.setAttribute("data-watch", "");
  sound.set(true);
  sound.mood({});
  film.muted = false;
  hear.textContent = "Mute";
  film.currentTime = 0;
  if (!held()) play();
};
const leave = () => {
  if (!root.hasAttribute("data-watch")) return;
  seen = true;
  film.pause();
  root.removeAttribute("data-watch");
  game?.enter();
};
film.onplay = film.onpause = () => root.toggleAttribute("data-rolling", !film.paused);
film.onended = $("[data-leave]").onclick = leave;
film.onclick = () => (film.paused ? play() : film.pause());
$("[data-roll]").onclick = play;
film.ontimeupdate = () => {
  const l = line(film.currentTime),
    p = $(".caption"),
    now = l?.text ?? "";
  if (p.dataset.is === now) return;
  p.dataset.is = now;
  p.replaceChildren(...(l ? [Object.assign(document.createElement("b"), { textContent: l.who }), l.text] : []));
};
const hear = $("[data-hear]");
film.onvolumechange = () => (hear.textContent = film.muted ? "Turn sound on" : "Mute");
hear.onclick = (e) => {
  if (e.detail) hear.blur(); // pressed with the pointer: Space goes on pausing the film
  film.muted = !film.muted;
  sound.set(!film.muted);
};
for (const b of document.querySelectorAll<HTMLElement>("[data-film]")) b.onclick = watch;
addEventListener(
  "keydown",
  (e) => {
    if (!root.hasAttribute("data-watch")) return;
    e.stopPropagation(); // not for the game
    if (e.key === "Escape") leave();
    if (e.key !== " " || (e.target as Element).closest("button")) return;
    e.preventDefault();
    film.click();
  },
  true,
);
const arrive = (hash: string) => {
  if (hash === "#loud") sound.set(true); // pressed on the home page
  if (hash !== "#film") return;
  history.replaceState(null, "", location.pathname + location.search);
  watch();
};
if (window !== parent && unlocked) film.preload = "auto"; // it loads while the raven waits in the street
addEventListener("hashchange", () => arrive(location.hash));
arrive(came);
if (window !== parent) for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href="/"]')) a.target = "_top"; // opened over the home page
// a phone short of memory takes the picture away: start again when it gives it back
$("#city").addEventListener("webglcontextlost", (e) => e.preventDefault());
$("#city").addEventListener("webglcontextrestored", () => location.reload());
const hint = $(".act");
startCity($<HTMLCanvasElement>("#city"), facts, {
  talk,
  open,
  cue: sound.cue,
  mood: sound.mood,
  goal(g) {
    const box = $(".goal"),
      text = g ? g.text : "";
    if (box.dataset.is === text) return;
    box.dataset.is = text;
    box.hidden = !g;
    box.querySelector("p")!.textContent = text;
    if (g) box.querySelector("small")!.textContent = `${g.step} of 5`;
    document.documentElement.toggleAttribute("data-other", !!g?.turn);
  },
  place(name) {
    const p = $(".place");
    p.textContent = name;
    p.getAnimations().forEach((a) => a.cancel());
    p.animate({ opacity: [0, 1, 1, 0], offset: [0, 0.15, 0.75, 1] }, { duration: 3600 });
  },
  prompt(at) {
    hint.hidden = !at;
    if (!at) return;
    hint.querySelector("span")!.textContent = at.name;
    hint.style.transform = `translate(${Math.round(Math.max(90, Math.min(innerWidth - 90, at.x)))}px, ${Math.round(Math.max(70, at.y))}px)`;
  },
}).then((g) => {
  game = g;
  if (!g) return document.documentElement.classList.add("plain"); // no WebGL: the normal pages
  Object.assign(window, { __city: g, __music: sound });
  hint.onclick = g.act;
  $("[data-wing]").onclick = g.wing;
  for (const b of document.querySelectorAll<HTMLElement>("[data-turn]")) b.onclick = g.turn;
  if (seen && !root.hasAttribute("data-watch")) g.enter();
  $("[data-skip]").onclick = () => {
    map.close();
    g.skip();
  };
  $("[data-again]").onclick = g.again;
  $("[data-keep]").onclick = (e) =>
    ((e.currentTarget as HTMLElement).textContent = g.save() ? "Saved" : "This browser does not keep saves");
  for (const b of document.querySelectorAll<HTMLElement>("[data-go]"))
    b.onclick = () => {
      map.close();
      g.go(b.dataset.go!);
    };
});
addEventListener("keydown", (e) => {
  if (
    (e.key === "m" || e.key === "M" || e.key === "Escape") &&
    !document.querySelector("dialog[open]") &&
    document.documentElement.dataset.mode === "play"
  ) {
    e.preventDefault();
    mark();
    map.showModal();
  }
});

// the card: drawn here, nothing is sent
{
  const form = $<HTMLFormElement>("[data-maker]"),
    canvas = form.querySelector("canvas")!,
    who = $<HTMLInputElement>("#handle"),
    line = $<HTMLInputElement>("#card-line"),
    names = Object.keys(CHOICES) as Choice[],
    day = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  $("[data-choices]").append(
    ...names.map((n) => {
      const set = document.createElement("fieldset");
      set.append(Object.assign(document.createElement("legend"), { textContent: n }));
      CHOICES[n].forEach((says, i) => {
        const label = document.createElement("label"),
          input = Object.assign(document.createElement("input"), {
            type: "radio",
            name: n,
            value: String(i),
            defaultChecked: i === 0,
          });
        label.append(input, says);
        const col = n === "Paper" ? PAPER[i][0] : n === "Accent" ? ACCENT[i] : "";
        if (col) label.style.setProperty("--col", col);
        set.append(label);
      });
      return set;
    }),
  );
  const radio = (n: Choice, i: number) =>
      form.querySelector<HTMLInputElement>(`[name="${n}"][value="${Math.floor(i)}"]`),
    draw = () => {
      const f = new FormData(form),
        k = Object.fromEntries(names.map((n) => [n, Number(f.get(n))])) as unknown as Card;
      Object.assign(k, { who: who.value.trim(), line: line.value.trim() });
      paintCard(canvas, k, day);
      try {
        localStorage.setItem("devsphere-card", JSON.stringify(k));
      } catch {} // storage blocked: the card is still made
    };
  try {
    const k = JSON.parse(localStorage.getItem("devsphere-card") ?? "null");
    if (k) {
      for (const n of names) (radio(n, Number(k[n])) ?? radio(n, 0)!).checked = true;
      who.value = String(k.who ?? "");
      line.value = String(k.line ?? "");
    }
  } catch {} // nothing kept, or not readable: a new card
  form.oninput = draw;
  $("[data-chance]").onclick = () => {
    for (const n of names) radio(n, Math.random() * CHOICES[n].length)!.checked = true;
    draw();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    Object.assign(document.createElement("a"), {
      href: bigCard(canvas),
      download: "devsphere-contribution.png",
    }).click();
  };
  Promise.all(
    ["20px 'Jersey 10'", `500 20px ${getComputedStyle(document.body).fontFamily}`].map((f) => document.fonts.load(f)),
  ).then(draw, draw);
}
