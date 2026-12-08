//! Reminders: notes scheduled for a date/time or after a timer (optionally repeating).
//!
//! The shell owns the list so that reminders keep firing on time and survive restarts.
//! It is saved as JSON in the app's data folder, on this computer only.
//! When a reminder is due it moves to the "inbox", which the cat shows in its speech
//! bubble until the user ticks it off.
//!
//! Pages get the whole state in a `reminders` event whenever it changes.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const PANEL_LABEL: &str = "reminders";
const MAX_NOTE_CHARS: usize = 500;
const MAX_REMINDERS: usize = 1000;
const MIN_REPEAT_MS: i64 = 1_000;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Reminder {
    pub id: u64,
    pub note: String,
    /// When it goes off next, in ms since the Unix epoch.
    pub due: i64,
    /// For repeating timers: the interval in ms.
    #[serde(default)]
    pub every: Option<i64>,
}

/// A reminder that went off and has not been ticked off yet.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Notice {
    pub key: u64,
    /// The reminder it came from.
    pub reminder: u64,
    pub note: String,
    /// When it went off, in ms since the Unix epoch.
    pub at: i64,
}

#[derive(Serialize, Deserialize, Default, Clone, Debug)]
pub struct Store {
    #[serde(default)]
    next_id: u64,
    #[serde(default)]
    pub reminders: Vec<Reminder>,
    #[serde(default)]
    pub inbox: Vec<Notice>,
}

impl Store {
    fn new_id(&mut self) -> u64 {
        self.next_id += 1;
        self.next_id
    }

    pub fn add(&mut self, note: &str, due: i64, every: Option<i64>) -> Result<u64, String> {
        let note = note.trim();
        if note.is_empty() {
            return Err("Write a note first.".into());
        }
        if note.chars().count() > MAX_NOTE_CHARS {
            return Err(format!("Notes can be at most {MAX_NOTE_CHARS} characters."));
        }
        if every.is_some_and(|e| e < MIN_REPEAT_MS) {
            return Err("A repeating timer needs at least 1 second.".into());
        }
        if self.reminders.len() >= MAX_REMINDERS {
            return Err("That's a lot of reminders! Remove some first.".into());
        }
        let id = self.new_id();
        self.reminders.push(Reminder { id, note: note.to_string(), due, every });
        Ok(id)
    }

    pub fn remove(&mut self, id: u64) -> bool {
        let before = self.reminders.len();
        self.reminders.retain(|r| r.id != id);
        self.reminders.len() != before
    }

    pub fn done(&mut self, key: u64) -> bool {
        let before = self.inbox.len();
        self.inbox.retain(|n| n.key != key);
        self.inbox.len() != before
    }

    /// Move every reminder that is due into the inbox. Returns true if anything changed.
    ///
    /// One-time reminders are removed; repeating ones are rescheduled for their next
    /// time after `now` (if the computer was asleep, missed repeats go off only once).
    /// A repeating reminder that is still in the inbox is not added twice: it moves to the bottom.
    pub fn fire_due(&mut self, now: i64) -> bool {
        let due: Vec<(u64, String)> =
            self.reminders.iter().filter(|r| r.due <= now).map(|r| (r.id, r.note.clone())).collect();
        if due.is_empty() {
            return false;
        }
        for (reminder, note) in due {
            self.inbox.retain(|n| n.reminder != reminder);
            let key = self.new_id();
            self.inbox.push(Notice { key, reminder, note, at: now });
        }
        self.reminders.retain_mut(|r| {
            if r.due > now {
                return true;
            }
            match r.every {
                Some(every) => {
                    r.due += ((now - r.due) / every + 1) * every;
                    true
                }
                None => false,
            }
        });
        true
    }
}

pub struct Reminders {
    store: Mutex<Store>,
    file: Option<PathBuf>,
    /// The cat page is listening, so reminders can go off.
    ready: AtomicBool,
}

impl Reminders {
    pub fn load(app: &AppHandle) -> Self {
        let file = app.path().app_data_dir().ok().map(|d| d.join("reminders.json"));
        let store = file
            .as_ref()
            .and_then(|f| std::fs::read_to_string(f).ok())
            .and_then(|text| match serde_json::from_str(&text) {
                Ok(store) => Some(store),
                Err(e) => {
                    eprintln!("[pheobe] reminders.json is damaged ({e}); keeping a copy as reminders.json.bak");
                    let f = file.as_ref().unwrap();
                    let _ = std::fs::copy(f, f.with_extension("json.bak"));
                    None
                }
            })
            .unwrap_or_default();
        Reminders { store: Mutex::new(store), file, ready: AtomicBool::new(false) }
    }

