import { LEVELS, fresh, run, solved, target, type Level, type Repo } from "../lib/git";
import { Art } from "./paint";
import { lantern, ravenPerched } from "./birds";

const KEY = "devsphere-puzzles";
const load = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const save = (v: string[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* private mode: progress lasts until the page closes */
  }
};

/** The commit graph as crisp squares and lines. Branch names sit beside the commit they point to. */
function draw(r: Repo): string {
  const x = (i: number) => 14 + i * 38,
    y = (l: number) => 58 - l * 30,
    at = new Map(r.commits.map((c, i) => [c.id, [x(i), y(c.lane)]]));
  const live = new Set<string>(),
    walk = (id: string) => {
      if (!live.has(id)) {
        live.add(id);
        r.commits.find((c) => c.id === id)!.parents.forEach(walk);
      }
    };
  Object.values(r.branches).forEach(walk);
  let s = "";
  for (const c of r.commits)
    if (live.has(c.id))
      for (const p of c.parents) {
        const [a, b] = at.get(p)!,
          [e, f] = at.get(c.id)!;
        s +=
          `<path class="l${Math.max(c.lane, f === b ? 0 : 1)}" d="M${a} ${b}L${b === f ? "" : `${a + 14} ${f}L`}${e} ${f}"/>`.replace(
            `L${a + 14} ${f}L${e}`,
            f > b ? `L${e - 14} ${b}L${e}` : `L${a + 14} ${f}L${e}`,
          );
      }
  for (const c of r.commits)
    if (live.has(c.id)) {
      const [a, b] = at.get(c.id)!;
      s += `<rect class="k-${c.kind} l${c.lane}" x="${a - 7}" y="${b - 7}" width="14" height="14"/>${c.kind === "bad" ? `<path class="x" d="M${a - 3} ${b - 3}l6 6m0-6l-6 6"/>` : c.kind === "undo" ? `<path class="x" d="M${a + 4} ${b}h-8m3-3l-3 3l3 3"/>` : ""}`;
    }
  const names = new Map<string, string[]>();
  for (const [n, id] of Object.entries(r.branches))
    names.set(id, [...(names.get(id) ?? []), n === "origin/main" ? "GitHub" : n === r.head ? `${n} (you)` : n]);
  for (const [id, n] of names) {
    const [a, b] = at.get(id)!;
    n.forEach((t, i) => (s += `<text x="${a - 7}" y="${b > 40 ? b + 24 + i * 15 : b - 13 - i * 15}">${t}</text>`));
  }
  return `<svg viewBox="0 0 ${Math.max(238, x(r.commits.length) + 30)} 104" role="img" aria-label="${r.commits.filter((c) => live.has(c.id)).length} commits; ${Object.keys(r.branches).join(", ")}">${s}</svg>`;
}

/** Paints a contribution card on a 320 x 180 canvas and returns it as a large picture to save. */
export async function paintCard(c: HTMLCanvasElement, who: string, line: string, day: string) {
  const g = c.getContext("2d")!;
  await document.fonts.load("20px 'Jersey 10'");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#28325a";
  g.fillRect(0, 0, 320, 180);
  g.fillStyle = "#fbf4e6";
  g.fillRect(6, 6, 308, 168);
  g.fillStyle = "#b7d0dc";
  g.fillRect(6, 6, 104, 168);
  const pic = (a: Art, x: number, y: number) => {
    const t = document.createElement("canvas");
    t.width = a.w;
    t.height = a.h;
    t.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(a.d), a.w, a.h), 0, 0);
    g.drawImage(t, x, y);
  };
  pic(ravenPerched(72, { hero: true }), 10, 72);
  pic(lantern(17, 1), 70, 91);
  g.fillStyle = "#28325a";
  g.fillRect(6, 135, 104, 2);
  const words = (s: string, y: number, size: number, col: string) => {
    g.fillStyle = col;
    do g.font = `${size}px "Jersey 10"`;
    while (g.measureText(s).width > 186 && --size > 8);
    g.fillText(s, 122, y);
  };
  words("DevSphere, RV University", 32, 20, "#2f6f86");
  words(`@${who}`, 66, 36, "#28325a");
  words(line, 90, 20, "#28325a");
  words(day, 160, 20, "#55608a");
  for (let i = 0; i < 5; i++) {
    g.fillStyle = "#28325a";
    g.fillRect(122 + i * 30, 108, 18, 18);
    if (i) g.fillRect(110 + i * 30, 116, 12, 2);
    g.fillStyle = "#e2b23c";
    g.fillRect(125 + i * 30, 111, 12, 12);
  }
  const big = document.createElement("canvas");
  big.width = 1280;
  big.height = 720;
  const b = big.getContext("2d")!;
  b.imageSmoothingEnabled = false;
  b.drawImage(c, 0, 0, 1280, 720);
  return big.toDataURL("image/png");
}

