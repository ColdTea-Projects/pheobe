// Draws the app icon (the cat's face) as app-icon.png, 1024x1024.
// `npm run icons` then turns it into every icon size Tauri needs.
import { writeFileSync } from "node:fs";
import { encodePNG } from "./png.mjs";
import { layers, rasterize, resolvePalette } from "../src/core/sprites.js";
import { CATS, DEFAULT_CAT } from "../src/core/cats/index.js";

const SIZE = 1024;
const pal = resolvePalette(CATS[process.argv[2] || DEFAULT_CAT].palette);
// the head from the "sit" pose, cropped
const head = layers({ pose: "sit", head: "open" }).at(-1);
const face = rasterize([{ grid: head.grid, x: 2, y: 2 }], pal, 16, 16);
const px = SIZE / 16;
const img = new Uint8Array(SIZE * SIZE * 4);
// rounded-square background
const bg = [255, 236, 210, 255];
const r = SIZE * 0.22, m = SIZE * 0.06;
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    const cx = Math.max(m + r - x, 0, x - (SIZE - m - r));
    const cy = Math.max(m + r - y, 0, y - (SIZE - m - r));
    if (cx * cx + cy * cy <= r * r && x >= m && y >= m && x < SIZE - m && y < SIZE - m) img.set(bg, (y * SIZE + x) * 4);
  }
for (let y = 0; y < 16; y++)
  for (let x = 0; x < 16; x++) {
    const i = (y * 16 + x) * 4;
    if (!face.data[i + 3]) continue;
    for (let dy = 0; dy < px; dy++)
      for (let dx = 0; dx < px; dx++)
        img.set(face.data.subarray(i, i + 4), ((y * px + dy + 32) * SIZE + x * px + dx) * 4);
  }
writeFileSync("app-icon.png", encodePNG(SIZE, SIZE, img));
console.log("wrote app-icon.png");
