// Renders the intro and walk-through clips from render.html on the GPU and encodes them with ffmpeg.
// Usage: serve the repo at http://localhost:8765, `npm i playwright`, then
//   node tools/render-video.mjs [spp]        env: ONLY=l|p (one orientation), MAXF=n (test n frames), EXE=chrome path
// Resumable: existing frames in frames/ are skipped. Output: video/{intro,walk}-{l,p}.mp4 + poster jpgs.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const SPP = +(process.argv[2] || 128), FPS = 30, BASE = process.env.BASE || "http://localhost:8765";
const ROOT = process.env.ROOT || ".", OUT = `${ROOT}/video`, FR = `${ROOT}/frames`;
// walk-through is longer on portrait: the camera holds on the memory wall before the card appears
const CLIPS = { intro: { l: 3.0, p: 3.0 }, walk: { l: 3.4, p: 4.9 } };
const SIZES = { l: [1920, 1080], p: [1080, 1920] };
const MAXF = +process.env.MAXF || Infinity;
const ff = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...a]);

fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.EXE,
  args: ["--use-angle=vulkan", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"],
});
for (const [o, [w, h]] of Object.entries(SIZES)) {
  if (process.env.ONLY && process.env.ONLY !== o) continue;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  await p.goto(`${BASE}/render.html?render&spp=${SPP}`);
  await p.evaluate(() => window.picsReady);
  console.log(o, "GPU:", await p.evaluate(() => {
    const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info");
    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown";
  }));
  for (const [clip, d] of Object.entries(CLIPS)) {
    const dur = d[o], dir = `${FR}/${o}-${clip}`, N = Math.round(dur * FPS);
    fs.mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    for (let i = 0; i <= Math.min(N, MAXF - 1); i++) {
      const f = `${dir}/${String(i).padStart(4, "0")}.png`;
      if (fs.existsSync(f)) continue;
      await p.evaluate(([c, t]) => window.renderAt(c, t), [clip, i / FPS]);
      await p.screenshot({ path: f });
      if (i % 15 === 0) console.log(o, clip, `${i}/${N}`, `${((Date.now() - t0) / (i + 1) / 1000).toFixed(2)}s/frame`);
    }
    if (MAXF !== Infinity) continue;
    ff("-framerate", String(FPS), "-i", `${dir}/%04d.png`, // strong denoise: path-tracing grain is what bloats the files. Portrait ships at 720x1280 (phones).
      "-vf", o === "p" ? "hqdn3d=6:4:14:14,scale=720:1280:flags=lanczos" : "hqdn3d=6:4:14:14",
      "-c:v", "libx264", "-preset", "slow", "-crf", o === "p" ? "25" : "27",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${OUT}/${clip}-${o}.mp4`);
    // posters: first intro frame (before autoplay), last frame of each clip (held / reduced-motion)
    const last = `${dir}/${String(N).padStart(4, "0")}.png`;
    if (clip === "intro") ff("-i", `${dir}/0000.png`, "-q:v", "3", `${OUT}/intro-${o}-first.jpg`);
    ff("-i", last, "-q:v", "3", `${OUT}/${clip}-${o}-last.jpg`);
  }
  await p.close();
}
await b.close();
