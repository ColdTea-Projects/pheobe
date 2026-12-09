// Pheobe sprites.
//
// Every sprite is a grid of characters. Each character is a palette key:
//   .  transparent        o  outline
//   f  fur                s  stripes / darker fur markings
//   d  shaded fur (far-side legs; derived from `f` when the palette omits it)
//   b  belly / muzzle / paws (light fur)
//   e  eye                w  eye highlight
//   p  pink (nose, inner ears, mouth)
//   h  heart              z  sleep "z"
//
// Poses are composed from parts (tail, legs, body, head) so one set of drawings
// can be recolored for any cat by swapping the palette (see cats/*.js).
// All drawings face RIGHT; the renderer mirrors them for walking left.

export const FRAME_W = 32;
export const FRAME_H = 24;

// ---------- parts ----------

const HEAD_TOP = [
  ".o........o.",
  ".oo......oo.",
  ".opo....opo.",
  ".ofpoooopfo.",
  "offfsffsfffo",
];

const HEADS = {
  open: [
    ...HEAD_TOP,
    "offffffffffo",
    "ofweffffwefo",
    "ofeeffffeefo",
    "offbbppbbffo",
    ".obbbbbbbbo.",
    "..oooooooo..",
  ],
  blink: [
    ...HEAD_TOP,
    "offffffffffo",
    "offffffffffo",
    "ofooffffoofo",
    "offbbppbbffo",
    ".obbbbbbbbo.",
    "..oooooooo..",
  ],
  happy: [
    ...HEAD_TOP,
    "offffffffffo",
    "offoffffoffo",
    "ofofoffofofo",
    "offbbppbbffo",
    ".obbbbbbbbo.",
    "..oooooooo..",
  ],
  yawn: [
    ...HEAD_TOP,
    "offffffffffo",
    "offffffffffo",
    "ofooffffoofo",
    "offbbppbbffo",
    ".obboppobbo.",
    "..oopppppo..",
    "...oooooo...",
  ],
};

const BODY_STAND = [
  "..oooooooooooooo",
  ".offsffsffsffffoo",
  ".ofsffsffsfffffffo",
  "offffffffffffffffo",
  "offfffffffffffbbbo",
  "offffffffffffbbbo.",
  ".offfffffffbbbbo",
  "..oooooooooooooo",
];

const LEG = ["offo", "offo", "offo", "obbo", "oooo"];
const LEG_LIFTED = ["offo", "offo", "obbo", "oooo"];

const TAIL_UP = [
  "...oo",
  "..ofso",
  "..offo",
  ".ofso",
  ".offo",
  ".ofso",
  ".offo",
  "..ofso",
  "..offo",
  "...ofso",
  "...offo",
  "....ofo",
];

const SIT_BODY = [
  "...ooooooo..",
  "..offsffbbo.",
  ".offsfffbbo.",
  ".offsfffbbo.",
  "offsffffbbo.",
  "offsfffobfo.",
  "offfffffofo.",
  "ofsssfffofo.",
  "offffsffofo.",
  "offfffsfofo.",
  "ofbbffffobo.",
  "ooooooooooo.",
];

const SIT_TAIL = [
  [
    ".oo.........",
    "ofso........",
    "offooooooooo",
    "ofsffsffsffo",
    ".oooooooooo.",
  ],
  [
    "oo..........",
    "ofo.........",
    "ofso........",
    "offooooooooo",
    "ofsffsffsffo",
    ".oooooooooo.",
  ],
];

const RAISED_PAW = [".oo.", "obbo", "offo", "offo", "offo", "offo"];

// A front paw raised beside the head, waving (two frames: upright and tilted out).
const WAVE_PAW = [
  [
    "...oo.",
    "..obbo",
    "..opbo",
    "..offo",
    "..offo",
    ".offo.",
    ".offo.",
    ".offo.",
    "offo..",
    "offo..",
    "offo..",
  ],
  [
    ".....oo",
    "....obbo",
    "....opbo",
    "...offo",
    "...offo",
    "..offo",
    "..offo",
    ".offo",
    ".offo",
    "offo",
    "offo",
  ],
];

