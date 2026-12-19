#!/bin/bash
# Builds KobUI.app (native macOS) into build/. Needs only Apple's Command Line Tools (swiftc).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
APP="$ROOT/build/KobUI.app"
VERSION="${VERSION:-1.0.0}"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$ROOT/build/tmp"

echo "Compiling…"
swiftc -O -swift-version 5 -framework AppKit -framework WebKit -framework UniformTypeIdentifiers \
  "$ROOT/mac/main.swift" -o "$APP/Contents/MacOS/KobUI"

echo "Copying the web app…"
cp "$ROOT/patch.html" "$ROOT/index.html" "$APP/Contents/Resources/web/"
cp -R "$ROOT/components" "$APP/Contents/Resources/web/components"
cp -R "$ROOT/maps" "$APP/Contents/Resources/web/maps"
cp -R "$ROOT/bench" "$APP/Contents/Resources/web/bench"
mkdir -p "$APP/Contents/Resources/automation" && cp "$ROOT/automation/kobui-apply.sh" "$APP/Contents/Resources/automation/"
mkdir -p "$APP/Contents/Resources/web/samples" && cp "$ROOT"/samples/*.wav "$APP/Contents/Resources/web/samples/"

echo "Drawing the icon…"
ICONSET="$ROOT/build/tmp/KobUI.iconset"
rm -rf "$ICONSET"; mkdir -p "$ICONSET"
swift "$ROOT/mac/make-icon.swift" "$ROOT/build/tmp/icon-1024.png" >/dev/null
for s in 16 32 128 256 512; do
  sips -z $s $s "$ROOT/build/tmp/icon-1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2)); sips -z $d $d "$ROOT/build/tmp/icon-1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/KobUI.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>KobUI</string>
  <key>CFBundleDisplayName</key><string>KobUI</string>
  <key>CFBundleIdentifier</key><string>app.kobui.KobUI</string>
  <key>CFBundleExecutable</key><string>KobUI</string>
  <key>CFBundleIconFile</key><string>KobUI</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.music</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSMicrophoneUsageDescription</key><string>The Listen panel can play your mic or audio interface through an app map, so you can hear your changes on a live sound.</string>
  <key>NSHumanReadableCopyright</key><string>KobUI: a box of independent UI parts and a patch bench.</string>
</dict></plist>
PLIST

echo "Signing (ad hoc, for this Mac)…"
codesign --force --deep --sign - "$APP"
rm -rf "$ROOT/build/tmp"
echo "Built $APP"
