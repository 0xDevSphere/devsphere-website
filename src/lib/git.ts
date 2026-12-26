// The Git puzzles: a tiny model of a repository. No server and no database; everything runs in the visitor's browser.
export interface Commit {
  id: string;
  parents: string[];
  lane: number;
  kind: "ok" | "bad" | "undo";
}
export interface Repo {
  commits: Commit[];
  branches: Record<string, string>;
  head: string;
  changes: "none" | "edited" | "staged";
}
export interface Level {
  id: string;
  title: string;
  goal: string;
  learnt: string;
  setup: string[];
  solution: string[];
  moves: string[];
  /** Work starts unstaged, as it does in a real folder. */ edited?: boolean;
  /** Level is a file with conflict markers: the line numbers to keep. */ file?: string[];
  keep?: number[];
}

export const LEVELS: Level[] = [
  {
    id: "ship",
    title: "Ship it",
    goal: "You fixed a typo. Get it from your laptop to GitHub.",
    learnt: "Add picks the change, commit saves it, push shares it.",
    setup: [],
    edited: true,
    solution: ["git add .", "git commit", "git push"],
    moves: ["git push", "git commit", "git add ."],
  },
  {
    id: "branch",
    title: "Branch off",
    goal: "Make two commits on a branch called fix. Leave main alone.",
    learnt: "Work on a branch, and main always stays safe to use.",
    setup: ["git commit"],
    solution: ["git switch -c fix", "git commit", "git commit"],
    moves: ["git commit", "git switch -c fix", "git switch main"],
  },
  {
    id: "merge",
    title: "Bring it home",
    goal: "Main moved on while you worked. Merge fix into main.",
    learnt: "Stand on the branch that should receive the work, then merge.",
    setup: [
      "git commit",
      "git switch -c fix",
      "git commit",
      "git commit",
      "git switch main",
      "git commit",
      "git switch fix",
    ],
    solution: ["git switch main", "git merge fix"],
    moves: ["git merge fix", "git merge main", "git switch main", "git switch fix"],
  },
  {
    id: "revert",
    title: "Undo in public",
    goal: "The last commit broke the site and everyone already has it. Undo it without rewriting history.",
    learnt: "Revert adds a new commit that cancels the bad one, so nobody else's copy breaks.",
    setup: ["git commit", "bad commit", "git push"],
    solution: ["git revert HEAD", "git push"],
    moves: ["git reset --hard HEAD~1", "git revert HEAD", "git push"],
  },
  {
    id: "conflict",
    title: "Settle a conflict",
    goal: "Two people changed the same line. Keep the one from fix and take out everything else that does not belong.",
    learnt: "A conflict is only a question: which lines do we keep?",
    setup: [],
    solution: [],
    moves: [],
    file: [
      "def welcome(student):",
      "<<<<<<< HEAD",
      '    return "members only"',
      "=======",
      '    return "everyone is welcome"',
      ">>>>>>> fix",
    ],
    keep: [0, 4],
  },
];

export const fresh = (l: Level): Repo => {
  let r: Repo = {
    commits: [{ id: "c0", parents: [], lane: 0, kind: "ok" }],
    branches: { main: "c0", "origin/main": "c0" },
    head: "main",
    changes: "none",
  };
  for (const c of l.setup) r = run(r, c).repo;
  return l.edited ? { ...r, changes: "edited" } : r;
};
const find = (r: Repo, id: string) => r.commits.find((c) => c.id === id)!;
const within = (r: Repo, id: string, tip: string): boolean =>
  id === tip || find(r, tip).parents.some((p) => within(r, id, p));

/** Runs one command. The words that come back are close to what Git itself says. */
export function run(r: Repo, cmd: string, staging = false): { repo: Repo; says: string } {
  const tip = r.branches[r.head],
    lane = r.head === "main" ? 0 : 1,
    no = (says: string) => ({ repo: r, says });
  const add = (parents: string[], kind: Commit["kind"], says: string) => {
    const id = `c${r.commits.length}`;
    return {
      repo: {
        ...r,
        changes: "none" as const,
        commits: [...r.commits, { id, parents, lane, kind }],
        branches: { ...r.branches, [r.head]: id },
      },
      says,
    };
  };
  if (cmd === "git add .")
    return r.changes === "edited"
      ? { repo: { ...r, changes: "staged" }, says: "1 file staged." }
      : no("Nothing new to add.");
  if (cmd === "git commit" || cmd === "bad commit") {
    if (staging && r.changes !== "staged")
      return no(
        r.changes === "edited"
          ? "Changes not staged for commit. Add them first."
          : "Nothing to commit, working tree clean.",
      );
    return add([tip], cmd === "git commit" ? "ok" : "bad", `[${r.head}] 1 file changed.`);
  }
  if (cmd === "git push") {
    if (r.branches["origin/main"] === r.branches.main) return no("Everything up-to-date.");
    if (!within(r, r.branches["origin/main"], r.branches.main))
      return no("Rejected: GitHub has a commit you threw away. Everyone else still has it too.");
    return {
      repo: { ...r, branches: { ...r.branches, "origin/main": r.branches.main } },
      says: "main -> main. It is on GitHub.",
    };
  }
  if (cmd.startsWith("git switch ")) {
    const make = cmd.includes(" -c "),
      name = cmd.split(" ").pop()!;
    if (make === name in r.branches)
      return no(make ? `A branch named ${name} already exists.` : `There is no branch named ${name}.`);
    if (name === r.head) return no(`Already on ${name}.`);
    return {
      repo: { ...r, head: name, branches: make ? { ...r.branches, [name]: tip } : r.branches },
      says: `Switched to ${make ? "a new branch" : "branch"} ${name}.`,
    };
  }
  if (cmd.startsWith("git merge ")) {
    const from = r.branches[cmd.split(" ").pop()!];
    return within(r, from, tip) ? no("Already up to date.") : add([tip, from], "ok", `Merged into ${r.head}.`);
  }
  if (cmd === "git revert HEAD")
    return find(r, tip).kind === "bad"
      ? add([tip], "undo", "Reverted. The bad change is cancelled.")
      : no("The last commit is fine. Nothing to undo.");
  if (cmd === "git reset --hard HEAD~1") {
    const back = find(r, tip).parents[0];
    return back
      ? {
          repo: { ...r, branches: { ...r.branches, [r.head]: back } },
          says: "HEAD moved back. The commit is gone, but only from your copy.",
        }
      : no("There is nothing before this.");
  }
  return no(`git: ${cmd} is not a command here.`);
}
export const target = (l: Level) => l.solution.reduce((r, c) => run(r, c, l.edited).repo, fresh(l));
/** Two repositories match when every branch holds the same history. */
const shape = (r: Repo) => {
  const s = (id: string): string => {
    const c = find(r, id);
    return `${c.kind}(${c.parents.map(s).join()})`;
  };
  return Object.keys(r.branches)
    .sort()
    .map((b) => `${b}:${s(r.branches[b])}`)
    .join("|");
};
export const solved = (l: Level, r: Repo) => shape(r) === shape(target(l));