const LOAF_BODY = [
  "....oooooooooooo",
  "..oofsffsffsffffoo",
  ".offfsffsffsffffffo",
  "offffffffffffffffffo",
  "offffffffffffffffffo",
  "offffffffffffffffffo",
  "offffffffffffffffffo",
  ".offffffffffffffffo",
  "..oooooooooooooooo",
];

const LOAF_PAWS = ["ooooooooo", "obbbobbbo", "ooooooooo"];

const LOAF_TAIL = ["ooooooooooo", "ofsffsffsfo", "ooooooooooo"];

export const HEART = outline([
  ".hh.hh.",
  "hhhhhhh",
  "hhhhhhh",
  ".hhhhh.",
  "..hhh..",
  "...h...",
]);

export const ZZZ = outline([
  "zzzzz",
  "...zz",
  "..zz.",
  ".zz..",
  "zzzzz",
]);

// ---------- helpers ----------

/** Surround every non-transparent pixel with a 1px outline. */
function outline(grid) {
  const h = grid.length + 2;
  const w = Math.max(...grid.map((r) => r.length)) + 2;
  const at = (x, y) => (grid[y - 1] && grid[y - 1][x - 1]) || ".";
  const out = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (c !== ".") row += c;
      else {
        let near = false;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) !== ".") near = true;
        row += near ? "o" : ".";
      }
    }
    out.push(row);
  }
  return out;
}

/** Shift each row horizontally; top rows move the most (a tail sway). */
function sway(grid, amount) {
  if (!amount) return grid;
  const n = grid.length;
  return grid.map((row, i) => {
    const s = Math.round(amount * (1 - i / (n - 1)) * 1.4);
    return s >= 0 ? ".".repeat(s) + row : row.slice(-s);
  });
}

/** Duplicate one row (makes a body "breathe in"). */
function puff(grid, row) {
  return [...grid.slice(0, row + 1), ...grid.slice(row)];
}

const shade = (grid) => grid.map((r) => r.replace(/f/g, "d").replace(/s/g, "d"));

// ---------- extra parts: being held, long hair ----------

// Dangling from the scruff (front view). Drawn under a head.
const HELD_BODY = [
  "....oooooo....",
  "...offbbffo...",
  "..offfbbfffo..",
  ".oofffbbfffoo.",
  "ofoffffffffofo",
  "ofoffffffffofo",
  "ofoffsffsffofo",
  "oboffsffsffobo",
  "ooooffffffoooo",
  "...offffffo...",
  "...offffffo...",
  "...ofoffofo...",
  "...ofoffofo...",
  "...oboffobo...",
  "...ooofsooo...",
  ".....offo.....",
  ".....ofso.....",
  ".....offo.....",
  "......oo......",
];

const TAIL_UP_LONG = [
  "...ooo",
  "..offso",
  ".offsfo",
  ".ofsffo",
  "offsfo",
  "ofsffo",
  "offsfo",
  ".ofsffo",
  ".offsffo",
  "..ofsffo",
  "..offsfo",
  "...offfo",
  "....ofo",
];

const FUR = new Set(["f", "s", "b", "d"]);

/**
 * Long-hair effect: pushes single-pixel tufts out of the silhouette.
 * rules: [{ side: "top"|"bottom"|"left"|"right", every, offset, from, to }]
 * from/to limit the rows (left/right) or columns (top/bottom) in original coordinates.
 * Returns a grid padded by 1px on every side (place it 1px up and left).
 */
