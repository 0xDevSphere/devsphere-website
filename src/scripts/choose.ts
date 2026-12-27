// The lists of the page's selects, drawn by the page: macOS opens its own system menu for a select in every browser
// and no CSS reaches it. The select stays and keeps the value. Phones keep their native picker.
const menu = document.createElement("div");
let from: HTMLSelectElement, // whose list this is
  was = false; // open when the press began: then the press closes it
const isOpen = () => menu.matches(":popover-open"),
  items = () => [...menu.children] as HTMLElement[];

const show = (s: HTMLSelectElement) => {
  from = s;
  const look = getComputedStyle(s),
    r = s.getBoundingClientRect(),
    below = innerHeight - r.bottom,
    up = r.top > below;
  menu.replaceChildren(
    ...[...s.options].map((o) => {
      const d = document.createElement("div");
      d.role = "option";
      d.tabIndex = -1;
      d.ariaSelected = String(o.selected);
      d.textContent = o.text;
      return d;
    }),
  );
  menu.ariaLabel = s.ariaLabel ?? s.labels[0]?.firstChild?.textContent?.trim() ?? "";
  Object.assign(menu.style, {
    font: look.font,
    color: look.color,
    backgroundColor: look.backgroundColor,
    left: `${r.left}px`,
    minWidth: `${r.width}px`,
    maxHeight: `${(up ? r.top : below) - 8}px`,
    top: up ? "auto" : `${r.bottom}px`,
    bottom: up ? `${below + r.height}px` : "auto",
  });
  s.after(menu); // inside its dialog, or it could not be pressed there
  s.focus(); // the focus comes back here when the list closes
  menu.showPopover();
  menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8))}px`;
  items()[Math.max(0, s.selectedIndex)]?.focus();
};
const pick = (i: number) => {
  menu.hidePopover();
  from.focus();
  if (i === from.selectedIndex) return;
  from.selectedIndex = i;
  for (const type of ["input", "change"]) from.dispatchEvent(new Event(type, { bubbles: true }));
};

if ("popover" in menu && matchMedia("(pointer: fine)").matches) {
  menu.className = "options";
  menu.role = "listbox";
  menu.popover = "auto";
  for (const s of document.querySelectorAll("select")) {
    s.addEventListener("mousedown", (e) => {
      if (e.button) return;
      e.preventDefault();
      was = isOpen() && from === s;
    });
    // on click, not on mousedown: letting go of the button would close the list again
    s.addEventListener("click", () => {
      if (!was) show(s);
      was = false;
    });
    s.addEventListener("keydown", (e) => {
      if (![" ", "Enter", "ArrowDown", "ArrowUp"].includes(e.key) || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      show(s);
    });
  }
  menu.addEventListener("click", (e) => {
    e.preventDefault(); // inside a label: it would press the select
    const i = items().indexOf(e.target as HTMLElement);
    if (i >= 0) pick(i);
  });
  menu.addEventListener("pointermove", (e) => {
    if (e.target !== menu) (e.target as HTMLElement).focus({ preventScroll: true });
  });
  menu.addEventListener("keydown", (e) => {
    e.stopPropagation(); // not for the prompt on the door, the raven or the game
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const all = items(),
      i = all.indexOf(document.activeElement as HTMLElement),
      to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === "Escape") return; // the browser closes it
    if (e.key === "Tab") return menu.hidePopover();
    e.preventDefault();
    if (e.key === "Enter" || e.key === " ") return pick(i);
    if (to !== undefined) return all[Math.max(0, Math.min(all.length - 1, to))].focus();
    if (e.key.length === 1)
      [...all.slice(i + 1), ...all.slice(0, i + 1)]
        .find((d) => d.textContent!.toLowerCase().startsWith(e.key.toLowerCase()))
        ?.focus();
  });
  menu.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true }); // the list scrolls, the door does not burn
  for (const type of ["wheel", "resize"]) addEventListener(type, () => menu.hidePopover(), { passive: true });
}
