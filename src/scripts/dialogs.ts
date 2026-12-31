// Dialogs: anything with data-open="id" opens the dialog with that id. Links keep their own page for a new tab.
export const open = (id?: string) => {
  const d = id && document.getElementById(id);
  if (d instanceof HTMLDialogElement) d.showModal();
};
document.addEventListener("click", (e) => {
  const el = e.target as Element;
  const opener = el.closest<HTMLElement>("[data-open]");
  if (opener && !(opener.matches("a") && (e.ctrlKey || e.metaKey || e.shiftKey))) {
    e.preventDefault();
    open(opener.dataset.open);
  }
  if (el instanceof HTMLDialogElement && el.id !== "arcade") el.close(); // the backdrop
});
