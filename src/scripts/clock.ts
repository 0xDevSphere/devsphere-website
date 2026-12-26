import { $, live, root } from "./page";
import { clock24, dress, hourNow } from "../story/index";

// the clock: shows the valley's time, and moves it. Season and festival can be tried on as well.
const box = $<HTMLDetailsElement>(".clock"),
  range = box.querySelector("input")!,
  now = box.querySelector("[data-now]")!,
  hands = box.querySelectorAll<SVGElement>("[data-hand]"),
  season = $<HTMLSelectElement>("#season"),
  fest = $<HTMLSelectElement>("#fest");
const tell = () => {
  const h = hourNow(),
    m = Math.round(h * 60) % 1440,
    text = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  now.textContent = text;
  range.setAttribute("aria-valuetext", text);
  if (document.activeElement !== range || clock24.set === null) range.value = String(h);
  hands[0].style.transform = `rotate(${m / 2}deg)`;
  hands[1].style.transform = `rotate(${(m % 60) * 6}deg)`;
  if (!window.__story) root.dataset.sky = h < 5.6 || h >= 18.3 ? "night" : "day";
  dress.now = window.__today(new Date());
  const s = window.__story,
    lit = $<HTMLElement>(".lit"),
    n = s ? s.lamps() : 0;
  if (s) {
    lit.hidden = false;
    lit.lastElementChild!.textContent = `${n} of 13 lamps lit`;
  }
};
const GREET: Record<string, string> = {
    christmas: "Merry Christmas!",
    newyear: "Happy New Year!",
    diwali: "Happy Diwali!",
    holi: "Happy Holi!",
    eid: "Eid Mubarak!",
    halloween: "",
  },
  hello = $('[data-say="raven"][data-at="0"]'),
  plain = hello.textContent!;
const wear = () => {
  dress.season = (season.value || null) as typeof dress.season;
  dress.fest = fest.value === "auto" ? null : fest.value;
  const f = dress.fest ?? dress.now.fest;
  hello.textContent =
    f === "halloween" ? "The lamps went out. Stay close to me." : GREET[f] ? `${GREET[f]} ${plain}` : plain;
  if (!window.__story) {
    root.dataset.season = dress.season ?? dress.now.season;
    root.dataset.fest = f;
  }
};
range.addEventListener("input", () => {
  clock24.set = range.valueAsNumber;
  tell();
});
season.addEventListener("change", wear);
fest.addEventListener("change", wear);
box.querySelector("[data-real]")!.addEventListener("click", () => {
  const d = new Date();
  clock24.set = d.getHours() + d.getMinutes() / 60;
  season.value = "";
  fest.value = "auto";
  wear();
  tell();
  clock24.set = null;
});
// the same three choices on the welcome screen
const tune = Object.fromEntries(
  [...document.querySelectorAll<HTMLSelectElement>("[data-tune]")].map((s) => [s.dataset.tune, s]),
);
tune.hour.addEventListener("change", () => {
  clock24.set = tune.hour.value ? +tune.hour.value : null;
  tell();
});
tune.season.addEventListener("change", () => {
  season.value = tune.season.value;
  wear();
});
tune.fest.addEventListener("change", () => {
  fest.value = tune.fest.value;
  wear();
});
tell();
setInterval(tell, 1000);
{
  const q = new URLSearchParams(location.search);
  if (q.has("season")) season.value = q.get("season")!;
  if (q.has("festival")) fest.value = q.get("festival")!;
  if (season.selectedIndex < 0) season.value = "";
  if (fest.selectedIndex < 0) fest.value = "auto";
  tune.season.value = season.value;
  tune.fest.value = fest.value;
  wear();
}

/** Dresses the site for a festival picked elsewhere (on the welcome screen). */
export const celebrate = (id: string) => {
  fest.value = tune.fest.value = id;
  wear();
};
