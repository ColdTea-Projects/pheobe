// The reminders window: add reminders and see / remove the upcoming ones.
// The list itself lives in the desktop shell (src-tauri/src/reminders.rs).
import { parseDuration, formatDuration, formatWhen } from "./core/time.js";
import { DateField, TimeField } from "./datetime-fields.js";

const tauri = window.__TAURI__;
const invoke = (cmd, args) => (tauri ? tauri.core.invoke(cmd, args) : Promise.reject("Reminders only work in the desktop app."));
const $ = (id) => document.getElementById(id);

const form = $("form");
const kinds = form.querySelectorAll('input[name="kind"]');
const dateField = new DateField($("date"));
const timeField = new TimeField($("time"));
const durationInput = $("duration");
const repeatInput = $("repeat");
const noteInput = $("note");
const hint = $("hint");
const list = $("list");
const empty = $("empty");

let holdHint = 0; // keep a message ("Added ✓", an error) on screen for a moment

const kind = () => form.querySelector('input[name="kind"]:checked').value;

// Default date/time: the next full hour.
function resetDate() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  dateField.set(d);
  timeField.set(d);
}
// after picking a day in the calendar, go on to the time
$("date").addEventListener("picked", () => timeField.focus());

/** Read the form: { due, every } or { error }. */
function readWhen(now = Date.now()) {
  if (kind() === "date") {
    const d = dateField.value;
    if (!d) return { error: "Pick a date (day / month / year)." };
    const t = timeField.value;
    if (!t) return { error: "Pick a time (hours : minutes, 24-hour)." };
    const due = new Date(d.y, d.m - 1, d.d, t.h, t.min).getTime();
    if (due <= now) return { error: "That time has already passed." };
    return { due, every: null };
  }
  const text = durationInput.value;
  if (!text.trim()) return { error: "Set a timer, e.g. 1h 23m 3s, 5min or 45s." };
  const ms = parseDuration(text);
  if (!ms) return { error: `I don't understand "${text.trim()}". Try 1h 23m 3s, 5min or 45s.` };
  if (ms < 1000) return { error: "The timer must be at least 1 second." };
  return { due: now + ms, every: repeatInput.checked ? ms : null };
}

/** Live preview of when the reminder will go off. */
function updateHint() {
  hint.classList.remove("error");
  const k = kind();
  if (k === "timer" && !durationInput.value.trim()) return (hint.textContent = "");
  const w = readWhen();
  if (w.error) {
    // don't nag while a date or timer is still being typed in
    const typing = k === "date" ? !dateField.value || !timeField.value : false;
    hint.textContent = typing ? "" : w.error;
    hint.classList.toggle("error", !typing);
    return;
  }
  const inText = `in ${formatDuration(w.due - Date.now())}`;
  hint.textContent = w.every
    ? `Every ${formatDuration(w.every)}, first ${inText} (${formatWhen(w.due)})`
    : k === "timer"
      ? `Goes off ${inText} (${formatWhen(w.due)})`
      : `Goes off ${inText}`;
}

function showKind() {
  const k = kind();
  kinds.forEach((r) => r.parentElement.classList.toggle("on", r.checked));
  $("date-row").hidden = k !== "date";
  $("timer-row").hidden = k !== "timer";
  updateHint();
}
kinds.forEach((r) => r.addEventListener("change", () => {
  showKind();
  (kind() === "date" ? dateField.dd : durationInput).focus();
}));
for (const el of [$("date"), $("time"), durationInput, repeatInput])
  el.addEventListener("input", () => ((holdHint = 0), updateHint()));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const w = readWhen();
  holdHint = Date.now() + 2500;
  if (w.error) {
    hint.textContent = w.error;
    hint.classList.add("error");
    return;
  }
  if (!noteInput.value.trim()) {
    hint.textContent = "Write a note too, so I know what to remind you of.";
    hint.classList.add("error");
    noteInput.focus();
    return;
  }
  try {
    await invoke("reminder_add", { note: noteInput.value, due: w.due, every: w.every });
    noteInput.value = "";
    noteInput.focus();
    hint.classList.remove("error");
    hint.textContent = "Added ✓";
  } catch (err) {
    hint.textContent = String(err);
    hint.classList.add("error");
  }
});

// ---------- the list ----------

let reminders = [];

function whenText(r, now) {
  const left = `in ${formatDuration(r.due - now)}`;
  return r.every ? `Every ${formatDuration(r.every)} · next ${left}` : `${formatWhen(r.due, now)} · ${left}`;
}

function render() {
  const now = Date.now();
  list.replaceChildren(
    ...[...reminders]
      .sort((a, b) => a.due - b.due)
      .map((r) => {
        const li = document.createElement("li");
        li.dataset.id = r.id;
        const icon = document.createElement("span");
        icon.className = "icon";
        icon.textContent = r.every ? "🔁" : "⏰";
        const text = document.createElement("div");
        text.className = "text";
        const note = document.createElement("div");
        note.className = "note";
        note.textContent = r.note;
        const when = document.createElement("div");
        when.className = "when";
        when.textContent = whenText(r, now);
        text.append(note, when);
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "✕";
        del.title = "Remove";
        del.setAttribute("aria-label", `Remove "${r.note}"`);
        del.onclick = () => invoke("reminder_remove", { id: r.id }).catch(console.warn);
        li.append(icon, text, del);
        return li;
      }),
  );
  empty.hidden = reminders.length > 0;
}

// Count down once a second.
setInterval(() => {
  const now = Date.now();
  for (const li of list.children) {
    const r = reminders.find((x) => x.id === Number(li.dataset.id));
    if (r) li.querySelector(".when").textContent = whenText(r, now);
  }
  if (now > holdHint) updateHint();
}, 1000);

function apply(state) {
  reminders = state.reminders;
  render();
}

resetDate();
showKind();
noteInput.focus();
render();
if (tauri) {
  tauri.event.listen("reminders", (e) => apply(e.payload));
  invoke("reminders_get").then(apply).catch(console.warn);
} else {
  hint.textContent = "Reminders only work in the desktop app.";
}
