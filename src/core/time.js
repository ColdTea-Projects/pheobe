// Small time helpers shared by the reminders window and the speech bubble.

const UNITS = {
  d: 86400, day: 86400, days: 86400,
  h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600,
  m: 60, min: 60, mins: 60, minute: 60, minutes: 60,
  s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
};

/**
 * Parse a duration like "1h 23m 3s", "5s", "5min", "1.5h", "90" (minutes) or "1:30:00".
 * Returns milliseconds, or null if the text isn't a duration.
 */
export function parseDuration(text) {
  const s = text.trim().toLowerCase();
  if (!s) return null;
  // clock style: m:ss or h:mm:ss
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) {
    const parts = s.split(":").map(Number);
    if (parts.slice(1).some((p) => p >= 60)) return null;
    const secs = parts.reduce((total, p) => total * 60 + p, 0);
    return secs > 0 ? secs * 1000 : null;
  }
  const re = /(\d+(?:[.,]\d+)?)\s*([a-z]*)\s*/y;
  let secs = 0;
  let m;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    const n = Number(m[1].replace(",", "."));
    const unit = m[2] ? UNITS[m[2]] : 60; // a bare number means minutes
    if (!unit) return null;
    secs += n * unit;
  }
  if (re.lastIndex !== s.length || secs <= 0) return null;
  return Math.round(secs * 1000);
}

/** 5025000 -> "1h 23m 45s" */
export function formatDuration(ms) {
  let secs = Math.max(0, Math.round(ms / 1000));
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const parts = [];
  if (d) parts.push(d + "d");
  if (h) parts.push(h + "h");
  if (m) parts.push(m + "m");
  if (s || !parts.length) parts.push(s + "s");
  return parts.join(" ");
}

const pad = (n) => String(n).padStart(2, "0");

/** Date -> "25/12/2026" */
export const formatDate = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

/** Date -> "09:05" (24-hour) */
export const formatTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Parse a day-first date: "25/12/2026", "25.12.26", "5-1-2027", or "25/12" (this year).
 * Returns { y, m, d } (m: 1-12) or null if it isn't a real date.
 */
export function parseDate(text, now = new Date()) {
  const m = text.trim().match(/^(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{2}|\d{4}))?\.?$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = m[3] === undefined ? now.getFullYear() : Number(m[3]);
  if (m[3] && m[3].length === 2) y += 2000;
  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null; // 31/02
  return { y, m: mo, d };
}

/** Parse a 24-hour time: "14:30", "9:05", "14.30", "1430", "9" -> { h, min } or null. */
export function parseTime(text) {
  const s = text.trim();
  const m = s.match(/^(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?$/) || s.match(/^(\d{1,2})(\d{2})$/); // "930", "1430"
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  return h < 24 && min < 60 ? { h, min } : null;
}

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** "14:05", "Tomorrow 09:00", "Fri 12 Dec 18:30" (day first, 24-hour clock) */
export function formatWhen(ms, now = Date.now()) {
  const date = new Date(ms);
  const today = new Date(now);
  const time = formatTime(date);
  if (sameDay(date, today)) return time;
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (sameDay(date, tomorrow)) return `Tomorrow ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) return `Yesterday ${time}`;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const month = date.toLocaleDateString("en-GB", { month: "short" });
  const year = date.getFullYear() === today.getFullYear() ? "" : ` ${date.getFullYear()}`;
  const day = `${weekday} ${date.getDate()} ${month}${year}`;
  return `${day} ${time}`;
}
