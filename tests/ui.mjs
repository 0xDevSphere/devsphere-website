// UI smoke test against a running dev server (`astro dev --background`): pnpm test:ui
// Needs a local Chrome: CHROME_PATH (default /usr/bin/google-chrome).
import { chromium, devices } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:4321";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  args: process.env.CI
    ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    : ["--enable-gpu", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
let failures = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL  ${name}\n      ${e.message.split("\n")[0]}`);
  }
};
const open = async (opts, path = "/") => {
  const p = await browser.newPage(opts);
  p.setDefaultTimeout(8000);
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
  await p.goto(BASE + path);
  return p;
};
const loaded = (p) =>
  p.waitForFunction(() => window.__story && !document.documentElement.classList.contains("boot"), null, {
    timeout: 20000,
  });
const ready = async (p) => {
  await loaded(p);
  if (await p.locator("#welcome").isVisible()) {
    await p.keyboard.press("End");
    await p.locator("#welcome").waitFor({ state: "detached" });
  }
}; // burn through the wooden door
const noOverflow = async (p) =>
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    0,
    "horizontal scroll",
  );
const square = async (p) =>
  assert.equal(
    await p.evaluate(
      () =>
        [...document.querySelectorAll("*")].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0)
          .length,
    ),
    0,
    "rounded corners",
  );

const size = async (width, height, tag) => {
  const p = await open({ viewport: { width, height } });
  await check(`${tag}: loader finishes and the valley starts`, () => ready(p));
  await check(`${tag}: the raven lands at the first stop`, () =>
    p.waitForFunction(() => window.__story.stats().down, null, { timeout: 8000 }),
  );
  await check(`${tag}: no overflow, square corners`, async () => {
    await noOverflow(p);
    await square(p);
  });
  await check(`${tag}: at the end the raven lands and the light comes on`, async () => {
    await p.evaluate(() => document.querySelector("#join").scrollIntoView({ block: "center", behavior: "instant" }));
    await p.waitForFunction(() => window.__story.stats().lit > 0.9, null, { timeout: 15000 });
  });
  await check(`${tag}: scrolling back puts it out again`, async () => {
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForFunction(() => window.__story.stats().lit === 0 && window.__story.stats().at < 0.1, null, {
      timeout: 15000,
    });
  });
  await check(`${tag}: no console errors`, async () => assert.deepEqual(p.errors, []));
  await p.close();
};

const parts = async () => {
  const p = await open({ viewport: { width: 1280, height: 800 } });
  await ready(p);
  await check("every person has their own portrait and a profile; no real photos", async () => {
    const src = await p.$$eval(".person img", (n) => n.map((e) => e.getAttribute("src")));
    assert.equal(new Set(src).size, src.length);
    assert.ok(src.length >= 10 && src.every((x) => /^\/(team|photo)\/.*\.png$/.test(x)));
    await p
      .locator(".person")
      .nth(1)
      .click({ position: { x: 60, y: 60 } });
    assert.match(await p.locator("dialog[open]").innerText(), /Tech Lead[\s\S]*website/);
    await p.keyboard.press("Escape");
  });
  await check("programs and the track say everything without a press; words have no box", async () => {
    for (const q of ["#workshops li", "#apprenticeship .steps li"]) {
      await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: "center", behavior: "instant" }), q);
      await p.waitForFunction(
        (q) => document.querySelector(q).closest("[data-lit]")?.style.getPropertyValue("--lit") === "1",
        q,
      );
      assert.ok((await p.locator(q).count()) >= 4 && (await p.locator(q).last().isVisible()));
    }
    assert.deepEqual(
      await p.$$eval("main .card, .house, .say, .logo, .tools-top", (n) =>
        n.filter((e) => getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)").map((e) => e.className),
      ),
      [],
    );
  });
  await check("opening an answer closes the last one", async () => {
    await p.locator(".faq summary").nth(0).click();
    await p.locator(".faq summary").nth(1).click();
    assert.equal(await p.locator(".faq details[open]").count(), 1);
  });
  await check(
    "the arcade: a game shows itself, is played with the keys, and the score stays after a reload",
    async () => {
      const box = p.locator("#arcade"),
        st = () => p.evaluate(() => window.__arcade.state());
      await p.evaluate(() => {
        localStorage.removeItem("devsphere-scores");
        document.querySelector("#arcade").showModal();
      });
      for (const name of ["Glide", "Roofs", "Tower", "Tram", "Calm"]) {
        await box
          .locator("[data-game]")
          .getByText(name)
          .or(box.locator(`[data-game="${name.toLowerCase()}"]`))
          .first()
          .click();
        const a = await st();
        assert.equal(a.id, name.toLowerCase());
        await p.waitForFunction((t) => window.__arcade.state().t !== t, a.t); // it plays by itself
        assert.ok(
          (await box.locator("[data-about]").innerText()).length > 20 && (await box.locator("[data-keys] kbd").count()),
        );
      }
      await box.locator('[data-game="tower"]').click();
      await box.locator("[data-play]").click();
      assert.equal((await st()).mode, "play");
      await p.keyboard.press("Escape"); // the first press stops the game, not the arcade
      assert.ok((await st()).mode !== "play" && (await box.evaluate((e) => e.open)));
      await box.locator("[data-play]").click();
      await p.waitForFunction(
        () => {
          const s = window.__arcade.state();
          if (s.mode === "play")
            dispatchEvent.call(
              document.querySelector("#arcade canvas"),
              new KeyboardEvent("keydown", { key: " ", bubbles: true }),
            );
          return s.mode !== "play" && s.score > 0;
        },
        null,
        { polling: 420, timeout: 60000 },
      );
      await box.locator("#who").fill("octocat");
      await box.locator("[data-entry] .btn").click();
      assert.match(await box.locator("[data-board]").innerText(), /octocat/);
      await p.reload();
      await ready(p);
      await p.evaluate(() => document.querySelector("#arcade").showModal());
      await box.locator('[data-game="tower"]').click();
      assert.match(await box.locator("[data-board]").innerText(), /octocat/);
      await box.getByRole("button", { name: "Leave" }).click();
    },
  );
  await check("a day of the calendar can be pressed, and pressed again to let go", async () => {
    const day = p.locator("[data-days] button").nth(9);
    await day.click();
    assert.equal(await day.getAttribute("aria-pressed"), "true");
    assert.ok((await p.locator("[data-list]").innerText()).trim().length > 3);
    await day.click();
    assert.equal(await day.getAttribute("aria-pressed"), "false");
  });
  await check("picking a member shows only their note", async () => {
    await p.locator(".names label").nth(2).click();
    assert.deepEqual(
      await p.$$eval("[data-note]", (n) =>
        n.filter((e) => getComputedStyle(e).visibility === "visible").map((e) => e.dataset.note),
      ),
      ["mahaveer"],
    );
  });
  await check("every document opens and closes", async () => {
    for (const b of await p.locator("footer [data-open]").all()) {
      await b.click();
      const d = p.locator("dialog[open]");
      assert.equal(await d.count(), 1);
      await d.getByRole("button", { name: "Close" }).click();
      assert.equal(await d.count(), 0);
    }
  });
  await p.close();
};

// every phone and tablet size Playwright knows, plus the ones in Chrome's device toolbar, both ways up
const sizes = async () => {
  // the bar at the top, at every width: a set of device sizes once missed a cut Join button
  const bar = await open({ viewport: { width: 700, height: 844 } });
  await ready(bar);
  await bar.evaluate(() => scrollTo(0, 3000));
  await bar.waitForTimeout(900);
  const cut = [];
  for (let width = 320; width <= 1200; width += 5) {
    await bar.setViewportSize({ width, height: 844 });
    if (
      await bar.evaluate(() => {
        const box = (q) => document.querySelector(q).getBoundingClientRect();
        return (
          box(".tools-top .join").right > innerWidth ||
          Math.max(box("header .logo").right, box(".quests").right) > box(".tools-top").left
        );
      })
    )
      cut.push(width);
  }
  await check("the top bar fits at every width", () => assert.deepEqual(cut, []));
  await bar.close();
  const extra = [
    [320, 480],
    [344, 882],
    [360, 740],
    [375, 667],
    [390, 844],
    [412, 915],
    [414, 896],
    [430, 932],
    [540, 720],
    [768, 1024],
    [820, 1180],
    [853, 1280],
    [912, 1368],
    [1024, 1366],
    [1024, 600],
    [1280, 800],
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
  ].flatMap(([w, h]) => [
    [w, h],
    [h, w],
  ]);
  const all = [
      ...new Set([
        ...Object.values(devices)
          .filter((d) => d.isMobile)
          .map((d) => `${d.viewport.width}x${d.viewport.height}`),
        ...extra.map((x) => x.join("x")),
      ]),
    ],
    bad = [];
  await Promise.all(
    [0, 1].map(async (half) => {
      const p = await open({ viewport: { width: 1280, height: 800 }, hasTouch: true });
      await ready(p);
      await p.evaluate(() => document.querySelectorAll("main details").forEach((d) => (d.open = true)));
      // snow lies over the frames on purpose: only words that are cut off matter here
      await p.addStyleTag({
        content: "main .card::before { display: none !important; } .gate { transition: none !important; }",
      });
      for (const s of all.filter((_, i) => i % 2 === half)) {
        const [width, height] = s.split("x").map(Number);
        await p.setViewportSize({ width, height });
        const why = await p.evaluate(async () => {
          await new Promise((r) => setTimeout(r, 190)); // the valley re-measures 120 ms after a resize
          const first = document.querySelector(".hero .card"),
            fits = () => {
              const b = first.getBoundingClientRect();
              return b.left >= 0 && (scrollY > 5 || (b.top >= 50 && b.bottom <= Math.max(innerHeight, 480)));
            };
          for (let k = 0; k < 40 && !fits(); k++) await new Promise((r) => setTimeout(r, 100)); // and glides into place
          const W = document.documentElement.clientWidth,
            out = [],
            box = (e) => e.getBoundingClientRect(),
            seen = (e) => e.checkVisibility() && box(e).width > 1;
          if (document.documentElement.scrollWidth > W) out.push("page scrolls sideways");
          if (!fits()) {
            const b = box(first);
            out.push(`the headline does not fit: ${Math.round(b.top)} to ${Math.round(b.bottom)} of ${innerHeight}`);
          }
          const logo = box(document.querySelector(".logo")),
            bar = box(document.querySelector(".tools-top"));
          if (logo.right > bar.left || bar.right > W) out.push("header overlaps");
          const quests = document.querySelector(".quests");
          if (seen(quests) && box(quests).right > bar.left + 1) out.push("quests overlap");
          for (const e of document.querySelectorAll(
            "main .card:not(.hero .card), .hero .rest, #arcade .card, .house, .btn, h1, h2, .person, .levels button, #arcade canvas, .logos li, .path a",
          ))
            if (seen(e)) {
              const b = box(e);
              if (b.left < -1 || b.right > W + 1) out.push(`${e.className || e.tagName} leaves the screen`);
              if (e.scrollWidth > e.clientWidth + 1 && !e.matches(".house"))
                out.push(`${e.className || e.tagName} "${e.textContent.trim().slice(0, 18)}" is cut off`);
            }
          for (const e of document.querySelectorAll(
            "main button, main a.btn, #arcade button, header a, header summary, header button, summary, .path a",
          ))
            if (seen(e) && box(e).height < 39.5 && !e.matches(".linkish, .person h4 button"))
              out.push(`"${e.textContent.trim().slice(0, 18)}" is only ${Math.round(box(e).height)} px tall`);
          return [...new Set(out)].slice(0, 4);
        });
        if (why.length) bad.push(`${s}: ${why.join("; ")}`);
      }
      await check(`sizes, part ${half + 1}: no errors`, async () => assert.deepEqual(p.errors, []));
      await p.close();
    }),
  );
  {
    const p = await open({ viewport: { width: 1280, height: 800 } }),
      off = [];
    await loaded(p);
    for (const s of all) {
      const [width, height] = s.split("x").map(Number);
      await p.setViewportSize({ width, height });
      const why = await p.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const b = [...document.querySelectorAll("#welcome button, #welcome select")].map((e) =>
          e.getBoundingClientRect(),
        );
        return b.some((r) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 40)
          ? `${Math.round(Math.max(...b.map((r) => r.bottom)))} of ${innerHeight}`
          : "";
      });
      if (why) off.push(`${s}: ${why}`);
    }
    await check("the welcome screen's controls fit every screen", async () => assert.ok(!off.length, off.join(", ")));
    await p.close();
  }
  await check(`the page fits all ${all.length} screen sizes`, async () =>
    assert.equal(bad.length, 0, `${bad.length} bad: ${bad.slice(0, 25).join(" | ")}`),
  );
};

const valley = async () => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(8000);
  await p.route(BASE + "/", async (r) => {
    const res = await r.fetch();
    r.fulfill({
      response: res,
      body: (await res.text())
        .replace(/"notice":\{[^}]*\}/, '"notice":{"text":"Test notice for the balloon","link":"#puzzles","until":""}')
        .replace(/"events":\[.*?\],"notice"/, '"events":[],"notice"'),
    });
  });
  await p.goto(BASE + "/");
  await ready(p);
  const sky = () => p.evaluate(() => document.documentElement.dataset.sky);
  await check("the clock moves the valley to night and back to real time", async () => {
    await p.locator(".clock summary").click();
    const r = p.locator("#hour");
    await r.fill("22");
    await p.waitForFunction(() => document.documentElement.dataset.sky === "night");
    assert.equal(await p.locator("[data-now]").innerText(), "22:00");
    await r.fill("12");
    await p.waitForFunction(() => document.documentElement.dataset.sky === "day");
    await p.locator("[data-real]").click();
    const want = await p.evaluate(() => {
      const h = new Date().getHours() + new Date().getMinutes() / 60;
      return h < 5.6 || h >= 18.3 ? "night" : "day";
    });
    await p.waitForTimeout(2500);
    assert.equal(await sky(), want);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".clock[open]").count(), 0);
  });
  await check("the balloon's notice is readable, clear of the headline, and goes to its link", async () => {
    const c = p.locator("[data-cloth][data-on]");
    await c.waitFor();
    const a = await c.boundingBox(),
      b = await p.locator(".hero .card").boundingBox();
    assert.ok(a.x > b.x + b.width, "covers the headline");
    await c.click({ position: { x: 20, y: 20 } });
    await p.waitForFunction(() => location.hash === "#puzzles");
  });
  await check("the owl speaks the short answer", async () => {
    await p.locator("#faq .card").scrollIntoViewIfNeeded();
    await p.evaluate(() =>
      document.querySelector("#faq .card").scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await p.locator(".faq summary").nth(3).click();
    await p.locator('[data-say="owl"][data-on]').waitFor();
    assert.match(await p.locator('[data-say="owl"]').innerText(), /free/);
  });
  await p.close();
  const q = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ready(q);
  await check("on phones the arcade opens at the top, with the machine in sight and Leave in reach", async () => {
    for (const [width, height] of [
      [390, 844],
      [360, 640],
      [320, 568],
      [844, 390],
      [667, 375],
    ]) {
      const m = await open({ viewport: { width, height }, hasTouch: true, isMobile: true });
      await ready(m);
      await m.evaluate(() =>
        document.querySelector("#puzzles .card").scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await m.getByRole("button", { name: "Enter the arcade" }).tap();
      await m.waitForFunction(() => window.__story.stats().inside === 1);
      await m.waitForTimeout(700);
      const at = await m.evaluate(() => {
        const r = (q) => document.querySelector(q).getBoundingClientRect(),
          c = r("#arcade .card"),
          l = r("#arcade .head button");
        return {
          scrolled: document.querySelector("#arcade").scrollTop + document.querySelector("#arcade .card").scrollTop,
          room: innerWidth > innerHeight ? innerWidth - c.right : c.top,
          leave: l.top >= 0 && l.bottom <= innerHeight,
          dark:
            innerWidth > innerHeight ||
            !/, 0\)$/.test(getComputedStyle(document.querySelector("#arcade .card")).backgroundColor),
          below: c.bottom - innerHeight,
          wide:
            document.querySelector("#arcade .card").scrollWidth - document.querySelector("#arcade .card").clientWidth,
        };
      });
      assert.equal(at.scrolled, 0);
      assert.ok(
        at.leave && at.dark && at.room >= 50 && at.below < 1 && at.wide < 1,
        `${width}x${height} ${JSON.stringify(at)}`,
      );
      await m.locator("[data-play]").tap();
      assert.equal(await m.evaluate(() => window.__arcade.state().mode), "play");
      await m.getByRole("button", { name: "Leave" }).tap();
      await m.waitForFunction(() => window.__story.stats().inside === 0);
      await m.close();
    }
  });
  await check("on a phone there is always something to read: no screen without a card", async () => {
    const bare = await q.evaluate(async () => {
      const out = [];
      for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += innerHeight / 4) {
        scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const seen = [...document.querySelectorAll("main .card, .house, .rest, footer")].reduce((sum, e) => {
          const b = e.getBoundingClientRect();
          return sum + Math.max(0, Math.min(innerHeight, b.bottom) - Math.max(50, b.top));
        }, 0);
        if (seen < 90) out.push(`${Math.round(y)} px: ${Math.round(seen)}`);
      }
      return out;
    });
    assert.deepEqual(bare, []);
  });
  await check("phone menu opens, jumps and closes", async () => {
    await q.locator(".menu summary").tap();
    await q.locator(".menu a", { hasText: "Team" }).tap();
    await q.waitForFunction(() => location.hash === "#team");
    assert.equal(await q.locator(".menu[open]").count(), 0);
  });
  await q.close();
};

const world = async () => {
  const p = await open({ viewport: { width: 1280, height: 800 } });
  await loaded(p);
  const stats = () => p.evaluate(() => window.__story.stats());
  await check(
    "the welcome screen: choices change the valley, the prompt answers, and typing does not burn it",
    async () => {
      const wear = (s, f) =>
        p.waitForFunction(
          ([s, f]) => {
            const x = window.__story.stats();
            return x.season === s && x.fest === f;
          },
          [s, f],
        );
      await p.selectOption('[data-tune="season"]', "spring");
      await p.selectOption('[data-tune="fest"]', "");
      await p.selectOption('[data-tune="hour"]', "22");
      await wear("spring", "");
      await p.waitForFunction(() => document.documentElement.dataset.sky === "night");
      await p.locator("#welcome canvas").click({ position: { x: 20, y: 400 } });
      await p.keyboard.type("holi");
      await p.keyboard.press("Enter");
      await wear("spring", "holi");
      assert.equal(await p.evaluate(() => document.documentElement.dataset.burning ?? ""), "");
      // the page's own list, not the system's: macOS draws that one differently
      await p.locator('[data-tune="hour"]').click();
      await p.locator(".options").getByText("Midday").click();
      await p.waitForFunction(() => document.documentElement.dataset.sky === "day");
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("n");
      await p.keyboard.press("Enter");
      assert.equal(await p.locator('[data-tune="hour"]').inputValue(), "22");
      await p.locator('[data-tune="hour"]').click();
      await p.locator('[data-tune="hour"]').click();
      assert.equal(await p.locator(".options:popover-open").count(), 0);
      await p.selectOption('[data-tune="season"]', "");
      await p.selectOption('[data-tune="fest"]', "auto");
      await p.selectOption('[data-tune="hour"]', "");
    },
  );
  await check("the wooden door burns with the scroll, re-forms, then is gone for this visit", async () => {
    await p.locator("#welcome").waitFor();
    await p.mouse.move(640, 300);
    await p.mouse.wheel(0, 500);
    await p.waitForFunction(() => document.documentElement.dataset.burning === "1");
    assert.equal(await p.evaluate(() => scrollY), 0);
    await p.mouse.wheel(0, -500);
    await p.waitForFunction(() => document.documentElement.dataset.burning === "");
    assert.ok(await p.locator("#welcome").isVisible());
    await p.locator("[data-enter]").click();
    await p.locator("#welcome").waitFor({ state: "detached" });
    await p.mouse.wheel(0, 300);
    await p.waitForTimeout(300);
    await p.mouse.wheel(0, -900);
    await p.waitForTimeout(400);
    assert.equal(await p.locator("#welcome").count(), 0);
  });
  await check(
    "the site is silent until sound is turned on; it changes with the hour and can be turned off",
    async () => {
      const playing = () => p.evaluate(() => window.__sound.state());
      assert.equal((await playing()).on, false);
      assert.deepEqual((await playing()).playing, []);
      await p.locator(".tools-top > [data-sound]").click();
      await p.waitForFunction(() => window.__sound.state().running && window.__sound.state().playing.length > 0);
      await p.evaluate(() => {
        document.querySelector("#season").value = "summer";
        document.querySelector("#season").dispatchEvent(new Event("change"));
        const r = document.querySelector("#hour");
        r.value = "22";
        r.dispatchEvent(new Event("input"));
      });
      await p.waitForFunction(() => window.__sound.state().playing.includes("crickets"));
      await p.locator(".tools-top > [data-sound]").click();
      assert.equal((await playing()).on, false);
      assert.equal(await p.locator(".tools-top > [data-sound]").getAttribute("aria-pressed"), "false");
      await p.locator(".tools-top > [data-sound]").click();
      await p.reload();
      await ready(p);
      assert.equal((await playing()).on, false, "a new visit starts muted");
    },
  );
  await check("every season and festival can be tried on, without errors", async () => {
    await p.locator(".clock summary").click();
    for (const [s, f] of [
      ["winter", "christmas"],
      ["spring", "holi"],
      ["spring", "eid"],
      ["summer", "newyear"],
      ["autumn", "halloween"],
      ["autumn", "diwali"],
    ]) {
      await p.selectOption("#season", s);
      await p.selectOption("#fest", f);
      await p.waitForFunction(
        ([s, f]) => {
          const x = window.__story.stats();
          return x.season === s && x.fest === f;
        },
        [s, f],
      );
      await p.waitForTimeout(500);
    }
    await p.locator("[data-real]").click();
    const now = await p.evaluate(() => window.__today(new Date()));
    await p.waitForFunction(
      (n) => window.__story.stats().season === n.season && window.__story.stats().fest === n.fest,
      now,
    );
  });
  await check("festivals start and end on their days", async () => {
    const on = (d) => p.evaluate((d) => window.__today(new Date(`${d}T12:00`)), d);
    assert.deepEqual(await on("2027-12-25"), { season: "winter", fest: "christmas" });
    assert.equal((await on("2027-12-29")).fest, "");
    assert.equal((await on("2027-10-29")).fest, "halloween");
    assert.equal((await on("2028-10-17")).fest, "diwali");
    assert.equal((await on("2027-07-04")).season, "summer");
  });
  await check("the arcade opens only when asked, a pressed machine is picked, and you walk out again", async () => {
    await p.evaluate(() =>
      document.querySelector("#puzzles .card").scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await p.waitForFunction(() => window.__story.stats().down && Math.round(window.__story.stats().at) === 7);
    await p.waitForTimeout(700);
    assert.equal((await stats()).inside, 0);
    await p.getByRole("button", { name: "Enter the arcade" }).click();
    await p.waitForFunction(() => window.__story.stats().inside === 1);
    await p.waitForTimeout(600);
    const at = await p.evaluate(() => {
      for (let x = innerWidth - 10; x > innerWidth * 0.62; x -= 8)
        if (window.__story.machineAt(x, innerHeight * 0.6) === 1) return x;
    });
    assert.ok(at, "second machine not on screen");
    await p.mouse.click(at, 480);
    assert.equal(await p.locator('[data-game][aria-pressed="true"]').innerText(), "Calm");
    await p.getByRole("button", { name: "Leave" }).click();
    await p.waitForFunction(() => window.__story.stats().inside === 0);
  });
  await check("words fade out of the way as the page moves on, never show behind the menu, and come back", async () => {
    const lit = () => p.evaluate(() => +document.querySelector(".hero .card").style.getPropertyValue("--lit"));
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(150);
    assert.equal(await lit(), 1);
    await p.evaluate(() => scrollTo({ top: innerHeight * 0.3, behavior: "instant" }));
    await p.waitForTimeout(150);
    assert.ok((await lit()) < 1);
    const under = await p.evaluate(() => {
      const c = document.querySelector(".hero .card"),
        bar = document.querySelector("header.top").getBoundingClientRect().bottom;
      return bar - c.getBoundingClientRect().top - parseFloat(c.style.getPropertyValue("--cut"));
    });
    assert.ok(Math.abs(under) < 2, `${under} px of words behind the menu`);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(150);
    assert.equal(await lit(), 1);
  });
  await check("three presses on the lit books in the tree open the password window, two do not", async () => {
    await p.evaluate(() => window.__story.go(document.querySelector("#apprenticeship")));
    const spot = await (
      await p.waitForFunction(
        () => {
          for (let y = 60; y < innerHeight; y += 6)
            for (let x = 6; x < innerWidth; x += 6)
              if (window.__story.stats().down && window.__story.booksAt(x, y)) return [x + 12, y + 18];
        },
        null,
        { timeout: 9000 },
      )
    ).jsonValue();
    const shown = () => p.evaluate(() => document.querySelector("#keyhole").open);
    await p.mouse.click(...spot);
    await p.mouse.click(...spot);
    assert.equal(await shown(), false);
    await p.mouse.click(...spot);
    assert.equal(await shown(), true);
    assert.equal(await p.evaluate(() => document.activeElement.id), "pw");
    assert.equal(await p.locator("#pass-note").isVisible(), false);
    await p.click("#keyhole .info"); // the note comes by a press, too
    assert.match(await p.locator("#pass-note").innerText(), /core team/);
    assert.doesNotMatch(await p.locator("#keyhole").innerText(), /admin/i);
    await p.keyboard.press("Escape");
  });
  await check("the raven flies on, never back, from lamp to lamp", async () => {
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForFunction(() => window.__story.stats().down && window.__story.stats().at < 0.1, null, {
      timeout: 9000,
    });
    const back = await p.evaluate(async () => {
      let last = -1e9,
        rail = null,
        worst = 0,
        train = 0;
      for (let k = 0; k < 160; k++) {
        scrollBy({ top: 14, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        const { raven: x, train: t } = window.__story.stats();
        worst = Math.max(worst, last - x);
        last = x;
        if (rail !== null && rail - t < 400) train = Math.max(train, rail - t);
        rail = t;
      }
      return [worst, train];
    });
    assert.ok(back[0] < 3, `flew back ${back[0]} px`);
    assert.ok(back[1] < 3, `the train went back ${back[1]} px`);
  });
  await check("a menu link lands where all the words can be read", async () => {
    for (const [link, card] of [
      ["#programs", "#workshops .card"],
      ["#apprenticeship", "#apprenticeship .card"],
      ["#faq", "#faq .card"],
    ]) {
      await p.click(`nav[aria-label="Main"] a[href="${link}"]`);
      await p.waitForFunction(
        (c) => {
          const r = document.querySelector(c).getBoundingClientRect();
          return window.__story.stats().down && r.top > 60 && r.bottom <= innerHeight;
        },
        card,
        { timeout: 12000 },
      );
    }
  });
  await check("the calendar turns its pages", async () => {
    const m = () => p.locator("[data-month]").innerText(),
      a = await m();
    await p.evaluate(() => document.querySelector("[data-next]").click());
    assert.notEqual(await m(), a);
    await p.evaluate(() => document.querySelector("[data-prev]").click());
    assert.equal(await m(), a);
  });
  await check("the new parts raise no errors", async () => assert.deepEqual(p.errors, []));
  await p.close();
};

const clock = async () => {
  for (const [hour, sky] of [
    [2, "night"],
    [10, "day"],
    [21, "night"],
  ]) {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }),
      p = await c.newPage();
    await p.addInitScript((h) => {
      Date.prototype.getHours = () => h;
      Date.prototype.getMinutes = () => 0;
    }, hour);
    await p.goto(BASE);
    await ready(p);
    await check(`at ${hour}:00 on the visitor's clock it is ${sky}`, async () => {
      assert.equal(await p.evaluate(() => document.documentElement.dataset.sky), sky);
      assert.equal((await p.evaluate(() => window.__story.stats())).hour, hour);
    });
    await c.close();
  }
};

