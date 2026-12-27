import type { Site } from "../lib/schema";
type Event = Site["events"][number];
/** [id, name, first day, last day, the day itself] */
export type Span = readonly [string, string, string, string, string];
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const nice = (s: string, year = false) =>
  new Date(`${s}T12:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    ...(year && { year: "numeric" }),
  });
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = text;
  return e;
};

/** What the server gives the pages to show. */
export type Live = { events: Event[]; notice: Site["notice"]; feasts: Span[] };
/** The next event of the coming month, otherwise the club's notice; null if there is neither. An event has no link here: the calendar tells the rest. */
export const headline = (events: Event[], notice: Site["notice"], now = new Date()) => {
  const today = iso(now),
    soon = iso(new Date(now.getTime() + 31 * 864e5)),
    next = events
      .filter((e) => e.announce && (e.until || e.date) >= today && e.date <= soon)
      .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  if (next) return { text: `${next.title}, ${next.date <= today ? "on now" : nice(next.date)}`, link: "" };
  return notice.text && (notice.until || "9999") >= today ? { text: notice.text, link: notice.link } : null;
};

/** For the admin panel: the days that are picked. The first press is the first day, a later one the last. */
export type Pick = { from: string; to: string; did(): void };

/** Without `pick`, a pressed day shows what is on that day, and a second press the whole month again. */
export function startCalendar(box: HTMLElement, events: () => Event[], spans: Span[], pick?: Pick) {
  const grid = box.querySelector("[data-days]")!,
    list = box.querySelector("[data-list]")!,
    title = box.querySelector("[data-month]")!,
    today = iso(new Date());
  let one = "",
    at = [0, 0];
  const show = (y: number, m: number) => {
    at = [y, m];
    const first = new Date(y, m, 1),
      days = new Date(y, m + 1, 0).getDate(),
      from = iso(first),
      to = iso(new Date(y, m, days));
    title.textContent = first.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const mine = events().filter((e) => e.date <= to && (e.until || e.date) >= from),
      feasts = spans.filter((s) => s[4] >= from && s[4] <= to);
    grid.replaceChildren(
      ...Array.from({ length: first.getDay() }, () => el("span")),
      ...Array.from({ length: days }, (_, k) => {
        const d = iso(new Date(y, m, k + 1)),
          on = mine.filter((e) => e.date <= d && d <= (e.until || e.date)),
          feast = feasts.find((s) => s[4] === d),
          chosen = pick ? pick.from && d >= pick.from && d <= (pick.to || pick.from) : d === one,
          c = el("button", [on.length && "event", feast && "feast", d === today && "today"].filter(Boolean).join(" ")),
          day = el("time", "", String(k + 1));
        day.dateTime = d;
        c.type = "button";
        c.append(day);
        c.setAttribute("aria-pressed", String(!!chosen));
        c.onclick = () => {
          if (!pick) one = one === d ? "" : d;
          else if (pick.from && !pick.to && d > pick.from) pick.to = d;
          else [pick.from, pick.to] = pick.from === d && !pick.to ? ["", ""] : [d, ""];
          show(y, m);
          box.querySelector<HTMLElement>(`[datetime="${d}"]`)!.parentElement!.focus({ preventScroll: true });
          pick?.did();
        };
        const what = [...on.map((e) => e.title), feast?.[1], d === today && "today"].filter(Boolean).join(", ");
        if (what) {
          c.title = what;
          c.append(el("span", "sr", `: ${what}`));
        }
        return c;
      }),
    );
    const held = one ? mine.filter((e) => e.date <= one && one <= (e.until || e.date)) : mine,
      rows = [
        ...held.map((e) => ({ at: e.date, e })),
        ...feasts.filter((s) => !one || s[4] === one).map((s) => ({ at: s[4], s })),
      ].sort((a, b) => (a.at < b.at ? -1 : 1));
    list.replaceChildren(
      ...rows.map((r) => {
        const li = el("li", "e" in r ? "event" : "feast");
        if ("s" in r) {
          li.append(el("b", "", nice(r.at)), el("span", "", r.s[1]));
          return li;
        }
        const e = r.e,
          body = el("div"),
          name = e.link
            ? Object.assign(el("a", "", e.title), { href: e.link, target: "_blank", rel: "noopener" })
            : el("strong", "", e.title);
        body.append(name);
        const where = [e.time, e.place].filter(Boolean).join(", ");
        if (where) body.append(el("p", "", where));
        if (e.note) body.append(el("p", "", e.note));
        li.append(
          el("b", "", e.until && e.until !== e.date ? `${nice(e.date)} to ${nice(e.until)}` : nice(e.date)),
          body,
        );
        return li;
      }),
      ...(held.length
        ? []
        : [el("li", "none", one ? `Nothing planned on ${nice(one)}.` : "No club events this month yet.")]),
    );
    const step = (n: number) => () => {
      const d = new Date(y, m + n, 1);
      one = "";
      show(d.getFullYear(), d.getMonth());
    };
    box.querySelector<HTMLButtonElement>("[data-prev]")!.onclick = step(-1);
    box.querySelector<HTMLButtonElement>("[data-next]")!.onclick = step(1);
  };
  const next = events()
      .filter((e) => (e.until || e.date) >= today)
      .sort((a, b) => (a.date < b.date ? -1 : 1))[0],
    d = next && next.date > today ? new Date(`${next.date}T12:00`) : new Date();
  show(d.getFullYear(), d.getMonth()); // opens on the month of the next event
  return () => show(at[0], at[1]); // after a change
}
