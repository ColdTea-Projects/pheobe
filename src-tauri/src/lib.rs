//! Pheobe desktop shell.
//!
//! The cat itself lives in the web code (src/). This shell:
//!  * puts a transparent, borderless, always-on-top window along the bottom of the screen
//!    (and stretches it to full height while the cat is carried around or falling),
//!  * lets clicks pass through the window everywhere except on the cat,
//!  * adds a tray / menu-bar icon with commands and a list of cats,
//!  * keeps the reminders and tells the cat when one is due (see reminders.rs),
//!  * moves the cat to another screen on request (see screens.rs).

mod reminders;
mod screens;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::Deserialize;
use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow, Wry};

/// Height of the cat strip, in logical (CSS) pixels.
const STRIP_HEIGHT: f64 = 150.0;
/// Windows / Linux: keep the window full height all the time. Resizing it when the cat is picked
/// up or starts talking makes the page jump for a moment there (the web view redraws late).
/// The window is click-through except on the cat, so its size doesn't matter to the user.
const ALWAYS_TALL: bool = !cfg!(target_os = "macos");
const TRAY_ID: &str = "pheobe";

/// A clickable area (the cat, its speech bubble), in CSS pixels relative to the window.
#[derive(Default, Clone, Copy, Deserialize)]
struct Hitbox {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

#[derive(Default)]
struct CatState {
    hitboxes: Mutex<Vec<Hitbox>>,
    /// Width of the page in CSS pixels (Linux: to convert to window pixels if the page is zoomed).
    page_width: Mutex<f64>,
    /// While the cat is being dragged the window must keep receiving the mouse.
    grabbing: AtomicBool,
    /// Full screen height (cat in the air or talking) instead of a strip.
    tall: AtomicBool,
    /// The screen the user moved the cat to (None: the main screen).
    screen: Mutex<Option<screens::Choice>>,
    /// What the page last told us about the menu, so the shell can rebuild it (e.g. screens change).
    menu: Mutex<MenuArgs>,
}

#[derive(Deserialize, Clone)]
struct CatEntry {
    id: String,
    name: String,
}

#[derive(Default, Clone)]
struct MenuArgs {
    cats: Vec<CatEntry>,
    current: String,
    muted: bool,
    asleep: bool,
}

/// Set PHEOBE_DEBUG=1 to log messages between the page and the shell (to stderr).
pub(crate) fn debug() -> bool {
    std::env::var_os("PHEOBE_DEBUG").is_some()
}

/// The areas of the window that should catch the mouse; everywhere else clicks pass through.
#[tauri::command]
fn set_hitboxes(_app: AppHandle, state: tauri::State<CatState>, rects: Vec<Hitbox>, view_w: Option<f64>) {
    if let Some(w) = view_w {
        *state.page_width.lock().unwrap() = w;
    }
    let mut hb = state.hitboxes.lock().unwrap();
    if debug() && hb.len() != rects.len() {
        let list: Vec<String> = rects.iter().map(|r| format!("{},{} {}x{}", r.x, r.y, r.w, r.h)).collect();
        eprintln!("[pheobe] hitboxes from page: {}", list.join(" | "));
    }
    *hb = rects;
    drop(hb);
    #[cfg(target_os = "linux")]
    linux_input_shape(&_app);
}

/// Linux: show only what the page draws right now (the cat's pixels and the bubble).
/// With some drivers (NVIDIA on X11) pixels of a see-through window that turn transparent are
/// never erased, so old frames pile up as trails; outside the window's shape they aren't shown.
/// Elsewhere this does nothing (the page only calls it on Linux).
#[tauri::command]
#[cfg_attr(not(target_os = "linux"), allow(unused_variables))]
fn set_shape(_app: AppHandle, rects: Vec<Hitbox>, view_w: f64) {
    #[cfg(target_os = "linux")]
    {
        use gtk::cairo::{RectangleInt, Region};
        use gtk::prelude::*;
        if std::env::var_os("PHEOBE_NO_CLIP").is_some() {
            return;
        }
        let Some(win) = _app.get_webview_window("main") else { return };
        let _ = _app.run_on_main_thread(move || {
            let Ok(gtk_window) = win.gtk_window() else { return };
            let Some(gdk_window) = gtk_window.window() else { return };
            // CSS pixels -> window pixels (1 unless WebKit still zooms the page)
            let k = if view_w > 0.0 { gdk_window.width() as f64 / view_w } else { 1.0 };
            let list: Vec<RectangleInt> = rects
                .iter()
                .filter(|r| r.w > 0.0 && r.h > 0.0)
                .map(|r| {
                    let (x0, y0) = ((r.x * k).round() as i32, (r.y * k).round() as i32);
                    let (x1, y1) = (((r.x + r.w) * k).round() as i32, ((r.y + r.h) * k).round() as i32);
                    RectangleInt::new(x0, y0, (x1 - x0).max(1), (y1 - y0).max(1))
                })
                .collect();
            static LOGGED: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
            let n = LOGGED.fetch_add(1, Ordering::Relaxed);
            if debug() && (n < 3 || n % 500 == 0) {
                eprintln!("[pheobe] window shape: {} rectangles (zoom {k:.3})", list.len());
            }
            gdk_window.shape_combine_region(Some(&Region::create_rectangles(&list)), 0, 0);
        });
    }
}

/// Linux: make only the cat and its bubble clickable, using the window's input shape.
/// (tao can make a window click-through on Linux, but not switch it back, and the
/// mouse position that the other systems use isn't reliable on Wayland desktops.)
#[cfg(target_os = "linux")]
fn linux_input_shape(app: &AppHandle) {
    use gtk::cairo::{RectangleInt, Region};
    use gtk::prelude::*;

    let state = app.state::<CatState>();
    let hitboxes: Option<Vec<Hitbox>> = if state.grabbing.load(Ordering::Relaxed) {
        None // carrying the cat: the whole window follows the mouse
    } else {
        Some(state.hitboxes.lock().unwrap().clone())
    };
    let page_width = *state.page_width.lock().unwrap();
    // PHEOBE_NO_SHAPE=1: leave the whole window clickable (for testing)
    if std::env::var_os("PHEOBE_NO_SHAPE").is_some() {
        return;
    }
    let Some(win) = app.get_webview_window("main") else { return };
    let _ = app.run_on_main_thread(move || {
        let Ok(gtk_window) = win.gtk_window() else {
            return eprintln!("[pheobe] input shape: no GTK window");
        };
        let Some(gdk_window) = gtk_window.window() else {
            return eprintln!("[pheobe] input shape: GTK window not realized");
        };
        // CSS pixels -> window pixels (they differ if WebKit zooms the page, e.g. large-text settings)
        let k = if page_width > 0.0 { gdk_window.width() as f64 / page_width } else { 1.0 };
        linux_undo_zoom(&win, k, page_width);
        let rects: Option<Vec<RectangleInt>> = hitboxes.map(|list| {
            list.iter()
                .map(|h| {
                    let (x, y) = ((h.x * k).floor(), (h.y * k).floor());
                    let (w, h) = ((h.w * k).ceil() + 1.0, (h.h * k).ceil() + 1.0);
                    RectangleInt::new(x as i32, y as i32, w as i32, h as i32)
                })
                .collect()
        });
        static LOGGED: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let n = LOGGED.fetch_add(1, Ordering::Relaxed);
        if debug() && (n < 6 || n % 50 == 0) {
            let list: Vec<String> =
                rects.iter().flatten().map(|r| format!("{},{} {}x{}", r.x(), r.y(), r.width(), r.height())).collect();
            eprintln!(
                "[pheobe] input shape: {} (page zoom {k:.3}, gdk window {}x{} at {:?}, scale {}, webview {:?})",
                if rects.is_some() { list.join(" | ") } else { "whole window".into() },
                gdk_window.width(),
                gdk_window.height(),
                gdk_window.position(),
                gdk_window.scale_factor(),
                gtk_window.child().map(|c| (c.allocation().x(), c.allocation().y(), c.allocation().width(), c.allocation().height())),
            );
        }
        let region = match rects {
            Some(rects) => Region::create_rectangles(&rects),
            None => Region::create_rectangle(&RectangleInt::new(0, 0, 100_000, 100_000)),
        };
        gdk_window.input_shape_combine_region(&region, 0, 0);
    });
}

/// WebKitGTK scales pages by the desktop's text-scaling factor (e.g. 125%), and `set_zoom(1.0)`
/// doesn't undo it. A zoomed page blurs the pixel art and leaves trails, so zoom by the inverse.
/// `k` must be seen a few times in a row (not mid-resize), and once per page width (not before
/// the page has re-laid-out after the last change).
#[cfg(target_os = "linux")]
fn linux_undo_zoom(win: &tauri::WebviewWindow, k: f64, page_width: f64) {
    struct Fix {
        zoom: f64,
        last_k: f64,
        seen: u32,
        fixed_at_width: f64,
    }
    static FIX: Mutex<Fix> = Mutex::new(Fix { zoom: 1.0, last_k: 0.0, seen: 0, fixed_at_width: -1.0 });
    if std::env::var_os("PHEOBE_KEEP_ZOOM").is_some() || page_width <= 0.0 {
        return;
    }
    let mut f = FIX.lock().unwrap();
    if (k - f.last_k).abs() < 0.005 {
        f.seen += 1;
    } else {
        f.last_k = k;
        f.seen = 1;
    }
    if (k - 1.0).abs() > 0.02 && f.seen >= 3 && page_width != f.fixed_at_width {
        let zoom = (f.zoom / k).clamp(0.25, 4.0);
        if debug() {
            eprintln!("[pheobe] page is zoomed {k:.3}x: setting WebKit zoom {:.3} -> {zoom:.3}", f.zoom);
        }
        f.zoom = zoom;
        f.fixed_at_width = page_width;
        f.seen = 0;
        let _ = win.set_zoom(zoom);
    }
}

/// The page reports mouse presses here (logged with PHEOBE_DEBUG=1).
#[tauri::command]
fn debug_log(message: String) {
    if debug() {
        eprintln!("[pheobe] page: {message}");
    }
}

/// Linux: stay above other windows. The "always on top" flag given when the window is created
/// (hidden) isn't always honoured once it is shown, and window managers can drop it later, so
/// check the window's state and ask again when it's missing.
#[cfg(target_os = "linux")]
fn linux_keep_above(app: &AppHandle) {
    use gtk::prelude::*;
    let Some(win) = app.get_webview_window("main") else { return };
    let _ = app.run_on_main_thread(move || {
        let Ok(gtk_window) = win.gtk_window() else { return };
        let Some(gdk_window) = gtk_window.window() else { return };
        static LAST: Mutex<String> = Mutex::new(String::new());
        let state = format!("{:?}", gdk_window.state());
        if debug() && *LAST.lock().unwrap() != state {
            eprintln!("[pheobe] window state: {state}");
            *LAST.lock().unwrap() = state;
        }
        if !gdk_window.state().contains(gtk::gdk::WindowState::ABOVE) {
            if debug() {
                eprintln!("[pheobe] window isn't kept above others ({:?}); asking again", gdk_window.state());
            }
            gtk_window.set_keep_above(false);
            gtk_window.set_keep_above(true);
            gtk_window.stick(); // and on every workspace
        }
    });
}

/// `tall`: cover the screen's full height (cat is in the air). `grabbing`: the mouse is holding the cat.
#[tauri::command]
fn set_window_mode(app: AppHandle, state: tauri::State<CatState>, tall: bool, grabbing: bool) {
    state.grabbing.store(grabbing, Ordering::Relaxed);
    state.tall.store(tall, Ordering::Relaxed);
    if let Some(win) = app.get_webview_window("main") {
        #[cfg(not(target_os = "linux"))]
        if grabbing {
            let _ = win.set_ignore_cursor_events(false);
        }
        #[cfg(target_os = "linux")]
        linux_input_shape(&app);
        place_window(&win);
    }
}

/// Rebuild the tray menu (cat list with check marks, mute state, Sleep / Wake up).
#[tauri::command]
fn sync_menu(app: AppHandle, cats: Vec<CatEntry>, current: String, muted: bool, asleep: bool) -> Result<(), String> {
    if debug() {
        eprintln!("[pheobe] sync_menu: {} cats, current={current}, muted={muted}, asleep={asleep}", cats.len());
    }
    *app.state::<CatState>().menu.lock().unwrap() = MenuArgs { cats, current, muted, asleep };
    refresh_menu(&app).map_err(|e| e.to_string())
}

/// Right-click on the cat: the tray menu, as a pop-up at the mouse. Its clicks go to the same
/// handler as the tray's (see `build_tray`: Tauri sends every menu's events there).
#[tauri::command]
async fn show_menu(app: AppHandle) -> Result<(), String> {
    let args = app.state::<CatState>().menu.lock().unwrap().clone();
    let menu = build_menu(&app, &args).map_err(|e| e.to_string())?;
    let win = app.get_webview_window("main").ok_or("no main window")?;
    win.popup_menu(&menu).map_err(|e| e.to_string())
}

fn refresh_menu(app: &AppHandle) -> tauri::Result<()> {
    let args = app.state::<CatState>().menu.lock().unwrap().clone();
    let menu = build_menu(app, &args)?;
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_menu(Some(menu))?;
    }
    Ok(())
}

