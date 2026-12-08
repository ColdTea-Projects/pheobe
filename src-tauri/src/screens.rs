//! Screens: which monitor the cat lives on, and putting the window there.
//!
//! Every OS positions windows in its own "desktop units":
//!  * macOS: points (a Retina screen has 2 pixels per point),
//!  * Linux (X11 / XWayland): GDK logical pixels,
//!  * Windows: physical pixels.
//!
//! Tauri reports positions in physical pixels, but on macOS and Linux it converts with the
//! scale factor of whichever screen it is asking about (the cursor uses the primary screen's).
//! With screens of different sharpness, those numbers don't line up, so everything here is
//! converted back to desktop units first.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

/// A rectangle in desktop units.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

impl Rect {
    fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.x && x < self.x + self.w && y >= self.y && y < self.y + self.h
    }
    fn close_to(&self, o: &Rect) -> bool {
        (self.x - o.x).abs() < 2.0 && (self.y - o.y).abs() < 2.0 && (self.w - o.w).abs() < 2.0 && (self.h - o.h).abs() < 2.0
    }
}

/// Physical pixels per desktop unit, for a screen with this scale factor.
pub fn px_per_unit(scale: f64) -> f64 {
    if cfg!(windows) {
        1.0
    } else {
        scale
    }
}

#[derive(Clone, Debug)]
pub struct Screen {
    pub name: String,
    pub bounds: Rect,
    /// The usable part: without the menu bar, Dock, taskbar or panels.
    pub work: Rect,
    pub scale: f64,
    pub primary: bool,
}

impl Screen {
    fn from_monitor(m: &Monitor, primary: Option<&Monitor>) -> Self {
        let k = px_per_unit(m.scale_factor());
        let (p, s) = (m.position(), m.size());
        let wa = m.work_area();
        let bounds = Rect { x: p.x as f64 / k, y: p.y as f64 / k, w: s.width as f64 / k, h: s.height as f64 / k };
        Screen {
            name: m.name().cloned().unwrap_or_default(),
            bounds,
            work: Rect {
                x: wa.position.x as f64 / k,
                y: wa.position.y as f64 / k,
                w: wa.size.width as f64 / k,
                h: wa.size.height as f64 / k,
            },
            scale: m.scale_factor(),
            primary: primary.is_some_and(|pm| pm.position() == m.position() && pm.name() == m.name()),
        }
    }

    /// Menu label, e.g. "Screen 2 (main) · 1512×982".
    pub fn label(&self, index: usize) -> String {
        let main = if self.primary { " (main)" } else { "" };
        format!("Screen {}{main} · {}×{}", index + 1, self.bounds.w.round(), self.bounds.h.round())
    }
}

/// All screens, left to right (then top to bottom).
pub fn list(app: &AppHandle) -> Vec<Screen> {
    let primary = app.primary_monitor().ok().flatten();
    let mut screens: Vec<Screen> = app
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|m| Screen::from_monitor(m, primary.as_ref()))
        .collect();
    screens.sort_by(|a, b| (a.bounds.x, a.bounds.y).partial_cmp(&(b.bounds.x, b.bounds.y)).unwrap());
    screens
}

/// The mouse position in desktop units, if the OS tells us.
/// (Not available on native Wayland; Pheobe runs through XWayland there, see lib.rs.)
pub fn cursor(app: &AppHandle) -> Option<(f64, f64)> {
    let c = app.cursor_position().ok()?;
    let k = if cfg!(windows) { 1.0 } else { px_per_unit(app.primary_monitor().ok()??.scale_factor()) };
    Some((c.x / k, c.y / k))
}

/// The screen under the mouse pointer.
pub fn under_cursor(app: &AppHandle) -> Option<Screen> {
    let (x, y) = cursor(app)?;
    list(app).into_iter().find(|s| s.bounds.contains(x, y))
}

