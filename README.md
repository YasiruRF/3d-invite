# IEEE CUC AGM 2026 invitation

`index.html` renders the scene live with three.js: a gallery wall and a door that eases ajar. Pressing the title walks through the door into a memory-wall room, then the invitation card. It is drawn at the device's native resolution, so it stays sharp on any screen.

The lighting is path-traced once, offline, into lightmaps (`lm/`), so the page gets path-traced soft shadows and bounce light at the cost of plain rasterisation. A planar reflection on the floor and bloom on the fairy lights are live.

- **Personalise:** `index.html?name=Yasiru` greets the guest on the card.
- **Scene:** `scene.js` holds the layout (rooms, door, photos, bulbs, lightmap regions), shared by the page and the baker.
- **Fallback:** without WebGL2, or if three.js (jsDelivr CDN) or the lightmaps fail to load, the page shows `door.jpg` and the title still opens the card.
- **Re-bake** after changing the scene or lighting:
  1. Run `npm i --no-save playwright`.
  2. Run `node tools/bake.mjs 4096` (samples per texel; 512 is enough for a quick look). It serves the repo itself, path-traces `tools/bake.html` on the GPU at each door angle in `KEYS`, and writes `lm/lm-<n>.webp`. About 6 minutes per key on a laptop RTX 3050.
  - It runs Chrome with ANGLE on **Vulkan**. The path tracer is too large for the Direct3D shader compiler on Windows.
  - If the log's GPU line says "Intel" or "SwiftShader", the bake is not on the discrete GPU and will be very slow.
- **Photos:** `img/` holds photos from the ieeeofcuc.com galleries (3MRC, CVBoost, DetectX).
