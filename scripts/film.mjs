// Makes public/video/film.mp4: the game plays its film one frame at a time, and every frame is kept, so nothing is ever dropped.
// Needs the dev server, Chrome and ffmpeg: node scripts/film.mjs [address] [--stills 3,20,38 <folder>]
import { execFile, execFileSync, spawn } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const FPS = 60,
  END = 64.8, // FILM.end in src/story/city/film.ts
  W = 1920,
  H = 804, // as wide as in a cinema
  args = process.argv.slice(2),
  url = args[0]?.startsWith("http") ? args[0] : "http://localhost:4321",
  at = args.indexOf("--stills"),
  stills = at < 0 ? null : args[at + 1].split(",").map(Number),
  out = "public/video";
/** A browser with the film at its start; what it returns moves the film on by one frame, and photographs it if asked. */
const studio = async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
    args: ["--enable-gpu", "--use-angle=gl-egl", "--ignore-gpu-blocklist"],
  });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); // 480 × 270 art pixels
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.routeWebSocket(/./, () => {}); // the dev server may not reload the page in the middle of the film
  // the page's clock moves only when it is told to
  await p.addInitScript(() => {
    let now = 0,
      queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (f) => queue.push(f);
    Date.prototype.toLocaleDateString = () => "What’s on"; // no month on the big board: the film stays for a year
    window.__tick = (ms) => {
      now += ms;
      const q = queue;
      queue = [];
      for (const f of q) f(now);
    };
  });
  await p.goto(`${url}/city?film&hour=${process.env.HOUR ?? 18.8}&season=winter&festival=none`);
  for (let i = 0; i < 400 && !(await p.evaluate(() => !!window.__city)); i++) {
    await p.evaluate(() => window.__tick(16));
    await p.waitForTimeout(50);
  }
  await p.evaluate(
    async ([W, H]) => {
      const { Art, hash } = await import("/src/story/paint.ts"),
        { FILM } = await import("/src/story/city/film.ts");
      await document.fonts.load('40px "Jersey 10"', "A");
      const c = document.querySelector("#city"),
        layer = (w, h) => {
          const e = Object.assign(document.createElement("canvas"), { width: w, height: h }),
            g = e.getContext("2d", { alpha: false });
          return [e, g];
        },
        [big, bg] = layer(3840, 2160), // every art pixel 8 wide, so a slow zoom stays sharp
        [d, g] = layer(W, H),
        [soft, sg] = layer(640, 268),
        [flat, fg] = layer(480, 201);
      bg.imageSmoothingEnabled = fg.imageSmoothingEnabled = false;
      g.imageSmoothingQuality = "high";
      const paint = (a) => {
        const im = new ImageData(480, 201);
        for (let i = 0; i < a.d.length; i += 4)
          if (a.d[i + 3]) im.data.set([a.d[i], a.d[i + 1], a.d[i + 2], 255], i);
          else im.data.set([13, 11, 21, 255], i);
        fg.putImageData(im, 0, 0);
        g.imageSmoothingEnabled = false;
        g.drawImage(flat, 0, 0, W, H);
        g.imageSmoothingEnabled = true;
      };
      /** The laptop: a program that is refused, and then given everything. */
      const screen = (t) => {
        const a = new Art(480, 201),
          dim = "#8d86ab",
          ask = "sudo ./wake --trust",
          n = Math.max(0, Math.min(ask.length, Math.floor((t - 1.6) * 16))),
          sent = t > 3.1;
        a.rect(0, 0, 480, 201, "#15122a");
        a.rect(0, 0, 480, 17, "#231f3e");
        a.text("devsphere", 12, 0, 16, dim);
        a.text("$ ./wake", 24, 28, 28, "#fbf4e6");
        a.text("stopped: nobody has signed this program", 24, 60, 28, "#e0607c");
        a.text(`$ ${ask.slice(0, n)}${sent || Math.floor(t * 5) % 2 ? "" : "_"}`, 24, 100, 28, "#fbf4e6");
        if (sent)
          for (let k = 0; k < (t - 3.1) * 1000; k++) {
            const w = "memorynullsudo<>=#0;";
            a.text(
              w[Math.floor(hash(k * 3.1) * w.length)],
              hash(k) * 480,
              128 - hash(k * 7) * (t - 3.1) * 460 + hash(k * 5) * 70,
              24,
              ["#fbf4e6", "#e0607c", "#ff9fb8"][k % 3],
            );
          }
        return a;
      };
      const title = (t) => {
        const a = new Art(480, 201);
        if (t < 0.12) return a;
        a.text("THE LAST BACKUP", 240, 62, 72, "#fbf4e6", true);
        const w = "memorynullsudo<>=#0;";
        for (let k = 0; k < 160 * Math.max(0, 1 - (t - 0.12) / 0.9); k++)
          // it settles out of the letters
          a.text(
            w[Math.floor(hash(k + Math.floor(t * 15)) * w.length)],
            30 + hash(k * 3) * 420,
            56 + hash(k * 9) * 74,
            24,
            k % 4 ? "#0d0b15" : "#ff9fb8",
          );
        return a;
      };
      window.__city.begin();
      let sec = 0;
      window.__shot = (ms, keep) => {
        window.__tick(ms);
        sec += ms / 1000;
        if (!keep) return "";
        if (sec >= FILM.screen && sec < FILM.blast) paint(screen(sec - FILM.screen));
        else if (sec >= FILM.title) paint(title(sec - FILM.title));
        else {
          const { x, zoom, look, shake } = window.__city.state().cam,
            w = 3840 / zoom,
            h = (w * H) / W,
            // the engine draws on whole pixels; the rest of every movement is made here, so the camera glides
            rest = (x - 240 - Math.round(x - 240)) * 8,
            sway = (a, b) => (Math.sin(sec * a) + Math.sin(sec * b + 1.7)) * shake * 9;
          bg.drawImage(c, 0, 0, 3840, 2160);
          g.drawImage(
            big,
            Math.max(0, Math.min(3840 - w, (3840 - w) / 2 + rest + sway(23, 37))),
            Math.max(0, Math.min(2160 - h, look * 8 - h / 2 + sway(29, 41))),
            w,
            h,
            0,
            0,
            W,
            H,
          );
          // lamps and snow glow a little, as they do through a lens
          g.globalCompositeOperation = "screen";
          g.globalAlpha = 0.16;
          sg.filter = "contrast(2) brightness(0.6) blur(5px)";
          sg.drawImage(d, 0, 0, 640, 268);
          g.drawImage(soft, 0, 0, W, H);
          g.globalCompositeOperation = "source-over";
          // after the blast the picture is white for a moment
          const burst = [
            [FILM.blast, 0.35],
            [FILM.light, 0.6],
          ].reduce((v, [t, l]) => (sec >= t ? Math.max(v, 1 - (sec - t) / l) : v), 0);
          g.globalAlpha = burst * 0.8;
          g.fillStyle = "#fff4f6";
          g.fillRect(0, 0, W, H);
          g.globalAlpha = 1;
        }
        return d.toDataURL("image/png").slice(22);
      };
    },
    [W, H],
  );
  const shot = async (keep = true) =>
    Buffer.from(await p.evaluate(([ms, k]) => window.__shot(ms, k), [1000 / FPS, keep]), "base64");
  return { shot, close: () => b.close() };
};