function fluff(grid, rules) {
  const h = grid.length + 2;
  const w = Math.max(...grid.map((r) => r.length)) + 2;
  const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => grid[y - 1]?.[x - 1] || "."));
  const get = (x, y) => g[y]?.[x] || ".";
  for (const { side, every = 2, offset = 0, from = -9, to = 999 } of rules) {
    const vertical = side === "top" || side === "bottom";
    const lines = vertical ? w : h;
    for (let i = 0; i < lines; i++) {
      if (i - 1 < from || i - 1 > to || (i + offset) % every) continue;
      const len = vertical ? h : w;
      const forward = side === "top" || side === "left";
      for (let k = 0; k < len; k++) {
        const j = forward ? k : len - 1 - k;
        const [x, y] = vertical ? [i, j] : [j, i];
        if (get(x, y) === ".") continue;
        const step = forward ? 1 : -1; // towards the inside
        const [ix, iy] = vertical ? [x, y + step] : [x + step, y];
        const [ox, oy] = vertical ? [x, y - step] : [x - step, y];
        if (get(x, y) === "o" && FUR.has(get(ix, iy))) {
          g[y][x] = get(ix, iy);
          g[oy][ox] = "o";
        }
        break;
      }
    }
  }
  return g.map((r) => r.join(""));
}

// ---------- Sphynx: hairless, big bat ears, wrinkles, whip tail ----------

const SPHYNX_TOP = [
  "o............o",
  "oo..........oo",
  "opo........opo",
  "oppo......oppo",
  "opppo....opppo",
  "ofpppoooopppfo",
  "offfsfssfsfffo", // forehead wrinkles
  "offffsffsffffo",
];

// the face narrows from wide cheekbones to a long, thin chin
const SPHYNX_CHIN = [
  "offfffbpbffffo",
  ".offffbbbfffo.",
  "..offfbbbffo..",
  "...offbbbfo...",
  "....oooooo....",
];

const SPHYNX_HEADS = {
  open: [
    ...SPHYNX_TOP,
    "ofweeffffweefo", // big lemon-shaped eyes
    "ofeeeffffeeefo",
    ...SPHYNX_CHIN,
  ],
  blink: [
    ...SPHYNX_TOP,
    "offffffffffffo",
    "ofoooffffooofo",
    ...SPHYNX_CHIN,
  ],
  happy: [
    ...SPHYNX_TOP,
    "offofffffofffo",
    "ofofoffffofofo",
    ...SPHYNX_CHIN,
  ],
  yawn: [
    ...SPHYNX_TOP,
    "offffffffffffo",
    "ofoooffffooofo",
    "offfffbpbffffo",
    ".offffoppofffo",
    "..offopppofo..",
    "...offpppfo...",
    "....oooooo....",
  ],
};

const SPHYNX_STAND = [
  "..oooooooooooooo",
  ".offffffffffsfsoo",
  ".offffffffffsfsffo",
  "offfffffffffsfsffo",
  "offfffffffffffbbbo",
  "offffffffffffbbbo.",
  ".offfffffffbbbbo",
  "..oooooooooooooo",
];

const SPHYNX_TAIL_UP = [
  "...oo",
  "..ofo",
  "..ofo",
  ".ofo",
  ".ofo",
  ".ofo",
  ".ofo",
  "..ofo",
  "..ofo",
  "...ofo",
  "...ofo",
  "....ofo",
];

const SPHYNX_SIT_TAIL = [
  [
    ".oo.........",
    "ofo.........",
    "ofoooooooooo",
    ".offfffffffo",
    "..ooooooooo.",
  ],
  [
    "oo..........",
    "ofo.........",
    "ofo.........",
    "ofoooooooooo",
    ".offfffffffo",
    "..ooooooooo.",
  ],
];

// no stripes, but skin folds: keep the haunch line, add wrinkles on the chest
const hairless = (grid) => grid.map((r) => r.replace(/s/g, "f"));
const SPHYNX_SIT = hairless(SIT_BODY).map((r, i) =>
  i === 7 ? SIT_BODY[7] : i === 2 || i === 4 ? r.slice(0, 5) + "s" + r.slice(6) : r,
);

