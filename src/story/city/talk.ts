// The words of the game: a dark band at the foot of the screen, one line at a time.
import type { Line } from "./words";

export function startTalk(box: HTMLElement, blip: () => void) {
  const who = box.querySelector<HTMLElement>("[data-who]")!,
    text = box.querySelector<HTMLElement>("[data-text]")!,
    picks = box.querySelector<HTMLElement>("[data-picks]")!,
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let queue: Line[] = [],
    full = "",
    shown = 0,
    timer = 0,
    away = 0,
    done: (() => void) | null = null,
    hold = false; // the game waits
  const put = () => {
    // the whole line is there from the start for screen readers and for the layout; the rest of it is only unseen
    const rest = document.createElement("i");
    rest.textContent = full.slice(shown);
    text.replaceChildren(full.slice(0, shown), rest);
  };
  const next = () => {
    clearInterval(timer);
    clearTimeout(away);
    const l = queue.shift();
    if (!l) {
      box.hidden = true;
      hold = false;
      const f = done;
      done = null;
      f?.();
      return;
    }
    box.hidden = false;
    picks.replaceChildren();
    who.textContent = l[0];
    full = l[1];
    shown = calm ? full.length : 0;
    put();
    if (!calm)
      timer = window.setInterval(() => {
        shown = Math.min(full.length, shown + 2);
        put();
        if (shown % 6 === 0) blip();
        if (shown === full.length) clearInterval(timer);
      }, 28);
    if (!hold) away = window.setTimeout(next, 2200 + full.length * 55);
  };
  return {
    get busy() {
      return hold || picks.childElementCount > 0;
    },
    get open() {
      return !box.hidden;
    },
    /** Says some lines. `wait` holds the game until they are read. */
    say(lines: Line[], wait = false, then?: () => void) {
      if (hold && !wait) return; // small talk never cuts into the story
      queue = [...lines];
      done = then ?? null;
      hold = wait;
      next();
    },
    /** One press: finishes the line, or goes to the next one. */
    press() {
      if (picks.childElementCount) return;
      if (shown < full.length) {
        shown = full.length;
        clearInterval(timer);
        put();
      } else next();
    },
    /** A question with answers to choose from; an answer is a function or an address. */
    ask(line: Line, answers: [string, (() => void) | string][]) {
      queue = [line];
      done = null;
      hold = true;
      next();
      picks.replaceChildren(
        ...answers.map(([t, go]) => {
          if (typeof go === "string")
            return Object.assign(document.createElement("a"), {
              href: go,
              target: "_blank",
              rel: "noopener",
              textContent: t,
            });
          const b = Object.assign(document.createElement("button"), { type: "button", textContent: t });
          b.onclick = () => {
            picks.replaceChildren();
            go();
          };
          return b;
        }),
      );
      (picks.firstElementChild as HTMLElement).focus();
    },
    close() {
      queue = [];
      done = null;
      picks.replaceChildren();
      next();
    },
  };
}
