# 🐈 Pheobe

A tiny pixel-art cat that lives at the bottom of your screen. It walks around, sits, grooms, yawns, loafs, and falls asleep. **Click it and it purrs.** 💕

Runs on **macOS, Windows and Linux** (built with [Tauri](https://tauri.app)). The window is transparent and click-through, so the cat never gets in your way: only the cat itself can be clicked.

> 🤖 **Vibe-coded with AI.** This project, including all of its code and pixel art, was written by [Claude](https://www.anthropic.com/claude) (Anthropic's AI model, working in [Claude Code](https://claude.com/claude-code)), directed by [@ColdTea-Projects](https://github.com/ColdTea-Projects). See [How this was made](#how-this-was-made).

## The cats

**Mimi**: short-haired

| White | Black | Ginger | Tuxedo | Gray |
|:-:|:-:|:-:|:-:|:-:|
| <img src="docs/cats/white.png" width="150" alt="Mimi - White"> | <img src="docs/cats/black.png" width="150" alt="Mimi - Black"> | <img src="docs/cats/ginger.png" width="150" alt="Mimi - Ginger"> | <img src="docs/cats/tuxedo.png" width="150" alt="Mimi - Tuxedo"> | <img src="docs/cats/gray.png" width="150" alt="Mimi - Gray"> |

**Pheobe**: long-haired, Norwegian Forest Cat style (ear tufts, ruff, bushy tail)

| White | Black | Brown | Silver | Gray Fluff |
|:-:|:-:|:-:|:-:|:-:|
| <img src="docs/cats/forest-white.png" width="150" alt="Pheobe - White"> | <img src="docs/cats/forest-black.png" width="150" alt="Pheobe - Black"> | <img src="docs/cats/forest.png" width="150" alt="Pheobe - Brown"> | <img src="docs/cats/silver.png" width="150" alt="Pheobe - Silver"> | <img src="docs/cats/bear.png" width="150" alt="Pheobe - Gray Fluff"> |

**Sphynx**: hairless, with its own pixel art (big bat ears, wrinkles, a wedge-shaped face with a long chin, a whip tail)

| Blue eyes | Green eyes |
|:-:|:-:|
| <img src="docs/cats/sphynx-blue.png" width="150" alt="Sphynx - Blue"> | <img src="docs/cats/sphynx-green.png" width="150" alt="Sphynx - Green"> |

Every cat has all the poses: walking, sitting, grooming, yawning, waving, loafing, sleeping and being carried. Here they are for one cat of each kind:

![every pose, for a short-haired, a long-haired and a Sphynx cat](docs/sprites.png)

## Features

- **A cat that lives on your desktop:** it walks, sits, swishes its tail, blinks, grooms, yawns, loafs and falls asleep (breathing, with floating z's)
- **Click to pet:** happy eyes, hearts and a purr (synthesized in code, no audio files)
- **Drag** to pick the cat up by the scruff; let go and it floats down and lands on its feet
- **Twelve cats** to choose from ([see them all](#the-cats)): **Mimi**, short-haired (white, black, ginger, tuxedo, gray); **Pheobe**, long-haired in Norwegian Forest Cat style (white, black, brown, silver, gray fluff); and a hairless **Sphynx** with its own pixel art (blue or green eyes). It's easy to add your own: a cat is just a color palette
- **Make your own cat:** **Choose cat → Custom…** opens an editor: pick the type (Mimi, Pheobe or Sphynx), click a color to change it, and watch the sitting cat change as you go. Give it a name and **Add** it to the menu; saving under the same name **Updates** it. Your cats are saved on your computer only.
- **Reminders:** set one for a date and time (dd/mm/yyyy, 24-hour clock, with a calendar), or a timer (`1h 23m 3s`, `5min`, `45s`) that can repeat. When it's due, the cat wakes up, waves its paw and shows it in a speech bubble; tick everything off and it purrs. Reminders are saved on your computer only.
- **Sleep:** puts the cat to sleep until you choose **Wake up**. You can still carry it around (it goes straight back to sleep when it lands), and reminders still wake it.
- **Multiple screens:** "Move Pheobe here" moves the cat to the screen you opened the menu on; "Move to screen" lists them all. Pheobe remembers the screen, and goes back to the main screen if it's unplugged.
- **Stays out of your way:** a transparent, always-on-top window where only the cat (and its speech bubble) can be clicked; everything else clicks through to the apps below
- **Menu-bar / tray icon:** choose cat, reminders, move to another screen, go for a walk, take a nap, sleep / wake up, mute purring, quit. **Right-click the cat** for the same menu.
- **Only one Pheobe:** starting it again while it's running leaves the running cat as it is

## Versions

### v1.2.0: make your own cat

Design your own cat in a new cat editor.

- Everything a desktop cat does: walks, sits, swishes its tail, blinks, grooms, yawns, loafs and sleeps (breathing, floating z's)
- Click to pet: happy eyes, hearts and a synthesized purr
- Drag to pick it up by the scruff; it floats down and lands on its feet
- Twelve cats in three families ([pictures](#the-cats)): **Mimi** (short-haired: White, Black, Ginger, Tuxedo, Gray), **Pheobe** (long-haired: White, Black, Brown, Silver, Gray Fluff) and **Sphynx** (hairless, its own pixel art: blue or green eyes)
- **New: make your own cat.** **Choose cat → Custom…** opens the cat editor:
  - pick the type: Mimi (short-haired), Pheobe (long-haired) or Sphynx
  - every color of the palette (outline, eyes, eye highlight, fur, stripes / markings, belly / muzzle / paws, nose and inner ears) is listed next to the cat; click one to open a color picker
  - a Sphynx keeps its skin; you choose its outline, eyes and eye highlight
  - the sitting cat (it blinks) shows every change straight away
  - start from any existing cat, or from one of your own
  - give it a name and **Add** it: it appears at the end of **Choose cat** and goes straight onto your desktop. Saving under the name of one of your cats **Updates** it (the button tells you which), and **Delete** removes it
  - your cats are saved on your computer only
- Right-click the cat for the full menu, on macOS, Windows and Linux
- Only one Pheobe at a time
- Reminders: a date and time (day/month/year, 24-hour clock, with a calendar), a timer (`1h 23m 3s`, `5min`, `45s`, `1:30:00`) or a repeating timer; the cat waves and shows due reminders in a speech bubble with a **done** button per line, and purrs when all are done; saved on your computer only
- Sleep: the cat sleeps until you choose **Wake up**; dragging and reminders still work
- Multiple screens: "Move Pheobe here" and "Move to screen", remembered between runs
- Transparent, always-on-top, click-through window on macOS, Windows and Linux
- Menu (tray icon or right-click): choose cat (and **Custom…**), reminders, move Pheobe here / move to screen, go for a walk, take a nap, sleep / wake up, mute purring, quit

### v1.1.0: more cats

Six new cats, including a Sphynx with its own pixel art, and a menu on the cat itself.

- Everything a desktop cat does: walks, sits, swishes its tail, blinks, grooms, yawns, loafs and sleeps (breathing, floating z's)
- Click to pet: happy eyes, hearts and a synthesized purr
- Drag to pick it up by the scruff; it floats down and lands on its feet
- **New: twelve cats in three families** ([pictures](#the-cats))
  - **Mimi** (short-haired): White *(new, honey-amber eyes)*, Black *(new)*, Ginger, Tuxedo, Gray
  - **Pheobe** (long-haired, Norwegian Forest style): White *(new)*, Black *(new)*, Brown, Silver, Gray Fluff *(new: a dark smoky tabby; replaces Black and White)*
  - **Sphynx** *(new)*: hairless, with its own pixel art (big bat ears, forehead and chest wrinkles, lemon-shaped eyes, a wedge-shaped face with a long chin, a thin whip tail) in every pose; blue or green eyes
  - The cats got new names (e.g. "Ginger (placeholder tabby)" is now "Mimi - Ginger"); your chosen cat stays chosen after the update
- **New: right-click the cat** for the full menu, on macOS, Windows and Linux (instead of the browser's Reload / Inspect Element)
- **New: only one Pheobe at a time**: opening it again while it's running keeps the running cat and doesn't start a second one
- Reminders: a date and time (day/month/year, 24-hour clock, with a calendar), a timer (`1h 23m 3s`, `5min`, `45s`, `1:30:00`) or a repeating timer; the cat waves and shows due reminders in a speech bubble with a **done** button per line, and purrs when all are done; saved on your computer only
- Sleep: the cat sleeps until you choose **Wake up**; dragging and reminders still work
- Multiple screens: "Move Pheobe here" and "Move to screen", remembered between runs
- Transparent, always-on-top, click-through window on macOS, Windows and Linux
- Menu (tray icon or right-click): choose cat, reminders, move Pheobe here / move to screen, go for a walk, take a nap, sleep / wake up, mute purring, quit

### v1.0.0: the cat that reminds you

A bigger update with a new feature, so it's a new major version. **Pause** is replaced by **Sleep**.

- Everything a desktop cat does: walks, sits, swishes its tail, blinks, grooms, yawns, loafs and sleeps (breathing, floating z's)
- Click to pet: happy eyes, hearts and a synthesized purr
- Drag to pick it up by the scruff; it floats down and lands on its feet
- Six cats, short-haired and long-haired; add your own with a color palette
- **New: reminders**
  - A Reminders window in the tray menu with three kinds: a date and time, a timer (`1h 23m 3s`, `5min`, `45s`, `1:30:00`) or a repeating timer
  - Dates are day/month/year and times are 24-hour, typed or picked from a calendar
  - A list of upcoming reminders with live countdowns; remove any with ✕
  - When a reminder is due, the cat waves and shows it in a speech bubble with a **done** button per line; new ones are added at the bottom, and the bubble scrolls after 6 lines
  - Tick everything off and the cat purrs and the bubble goes away
  - Saved on your computer only, so reminders survive a restart
- **New: Sleep** (replaces Pause): the cat sleeps until you choose **Wake up**. Drag it around and it falls asleep again on landing. Reminders still wake it, and it goes back to sleep once they're all done. It's still asleep after a restart.
- **New: multiple screens**: "Move Pheobe here" (the screen you opened the menu on) and "Move to screen" (a list of all screens), on macOS, Windows and Linux. The choice is remembered, and the cat falls back to the main screen if that one is unplugged.
- **Improved on Windows:** no more flicker or jumping when dragging the cat or when a reminder appears
- **Improved on Linux:** clicking the cat works, no trails behind the cat (some NVIDIA setups), the cat stays above other windows, and it's the right size with large-text settings
- Menu-bar / tray icon: choose cat, reminders, move Pheobe here / move to screen, go for a walk, take a nap, sleep / wake up, mute purring, quit

### v0.1.0: a cat walking around

The first release: a pixel-art cat that lives at the bottom of your screen.

- Walks, sits, swishes its tail, blinks, grooms, yawns, loafs and sleeps (breathing, floating z's)
- Click to pet: happy eyes, hearts and a synthesized purr (no audio files)
- Drag to pick it up by the scruff; let go and it floats down and lands on its feet
- Six cats, short-haired and long-haired (Norwegian Forest Cat style); add your own with a color palette
- Transparent, always-on-top, click-through window: only the cat can be clicked
- Menu-bar / tray icon: choose cat, go for a walk, take a nap, pause, mute, quit
- macOS (Apple Silicon and Intel, via Homebrew or a one-line installer), Windows and Linux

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

#### Linux troubleshooting

Start Pheobe from a terminal with `PHEOBE_DEBUG=1` to see what it's doing, e.g. `env PHEOBE_DEBUG=1 pheobe`. Pheobe works around a few desktop quirks on Linux; each workaround can be switched off for testing:

| Variable | Turns off |
| --- | --- |
| `PHEOBE_NO_CLIP=1` | cutting the window to the cat's outline (stops trails on some NVIDIA drivers) |
| `PHEOBE_NO_SHAPE=1` | click-through: the whole window catches the mouse |
| `PHEOBE_KEEP_ZOOM=1` | undoing WebKit's text-scaling zoom |
| `PHEOBE_NORMAL_WINDOW=1` | the dock-type window that keeps the cat above other apps |

## Development

You need [Node.js](https://nodejs.org) 20+ and [Rust](https://rustup.rs).
On Linux, also install the [Tauri system dependencies](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run dev        # run the desktop app with live reload
npm run dev:web    # run just the cat in a browser tab (no Rust needed)
npm run preview    # render all poses of all cats to sprite-preview.png
npm run gallery    # redraw the cat pictures in docs/ (used by this README)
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
  datetime-fields.js  day/month/year and 24-hour boxes with a calendar
src-tauri/         desktop shell (Rust): transparent window, click-through, tray icon,
                   reminders storage and scheduling (reminders.rs), screens (screens.rs)
scripts/           sprite preview and app-icon generators
```

### Add your own cat

Open `src/core/cats/index.js` and copy an entry:

```js
mochi: {
  name: "Mochi",
  coat: "long", // or "short", or "sphynx"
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

Run `npm run preview -- mochi` to see your cat in every pose (`npm run gallery` redraws the pictures in this README). Pick it from the tray menu under **Choose cat**.

### Drawing sprites

Sprites in `src/core/sprites.js` are plain text, one character per pixel, using the palette letters above (`.` is transparent). Poses are built from parts (tail, legs, body, head), so changing the head changes it in every pose.

## How it works

- The Rust shell stretches a transparent, borderless, always-on-top window across the bottom of the screen (above the Dock / taskbar).
- The web code tells the shell where the cat and its speech bubble are (`set_hitboxes`). On macOS and Windows the shell checks the mouse position about 30 times a second and makes the window click-through whenever the pointer isn't over them. On Linux it gives the window an input shape instead, so only those areas catch the mouse, and it cuts the window to the cat's outline so no stale pixels can show.
- Reminders are kept and timed by the shell (`reminders.rs`) and saved as JSON in the app's data folder, so they go off even while the reminders window is closed.
- The cat runs a small state machine at 10 ticks per second, which gives the animation a retro feel.

## Releasing

Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, then push a version tag. GitHub Actions builds the installers for all three platforms and publishes the release:

```bash
git tag v1.2.0
git push --tags
```

Then update the version and `sha256` in the [Homebrew tap](https://github.com/ColdTea-Projects/homebrew-tap).

## How this was made

Pheobe was "vibe-coded": [@ColdTea-Projects](https://github.com/ColdTea-Projects) described what they wanted, and **Claude** (Anthropic's AI model, in Claude Code) wrote the code, drew the pixel art, and set up the builds, iterating on feedback.

- **All pixel art is original.** It was drawn for this project as text grids in [`src/core/sprites.js`](src/core/sprites.js). No existing sprites, games or photos were copied or traced. The long-haired cats are based on the general look of the Norwegian Forest Cat breed (ear tufts, neck ruff, bushy tail).
- **The icons** and the pictures in `docs/` are generated from those sprites by the scripts in [`scripts/`](scripts/).
- **The purr** is synthesized in code ([`src/core/purr.js`](src/core/purr.js)); there are no audio files.
- **No third-party assets** (images, fonts, sounds) are included.

Commits written by Claude are marked with a `Co-Authored-By: Claude` line.

## License

[MIT](LICENSE): free to use, modify and share, including commercially. Just keep the license notice.

The app is built with open-source libraries, mainly [Tauri](https://github.com/tauri-apps/tauri) (MIT / Apache-2.0). The Rust libraries compiled into the app use permissive licenses (MIT, Apache-2.0, BSD, Zlib, ISC, Unicode, and MPL-2.0 for a few unmodified ones); none are GPL.
