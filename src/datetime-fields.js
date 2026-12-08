// Date and time boxes for the reminders window, always day/month/year and 24-hour.
// (The browser's own date/time inputs follow the system's region, often US, and can't be told otherwise.)
//
// Each box is a row of small number parts ("segments"): type digits and it moves on by itself,
// ↑/↓ step the value, ←/→ and Backspace move between parts. The 📅 button opens a month calendar.

const pad = (n, len = 2) => String(n).padStart(len, "0");

/**
 * Wire up number parts that behave like one field.
 * parts: [{ el, len, min, max }] where max may be a function (days in the month).
 */
function segments(parts, onChange) {
  const changed = (el) => {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    onChange?.();
  };
  const maxOf = (p) => (typeof p.max === "function" ? p.max() : p.max);

  parts.forEach((p, i) => {
    const { el, len } = p;
    const prev = parts[i - 1]?.el;
    const next = parts[i + 1]?.el;
    el.maxLength = len;
    el.inputMode = "numeric";
    el.autocomplete = "off";
    el.spellcheck = false;

    el.addEventListener("focus", () => el.select());
    el.addEventListener("beforeinput", (e) => {
      if (e.data && /\D/.test(e.data)) {
        e.preventDefault();
        if (/[/.:\-\s]/.test(e.data) && el.value) next?.focus(); // "/" or ":" jumps on
      }
    });
    el.addEventListener("input", () => {
      el.value = el.value.replace(/\D/g, "").slice(0, len);
      const v = el.value;
      // move on once the part is complete, or when no other digit could follow ("4" as a day)
      const done = v.length === len || (len === 2 && v.length === 1 && Number(v) * 10 > maxOf(p));
      if (done && next) next.focus();
    });
    el.addEventListener("blur", () => {
      if (!el.value) return;
      const n = Math.min(Math.max(Number(el.value), p.min), maxOf(p));
      el.value = len === 4 ? String(n) : pad(n, len);
      changed(el);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const lo = p.min, hi = maxOf(p);
        let n = el.value ? Number(el.value) : e.key === "ArrowUp" ? lo - 1 : hi + 1;
        n += e.key === "ArrowUp" ? 1 : -1;
        if (n > hi) n = lo;
        if (n < lo) n = hi;
        el.value = len === 4 ? String(n) : pad(n, len);
        el.select();
        changed(el);
      } else if (e.key === "ArrowLeft" && prev && el.selectionStart === 0) {
        e.preventDefault();
        prev.focus();
      } else if (e.key === "ArrowRight" && next && el.selectionEnd === el.value.length) {
        e.preventDefault();
        next.focus();
      } else if (e.key === "Backspace" && prev && !el.value) {
        e.preventDefault();
        prev.focus();
      }
    });
  });
}

const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m: 1-12

/** The date box: dd / mm / yyyy and a calendar. */
export class DateField {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this.dd = root.querySelector("[data-part=day]");
    this.mm = root.querySelector("[data-part=month]");
    this.yyyy = root.querySelector("[data-part=year]");
    const year = () => Number(this.yyyy.value) || new Date().getFullYear();
    const month = () => Number(this.mm.value) || 1;
    segments(
      [
        { el: this.dd, len: 2, min: 1, max: () => (this.mm.value ? daysIn(year(), month()) : 31) },
        { el: this.mm, len: 2, min: 1, max: 12 },
        { el: this.yyyy, len: 4, min: 1970, max: 2999 },
      ],
      onChange,
    );
    // clicking the box's padding goes to the first part
    root.addEventListener("mousedown", (e) => {
      if (e.target === root) e.preventDefault(), this.dd.focus();
    });