/// The window's position and size in desktop units.
pub fn window_rect(win: &WebviewWindow) -> Option<Rect> {
    let (p, s, scale) = (win.outer_position().ok()?, win.outer_size().ok()?, win.scale_factor().ok()?);
    let k = px_per_unit(scale);
    Some(Rect { x: p.x as f64 / k, y: p.y as f64 / k, w: s.width as f64 / k, h: s.height as f64 / k })
}

/// Move and resize the window (only if it isn't there already).
pub fn set_window_rect(win: &WebviewWindow, r: Rect) {
    if window_rect(win).is_some_and(|cur| cur.close_to(&r)) {
        return;
    }
    // position first, so the size is applied on the new screen
    if cfg!(target_os = "linux") {
        // Size first: the window manager won't place a window on a screen it doesn't fit on
        // (going from a big screen back to a small one). GTK also won't shrink a window that
        // isn't resizable; tao resets that flag after the window first appears, so set it here.
        let _ = win.set_resizable(true);
        let _ = win.set_size(LogicalSize::new(r.w, r.h));
        let _ = win.set_position(LogicalPosition::new(r.x, r.y));
    } else if cfg!(windows) {
        let _ = win.set_position(PhysicalPosition::new(r.x.round() as i32, r.y.round() as i32));
        let _ = win.set_size(PhysicalSize::new(r.w.round() as u32, r.h.round() as u32));
    } else {
        let _ = win.set_position(LogicalPosition::new(r.x, r.y));
        let _ = win.set_size(LogicalSize::new(r.w, r.h));
    }
}

// ---------- the chosen screen (remembered between runs) ----------

/// Which screen the user picked. Matched by name and position, then by name alone;
/// if it is unplugged the cat goes to the main screen (and comes back when it returns).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Choice {
    pub name: String,
    pub x: f64,
    pub y: f64,
}

impl Choice {
    pub fn of(s: &Screen) -> Self {
        Choice { name: s.name.clone(), x: s.bounds.x, y: s.bounds.y }
    }
}

/// Find the chosen screen, or the main one.
pub fn resolve(screens: &[Screen], choice: Option<&Choice>) -> Option<Screen> {
    let primary = || screens.iter().find(|s| s.primary).or(screens.first());
    let found = choice.and_then(|c| {
        screens
            .iter()
            .find(|s| s.name == c.name && (s.bounds.x - c.x).abs() < 1.0 && (s.bounds.y - c.y).abs() < 1.0)
            .or_else(|| screens.iter().find(|s| s.name == c.name))
    });
    found.or_else(primary).cloned()
}

fn choice_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("screen.json"))
}

pub fn load_choice(app: &AppHandle) -> Option<Choice> {
    serde_json::from_str(&std::fs::read_to_string(choice_file(app)?).ok()?).ok()
}

pub fn save_choice(app: &AppHandle, choice: &Choice) {
    let Some(file) = choice_file(app) else { return };
    if let Some(dir) = file.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_string(choice) {
        let _ = std::fs::write(file, json);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn screen(name: &str, x: f64, primary: bool) -> Screen {
        let r = Rect { x, y: 0.0, w: 1000.0, h: 800.0 };
        Screen { name: name.into(), bounds: r, work: r, scale: 1.0, primary }
    }

    #[test]
    fn resolves_choice_or_falls_back_to_main() {
        let screens = vec![screen("A", 0.0, true), screen("B", 1000.0, false), screen("B", 2000.0, false)];
        let pick = |c: Option<Choice>| resolve(&screens, c.as_ref()).unwrap().bounds.x;
        assert_eq!(pick(None), 0.0);
        assert_eq!(pick(Some(Choice { name: "B".into(), x: 2000.0, y: 0.0 })), 2000.0);
        // rearranged: same name, new place
        assert_eq!(pick(Some(Choice { name: "B".into(), x: 5000.0, y: 0.0 })), 1000.0);
        // unplugged
        assert_eq!(pick(Some(Choice { name: "C".into(), x: 0.0, y: 0.0 })), 0.0);
    }
}
