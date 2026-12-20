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

  await check(`${tag}: burn sheet covers the page and hides the header`, async () => {
    assert.equal(await p.evaluate(() => document.documentElement.dataset.sheet), "covered");
    const top = await p.$eval("[data-site-header]", (el) => el.getBoundingClientRect().bottom);
    assert.ok(top <= 0, `header visible (bottom ${top})`);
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
    await settle(p, 2500);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.sheet), "covered");
  });

  await check(`${tag}: every stage renders without layout faults`, async () => {
    await p.evaluate(() => scrollTo(0, innerHeight * 1.2));
    await settle(p, 1500);
    for (const s of ["programs", "track", "voices", "faq", "cta"]) {
      await p.$eval(`[data-stage="${s}"]`, (el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - (el.dataset.stage === "track" ? 0 : innerHeight * 0.25)));
      await settle(p, 1800);
      await shot(p, `${tag}-${s}`);
    }
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await settle(p, 1000);
    await shot(p, `${tag}-footer`);
    await layoutChecks(p);
  });

  await check(`${tag}: quote rail arrows advance the counter`, async () => {
    await p.$eval("[data-rail]", (el) => el.scrollIntoView({ block: "center" }));
    await p.click('[data-rail-step="1"]');
    await settle(p, 900);
    assert.equal(await p.$eval("[data-rail-at]", (el) => el.textContent), "2");
  });

  await check(`${tag}: ink bleed switches the theme through a view transition`, async () => {
    await p.evaluate(() => scrollTo(0, innerHeight * 1.2));
    await settle(p, 1200);
    const before = await p.evaluate(() => document.documentElement.dataset.theme);
    await p.evaluate(() => document.querySelector("[data-theme-toggle]").click());
    await settle(p, 120);
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains("ink-vt")), "ink-vt not active");
    await settle(p, 700);
    await shot(p, `${tag}-ink`);
    await settle(p, 2000);
    assert.ok(!(await p.evaluate(() => document.documentElement.classList.contains("ink-vt"))), "ink-vt stuck");
    assert.notEqual(await p.evaluate(() => document.documentElement.dataset.theme), before);
    await shot(p, `${tag}-light`);
  });

  await check(`${tag}: programs switch the active program`, async () => {
    await p.$eval("#programs", (el) => el.scrollIntoView());
    await settle(p, 800);
    await p.click("[data-program='2'] button");
    await settle(p, 300);
    assert.equal(await p.$eval("[data-program='2'] button", (b) => b.getAttribute("aria-pressed")), "true");
    assert.ok(await p.$eval("#field", (c) => c.width > 0), "burning background not mounted");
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
