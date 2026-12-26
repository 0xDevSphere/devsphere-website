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
  await check("details stay folded until asked for, then print", async () => {
    const d = p.locator("#workshops .term");
    assert.equal(await d.locator("li").first().isVisible(), false);
    await d.locator("summary").click();
    await p.waitForFunction(() => {
      const li = [...document.querySelectorAll("#workshops .term li")].at(-1);
      return li.checkVisibility() && li.getAnimations().every((a) => a.playState === "finished");
    });
    const step = p.locator("#apprenticeship .term");
    await step.nth(0).locator("summary").click();
    await step.nth(1).locator("summary").click();
    assert.equal(await p.locator("#apprenticeship .term[open]").count(), 1);
  });
  await check("opening an answer closes the last one", async () => {
    await p.locator(".faq summary").nth(0).click();
    await p.locator(".faq summary").nth(1).click();
    assert.equal(await p.locator(".faq details[open]").count(), 1);
  });
  await check(
    "the puzzles: wrong moves are refused, all five give an award card, progress survives a reload",
    async () => {
      await p.evaluate(() => document.querySelector("#arcade").showModal());
      const box = p.locator("#arcade"),
        press = (t) => box.locator("[data-moves]").getByRole("button", { name: t, exact: true }).click(),
        won = () => box.locator("output.won").waitFor({ timeout: 2000 });
      const level = (t) => box.locator(".levels").getByRole("button", { name: t }).click();
      await press("git commit");
      assert.match(await box.locator("output").innerText(), /Add them first/);
      for (const c of ["git add .", "git commit", "git push"]) await press(c);
      await won();
      await level("Branch off");
      for (const c of ["git switch -c fix", "git commit", "git commit"]) await press(c);
      await won();
      await level("Bring it home");
      for (const c of ["git switch main", "git merge fix"]) await press(c);
      await won();
      await level("Undo in public");
      for (const c of ["git reset --hard HEAD~1", "git push"]) await press(c);
      assert.match(await box.locator("output").innerText(), /Rejected/);
      await box.locator("[data-again]").click();
      for (const c of ["git revert HEAD", "git push"]) await press(c);
      await won();
      assert.equal(await box.locator(".award").isVisible(), false);
      await level("Settle a conflict");
      for (const i of [1, 2, 3, 5]) await box.locator(".line").nth(i).click();
      await won();
      await p.reload();
      await ready(p);
      await p.evaluate(() => document.querySelector("#arcade").showModal());
      await box.locator("#gh").fill("bad name!");
      await box.getByRole("button", { name: "Make my card" }).click();
      assert.equal(await box.locator(".done").isVisible(), false);
      await box.locator("#gh").fill("octocat");
      await box.getByRole("button", { name: "Make my card" }).click();
      await box.locator(".done").waitFor();
      assert.match(await box.locator("[data-save]").getAttribute("href"), /^data:image\/png/);
      assert.match(
        decodeURIComponent(await box.locator("[data-claim]").getAttribute("href")),
        /^https:\/\/mail\.google\.com\/[\s\S]*to=club_devsphere@rvu\.edu\.in[\s\S]*github\.com\/octocat/,
      );
      await box.getByRole("button", { name: "Leave" }).click();
    },
  );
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
          const board = document.querySelector(".board"),
            settled = () => {
              const b = board.getBoundingClientRect();
              return (
                b.left >= 0 && !(board.matches("[data-stand]") && scrollY < 5 && (b.top < 60 || b.bottom > innerHeight))
              );
            };
          for (let k = 0; k < 40 && !settled(); k++) await new Promise((r) => setTimeout(r, 100)); // and glides into place
          const W = document.documentElement.clientWidth,
            out = [],
            box = (e) => e.getBoundingClientRect(),
            seen = (e) => e.checkVisibility() && box(e).width > 1;
          if (document.documentElement.scrollWidth > W) out.push("page scrolls sideways");
          {
            const e = document.querySelector(".board"),
              b = box(e);
            if (e.matches("[data-stand]") && scrollY < 5 && (b.top < 60 || b.bottom > innerHeight))
              out.push(`the board does not fit: ${Math.round(b.top)} to ${Math.round(b.bottom)} of ${innerHeight}`);
          }
          const logo = box(document.querySelector(".logo")),
            bar = box(document.querySelector(".tools-top"));
          if (logo.right > bar.left || bar.right > W) out.push("header overlaps");
          const quests = document.querySelector(".quests");
          if (seen(quests) && box(quests).right > bar.left + 1) out.push("quests overlap");
          for (const e of document.querySelectorAll(
            "main .card, main .board, #arcade .card, .house, .btn, h1, h2, .person, .moves button, .levels button, .graphs figure, .logos li, .path a",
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
            if (
              seen(e) &&
              box(e).height < 39.5 &&
              !e.matches(".linkish, .person h4 button") &&
              (innerWidth <= 1100 || !e.matches(".line"))
            )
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
  await check("the balloon's notice is readable, clear of the board, and goes to its link", async () => {
    const c = p.locator("[data-cloth][data-on]");
    await c.waitFor();
    const a = await c.boundingBox(),
      b = await p.locator(".board").boundingBox();
    assert.ok(a.x > b.x + b.width, "covers the board");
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
          below: c.bottom - innerHeight,
          wide:
            document.querySelector("#arcade .card").scrollWidth - document.querySelector("#arcade .card").clientWidth,
        };
      });
      assert.equal(at.scrolled, 0);
      assert.ok(at.leave && at.room >= 50 && at.below < 1 && at.wide < 1, `${width}x${height} ${JSON.stringify(at)}`);
      for (const t of ["git add .", "git commit", "git push"])
        await m.locator("#arcade .moves button", { hasText: t }).tap();
      assert.match(await m.locator("[data-says]").innerText(), /^Solved/);
      await m.getByRole("button", { name: "Leave" }).tap();
      await m.waitForFunction(() => window.__story.stats().inside === 0);
      await m.close();
    }
  });
  await check(
    "on a phone the board waits, burns as far as the finger scrolls, and an address bar that hides does not finish it",
    async () => {
      const m = await open({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
      await ready(m);
      const look = () =>
        m.evaluate(() => ({
          gone: document.querySelector(".board").hasAttribute("data-gone"),
          burning: !!document.querySelector(".sheet").style.maskImage,
        }));
      const to = async (f, want) => {
        await m.evaluate((f) => scrollTo({ top: 800 * f, behavior: "instant" }), f);
        await m.waitForTimeout(1500);
        let at = await look();
        for (let k = 0; k < 30 && JSON.stringify(at) !== JSON.stringify(want); k++) {
          await m.waitForTimeout(200);
          at = await look();
        }
        assert.deepEqual(at, want, `at ${f}`);
      }; // slow machines draw late
      const whole = { gone: false, burning: false },
        half = { gone: false, burning: true };
      await to(0.2, whole);
      await to(0.45, half);
      await m.setViewportSize({ width: 390, height: 856 });
      await m.waitForTimeout(400);
      await to(0.45, half);
      await m.evaluate(() => {
        scrollTo({ top: 680, behavior: "instant" });
      });
      await m.waitForFunction(() => document.querySelector(".board").hasAttribute("data-gone"));
      await to(0, whole);
      await m.close();
    },
  );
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
    assert.equal(await p.locator('[data-level][aria-pressed="true"]').innerText(), "Branch off");
    await p.getByRole("button", { name: "Leave" }).click();
    await p.waitForFunction(() => window.__story.stats().inside === 0);
  });
  await check(
    "the notice board burns when you leave the first screen, and comes back at the top and for the keyboard",
    async () => {
      const top = (y) => p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y),
        gone = (v) =>
          p.waitForFunction(
            (v) =>
              document.querySelector(".board").hasAttribute("data-gone") === v &&
              (v || !document.querySelector(".sheet").style.maskImage),
            v,
          );
      await top(0);
      await gone(false);
      await top(200);
      await gone(true);
      await top(0);
      await gone(false);
      await top(200);
      await gone(true);
      await p.locator(".board .btn").focus();
      await gone(false);
    },
  );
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
  await check("a menu link lands where the whole board can be read", async () => {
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
  const p = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await check("reduced motion: plain page, no loader", async () => {
    assert.equal(await p.evaluate(() => document.documentElement.className), "");
    assert.ok(await p.locator("h1").isVisible());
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