/// The screen the cat should be on: the one the user picked, else the main screen.
fn cat_screen(app: &AppHandle, list: &[screens::Screen]) -> Option<screens::Screen> {
    let choice = app.state::<CatState>().screen.lock().unwrap().clone();
    screens::resolve(list, choice.as_ref())
}

/// Stretch the window across the bottom of the cat's screen, just above the Dock / taskbar.
/// While "tall", it covers the whole usable screen height instead (bottom edge stays put).
fn place_window(win: &WebviewWindow) {
    let app = win.app_handle();
    let Some(screen) = cat_screen(app, &screens::list(app)) else { return };
    let tall = ALWAYS_TALL || app.state::<CatState>().tall.load(Ordering::Relaxed);
    let area = screen.work;
    let strip = STRIP_HEIGHT * screen.scale / screens::px_per_unit(screen.scale);
    let h = if tall { area.h } else { strip.min(area.h) };
    // Linux: a borderless window exactly the size of a screen counts as a fullscreen app, and
    // those drop behind whatever window gets clicked. One pixel short of that isn't one.
    let h = if cfg!(target_os = "linux") && h >= screen.bounds.h { h - 1.0 } else { h };
    let rect = screens::Rect { x: area.x, y: area.y + area.h - h, w: area.w, h };
    if debug() && !screens::window_rect(win).is_some_and(|r| r == rect) {
        eprintln!("[pheobe] placing window on {:?} at {rect:?} (now {:?})", screen.name, screens::window_rect(win));
    }
    screens::set_window_rect(win, rect);
}

