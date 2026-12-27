// Walks the whole story by following only what the game says (arrow, goal line, prompts): node tests/walk.mjs [url]
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--enable-gpu", "--use-angle=gl-egl", "--ignore-gpu-blocklist"],
});
const url = process.argv[2] ?? "http://localhost:4321",
  c = await b.newContext({ viewport: { width: 1440, height: 860 } }),
  p = await c.newPage();
p.on("pageerror", (e) => {
  throw e;
});
await p.goto(url + "/city#film");
await p.waitForFunction(() => window.__city, null, { timeout: 20000 });
await p.click("[data-leave]");
const t0 = Date.now();
let last = "",
  held = [],
  turns = 0;
const st = () =>
  p.evaluate(() => ({
    ...window.__city.state(),
    talk: !document.querySelector(".talk").hidden,
    picks: document.querySelectorAll("[data-picks] button").length,
    dlg: document.querySelector("dialog[open]")?.id ?? "",
  }));
const keys = async (k) => {
  for (const h of held) if (!k.includes(h)) await p.keyboard.up(h);
  for (const h of k) if (!held.includes(h)) await p.keyboard.down(h);
  held = k;
};
while (Date.now() - t0 < 95000) {
  const s = await st();
  const g = s.goal;
  if (g && g.id + g.text !== last) {
    last = g.id + g.text;
    console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", g.id, "|", g.text);
  }
  if (s.dlg === "card") {
    console.log("finished in", ((Date.now() - t0) / 1000).toFixed(0) + "s, turns:", turns);
    break;
  }
  if (s.dlg === "circuit") {
    await p.keyboard.press("Escape");
    await p.evaluate(() => window.__city.won());
    continue;
  }
  if (s.dlg) {
    await keys([]);
    await p.keyboard.press("Escape");
    continue;
  }
  if (s.picks) {
    await keys([]);
    await p
      .locator("[data-picks] button")
      .nth(s.done.includes("crew") ? 1 : 0)
      .click();
    continue;
  }
  if (s.talk) {
    await keys([]);
    await p.keyboard.press("e");
    await p.waitForTimeout(60);
    continue;
  }
  if (!g || s.turning || s.peek) {
    await keys([]);
    await p.waitForTimeout(80);
    continue;
  }
  if (
    s.near &&
    !s.near.startsWith("Talk to ") &&
    (g.id !== "oak" || Math.hypot(g.next[0] - s.x, g.next[1] - s.y) < 30)
  ) {
    await keys([]);
    await p.keyboard.press("e");
    await p.waitForTimeout(150);
    continue;
  }
  if (g.turn) {
    await keys([]);
    await p.keyboard.press("q");
    turns++;
    await p.waitForTimeout(300);
    continue;
  }
  const n = g.next,
    k = ["Shift"];
  if (n[0] - s.x > 7) k.push("d");
  if (n[0] - s.x < -7) k.push("a");
  if (n[1] - s.y > 6) k.push("s");
  if (n[1] - s.y < -6) k.push("w");
  await keys(k);
  await p.waitForTimeout(40);
}
const e = await st();
console.log(
  "end",
  JSON.stringify({ x: e.x | 0, y: e.y | 0, done: e.done, ended: e.ended, goal: e.goal, near: e.near }),
);
await b.close();
assert.ok(e.ended, "the story can be finished by following the arrow");