    this.button = root.querySelector(".cal-button");
    this.popup = root.querySelector(".calendar");
    this.button.addEventListener("click", () => (this.popup.hidden ? this.openCalendar() : this.closeCalendar()));
    // close on a click anywhere else, or Esc
    document.addEventListener("mousedown", (e) => {
      if (!this.popup.hidden && !this.popup.contains(e.target) && !this.button.contains(e.target)) this.closeCalendar();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.popup.hidden) this.closeCalendar(), this.button.focus();
    });
  }

  /** { y, m, d } or null if incomplete / not a real date. */
  get value() {
    const d = Number(this.dd.value), m = Number(this.mm.value), y = Number(this.yyyy.value);
    if (!d || !m || this.yyyy.value.length !== 4) return null;
    if (m > 12 || d > daysIn(y, m)) return null;
    return { y, m, d };
  }

  set(date) {
    this.dd.value = pad(date.getDate());
    this.mm.value = pad(date.getMonth() + 1);
    this.yyyy.value = String(date.getFullYear());
    this.onChange?.();
  }

  openCalendar() {
    const v = this.value;
    const base = v ? new Date(v.y, v.m - 1, 1) : new Date();
    this.shown = { y: base.getFullYear(), m: base.getMonth() }; // m: 0-11
    this.renderCalendar();
    this.popup.hidden = false;
    this.button.setAttribute("aria-expanded", "true");
  }

  closeCalendar() {
    this.popup.hidden = true;
    this.button.setAttribute("aria-expanded", "false");
  }

  renderCalendar() {
    const { y, m } = this.shown;
    const first = new Date(y, m, 1);
    const title = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const picked = this.value;

    const head = document.createElement("div");
    head.className = "cal-head";
    const nav = (label, delta, aria) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-label", aria);
      b.onclick = () => {
        const d = new Date(this.shown.y, this.shown.m + delta, 1);
        this.shown = { y: d.getFullYear(), m: d.getMonth() };
        this.renderCalendar();
      };
      return b;
    };
    const name = document.createElement("span");
    name.textContent = title;
    head.append(nav("‹", -1, "Previous month"), name, nav("›", 1, "Next month"));

    const grid = document.createElement("div");
    grid.className = "cal-grid";
    for (const w of ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]) {
      const s = document.createElement("span");
      s.className = "cal-wd";
      s.textContent = w;
      grid.append(s);
    }
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    for (let i = 0; i < lead; i++) grid.append(document.createElement("span"));
    for (let d = 1; d <= daysIn(y, m + 1); d++) {
      const date = new Date(y, m, d);
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = d;
      if (date < today) b.disabled = true;
      if (date.getTime() === today.getTime()) b.classList.add("today");
      if (picked && picked.y === y && picked.m === m + 1 && picked.d === d) b.classList.add("picked");
      b.onclick = () => {
        this.set(date);
        this.dd.dispatchEvent(new Event("input", { bubbles: true }));
        this.closeCalendar();
        this.root.dispatchEvent(new CustomEvent("picked", { bubbles: true }));
      };
      grid.append(b);
    }
    this.popup.replaceChildren(head, grid);
  }
}

/** The time box: HH : MM, 24-hour. */
export class TimeField {
  constructor(root, onChange) {
    this.onChange = onChange;
    this.hh = root.querySelector("[data-part=hour]");
    this.mi = root.querySelector("[data-part=minute]");
    segments(
      [
        { el: this.hh, len: 2, min: 0, max: 23 },
        { el: this.mi, len: 2, min: 0, max: 59 },
      ],
      onChange,
    );
    root.addEventListener("mousedown", (e) => {
      if (e.target === root) e.preventDefault(), this.hh.focus();
    });
  }

  /** { h, min } or null if incomplete. */
  get value() {
    if (!this.hh.value || !this.mi.value) return null;
    const h = Number(this.hh.value), min = Number(this.mi.value);
    return h < 24 && min < 60 ? { h, min } : null;
  }

  set(date) {
    this.hh.value = pad(date.getHours());
    this.mi.value = pad(date.getMinutes());
    this.onChange?.();
  }

  focus() {
    this.hh.focus();
  }
}
