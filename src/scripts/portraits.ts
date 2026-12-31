// Each pixel portrait also exists in letters; pointing at a person shows it (team.css).
import { SHAPES } from "../story/letters";

const MARKS = " '-;+*LYPF#MW",
  words = "DEVSPHERE",
  CW = 6,
  CH = 9; // one letter; it stands for 2 x 3 px of the portrait

function print(img: HTMLImageElement) {
  const w = img.naturalWidth,
    h = img.naturalHeight,
    small = document.createElement("canvas"),
    out = document.createElement("canvas"),
    s = small.getContext("2d", { willReadFrequently: true })!;
  small.width = w;
  small.height = h;
  s.drawImage(img, 0, 0);
  const d = s.getImageData(0, 0, w, h).data;
  out.width = (w / 2) * CW;
  out.height = (h / 3) * CH;
  out.setAttribute("aria-hidden", "true");
  const g = out.getContext("2d")!;
  for (let y = 0; y < h / 3; y++)
    for (let x = 0; x < w / 2; x++) {
      const c = [0, 0, 0];
      let n = 0;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 2; i++) {
          const k = ((y * 3 + j) * w + x * 2 + i) * 4;
          if (d[k + 3] < 128) continue;
          n++;
          for (let q = 0; q < 3; q++) c[q] += d[k + q];
        }
      if (n < 3) continue;
      const v = (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1) / n / 255,
        mark = v < 0.16 ? words[(x + y * 4) % words.length] : MARKS[Math.min(12, 1 + Math.floor(v * 13))],
        lift = v < 0.16 ? 95 : 45; // dark hair stays visible as letters
      g.fillStyle = `rgb(${c.map((q) => Math.round((q / n) * 0.42))})`;
      g.fillRect(x * CW, y * CH, CW, CH);
      g.fillStyle = `rgb(${c.map((q) => Math.min(255, Math.round((q / n) * 1.15 + lift)))})`;
      [...SHAPES[mark]].forEach((row, j) => {
        for (let i = 0; i < 5; i++) if (parseInt(row, 32) & (16 >> i)) g.fillRect(x * CW + i, y * CH + j + 1, 1, 1);
      });
    }
  img.after(out);
}
for (const img of document.querySelectorAll<HTMLImageElement>(".person img"))
  if (img.complete && img.naturalWidth) print(img);
  else img.addEventListener("load", () => print(img), { once: true });
