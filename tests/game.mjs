// Plays the whole game at /city with real keys and clicks. Needs the dev server: node tests/game.mjs [address]
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = `${process.argv[2] ?? "http://localhost:4321"}/city`;
const b = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--enable-gpu", "--use-angle=gl-egl", "--ignore-gpu-blocklist"],
});
const faults = [];
async function start(mine, { saved, raw, ...o } = {}) {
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
  await p.goto(url);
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
    await g.p.click("[data-start]");
    await g.p.waitForTimeout(100);
    await g.read();
    await g.until(() => window.__city.state().mode === "fall" && !document.querySelector(".talk").hidden);
    await g.read();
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
  async nodes(open) {
    const g = await open({ saved: { done: ["oak"], end: false } });
    await g.put(30, 60);
    await g.p.waitForTimeout(150);
    await g.put(600, 74);
    await g.p.waitForTimeout(150);
    assert.deepEqual((await g.state()).done, ["oak"]);
    await g.read();
    await g.p.keyboard.press(" "); // the last one is on the roof
    await g.until(() => window.__city.state().up > 85);
    await g.put(412, 30);
    await g.until(() => window.__city.state().done.includes("workshops"));
    await g.read();
    // the light drives bugs away
    await g.p.keyboard.press(" ");
    await g.until(() => window.__city.state().form === 1 && window.__city.state().up === 0);
    await g.read();
    await g.put(1600, 60);
    await g.p.waitForTimeout(100);
    await g.read();
    const n = (await g.state()).bugs;
    await g.p.waitForTimeout(900);
    await g.p.keyboard.press("e");
    await g.p.waitForTimeout(100);
    assert.ok((await g.state()).bugs < n, "the light drives a bug away");
  },
  async oak(open) {
    const g = await open({ saved: { done: ["workshops"], end: false } });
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
    await g.p.tap("[data-turn]");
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
