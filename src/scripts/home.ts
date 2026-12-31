// Starts the home page. Each file below looks after one part of it.
import { $, live, root } from "./page";
import "./owl";
import "./balloon";
import "./menus";
import "./choose";
import "./portraits";
import { open } from "./dialogs";
import { celebrate } from "./clock";
import { catchUp } from "./arcade";
import { startStory } from "../story/index";
import { startWelcome } from "../story/welcome";
import { startCalendar } from "../story/calendar";

startCalendar($<HTMLElement>("#calendar"), () => live.events, live.feasts);

const doc = document.getElementById(location.hash.slice(1)) instanceof HTMLDialogElement; // old page addresses redirect here (astro.config.mjs)
open(location.hash.slice(1));
if (root.classList.contains("boot"))
  startStory($<HTMLCanvasElement>("#valley"), window.__load.set)
    .then(async (story) => {
      if (!story) return window.__load.skip();
      window.__story = story;
      catchUp(story);
      if (!doc) {
        root.classList.add("welcome");
        if (!(await startWelcome($<HTMLElement>("#welcome"), () => {}, celebrate))) root.classList.remove("welcome");
      }
      window.__load.end(() => {});
    })
    .catch((e) => {
      console.error(e);
      root.classList.remove("story", "welcome");
      window.__load.skip();
    });
