import { $, live } from "./page";
import { headline } from "../story/calendar";

// the balloon
const cloth = $<HTMLAnchorElement>(".cloth"),
  say = headline(live.events, live.notice);
if (say) {
  cloth.textContent = say.text;
  cloth.href = say.link || "#calendar";
  if (/^https:/.test(say.link)) {
    cloth.target = "_blank";
    cloth.rel = "noopener";
  }
  cloth.hidden = false;
  cloth.dataset.cloth = "";
}
