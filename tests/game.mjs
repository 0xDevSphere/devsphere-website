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
      ([k, v]) =>
        location.origin === "null" ||
        sessionStorage.seeded ||
        (localStorage.setItem(k, v), (sessionStorage.seeded = 1)),
      ["devsphere-save", raw ?? JSON.stringify(saved)],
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
    /** Holds a key for a time, or until she has arrived: a busy computer draws fewer frames, so she walks slower. */
    async hold(key, ms, there) {
      await p.keyboard.down(key);
      if (there) await p.waitForFunction(there, null, { timeout: ms * 6 }).catch(() => {});
      else await p.waitForTimeout(ms);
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
    await g.p.goto(url + "#film");
    await g.until(() => window.__city);
    if (await g.p.locator("[data-roll]").isVisible()) await g.p.click("[data-roll]"); // the address was typed: a browser wants a press
    await g.until(() => document.querySelector("#film").currentTime > 2);
    assert.match(
      await g.p.evaluate(() => document.querySelector("#film").currentSrc),
      /film(-av1)?\.mp4$/,
      "the large film",
    );
    assert.match(await g.p.locator(".caption").innerText(), /Raven[\s\S]*Every light in this city/);
    assert.deepEqual(
      await g.p.evaluate(() => [Math.round(document.querySelector("#film").duration), window.__city.state().mode]),
      [65, "title"],
      "the game waits behind the film",
    );
    assert.deepEqual(await g.p.evaluate(() => window.__music.state().loaded), [], "the film has the line to itself");
    await g.p.evaluate(() => (document.querySelector("#film").currentTime = 21));
    await g.until(() => window.__music.state().loaded.length >= 2); // and the game's sounds come during it
    await g.p.evaluate(() => (document.querySelector("#film").currentTime = 64));
    await g.until(() => window.__city.state().mode === "play" && !document.querySelector("#film").checkVisibility());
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
    const g = await open({ saved: { done: [], end: true } });
    await g.p.evaluate(() => localStorage.setItem("devsphere-save", '{"done":[],"end":false}'));
    await g.p.goto("about:blank");
    await g.p.goto(url + "#film");
    await g.until(() => window.__city);
    await g.p.click("[data-leave]");
    await g.until(() => window.__city.state().mode === "play");
    await g.read();
    // the street is gone: on foot nobody gets through, and the game says to turn
    await g.put(690, 70);
    await g.p.waitForTimeout(150);
    await g.read();
    await g.until(() => window.__city.state().goal.turn);
    await g.hold("a", 900);
    assert.ok((await g.state()).x > 660, "the break stops her");
    await g.flip();
    await g.hold("a", 1100, () => window.__city.state().x < 605);
    assert.ok((await g.state()).x < 610, "in the valley the way is open");
    await g.until(() => window.__city.state().goal.turn);
    await g.flip();
    await g.put(590, 66);
    await g.until(() => window.__city.state().done.includes("workshops"));
    await g.read();
    await g.put(690, 70);
    await g.hold("a", 900);
    assert.ok((await g.state()).x < 640, "repaired, the street is open");
    assert.equal((await g.state()).goal.id, "choice");
  },
  async choice(open) {
    const g = await open({ saved: { done: ["workshops"], end: false } });
    const free = async (k, x, y, next) => {
      await g.put(x - 60, y);
      await g.p.waitForTimeout(200);
      await g.read();
      assert.equal((await g.state()).goal.text, `Free the ${k}`);
      await g.put(x, y);
      await g.p.waitForFunction((k) => window.__city.state().near === `Free the ${k}`, k);
      await g.p.keyboard.press("e");
      await g.until(() => !document.querySelector(".talk").hidden);
      await g.read();
      await g.p.waitForTimeout(1200);
      const s = await g.state();
      assert.ok(Math.hypot(s.mate[0] - s.x, s.mate[1] - s.y) < 130, `the ${k} is with her: ${s.mate}`);
      assert.equal(s.goal.id, next);
    };
    await free("fox", 1120, 66, "choice");
    assert.deepEqual(
      [(await g.state()).pals, (await g.state()).goal.turn],
      [["fox"], true],
      "the wolf is on the other side",
    );
    await g.flip();
    await free("wolf", 1226, 88, "archive");
    // nothing is kept until she asks for it
    await g.p.reload();
    await g.until(() => window.__city);
    assert.deepEqual((await g.state()).pals, [], "no save: as before");
    await g.p.evaluate(() => sessionStorage.setItem("seeded", 1));
    await g.put(1120, 66);
    await g.p.waitForTimeout(200);
    await g.read();
    await g.until(() => window.__city.state().near === "Free the fox");
    await g.p.keyboard.press("e");
    await g.until(() => !document.querySelector(".talk").hidden);
    await g.read();
    assert.equal((await g.state()).unsaved, true);
    await g.p.keyboard.press("m");
    await g.p.click("[data-keep]");
    assert.equal(await g.p.locator("[data-keep]").innerText(), "Saved");
    await g.p.reload();
    await g.until(() => window.__city);
    assert.deepEqual([(await g.state()).pals, (await g.state()).unsaved], [["fox"], false], "saved: it is still there");
  },
  async archive(open) {
    const g = await open({ saved: { done: ["workshops"], end: false, pals: ["fox", "wolf"] } });
    await g.put(1470, 70);
    await g.p.waitForTimeout(200);
    await g.read();
    assert.equal((await g.state()).done.includes("archive"), false, "one half is not enough");
    await g.until(() => window.__city.state().goal.turn);
    // the next street is not open yet
    await g.until(() => !window.__city.state().peek); // the camera has shown the new street
    await g.put(1370, 90);
    await g.hold("s", 900);
    assert.ok((await g.state()).y < 110, "one street at a time");
    await g.flip();
    await g.put(1470, 70);
    await g.until(() => window.__city.state().done.includes("archive"));
    await g.read();
    await g.flip();
    await g.until(() => !window.__city.state().peek); // the camera has shown the new street
    await g.put(1370, 90);
    await g.hold("s", 1500, () => window.__city.state().y > 202);
    assert.ok((await g.state()).y > 200, "now the way down is open");
  },
  async oak(open) {
    const g = await open({ saved: { done: ["workshops", "archive"], end: false, pals: ["fox", "wolf"] } });
    await g.put(1190, 418);
    await g.p.waitForTimeout(200);
    await g.read();
    assert.equal((await g.state()).goal.turn, true, "the signs cannot be read on this side");
    await g.flip();
    await g.put(1000, 400);
    await g.until(() => window.__city.state().goal.turn);
    await g.flip();
    const touch = async (x, y) => {
      await g.put(x, y);
      await g.until(() => window.__city.state().near?.startsWith("Touch"));
      await g.p.keyboard.press("e");
      await g.p.waitForTimeout(150);
      await g.read();
    };
    await g.put(1076, 424);
    await g.p.waitForTimeout(300);
    assert.equal(await g.p.evaluate(() => document.querySelector(".talk").hidden), true, "passing a sign does nothing");
    await touch(1076, 424); // review before commit
    for (const [x, y] of [
      [1190, 418],
      [800, 376],
      [1076, 424],
      [930, 412],
    ]) {
      await touch(x, y);
    }
    assert.ok((await g.state()).done.includes("oak"));
    assert.equal((await g.state()).near, undefined, "nothing else asks for her during the story");
    await g.p.evaluate(() => window.__city.skip());
    await g.put(1154, 366);
    await g.until(() => window.__city.state().near === "FAQ");
    await g.p.keyboard.press("e");
    await g.p.waitForSelector("[data-picks] button");
    assert.equal(await g.p.locator("[data-picks] button").count(), 6);
    await g.p.keyboard.press("Enter");
    await g.p.waitForTimeout(200);
    assert.notEqual(await g.p.locator("[data-text]").innerText(), "Which one?");
  },
  async crew(open) {
    const g = await open({
      saved: { done: ["workshops", "archive", "oak", "arcade"], end: false, pals: ["fox", "wolf"] },
    });
    assert.deepEqual(await g.p.evaluate(() => [window.__city.state().goal?.id]), ["crew"]);
    await g.flip();
    for (let n = 0; n < 3; n++) {
      for (let hop = 0; hop < 8 && !(await g.state()).near?.startsWith("Ask "); hop++) {
        const [x, y] = (await g.state()).goal.next; // through the alleys, to the next one who keeps a copy
        await g.put(x, y);
        await g.p.waitForTimeout(250);
        await g.read();
      }
      await g.p.keyboard.press("e");
      await g.p.waitForTimeout(150);
      await g.read();
      assert.equal(await g.p.locator("dialog[open]").count(), 0, "no card opens during the story");
    }
    await g.p.locator("[data-picks] button").nth(1).click(); // trusting the odd one brings the question back
    await g.read();
    assert.ok(!(await g.state()).done.includes("crew"));
    await g.p.locator("[data-picks] button").nth(0).click();
    await g.until(() => window.__city.state().done.includes("crew"));
    await g.read();
    await g.until(() => !window.__city.state().peek);
    // now they have time to talk, each by their role
    const team = await g.p.evaluate(() => JSON.parse(document.querySelector("#facts").textContent).team);
    await g.until(() => window.__city.state().near?.startsWith("Talk to "));
    await g.p.keyboard.press("e");
    const picks = g.p.locator("[data-picks] button"),
      line = () => g.p.locator(".talk [data-text]").textContent();
    assert.equal(await picks.count(), 5);
    const who = await g.p.locator(".talk [data-who]").innerText();
    assert.ok(
      team.some((m) => m.name.toLowerCase() === who.toLowerCase()),
      who,
    );
    const said = new Set([await line()]);
    for (let left = 5; left > 2; left--) {
      assert.equal(await picks.count(), left, "an asked question is gone");
      await picks.first().click();
      said.add(await line());
    }
    assert.equal(said.size, 4, "a hello and three answers");
    await g.p.getByRole("button", { name: "See profile" }).click();
    await g.p.waitForSelector(".who[open]");
    await g.p.keyboard.press("Escape");
    await g.until(() => window.__city.state().near?.startsWith("Talk to ")); // the game goes on in its next frame
    await g.p.keyboard.press("e");
    await g.p.getByRole("button", { name: "Goodbye" }).click();
    assert.equal(await g.p.locator(".talk").isVisible(), false);
    await g.flip();
    await g.p.evaluate(() => window.__city.save());
    await g.p.reload();
    await g.until(() => window.__city);
    assert.equal((await g.state()).done.length, 5);
  },
  async ending(open) {
    const g = await open({ saved: { done: all.slice(0, 4), end: false } });
    await g.put(1900, 700);
    await g.p.waitForTimeout(200);
    await g.read();
    await g.hold("d", 700);
    assert.ok((await g.state()).x < 1931, "the pier is closed before the last commit");
    await g.p.evaluate((d) => localStorage.setItem("devsphere-save", JSON.stringify({ done: d, end: false })), all);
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
    assert.equal(
      await g.p.evaluate(() => JSON.parse(localStorage.getItem("devsphere-save")).end),
      true,
      "the end is kept",
    );
    await g.p.fill("#handle", "Ada, no GitHub"); // any name will do
    const look = () => g.p.locator("#card canvas").evaluate((c) => c.toDataURL());
    let was = await look();
    for (const tab of await g.p.locator("[data-maker] [role=tab]").all()) {
      await tab.click();
      for (const set of await g.p.locator("[data-group]:not([hidden]) fieldset").all())
        for (const i of new Set([1, (await set.locator("label").count()) - 1])) {
          await set.locator("label").nth(i).click();
          const now = await look();
          assert.notEqual(now, was, `${await set.locator("legend").innerText()} ${i} changes the picture`);
          was = now;
        }
    }
    await g.p.click("[data-chance]");
    assert.notEqual(await look(), was);
    await g.p.click("[data-undo]");
    assert.equal(await look(), was, "undo brings the card back");
    const [file] = await Promise.all([g.p.waitForEvent("download"), g.p.click("[data-maker] .btn")]);
    assert.equal(file.suggestedFilename(), "devsphere-contribution.png");
    assert.equal((await g.state()).ended, true);
    // whoever comes back stands at the pier, and is asked
    await g.p.reload();
    await g.until(() => window.__city && document.querySelectorAll("[data-picks] button").length === 3);
    assert.ok(Math.abs((await g.state()).x - 2316) < 20, "at the place of the card");
    await g.p.locator("[data-picks] button").nth(1).click();
    await g.p.waitForSelector("#card[open]");
    assert.equal(await g.p.inputValue("#handle"), "Ada, no GitHub");
    await g.p.keyboard.press("Escape");
    await g.p.reload();
    await g.until(() => window.__city && document.querySelectorAll("[data-picks] button").length === 3);
    await g.p.locator("[data-picks] button").nth(0).click();
    await g.until(() => window.__city && !window.__city.state().ended);
    assert.equal(await g.p.evaluate(() => localStorage.getItem("devsphere-save")), null);
  },
  async arcade(open) {
    const g = await open({ saved: { done: ["workshops", "archive", "oak"], end: false, pals: ["fox", "wolf"] } });
    await g.put(223, 362);
    await g.p.waitForTimeout(150);
    await g.read();
    await g.until(() => window.__city.state().near === "Arcade");
    await g.p.keyboard.press("e");
    await g.p.waitForTimeout(150);
    assert.equal(await g.p.locator("#circuit[open]").count(), 0, "no power yet");
    await g.read();
    await g.flip();
    await g.put(252, 390);
    await g.until(() => window.__city.state().near === "Light");
    await g.p.keyboard.press("e");
    await g.p.waitForTimeout(150);
    assert.equal((await g.state()).goal.turn, true);
    await g.flip();
    await g.put(223, 362);
    await g.until(() => window.__city.state().near === "Arcade");
    await g.p.keyboard.press("e");
    await g.p.waitForSelector("#circuit[open]");
    // every circuit has an answer, and the third one opens the way
    for (const answer of ["AB", "ABC", "ABC"]) {
      for (const k of answer) await g.p.click(`[aria-label="Switch ${k}"]`);
      await g.p.waitForTimeout(2800);
    }
    assert.equal(await g.p.locator("#circuit[open]").count(), 0);
    assert.ok((await g.state()).done.includes("arcade"));
  },
  async sound(open) {
    const g = await open({ saved: { done: ["workshops", "archive", "oak"], end: false, pals: ["fox", "wolf"] } });
    assert.equal((await g.p.evaluate(() => window.__music.state())).on, false, "quiet until asked");
    await g.p.click("[data-sound]");
    await g.until(() => window.__music.state().running && window.__music.state().loaded.length >= 3);
    let w = (await g.p.evaluate(() => window.__music.state())).want;
    assert.ok(w.city > 0.5 && w.broken > 0.2 && w.valley === 0, JSON.stringify(w));
    await g.flip();
    w = (await g.p.evaluate(() => window.__music.state())).want;
    assert.ok(w.valley > 0.5 && w.city === 0 && w.broken === 0, "the same piece, other instruments");
    await g.p.click("[data-sound]");
    await g.until(() => !window.__music.state().running);
    // the film can be seen again by someone in the middle of the story, with its sound, and gives the game back as it was
    await g.p.evaluate(() => (location.hash = "#film"));
    await g.until(() => document.querySelector("#film").currentTime > 1);
    assert.equal(await g.p.evaluate(() => document.querySelector("#film").muted), false);
    assert.ok(
      (await g.p.evaluate(() => document.querySelector("#film").webkitAudioDecodedByteCount)) > 0,
      "it is heard",
    );
    await g.p.click("[data-hear]");
    assert.equal(await g.p.evaluate(() => document.querySelector("#film").muted), true);
    await g.until(() => document.querySelector("[data-hear]").textContent === "Turn sound on");
    await g.p.click("[data-hear]");
    assert.equal(await g.p.evaluate(() => document.querySelector("#film").muted), false);
    await g.p.keyboard.press(" ");
    await g.p.waitForSelector("[data-roll]", { state: "visible" });
    await g.p.click("[data-roll]");
    await g.p.waitForSelector("[data-roll]", { state: "hidden" });
    await g.p.keyboard.press("Escape");
    assert.equal((await g.state()).done.length, 3);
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
    assert.equal(await p.locator("#join [data-door] a").count(), 1);
    await p.click("#join [data-door] a");
    // it opens over the page, so the film plays at once, and with its sound
    const f = await (await p.waitForSelector("iframe.over")).contentFrame();
    await f.waitForFunction(() => window.__city && window.__music?.state().running); // the raven in the street, with music
    assert.equal(await f.evaluate(() => document.documentElement.hasAttribute("data-watch")), false);
    await f.click(".front .door [data-film]");
    await f.waitForFunction(() => window.__city && document.querySelector("#film")?.currentTime > 1, null, {
      timeout: 20000,
    });
    assert.deepEqual(await f.evaluate(() => [document.querySelector("#film").muted, window.__music.state().running]), [
      false,
      true,
    ]);
    const still = () => p.evaluate(() => window.__story.stats().frames),
      n = await still();
    await f.click("[data-leave]");
    await f.waitForFunction(() => window.__city.state().mode === "play" && window.__music.state().want.city > 0);
    assert.equal(await still(), n, "the valley waits");
    await p.goBack();
    await p.waitForFunction(
      () => !document.querySelector("iframe.over") && !("away" in document.documentElement.dataset),
    );
    await p.waitForFunction((n) => window.__story.stats().frames > n, n);
    await p.evaluate(() => localStorage.setItem("devsphere-save", '{"done":["oak","crew"],"end":false}'));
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
    await g.p.evaluate(() => (location.hash = "#film"));
    await g.until(() => document.querySelector("#film").currentTime > 0.5); // a phone that saves power still gets the film
  },
  async phone(open) {
    const g = await open({
      saved: { done: ["oak"], end: false },
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    assert.equal(await g.p.locator(".upright").isVisible(), true, "held upright: turn it");
    await g.p.tap("[data-tall]");
    assert.equal(await g.p.locator(".upright").isVisible(), false, "or play like this");
    await g.p.evaluate(() => document.documentElement.removeAttribute("data-tall"));
    await g.p.setViewportSize({ width: 844, height: 390 });
    assert.equal(await g.p.locator(".upright").isVisible(), false, "sideways it is gone");
    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [932, 430],
      [844, 390],
    ]) {
      await g.p.setViewportSize({ width, height });
      await g.p.waitForTimeout(100);
      const over = await g.p.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(),
          goal = box(document.querySelector(".goal"));
        circuit.showModal();
        const lamp = box(document.querySelector("#circuit .board")).bottom - innerHeight;
        circuit.close();
        const hit = [...document.querySelectorAll("header a, header button")].filter((e) => {
          const b = box(e);
          return b.width && b.left < goal.right && b.right > goal.left && b.top < goal.bottom;
        });
        return { lamp: lamp > 0, hit: hit.map((e) => e.ariaLabel ?? e.textContent) };
      });
      assert.deepEqual(over, { lamp: false, hit: [] }, `sideways ${width}x${height}`);
    }
    const a = await g.state();
    await g.p.touchscreen.tap(620, 300);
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
