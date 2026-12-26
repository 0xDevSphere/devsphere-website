// node --test tests/git.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, fresh, run, solved } from "../src/lib/git.ts";

const play = (id: string, cmds: string[]) => {
  const l = LEVELS.find((x) => x.id === id)!;
  return cmds.reduce((s, c) => run(s.repo, c, l.edited), { repo: fresh(l), says: "" });
};
test("each puzzle starts unsolved, and its own solution solves it with the moves on offer", () => {
  for (const l of LEVELS.filter((x) => !x.file)) {
    assert.ok(!solved(l, fresh(l)), l.id);
    assert.ok(solved(l, play(l.id, l.solution).repo), l.id);
    assert.ok(
      l.solution.every((c) => l.moves.includes(c)),
      l.id,
    );
  }
});
test("wrong ways do not count", () => {
  const no = (id: string, cmds: string[]) =>
    assert.ok(
      !solved(
        LEVELS.find((l) => l.id === id)!,
        play(id, cmds).repo,
      ),
      cmds.join(),
    );
  no("ship", ["git commit", "git push"]);
  no("branch", ["git commit", "git switch -c fix", "git commit"]);
  no("merge", ["git merge main"]);
  no("revert", ["git reset --hard HEAD~1", "git push"]);
  assert.match(play("revert", ["git reset --hard HEAD~1", "git push"]).says, /Rejected/);
});
