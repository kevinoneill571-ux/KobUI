# KobUI

A box of independent UI parts, called **kernels**, for audio apps and plugins, and a **Patch Bench** to build devices from them, as a native Mac app.

- **Kernels** ([`components/`](components/)): fifteen single-file Web Components (`kernel-knob`, `kernel-fader`, `kernel-field`, `kernel-xypad`, `kernel-toggle`, `kernel-segmented`, `kernel-pad`, `kernel-chip`, `kernel-meter`, `kernel-leds`, `kernel-bar`, `kernel-steps`, `kernel-pager`, `kernel-waveform`, `kernel-dropzone`). Each has no imports, no shared state and Shadow DOM styles, so any one can be dropped into another project on its own. See [components/README.md](components/README.md).
- **Patch Bench** ([`patch.html`](patch.html)): drag kernels, or whole **Kobs** (sets of kernels from each app: Slice Lab, SSL channel strip, Drum tracker), onto a blank bench and wire them together.
  - Round sockets carry control values; square sockets carry audio.
  - Sound modules: clock, step sequencer, drum voice, synth voice, sampler, output.
  - Effects: filter, drive, delay, reverb, compressor, VCA, 4-channel mixer.
  - Named patches: save, load, rename, delete, import and export `.kobpatch.json` files.
- **Kernel catalogue** ([`index.html`](index.html)): every kernel with live demos and copyable snippets.

## Run the Mac app

Needs macOS 13+ and Apple's Command Line Tools (`xcode-select --install`). No Xcode project, Node or other dependencies.

```bash
./mac/build.sh
open build/KobUI.app
```

To install it in Applications with a KobUI shortcut on the Desktop (add `--no-shortcut` to skip the shortcut):

```bash
./mac/install.sh
```

Or drag `build/KobUI.app` into Applications yourself. It is signed ad hoc for the Mac that built it. In the app, **View → Patch Bench** (⌘1) and **View → Kernel Catalogue** (⌘2) switch pages. Saved patches stay on that Mac; use **Export** in the Patches panel to move one elsewhere.

## Run in a browser

The web app is plain static files, so any local server works:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/patch.html (bench) or http://localhost:8765/ (catalogue).

## Layout

| Path | What |
|---|---|
| `components/` | The kernels: one `.js` file each |
| `patch.html` | Patch Bench app (all sound and wiring code lives here, not in the kernels) |
| `index.html` | Kernel catalogue |
| `mac/main.swift` | Native window (WebKit) that serves the bundled web app from `kobui://app/` |
| `mac/make-icon.swift` | Draws the app icon |
| `mac/build.sh` | Builds `build/KobUI.app` |
| `mac/install.sh` | Builds, installs to Applications, adds a Desktop shortcut |

## Credits

The XY pad, momentary button and shared pointer gestures are adapted from [openflowfm/widgets](https://github.com/openflowfm/widgets) (MIT License). Fonts: Barlow and Barlow Condensed from Google Fonts (loaded online; the app falls back to system fonts offline).
