// App glue: runs the cat on a full-window canvas.
// Works both inside the Tauri desktop app and in a normal browser tab
// (`npm run dev:web`), which is handy for working on the art and behavior.
import { Cat, TICK_MS } from "./core/cat.js";
import { Purr } from "./core/purr.js";
import { CATS, DEFAULT_CAT } from "./core/cats/index.js";

const tauri = window.__TAURI__;
const invoke = (cmd, args) => (tauri ? tauri.core.invoke(cmd, args).catch((e) => console.warn(cmd, e)) : Promise.resolve());
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
if (!tauri) document.body.classList.add("browser-preview");

const settings = {
  cat: localStorage.getItem("cat") in CATS ? localStorage.getItem("cat") : DEFAULT_CAT,
  muted: localStorage.getItem("muted") === "1",
  scale: Number(localStorage.getItem("scale")) || 3,
};

const purr = new Purr();
purr.setMuted(settings.muted);
const cat = new Cat({ ...CATS[settings.cat], scale: settings.scale, width: window.innerWidth });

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
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

// --- tell the desktop shell where the cat is, so only the cat catches clicks ---
let lastBox = "";
function reportHitbox() {
  if (!tauri) return;
  const b = cat.bounds(view.h);
  const box = [b.x, b.y, b.w, b.h].map(Math.round);
  const key = box.join(",");
  if (key === lastBox) return;
  lastBox = key;
  invoke("set_hitbox", { x: box[0], y: box[1], w: box[2], h: box[3] });
}

// --- tray menu ---
function syncMenu() {
  invoke("sync_menu", {
    cats: Object.entries(CATS).map(([id, c]) => ({ id, name: c.name })),
    current: settings.cat,
    muted: settings.muted,
    paused: cat.paused,
  });
}

function chooseCat(id) {
  if (!(id in CATS)) return;
  settings.cat = id;
  localStorage.setItem("cat", id);
  cat.setLook(CATS[id]);
}

function onCommand(name) {
  if (name.startsWith("cat:")) chooseCat(name.slice(4));
  else if (name === "mute") {
    settings.muted = !settings.muted;
    localStorage.setItem("muted", settings.muted ? "1" : "0");
    purr.setMuted(settings.muted);
  } else cat.command(name);
  syncMenu(); // refresh check marks
}
if (tauri) tauri.event.listen("cat-command", (e) => onCommand(e.payload));
window.pheobe = { cat, onCommand }; // for poking at it from devtools

// --- main loop ---
function render() {
  ctx.clearRect(0, 0, view.w, view.h);
  cat.draw(ctx, view.h);
}

let purring = false;
function frame() {
  cat.tick();
  if (cat.state === "purr" && !purring) purr.start(), (purring = true);
  if (cat.state !== "purr" && purring) purr.stop(), (purring = false);
  if (tall && !cat.airborne && !press) setTall(false, false); // landed: shrink back to a strip
  render();
  reportHitbox();
}

resize();
syncMenu();
setInterval(frame, TICK_MS);

// --- browser-preview controls ---
if (!tauri) {
  const bar = document.getElementById("preview-bar");
  const sel = bar.querySelector("select");
  for (const [id, c] of Object.entries(CATS)) sel.add(new Option(c.name, id, false, id === settings.cat));
  sel.onchange = () => chooseCat(sel.value);
  bar.querySelectorAll("button[data-cmd]").forEach((btn) => (btn.onclick = () => onCommand(btn.dataset.cmd)));
  bar.querySelectorAll("button[data-state]").forEach((btn) => (btn.onclick = () => cat.enter(btn.dataset.state)));
}
