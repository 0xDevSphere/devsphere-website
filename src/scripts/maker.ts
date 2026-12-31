// The card at the end of the story: its choices, the picture, and the file to keep. Drawn here, nothing is sent.
import { ACCENT, bigCard, CHOICES, GROUPS, paintCard, PAPER, type Card, type Choice } from "../story/card";

const KEY = "devsphere-card",
  form = document.querySelector<HTMLFormElement>("[data-maker]")!,
  $ = <T extends HTMLElement>(q: string) => form.querySelector<T>(q)!,
  canvas = $<HTMLCanvasElement>("canvas"),
  who = $<HTMLInputElement>("#handle"),
  line = $<HTMLInputElement>("#card-line"),
  undo = $<HTMLButtonElement>("[data-undo]"),
  names = Object.keys(CHOICES) as Choice[],
  day = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
  OWN = { Paper: "#3b2f5c", Accent: "#d9a5c4" } as const;

const set = (n: Choice) => {
  const box = document.createElement("fieldset");
  box.dataset.set = n;
  box.append(Object.assign(document.createElement("legend"), { textContent: n }));
  CHOICES[n].forEach((says, i) => {
    const label = document.createElement("label"),
      col = n === "Paper" ? PAPER[i]?.[0] : n === "Accent" ? ACCENT[i] : "";
    label.append(
      Object.assign(document.createElement("input"), {
        type: "radio",
        name: n,
        value: String(i),
        defaultChecked: i === 0,
      }),
      says,
    );
    if (col) label.style.setProperty("--col", col);
    box.append(label);
  });
  if (n === "Paper" || n === "Accent") {
    const own = Object.assign(document.createElement("input"), {
      type: "color",
      name: `own ${n}`,
      defaultValue: OWN[n],
      ariaLabel: `Your own colour: ${n}`,
    });
    own.addEventListener("input", () => (radio(n, CHOICES[n].length - 1)!.checked = true)); // before the form draws
    box.append(own);
  }
  return box;
};
const radio = (n: Choice, i: number) => form.querySelector<HTMLInputElement>(`[name="${n}"][value="${i}"]`);
for (const [group, list] of GROUPS) $(`[data-group="${group}"]`).append(...list.map(set));

// one group at a time
const tabs = [...form.querySelectorAll<HTMLButtonElement>("[role=tab]")],
  show = (t: HTMLButtonElement) => {
    for (const o of tabs) {
      o.ariaSelected = String(o === t);
      o.tabIndex = o === t ? 0 : -1;
      $(`[data-group="${o.textContent!.trim()}"]`).hidden = o !== t;
    }
  };
tabs.forEach((t, i) => {
  t.onclick = () => show(t);
  t.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const to = tabs[(i + step + tabs.length) % tabs.length];
    show(to);
    to.focus();
  };
});
show(tabs[0]);

const read = () => {
    const f = new FormData(form);
    return {
      ...Object.fromEntries(names.map((n) => [n, Number(f.get(n))])),
      who: who.value.trim(),
      line: line.value.trim(),
      paper: f.get("own Paper"),
      accent: f.get("own Accent"),
    } as unknown as Card;
  },
  fill = (k: Partial<Record<string, unknown>>) => {
    for (const n of names) (radio(n, Number(k[n])) ?? radio(n, 0)!).checked = true;
    who.value = String(k.who ?? "");
    line.value = String(k.line ?? line.defaultValue);
    for (const n of ["Paper", "Accent"] as const) {
      const c = String(k[n.toLowerCase()]);
      $<HTMLInputElement>(`[name="own ${n}"]`).value = /^#[0-9a-f]{6}$/i.test(c) ? c : OWN[n];
    }
  };
const past: string[] = [];
let now = "";
const draw = (back = false) => {
  const k = read(),
    text = JSON.stringify(k);
  if (now && !back && text !== now) past.push(now);
  now = text;
  undo.disabled = !past.length;
  $('[data-set="Friend’s pose"]').hidden = k.Friend === 0;
  paintCard(canvas, k, day);
  try {
    localStorage.setItem(KEY, text);
  } catch {} // storage blocked: the card is still made
};
try {
  const k = JSON.parse(localStorage.getItem(KEY) ?? "null");
  if (k) fill(k);
} catch {} // nothing kept, or not readable: a new card
form.oninput = () => draw();
undo.onclick = () => {
  fill(JSON.parse(past.pop()!));
  draw(true);
};
$("[data-chance]").onclick = () => {
  for (const n of names) {
    const all = CHOICES[n].filter((c) => c !== "My own").length;
    radio(n, Math.floor(Math.random() * all))!.checked = true;
  }
  draw();
};
$("[data-fresh]").onclick = () => {
  fill({ who: who.value });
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
).then(
  () => draw(),
  () => draw(),
);
