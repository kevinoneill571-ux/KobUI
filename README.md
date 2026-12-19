# KobUI

A box of independent UI parts, called **kernels**, for audio apps and plugins, and a **Patch Bench** to build devices from them, as a native Mac app.

- **Kernels** ([`components/`](components/)): twenty-seven single-file Web Components with no imports or shared state. Each runs independently with Shadow DOM styles. See [components/README.md](components/README.md).
- **Patch Bench** ([`patch.html`](patch.html)): drag kernels, or whole **Kobs** (sets of kernels from each app: Slice Lab, SSL channel strip, Drum tracker), onto a blank bench and wire them together.
- **App maps** (in the Patch Bench sidebar): every app and plugin laid out as a diagram of its kernels, left to right in the order you use it, with audio and control cables showing what feeds what. Parts with no kernel yet show as dashed boxes. **Open as live patch** drops the app's kernels onto the bench, working and wired, to experiment with.
- **Listen** (under each plugin map): play a test sound, your own file, or your mic or interface through the map, and switch between **The app now** and **Your experiment** while you turn its controls. Below the player, a plain-words line says what you changed and how it sounds (louder or quieter, more or less low end, brighter or darker). The preview is built from Web Audio parts, so it's close rather than exact, and it says what it leaves out. **Real build**, the actual plugin from a branch, comes with Apply to app.
- **Apply to app** (in each map's header, Mac app only): turns your experiment into real code. It lists what you changed (settings on the map, plus parts and cables you added, removed or rewired in its live patch), takes your own words too, and hands it to a headless Claude that writes the code on a new branch in a separate copy of the app, builds it, runs its tests and, for plugins, renders the test sounds through the real build. Pick **New branch and pull request** (recommended) or **Straight to main when you say so**. You can then hear the **Real build** in Listen, open a built app, or read the pull request. Nothing reaches main until you press **Merge into main…** and answer **Are you sure?**; then it merges, updates your copy if it's clean, and rebuilds and reinstalls the app. RD-8 Revival is never touched.
- **Code viewer** (on the bench and on every app map): click **</>** on a module, or Option-click any control, to open that kernel's own file beside it. Hold Option to see which kernel is under the pointer. **Guide** explains the file in eight colour-coded parts (Manual, Setup, Look, Build, Input, Logic, Draw, Output), shows its attributes and events, and lists the apps that use it. **Code** shows the whole file coloured by part; pick a part to light up its lines. **Try it** changes the live part's attributes and shows the HTML an app would write. **Live events** lists every event the part sends as you move it and flashes the line that sent it. Drag the panel's left edge or the top of Live events to resize them (double-click to reset), and tick **Follow what I touch** to open whatever control you use next.
- **Modules** (Sound, Control and Effects in the bench tray): every one writes its own lines of **patch code**, the one program the bench shows in its Patch code panel and plays (see `docs/DECISIONS.md`, D8 and D9). Turn a knob and its number changes in the code without restarting; Export as HTML writes the same program as one page that plays on its own.
  - Round sockets carry control (a clock's gate, a sequencer's step, an LFO's wave); square sockets carry audio. Between modules, a control cable is a line of code: a call at the exact time of the step, or an LFO connected into a knob. Basic kernels cabled to a module turn its knobs, press its buttons and show what it does.
  - Sound: oscillator, drum voice, synth voice, test sound (the Listen panel's test sounds, or your own file), sampler.
  - Control: clock, step sequencer, LFO.
  - Effects: filter, volume, drive, delay, reverb, compressor, 4-channel mixer, output.
  - Named patches: save, load, rename, delete, import and export `.kobpatch.json` files.
- The **Slice Lab Kob** includes the Dig navigation and sample handoff, the shared Play/Stop/Rec banner, Undo/Redo, playback quantize, draggable slice and crop markers, waveform overview, and Process controls.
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
| `patch.html` | Patch Bench page: its layout only |
| `bench/` | The Patch Bench's code, all sound and wiring (none of it lives in the kernels): `kernels.js` (Basic kernels tray), `modules.js` (sound, control and effect modules, each writing its own patch code), `kobs.js` (Kob presets), `bench.js` (canvas, cables, save and undo), plus the maps, listen, apply, library and inspector parts. `codepatch.js` writes, shows, runs and exports the patch code of those modules; `kob.js` is the small helper that code calls |
| `tools/catalogue.sh` | Writes the README kernel tables from each kernel's `static meta`; `--check` fails if anything is missing |
| `tools/bench-test.html` | Round-trip test: adds every tray item and Kob, saves, reloads and compares (open it over http) |
| `docs/DECISIONS.md` | Why KobUI is built the way it is |
| `index.html` | Kernel catalogue |
| `automation/kobui-apply.sh` | Apply to app: write, build and test a change on a branch; merge only after you confirm; or throw it away |
| `samples/` | The test sounds (drum and bass loop, chord, spoken voice, full mix), made from scratch by `make-samples.py`, so they're free to share |
| `maps/app-maps.js` | The app maps: each app's stages, kernels and cables (format in the file's header) |
| `mac/main.swift` | Native window (WebKit) that serves the bundled web app from `kobui://app/` |
| `mac/make-icon.swift` | Draws the app icon |
| `mac/build.sh` | Builds `build/KobUI.app` |
| `mac/install.sh` | Builds, installs to Applications, adds a Desktop shortcut |

## Credits

The XY pad, momentary button and shared pointer gestures are adapted from [openflowfm/widgets](https://github.com/openflowfm/widgets) (MIT License). Fonts: Barlow and Barlow Condensed from Google Fonts (loaded online; the app falls back to system fonts offline).
