// Dialogs: anything with data-open="id" opens the dialog with that id.
export const open = (id?: string) => {
  const d = id && document.getElementById(id);
  if (d instanceof HTMLDialogElement) d.showModal();
};
document.addEventListener("click", (e) => {
  const el = e.target as Element;
  open(el.closest<HTMLElement>("[data-open]")?.dataset.open);
  if (el instanceof HTMLDialogElement && el.id !== "arcade") el.close(); // the backdrop
});
