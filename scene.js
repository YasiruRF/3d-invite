// Scene layout shared by the live page (index.html) and the lightmap baker (tools/bake.html).
// Units are metres. The doorway sits at the origin in the z=0 wall; room 1 is z>0, room 2 is z<0.

export const HW = 0.5, HH = 2.1, FW = 0.58, FH = 2.18, FD = 0.07; // doorway / frame half-width, height
export const BZ = -4.5, SX = 3.2, CY = 3;                          // room 2: memory wall z, side walls x, ceiling y
export const BR = 0.014;                                            // fairy-light bulb radius
export const WALLP = [[-1.95, 1.42], [-1.2, 1.42], [1.2, 1.42], [1.95, 1.42]]; // framed photos in room 1
export const PH = [0.31, 0.21];                                     // their half size

// Photo atlas order: 0-3 framed in room 1 (far left .. far right), 4-27 the memory wall.
export const PICS = ["detectx", "3mrc", "cvboost-team", "cvboost",
  "3mrc-2", "cvboost-5", "detectx-4", "3mrc-5", "cvboost-2", "detectx-2", "cvboost-6", "3mrc-3", "detectx-5", "cvboost-7", "3mrc-6", "detectx-6",
  "cvboost-3", "3mrc-7", "detectx-3", "cvboost-8", "3mrc-4", "detectx-7", "cvboost-9", "3mrc-8", "detectx-8", "cvboost-4", "detectx-9", "cvboost-10",
];
export const NM = 24, NB = 54; // memory-wall prints, bulbs (40 on the wall, 14 on the back of the door)

// Deterministic scatter: the bake and the page must agree exactly.
let seed = 11;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const jit = (a) => (rand() * 2 - 1) * a;

// memory-wall prints: memP = (x, y, z, rotation), memS = (half w, half h, border, atlas index)
export const memP = [], memS = [];
{
  const cols = [-2.4, -1.45, -0.5, 0.5, 1.45, 2.4], rows = [2.35, 1.6, 0.9], slots = [];
  for (const y of rows) for (const x of cols) slots.push([x, y]);
  for (let i = 0; i < 6; i++) slots.push([cols[i] + jit(0.4), rows[i % 2] - 0.37 + jit(0.1)]);
  slots.forEach(([x, y], i) => {
    const ar = [1.5, 1.5, 1.5, 1, 0.78][(rand() * 5) | 0];
    const hw = (ar < 1 ? 0.22 : 0.28) + rand() * 0.08;
    memP.push(x + jit(0.12), y + jit(0.1), BZ + 0.006 + i * 0.0045, jit(0.16));
    memS.push(hw, hw / ar, rand() < 0.65 ? 0.02 : 0, 4 + i);
  });
}
// fairy lights: four strands across the memory wall (world xyz), then a strand on the back of the door
export const wallBulbs = [];
for (const [y, sag] of [[2.95, 0.2], [2.02, 0.12], [1.26, 0.12], [0.5, 0.1]]) for (let i = 0; i < 10; i++) {
  const u = i / 9;
  wallBulbs.push([-3 + u * 6, y - sag * Math.sin(Math.PI * u) + jit(0.03), BZ + 0.14]);
}
// door-local (x along the leaf from the hinge, y up, z = DBZ behind the leaf)
export const DBZ = -0.075, doorBulbs = [];
for (let i = 0; i < 5; i++) doorBulbs.push([0.18, 0.35 + i * 0.4], [0.82, 0.55 + i * 0.4]);
for (let i = 0; i < 4; i++) doorBulbs.push([0.3 + i * 0.13, 2.02]);

// Door: hinge at x=-0.5, rotation about +y. Angles: ajar after the intro, fully open after the walk.
export const HINGE = [-0.5, 0, 0], A0 = 0.26, A1 = 1.85;
// Lighting is baked at these door angles; the page blends the two either side of the live angle.
export const KEYS = [0, 0.26, 0.55, 1.0, 1.85];

// ---------- lightmap atlas ----------
// Each region is a rectangle of surface: o + s*u + t*v (s,t in 0..1), facing n.
// The baker probes it by shooting a ray along -n from (point + n*off) and stores the diffuse
// irradiance at whatever it hits first, so frames, prints and panels standing on a wall are captured
// by that wall's region. door:1 regions are in the door's local frame and swing with it.
export const ATLAS = [1536, 768];
export const REGIONS = {
  floor:  { o: [-7, 0, BZ],   u: [14, 0, 0],      v: [0, 0, 14],     n: [0, 1, 0],  off: 0.02,  rect: [0, 0, 768, 768] },
  front:  { o: [-5, 0, 0],    u: [10, 0, 0],      v: [0, 5, 0],      n: [0, 0, 1],  off: 0.1,   rect: [772, 0, 640, 320] },
  mem:    { o: [-SX, 0, BZ],  u: [2 * SX, 0, 0],  v: [0, CY, 0],     n: [0, 0, 1],  off: 0.3,   rect: [772, 324, 512, 240] },
  doorF:  { o: [0, 0, 0],     u: [1, 0, 0],       v: [0, 2.1, 0],    n: [0, 0, 1],  off: 0.06,  rect: [1288, 324, 96, 200], door: 1 },
  doorB:  { o: [0, 0, -0.045], u: [1, 0, 0],      v: [0, 2.1, 0],    n: [0, 0, -1], off: 0.02,  rect: [1388, 324, 96, 200], door: 1 },
  sideL:  { o: [-SX, 0, BZ],  u: [0, 0, -BZ],     v: [0, CY, 0],     n: [1, 0, 0],  off: 0.05,  rect: [772, 568, 192, 128] },
  sideR:  { o: [SX, 0, BZ],   u: [0, 0, -BZ],     v: [0, CY, 0],     n: [-1, 0, 0], off: 0.05,  rect: [968, 568, 192, 128] },
  jambL:  { o: [-HW, 0, -FD], u: [0, 0, 2 * FD],  v: [0, HH, 0],     n: [1, 0, 0],  off: 0.005, rect: [1164, 568, 12, 200] },
  jambR:  { o: [HW, 0, -FD],  u: [0, 0, 2 * FD],  v: [0, HH, 0],     n: [-1, 0, 0], off: 0.005, rect: [1180, 568, 12, 200] },
  lintel: { o: [-HW, HH, -FD], u: [2 * HW, 0, 0], v: [0, 0, 2 * FD], n: [0, -1, 0], off: 0.005, rect: [1196, 568, 96, 12] },
};

// Lightmaps are 8-bit images. Irradiance c is stored per channel as sqrt(c / (c + LM_K)),
// which spends most of the 256 levels on the dark range this scene lives in. It is capped at LM_MAX
// (already pure white on screen) so the top codes stay fine-grained and never decode to a spike.
export const LM_K = 0.5, LM_MAX = 12;
export const lmFile = (i) => `lm/lm-${i}.webp`;
