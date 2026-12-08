// The cat's brain and renderer. Platform-independent: it only needs a 2D canvas.
import { layers, rasterize, resolvePalette, frameSize, FRAME_W, FRAME_H, HEART, ZZZ, gridSize } from "./sprites.js";

export const TICK_MS = 100; // the cat "thinks" 10 times per second (retro animation speed)

const rand = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
function pick(weights) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const [k, w] of Object.entries(weights)) if ((r -= w) <= 0) return k;
  return Object.keys(weights)[0];
}

// What the cat may do after finishing each activity (weights).
const NEXT = {
  walk: { sit: 4, walk: 2, loaf: 2, groom: 1 },
  sit: { walk: 4, groom: 2, yawn: 1, loaf: 2 },
  groom: { sit: 3, walk: 1 },
  yawn: { sit: 2, loaf: 2 },
  loaf: { sleep: 4, sit: 2, walk: 2 },
  sleep: { yawn: 1 },
  land: { groom: 3, sit: 2, walk: 1 }, // a little embarrassed after being carried around
  wave: { sit: 1 },
};

const DURATION = {
  // seconds
  sit: [4, 10],
  groom: [3, 6],
  yawn: [1.6, 1.6],
  loaf: [6, 14],
  sleep: [20, 50],
  purr: [3.5, 3.5],
  land: [0.5, 0.5],
  wave: [2.4, 2.4],
};
const WAIT_SIT = [12, 25]; // seconds between waves while a reminder is waiting

const GRAVITY = 0.3; // art pixels per tick², low so the cat floats down gently
const MAX_FALL = 7; // art pixels per tick
const SCRUFF = { x: 12, y: 2 }; // where the cat is held in the "held" frame, in art pixels

export class Cat {
  constructor({ palette, coat = "short", scale = 3, width = 800 }) {
    this.scale = scale;
    this.width = width;
    this.alt = 0; // height above the ground, in CSS px
    this.setLook({ palette, coat });
    this.x = rand(0, Math.max(0, width - this.frameW));
    this.dir = chance(0.5) ? 1 : -1;
    this.particles = [];
    this.asleep = false; // "Sleep" from the menu: sleeps until woken up
    this.waiting = false; // a reminder is waiting: stay put and wave now and then
    this.ticks = 0;
    this.blinkUntil = 0;
    this.nextBlink = 30;
    this.tail = 0;
    this.sway = 0;
    this.enter("sit");
  }

  get frameW() {
    return FRAME_W * this.scale;
  }
  get frameH() {
    return FRAME_H * this.scale;
  }

  /** Change what the cat looks like: { palette, coat: "short" | "long" }. */
  setLook({ palette, coat = "short" }) {
    this.palette = resolvePalette(palette);
    this.coat = coat;
    this.cache = new Map();
  }

  setWidth(w) {
    this.width = w;
    this.x = Math.min(this.x, Math.max(0, w - this.frameW));
  }

  /** True while the cat is off the ground (held or falling). */
  get airborne() {
    return this.state === "held" || this.state === "fall";
  }

  // ---------- behavior ----------

  enter(state) {
    this.state = state;
    this.stateTicks = 0;
    if (state === "walk") {
      const max = Math.max(0, this.width - this.frameW);
      // walk somewhere at least a little way off
      let target;
      let tries = 0;
      do target = rand(0, max);
      while (Math.abs(target - this.x) < Math.min(120, max / 3) && ++tries < 20);
      this.target = target;
      this.dir = target > this.x ? 1 : -1;
    } else if (DURATION[state]) {
      const [a, b] = this.waiting && state === "sit" ? WAIT_SIT : DURATION[state];
      this.duration = Math.round((rand(a, b) * 1000) / TICK_MS);
    }
  }

  finish() {
    if (this.state === "purr") return this.enter(this.afterPurr || "sit");
    if (this.waiting) return this.enter(this.state === "wave" ? "sit" : "wave");
    if (this.asleep) return this.enter(this.state === "loaf" || this.state === "sleep" ? "sleep" : "loaf");
    this.enter(pick(NEXT[this.state]));
  }

  /** A reminder is due: wave at the user (again) until release() is called. */
  call() {
    this.waiting = true;
    // in the air or landing: it will wave as soon as it is back on its feet (see finish)
    if (!this.airborne && this.state !== "land") this.enter("wave");
  }

  /** Everything is done: stop waiting, and purr about it. */
  release() {
    this.waiting = false;
    this.pet();
  }

  /** Called when the cat is clicked. */
  pet() {
    if (this.airborne || this.state === "land") return;
    if (this.state === "purr") {
      this.stateTicks = Math.max(0, this.stateTicks - 15); // keep purring while petted
      return;
    }
    const lying = this.state === "loaf" || this.state === "sleep";
    this.afterPurr = lying ? "loaf" : "sit";
    this.purrPose = lying ? "loaf" : "sit";
    this.enter("purr");
    this.spawnHeart();
  }

