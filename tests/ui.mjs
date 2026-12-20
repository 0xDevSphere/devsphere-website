// UI smoke test against a running dev server (`astro dev --background`).
//   pnpm test:ui                 # checks only
//   SHOTS=/tmp/shots pnpm test:ui  # also saves screenshots
// Needs a local Chrome: CHROME_PATH (default /usr/bin/google-chrome).
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:4321";
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const shot = async (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });
const settle = (p, ms = 1500) => p.waitForTimeout(ms);
let failures = 0;

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL  ${name}\n      ${e.message.split("\n")[0]}`);
  }
}

async function page(width, height) {
  const p = await browser.newPage({ viewport: { width, height } });
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
  return p;
}

const layoutChecks = async (p) => {
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, "horizontal scroll");
  const rounded = await p.evaluate(() =>
    [...document.querySelectorAll("*")].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0).length,
  );
  assert.equal(rounded, 0, "rounded corners");
};

for (const [w, h, tag] of [[1440, 900, "desktop"], [390, 844, "mobile"]]) {
  const p = await page(w, h);
  await p.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await settle(p, 3200);
  await shot(p, `${tag}-intro`);

  await check(`${tag}: burn sheet covers the glass`, async () => {
    assert.equal(await p.evaluate(() => document.documentElement.dataset.sheet), "covered");
  });

  await check(`${tag}: scrolling burns the sheet open`, async () => {
    await p.mouse.move(w / 2, h / 2);
    for (let i = 0; i < 4; i++) await p.mouse.wheel(0, h * 0.14), await settle(p, 120);
    await settle(p, 700);
    await shot(p, `${tag}-burning`);
    for (let i = 0; i < 8; i++) await p.mouse.wheel(0, h * 0.2), await settle(p, 120);
    await settle(p, 2200);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.sheet), "open");
    await shot(p, `${tag}-hero`);
  });

  await check(`${tag}: scrolling back up re-forms the sheet`, async () => {
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForFunction(() => document.documentElement.dataset.sheet === "covered", null, { timeout: 8000 });
  });

  await check(`${tag}: scrolling walks the hero through every zone`, async () => {
    await p.waitForFunction(() => document.documentElement.classList.contains("play-ready"), null, { timeout: 20000 });
    const seen = [];
    for (const f of [0.02, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.86, 0.94, 1]) {
      await p.evaluate((f) => {
        const q = document.querySelector("[data-quest]");
        scrollTo(0, q.offsetTop + innerHeight + f * 10 * innerHeight);
      }, f);
      // the hero walks there (software GL is slow, so give it time)
      await p.waitForFunction((f) => f === 1 ? document.querySelector('[data-badge="shipped"]').classList.contains("is-on") : true, f, { timeout: 30000 });
      await settle(p, 2500);
      const z = await p.evaluate(() => document.documentElement.dataset.zone);
      if (seen.at(-1) !== z) seen.push(z), await shot(p, `${tag}-${z}`);
    }
    for (const z of ["camp", "programs", "track", "team", "faq", "gate"]) assert.ok(seen.includes(z), `never reached ${z}: ${seen}`);
    const on = await p.evaluate(() => [document.documentElement.dataset.zone, document.querySelector(".panel.is-on")?.dataset.zone, scrollY, document.querySelector('[data-zone="gate"]').className]);
    assert.equal(on[1], "gate", `gate panel not shown: ${on}`);
    assert.ok(Number(await p.$eval("[data-count]", (el) => el.textContent)) > 0, "no commits picked up");
    await layoutChecks(p);
  });

  await check(`${tag}: walking unlocks badges and they persist`, async () => {
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("devsphere.quest")));
    for (const b of ["forked", "merged", "shipped"]) assert.ok(saved.badges.includes(b), `missing badge ${b}`);
  });

  await check(`${tag}: ink bleed switches the theme through a view transition`, async () => {
    const before = await p.evaluate(() => document.documentElement.dataset.theme);
    await p.evaluate(() => document.querySelector("[data-theme-toggle]").click());
    await settle(p, 120);
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains("ink-vt")), "ink-vt not active");
    await settle(p, 700);
    await shot(p, `${tag}-ink`);
    await p.waitForFunction(() => !document.documentElement.classList.contains("ink-vt"), null, { timeout: 15000 });
    assert.notEqual(await p.evaluate(() => document.documentElement.dataset.theme), before);
    await shot(p, `${tag}-light`);
  });

  await check(`${tag}: reduced motion gets the plain page`, async () => {
    const q = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    await q.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await settle(q, 800);
    assert.ok(!(await q.evaluate(() => document.documentElement.classList.contains("play"))), "game mounted");
    assert.equal(await q.$$eval("[data-zone]", (els) => els.filter((e) => e.getBoundingClientRect().height > 0).length), 8);
    await layoutChecks(q);
    await q.close();
  });

  await check(`${tag}: no dev toolbar`, async () => assert.equal(await p.$("astro-dev-toolbar"), null));

  await check(`${tag}: no console errors on home`, async () => assert.deepEqual(p.errors, []));
  await p.close();

    await check(`${tag}: team portraits are line drawings over hidden photos`, async () => {
    const q = await page(w, h);
    await q.goto(`${BASE}/core-team`, { waitUntil: "networkidle" });
    const n = await q.$$eval("[data-portrait] svg path", (ps) => ps.filter((p) => p.getAttribute("d").length > 2000).length);
    assert.ok(n >= 8, `only ${n} drawings`);
    await q.close();
  });

for (const path of ["/core-team", "/apprenticeship", "/join", "/missing-page"]) {
    await check(`${tag}: ${path} lays out cleanly`, async () => {
      const q = await page(w, h);
      await q.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      await settle(q, 1500);
      await shot(q, `${tag}${path.replaceAll("/", "-")}`);
      await layoutChecks(q);
      // The 404 page's own status shows up as a console "failed to load" line; that one is expected.
      assert.deepEqual(q.errors.filter((e) => !(path === "/missing-page" && /404/.test(e))), []);
      await q.close();
    });
  }
}

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
