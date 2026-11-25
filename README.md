# IEEE CUC AGM 2026 invitation

`index.html` plays a pre-rendered, path-traced scene: a gallery wall and a door that eases ajar. Pressing the title walks through the door to the invitation card. It's plain HTML and video, with no WebGL at runtime.

- **Personalise:** `index.html?name=Yasiru` greets the guest on the card.
- **Videos:** `video/{intro,walk}-{l,p}.mp4` hold a landscape (1920×1080) and a portrait (1080×1920) cut. The page picks one at load.
- **Re-render** after changing the scene in `render.html` (the WebGL2 path tracer):
  1. Serve the repo at `http://localhost:8765`.
  2. Run `npm i playwright`.
  3. Run `node tools/render-video.mjs 256`. It needs ffmpeg on PATH. It renders frames into `frames/` (ignored by git), encodes the MP4s with a light denoise, and writes the poster JPGs.
  - It runs Chrome with ANGLE on **Vulkan**. The shader is too large for the default Direct3D backend's compiler, which drops the WebGL context.
  - It forces the discrete GPU. If the log says "Intel", the render is on the integrated GPU and will be slow.
- **Photos:** `img/` holds photos from the ieeeofcuc.com galleries (3MRC, CVBoost, DetectX).

## Audio credits
- Music: "Heroic Age" by Kevin MacLeod (incompetech.com), licensed under CC BY 4.0.
- Door creak / open SFX: synthesized with ffmpeg (original).