  /** Commands from the tray menu: "sleep", "wake", "nap", "walk". */
  command(name) {
    if (name === "sleep") this.sleep();
    if (name === "wake" || name === "walk") this.asleep = false;
    if (this.airborne) return; // takes effect after landing (see finish)
    if (name === "wake" && (this.state === "loaf" || this.state === "sleep")) this.enter("yawn");
    if (name === "nap") this.enter("loaf"), (this.duration = 15);
    if (name === "walk") this.enter("walk");
  }

  /** Lie down like a nap, then sleep until woken up. */
  sleep() {
    this.asleep = true;
    if (this.airborne || this.waiting || this.state === "sleep") return;
    if (this.state !== "loaf") this.enter("loaf");
    this.duration = Math.min(this.duration, 15);
  }

  tick() {
    this.ticks++;
    this.updateParticles();
    this.stateTicks++;

    // blinking
    if (this.ticks >= this.nextBlink) {
      this.blinkUntil = this.ticks + 2;
      this.nextBlink = this.ticks + Math.round(rand(20, 60));
    }
    // tail swish
    if (chance(0.08)) this.tail = this.tail ? 0 : chance(0.5) ? 1 : -1;

    switch (this.state) {
      case "walk": {
        const step = this.scale * 1.5;
        const d = this.target - this.x;
        if (Math.abs(d) <= step) {
          this.x = this.target;
          this.finish();
        } else this.x += Math.sign(d) * step;
        break;
      }
      case "held":
        if (this.stateTicks - this.lastMove > 2) this.sway = 0; // stops swinging when you stop moving
        break;
      case "fall":
        this.vy = Math.min(this.vy + GRAVITY, MAX_FALL);
        this.alt -= this.vy * this.scale;
        if (this.alt <= 0) {
          this.alt = 0;
          this.touchDown();
        }
        break;
      case "purr":
        if (this.stateTicks % 6 === 0) this.spawnHeart();
        if (this.stateTicks >= this.duration) this.finish();
        break;
      case "sleep":
        if (this.stateTicks % 22 === 5) this.spawnZ();
        if (this.stateTicks >= this.duration && !this.asleep) this.finish();
        break;
      default:
        if (this.stateTicks >= this.duration) this.finish();
    }
  }

  spec() {
    return { ...this.baseSpec(), coat: this.coat };
  }

  baseSpec() {
    const blinking = this.ticks < this.blinkUntil;
    const eyes = blinking ? "blink" : "open";
    switch (this.state) {
      case "walk":
        return { pose: "walk", step: Math.floor(this.stateTicks / 1.5), head: eyes, tail: this.tail };
      case "sit":
        return { pose: "sit", head: eyes, tail: this.tail ? 1 : 0 };
      case "wave":
        return { pose: "wave", head: eyes, paw: Math.floor(this.stateTicks / 3) % 2, tail: this.tail ? 1 : 0 };
      case "groom":
        return { pose: "groom", head: "blink", paw: Math.floor(this.stateTicks / 3) % 2 };
      case "yawn":
        return { pose: "sit", head: this.stateTicks > 2 && this.stateTicks < 13 ? "yawn" : "blink" };
      case "loaf":
        return { pose: "loaf", head: this.stateTicks % 40 > 30 || blinking ? "blink" : "open" };
      case "sleep":
        return { pose: "sleep", head: "blink", breath: Math.floor(this.stateTicks / 12) % 2 };
      case "held":
        // wide-eyed at first, then goes limp and resigned
        return { pose: "held", head: this.stateTicks < 10 || blinking ? "open" : "blink", sway: this.sway };
      case "fall":
        return { pose: "fall", head: "open", tail: 1 };
      case "land":
        return { pose: "stand", head: "blink" };
      case "purr":
        return this.purrPose === "loaf"
          ? { pose: "loaf", head: "happy", breath: Math.floor(this.stateTicks / 3) % 2 }
          : { pose: "sit", head: "happy", bob: Math.floor(this.stateTicks / 2) % 2, tail: Math.floor(this.stateTicks / 5) % 2 };
    }
  }

  // ---------- picking the cat up ----------

  /** Place the cat so its scruff is under the pointer (canvas coordinates). */
  _hangAt(px, py, canvasHeight) {
    const s = this.scale;
    const { w, h } = frameSize({ pose: "held" });
    const offsetX = ((FRAME_W - w) / 2) * s;
    const max = Math.max(0, this.width - this.frameW);
    this.x = Math.min(max, Math.max(0, px - SCRUFF.x * s - offsetX));
    const top = py - SCRUFF.y * s;
    this.alt = Math.max(0, canvasHeight - (top + h * s));
  }

  grab(px, py, canvasHeight) {
    this.enter("held");
    this.sway = 0;
    this.lastMove = 0;
    this._hangAt(px, py, canvasHeight);
  }

  dragTo(px, py, canvasHeight) {
    if (this.state !== "held") return;
    const before = this.x;
    this._hangAt(px, py, canvasHeight);
    // the body swings behind the movement
    const dx = this.x - before;
    if (Math.abs(dx) > 1) {
      this.sway = -Math.sign(dx);
      this.dir = dx > 0 ? 1 : -1;
      this.lastMove = this.stateTicks;
    }
  }

