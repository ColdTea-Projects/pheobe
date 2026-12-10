// App glue: runs the cat on a full-window canvas.
// Works both inside the Tauri desktop app and in a normal browser tab
// (`npm run dev:web`), which is handy for working on the art and behavior.
import { Cat, TICK_MS } from "./core/cat.js";
import { Purr } from "./core/purr.js";
import { DEFAULT_CAT } from "./core/cats/index.js";
import { allCats } from "./custom-cats.js";
import { Bubble } from "./bubble.js";

const tauri = window.__TAURI__;
const invoke = (cmd, args) => (tauri ? tauri.core.invoke(cmd, args).catch((e) => console.warn(cmd, e)) : Promise.resolve());
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
if (!tauri) document.body.classList.add("browser-preview");

const settings = {
  cat: localStorage.getItem("cat") in allCats() ? localStorage.getItem("cat") : DEFAULT_CAT,
  muted: localStorage.getItem("muted") === "1",
  scale: Number(localStorage.getItem("scale")) || 3,
};

const purr = new Purr();
purr.setMuted(settings.muted);
const cat = new Cat({ ...allCats()[settings.cat], scale: settings.scale, width: window.innerWidth });

// Size of the drawing area in CSS pixels. In the desktop app it is the whole
// (transparent) window; in the browser preview it is a strip at the bottom.
const view = { w: 0, h: 0 };
function resize() {
  const dpr = window.devicePixelRatio || 1;
  view.w = window.innerWidth;
  view.h = tauri ? window.innerHeight : 260;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  canvas.style.width = view.w + "px";
  canvas.style.height = view.h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cat.setWidth(view.w);
  render();
  invoke("debug_log", { message: `page ${window.innerWidth}x${window.innerHeight} CSS px, devicePixelRatio ${dpr}` });
}
window.addEventListener("resize", resize);

// --- window mode: a thin strip normally, full height while the cat is carried or falling ---
let tall = false;
function setTall(on, grabbing) {
  invoke("set_window_mode", { tall: on, grabbing: !!grabbing });
  tall = on;
}

// --- clicking (pet) and dragging (pick up by the scruff) ---
let press = null; // { x, y, dragging }
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

canvas.addEventListener("pointerdown", (e) => {
  invoke("debug_log", { message: `press at ${e.offsetX},${e.offsetY}; cat at ${JSON.stringify(cat.bounds(view.h))}; view ${view.w}x${view.h}` });
  if (e.button !== 0 || cat.state === "fall" || !inside(cat.bounds(view.h), e.offsetX, e.offsetY)) return;
  press = { x: e.offsetX, y: e.offsetY, dragging: false };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!press) return;
  if (!press.dragging && Math.hypot(e.offsetX - press.x, e.offsetY - press.y) > 5) {
    press.dragging = true;
    cat.grab(e.offsetX, e.offsetY, view.h);
    document.body.style.cursor = "grabbing";
    setTall(true, true);
  }
  if (press.dragging) {
    cat.dragTo(e.offsetX, e.offsetY, view.h);
    render();
  }
});

function release() {
  if (!press) return;
  if (press.dragging) {
    cat.drop();
    document.body.style.cursor = "";
    setTall(true, false); // stay tall until the cat has landed
  } else cat.pet();
  press = null;
}
// Right-click on the cat: the same menu as the tray icon (and never the browser's own menu).
document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (e.target === canvas && inside(cat.bounds(view.h), e.offsetX, e.offsetY)) invoke("show_menu").catch(console.warn);
});

canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

// --- reminders: when one goes off, the cat waves and shows it in a speech bubble ---
const bubble = new Bubble(document.getElementById("bubble"), {
  onDone: (key) => invoke("notice_done", { key }),
  onAllDone: () => cat.release(), // purrs
});

function onReminders(state) {
  if (bubble.update(state.inbox)) cat.call();
  if (!bubble.open) cat.waiting = false;
  placeBubble();
  lastBox = ""; // report the new clickable area right away
  reportHitbox();
}

function placeBubble() {
  const r = cat.rect(view.h);
  bubble.place(cat.headPoint().x, view.h - r.y + 4, view.w);
}

