// The puzzle in the arcade: three small circuits. Switch the inputs until the lamp burns.
type Op = "AND" | "OR" | "XOR" | "NOT";
/** What stands on a gate: what it asks of its wires, in one word. */
const SAYS: Record<Op, string> = { AND: "BOTH", OR: "ANY", XOR: "ONE", NOT: "FLIP" };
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
      { op: "NOT", in: ["B"], x: 136, y: 146 },
      { op: "AND", in: ["A", 0], x: 262, y: 91 },
    ],
    learnt: "BOTH is AND, FLIP is NOT.",
  },
  {
    on: { A: true, B: false, C: false },
    gates: [
      { op: "XOR", in: ["A", "B"], x: 136, y: 60 },
      { op: "AND", in: ["B", "C"], x: 136, y: 148 },
      { op: "AND", in: [0, 1], x: 268, y: 104 },
    ],
    learnt: "ONE is XOR. Computers add numbers with it.",
  },
  {
    on: { A: true, B: true, C: false },
    gates: [
      { op: "OR", in: ["A", "B"], x: 104, y: 74 },
      { op: "NOT", in: [0], x: 208, y: 74 },
      { op: "XOR", in: ["A", "C"], x: 208, y: 150 },
      { op: "AND", in: [1, 2], x: 306, y: 104 },
    ],
    learnt: "ANY is OR. Every chip is made of these four.",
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
  const WIDE = 70,
    top = (names: string[], i: string) => 36 + names.indexOf(i) * (128 / (names.length - 1));
  const draw = () => {
    const c = CIRCUITS[n],
      names = Object.keys(c.on),
      out = flow(c, on),
      lit = out.at(-1)!,
      at = (i: string | number): [number, number, boolean] =>
        typeof i === "number" ? [c.gates[i].x + WIDE, c.gates[i].y, out[i]] : [44, top(names, i), on[i]],
      // a dark edge under every wire shows which one crosses over the other
      wire = ([x, y, v]: [number, number, boolean], tx: number, ty: number, bend: number) => {
        const d = `M${x} ${y}H${bend}V${ty}H${tx}`;
        return `<path class="edge" d="${d}"/><path class="wire" d="${d}"/>${v ? `<path class="wire on" d="${d}"/>` : ""}`;
      },
      last = c.gates.at(-1)!,
      wires: [boolean, string][] = [];
    let s = "";
    for (const g of c.gates)
      g.in.forEach((i, k) => {
        const p = at(i),
          ty = g.y + (g.in.length > 1 ? (k ? 10 : -10) : 0);
        wires.push([p[2], wire(p, g.x, ty, g.x - 10 - k * 9)]);
      });
    wires.push([lit, wire(at(c.gates.length - 1), 400, last.y, 390)]);
    s += wires
      .sort((a, b) => +a[0] - +b[0]) // the live ones on top
      .map((w) => w[1])
      .join("");
    for (const [k, g] of c.gates.entries()) {
      s += `<g class="gate ${out[k] ? "on" : ""}"><rect x="${g.x}" y="${g.y - 21}" width="${WIDE}" height="42"/><text x="${g.x + WIDE / 2 + 4}" y="${g.y + 8}">${SAYS[g.op]}</text>`;
      g.in.forEach((i, j) => {
        const y = g.y + (g.in.length > 1 ? (j ? 10 : -10) : 0);
        s += `<path class="plug ${at(i)[2] ? "on" : ""}" d="M${g.x - 5} ${y - 5}h10v10h-10z"/>`;
      });
      s += `<path class="plug ${out[k] ? "on" : ""}" d="M${g.x + WIDE - 5} ${g.y - 5}h10v10h-10z"/></g>`;
    }
    // the lamp, with light around it once it burns
    const y = last.y;
    s += `<g class="lamp ${lit ? "on" : ""}"><path class="glow" d="M376 ${y - 40}h12v-12h12v-10h32v10h12v12h12v78h-12v12h-12v10h-32v-10h-12v-12h-12z"/><path class="glass" d="M400 ${y - 22}h32v40h-32z"/><path class="iron" d="M412 ${y - 38}h8v6h8v6h8v5h-40v-5h8v-6h8zM396 ${y + 18}h40v6h-6v8h-28v-8h-6z"/><path class="fire" d="M412 ${y - 8}h2v-6h4v4h2v6h2v12h-12v-12h2z"/></g>`;
    $("[data-wires]").innerHTML = `<svg viewBox="0 0 460 200" role="img" aria-label="${c.gates
      .map(
        (g, k) =>
          `${SAYS[g.op]} of ${g.in.map((i) => (typeof i === "number" ? `part ${i + 1}` : i)).join(" and ")} is ${out[k] ? "on" : "off"}`,
      )
      .join(". ")}. The lamp is ${lit ? "on" : "off"}.">${s}</svg>`;
    const count = $("[data-count]");
    count.setAttribute("aria-label", `Lamp ${n + 1} of ${CIRCUITS.length}`);
    count.replaceChildren(
      ...CIRCUITS.map((_, i) =>
        Object.assign(document.createElement("i"), { className: i < n || (i === n && lit) ? "on" : "" }),
      ),
    );
    box.toggleAttribute("data-lit", lit);
    return lit;
  };
  const start = () => {
    const c = CIRCUITS[n];
    on = { ...c.on };
    draw();
    $("[data-says]").textContent = "";
    $("[data-switches]").replaceChildren(
      ...Object.keys(on).map((k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", `Switch ${k}`);
        b.style.top = `${top(Object.keys(on), k) / 2}%`; // on its wire, in a picture 200 high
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