export function startPuzzles(
  box: HTMLElement,
  tell: (sel: number, won: boolean[], did: "pick" | "move" | "win") => void,
) {
  const $ = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
  const tabs = [...box.querySelectorAll<HTMLButtonElement>("[data-level]")],
    says = $("[data-says]"),
    moves = $("[data-moves]"),
    award = $<HTMLFormElement>(".award");
  let done = load().filter((id) => LEVELS.some((l) => l.id === id)),
    level: Level = LEVELS.find((l) => !done.includes(l.id)) ?? LEVELS[0],
    past: Repo[] = [],
    cut = new Set<number>(),
    won = false;

  const say = (did: "pick" | "move" | "win") =>
    tell(
      LEVELS.indexOf(level),
      LEVELS.map((l) => done.includes(l.id)),
      did,
    );
  const chip = (text: string, on: () => void, pressed?: boolean) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
    b.onclick = on;
    return b;
  };
  const show = () => {
    const r = past[past.length - 1];
    tabs.forEach((t) => {
      t.setAttribute("aria-pressed", String(t.dataset.level === level.id));
      t.classList.toggle("won", done.includes(t.dataset.level!));
    });
    $("[data-goal]").textContent = level.goal;
    $("[data-aim]").hidden = !!level.file;
    box.querySelector("[data-yours]")!.innerHTML = level.file ? "" : draw(r);
    if (level.file) {
      const list = level.file.map((line, i) => {
        const b = chip(
          line,
          () => {
            cut.has(i) ? cut.delete(i) : cut.add(i);
            say("move");
            show();
            check(
              level.file!.every((_, k) => cut.has(k) !== level.keep!.includes(k)),
              "Press a line to take it out or put it back.",
            );
          },
          cut.has(i),
        );
        b.className = "line";
        return b;
      });
      const keep = [...box.querySelectorAll(".line")].indexOf(document.activeElement!);
      $("[data-yours]").replaceChildren(...list);
      list[keep]?.focus();
    } else $("[data-target]").innerHTML = draw(target(level));
    award.hidden = done.length < LEVELS.length;
  };
  const check = (ok: boolean, text: string) => {
    says.textContent = ok ? `Solved. ${level.learnt}` : text;
    says.classList.toggle("won", ok);
    if (!ok || won) return;
    won = true;
    if (!done.includes(level.id)) save((done = [...done, level.id]));
    const next = LEVELS.find((l) => !done.includes(l.id));
    if (next) moves.replaceChildren(chip(`Next: ${next.title}`, () => start(next)));
    else moves.replaceChildren();
    show();
    say("win");
  };
  const start = (l: Level) => {
    level = l;
    past = [fresh(l)];
    cut = new Set();
    won = false;
    says.classList.remove("won");
    says.textContent = l.file
      ? "Press a line to take it out or put it back."
      : l.edited
        ? "On main. 1 file changed, not staged."
        : `On ${past[0].head}. Pick a command.`;
    moves.replaceChildren(
      ...l.moves.map((m) =>
        chip(m, () => {
          const res = run(past[past.length - 1], m, l.edited);
          if (res.repo !== past[past.length - 1]) past.push(res.repo);
          say("move");
          show();
          check(solved(l, res.repo), `${m}: ${res.says}`);
        }),
      ),
    );
    show();
    say("pick");
    $(".card").scrollTop = 0;
  };
  tabs.forEach((t) => (t.onclick = () => start(LEVELS.find((l) => l.id === t.dataset.level)!)));
  $("[data-again]").onclick = () => start(level);
  $("[data-undo]").onclick = () => {
    if (won || level.file) return start(level);
    if (past.length > 1) past.pop();
    says.textContent = "One step back.";
    show();
  };

  award.onsubmit = async (e) => {
    e.preventDefault(); // nothing is sent: the card is drawn here, and the visitor mails it themselves
    const who = $<HTMLInputElement>("#gh").value.trim(),
      day = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    $<HTMLAnchorElement>("[data-save]").href = await paintCard(
      $<HTMLCanvasElement>(".award canvas"),
      who,
      "solved all five Git puzzles",
      day,
    );
    $(".done").hidden = false;
    // Gmail in the browser first: mailto does nothing for visitors who have no mail app set up
    const claim = $<HTMLAnchorElement>("[data-claim]"),
      to = claim.dataset.mail!,
      subject = encodeURIComponent("Git puzzle award claim"),
      body = encodeURIComponent(
        `Hi DevSphere,\n\nI solved all five Git puzzles on ${day}.\nMy GitHub: https://github.com/${who}\n\nMy award card is attached.\n`,
      );
    claim.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`;
    $<HTMLAnchorElement>("[data-write]").href = `mailto:${to}?subject=${subject}&body=${body}`;
  };
  start(level);
  return { pick: (i: number) => start(LEVELS[i]) };
}
