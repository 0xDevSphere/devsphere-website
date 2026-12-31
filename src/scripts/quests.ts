// The quest list in the header: five things to do in the valley. Progress stays in this browser.
import { $, root } from "./page";

const KEY = "devsphere-quests",
  box = $<HTMLDetailsElement>(".quests"),
  items = [...box.querySelectorAll<HTMLElement>("[data-quest]")],
  label = box.querySelector<HTMLElement>("[data-count]")!,
  news = box.querySelector<HTMLElement>("[role=status]")!;
let done = new Set<string>();
try {
  const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  if (Array.isArray(v)) done = new Set(items.map((e) => e.dataset.quest!).filter((id) => v.includes(id)));
} catch {} // storage blocked or broken: start again

const show = () => {
  for (const e of items) {
    const won = done.has(e.dataset.quest!);
    e.classList.toggle("won", won);
    e.querySelector("[data-tick]")!.setAttribute("aria-pressed", String(won));
    e.querySelector(".sr")!.textContent = won ? " (done)" : "";
  }
  if (done.size === items.length) remember("devsphere-story", "1");
  door();
};
/** Reads or keeps something in this browser; without storage it is only gone at the next visit. */
const remember = (key: string, value?: string) => {
  try {
    if (value) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
/** Story mode opens when all five are done, and stays open. It says how far the story is. */
const door = () => {
  const open = done.size === items.length || !!remember("devsphere-story");
  let found = 0,
    end = false;
  try {
    const v = JSON.parse(remember("devsphere-save") ?? "null");
    if (Array.isArray(v?.done)) found = Math.min(5, v.done.length);
    end = v?.end === true;
  } catch {}
  box.classList.toggle("all", open);
  if (open && !end) root.dataset.rot = "";
  else delete root.dataset.rot;
  box.querySelector("[data-word]")!.textContent = open ? "Story mode" : "Quests";
  box.querySelector("summary")!.setAttribute("aria-label", open ? "Story mode" : "Quests");
  label.textContent = open ? (found && !end ? `${found}/5` : "") : `${done.size}/${items.length}`;
  document.querySelector<HTMLElement>("[data-closed]")!.hidden = open;
  for (const d of document.querySelectorAll<HTMLElement>("[data-door]")) {
    const go = d.querySelector("a")!;
    d.hidden = !open;
    if (!found && !end) continue;
    d.querySelector("p")!.textContent = end
      ? "The city is whole again, thanks to you."
      : `${found} of 5 memory blocks found.`;
    go.textContent = end ? "Visit the city" : "Continue the story";
    go.href = end ? "/city#loud" : "/city#film";
  }
  if (open)
    document.querySelector('[data-say="raven"][data-at="12"]')!.textContent =
      "The lantern is home. Now let me show you the other side.";
};
addEventListener("pageshow", (e) => e.persisted && door()); // back from the story
// Story mode opens over this page. On a page of its own a browser would keep the film silent until the next press.
let over: HTMLIFrameElement | null = null;
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("[data-door] a");
  if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  document.querySelector<HTMLElement>('[data-sound][aria-pressed="true"]')?.click(); // the valley falls silent
  over = document.createElement("iframe");
  over.className = "over";
  over.title = "Story mode";
  over.allow = "autoplay; fullscreen";
  over.src = a.href;
  over.onload = () => over?.focus();
  history.pushState(null, "", "/city");
  document.body.append(over);
  root.dataset.away = ""; // the valley stands still, see story/index.ts
});
addEventListener("popstate", () => {
  if (!over) return;
  over.remove();
  over = null;
  delete root.dataset.away;
  door();
});
// "Story mode" in the menu and at the end of the page: the list, with the door in it once it is open
document.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("[data-quests]")) return;
  document.querySelector<HTMLDetailsElement>(".menu")!.open = false;
  box.open = true;
  box.querySelector("summary")!.focus();
});
let calm = 0;
/** Marks a quest as done, once, and lets the birds cheer. */
export const quest = (id: string) => {
  const e = items.find((x) => x.dataset.quest === id);
  if (!e || done.has(id)) return;
  done.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...done]));
  } catch {}
  show();
  news.textContent = `Quest done: ${e.querySelector("[data-name]")!.textContent}`;
  box.classList.add("fresh");
  window.__story?.cheer();
  clearTimeout(calm);
  calm = window.setTimeout(() => box.classList.remove("fresh"), 3500);
};
show();

// the box can be ticked by hand, in case a quest was done and not noticed
for (const e of items)
  e.querySelector<HTMLButtonElement>("[data-tick]")!.addEventListener("click", () => quest(e.dataset.quest!));
new MutationObserver(() => {
  if (root.dataset.at === "12") quest("fly");
}).observe(root, { attributeFilter: ["data-at"] });
document.addEventListener("click", (e) => {
  if ((e.target as Element).closest('[data-open^="who-"]')) quest("meet");
});
for (const d of document.querySelectorAll<HTMLDetailsElement>(".faq details"))
  d.addEventListener("toggle", () => d.open && quest("ask"));