// --- tell the desktop shell where the cat and its bubble are, so only they catch clicks ---
let lastBox = "";
function reportHitbox() {
  if (!tauri) return;
  const rects = [cat.bounds(view.h), bubble.rect()].filter(Boolean).map((b) => ({
    x: Math.round(b.x),
    y: Math.round(b.y),
    w: Math.round(b.w),
    h: Math.round(b.h),
  }));
  const key = JSON.stringify(rects) + view.w; // a resize is news too (Linux converts by width)
  if (key === lastBox) return;
  lastBox = key;
  invoke("set_hitboxes", { rects, viewW: view.w });
}

// Linux: some drivers (NVIDIA on X11) never erase pixels of a see-through window that turn
// transparent again, so every old frame stays on screen. Shape the window to exactly what is
// drawn now: whatever is left behind is outside the shape and isn't shown.
const shapeWindow = tauri && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
let lastShape = "";
function reportShape() {
  if (!shapeWindow) return;
  const rects = cat.outline(view.h);
  const b = bubble.rect();
  if (b) rects.push({ x: Math.floor(b.x), y: Math.floor(b.y), w: Math.ceil(b.w), h: Math.ceil(b.h) });
  const key = JSON.stringify(rects) + view.w;
  if (key === lastShape) return;
  lastShape = key;
  invoke("set_shape", { rects, viewW: view.w });
}

// --- tray menu ---
function syncMenu() {
  invoke("sync_menu", {
    cats: Object.entries(allCats()).map(([id, c]) => ({ id, name: c.name })),
    current: settings.cat,
    muted: settings.muted,
    asleep: cat.asleep,
  });
}

function chooseCat(id) {
  const cats = allCats();
  if (!(id in cats)) return;
  settings.cat = id;
  localStorage.setItem("cat", id);
  cat.setLook(cats[id]);
  syncMenu();
}

// The "Custom…" window saved or deleted a cat: refresh the menu, and wear the saved one.
function onCustomCats({ select } = {}) {
  if (select) return chooseCat(select);
  if (!(settings.cat in allCats())) return chooseCat(DEFAULT_CAT); // the current cat was deleted
  cat.setLook(allCats()[settings.cat]); // it may have been edited
  syncMenu();
}

function onCommand(name) {
  if (name.startsWith("cat:")) chooseCat(name.slice(4));
  else if (name === "mute") {
    settings.muted = !settings.muted;
    localStorage.setItem("muted", settings.muted ? "1" : "0");
    purr.setMuted(settings.muted);
  } else cat.command(name);
  localStorage.setItem("asleep", cat.asleep ? "1" : "0");
  syncMenu(); // refresh check marks and the Sleep / Wake up item
}
if (tauri) {
  tauri.event.listen("cat-command", (e) => onCommand(e.payload));
  tauri.event.listen("reminders", (e) => onReminders(e.payload));
  tauri.event.listen("custom-cats", (e) => onCustomCats(e.payload || {}));
  invoke("reminders_get").then((state) => state && onReminders(state)); // also tells the shell we're listening
}
window.pheobe = { cat, bubble, onCommand }; // for poking at it from devtools

// --- main loop ---
function render() {
  ctx.clearRect(0, 0, view.w, view.h);
  cat.draw(ctx, view.h);
}

let purring = false;
let dpr = window.devicePixelRatio;
function frame() {
  // moved to a screen with a different pixel density: redraw the canvas sharp
  if (window.devicePixelRatio !== dpr) (dpr = window.devicePixelRatio), resize();
  cat.tick();
  if (cat.state === "purr" && !purring) purr.start(), (purring = true);
  if (cat.state !== "purr" && purring) purr.stop(), (purring = false);
  // the window is a thin strip, except while the cat is in the air or talking
  if (bubble.open && !tall) setTall(true, false);
  if (tall && !cat.airborne && !press && !bubble.open) setTall(false, false);
  render();
  placeBubble();
  reportHitbox();
  reportShape();
}

if (localStorage.getItem("asleep") === "1") cat.sleep(); // still asleep from last time
resize();
syncMenu();
setInterval(frame, TICK_MS);

// --- browser-preview controls ---
if (!tauri) {
  const bar = document.getElementById("preview-bar");
  const sel = bar.querySelector("select");
  for (const [id, c] of Object.entries(allCats())) sel.add(new Option(c.name, id, false, id === settings.cat));
  sel.onchange = () => chooseCat(sel.value);
  bar.querySelectorAll("button[data-cmd]").forEach((btn) => (btn.onclick = () => onCommand(btn.dataset.cmd)));
  bar.querySelectorAll("button[data-state]").forEach((btn) => (btn.onclick = () => cat.enter(btn.dataset.state)));
}
