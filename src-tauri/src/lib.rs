//! Pheobe desktop shell.
//!
//! The cat itself lives in the web code (src/). This shell:
//!  * puts a transparent, borderless, always-on-top window along the bottom of the screen
//!    (and stretches it to full height while the cat is carried around or falling),
//!  * lets clicks pass through the window everywhere except on the cat,
//!  * adds a tray / menu-bar icon with commands and a list of cats.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::Deserialize;
use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, Wry};

/// Height of the cat strip, in logical (CSS) pixels.
const STRIP_HEIGHT: f64 = 150.0;
const TRAY_ID: &str = "pheobe";

/// Where the cat currently is, in CSS pixels relative to the window (sent by the web code).
#[derive(Default, Clone, Copy)]
struct Hitbox {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

#[derive(Default)]
struct CatState {
    hitbox: Mutex<Option<Hitbox>>,
    /// While the cat is being dragged the window must keep receiving the mouse.
    grabbing: AtomicBool,
}

#[derive(Deserialize)]
struct CatEntry {
    id: String,
    name: String,
}

/// Set PHEOBE_DEBUG=1 to log messages between the page and the shell (to stderr).
fn debug() -> bool {
    std::env::var_os("PHEOBE_DEBUG").is_some()
}

#[tauri::command]
fn set_hitbox(state: tauri::State<CatState>, x: f64, y: f64, w: f64, h: f64) {
    let mut hb = state.hitbox.lock().unwrap();
    if debug() && hb.is_none() {
        eprintln!("[pheobe] first hitbox from page: {x},{y} {w}x{h}");
    }
    *hb = Some(Hitbox { x, y, w, h });
}

/// `tall`: cover the screen's full height (cat is in the air). `grabbing`: the mouse is holding the cat.
#[tauri::command]
fn set_window_mode(app: AppHandle, state: tauri::State<CatState>, tall: bool, grabbing: bool) {
    state.grabbing.store(grabbing, Ordering::Relaxed);
    if let Some(win) = app.get_webview_window("main") {
        if grabbing {
            let _ = win.set_ignore_cursor_events(false);
        }
        place_window(&win, tall);
    }
}

/// Rebuild the tray menu (cat list with check marks, mute / pause state).
#[tauri::command]
fn sync_menu(app: AppHandle, cats: Vec<CatEntry>, current: String, muted: bool, paused: bool) -> Result<(), String> {
    if debug() {
        eprintln!("[pheobe] sync_menu: {} cats, current={current}, muted={muted}, paused={paused}", cats.len());
    }
    let menu = build_menu(&app, &cats, &current, muted, paused).map_err(|e| e.to_string())?;
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Stretch the window across the bottom of the primary screen, just above the Dock / taskbar.
/// When `tall`, it covers the whole usable screen height instead (bottom edge stays put).
fn place_window(win: &WebviewWindow, tall: bool) {
    let Ok(Some(monitor)) = win.primary_monitor() else { return };
    let area = monitor.work_area();
    let strip = (STRIP_HEIGHT * monitor.scale_factor()).round() as u32;
    let height = if tall { area.size.height } else { strip.min(area.size.height) };
    let _ = win.set_size(PhysicalSize::new(area.size.width, height));
    let _ = win.set_position(PhysicalPosition::new(
        area.position.x,
        area.position.y + area.size.height as i32 - height as i32,
    ));
}

/// Make the window ignore the mouse unless the pointer is over the cat.
/// A click-through window gets no mouse events, so we poll the cursor position.
fn watch_cursor(app: AppHandle) {
    std::thread::spawn(move || {
        let mut ignoring: Option<bool> = None;
        loop {
            std::thread::sleep(Duration::from_millis(30));
            let Some(win) = app.get_webview_window("main") else { continue };
            let state = app.state::<CatState>();
            let over_cat = state.grabbing.load(Ordering::Relaxed) || {
                let (Ok(cursor), Ok(pos), Ok(scale)) =
                    (app.cursor_position(), win.outer_position(), win.scale_factor())
                else {
                    continue;
                };
                let lx = (cursor.x - pos.x as f64) / scale;
                let ly = (cursor.y - pos.y as f64) / scale;
                let hitbox = *state.hitbox.lock().unwrap();
                hitbox
                    .map(|h| lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h)
                    .unwrap_or(false)
            };
            let ignore = !over_cat;
            if ignoring != Some(ignore) && win.set_ignore_cursor_events(ignore).is_ok() {
                ignoring = Some(ignore);
            }
        }
    });
}

fn build_menu(app: &AppHandle, cats: &[CatEntry], current: &str, muted: bool, paused: bool) -> tauri::Result<Menu<Wry>> {
    let cat_items = cats
        .iter()
        .map(|c| CheckMenuItem::with_id(app, format!("cat:{}", c.id), &c.name, true, c.id == current, None::<&str>))
        .collect::<tauri::Result<Vec<_>>>()?;
    let cat_refs: Vec<&dyn IsMenuItem<Wry>> = cat_items.iter().map(|i| i as &dyn IsMenuItem<Wry>).collect();
    let choose = Submenu::with_items(app, "Choose cat", !cats.is_empty(), &cat_refs)?;

    let pause = CheckMenuItem::with_id(app, "pause", "Paused", true, paused, None::<&str>)?;
    let walk = MenuItem::with_id(app, "walk", "Go for a walk", true, None::<&str>)?;
    let nap = MenuItem::with_id(app, "nap", "Take a nap", true, None::<&str>)?;
    let mute = CheckMenuItem::with_id(app, "mute", "Mute purring", true, muted, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Pheobe", true, None::<&str>)?;
    Menu::with_items(app, &[&choose, &sep1, &walk, &nap, &pause, &mute, &sep2, &quit])
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_menu(app, &[], "", false, false)?;
    let mut tray = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Pheobe")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "quit" => app.exit(0),
            id => {
                let _ = app.emit("cat-command", id);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(CatState::default())
        .invoke_handler(tauri::generate_handler![set_hitbox, set_window_mode, sync_menu])
        .setup(|app| {
            // macOS: no Dock icon, just the menu-bar icon.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            build_tray(app.handle())?;

            let win = app.get_webview_window("main").expect("main window");
            place_window(&win, false);
            let _ = win.set_ignore_cursor_events(true);
            win.show()?;
            watch_cursor(app.handle().clone());
            if debug() {
                // round-trip check: the page should answer this event with a sync_menu call
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_secs(2));
                    eprintln!("[pheobe] sending test event to page");
                    let _ = handle.emit("cat-command", "ping");
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Pheobe");
}
