// The admin panel: loads the saved content, edits a draft of it, and saves it through /api.
import { pixels, type View } from "./portrait";
import { spans, type Site } from "../../lib/schema";
import { nice, startCalendar, type Pick } from "../../story/calendar";
type Team = Site["team"][number];
type Ev = Site["events"][number];
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const login = $<HTMLFormElement>("#login"),
  desk = $("#desk"),
  panel = $("#panel"),
  tabs = $(".tabs"),
  note = $(".save .msg"),
  save = $<HTMLButtonElement>("[data-save]"),
  undo = $<HTMLButtonElement>("[data-discard]");
let site: Site,
  clean = "",
  tab = 0;
const dirty = () => !!site && JSON.stringify(site) !== clean,
  id = () => crypto.randomUUID().slice(0, 8),
  localDay = (d = new Date()) => d.toLocaleDateString("en-CA");
const call = async (path: string, method = "GET", body?: BodyInit) => {
  const r = await fetch(path, {
    method,
    body,
    headers: typeof body === "string" ? { "content-type": "application/json" } : {},
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  return {
    ok: !!r?.ok,
    status: r?.status ?? 0,
    data: data ?? { error: "No connection to the server. Nothing was saved." },
  };
};
const tell = (text = "", bad = false) => {
  note.textContent = text || (dirty() ? "You have changes that are not saved yet." : "Everything is saved.");
  note.classList.toggle("err", bad);
  save.disabled = undo.disabled = !dirty();
};

const el = (tag: string, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    k in e ? ((e as unknown as Record<string, unknown>)[k] = v) : e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
};
const btn = (text: string, on: () => void, cls = "", label = "") =>
  el("button", { type: "button", className: cls, onclick: on, ...(label && { ariaLabel: label }) }, text);
/** Opened rows; everything else stays one line high. */
const shown = new Set<string>(),
  toggle = (key: string) => {
    shown.has(key) ? shown.delete(key) : shown.add(key);
    draw();
    if (shown.has(key)) panel.querySelector<HTMLInputElement>(`[data-id="${key}"] .fields input`)?.focus();
  };
const HOME: Record<string, string> = {
  github: "https://github.com/",
  linkedin: "https://www.linkedin.com/in/",
  instagram: "https://www.instagram.com/",
  x: "https://x.com/",
};
/** "@ada" becomes the full address, "forms.gle/x" gets its https://. Anything else is left for the check on the server. */
const tidy = (key: string, v: string) => {
  v = v.trim();
  if (!v || /^https:\/\//.test(v)) return v;
  if (/^http:\/\//.test(v)) return v.replace("http:", "https:");
  if (HOME[key] && /^@?[\w.-]+$/.test(v) && !/\.(com|in|org|io|dev)$/.test(v)) return HOME[key] + v.replace("@", "");
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v) ? `https://${v}` : v;
};
/** A labelled field that writes straight into the draft. `path` lets the server's answer point at it. */
const field = <O extends object>(
  o: O,
  key: keyof O & string,
  label: string,
  path: string,
  opt: {
    type?: string;
    size?: string;
    max?: number;
    options?: [string, string][];
    area?: boolean;
    hint?: string;
    again?: boolean;
  } = {},
) => {
  const c = el(opt.options ? "select" : opt.area ? "textarea" : "input", {
    ...(opt.options || opt.area
      ? {}
      : { type: opt.type === "url" ? "text" : (opt.type ?? "text"), ...(opt.type === "url" && { inputMode: "url" }) }),
    ...(opt.max && { maxLength: opt.max }),
    "data-path": path,
    ...(opt.hint && { placeholder: opt.hint }),
  }) as HTMLInputElement;
  opt.options?.forEach(([v, t]) => c.append(el("option", { value: v }, t)));
  c.value = String(o[key]);
  if (opt.type === "url")
    c.addEventListener("change", () => {
      c.value = tidy(key, c.value);
      (o as Record<string, unknown>)[key] = c.value;
      tell();
    });
  c.addEventListener(opt.options ? "change" : "input", () => {
    (o as Record<string, unknown>)[key] = c.value;
    c.classList.remove("bad");
    tell();
    if (opt.again) draw();
  });
  return el("label", { className: `f ${opt.size ?? ""}` }, el("span", {}, label), c);
};
const tick = <O extends object>(o: O, key: keyof O & string, label: string) => {
  const c = el("input", { type: "checkbox", checked: !!o[key] }) as HTMLInputElement;
  c.onchange = () => {
    (o as Record<string, unknown>)[key] = c.checked;
    tell();
  };
  return el("label", { className: "check" }, c, label);
};
const hint = (t: string) => el("p", { className: "hint" }, t);

/** The days picked in the calendar above the list; the next event is made on them. */
const pick: Pick = { from: "", to: "", did: () => draw() };
let month: (() => void) | undefined;
const events = () => {
  const list = site.events,
    now = localDay(),
    past = (e: Ev) => (e.until || e.date) < now;
  const del = (e: Ev) =>
      btn(
        "Remove",
        () => {
          list.splice(list.indexOf(e), 1);
          draw();
        },
        "del",
        `Remove ${e.title || "this event"}`,
      ),
    d = (e: Ev) => new Date(`${e.date || now}T12:00`);
  const show = (e: Ev) => {
    const p = `events.${list.indexOf(e)}`,
      open = shown.has(e.id),
      bar = el(
        "div",
        { className: "row" },
        el(
          "button",
          { type: "button", className: "open", ariaExpanded: String(open), onclick: () => toggle(e.id) },
          el(
            "span",
            { className: "day" },
            String(d(e).getDate()),
            el("i", {}, d(e).toLocaleDateString("en", { month: "short" })),
          ),
          el(
            "span",
            {},
            el("b", {}, e.title || "New event"),
            el("small", {}, [e.time, e.place].filter(Boolean).join(", ") || "No time or place yet"),
          ),
        ),
        btn(open ? "Done" : "Edit", () => toggle(e.id), "", `${open ? "Close" : "Edit"} ${e.title || "this event"}`),
        del(e),
      );
    return !open
      ? el("div", { className: "item shut", "data-id": e.id }, bar)
      : el(
          "div",
          { className: "item", "data-id": e.id },
          bar,
          el(
            "div",
            { className: "fields" },
            field(e, "title", "Name", `${p}.title`, { size: "s6", max: 80, hint: "Git workshop" }),
            field(e, "date", "Day", `${p}.date`, { type: "date", size: "s2" }),
            field(e, "until", "Last day, if longer than one", `${p}.until`, { type: "date", size: "s2" }),
            field(e, "time", "Time", `${p}.time`, { size: "s2", max: 40, hint: "4 pm to 6 pm" }),
            field(e, "place", "Place", `${p}.place`, { max: 80 }),
            field(e, "link", "Sign-up link", `${p}.link`, { type: "url", hint: "https://" }),
            field(e, "note", "One or two lines about it", `${p}.note`, { size: "s6", max: 240, area: true }),
          ),
          el("div", { className: "row" }, tick(e, "announce", "Show on the balloon in the month before")),
        );
  };
  const by = [...list].sort((a, b) => (a.date < b.date ? -1 : 1)),
    next = by.filter((e) => !past(e)),
    old = by.filter(past).reverse();
  return [
    el(
      "p",
      {},
      btn(
        pick.from
          ? `Add an event on ${pick.to ? `${nice(pick.from)} to ${nice(pick.to)}` : nice(pick.from)}`
          : "Add an event",
        () => {
          const n = id();
          shown.add(n);
          list.push({
            id: n,
            title: "",
            date: pick.from || now,
            until: pick.to,
            time: "",
            place: "",
            link: "",
            note: "",
            announce: true,
          });
          pick.from = pick.to = "";
          draw();
          panel.querySelector<HTMLInputElement>(`[data-id="${list.at(-1)!.id}"] .fields input`)?.focus();
        },
        "btn",
      ),
    ),
    hint(
      pick.from
        ? "Longer than one day? Press the last day too."
        : "Press a day in the calendar, then write the details. The next event also flies under the balloon.",
    ),
    el("h2", {}, "Coming up"),
    ...(next.length ? next.map(show) : [hint("Nothing planned yet. Add your first event above.")]),
    ...(old.length ? [el("h2", {}, "Past"), ...old.map(show)] : []),
  ];
};

let editing: { id: string; pic: ImageBitmap; view: View } | null = null;
/** The portrait being made: live preview, three sliders, Use or Cancel. */
const cropper = (m: Team) => {
  const { pic, view } = editing!;
  let now = pixels(pic, view),
    soon = 0;
  const hold = el("span", {}, now),
    again = () => {
      cancelAnimationFrame(soon);
      soon = requestAnimationFrame(() => {
        now = pixels(pic, view);
        hold.replaceChildren(now);
      });
    };
  const slide = (key: "zoom" | "x" | "y" | "cut", label: string, min: number, max: number) => {
    const r = el("input", { type: "range", min, max, step: 0.01 }) as HTMLInputElement;
    r.value = String(view[key]);
    r.oninput = () => {
      view[key] = r.valueAsNumber;
      again();
    };
    return el("label", {}, label, r);
  };
  const use = async () => {
    tell("Saving the portrait…");
    const png = await new Promise<Blob | null>((ok) => now.toBlob(ok, "image/png"));
    if (!png) return tell("The portrait could not be made. Try another photo.", true);
    const r = await call("/api/photo", "POST", png);
    if (r.status === 401) return start();
    if (!r.ok) return tell(r.data.error, true);
    m.photo = r.data.photo;
    editing = null;
    draw();
  };
  return el(
    "div",
    { className: "face" },
    hold,
    el(
      "div",
      { className: "crop" },
      slide("zoom", "Closer", 1, 4),
      slide("x", "Sideways", 0, 1),
      slide("y", "Up or down", 0, 1),
      slide("cut", "Clear behind", 0, 1),
      el(
        "div",
        { className: "row" },
        btn("Use this portrait", use, "btn"),
        btn("Cancel", () => {
          editing = null;
          draw();
        }),
      ),
    ),
  );
};
const team = () => {
  const show = (m: Team) => {
    const all = site.team,
      p = `team.${all.indexOf(m)}`,
      mates = all.filter((x) => x.group === m.group),
      at = mates.indexOf(m),
      swap = (d: number) => {
        const a = all.indexOf(m),
          b = all.indexOf(mates[at + d]);
        [all[a], all[b]] = [all[b], all[a]];
        draw();
      };
    const pick = el("input", { type: "file", accept: "image/*" }) as HTMLInputElement;
    pick.onchange = async () => {
      const f = pick.files?.[0];
      if (!f) return;
      const pic = await createImageBitmap(f).catch(() => null);
      if (!pic) return tell("That file could not be read as a picture.", true);
      editing = { id: m.id, pic, view: { zoom: 1, x: 0.5, y: 0.2, cut: 0 } };
      draw();
    };
    const open = shown.has(m.id),
      face = () =>
        m.photo ? el("img", { src: m.photo, alt: "" }) : el("span", { className: "nophoto" }, (m.name || "?")[0]),
      step = (text: string, d: number, off: boolean) => {
        const b = btn(text, () => swap(d), "", `Move ${m.name} ${text.toLowerCase()}`) as HTMLButtonElement;
        b.disabled = off;
        return b;
      };
    const bar = el(
      "div",
      { className: "row" },
      el(
        "button",
        { type: "button", className: "open", ariaExpanded: String(open), onclick: () => toggle(m.id) },
        face(),
        el("span", {}, el("b", {}, m.name || "New person"), el("small", {}, m.role || "No position yet")),
      ),
      step("Up", -1, at === 0),
      step("Down", 1, at === mates.length - 1),
      btn(open ? "Done" : "Edit", () => toggle(m.id), "", `${open ? "Close" : "Edit"} ${m.name || "this person"}`),
      btn(
        "Remove",
        () => {
          all.splice(all.indexOf(m), 1);
          draw();
        },
        "del",
        `Remove ${m.name || "this person"}`,
      ),
    );
    if (!open) return el("div", { className: "item shut", "data-id": m.id }, bar);
    return el(
      "div",
      { className: "item", "data-id": m.id },
      bar,
      editing?.id === m.id
        ? cropper(m)
        : el("div", { className: "face" }, face(), el("label", {}, m.photo ? "Change photo" : "Add a photo", pick)),
      el(
        "div",
        { className: "fields" },
        field(m, "name", "Name", `${p}.name`, { max: 60 }),
        field(m, "role", "Position", `${p}.role`, { max: 60, hint: "Secretary" }),
        field(m, "group", "Shown under", `${p}.group`, {
          options: [
            ["core", "Core team"],
            ["advisor", "Founders and advisors"],
          ],
          again: true,
        }),
        field(m, "bio", "One line about them", `${p}.bio`, { max: 240 }),
        ...(
          [
            ["github", "GitHub"],
            ["linkedin", "LinkedIn"],
            ["instagram", "Instagram"],
            ["x", "X (Twitter)"],
          ] as const
        ).map(([k, t]) => field(m, k, t, `${p}.${k}`, { type: "url", hint: "Username or full address" })),
      ),
    );
  };
  const add = (group: Team["group"]) =>
    btn(
      "Add a person",
      () => {
        const n = id();
        shown.add(n);
        site.team.push({
          id: n,
          name: "",
          role: "",
          group,
          bio: "",
          photo: "",
          github: "",
          linkedin: "",
          instagram: "",
          x: "",
        });
        draw();
        panel.querySelector<HTMLInputElement>(`[data-id="${site.team.at(-1)!.id}"] .fields input`)?.focus();
      },
      "btn",
    );
  return [
    hint(
      "Press a name to edit. Any photo becomes a pixel portrait by itself, on your own device. For links, a username is enough; empty ones are not shown.",
    ),
    ...(
      [
        ["core", "Core team"],
        ["advisor", "Founders and advisors"],
      ] as const
    ).flatMap(([g, t]) => [el("h2", {}, t), ...site.team.filter((m) => m.group === g).map(show), add(g)]),
  ];
};
const notice = () => [
  hint("Shown under the balloon when no event is coming up in the next month. Leave the text empty for no notice."),
  el(
    "div",
    { className: "item" },
    el(
      "div",
      { className: "fields" },
      field(site.notice, "text", "Notice, up to 90 letters", "notice.text", { size: "s6", max: 90 }),
      el(
        "label",
        { className: "f" },
        el("span", {}, "Pressing it opens"),
        (() => {
          const c = el("select") as HTMLSelectElement,
            web = site.notice.link !== "" && !site.notice.link.startsWith("#");
          for (const [v, t] of [
            ["", "The calendar"],
            ["#puzzles", "The arcade"],
            ["#apprenticeship", "Apprenticeship"],
            ["#join", "Join"],
            ["web", "A web address"],
          ])
            c.append(el("option", { value: v }, t));
          c.value = web ? "web" : site.notice.link;
          c.onchange = () => {
            site.notice.link = c.value === "web" ? "https://" : c.value;
            draw();
          };
          return c;
        })(),
      ),
      ...(site.notice.link !== "" && !site.notice.link.startsWith("#")
        ? [field(site.notice, "link", "Web address", "notice.link", { type: "url" })]
        : []),
      field(site.notice, "until", "Last day to show it, if any", "notice.until", { type: "date" }),
    ),
  ),
];
const festivals = () => [
  hint(
    "The whole site dresses up around these days. Eid, Holi and Diwali move each year and Eid depends on the moon, so check the date and correct it here if it shifts.",
  ),
  ...site.festivals.map((f, i) => {
    const now = localDay();
    let k = f.dates.findIndex((d) => d >= now);
    if (k < 0) k = f.dates.length;
    const c = el("input", {
      type: "date",
      value: f.dates[k] ?? "",
      "data-path": `festivals.${i}.dates`,
    }) as HTMLInputElement;
    c.oninput = () => {
      if (c.value) f.dates[k] = c.value;
      tell();
    };
    const days = (key: "before" | "after", label: string) => {
      const n = el("input", {
        type: "number",
        min: 0,
        max: 14,
        value: f[key],
        "data-path": `festivals.${i}.${key}`,
      }) as HTMLInputElement;
      n.oninput = () => {
        f[key] = n.valueAsNumber;
        tell();
      };
      return el("label", { className: "f s2" }, el("span", {}, label), n);
    };
    return el(
      "div",
      { className: "item" },
      el(
        "div",
        { className: "row" },
        el("span", { className: "name" }, f.name),
        tick(f, "on", "Dress the site for it"),
      ),
      el(
        "div",
        { className: "fields" },
        el("label", { className: "f s2" }, el("span", {}, "Next date"), c),
        days("before", "Start this many days before"),
        days("after", "Keep for this many days after"),
      ),
    );
  }),
];

/** Earlier saves. Pressing one only loads it here; nothing changes on the site until Save. */
let earlier: { site: Site; until: number }[] | null = null;
const history = () => {
  if (!earlier) {
    call("/api/history").then((r) => {
      if (r.status === 401) return start();
      if (!r.ok) return tell(r.data.error, true);
      earlier = r.data;
      if (tab === 4) draw();
    });
    return [hint("Loading…")];
  }
  const when = (t: number) =>
      new Date(t).toLocaleString("en", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }),
    many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
  return [
    hint(
      earlier.length
        ? "Saved something by mistake? The last ten versions are kept here. Load one, look at it in the other tabs, then press Save."
        : "Nothing here yet. Each time you save, the version before it is kept here.",
    ),
    ...earlier.map((h) =>
      el(
        "div",
        { className: "item shut" },
        el(
          "div",
          { className: "row" },
          el("span", { className: "name" }, `Before ${when(h.until)}`),
          el(
            "span",
            {},
            `${many(h.site.team.length, "person", "people")}, ${many(h.site.events.length, "event", "events")}`,
          ),
          btn(
            "Load this version",
            () => {
              if (dirty()) return tell("Save or undo your changes first.", true);
              site = { ...structuredClone(h.site), version: site.version };
              draw();
              tell(
                dirty()
                  ? "Earlier version loaded. Press Save to put it on the site."
                  : "That is the same as what is on the site now.",
              );
            },
            "",
            `Load the version before ${when(h.until)}`,
          ),
        ),
      ),
    ),
  ];
};
const TABS: [string, () => HTMLElement[]][] = [
  ["Events", events],
  ["Team", team],
  ["Notice", notice],
  ["Festivals", festivals],
  ["Earlier saves", history],
];
function draw() {
  tabs.replaceChildren(
    ...TABS.map(([t], i) =>
      el(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": i === tab,
          "aria-controls": "panel",
          onclick: () => {
            tab = i;
            draw();
          },
        },
        t,
      ),
    ),
  );
  panel.replaceChildren(...TABS[tab][1]());
  const when = $("#when");
  when.hidden = tab !== 0;
  if (tab === 0) month ? month() : (month = startCalendar(when, () => site.events, spans(site.festivals), pick));
  tell();
}
async function start() {
  const r = await call("/api/site");
  login.hidden = r.ok;
  desk.hidden = !r.ok;
  if (!r.ok) {
    if (r.status !== 401) login.querySelector(".msg")!.textContent = r.data.error;
    $<HTMLInputElement>("#pw").focus();
    return;
  }
  if (dirty()) return tell("Signed in again. Your changes are still here, press Save."); // the session ran out mid-edit
  site = r.data;
  clean = JSON.stringify(site);
  draw();
}
login.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $<HTMLInputElement>("#pw"),
    msg = login.querySelector(".msg")!;
  msg.textContent = "Checking…";
  const r = await call("/api/login", "POST", JSON.stringify({ password: pw.value }));
  pw.value = "";
  msg.textContent = r.ok ? "" : r.data.error;
  msg.classList.toggle("err", !r.ok);
  if (r.ok) start();
  else pw.focus();
});
save.addEventListener("click", async () => {
  save.disabled = true;
  tell("Saving…");
  const sent = JSON.stringify(site),
    r = await call("/api/site", "PUT", sent);
  if (r.ok) {
    site.version = r.data.version;
    earlier = null;
    clean = JSON.stringify({ ...JSON.parse(sent), version: r.data.version });
    if (dirty()) return tell();
    return tell("Saved. The site shows it now.");
  }
  if (r.status === 401) return start();
  if (r.data.path) {
    const path: (string | number)[] = r.data.path,
      t = { events: 0, team: 1, notice: 2, festivals: 3 }[String(path[0])] ?? tab;
    tab = t;
    const row = path[0] === "events" || path[0] === "team" ? site[path[0]][Number(path[1])] : null;
    if (row) shown.add(row.id);
    draw();
    const bad = panel.querySelector<HTMLElement>(`[data-path="${path.slice(0, 3).join(".")}"]`);
    bad?.classList.add("bad");
    bad?.focus();
    const name = bad?.parentElement?.querySelector("span")?.textContent;
    tell(
      `Not saved. Check "${name ?? path.join(" ")}": ${name === "Name" || name === "Position" ? "it cannot be empty" : /link|address|GitHub|LinkedIn|Instagram|Twitter|Goes/.test(name ?? "") ? "use a full address that starts with https://" : r.data.error}.`,
      true,
    );
    return;
  }
  tell(r.data.error, true);
});
undo.addEventListener("click", () => {
  site = JSON.parse(clean);
  draw();
});
$("[data-out]").addEventListener("click", async () => {
  if (dirty()) return tell("Save or undo your changes before signing out.", true);
  await call("/api/login", "DELETE");
  location.reload();
});
addEventListener("beforeunload", (e) => {
  if (dirty()) e.preventDefault();
});
start();