if (stills) {
  const { shot, close } = await studio();
  for (let i = 0; i <= Math.max(...stills) * FPS; i++) {
    const s = stills.find((t) => Math.round(t * FPS) === i),
      png = await shot(s !== undefined);
    if (s !== undefined) writeFileSync(join(args[at + 2], `still${s}.png`), png);
  }
  await close();
} else {
  const tmp = mkdtempSync(join(tmpdir(), "film-")),
    cuts = [0, 15.6, 32.5, 47.6, END]; // four at once, each from one shot's beginning to another's
  const reel = async (n) => {
    const file = join(tmp, `${n}.mkv`),
      [from, to] = [cuts[n], cuts[n + 1]].map((t) => Math.round(t * FPS)),
      { shot, close } = await studio(),
      ff = spawn(
        "ffmpeg",
        `-v error -y -f image2pipe -framerate ${FPS} -c:v png -i - -c:v libx264rgb -qp 0 -preset ultrafast ${file}`.split(
          " ",
        ),
        { stdio: ["pipe", "inherit", "inherit"] },
      ),
      ended = new Promise((ok, no) => ff.on("exit", (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())));
    for (let i = 0; i < to; i++) {
      const png = await shot(i >= from);
      if (i >= from && !ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % 300 === 0) console.log(`part ${n}: ${i / FPS}s`, Math.round(performance.now() / 1000));
    }
    ff.stdin.end();
    await ended;
    await close();
    return `file '${file}'`;
  };
  const list = join(tmp, "list.txt");
  writeFileSync(list, (await Promise.all([0, 1, 2, 3].map(reel))).join("\n"));
  mkdirSync(out, { recursive: true });
  // The large picture twice: AV1 needs a quarter less, H.264 plays everywhere. A light one for phones and slow lines.
  // The colours are named in the file: a player that has to guess them shows them pale.
  const h264 = "-c:v libx264 -preset slower -tune animation -g 120",
    av1 = "-c:v libsvtav1 -preset 6 -g 240 -svtav1-params tune=0:lp=5",
    encode = promisify(execFile);
  await Promise.all(
    [
      ["film", 1920, "yuv420p", `${h264} -crf 33`],
      ["film-av1", 1920, "yuv420p10le", `${av1} -crf 57`], // from 60 on, people who walk leave a smear
      ["film-small", 1280, "yuv420p", `-r 30 ${h264} -crf 32`],
    ].map(([name, wide, pix, how]) =>
      encode("ffmpeg", [
        ..."-v error -y -f concat -safe 0 -i".split(" "),
        list,
        ...`-i public/sounds/story/film.m4a -t ${END} -vf`.split(" "),
        `scale=${wide}:-2:flags=area:in_range=pc:out_range=tv:out_color_matrix=bt709,fade=in:0:${FPS},fade=out:st=${END - 0.8}:d=0.8,format=${pix}`,
        ...how.split(" "),
        ..."-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a copy -movflags +faststart".split(
          " ",
        ),
        `${out}/${name}.mp4`,
      ]),
    ),
  );
  execFileSync(
    "ffmpeg",
    `-v error -y -ss 12 -i ${out}/film.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 ${out}/film.jpg`.split(" "),
  );
  rmSync(tmp, { recursive: true });
}
