import { $, live, root } from "./page";
import { iso, nice } from "../story/calendar";

// the balloon: the next event of the coming month, otherwise the club's notice
const today = iso(new Date()),
  soon = iso(new Date(Date.now() + 31 * 864e5)),
  cloth = $<HTMLAnchorElement>(".cloth");
const next = live.events
  .filter((e) => e.announce && (e.until || e.date) >= today && e.date <= soon)
  .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
if (next) cloth.textContent = `${next.title}, ${next.date <= today ? "on now" : nice(next.date)}`;
else if (live.notice.text && (live.notice.until || "9999") >= today) {
  cloth.textContent = live.notice.text;
  cloth.href = live.notice.link || "#calendar";
  if (/^https:/.test(live.notice.link)) {
    cloth.target = "_blank";
    cloth.rel = "noopener";
  }
}
if (cloth.textContent) {
  cloth.hidden = false;
  cloth.dataset.cloth = "";
}
