// The cat's speech bubble: a list of reminders that went off, each with a "done" box.
import { formatWhen } from "./core/time.js";

const FADE_MS = 450;

export class Bubble {
  /**
   * @param {HTMLElement} el     the #bubble element
   * @param {object} handlers    onDone(key): a notice was ticked off,
   *                             onAllDone(): the user ticked off the last one
   */
  constructor(el, { onDone, onAllDone }) {
    this.el = el;
    this.list = el.querySelector("ul");
    this.title = el.querySelector(".title");
    this.onDone = onDone;
    this.onAllDone = onAllDone;
    this.notices = [];
    this.seen = new Set();
    this.leaving = new Set(); // ticked off, fading out
    this.first = true;
  }

  get open() {
    return !this.el.hidden;
  }

  /** New inbox from the shell. Returns true if a notice arrived that we haven't seen before. */
  update(inbox) {
    let fresh = false;
    for (const n of inbox) {
      if (!this.seen.has(n.key)) fresh = true;
      this.seen.add(n.key);
    }
    this.notices = inbox;
    this.render();
    if (fresh && !this.first) this.list.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    this.first = false;
    return fresh;
  }

  visible() {
    return this.notices.filter((n) => !this.leaving.has(n.key));
  }

  render() {
    const shown = this.visible();
    // keep fading items in place until their animation ends
    const keep = this.notices.filter((n) => !this.leaving.has(n.key) || this.list.querySelector(`[data-key="${n.key}"]`));
    this.el.hidden = shown.length === 0;
    if (!shown.length) return;
    this.title.textContent = shown.length === 1 ? "Meow! Don't forget:" : `Meow! ${shown.length} things to do:`;

    const existing = new Map([...this.list.children].map((li) => [li.dataset.key, li]));
    this.list.replaceChildren(...keep.map((n) => existing.get(String(n.key)) || this.item(n)));
  }

  item(n) {
    const li = document.createElement("li");
    li.dataset.key = n.key;
    li.title = "Click when done";
    const box = document.createElement("span");
    box.className = "box";
    const note = document.createElement("span");
    note.className = "note";
    note.textContent = n.note;
    const time = document.createElement("span");
    time.className = "time";
    time.textContent = formatWhen(n.at);
    li.append(box, note, time);
    li.addEventListener("click", () => this.done(n.key, li));
    return li;
  }

  done(key, li) {
    if (this.leaving.has(key)) return;
    this.leaving.add(key);
    li.classList.add("done");
    const last = this.visible().length === 0;
    this.title.textContent = last ? "Purrfect, all done!" : this.title.textContent;
    setTimeout(() => {
      li.remove();
      this.onDone(key);
      this.render();
      if (last && this.visible().length === 0) this.onAllDone();
    }, FADE_MS);
  }

  /**
   * Put the bubble above the cat.
   * @param {number} anchorX  x of the cat's head (CSS px)
   * @param {number} bottom   distance from the window's bottom edge to the cat's ears (CSS px)
   * @param {number} viewW    window width
   */
  place(anchorX, bottom, viewW) {
    if (!this.open) return;
    const w = this.el.offsetWidth;
    const left = Math.round(Math.min(Math.max(8, anchorX - w / 2), viewW - w - 8));
    const tail = Math.round(Math.min(Math.max(16, anchorX - left), w - 16));
    this.el.style.left = left + "px";
    this.el.style.bottom = Math.round(bottom) + "px";
    this.el.style.setProperty("--tail", tail + "px");
  }

  /** Clickable area, in CSS px (includes the tail). */
  rect() {
    if (!this.open) return null;
    const r = this.el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height + 14 };
  }
}
