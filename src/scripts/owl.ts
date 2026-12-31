import { $ } from "./page";
// the owl gives the short answer; the card gives the full one
const owl = $('[data-say="owl"]'),
  answers = [...document.querySelectorAll<HTMLDetailsElement>(".faq details")];
answers.forEach((d) =>
  d.addEventListener("toggle", () => {
    owl.textContent = answers.find((x) => x.open)?.dataset.short ?? "The answers are over there.";
    if (d.open) window.__story?.nod();
  }),
);
