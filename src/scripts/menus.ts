// The menus in the header.
const drops = [...document.querySelectorAll<HTMLDetailsElement>("header details")]; // one open at a time, closed by a press elsewhere, a link or Escape
document.addEventListener("click", (e) =>
  drops.forEach((d) => {
    if (!d.contains(e.target as Node) || (e.target as Element).closest(".menu a, .quests a")) d.open = false;
  }),
);
// links to a part of the valley: the raven flies to where its board can be read
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]:not([data-open])'),
    to = a && document.getElementById(a.hash.slice(1));
  if (
    !to ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    !window.__story?.go(to.id === "main" ? to.querySelector("[data-stop]")! : to)
  )
    return;
  e.preventDefault();
  history.pushState(null, "", a.hash);
  to.tabIndex = -1;
  to.focus({ preventScroll: true });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    drops.forEach((d) => {
      if (d.open) {
        d.open = false;
        d.querySelector("summary")!.focus();
      }
    });
});
