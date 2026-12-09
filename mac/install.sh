#!/bin/bash
# Builds KobUI.app, installs it in Applications and puts a KobUI alias on the Desktop.
# Usage: ./mac/install.sh            (installs to /Applications, or ~/Applications if that isn't writable)
#        ./mac/install.sh --no-shortcut
set -euo pipefail
cd "$(dirname "$0")/.."

./mac/build.sh

DEST="/Applications"
[ -w "$DEST" ] || { DEST="$HOME/Applications"; mkdir -p "$DEST"; }
APP="$DEST/KobUI.app"

pkill -x KobUI 2>/dev/null || true
rm -rf "$APP"
ditto build/KobUI.app "$APP"
echo "Installed $APP"

if [ "${1:-}" != "--no-shortcut" ]; then
  rm -f "$HOME/Desktop/KobUI"
  # A Finder alias shows the app's icon and keeps working if the app moves; a symlink is the fallback.
  if osascript -e "tell application \"Finder\" to make alias file to POSIX file \"$APP\" at (path to desktop folder)" \
                -e "tell application \"Finder\" to set name of result to \"KobUI\"" >/dev/null 2>&1; then
    echo "Desktop shortcut: ~/Desktop/KobUI (Finder alias)"
  else
    ln -sfn "$APP" "$HOME/Desktop/KobUI"
    echo "Desktop shortcut: ~/Desktop/KobUI (symlink)"
  fi
fi
