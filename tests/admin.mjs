// Admin panel and API checks against the local dev server: pnpm test:admin
// Uses the password and store in .env. Puts the saved content back the way it was.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:4321",
  file = readFileSync(new URL("../.env", import.meta.url), "utf8"),
  env = (k) => new RegExp(`^${k}=(.+)$`, "m").exec(file)[1],
  password = env("ADMIN_PASSWORD");
const send = (path, method, body, headers = {}) =>
  fetch(BASE + path, {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { origin: BASE, "content-type": "application/json", ...headers },
  });
let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message.split("\n")[0]}`);
  }
};

await check("strangers can read and change nothing", async () => {
  assert.equal((await fetch(`${BASE}/api/site`)).status, 401);
  assert.equal((await send("/api/site", "PUT", {})).status, 401);
  assert.equal((await send("/api/photo", "POST", "x")).status, 401);
  assert.equal((await fetch(`${BASE}/api/site`, { headers: { cookie: "devsphere_admin=guess" } })).status, 401);
  assert.ok(!(await (await fetch(`${BASE}/admin`)).text()).includes(password));
});
await check("another site cannot sign in for you", async () =>
  assert.equal((await send("/api/login", "POST", { password }, { origin: "https://evil.example" })).status, 403),
);
const res = await send("/api/login", "POST", { password }),
  cookie = res.headers.get("set-cookie") ?? "",
  auth = { cookie: cookie.split(";")[0] };
await check("the login cookie is hidden from scripts and other sites", () => {
  assert.equal(res.status, 200);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
});
const get = async () => (await fetch(`${BASE}/api/site`, { headers: auth })).json(),
  before = await get();
await check("bad links, dates and stale copies are refused", async () => {
  const put = (s) => send("/api/site", "PUT", s, auth),
    ev = { id: "t", title: "T", date: "2027-01-10" };
  for (const events of [
    [{ ...ev, link: "javascript:alert(1)" }],
    [{ ...ev, date: "soon" }],
    [{ ...ev, until: "2027-01-01" }],
    [{ ...ev, title: "" }],
  ])
    assert.equal((await put({ ...before, events })).status, 400);
  assert.equal((await put({ ...before, version: before.version + 5 })).status, 409);
});

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" }),
  p = await browser.newPage({ viewport: { width: 1100, height: 900 } });
p.setDefaultTimeout(8000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const soon = new Date(Date.now() + 5 * 864e5).toLocaleDateString("en-CA"),
  tab = (n) => p.getByRole("tab", { name: n }).click(),
  saved = () => p.waitForFunction(() => /^Saved/.test(document.querySelector(".save .msg").textContent));
try {
  await p.goto(`${BASE}/admin`);
  await p.fill("#pw", password);
  await p.click("#login .btn");
  await p.locator("#desk").waitFor();
  await check("an event added in the panel is on the calendar and the balloon", async () => {
    await p.getByRole("button", { name: "Add an event" }).click();
    await p.getByLabel("Name").first().fill("Test <b>night</b>");
    await p.getByLabel("Day", { exact: true }).first().fill(soon);
    await p.locator("[data-save]").click();
    await saved();
    const q = await browser.newPage({ reducedMotion: "reduce" });
    await q.goto(BASE);
    assert.match(await q.locator(".cloth").innerText(), /Test <b>night<\/b>/);
    assert.equal(await q.locator(`.days .event [datetime="${soon}"]`).count(), 1);
    assert.match(await q.locator("[data-list]").innerText(), /Test/);
    await q.close();
  });
  await check("two days pressed in the panel's calendar become the days of a new event", async () => {
    await p.locator("#when [data-next]").click();
    const days = p.locator("#when [data-days] button"),
      on = (i) => days.nth(i).locator("time").getAttribute("datetime"),
      [from, to] = [await on(9), await on(11)],
      n = await p.getByLabel("Name").count();
    await days.nth(9).click();
    await days.nth(11).click();
    await p.getByRole("button", { name: /^Add an event/ }).click();
    assert.equal(await p.getByLabel("Name").count(), n + 1);
    const values = await p.locator('input[type="date"]').evaluateAll((e) => e.map((i) => i.value));
    assert.ok(values.includes(from) && values.includes(to), `${from} to ${to}: ${values}`);
    await p.locator("[data-discard]").click();
  });
  await check("a wrong link is pointed at, and nothing is saved", async () => {
    await p.getByLabel("Sign-up link").first().fill("not a link");
    await p.locator("[data-save]").click();
    await p.locator(".save .msg.err").waitFor();
    assert.match(await p.locator(".save .msg").innerText(), /https/);
    assert.equal((await get()).events.find((e) => e.title.startsWith("Test")).link, "");
    await p.locator("[data-discard]").click();
  });
  await check("people can be added with a photo and links, moved and removed", async () => {
    await tab("Team");
    await p.getByRole("button", { name: "Add a person" }).first().click();
    const card = p.locator(".item").filter({ hasText: "New person" });
    await card.getByLabel("Name").fill("Ada Test");
    await card.getByLabel("Position").fill("Tester");
    await card.getByLabel("Instagram").fill("@ada");
    await card.getByLabel("X (Twitter)").fill("https://x.com/ada");
    await card.locator("[type=file]").setInputFiles("src/assets/team/harshul.webp");
    const mine = p.locator(".item").filter({ hasText: "Ada Test" });
    await mine.getByLabel("Closer").fill("1.6");
    await mine.getByRole("button", { name: "Use this portrait" }).click();
    await mine.locator(".face img").waitFor();
    await mine.getByRole("button", { name: / up$/ }).click();
    await p.locator("[data-save]").click();
    await saved();
    const q = await browser.newPage({ reducedMotion: "reduce" });
    await q.goto(BASE);
    const names = await q.locator(".house ul").first().locator("h4").allInnerTexts();
    assert.equal(names.at(-2), "Ada Test");
    assert.equal(
      await q.locator('a[href="https://www.instagram.com/ada"]').count(),
      await q.locator('a[aria-label="Ada Test on Instagram"]').count(),
    );
    const li = q.locator(".person").filter({ hasText: "Ada Test" });
    assert.equal(await li.locator('a[aria-label$="on Instagram"], a[aria-label$="on X"]').count(), 2);
    assert.equal(
      await li.locator("img").evaluate(async (i) => {
        i.loading = "eager";
        await i.decode();
        return i.naturalWidth;
      }),
      72,
    );
    await q.close();
    await mine.getByRole("button", { name: /Remove/ }).click();
    await p.locator("[data-save]").click();
    await saved();
    assert.ok(!(await get()).team.some((m) => m.name === "Ada Test"));
  });
  await check("an earlier save can be loaded and put back", async () => {
    const was = (await get()).team;
    assert.equal((await fetch(`${BASE}/api/history`)).status, 401);
    await p.locator(".item .del").first().click();
    await p.locator("[data-save]").click();
    await saved();
    assert.equal((await get()).team.length, was.length - 1);
    await tab("Earlier saves");
    await p
      .getByRole("button", { name: /^Load the version/ })
      .first()
      .click();
    await p.waitForFunction(() => /loaded/.test(document.querySelector(".save .msg").textContent));
    assert.equal((await get()).team.length, was.length - 1, "loading alone must not change the site");
    await p.locator("[data-save]").click();
    await saved();
    assert.deepEqual((await get()).team, was);
    const old = await (await fetch(`${BASE}/api/history`, { headers: auth })).json();
    assert.ok(old.length > 1 && old.length <= 10, `${old.length} kept`);
  });
  await check("the panel fits phones, upright and sideways, and tablets", async () => {
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [768, 1024],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      for (const t of ["Events", "Team", "Notice", "Festivals", "Earlier saves"]) {
        await tab(t);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${t} ${width}`);
      }
      const bar = await p.locator(".save").evaluate((e) => ({
        share: e.offsetHeight / innerHeight,
        same: [...e.querySelectorAll(".btn")].filter(
          (b) =>
            getComputedStyle(b).color === getComputedStyle(e).backgroundColor &&
            getComputedStyle(b).backgroundColor === "rgba(0, 0, 0, 0)",
        ).length,
      }));
      assert.ok(bar.share < 0.25, `the save bar takes ${Math.round(bar.share * 100)}% at ${width}x${height}`);
      assert.equal(bar.same, 0, "a button in the colour of its bar");
    }
    assert.deepEqual(errors, []);
  });
} catch (e) {
  failed++;
  console.log("FAIL  panel stopped\n     ", e.message.split("\n")[0]);
}
await browser.close();
{
  const now = await get();
  const r = await send("/api/site", "PUT", { ...before, version: now.version }, auth);
  await check("the content is back as it was", async () => {
    assert.equal(r.status, 200);
    const { version: a, ...x } = await get(),
      { version: b, ...y } = before;
    assert.deepEqual(x, y);
  });
}
await check("signing out ends the session", async () => {
  await send("/api/login", "DELETE", "", auth);
  assert.equal((await fetch(`${BASE}/api/site`, { headers: auth })).status, 401);
});
await check("five wrong passwords lock the door", async () => {
  const at = [];
  for (let i = 0; i < 6; i++) at.push((await send("/api/login", "POST", { password: "nope" })).status);
  assert.deepEqual(at.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.equal(at[5], 429);
});
await fetch(env("KV_REST_API_URL"), {
  method: "POST",
  headers: { authorization: `Bearer ${env("KV_REST_API_TOKEN")}`, "content-type": "application/json" },
  body: JSON.stringify(["DEL", "try:::1", "try:127.0.0.1", "try:::ffff:127.0.0.1"]),
}); // or this computer stays locked out
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
