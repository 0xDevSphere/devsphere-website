// Plays the whole game at /city with real keys and clicks. Needs the dev server: node tests/game.mjs [address]
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = `${process.argv[2] ?? "http://localhost:4321"}/city`;
const b = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--enable-gpu", "--use-angle=gl-egl", "--ignore-gpu-blocklist"],
});
const faults = [];
const home = `${process.argv[2] ?? "http://localhost:4321"}/`;
async function start(mine, { saved, raw, hash = "", ...o } = {}) {
  const c = await b.newContext({ viewport: { width: 1280, height: 760 }, ...o }),
    p = await c.newPage();
  mine.push(c);
  p.on("pageerror", (e) => faults.push(e.message));
  p.on("console", (m) => m.type() === "error" && faults.push(m.text()));
  if (saved || raw)
    await p.addInitScript(
      ([k, v]) => sessionStorage.seeded || (localStorage.setItem(k, v), (sessionStorage.seeded = 1)),
      ["devsphere-city", raw ?? JSON.stringify(saved)],
    );
  p.setDefaultTimeout(9000);
  await p.goto(url + hash);
  await p.waitForFunction(() => window.__city, null, { timeout: 20000 });
  await p.waitForTimeout(200);
  const g = {
    p,
    state: () => p.evaluate(() => window.__city.state()),
    put: (x, y) => p.evaluate(([x, y]) => window.__city.place(x, y), [x, y]),
    until: (f, t = 9000) => p.waitForFunction(f, null, { timeout: t }),
    /** Reads on until nobody speaks. */
    async read(open) {
      for (let i = 0; i < 60; i++) {
        if (
          await p.evaluate(() => document.querySelector(".talk").hidden || !!document.querySelector("[data-picks] > *"))
        )
          return;
        await p.keyboard.press("e");
        await p.waitForTimeout(30);
      }
      assert.fail("the talk never ended");
    },
    /** Turns the world over and waits until it has settled. */
    async flip() {
      const was = (await g.state()).side;
      await p.keyboard.press("q");
      await p.waitForFunction((v) => window.__city.state().side !== v && !window.__city.state().turning, was);
      await g.read();
    },
    async hold(key, ms) {
      await p.keyboard.down(key);
      await p.waitForTimeout(ms);
      await p.keyboard.up(key);
      await p.waitForTimeout(250);
    },
  };
  return g;
}
const all = ["workshops", "archive", "oak", "arcade", "crew"];

