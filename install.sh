#!/bin/sh
# Pheobe installer for macOS.
#
#   curl -fsSL https://raw.githubusercontent.com/ColdTea-Projects/pheobe/main/install.sh | sh
#
# Downloads the latest release, copies Pheobe.app to /Applications and starts it.
# Files downloaded with curl are not flagged by Gatekeeper, so no "Open Anyway" step is needed.
set -eu

REPO="${PHEOBE_REPO:-ColdTea-Projects/pheobe}"
APP="/Applications/Pheobe.app"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "This installer is for macOS. For Windows and Linux, download Pheobe from:"
  echo "  https://github.com/$REPO/releases/latest"
  exit 1
fi

echo "🐈 Looking for the latest Pheobe release..."
URL=$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" |
  grep -o '"browser_download_url": *"[^"]*_universal\.dmg"' | head -n 1 | sed 's/.*"\(https[^"]*\)"$/\1/')
if [ -z "$URL" ]; then
  echo "Could not find a macOS download in https://github.com/$REPO/releases/latest" >&2
  exit 1
fi

TMP=$(mktemp -d)
cleanup() {
  hdiutil detach "$TMP/mnt" -quiet 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

echo "⬇️  Downloading $(basename "$URL")..."
curl -fL --progress-bar "$URL" -o "$TMP/Pheobe.dmg"
hdiutil attach "$TMP/Pheobe.dmg" -nobrowse -readonly -mountpoint "$TMP/mnt" -quiet

# Close a running copy before replacing it.
pkill -x pheobe 2>/dev/null || true

echo "📦 Installing to $APP..."
if ! { rm -rf "$APP" && ditto "$TMP/mnt/Pheobe.app" "$APP"; } 2>/dev/null; then
  echo "   (needs administrator permission)"
  sudo rm -rf "$APP"
  sudo ditto "$TMP/mnt/Pheobe.app" "$APP"
fi
xattr -dr com.apple.quarantine "$APP" 2>/dev/null || true

echo "✅ Pheobe is installed. Starting it now; look at the bottom of your screen!"
echo "   (Quit or choose a cat from the cat icon in the menu bar.)"
open "$APP"