const fallbacks = async () => {
  // a phone that saves power asks for less motion: once that took away the valley, the quests and story mode
  const p = await open({
    viewport: { width: 360, height: 700 },
    reducedMotion: "reduce",
    hasTouch: true,
    isMobile: true,
  });
  await check("less motion on a phone: the whole site, and the five quests open story mode by touch", async () => {
    await loaded(p);
    await p.locator("#welcome button").first().tap();
    await p.locator("#welcome").waitFor({ state: "detached" });
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains("story")));
    const to = (id) => p.evaluate((id) => window.__story.go(document.getElementById(id)), id);
    await p.locator(".menu summary").tap();
    await p.locator(".menu [data-quests]").tap();
    await p.locator(".quests .promise").waitFor(); // the list says what to do
    await p.locator(".quests summary").tap();
    const won = (id) => p.waitForSelector(`.quests [data-quest="${id}"].won`, { state: "attached", timeout: 12000 });
    // where the raven is drawn, a finger must reach it
    const [x, y] = await p.evaluate(() => {
      const at = [];
      for (let y = 60; y < innerHeight; y += 4)
        for (let x = 0; x < innerWidth; x += 4) if (window.__story.ravenAt(x, y)) at.push([x, y]);
      return [0, 1].map((k) => at.reduce((sum, q) => sum + q[k], 0) / at.length); // its middle: it is never quite still
    });
    await p.touchscreen.tap(x, y);
    await won("wake");
    await to("team");
    await p.waitForTimeout(3500);
    await p.locator(".person h4 button").first().tap();
    await won("meet");
    await p.keyboard.press("Escape");
    await to("faq");
    await p.waitForTimeout(3500);
    await p.locator(".faq summary").first().tap();
    await won("ask");
    await to("join");
    await won("fly");
    // the last one is ticked by hand, as somebody would whose quest was not noticed
    await p.locator(".quests summary").tap();
    await p.locator('[data-quest="win"] [data-tick]').tap();
    await won("win");
    await p.reload();
    await loaded(p);
    await p.locator("#welcome button").first().tap();
    await p.locator("#welcome").waitFor({ state: "detached" });
    await p.locator(".quests summary").tap();
    await p.locator(".quests [data-door] a").tap();
    await p.frameLocator("iframe.over").locator(".front .door [data-film]").waitFor({ timeout: 15000 });
    await noOverflow(p);
  });
  await p.close();
  const q = await open({ viewport: { width: 1280, height: 800 } }, "/#scam-warning");
  await check("old addresses open their document", () => q.waitForSelector("#scam-warning[open]"));
  await check("search engines get the pages, the facts and one address for each", async () => {
    const text = async (path) => (await fetch(BASE + path)).text();
    const map = await text("/sitemap.xml"),
      paths = [...map.matchAll(/<loc>https:\/\/[^/]+(.*?)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(paths.sort(), ["/", "/apprenticeship", "/careers", "/code-of-conduct", "/safety/scam-warning"]);
    assert.match(await text("/robots.txt"), /Sitemap: https:/);
    const titles = new Set();
    for (const path of paths) {
      const html = await text(path);
      assert.equal(new URL(/rel="canonical" href="([^"]+)"/.exec(html)[1]).pathname, path);
      assert.equal(html.match(/<h1/g).length, 1, path);
      titles.add(/<title>([^<]+)/.exec(html)[1]);
    }
    assert.equal(titles.size, paths.length);
    const facts = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(await text("/"))[1])[
      "@graph"
    ];
    assert.deepEqual(
      facts.slice(0, 3).map((f) => f["@type"]),
      ["Organization", "WebSite", "FAQPage"],
    );
  });
  await check("page links open a dialog on the home page and work alone", async () => {
    const h = await open({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
    await ready(h);
    await h.locator('footer [data-open="careers"]').click();
    await h.waitForSelector("#careers[open]");
    assert.equal(new URL(h.url()).pathname, "/");
    await h.goto(`${BASE}/careers`);
    await noOverflow(h);
    await h.locator('footer a[href="/code-of-conduct"]').click();
    await h.waitForURL("**/code-of-conduct");
    await h.close();
  });
  await q.close();
  const r = await browser.newPage();
  await r.goto(`${BASE}/missing-page`);
  await check("404 page", async () => assert.match(await r.locator("h1").innerText(), /flew off/));
  await r.close();
};

// all groups at once, or one: node tests/ui.mjs parts
const groups = {
    desktop: () => size(1440, 900, "desktop"),
    phone: () => size(390, 844, "phone"),
    parts,
    clock,
    valley,
    world,
    sizes,
    fallbacks,
  },
  only = process.argv.slice(2);
await Promise.all(
  Object.entries(groups)
    .filter(([k]) => !only.length || only.includes(k))
    .map(([k, run]) =>
      run().catch((e) => {
        failures++;
        console.log(`FAIL  ${k} stopped\n      ${e.message.split("\n")[0]}`);
      }),
    ),
);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
