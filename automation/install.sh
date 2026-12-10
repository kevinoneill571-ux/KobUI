#!/bin/bash
# Turns on KobUI auto-sync: a LaunchAgent runs kobui-watch.sh every 3 minutes (and at login).
# Turn off: ./automation/install.sh --off
set -euo pipefail
AUTO="$(cd "$(dirname "$0")" && pwd)"
LABEL="com.kobui.sync-watch"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
chmod +x "$AUTO"/*.sh

# earlier versions used a global git hook; remove it if it points here
[ "$(git config --global --get core.hooksPath || true)" = "$AUTO/git-hooks" ] && git config --global --unset core.hooksPath

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
if [ "${1:-}" = "--off" ]; then rm -f "$PLIST"; echo "KobUI auto-sync is off."; exit 0; fi

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs/KobUI-sync"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$AUTO/kobui-watch.sh</string></array>
  <key>StartInterval</key><integer>180</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/KobUI-sync/watcher.err</string>
</dict></plist>
PLIST
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "KobUI auto-sync is on: checks for pushes every 3 minutes."
