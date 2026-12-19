# Decisions

One entry per decision that should outlast a single conversation or session. Newest last.
Each entry: context, decision, consequences. Change a decision by adding a new entry that supersedes it, not by editing the old one.

## D1. KobUI is a workbench and a learn-to-code tool, not only a map (2026-12)
Context: KobUI began as a library of kernels and a Patch Bench that maps the owner's apps. The owner wants people (themselves first) to build working sound patches on the bench and learn to code by seeing what those patches mean.
Decision: every patch on the bench has code a person can read, at three levels: the **patch code** (the short program the whole bench compiles to), the **kernel code** (the existing code inspector) and, later, the **app code** (from the app maps).
Consequences: the work is done in this order: this log; kernel descriptions and a generated catalogue; the bench's saved data as its one source of truth; a trial build (oscillator, filter, knob); the full code panel, Export as HTML and a set of effects; `.kob` file sharing; lessons. Each step must be useful on its own.

## D2. The patch code is what runs (2026-12)
Context: the code could be a description shown beside the bench, or the program the bench actually runs. A description is cheaper but can quietly drift from what you hear.
Decision: the bench runs the code it shows. The compiler turns the saved patch into one program; that program is what plays.
Consequences:
- The code declares its controls (`kob.knob('Cutoff', 800, {...})`). Turning a knob changes that number in the text and the running sound at once, without restarting. Adding or removing modules or cables recompiles and re-runs the program (a short gap in the sound is expected).
- A small helper, `kob.js`, ties the program to the kernels on screen. The program is otherwise plain Web Audio.
- Export as HTML writes the same program plus `kob.js` and the kernels it uses, so the exported file plays exactly what the bench plays.
- Only code KobUI generated runs. A person can edit numbers in the code panel, not type new code. Allowing free typing later needs its own safety design first.
- Tests can render a few seconds of a patch offline and compare it with what the bench plays.

## D3. Modules are a new kind of part; kernels stay audio-free (2026-12)
Context: working effects need audio code, and the kernel rule forbids audio or app logic in a kernel. The bench already hides small processors (a distortion curve, an impulse reverb) inside `patch.html`.
Decision: KobUI has four kinds of thing:
- **Kernel:** one UI control. One file, no imports, no audio, no app logic (unchanged).
- **Module (new):** one processor, such as an oscillator, filter, delay, reverb, distortion or drum voice. It holds its Web Audio nodes and the template for the lines of patch code it writes, and uses kernels as its controls.
- **Kob:** the set of kernels and modules from one app, shown as a bench preset.
- **Map:** an app's stages, parts and cables, in the order the app uses them.
Consequences: modules get their own folder, catalogue section and docs, like kernels. The library-sync rule will need a line for modules once the first ones exist.

## D4. Sharing is by file only (2026-12)
Context: share links need a public address, and the owner does not plan to host KobUI publicly. KobUI runs as a Mac app and from a local server.
Decision: a patch is shared as a `.kob` file (export and import), never as a link.
Consequences: a `.kob` file has a size limit, plays nothing until the person chooses to, and never contains local file paths or sample file names that could identify anyone.

## D5. Ideas from other projects are rebuilt, never copied (2026-12)
Context: strudel-patchboard (AGPL-3.0) inspired D1 to D4. Copying its code would put KobUI under the AGPL.
Decision: KobUI takes ideas from projects with copyleft licences but no code. Code is borrowed only from permissively licensed projects (MIT and similar) and credited in the README, as openflowfm/widgets already is.
Consequences: every module, the compiler and `kob.js` are written for KobUI.

## D6. Each kernel carries its own catalogue facts (2026-12)
Context: the README table, the catalogue cards and the bench tray were kept in step by hand, by people and by the auto-sync job. The patch-code compiler (D2) will also need to read what each kernel is.
Decision: every kernel declares `static meta = { kind, does, apps, events }` (and `bench: false` if it has no place on the Patch Bench). `kind` is turn, press or show. `./tools/catalogue.sh` writes the README kernel tables from these; `./tools/catalogue.sh --check` changes nothing and fails if any kernel lacks valid meta, a catalogue card in `index.html` or a bench entry in `patch.html`, or if the README is out of date. Both run with what macOS already has (JavaScriptCore and the system Python), so no install is needed.
Consequences: the README tables are never edited by hand. The catalogue cards in `index.html` stay hand-written, because their demos are chosen with care; the check only makes sure every kernel has one. Meta starts small on purpose: fields are added when something reads them (the trial build will add each kernel's value range and the attribute it patches).

## D7. The Patch Bench's code lives in bench/, as plain scripts that share one scope (2026-12)
Context: `patch.html` had grown to about 2,400 lines (styles, page and all the bench's code in one script), and nearly every change to KobUI edited it.
Decision: `patch.html` holds only the page. Its code moved, unchanged, into `bench/` in load order: `engine.js`, `kernels.js` (the Basic kernels tray), `modules.js` (sound and effect modules), `kobs.js`, `bench.js`, `maps.js`, `listen.js`, `apply.js`, `library.js`, `inspector.js`, with styles in `bench.css`. They are plain scripts, not ES modules: a name declared at the top of one file is visible in the files after it, so the move needed no code changes.
Consequences: a function one file calls while it loads must be declared in that file or an earlier one. Every top-level name is shared with the other scripts on the page, `maps/app-maps.js` included, so two files must never declare the same name. `tools/bench-test.html` adds every tray item and Kob, saves, reloads and compares, and reports page errors, which also catches a name clash. The split was proven by an identical fingerprint before and after. Moving to ES modules can come later if the shared scope starts to hurt.

## D8. Trial build: code modules, named params and patch code that runs (2026-12)
Context: D2 says the bench runs the code it shows. Before moving the whole bench, three modules prove the idea end to end, and their saved form is the start of the bench's graph format.
Decision:
- **Code modules** (Oscillator, Filter, Volume, in the tray under Code modules) are defined in `bench/modules.js` by the Web Audio node they make and their **named params**: a choice (an option written into the node, such as `type: 'sawtooth'`) or a knob (an AudioParam with min, max and step). A saved patch stores a code module as `{ id, type, name, x, y, params: { name: value } }`, with no HTML and no list of values. Older modules are saved exactly as before.
- `bench/codepatch.js` compiles the bench's code modules and the audio cables between them into one program, in plain Web Audio plus `bench/kob.js` (`kob.knob`, `kob.set`, `kob.out`). The Patch code panel shows it; Play runs it with `new Function('audio', 'kob', code)`.
- Turning a knob changes only its number in the code and calls `kob.set`, so the sound changes without a restart. Any other change (a module, a cable, a choice) writes a program of a different shape, which runs again from the start. Each run gets its own AudioContext, and stopping closes it, so nothing from an old run keeps playing.
- Only code the compiler writes is run. Params are checked against their module's options or range before they reach the code, so a loaded file cannot put its own code into the program.
- Export as HTML writes one file: the same program inside `function patch(audio, kob)`, `kob.js` and `kernel-knob.js`. Rendered offline for half a second, the bench and the exported file give the same samples (maximum difference 0).
Consequences: code modules connect only to other code modules for now; older modules keep running the old way until they move over one at a time. Still to come: the rest of the sound and effect modules as code modules, control cables (an LFO or a sequencer driving a param) written as code, and typing a number in the code panel.