// dangling: the same body with a thin tail
const SPHYNX_HELD = [
  ...hairless(HELD_BODY).slice(0, 14),
  "...ooofoooo...",
  ".....ofo......",
  ".....ofo......",
  ".....ofo......",
  "......o.......",
];

const SPHYNX_LOAF = hairless(LOAF_BODY).map((r, i) => (i === 2 || i === 3 ? r.slice(0, 14) + "s" + r.slice(15) : r));

const P = (grid, ox = 0, oy = 0) => ({ grid, ox, oy });
const F = (grid, rules) => P(fluff(grid, rules), -1, -1);

// Repeat the ear-tip row: taller, pointy ears with dark "lynx" tufts.
const withTufts = (head) => [head[0], ...head];

const COATS = {
  short: {
    heads: Object.fromEntries(Object.entries(HEADS).map(([k, g]) => [k, P(g)])),
    tailUp: P(TAIL_UP),
    stand: P(BODY_STAND),
    sit: P(SIT_BODY),
    sitTail: SIT_TAIL.map((g) => P(g)),
    loaf: (breath) => P(breath ? puff(LOAF_BODY, 4) : LOAF_BODY),
    loafTail: P(LOAF_TAIL),
    held: P(HELD_BODY),
  },
  sphynx: {
    heads: Object.fromEntries(Object.entries(SPHYNX_HEADS).map(([k, g]) => [k, P(g, -1, -2)])),
    tailUp: P(SPHYNX_TAIL_UP),
    stand: P(SPHYNX_STAND),
    sit: P(SPHYNX_SIT),
    sitTail: SPHYNX_SIT_TAIL.map((g) => P(g)),
    loaf: (breath) => P(breath ? puff(SPHYNX_LOAF, 4) : SPHYNX_LOAF),
    loafTail: P(hairless(LOAF_TAIL)),
    held: P(SPHYNX_HELD),
  },
  long: {
    heads: Object.fromEntries(
      Object.entries(HEADS).map(([k, g]) => [
        k,
        // ear tufts, fluffy cheeks, chin ruff
        { ...F(withTufts(g), [
          { side: "left", every: 1, from: 9, to: 10 },
          { side: "right", every: 1, from: 9, to: 10 },
          { side: "bottom", every: 4, offset: 1 },
        ]), oy: -2 },
      ]),
    ),
    tailUp: P(TAIL_UP_LONG, -1, -1),
    stand: F(BODY_STAND, [
      { side: "bottom", every: 3, to: 11 },
      { side: "left", every: 2 },
    ]),
    sit: F(SIT_BODY, [
      { side: "left", every: 2, from: 4 },
      { side: "right", every: 1, from: 1, to: 4 },
    ]),
    sitTail: SIT_TAIL.map((g) => F(g, [{ side: "top", every: 3, from: 3 }])),
    loaf: (breath) => F(breath ? puff(LOAF_BODY, 4) : LOAF_BODY, [{ side: "top", every: 5, offset: 2 }, { side: "left", every: 2 }]),
    loafTail: F(LOAF_TAIL, [{ side: "top", every: 2, to: 6 }]),
    held: F(HELD_BODY, [
      { side: "left", every: 2, from: 9 },
      { side: "right", every: 2, from: 9 },
    ]),
  },
};

// ---------- poses ----------

const WALK_OFFSETS = [
  { a: 1, b: -1, liftA: false, liftB: false },
  { a: 0, b: 0, liftA: false, liftB: true },
  { a: -1, b: 1, liftA: false, liftB: false },
  { a: 0, b: 0, liftA: true, liftB: false },
];

/** Frame size of a pose, in art pixels. */
export function frameSize(spec) {
  return spec.pose === "held" ? { w: 24, h: 30 } : { w: FRAME_W, h: FRAME_H };
}

/**
 * Build the layer list for a pose.
 * spec: { pose, coat, step, head, tail, breath, paw, bob }
 * (pose "wave": `paw` 0/1 picks the waving frame)
 */
