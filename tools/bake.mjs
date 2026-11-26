// Bakes the lightmaps: node tools/bake.mjs [spp=2048]
// Serves the repo on a local port, runs tools/bake.html in Chrome on the GPU, writes lm/lm-<key>.webp.
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KEYS, lmFile } from "../scene.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const spp = +(process.argv[2] || 2048);
const types = { ".html": "text/html", ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png" };

const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));

// ANGLE on Vulkan: the path tracer is too large for the Direct3D shader compiler on Windows.
const browser = await chromium.launch({
  executablePath: process.env.EXE,
  args: ["--use-angle=vulkan", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu", "--disable-gpu-watchdog"],
});
try {
  fs.mkdirSync(path.join(root, "lm"), { recursive: true });
  // a fresh page (and GL context) per key: some drivers leak GPU memory over long runs
  const CHUNK = 512, chunks = Math.max(1, Math.round(spp / CHUNK));
  const port = server.address().port;
  const fresh = async () => {
    const page = await browser.newPage();
    page.on("console", (m) => { if (!m.text().includes("GL Driver")) console.log(m.text()); });
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto(`http://127.0.0.1:${port}/tools/bake.html`);
    await page.waitForFunction(() => window.bakerReady, null, { timeout: 60000 });
    return page;
  };
  for (let k = 0; k < KEYS.length; k++) {
    const t = Date.now();
    let sum = null;
    for (let c = 0; c < chunks; c++) {
      // a fresh page (and GL context) per chunk; a lost context or an all-black result is retried once
      for (let attempt = 0; ; attempt++) {
        const page = await fresh();
        if (!k && !c && !attempt) console.log("GPU:", await page.evaluate(() => window.gpu));
        try {
          const b64 = await page.evaluate(([k, n, c]) => window.bake(k, n, c), [k, Math.min(CHUNK, spp), c]);
          const buf = Buffer.from(b64, "base64"), f = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
          if (!f.some((v) => v > 0)) throw new Error("all-black result");
          if (!sum) sum = new Float32Array(f.length);
          for (let i = 0; i < f.length; i++) sum[i] += f[i] / chunks;
          break;
        } catch (e) {
          if (attempt) throw e;
          console.log(`key ${k} chunk ${c}: ${e.message}, retrying`);
        } finally {
          await page.close();
        }
      }
      process.stdout.write(`key ${k}: ${(c + 1) * Math.min(CHUNK, spp)} spp\r`);
    }
    const page = await fresh();
    const { data, stats } = await page.evaluate((b) => window.encodeLM(b), Buffer.from(sum.buffer).toString("base64"));
    await page.close();
    const out = path.join(root, lmFile(k));
    fs.writeFileSync(out, Buffer.from(data.split(",")[1], "base64"));
    console.log(`${lmFile(k)} (door ${KEYS[k]} rad): ${((Date.now() - t) / 1000).toFixed(0)}s, ${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${stats}`);
  }
} catch (e) {
  console.error("bake failed:", e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
