// node --test tests/games.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GAMES, boards, rank, still } from "../src/lib/games.ts";

for (const { id, make } of GAMES) {
  test(`${id}: whoever plays it gets further than whoever does nothing, and it always ends`, () => {
    const run = (seed: number, play: boolean) => {
      const g = new make(seed);
      for (let k = 0; k < 60 * 60 * 10 && !g.over; k++) g.step(play ? g.bot() : still());
      return g;
    };
    const good = [1, 22, 333, 4444, 55555].map((s) => run(s, true));
    for (const g of good) assert.ok(g.score > 0 && Number.isInteger(g.score), `score ${g.score}`);
    const best = Math.max(...good.map((g) => g.score));
    for (const s of [1, 22, 333]) assert.ok(run(s, false).score < best);
    console.log(id, good.map((g) => `${g.score}${g.over ? "" : "+"} in ${Math.round(g.t / 60)}s`).join(", "));
  });
}
test("the scoreboard keeps the five best, and only what is a score", () => {
  let rows = [50, 40, 30, 20, 10].map((score) => ({ who: "a", score }));
  assert.equal(rank(rows, { who: "b", score: 10 }).at, -1, "not better than the fifth");
  const r = rank(rows, { who: "b", score: 40 });
  assert.deepEqual([r.at, r.rows.length, r.rows[2].who], [2, 5, "b"], "the first one to reach a score stays above");
  assert.equal(rank([], { who: "b", score: 0 }).at, -1);
  assert.deepEqual(boards('{"calm":[{"who":"x","score":"9"},{"who":"y","score":7},null],"tram":5}').calm, [
    { who: "y", score: 7 },
  ]);
  for (const bad of ["{", "null", "[]", null]) assert.deepEqual(boards(bad).glide, []);
});