const runs = {
  async opening(open) {
    const g = await open();
    assert.match(await g.p.locator("h1").innerText(), /open source and Web3 club/i);
    assert.equal(await g.p.locator("[data-locked]").isVisible(), true, "closed until the lantern is home");
    assert.equal(await g.p.locator("[data-film]").first().isVisible(), false);
    await g.p.goto("about:blank");
    await g.p.goto(url + "#film-quiet");
    await g.until(() => window.__city?.state().mode === "film");
    await g.until(() => window.__city.state().reel > 2);
    assert.match(await g.p.locator(".caption").innerText(), /Owl[\s\S]*lantern is home/);
    assert.equal((await g.state()).side, 1, "the film opens in the valley");
    await g.p.evaluate(() => window.__city.seek(32.5));
    await g.until(() => window.__city.state().side === 0 && !window.__city.state().turning);
    await g.p.evaluate(() => window.__city.seek(52.8));
    await g.until(() => window.__city.state().form === 1);
    await g.p.evaluate(() => window.__city.seek(62.5));
    await g.until(() => window.__city.state().mode === "play");
    await g.read();
    const s = await g.state();
    assert.equal(s.form, 1);
    // every direction, with letters and with arrows
    for (const [k, axis, sign] of [
      ["d", "x", 1],
      ["ArrowLeft", "x", -1],
      ["s", "y", 1],
      ["ArrowUp", "y", -1],
    ]) {
      await g.read();
      const a = await g.state();
      await g.hold(k, 400);
      const z = await g.state();
      assert.ok((z[axis] - a[axis]) * sign > 8, `${k} moves her: ${a[axis]} to ${z[axis]}`);
    }
    // the mouse alone does nothing; a click sends her
    await g.read();
    const a = await g.state();
    await g.p.mouse.move(200, 300);
    await g.p.mouse.move(1100, 640, { steps: 5 });
    await g.p.waitForTimeout(300);
    assert.ok(Math.abs((await g.state()).x - a.x) < 2, "moving the mouse must not move her");
    await g.p.mouse.click(900, 640);
    await g.p.waitForTimeout(900);
    assert.ok((await g.state()).x > a.x + 20, "a click sends her");
    // flight and landing
    await g.read();
    await g.p.keyboard.press(" ");
    await g.until(() => window.__city.state().up > 60 && window.__city.state().form === 0);
    await g.p.keyboard.press(" ");
    await g.until(() => window.__city.state().up === 0 && window.__city.state().form === 1);
  },
  async workshops(open) {
    const g = await open({ saved: { done: ["oak"], end: false } });
    // the street is gone: on foot nobody gets through, and the game says to turn
    await g.put(690, 70);
    await g.p.waitForTimeout(150);
    await g.read();
    await g.until(() => window.__city.state().goal.turn);
    await g.hold("a", 900);
    assert.ok((await g.state()).x > 660, "the break stops her");
    await g.flip();
    await g.hold("a", 1100);
    assert.ok((await g.state()).x < 600, "in the valley the way is open");
    await g.put(590, 60);
    await g.until(() => window.__city.state().goal.turn);
    await g.flip();
    await g.until(() => window.__city.state().goal.n === 1);
    await g.put(30, 70);
    await g.until(() => window.__city.state().goal.n === 2);
    await g.read();
    await g.p.keyboard.press(" "); // the last one is on the roof
    await g.until(() => window.__city.state().up > 85);
    await g.put(412, 30);
    await g.until(() => window.__city.state().done.includes("workshops"));
    await g.read();
    await g.p.keyboard.press(" ");
    await g.until(() => window.__city.state().form === 1 && window.__city.state().up === 0);
    await g.put(690, 70);
    await g.hold("a", 900);
    assert.ok((await g.state()).x < 640, "repaired, the street is open");
  },
  async archive(open) {
    const g = await open({ saved: { done: ["workshops"], end: false } });
    await g.put(1600, 60);
    await g.p.waitForTimeout(100);
    await g.read();
    const n = (await g.state()).bugs;
    await g.p.waitForTimeout(900);
    await g.p.keyboard.press("e");
    await g.p.waitForTimeout(100);
    assert.ok((await g.state()).bugs < n, "the light drives a bug away");
    for (const side of [0, 1]) {
      for (const [x, y] of [
        [1250, 70],
        [1690, 74],
        [1880, 50],
      ]) {
        await g.put(x, y);
        await g.p.waitForTimeout(150);
        await g.read();
      }
      assert.equal((await g.state()).done.includes("archive"), side === 1, "both halves are needed");
      if (!side) await g.flip();
    }
  },
  async oak(open) {
    const g = await open({ saved: { done: ["workshops"], end: false } });
    await g.put(1190, 418);
    await g.p.waitForTimeout(200);
    await g.read();
    assert.equal((await g.state()).goal.turn, true, "the signs cannot be read on this side");
    await g.flip();
    await g.put(1000, 400);
    await g.until(() => window.__city.state().goal.turn);
    await g.flip();
    await g.put(1076, 424); // review before commit
    await g.p.waitForTimeout(200);
    await g.read();
    for (const [x, y] of [
      [1190, 418],
      [800, 376],
      [1076, 424],
      [930, 412],
    ]) {
      await g.put(x, y);
      await g.p.waitForTimeout(150);
      await g.read();
    }
    assert.ok((await g.state()).done.includes("oak"));
    await g.put(1154, 366);
    await g.until(() => window.__city.state().near === "Ask the owl");
    await g.p.keyboard.press("e");
    await g.p.waitForSelector("[data-picks] button");
    assert.equal(await g.p.locator("[data-picks] button").count(), 6);
    await g.p.keyboard.press("Enter");
    await g.p.waitForTimeout(200);
    assert.notEqual(await g.p.locator("[data-text]").innerText(), "Ask me anything.");
  },
  async crew(open) {
    const g = await open({ saved: { done: ["workshops"], end: false } });
    await g.p.keyboard.press("q");
    await g.until(() => window.__city.state().side === 1 && !window.__city.state().turning);
    await g.read();
    const core = await g.p.evaluate(
      () => JSON.parse(document.querySelector("#facts").textContent).team.filter((m) => m.group === "core").length,
    );
    for (let i = 0; i < core; i++) {
      await g.put(460 + i * 104, 640 + 34 + ((i * 23) % 44) + 3);
      await g.p.waitForTimeout(120);
      await g.p.keyboard.press("e");
      await g.p.waitForSelector("dialog.who[open]");
      await g.p.keyboard.press("Escape");
      await g.p.waitForTimeout(80);
    }
    await g.until(() => window.__city.state().done.includes("crew"));
    await g.read();
    await g.p.keyboard.press("q");
    await g.until(() => window.__city.state().side === 0 && !window.__city.state().turning);
    await g.p.reload();
    await g.until(() => window.__city);
    assert.deepEqual((await g.state()).done.sort(), ["crew", "workshops"]);
  },
  async ending(open) {
    const g = await open({ saved: { done: all.slice(0, 4), end: false } });
    await g.put(1900, 700);
    await g.p.waitForTimeout(200);
    await g.read();
    await g.hold("d", 700);
    assert.ok((await g.state()).x < 1931, "the pier is closed before the last commit");
    await g.p.evaluate((d) => localStorage.setItem("devsphere-city", JSON.stringify({ done: d, end: false })), all);
    await g.p.reload();
    await g.until(() => window.__city);
    await g.put(2320, 690);
    await g.until(() => window.__city.state().near === "Talk");
    await g.p.keyboard.press("e");
    await g.read();
    await g.p.locator("[data-picks] button").nth(0).click(); // blaming only brings the question back
    await g.read();
    assert.equal((await g.state()).ended, false);
    await g.p.locator("[data-picks] button").nth(1).click();
    await g.read();
    await g.p.waitForSelector("#card[open]");
    await g.p.fill("#handle", "octocat");
    await g.p.click("#card form .btn");
    await g.p.waitForSelector("#card .made:not([hidden])");
    assert.match(await g.p.locator("#card [data-save]").getAttribute("href"), /^data:image\/png/);
    assert.equal((await g.state()).ended, true);
  },
  async arcade(open) {
    const g = await open({ saved: { done: ["oak"], end: false } });
    await g.put(223, 362);
    await g.p.waitForTimeout(150);
    await g.read();
    await g.until(() => window.__city.state().near === "Git arcade");
    await g.p.keyboard.press("e");
    await g.p.waitForTimeout(150);
    assert.equal(await g.p.locator("#arcade[open]").count(), 0, "no power yet");
    await g.read();
    await g.flip();
    for (const x of [66, 252, 430]) {
      await g.put(x, 390);
      await g.until(() => window.__city.state().near === "Light");
      await g.p.keyboard.press("e");
      await g.p.waitForTimeout(150);
    }
    assert.equal((await g.state()).goal.turn, true);
    await g.flip();
    await g.put(223, 362);
    await g.until(() => window.__city.state().near === "Git arcade");
    await g.p.keyboard.press("e");
    await g.p.waitForSelector("#arcade[open]");
    const x = (await g.state()).x;
    await g.hold("d", 300);
    assert.equal((await g.state()).x, x, "she waits while a panel is open");
    await g.p.keyboard.press("Escape");
    await g.p.evaluate(() => window.__city.won());
    assert.ok((await g.state()).done.includes("arcade"));
  },
  async sound(open) {
    const g = await open({ saved: { done: ["oak"], end: false } });
    assert.equal((await g.p.evaluate(() => window.__music.state())).on, false, "quiet until asked");
    await g.p.click("[data-sound]");
    await g.until(() => window.__music.state().running && window.__music.state().loaded.length >= 3);
    let w = (await g.p.evaluate(() => window.__music.state())).want;
    assert.ok(w.city > 0.5 && w.broken > 0.3 && w.valley === 0);
    await g.flip();
    w = (await g.p.evaluate(() => window.__music.state())).want;
    assert.ok(w.valley > 0.5 && w.city === 0 && w.broken === 0, "the same piece, other instruments");
    await g.p.click("[data-sound]");
    await g.until(() => !window.__music.state().running);
    // the film and its music keep the same time
    const f = await open({ hash: "#film" });
    await f.p.mouse.click(5, 300);
    await f.until(() => window.__music.state().film && window.__city.state().reel > 3, 15000);
    await f.p.click("[data-leave]");
    await f.until(() => window.__city.state().mode === "play");
    assert.equal((await f.p.evaluate(() => window.__music.state())).film, false);
  },
  /** The whole way: the quests on the home page, the door, the film, the city, and back. */
  async door(open) {
    const g = await open(),
      { p } = g,
      up = () =>
        p.waitForFunction(() => window.__story && !document.documentElement.classList.contains("boot"), null, {
          timeout: 20000,
        });
    await p.goto(home);
    await up();
    assert.equal(await p.locator("#join [data-door]").isHidden(), true, "closed at first");
    await p.evaluate(() => localStorage.setItem("devsphere-quests", '["wake","win","meet","ask"]'));
    await p.goto(home + "?again");
    await up();
    if (await p.locator("#welcome").isVisible()) {
      await p.keyboard.press("End");
      await p.locator("#welcome").waitFor({ state: "detached" });
    }
    assert.equal(await p.locator("#join [data-door]").isHidden(), true, "four of five are not enough");
    // the raven is flown by hand
    const at = () => p.evaluate(() => window.__story.stats().at),
      a = await at();
    await p.keyboard.down("d");
    await p.waitForTimeout(1500);
    await p.keyboard.up("d");
    const far = await at();
    assert.ok(far > a + 0.5, `D flies on: ${a} to ${far}`);
    await p.waitForTimeout(1200);
    const before = await p.evaluate(() => window.__story.stats().high);
    await p.keyboard.down("w");
    await p.waitForTimeout(500);
    assert.ok((await p.evaluate(() => window.__story.stats().high)) > before + 30, "W lifts it");
    assert.equal(await p.evaluate(() => window.__story.stats().down), false);
    await p.keyboard.up("w");
    await p.keyboard.down("a");
    await p.waitForTimeout(900);
    await p.keyboard.up("a");
    assert.ok((await at()) < far, "A flies back");
    await p.waitForFunction(() => window.__story.stats().high === 0 && window.__story.stats().down);
    await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await p.waitForFunction(() => !document.querySelector("#join [data-door]").hidden, null, { timeout: 15000 });
    await p.click("#join [data-door] .linkish");
    await p.waitForFunction(() => window.__city?.state().mode === "film", null, { timeout: 20000 });
    await p.click("[data-leave]");
    await p.evaluate(() => localStorage.setItem("devsphere-city", '{"done":["oak","crew"],"end":false}'));
    await p.goto(home);
    await up();
    assert.match(await p.locator("#join [data-door]").textContent(), /2 of 5[\s\S]*Continue/);
  },
  async broken(open) {
    for (const raw of ["{", '{"done":["x","__proto__"],"end":"yes"}', "null"]) {
      const g = await open({ raw });
      assert.deepEqual((await g.state()).done, []);
      assert.equal((await g.state()).ended, false);
      await g.p.context().close();
    }
  },
  async calm(open) {
    const g = await open({ saved: { done: ["oak"], end: false }, reducedMotion: "reduce" });
    await g.p.keyboard.press("q");
    await g.p.waitForTimeout(200);
    const s = await g.state();
    assert.deepEqual([s.side, s.turning], [1, false], "no turning picture with reduced motion");
  },
  async phone(open) {
    const g = await open({
      saved: { done: ["oak"], end: false },
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const a = await g.state();
    await g.p.touchscreen.tap(330, 600);
    await g.p.waitForTimeout(900);
    assert.ok((await g.state()).x > a.x + 15, "a tap sends her");
    await g.p.tap(".thumbs [data-turn]");
    await g.until(() => window.__city.state().side === 1);
    assert.equal(await g.p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  },
};
const one = async (n) => {
  const mine = [];
  try {
    await runs[n]((o) => start(mine, o));
  } finally {
    await Promise.all(mine.map((c) => c.close()));
  }
};
const only = process.argv.slice(3),
  todo = Object.keys(runs).filter((n) => !only.length || only.includes(n));
let failed = 0;
while (todo.length)
  await Promise.all(
    todo.splice(0, 3).map((n) =>
      one(n).then(
        () => console.log("ok  ", n),
        (e) => (failed++, console.log("FAIL", n, e.message.split("\n").slice(0, 4).join(" | "))),
      ),
    ),
  );
await b.close();
for (const f of new Set(faults)) console.log("fault:", f.slice(0, 300));
process.exit(failed || faults.length ? 1 : 0);