/// Move the cat to another screen (same pose, same spot, just there).
fn move_to(app: &AppHandle, screen: &screens::Screen) {
    if debug() {
        eprintln!("[pheobe] moving to {} at {:?}", screen.name, screen.bounds);
    }
    let choice = screens::Choice::of(screen);
    screens::save_choice(app, &choice);
    *app.state::<CatState>().screen.lock().unwrap() = Some(choice);
    if let Some(win) = app.get_webview_window("main") {
        place_window(&win);
    }
    let _ = refresh_menu(app);
}

/// Once a second: follow screens being plugged in / unplugged / rearranged.
fn watch_screens(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = String::new();
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let list = screens::list(&app);
            let signature = format!("{list:?}");
            if signature != last {
                last = signature;
                if debug() {
                    for (i, s) in list.iter().enumerate() {
                        eprintln!("[pheobe] {}: {:?} work area {:?}, scale {}", s.label(i), s.name, s.work, s.scale);
                    }
                }
                let _ = refresh_menu(&app);
            }
            if let Some(win) = app.get_webview_window("main") {
                place_window(&win);
            }
            // re-check the page zoom and click areas even while the cat sits still
            #[cfg(target_os = "linux")]
            linux_input_shape(&app);
            #[cfg(target_os = "linux")]
            linux_keep_above(&app);
        }
    });
}

