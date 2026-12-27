// A small secret: three presses on the lit books in the old tree open the admin panel's password window.
import { $ } from "./page";
import { open } from "./dialogs";

let times = 0,
  last = 0;
export const books = () => {
  const now = performance.now();
  times = now - last < 2500 ? times + 1 : 1;
  last = now;
  if (times < 3) return;
  times = 0;
  open("keyhole");
};
const form = $<HTMLFormElement>("#keyhole .body"),
  pw = $<HTMLInputElement>("#keyhole #pw"),
  msg = $("#keyhole .msg");
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.textContent = "Checking…";
  const r = await fetch("/api/login", {
    method: "POST",
    body: JSON.stringify({ password: pw.value }),
    headers: { "content-type": "application/json" },
  }).catch(() => null);
  pw.value = "";
  if (r?.ok) return location.assign("/admin/");
  msg.textContent = (await r?.json().catch(() => null))?.error ?? "No connection to the server.";
  pw.focus();
});
