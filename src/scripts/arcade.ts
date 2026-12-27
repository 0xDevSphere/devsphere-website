import { $, root } from "./page";
import type { Story } from "./page";
import { startArcade } from "../story/arcade";
import { startSound } from "../story/sound";
import { open } from "./dialogs";
import { quest } from "./quests";
import { books } from "./books";

const sound = startSound(() => window.__story?.place(), [...document.querySelectorAll<HTMLElement>("[data-sound]")]);
window.__sound = sound;
let last: Parameters<Story["arcade"]> | undefined;
const machines = startArcade($<HTMLDialogElement>("#arcade"), (...a) => {
  last = a;
  window.__story?.arcade(...a);
  if (a[2] === "win") {
    window.__story?.cheer();
  }
  sound.blip(a[2]);
});
window.__arcade = machines;
const arcade = $<HTMLDialogElement>("#arcade");
arcade.addEventListener("played", () => quest("win")); // any finished game, whatever the score
new MutationObserver(() => {
  if (arcade.open) arcade.querySelector(".card")!.scrollTop = 0;
  window.__story?.enter(arcade.open);
}).observe(arcade, { attributeFilter: ["open"] });
// what can be pressed in the picture: a machine, the arcade's door, the raven
const spot = (e: MouseEvent) => {
  const s = window.__story,
    { clientX: x, clientY: y } = e;
  if (
    !s ||
    root.classList.contains("welcome") ||
    e
      .composedPath()
      .some(
        (n) => n instanceof Element && n.matches(".card, .house, .cloth, .say, header, footer, dialog:not(#arcade)"),
      )
  )
    return null;
  const i = s.machineAt(x, y - document.querySelector("#valley")!.getBoundingClientRect().top);
  /* on phones the picture sits higher while the arcade is open */ return i >= 0
    ? () => machines.pick(i)
    : s.ravenAt(x, y)
      ? () => {
          s.poke();
          quest("wake");
        }
      : s.doorAt(x, y)
        ? () => open("arcade")
        : s.booksAt(x, y)
          ? books
          : null;
};
document.addEventListener("click", (e) => {
  if ((e.target as Element).closest('.say[data-say="raven"]')) window.__story?.next();
  else spot(e)?.();
});
document.addEventListener(
  "pointermove",
  (e) => {
    const f = spot(e);
    root.style.cursor = f && f !== books ? "pointer" : ""; // the books keep their secret
  },
  { passive: true },
);

/** The arcade shows the machine picked before the valley was ready. */
export const catchUp = (story: Story) => {
  if (last) story.arcade(last[0], last[1], "pick");
};