    /// Change the store, then save it and tell the pages (only if `change` returns true).
    fn update<T>(&self, app: &AppHandle, change: impl FnOnce(&mut Store) -> (bool, T)) -> T {
        let mut store = self.store.lock().unwrap();
        let (changed, result) = change(&mut store);
        if changed {
            self.save(&store);
            let _ = app.emit("reminders", &*store);
        }
        result
    }

    fn save(&self, store: &Store) {
        let Some(file) = &self.file else { return };
        let write = || -> std::io::Result<()> {
            if let Some(dir) = file.parent() {
                std::fs::create_dir_all(dir)?;
            }
            let tmp = file.with_extension("json.tmp");
            std::fs::write(&tmp, serde_json::to_vec_pretty(store)?)?;
            std::fs::rename(&tmp, file)
        };
        if let Err(e) = write() {
            eprintln!("[pheobe] could not save reminders: {e}");
        }
    }
}

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

/// Current reminders and inbox. When the cat page asks, reminders start going off.
#[tauri::command]
pub fn reminders_get(window: WebviewWindow, state: tauri::State<Reminders>) -> Store {
    if window.label() == "main" {
        state.ready.store(true, Ordering::Relaxed);
    }
    state.store.lock().unwrap().clone()
}

#[tauri::command]
pub fn reminder_add(app: AppHandle, state: tauri::State<Reminders>, note: String, due: i64, every: Option<i64>) -> Result<u64, String> {
    state.update(&app, |s| match s.add(&note, due, every) {
        Ok(id) => (true, Ok(id)),
        Err(e) => (false, Err(e)),
    })
}

#[tauri::command]
pub fn reminder_remove(app: AppHandle, state: tauri::State<Reminders>, id: u64) {
    state.update(&app, |s| (s.remove(id), ()));
}

#[tauri::command]
pub fn notice_done(app: AppHandle, state: tauri::State<Reminders>, key: u64) {
    state.update(&app, |s| (s.done(key), ()));
}

/// Check twice a second for reminders that are due.
pub fn start(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(500));
        let state = app.state::<Reminders>();
        if !state.ready.load(Ordering::Relaxed) {
            continue;
        }
        let now = now_ms();
        state.update(&app, |s| {
            let fired = s.fire_due(now);
            if fired && crate::debug() {
                eprintln!("[pheobe] reminder went off; inbox: {:?}", s.inbox.iter().map(|n| &n.note).collect::<Vec<_>>());
            }
            (fired, ())
        });
    });
}

/// Show the reminders window (create it the first time).
pub fn open_panel(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(PANEL_LABEL) {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }
    let built = WebviewWindowBuilder::new(app, PANEL_LABEL, WebviewUrl::App("reminders.html".into()))
        .title("Pheobe Reminders")
        .inner_size(400.0, 600.0)
        .min_inner_size(340.0, 420.0)
        .center()
        .focused(true)
        .build();
    match built {
        Ok(win) => {
            let _ = win.set_focus();
        }
        Err(e) => eprintln!("[pheobe] could not open the reminders window: {e}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_time_reminder_fires_once() {
        let mut s = Store::default();
        s.add("tea", 1_000, None).unwrap();
        assert!(!s.fire_due(999));
        assert!(s.fire_due(1_000));
        assert!(s.reminders.is_empty());
        assert_eq!(s.inbox.len(), 1);
        assert_eq!(s.inbox[0].note, "tea");
        assert!(!s.fire_due(5_000));
    }

    #[test]
    fn repeating_reminder_reschedules_and_does_not_pile_up() {
        let mut s = Store::default();
        s.add("stretch", 1_000, Some(1_000)).unwrap();
        s.add("water", 10_000, None).unwrap();
        assert!(s.fire_due(1_200));
        assert_eq!(s.reminders[0].due, 2_000);
        // asleep for a while: goes off once, next time is in the future
        assert!(s.fire_due(10_500));
        assert_eq!(s.reminders.len(), 1);
        assert_eq!(s.reminders[0].due, 11_000);
        let notes: Vec<_> = s.inbox.iter().map(|n| n.note.as_str()).collect();
        assert_eq!(notes, ["stretch", "water"]); // one "stretch", re-added at the bottom
        let key = s.inbox[0].key;
        assert!(s.done(key));
        assert!(!s.done(key));
        assert_eq!(s.inbox.len(), 1);
    }

    #[test]
    fn validates_input() {
        let mut s = Store::default();
        assert!(s.add("   ", 1, None).is_err());
        assert!(s.add("x", 1, Some(10)).is_err());
        assert!(s.add(&"x".repeat(MAX_NOTE_CHARS + 1), 1, None).is_err());
        let id = s.add("  ok  ", 1, None).unwrap();
        assert_eq!(s.reminders[0].note, "ok");
        assert!(s.remove(id));
        assert!(!s.remove(id));
    }
}
