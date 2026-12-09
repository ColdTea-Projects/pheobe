// Renders every pose to a PNG sprite sheet so you can check the pixel art
// without running the app:  npm run preview  ->  sprite-preview.png
import { writeFileSync } from "node:fs";
import { encodePNG } from "./png.mjs";
import { layers, rasterize, resolvePalette, frameSize, FRAME_W, FRAME_H, HEART, ZZZ, gridSize } from "../src/core/sprites.js";
import { CATS } from "../src/core/cats/index.js";

const SCALE = 6;
const specs = [
  { pose: "stand" },
  ...[0, 1, 2, 3].map((step) => ({ pose: "walk", step })),
  { pose: "stand", tail: -1 },
  { pose: "stand", tail: 1 },
  { pose: "sit" },
  { pose: "sit", tail: 1, head: "blink" },
  { pose: "groom", head: "blink" },
  { pose: "groom", head: "blink", paw: 1 },
  { pose: "sit", head: "yawn" },
  { pose: "sit", head: "happy" },
  { pose: "wave" },
  { pose: "wave", paw: 1 },
  { pose: "loaf" },
  { pose: "sleep", head: "blink" },
  { pose: "sleep", head: "blink", breath: 1 },
  { pose: "held", head: "open" },
  { pose: "held", head: "blink", sway: 1 },
  { pose: "fall" },
];

// npm run preview [id,id,...] [out.png]: all cats, or just the listed ones
const catIds = process.argv[2] ? process.argv[2].split(",") : Object.keys(CATS);
const PER_ROW = 6;
const rowsPerCat = Math.ceil((specs.length + 1) / PER_ROW);
const W = PER_ROW * (FRAME_W + 2) * SCALE;
const ROW_H = 32;
const H = catIds.length * rowsPerCat * (ROW_H + 2) * SCALE;
const cell = (row, i) => [(i % PER_ROW) * (FRAME_W + 2) * SCALE + SCALE, (row * rowsPerCat + Math.floor(i / PER_ROW)) * (ROW_H + 2) * SCALE + SCALE];
const img = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) img.set([200, 214, 230, 255], i * 4); // light blue-gray backdrop

function blit(sprite, ox, oy) {
  for (let y = 0; y < sprite.height; y++)
    for (let x = 0; x < sprite.width; x++) {
      const si = (y * sprite.width + x) * 4;
      if (!sprite.data[si + 3]) continue;
      for (let dy = 0; dy < SCALE; dy++)
        for (let dx = 0; dx < SCALE; dx++) {
          const di = ((oy + y * SCALE + dy) * W + ox + x * SCALE + dx) * 4;
          img.set(sprite.data.subarray(si, si + 4), di);
        }
    }
}

catIds.forEach((id, row) => {
  const pal = resolvePalette(CATS[id].palette);
  specs.forEach((spec, i) => {
    const [x, y] = cell(row, i);
    const sp = { ...spec, coat: CATS[id].coat };
    const { w, h } = frameSize(sp);
    blit(rasterize(layers(sp), pal, w, h), x, y + (ROW_H - h) * SCALE);
  });
  const [ox, oy] = cell(row, specs.length);
  const hs = gridSize(HEART);
  blit(rasterize([{ grid: HEART, x: 0, y: 0 }], pal, hs.w, hs.h), ox, oy);
  const zs = gridSize(ZZZ);
  blit(rasterize([{ grid: ZZZ, x: 0, y: 0 }], pal, zs.w, zs.h), ox + 12 * SCALE, oy);
});

const out = process.argv[3] || "sprite-preview.png";
writeFileSync(out, encodePNG(W, H, img));
console.log("wrote", out, `${W}x${H}`);
