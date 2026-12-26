// The headline hangs on a notice board that stands in the valley. Leaving the first screen burns it, from the pointer outwards.
import { hash } from "./paint";
const FRAMES = 22,
  SECONDS = 1.2,
  TOUCH = { upright: [0.3, 0.4], sideways: [0.12, 0.35] }; // on touch screens the fire follows the finger: where it starts and how long it takes, in screen heights

export function startNotice() {
  const board = document.querySelector<HTMLElement>(".board")!,
    sheet = board.querySelector<HTMLElement>(".sheet")!,
    fire = board.querySelector("canvas")!,
    pen = fire.getContext("2d")!;
  let px = 3,
    art = 3,
    box = { x: 0, y: 0, w: 0, h: 0 },
    high = 0,
    linked = false,
    k = 0,
    clock = 0,
    cols = 0,
    rows = 0,
    shown = -1,
    stand = false,
    url = "",
    making = false,
    ready = false,
    heat = new Float32Array(0);
  const mouse = { x: -1, y: -1 };
  addEventListener(
    "pointermove",
    (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    },
    { passive: true },
  );
  sheet.addEventListener("focusin", () => {
    if (k > 0) scrollTo({ top: 0 });
  }); // the button is still there for the keyboard: bring the board back

  // px: how big one burning square is, in CSS px (on sharp phones two art px, so the masks stay small); art: one art px
  /** When each square catches fire, and a strip of masks for the sheet, one for each step. */
  const make = async () => {
    making = true;
    const b = board.getBoundingClientRect(),
      inside = mouse.x > b.left && mouse.x < b.right && mouse.y > b.top && mouse.y < b.bottom,
      fx = (inside ? mouse.x - b.left : b.width * 0.7) / px,
      fy = (inside ? mouse.y - b.top : b.height) / px;
    const far = Math.max(...[0, cols].flatMap((x) => [0, rows].map((y) => Math.hypot(x - fx, y - fy)))),
      soft = (x: number, y: number, s: number) => {
        const i = Math.floor(x / s),
          j = Math.floor(y / s),
          u = x / s - i,
          v = y / s - j,
          at = (a: number, c: number) => hash((i + a) * 57 + (j + c) * 131 + s);
        return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
      };
    const solid = [...sheet.querySelectorAll(stand ? ".cap, .page" : "h1, .rest")].map((e) => {
        const q = e.getBoundingClientRect();
        return [q.left - b.left, q.top - b.top, q.right - b.left, q.bottom - b.top].map((v) => v / px);
      }),
      wood = (x: number, y: number) => solid.some((q) => x >= q[0] - 0.5 && y >= q[1] - 0.5 && x < q[2] && y < q[3]);
    heat = new Float32Array(cols * rows);
    const strip = Object.assign(document.createElement("canvas"), { width: cols, height: rows * (FRAMES + 1) }),
      g = strip.getContext("2d")!,
      img = g.createImageData(cols, strip.height);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const t = (heat[y * cols + x] =
          0.04 + 0.66 * (Math.hypot(x - fx, y - fy) / far) + 0.2 * soft(x, y, 17) + 0.1 * soft(x, y, 5));
        for (let f = 0; f <= FRAMES; f++) if (t > f / FRAMES) img.data[((f * rows + y) * cols + x) * 4 + 3] = 255;
        if (!wood(x, y)) heat[y * cols + x] = 9;
      }
    g.putImageData(img, 0, 0);
    const blob = await new Promise<Blob | null>((ok) => strip.toBlob(ok));
    if (blob) {
      URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      const pre = new Image();
      pre.src = url;
      await pre.decode().catch(() => {});
      sheet.style.maskImage = `url(${url})`;
      sheet.style.maskSize = `${cols * px}px ${rows * (FRAMES + 1) * px}px`;
    }
    ready = true;
    making = false;
  };
  const paint = (f: number, cursed: boolean) => {
    shown = f;
    board.toggleAttribute("data-gone", f === FRAMES);
    if (f === 0) {
      sheet.style.maskImage = "";
      ready = false;
    } else sheet.style.maskPosition = `0 ${-f * rows * px}px`;
    fire.hidden = !f || f === FRAMES;
    pen.clearRect(0, 0, cols, rows);
    if (!f || f === FRAMES) return;
    const g = f / FRAMES,
      tones = cursed ? ["#ffe9d8", "#ff5a48", "#a01828"] : ["#f4fffd", "#5af0f5", "#1f7f92"];
    for (let i = 0; i < heat.length; i++) {
      const d = heat[i] - g + (hash(i + f) - 0.5) * 0.03;
      if (d > 0.13 || d < -0.05) continue;
      pen.fillStyle = d < 0.012 ? tones[0] : d < 0.035 ? tones[1] : d < 0.055 ? tones[2] : "#140d18";
      if (d < 0.055 || hash(i * 3) > d * 6) pen.fillRect(i % cols, Math.floor(i / cols), 1, 1);
    }
  };
  const target = () => {
    const [from, long] = stand ? TOUCH.sideways : TOUCH.upright;
    return linked ? Math.max(0, Math.min(1, (scrollY / high - from) / long)) * FRAMES : scrollY > 40 ? FRAMES : 0;
  };
  return {
    /** Measures the board and stands it on the ground. Tall screens keep it in the page, without posts. Art px, `ground` where buildings stand. */
    layout(size: number, ground: number, narrow: boolean) {
      px = size < 2 ? size * 2 : size;
      art = size;
      stand = !narrow;
      board.toggleAttribute("data-stand", stand);
      board.style.transform = "";
      const h = board.offsetHeight,
        vh = innerHeight;
      if (stand)
        board.style.setProperty(
          "--top",
          `${Math.round(Math.max(70, Math.min((vh - h) / 2 + 24, (ground - 40) * art - h)))}px`,
        );
      const b = board.getBoundingClientRect();
      box = { x: b.left / art, y: b.top / art, w: b.width / art, h: b.height / art };
      high = vh;
      linked = narrow || matchMedia("(pointer: coarse)").matches;
      const c = Math.ceil(b.width / px),
        r = Math.ceil(b.height / px);
      if (c === cols && r === rows) return b.right; // only the address bar moved: leave the fire alone
      cols = c;
      rows = r;
      fire.width = cols;
      fire.height = rows;
      fire.style.width = `${cols * px}px`;
      fire.style.height = `${rows * px}px`;
      k = target() > FRAMES / 2 ? FRAMES : 0;
      ready = false;
      paint(k, false);
      return b.right;
    },
    /** Moves the board with the valley and burns or restores it. Says where its posts are, and whether they are burnt. */
    step(dt: number, cam: number, cursed: boolean) {
      clock += dt;
      const goal = target();
      if (goal !== k && !ready && !making) make();
      if (ready && goal !== k) k += Math.sign(goal - k) * Math.min(Math.abs(goal - k), (dt / SECONDS) * FRAMES);
      const f = Math.ceil(k);
      if (f !== shown) paint(f, cursed);
      if (stand && shown < FRAMES) board.style.transform = `translateX(${-cam * art}px)`;
      return stand ? { x: box.x, y: box.y, w: box.w, h: box.h, burnt: k > FRAMES * 0.5, frame: shown } : null;
    },
  };
}
