# 🐈 Pheobe

A tiny pixel-art cat that lives at the bottom of your screen. It walks around, sits, grooms, yawns, loafs, and falls asleep. **Click it and it purrs.** 💕

Runs on **macOS, Windows and Linux** (built with [Tauri](https://tauri.app)). The window is transparent and click-through, so the cat never gets in your way: only the cat itself can be clicked.

> 🤖 **Vibe-coded with AI.** This project, including all of its code and pixel art, was written by [Claude](https://www.anthropic.com/claude) (Anthropic's AI model, working in [Claude Code](https://claude.com/claude-code)), directed by [@ColdTea-Projects](https://github.com/ColdTea-Projects). See [How this was made](#how-this-was-made).

![sprite preview](docs/sprites.png)

## Features

- Walking, sitting, tail swishing, blinking, grooming, yawning, loafing and sleeping (with breathing and floating z's)
- Click to pet: happy eyes, hearts, and a synthesized purr (no audio files)
- Drag to pick the cat up by the scruff; let go and it floats down and lands on its feet
- Short-haired and long-haired cats (Norwegian Forest Cat style: ear tufts, ruff, bushy tail)
- **Reminders**: set one for a date and time, or a timer (`1h 23m 3s`, `5min`, `45s`), optionally repeating. When it's due, the cat waves and shows it in a speech bubble; tick everything off and it purrs. Reminders are saved on your computer only.
- **Multiple screens**: "Move Pheobe here" in the menu moves the cat to the screen you opened the menu on (on macOS every screen has a menu bar); "Move to screen" lists all screens (handy on Windows, where the tray icon is usually only on the main taskbar). Pheobe remembers the screen, and goes back to the main screen if it's unplugged.
- Menu-bar / tray icon: choose a cat, reminders, move to another screen, go for a walk, take a nap, sleep / wake up, mute, quit
- Easy to add your own cat: it's just a color palette

## Install

### macOS

With Homebrew:

```bash
brew install ColdTea-Projects/tap/pheobe
```

Or with one command in Terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/ColdTea-Projects/pheobe/main/install.sh | sh
```

Both install `Pheobe.app` into Applications and work on Apple Silicon and Intel Macs (macOS 10.15+).
Pheobe has no Dock icon: look for the cat at the bottom of your screen and the cat icon in the menu bar.

### Windows, Linux, or manual download

Download the installer for your system from the [Releases](https://github.com/ColdTea-Projects/pheobe/releases/latest) page.

The builds are not signed with paid Apple/Microsoft certificates, so a manual install needs one extra step on first launch:

- **macOS** (`.dmg`): open the app, then go to **System Settings → Privacy & Security** and click **Open Anyway**.
  (Or run `xattr -dr com.apple.quarantine "/Applications/Pheobe.app"`.)
- **Windows**: on the SmartScreen warning, click **More info → Run anyway**.
- **Linux**: use the `.AppImage` or `.deb`. Wayland doesn't let apps place their own windows, so on Wayland Pheobe runs through XWayland (set `GDK_BACKEND` yourself to override). There, use **Move to screen**: "Move Pheobe here" needs the mouse position, which Wayland panels don't share.

## Development

You need [Node.js](https://nodejs.org) 20+ and [Rust](https://rustup.rs).
On Linux, also install the [Tauri system dependencies](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run dev        # run the desktop app with live reload
npm run dev:web    # run just the cat in a browser tab (no Rust needed)
npm run preview    # render all poses to sprite-preview.png
npm run build      # build installers for your OS -> src-tauri/target/release/bundle/
npm run build:mac  # universal macOS build (Apple Silicon + Intel)
```

### Project layout

```
src/
  core/            the cat, platform-independent (reusable for a browser extension)
    sprites.js     pixel art as text grids, plus the renderer
    cat.js         behavior (state machine), animation, hearts & z's
    purr.js        purr sound synthesized with the Web Audio API
    cats/index.js  cat color palettes  ← add your cat here
    time.js        duration parsing / formatting
  main.js          glue: canvas, clicks, tray commands, reminders
  bubble.js        the speech bubble with due reminders
  index.html
  reminders.html   the reminders window (+ reminders.js)
src-tauri/         desktop shell (Rust): transparent window, click-through, tray icon,
                   reminders storage and scheduling (reminders.rs), screens (screens.rs)
scripts/           sprite preview and app-icon generators
```

### Add your own cat

Open `src/core/cats/index.js` and copy an entry:

```js
mochi: {
  name: "Mochi",
  coat: "long", // or "short"
  palette: {
    o: "#2b1a12", // outline
    f: "#f5f0e6", // fur
    s: "#d9cbb5", // stripes / markings (same as f for a solid-color cat)
    b: "#ffffff", // belly, muzzle, paws
    e: "#4aa3c8", // eyes
    w: "#ffffff", // eye highlight
    p: "#f2939f", // nose and inner ears
  },
},
```

Run `npm run preview` to see your cat in every pose. Pick it from the tray menu under **Choose cat**.

### Drawing sprites

Sprites in `src/core/sprites.js` are plain text, one character per pixel, using the palette letters above (`.` is transparent). Poses are built from parts (tail, legs, body, head), so changing the head changes it in every pose.

## How it works

- The Rust shell stretches a transparent, borderless, always-on-top window across the bottom of the screen (above the Dock / taskbar).
- The web code tells the shell where the cat is (`set_hitbox`). The shell checks the mouse position about 30 times a second and makes the window click-through whenever the pointer isn't over the cat.
- The cat runs a small state machine at 10 ticks per second, which gives the animation a retro feel.

## Releasing

Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, then push a version tag. GitHub Actions builds the installers for all three platforms and publishes the release:

```bash
git tag v0.2.0
git push --tags
```

Then update the version and `sha256` in the [Homebrew tap](https://github.com/ColdTea-Projects/homebrew-tap).

## How this was made

Pheobe was "vibe-coded": [@ColdTea-Projects](https://github.com/ColdTea-Projects) described what they wanted, and **Claude** (Anthropic's AI model, in Claude Code) wrote the code, drew the pixel art, and set up the builds, iterating on feedback.

- **All pixel art is original.** It was drawn for this project as text grids in [`src/core/sprites.js`](src/core/sprites.js). No existing sprites, games or photos were copied or traced. The long-haired cats are based on the general look of the Norwegian Forest Cat breed (ear tufts, neck ruff, bushy tail).
- **The icons** and `docs/sprites.png` are generated from those sprites by the scripts in [`scripts/`](scripts/).
- **The purr** is synthesized in code ([`src/core/purr.js`](src/core/purr.js)); there are no audio files.
- **No third-party assets** (images, fonts, sounds) are included.

Commits written by Claude are marked with a `Co-Authored-By: Claude` line.

## License

[MIT](LICENSE): free to use, modify and share, including commercially. Just keep the license notice.

The app is built with open-source libraries, mainly [Tauri](https://github.com/tauri-apps/tauri) (MIT / Apache-2.0). The Rust libraries compiled into the app use permissive licenses (MIT, Apache-2.0, BSD, Zlib, ISC, Unicode, and MPL-2.0 for a few unmodified ones); none are GPL.
