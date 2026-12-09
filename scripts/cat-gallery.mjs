// Renders one small picture per cat (standing and sitting) for the README:
//   npm run gallery  ->  docs/cats/<id>.png
import { mkdirSync, writeFileSync } from "node:fs";
import { encodePNG } from "./png.mjs";
import { layers, rasterize, resolvePalette, FRAME_W, FRAME_H } from "../src/core/sprites.js";
import { CATS } from "../src/core/cats/index.js";

const SCALE = 4;
const POSES = [{ pose: "stand" }, { pose: "sit", tail: 1 }];
const W = POSES.length * FRAME_W * SCALE;
const H = FRAME_H * SCALE;
const BACKDROP = [200, 214, 230, 255]; // light blue-gray, so dark cats show on dark pages too

mkdirSync("docs/cats", { recursive: true });
for (const [id, cat] of Object.entries(CATS)) {
  const img = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) img.set(BACKDROP, i * 4);
  const pal = resolvePalette(cat.palette);
  POSES.forEach((spec, n) => {
    const sprite = rasterize(layers({ ...spec, coat: cat.coat }), pal, FRAME_W, FRAME_H);
    for (let y = 0; y < FRAME_H; y++)
      for (let x = 0; x < FRAME_W; x++) {
        const si = (y * FRAME_W + x) * 4;
        if (!sprite.data[si + 3]) continue;
        for (let dy = 0; dy < SCALE; dy++)
          for (let dx = 0; dx < SCALE; dx++) {
            const di = ((y * SCALE + dy) * W + n * FRAME_W * SCALE + x * SCALE + dx) * 4;
            img.set(sprite.data.subarray(si, si + 4), di);
          }
      }
  });
  writeFileSync(`docs/cats/${id}.png`, encodePNG(W, H, img));
}
console.log("wrote", Object.keys(CATS).length, "pictures to docs/cats/");
