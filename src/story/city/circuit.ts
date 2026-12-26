// The puzzle in the arcade: three small circuits. Switch the inputs until the lamp burns.
type Op = "AND" | "OR" | "XOR" | "NOT";
/** `in`: letters are switches, numbers are earlier gates. The last gate feeds the lamp. */
export type Circuit = {
  on: Record<string, boolean>;
  gates: { op: Op; in: (string | number)[]; x: number; y: number }[];
  learnt: string;
};
export const CIRCUITS: Circuit[] = [
  {
    on: { A: false, B: true },
    gates: [
      { op: "NOT", in: ["B"], x: 150, y: 130 },
      { op: "AND", in: ["A", 0], x: 280, y: 85 },
    ],
    learnt: "AND wants both. NOT turns it round.",
  },
  {
    on: { A: true, B: false, C: false },
    gates: [
      { op: "XOR", in: ["A", "B"], x: 150, y: 65 },
      { op: "AND", in: ["B", "C"], x: 150, y: 150 },
      { op: "AND", in: [0, 1], x: 280, y: 105 },
    ],
    learnt: "XOR is on when the two are different. Computers add numbers with it.",
  },
  {
    on: { A: true, B: true, C: false },
    gates: [
      { op: "OR", in: ["A", "B"], x: 120, y: 65 },
      { op: "NOT", in: [0], x: 215, y: 65 },
      { op: "XOR", in: ["A", "C"], x: 215, y: 150 },
      { op: "AND", in: [1, 2], x: 310, y: 105 },
    ],
    learnt: "Every chip is made of these few parts. A phone has billions of them.",
  },
];
/** What every gate gives, in order. */
export function flow(c: Circuit, on: Record<string, boolean>): boolean[] {
  const out: boolean[] = [];
  for (const g of c.gates) {
    const [a, b] = g.in.map((i) => (typeof i === "number" ? out[i] : on[i]));
    out.push(g.op === "NOT" ? !a : g.op === "AND" ? a && b : g.op === "OR" ? a || b : a !== b);
  }
  return out;
}

export function startCircuit(box: HTMLDialogElement, did: (what: "switch" | "lamp" | "won") => void) {
  const $ = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
  let n = 0,
    on = { ...CIRCUITS[0].on },
    timer = 0;
  const draw = () => {
    const c = CIRCUITS[n],
      names = Object.keys(c.on),
      out = flow(c, on),
      lit = out.at(-1)!,
      at = (i: string | number): [number, number, boolean] =>
        typeof i === "number"
          ? [c.gates[i].x + 56, c.gates[i].y, out[i]]
          : [34, 45 + names.indexOf(i) * (130 / (names.length - 1)), on[i]],
      wire = ([x, y, v]: [number, number, boolean], tx: number, ty: number, bend: number) =>
        `<path class="${v ? "on" : ""}" d="M${x} ${y}H${bend}V${ty}H${tx}"/>`,
      last = c.gates.at(-1)!;
    let s = "";
    for (const g of c.gates)
      g.in.forEach((i, k) => {
        const p = at(i),
          ty = g.y + (g.in.length > 1 ? (k ? 9 : -9) : 0);
        s += wire(p, g.x, ty, g.x - 14 - k * 10 - (typeof i === "string" ? names.indexOf(i) * 6 : 0));
      });
    s += wire(at(c.gates.length - 1), 400, last.y, 380);
    for (const [k, g] of c.gates.entries())
      s += `<rect class="${out[k] ? "on" : ""}" x="${g.x}" y="${g.y - 17}" width="56" height="34"/><text x="${g.x + 28}" y="${g.y + 7}">${g.op}</text>`;
    for (const i of names) {
      const [, y, v] = at(i);
      s += `<rect class="${v ? "on" : ""}" x="8" y="${y - 13}" width="26" height="26"/><text x="21" y="${y + 7}">${i}</text>`;
    }
    s += `<rect class="lamp ${lit ? "on" : ""}" x="400" y="${last.y - 20}" width="40" height="40"/>`;
    $("[data-wires]").innerHTML = `<svg viewBox="0 0 448 200" role="img" aria-label="${c.gates
      .map(
        (g, k) =>
          `${g.op} of ${g.in.map((i) => (typeof i === "number" ? `gate ${i + 1}` : i)).join(" and ")} is ${out[k] ? "on" : "off"}`,
      )
      .join(". ")}. The lamp is ${lit ? "on" : "off"}.">${s}</svg>`;
    $("[data-count]").textContent = `${n + 1} of ${CIRCUITS.length}`;
    return lit;
  };
  const start = () => {
    const c = CIRCUITS[n];
    on = { ...c.on };
    draw();
    $("[data-says]").textContent = "Switch the inputs until the lamp is lit.";
    $("[data-switches]").replaceChildren(
      ...Object.keys(on).map((k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = k;
        b.setAttribute("aria-pressed", String(on[k]));
        b.onclick = () => {
          if (timer) return;
          on[k] = !on[k];
          b.setAttribute("aria-pressed", String(on[k]));
          if (!draw()) return did("switch");
          did("lamp");
          $("[data-says]").textContent = c.learnt;
          timer = window.setTimeout(() => {
            timer = 0;
            n = (n + 1) % CIRCUITS.length;
            start();
            if (!n) {
              box.close();
              did("won");
            } else $("[data-switches] button").focus();
          }, 2600); // time to read what was learnt
        };
        return b;
      }),
    );
  };
  start();
}
