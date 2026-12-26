// The menus in the header.
const drops = [...document.querySelectorAll<HTMLDetailsElement>("header details")]; // one open at a time, closed by a press elsewhere, a link or Escape
document.addEventListener("click", (e) =>
  drops.forEach((d) => {
    if (!d.contains(e.target as Node) || (e.target as Element).closest(".menu a, .quests a")) d.open = false;
  }),
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    drops.forEach((d) => {
      if (d.open) {
        d.open = false;
        d.querySelector("summary")!.focus();
      }
    });
});
