// Starts the game and joins it to the page: the words, the map, the panels, the sounds and the card at the end.
import { startCity, type Facts } from "../story/city/index";
import { startTalk } from "../story/city/talk";
import { iso, nice, startCalendar, type Span } from "../story/calendar";
import { paintCard, startPuzzles } from "../story/puzzles";
import { startMusic } from "../story/city/music";
import { open } from "./dialogs";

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
  unlocked = /^#film/.test(came) || has("devsphere-story") || has("devsphere-city");
if (came) history.replaceState(null, "", location.pathname + location.search);
for (const e of document.querySelectorAll<HTMLElement>("[data-film]")) e.hidden = !unlocked;
$("[data-locked]").hidden = unlocked;

const sound = startMusic([...document.querySelectorAll<HTMLElement>("[data-sound]")], came === "#film");
const talk = startTalk($(".talk"), () => {});
$(".talk").addEventListener("click", (e) => {
  if (!(e.target as Element).closest("[data-picks]")) talk.press();
});
startCalendar($("#events"), facts.events, facts.feasts);
startPuzzles($("#arcade"), (_, __, did) => {
  sound.cue(did === "win" ? "restore" : did === "pick" ? "lamp" : "step0");
  if (did === "win") {
    window.setTimeout(() => {
      if (game?.state().done.includes("arcade")) return;
      $<HTMLDialogElement>("#arcade").close();
      game?.won();
    }, 1600); // time to read what was learnt
  }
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
  for (const b of document.querySelectorAll<HTMLElement>("[data-go]"))
    b.toggleAttribute("data-done", !!s && (b.dataset.go === "pier" ? s.ended : s.done.includes(b.dataset.go!)));
};
const hint = $(".act"),
  map = $<HTMLDialogElement>("#map");
startCity($<HTMLCanvasElement>("#city"), facts, {
  talk,
  open,
  cue: sound.cue,
  mood: sound.mood,
  film: sound.film,
  caption(line) {
    const p = $(".caption"),
      now = line ? `${line.who}|${line.text}` : "";
    if (p.dataset.is === now) return;
    p.dataset.is = now;
    p.replaceChildren(
      ...(line ? [Object.assign(document.createElement("b"), { textContent: line.who }), line.text] : []),
    );
  },
  goal(g) {
    const box = $(".goal"),
      text = g ? g.text + (g.of && !g.turn ? ` ${g.n}/${g.of}` : "") : "";
    if (box.dataset.is === text) return;
    box.dataset.is = text;
    box.hidden = !g;
    box.querySelector("p")!.textContent = text;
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
  $("[data-leave]").onclick = g.skip;
  $("[data-light]").onclick = g.act;
  const film = async (loud: boolean) => {
    if (g.state().mode !== "title") return;
    sound.set(loud);
    if (loud) await sound.wait("film");
    g.begin();
  };
  for (const b of document.querySelectorAll<HTMLElement>("[data-film]")) b.onclick = () => film(!b.dataset.film);
  if (/^#film/.test(came)) film(came === "#film");
  $("[data-skip]").onclick = () => {
    map.close();
    g.skip();
  };
  $("[data-again]:not(#arcade *)").onclick = g.again;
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
$<HTMLFormElement>("#card form").onsubmit = async (e) => {
  e.preventDefault();
  const day = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  $<HTMLAnchorElement>("#card [data-save]").href = await paintCard(
    $<HTMLCanvasElement>("#card canvas"),
    $<HTMLInputElement>("#handle").value.trim(),
    "brought the lost commits home",
    day,
  );
  $("#card .made").hidden = false;
};
