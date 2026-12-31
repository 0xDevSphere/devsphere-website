// A small secret: three presses on the lit books in the old tree open the admin panel's password window.
import { $ } from "./page";
import { open } from "./dialogs";
import { books as pile } from "../story/world";
import { lantern } from "../story/birds";
import { toCanvas, type Art } from "../story/paint";

let times = 0,
  last = 0;
export const books = () => {
  const now = performance.now();
  times = now - last < 2500 ? times + 1 : 1;
  last = now;
  if (times < 3) return;
  times = 0;
  open("keyhole");
  draw();
};
/** The books of the tree on a dark shelf, with a lantern beside them. */
const draw = () => {
  const g = $<HTMLCanvasElement>("#keyhole canvas").getContext("2d")!,
    put = (a: Art, x: number, y: number) => g.drawImage(toCanvas(a), x, y);
  for (const [r, c] of [
    [150, "#141a38"],
    [86, "#1d2447"],
    [58, "#2a2f55"],
    [34, "#463f5c"],
  ] as const) {
    g.fillStyle = c; // light in steps around the lantern
    for (let y = 0; y < 84; y++) {
      const w = Math.round(Math.sqrt(Math.max(0, r * r - (y - 62) ** 2)) / 3) * 3;
      g.fillRect(124 - w, y, w * 2, 1);
    }
  }
  g.fillStyle = "#4b3642";
  g.fillRect(0, 79, 150, 5);
  g.fillStyle = "#8d6658";
  g.fillRect(0, 78, 150, 1);
  put(pile(), 8, 12);
  put(lantern(17, 1), 116, 51);
};
const info = $<HTMLButtonElement>("#keyhole .info");
info.onclick = () => info.setAttribute("aria-expanded", String(info.getAttribute("aria-expanded") !== "true"));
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