/// Make the window ignore the mouse unless the pointer is over the cat.
/// A click-through window gets no mouse events, so we poll the cursor position.
/// (Not on Linux, which uses the window's input shape instead: see linux_input_shape.)
fn watch_cursor(app: AppHandle) {
    if cfg!(target_os = "linux") {
        return;
    }
    std::thread::spawn(move || {
        let mut ignoring: Option<bool> = None;
        loop {
            std::thread::sleep(Duration::from_millis(30));
            let Some(win) = app.get_webview_window("main") else { continue };
            let state = app.state::<CatState>();
            let over_cat = state.grabbing.load(Ordering::Relaxed) || {
                let (Some((cx, cy)), Some(rect), Ok(scale)) =
                    (screens::cursor(&app), screens::window_rect(&win), win.scale_factor())
                else {
                    continue;
                };
                let css_per_unit = screens::px_per_unit(scale) / scale;
                let lx = (cx - rect.x) * css_per_unit;
                let ly = (cy - rect.y) * css_per_unit;
                let hitboxes = state.hitboxes.lock().unwrap();
                hitboxes.iter().any(|h| lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h)
            };
            let ignore = !over_cat;
            if ignoring != Some(ignore) && win.set_ignore_cursor_events(ignore).is_ok() {
                ignoring = Some(ignore);
            }
        }
    });
}

