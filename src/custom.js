// The "Custom…" window: pick a cat type and colors, watch the sitting cat change, and save it
// under a name. A name that's already one of your cats updates it; a new name adds a cat.
import { CATS, SPHYNX_SKIN } from "./core/cats/index.js";
import { layers, rasterize, resolvePalette, FRAME_W, FRAME_H } from "./core/sprites.js";
import { customCats, saveCustomCat, deleteCustomCat } from "./custom-cats.js";

const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
const startSelect = $("start");
const typeSelect = $("type");
const colorList = $("colors");
const nameInput = $("name");
const saveButton = $("save");
const deleteButton = $("delete");
const hint = $("hint");
const ctx = $("preview").getContext("2d");

// The palette entries, in the order they're listed. Sphynx cats only change the first three:
// their skin is part of the breed.
const ENTRIES = [
  { key: "o", label: "Outline", sphynx: true },
  { key: "e", label: "Eyes", sphynx: true },
  { key: "w", label: "Eye highlight", sphynx: true },
  { key: "f", label: "Fur" },
  { key: "s", label: "Stripes / markings", note: "same as fur for a solid color" },
  { key: "b", label: "Belly, muzzle, paws" },
  { key: "p", label: "Nose and inner ears" },
];

// What's being edited. `id` is set while editing one of your saved cats.
const state = { id: null, coat: "short", palette: { ...CATS.ginger.palette } };

// ---------- the color list ----------

const inputs = {};
for (const entry of ENTRIES) {
  const row = document.createElement("label");
  row.className = "color";
  row.dataset.key = entry.key;
  const what = document.createElement("span");
  what.className = "what";
  what.textContent = entry.label;
  const code = document.createElement("small");
  what.append(code);
  const input = document.createElement("input");
  input.type = "color";
  input.setAttribute("aria-label", entry.label);
  input.addEventListener("input", () => {
    state.palette[entry.key] = input.value;
    code.textContent = input.value;
    draw();
  });
  row.append(what, input);
  colorList.append(row);
  inputs[entry.key] = { input, code, row };
}
const sphynxNote = document.createElement("p");
sphynxNote.className = "note";
sphynxNote.textContent = "A Sphynx keeps its skin color; you can change its outline and eyes.";
colorList.append(sphynxNote);

function showColors() {
  const sphynx = state.coat === "sphynx";
  for (const entry of ENTRIES) {
    const { input, code, row } = inputs[entry.key];
    row.hidden = sphynx && !entry.sphynx;
    input.value = state.palette[entry.key];
    code.textContent = state.palette[entry.key];
  }
  sphynxNote.hidden = !sphynx;
}

// ---------- the preview ----------

/** The palette the cat is drawn with (a Sphynx always has Sphynx skin). */
function finalPalette() {
  if (state.coat !== "sphynx") return { ...state.palette };
  const { o, e, w } = state.palette;
  return { ...SPHYNX_SKIN, o, e, w };
}

let blink = false;
function draw() {
  const pal = resolvePalette(finalPalette());
  const img = rasterize(layers({ pose: "sit", coat: state.coat, head: blink ? "blink" : "open" }), pal, FRAME_W, FRAME_H);
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  ctx.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
}
// blink now and then, like the real one
setInterval(() => {
  blink = true;
  draw();
  setTimeout(() => ((blink = false), draw()), 160);
}, 4000);

// ---------- starting points ----------

function fillStart(selected) {
  startSelect.replaceChildren();
  const builtIn = document.createElement("optgroup");
  builtIn.label = "Pheobe's cats";
  for (const [id, c] of Object.entries(CATS)) builtIn.append(new Option(c.name, id));
  startSelect.append(builtIn);
  const mine = Object.entries(customCats());
  if (mine.length) {
    const group = document.createElement("optgroup");
    group.label = "Your cats";
    for (const [id, c] of mine) group.append(new Option(c.name, id));
    startSelect.append(group);
  }
  if (selected) startSelect.value = selected;
}

function load(id) {
  const mine = customCats();
  const c = mine[id] || CATS[id];
  if (!c) return;
  state.id = id in mine ? id : null;
  state.coat = c.coat || "short";
  // keep every color, also the ones a Sphynx doesn't use, for switching types
  state.palette = { ...CATS.ginger.palette, ...c.palette };
  typeSelect.value = state.coat;
  nameInput.value = state.id ? c.name : "";
  showColors();
  draw();
  updateButtons();
}

startSelect.addEventListener("change", () => {
  load(startSelect.value);
  setHint("");
});

typeSelect.addEventListener("change", () => {
  state.coat = typeSelect.value;
  showColors();
  draw();
});

// ---------- name and saving ----------

const norm = (s) => s.trim().toLowerCase();
/** The saved custom cat with this name, if any. */
function mineNamed(name) {
  return Object.entries(customCats()).find(([, c]) => norm(c.name) === norm(name))?.[0] ?? null;
}
const builtInNamed = (name) => Object.values(CATS).some((c) => norm(c.name) === norm(name));

function updateButtons() {
  const name = nameInput.value;
  const existing = name.trim() ? mineNamed(name) : null;
  saveButton.textContent = existing ? "Update" : "Add";
  saveButton.disabled = !name.trim() || builtInNamed(name);
  deleteButton.hidden = !existing;
  if (builtInNamed(name)) setHint("That name belongs to one of Pheobe's cats. Pick another one.", true);
  else if (hint.classList.contains("error")) setHint("");
}

function setHint(text, error = false) {
  hint.textContent = text;
  hint.classList.toggle("error", error);
}

nameInput.addEventListener("input", updateButtons);
nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !saveButton.disabled) saveButton.click();
});

function announce(payload) {
  if (tauri) tauri.event.emit("custom-cats", payload).catch(console.warn);
}

saveButton.addEventListener("click", () => {
  const name = nameInput.value.trim();
  if (!name || builtInNamed(name)) return;
  const existing = mineNamed(name);
  const id = saveCustomCat({ id: existing ?? undefined, name, coat: state.coat, palette: finalPalette() });
  state.id = id;
  fillStart(id);
  updateButtons();
  setHint(existing ? `Updated ✓ ${name} is on your desktop.` : `Added ✓ ${name} is on your desktop and in Choose cat.`);
  announce({ select: id });
});

deleteButton.addEventListener("click", () => {
  const id = mineNamed(nameInput.value);
  if (!id) return;
  const name = customCats()[id].name;
  deleteCustomCat(id);
  state.id = null;
  fillStart();
  load(startSelect.value);
  setHint(`Deleted ${name}.`);
  announce({});
});

// ---------- start ----------

// begin with the cat on the desktop (or Ginger), as a starting point for a new cat
const current = localStorage.getItem("cat");
fillStart();
const first = current && (current in CATS || current in customCats()) ? current : "ginger";
startSelect.value = first;
load(first);
nameInput.focus();