  drop() {
    if (this.state !== "held") return;
    this.vy = 0;
    if (this.alt < this.scale * 2) {
      this.alt = 0;
      this.touchDown();
    } else this.enter("fall");
  }

  /** Back on the ground: a sleepy cat goes straight back to sleep (unless a reminder is waiting). */
  touchDown() {
    this.enter(this.asleep && !this.waiting ? "sleep" : "land");
  }

  // ---------- particles (hearts, zzz) ----------

  spawnHeart() {
    const head = this.headPoint();
    this.particles.push({ sprite: "heart", x: head.x + rand(-8, 8), y: head.y, vy: -1, life: 16 });
  }
  spawnZ() {
    const head = this.headPoint();
    this.particles.push({ sprite: "z", x: head.x + this.dir * 6, y: head.y, vy: -0.6, vx: this.dir * 0.4, life: 22 });
  }
  updateParticles() {
    for (const p of this.particles) {
      p.y += p.vy * this.scale;
      p.x += (p.vx || Math.sin(p.life) * 0.3) * this.scale;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** Point above the cat's head: x in canvas coordinates, y relative to the top of a ground-level frame. */
  headPoint() {
    const col = this.state === "loaf" || this.state === "sleep" || this.purrPose === "loaf" ? 21 : 18;
    const x = this.dir === 1 ? col : FRAME_W - col;
    return { x: this.x + x * this.scale, y: 0 };
  }

  // ---------- rendering ----------

  sprite(key, build) {
    let c = this.cache.get(key);
    if (!c) {
      const img = build();
      c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
      c.runs = opaqueRuns(img);
      this.cache.set(key, c);
    }
    return c;
  }

  /** Drawn rectangle of the current frame, in canvas coordinates. */
  rect(canvasHeight, spec = this.spec()) {
    const s = this.scale;
    const { w, h } = frameSize(spec);
    return {
      x: Math.round((this.x + ((FRAME_W - w) / 2) * s) / s) * s,
      y: Math.round(canvasHeight - h * s - this.alt),
      w: w * s,
      h: h * s,
    };
  }

  /** Where the cat can be clicked (slightly inside the drawn frame). */
  bounds(canvasHeight) {
    const r = this.rect(canvasHeight);
    const s = this.scale;
    return { x: r.x + s, y: r.y + 2 * s, w: r.w - 2 * s, h: r.h - 2 * s };
  }

  /** Everything to draw this tick: images, where they go (canvas coordinates) and their opacity. */
  pieces(canvasHeight) {
    const s = this.scale;
    const spec = this.spec();
    const flip = this.dir === -1;
    const { w: fw, h: fh } = frameSize(spec);
    const img = this.sprite(JSON.stringify(spec) + flip, () => rasterize(layers(spec), this.palette, fw, fh, flip));
    const r = this.rect(canvasHeight, spec);
    const out = [{ img, x: r.x, y: r.y, w: r.w, h: r.h, k: s, alpha: 1 }];

    const groundTop = canvasHeight - this.frameH;
    for (const p of this.particles) {
      const grid = p.sprite === "heart" ? HEART : ZZZ;
      const { w, h } = gridSize(grid);
      const im = this.sprite(p.sprite, () => rasterize([{ grid, x: 0, y: 0 }], this.palette, w, h));
      const ps = s * 0.67;
      const x = Math.round(p.x - (w * ps) / 2);
      const y = Math.round(groundTop + 4 * s + p.y);
      out.push({ img: im, x, y, w: w * ps, h: h * ps, k: ps, alpha: Math.min(1, p.life / 6) });
    }
    return out;
  }

  draw(ctx, canvasHeight) {
    ctx.imageSmoothingEnabled = false;
    for (const p of this.pieces(canvasHeight)) {
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
    }
    ctx.globalAlpha = 1;
  }

  /** The exact pixels drawn this tick, as rectangles in canvas coordinates (Linux shapes the window with it). */
  outline(canvasHeight) {
    const out = [];
    for (const p of this.pieces(canvasHeight)) {
      for (const [x, y, w, h] of p.img.runs) {
        const x0 = Math.round(p.x + x * p.k), y0 = Math.round(p.y + y * p.k);
        out.push({ x: x0, y: y0, w: Math.round(p.x + (x + w) * p.k) - x0, h: Math.round(p.y + (y + h) * p.k) - y0 });
      }
    }
    return out;
  }
}

/** Opaque pixels of an image as rectangles [x, y, w, h]: runs along each row, stacked when rows repeat. */
function opaqueRuns(img) {
  const out = [];
  let open = new Map(); // "x0,x1" -> rect still growing downwards
  for (let y = 0; y < img.height; y++) {
    const next = new Map();
    for (let x = 0; x < img.width; ) {
      if (img.data[(y * img.width + x) * 4 + 3] === 0) { x++; continue; }
      const x0 = x;
      while (x < img.width && img.data[(y * img.width + x) * 4 + 3] !== 0) x++;
      const key = x0 + "," + x;
      const r = open.get(key);
      if (r) r[3]++, next.set(key, r);
      else { const nr = [x0, y, x - x0, 1]; out.push(nr); next.set(key, nr); }
    }
    open = next;
  }
  return out;
}