fn build_menu(app: &AppHandle, args: &MenuArgs) -> tauri::Result<Menu<Wry>> {
    let MenuArgs { cats, current, muted, asleep } = args;
    let (muted, asleep) = (*muted, *asleep);
    let cat_items = cats
        .iter()
        .map(|c| CheckMenuItem::with_id(app, format!("cat:{}", c.id), &c.name, true, &c.id == current, None::<&str>))
        .collect::<tauri::Result<Vec<_>>>()?;
    let mut cat_refs: Vec<&dyn IsMenuItem<Wry>> = cat_items.iter().map(|i| i as &dyn IsMenuItem<Wry>).collect();
    // after the cats: make your own (opens the cat editor)
    let sep_custom = PredefinedMenuItem::separator(app)?;
    let custom = MenuItem::with_id(app, "custom-cat", "Custom…", true, None::<&str>)?;
    cat_refs.extend([&sep_custom as &dyn IsMenuItem<Wry>, &custom]);
    let choose = Submenu::with_items(app, "Choose cat", true, &cat_refs)?;

    let reminders = MenuItem::with_id(app, "reminders", "Reminders…", true, None::<&str>)?;
    // Moving between screens (only with more than one screen).
    // "Move Pheobe here" uses the screen the menu was opened on: the click happens there.
    let list = screens::list(app);
    let on = cat_screen(app, &list);
    let screen_items = list
        .iter()
        .enumerate()
        .map(|(i, s)| {
            let here = on.as_ref().is_some_and(|o| o.name == s.name && o.bounds == s.bounds);
            CheckMenuItem::with_id(app, format!("screen:{i}"), s.label(i), true, here, None::<&str>)
        })
        .collect::<tauri::Result<Vec<_>>>()?;
    let screen_refs: Vec<&dyn IsMenuItem<Wry>> = screen_items.iter().map(|i| i as &dyn IsMenuItem<Wry>).collect();
    let move_here = MenuItem::with_id(app, "move-here", "Move Pheobe here", true, None::<&str>)?;
    let move_to = Submenu::with_items(app, "Move to screen", true, &screen_refs)?;
    let sep_screens = PredefinedMenuItem::separator(app)?;

    let sleep = if asleep {
        MenuItem::with_id(app, "wake", "Wake up", true, None::<&str>)?
    } else {
        MenuItem::with_id(app, "sleep", "Sleep", true, None::<&str>)?
    };
    let walk = MenuItem::with_id(app, "walk", "Go for a walk", true, None::<&str>)?;
    let nap = MenuItem::with_id(app, "nap", "Take a nap", true, None::<&str>)?;
    let mute = CheckMenuItem::with_id(app, "mute", "Mute purring", true, muted, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let sep3 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Pheobe", true, None::<&str>)?;
    let mut items: Vec<&dyn IsMenuItem<Wry>> = vec![&choose, &sep1, &reminders, &sep2];
    if list.len() > 1 {
        items.extend([&move_here as &dyn IsMenuItem<Wry>, &move_to, &sep_screens]);
    }
    items.extend([&walk as &dyn IsMenuItem<Wry>, &nap, &sleep, &mute, &sep3, &quit]);
    Menu::with_items(app, &items)
}

/// The "Custom…" window: make your own cat (custom.html).
fn open_cat_editor(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("custom") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }
    let built = tauri::WebviewWindowBuilder::new(app, "custom", tauri::WebviewUrl::App("custom.html".into()))
        .title("Pheobe: Make your own cat")
        .inner_size(580.0, 590.0)
        .min_inner_size(520.0, 560.0)
        .center()
        .focused(true)
        .build();
    match built {
        Ok(win) => {
            let _ = win.set_focus();
        }
        Err(e) => eprintln!("[pheobe] could not open the cat editor: {e}"),
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_menu(app, &MenuArgs::default())?;
    let mut tray = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Pheobe")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "quit" => app.exit(0),
            "reminders" => reminders::open_panel(app),
            "custom-cat" => open_cat_editor(app),
            "move-here" => {
                if let Some(screen) = screens::under_cursor(app) {
                    move_to(app, &screen);
                }
            }
            id if id.starts_with("screen:") => {
                let index: Option<usize> = id["screen:".len()..].parse().ok();
                if let Some(screen) = index.and_then(|i| screens::list(app).get(i).cloned()) {
                    move_to(app, &screen);
                }
            }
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
    // Linux: on Wayland, apps may not place their own windows (or read the mouse position),
    // so the cat couldn't sit at the bottom of the screen or move between screens.
    // Run through XWayland instead, unless the user chose a GDK backend themselves.
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("GDK_BACKEND").is_none() {
            std::env::set_var("GDK_BACKEND", "x11");
        }
        // WebKitGTK's DMA-BUF renderer leaves the window blank on many setups (NVIDIA, VMs,
        // XWayland). The cat is a tiny canvas, so the older renderer is plenty.
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }

    tauri::Builder::default()
        // Only one Pheobe: starting it again just leaves the running one as it is
        // (the new copy quits right away). Must be the first plugin.
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {
            if debug() {
                eprintln!("[pheobe] Pheobe was started again; keeping this one");
            }
        }))
        .manage(CatState::default())
        .invoke_handler(tauri::generate_handler![
            set_hitboxes,
            set_shape,
            set_window_mode,
            show_menu,
            debug_log,
            sync_menu,
            reminders::reminders_get,
            reminders::reminder_add,
            reminders::reminder_remove,
            reminders::notice_done,
        ])
        .setup(|app| {
            app.manage(reminders::Reminders::load(app.handle()));
            reminders::start(app.handle().clone());

            // macOS: no Dock icon, just the menu-bar icon.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            build_tray(app.handle())?;

            *app.state::<CatState>().screen.lock().unwrap() = screens::load_choice(app.handle());
            let win = app.get_webview_window("main").expect("main window");
            // Linux: WebKitGTK may zoom the page to match large-text / font-scaling settings.
            // Pixel art and the click areas are simplest at 100%.
            #[cfg(target_os = "linux")]
            let _ = win.set_zoom(1.0);
            // Linux: a dock-type window stays above normal apps even when they are clicked
            // ("always on top" alone doesn't, with GNOME). Must be set before it's shown.
            #[cfg(target_os = "linux")]
            if std::env::var_os("PHEOBE_NORMAL_WINDOW").is_none() {
                use gtk::prelude::*;
                if let Ok(w) = win.gtk_window() {
                    w.set_type_hint(gtk::gdk::WindowTypeHint::Dock);
                }
            }
            place_window(&win);
            // Show first: on Linux the window can't be made click-through before it exists on
            // screen (tao panics). The cursor watcher keeps it right from then on.
            win.show()?;
            #[cfg(not(target_os = "linux"))]
            let _ = win.set_ignore_cursor_events(true);
            #[cfg(target_os = "linux")]
            linux_input_shape(app.handle());
            watch_cursor(app.handle().clone());
            watch_screens(app.handle().clone());
            if debug() {
                // round-trip check: the page should answer this event with a sync_menu call
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_secs(2));
                    eprintln!("[pheobe] sending test event to page");
                    if let Some(win) = handle.get_webview_window("main") {
                        eprintln!(
                            "[pheobe] window is at {:?}, visible: {:?}, scale {:?}",
                            screens::window_rect(&win),
                            win.is_visible(),
                            win.scale_factor()
                        );
                    }
                    let _ = handle.emit("cat-command", "ping");
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Pheobe");
}
