#!/bin/bash
# Builds KornKob.app (native macOS) into build/. Needs only Apple's Command Line Tools (swiftc).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
APP="$ROOT/build/KornKob.app"
VERSION="${VERSION:-1.0.0}"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$ROOT/build/tmp"

echo "Compiling…"
swiftc -O -swift-version 5 -framework AppKit -framework WebKit -framework UniformTypeIdentifiers \
  "$ROOT/mac/main.swift" -o "$APP/Contents/MacOS/KornKob"

echo "Copying the web app…"
cp "$ROOT/patch.html" "$ROOT/index.html" "$APP/Contents/Resources/web/"
cp -R "$ROOT/components" "$APP/Contents/Resources/web/components"

echo "Drawing the icon…"
ICONSET="$ROOT/build/tmp/KornKob.iconset"
rm -rf "$ICONSET"; mkdir -p "$ICONSET"
swift "$ROOT/mac/make-icon.swift" "$ROOT/build/tmp/icon-1024.png" >/dev/null
for s in 16 32 128 256 512; do
  sips -z $s $s "$ROOT/build/tmp/icon-1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2)); sips -z $d $d "$ROOT/build/tmp/icon-1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/KornKob.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>KornKob</string>
  <key>CFBundleDisplayName</key><string>KornKob</string>
  <key>CFBundleIdentifier</key><string>app.kornkob.KornKob</string>
  <key>CFBundleExecutable</key><string>KornKob</string>
  <key>CFBundleIconFile</key><string>KornKob</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.music</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>KornKob: a box of independent UI parts and a patch bench.</string>
</dict></plist>
PLIST

echo "Signing (ad hoc, for this Mac)…"
codesign --force --deep --sign - "$APP"
rm -rf "$ROOT/build/tmp"
echo "Built $APP"