export function layers(spec) {
  const c = COATS[spec.coat] || COATS.short;
  const head = c.heads[spec.head || "open"];
  const at = (part, x, y) => ({ grid: part.grid, x: x + part.ox, y: y + part.oy });
  switch (spec.pose) {
    case "stand":
    case "walk":
    case "fall": {
      const still = { a: 0, b: 0, liftA: false, liftB: false };
      const o = spec.pose === "walk" ? WALK_OFFSETS[spec.step % 4] : spec.pose === "fall" ? { a: 2, b: -2 } : still;
      const leg = (x, lift, far) => ({
        grid: far ? shade(lift ? LEG_LIFTED : LEG) : lift ? LEG_LIFTED : LEG,
        x,
        y: 19,
      });
      return [
        at({ ...c.tailUp, grid: sway(c.tailUp.grid, spec.tail || 0) }, 1, 2),
        leg(6 + o.b, o.liftB, true), // back far  (pair B)
        leg(16 + o.a, o.liftA, true), // front far (pair A)
        leg(9 + o.a, o.liftA, false), // back near (pair A)
        leg(19 + o.b, o.liftB, false), // front near (pair B)
        at(c.stand, 5, 12),
        at(head, 15, 5 + (spec.bob || 0)),
      ];
    }
    case "sit":
    case "groom":
    case "wave": {
      const ls = [
        at(c.sitTail[spec.tail ? 1 : 0], 1, spec.tail ? 18 : 19),
        at(c.sit, 10, 12),
        at(head, 10, 2 + (spec.pose === "groom" ? 1 : 0) + (spec.bob || 0)),
      ];
      if (spec.pose === "groom") ls.push({ grid: RAISED_PAW, x: 16, y: 9 + (spec.paw ? 1 : 0) });
      if (spec.pose === "wave") ls.push({ grid: WAVE_PAW[spec.paw ? 1 : 0], x: 20, y: 3 });
      return ls;
    }
    case "loaf":
    case "sleep":
      return [
        at(c.loaf(spec.breath), 4, spec.breath ? 14 : 15),
        at(c.loafTail, 5, 21),
        at(head, 15, 10),
        { grid: LOAF_PAWS, x: 16, y: 20 },
      ];
    case "held":
      return [at(c.held, 5 + (spec.sway || 0), 11), at(head, 6, 2)];
    default:
      throw new Error("unknown pose " + spec.pose);
  }
}

// ---------- rasterizing ----------

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function darken([r, g, b], k) {
  return [r * k, g * k, b * k].map(Math.round);
}

/** Turn a cat palette (hex strings) into RGB arrays, filling in derived colors. */
export function resolvePalette(p) {
  const rgb = {};
  for (const [k, v] of Object.entries(p)) rgb[k] = hex(v);
  rgb.d ??= darken(rgb.f, 0.8);
  rgb.h ??= hex("#ff5d7a");
  rgb.z ??= hex("#e6f0ff");
  rgb.w ??= [255, 255, 255];
  return rgb;
}

/** Rasterize a grid (or layer list) into RGBA pixels. */
export function rasterize(layerList, palette, w = FRAME_W, h = FRAME_H, flip = false) {
  const chars = new Array(w * h).fill(".");
  for (const { grid, x, y } of layerList) {
    grid.forEach((row, gy) => {
      for (let gx = 0; gx < row.length; gx++) {
        const c = row[gx];
        if (c === ".") continue;
        const px = x + gx,
          py = y + gy;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        chars[py * w + px] = c;
      }
    });
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const c = chars[py * w + (flip ? w - 1 - px : px)];
      if (c === ".") continue;
      const col = palette[c];
      if (!col) throw new Error(`palette has no color for "${c}"`);
      const i = (py * w + px) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  return { width: w, height: h, data };
}

export function gridSize(grid) {
  return { w: Math.max(...grid.map((r) => r.length)), h: grid.length };
}
