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

## D9. Control cables in patch code; every sound and effect module is a code module (2026-12)
Context: D8 compiles audio cables between code modules. The bench's other cables (a clock's gate, a sequencer's step, an LFO's wave) still run in the bench's own frame loop (`send()` in `bench/bench.js`, about 60 times a second), which is too coarse for drums and is not code anyone can read. Plan A moves every older sound and effect module to a code module, so control cables must be written as code too, and must sound the same in the bench and in an exported page.
Decision:
- **Two kinds of control cable, written two ways.**
  - An **event** (a gate, a trigger, a clock tick) is a function call with an exact time. Each event input of a module is a function in the patch, such as `drum1Hit(time, velocity)` or `seq1Clock(time)`, and a cable is a call to it from the module that sends the event. `time` is always on the audio clock (`audio.currentTime`'s seconds), so every sound is scheduled with `start(time)` and `setValueAtTime(..., time)`, never on a screen event.
  - A **signal** (an LFO's wave) is audio-rate Web Audio: the LFO is an `OscillatorNode`, and its cable is a `connect()` into the target's AudioParam, through a gain that sets how far it moves the param (half the param's range at full depth). The LFO swings the knob around its own setting, as on a synth, instead of replacing it.
  - A sequencer step value into a param (such as pitch) is an event too: `param.setValueAtTime(value, time)`.
- **The Clock is a look-ahead scheduler.** `kob.clock(tempo, perBeat, onTick)` wakes every 25 ms and calls `onTick(time)` for every step due in the next 0.1 s, each with its exact time. Step times are added up from the tempo (`next += 60 / tempo / perBeat`), never read from a timer, so they are the same in every run. In an offline render (`renderKob`), it schedules every step up to the render's length at once, so the bench and an exported page render the same samples.
- **What the code says is what is patched.** Only cables on the bench appear in the code, each with a comment naming it. Event cables that loop back on themselves are refused when you connect them, because a function calling itself forever would hang the page.
- **The screen follows the code, not the other way round.** A sequencer's moving light, a pad's flash or a meter is told what happened by `kob.show(name, value, time)`, which the bench shows at that moment and an exported page ignores. A level out appears in the code (`kob.watch('drum1', drum1)`) only if it is cabled to something on the bench. A Basic kernel cabled into a code module's knob turns that knob through `kob.set`, exactly as your hand does, so the older code↔non-code refusal goes away.
- **Nothing a knob does restarts the program.** Numbers that are not AudioParams (tempo, a drum's tune and decay, a reverb's size, a drive amount) are `kob.value(name, value, range, onSet)`: a box the code reads at the time of each event, with an optional `onSet` for things that must be rebuilt (a reverb's impulse, a drive's curve). A sequencer's steps are `kob.steps(name, [1, 0, ...])`, and each 0 or 1 is marked in the code panel like a knob's number. Choices (drum kind, wave, filter kind) still write a new program and restart it, as in D8; that is why the code contains only the chosen drum's lines.
- **Helpers live in the patch when a module needs them.** Seeded noise (for snares, hats and reverb impulses) and the drive curve are short functions written into the patch's Helpers section only when a module uses them, so a learner sees them and a render is repeatable. `kob.js` holds only plumbing that every patch shares.
- **`bench/kob.js` gains:** `kob.value`, `kob.steps`, `kob.clock`, `kob.on` and `kob.fire` (a module's own button, or a Basic kernel cabled into an event socket, calls one of the code's functions now), `kob.show`, `kob.watch`, `kob.sample` (a recording by name, from the bench's test sounds or a dropped file; an exported page carries the bytes inside it), and `kob.stop()` (clears the clock's timer; the bench calls it with `ctx.close()`). `kob.set(name, value, time)` takes an optional time, so a sequencer step that sets a plain number (a synth's note) lands on the step. `makeKob({ audio, onKnob, onShow, onWatch, sounds, until })`: `until` is the render length for offline runs. `kob.knob` and `kob.out` are unchanged, so the D8 patches keep working.
- **What moves, and the old LFO.** Clock, Step sequencer, Drum voice, Synth voice, Test sound, Sampler, Output and every effect become code modules; older saved patches load converted (old type → new type, old knob values → named params, old ports → new ports). The Basic "LFO (helper)" that only moves on-screen kernels stays a Basic helper (no sound); the new code LFO is the one that moves sound. The Clock's Run toggle goes: the clock runs while the patch plays. Test sound and Sampler ask for their recording by name (`kob.sample('beat')`, `kob.sample('drumloop')`, or `kob.sample('sampler1.file')` for a dropped file). An exported page carries the bytes of each recording it plays inside it, as base64; a saved patch never does, and never names the file (D4). The clock starts once those recordings have loaded, so the first steps have something to play.
- **Open choice:** an LFO cabled into a value that is not an AudioParam (tempo, tune, decay) would need the code to work out the wave's height at each event's time. Pass one refuses that cable with a message; it can be added later.

Example: the code the bench would write for Clock → Step sequencer → Drum voice (Kick) → Delay.
```js
// Your patch, written as code. This is what plays.
// audio is the Web Audio context; kob is KobUI's small helper (kob.js).

// Clock 1: counts time in steps
const clock1 = kob.value('clock1.tempo', 120, { min: 40, max: 240, unit: 'bpm' });

// Step sequencer 1: eight steps; a 1 plays, a 0 rests
const seq1 = kob.steps('seq1.steps', [1, 0, 0, 0, 1, 0, 0, 0]);
let seq1At = -1;

// Drum voice 1: a kick drum
const drum1 = new GainNode(audio);
const drum1Tune = kob.value('drum1.tune', 0, { min: -12, max: 12, unit: 'st' });
const drum1Decay = kob.value('drum1.decay', 1, { min: 0.2, max: 2 });
function drum1Hit(time, velocity) {
  const pitch = Math.pow(2, drum1Tune.value / 12);   // 12 semitones up doubles the pitch
  const length = 0.5 * drum1Decay.value;
  const body = new OscillatorNode(audio);
  const fade = new GainNode(audio);
  body.frequency.setValueAtTime(150 * pitch, time);
  body.frequency.exponentialRampToValueAtTime(45 * pitch, time + 0.15);
  fade.gain.setValueAtTime(velocity, time);
  fade.gain.exponentialRampToValueAtTime(0.0001, time + length);
  body.connect(fade).connect(drum1);
  body.start(time);
  body.stop(time + length + 0.05);
}

// Delay 1: repeats the sound, each echo quieter
const delay1 = { in: new GainNode(audio), out: new GainNode(audio) };
const delay1Echo = new DelayNode(audio, { maxDelayTime: 2 });
const delay1Again = new GainNode(audio);
const delay1Wet = new GainNode(audio);
kob.knob('delay1.time', delay1Echo.delayTime, 0.35, { min: 0.02, max: 1.2, unit: 's' });
kob.knob('delay1.feedback', delay1Again.gain, 0.4, { min: 0, max: 0.9 });
kob.knob('delay1.mix', delay1Wet.gain, 0.35, { min: 0, max: 1 });
delay1.in.connect(delay1.out);                                    // the dry sound
delay1.in.connect(delay1Echo).connect(delay1Wet).connect(delay1.out);
delay1Echo.connect(delay1Again).connect(delay1Echo);              // each echo goes round again

// Audio cables. Anything with no cable out goes to the speakers (kob.out).
drum1.connect(delay1.in);
delay1.out.connect(kob.out);

// Control cables. Each one is a call, with the exact time the sound should start.
function seq1Clock(time) {
  seq1At = (seq1At + 1) % seq1.length;
  kob.show('seq1.step', seq1At, time);                           // lights the step on screen
  if (seq1[seq1At]) {
    drum1Hit(time, 1);                                            // cable: Step sequencer 1 gate → Drum voice 1 trigger
  }
}
kob.clock(clock1, 4, time => {                                    // 4 steps to a beat, scheduled a little ahead
  seq1Clock(time);                                                // cable: Clock 1 gate → Step sequencer 1 clock
});
```
An LFO on the delay time would add:
```js
// LFO 1: a slow wave that moves another knob
const lfo1 = new OscillatorNode(audio);
const lfo1Depth = new GainNode(audio);
kob.knob('lfo1.rate', lfo1.frequency, 0.5, { min: 0.05, max: 20, unit: 'Hz' });
kob.knob('lfo1.depth', lfo1Depth.gain, 0.2, { min: 0, max: 1 });
lfo1.connect(lfo1Depth);
lfo1.start();
lfo1Depth.connect(new GainNode(audio, { gain: 0.59 })).connect(delay1Echo.delayTime);   // cable: LFO 1 → Delay 1 time (±0.59 s at full depth)
```
Consequences:
- `bench/codepatch.js` writes event and signal cables as well as audio cables, and the bench's frame-loop `send()` carries only what Basic kernels say to each other and to modules (between two code modules, it carries nothing). Each module's type in `bench/modules.js` declares its event ins, control outs and the lines it writes, and `old`: how a module saved before D9 maps onto it, so older saved patches load converted (the Clock's Run socket is gone, so a cable into it is dropped).
- Pass one moved Clock, Step sequencer, Drum voice, Synth voice, Test sound, LFO (new), Drive, Delay, Reverb, Compressor, Mixer and Output. The older Filter and VCA became the D8 Filter and Volume. The old code↔non-code refusal is gone; a cable is refused only when the code cannot say it (an LFO into a plain number, a level into a module, a loop of calls).
- Rendered offline, Clock → Sequencer → Drum → Delay gives the same samples from the bench and from the exported page (maximum difference 0). With several voices sounding at once, the browser adds them in an order that can change from run to run, so two bench renders of the same big patch already differ by about 1e-6 (−120 dB); the exported page stays within that.
- Pass two moved the Sampler (its Rate in percent became a speed, 1 = as recorded; its position out is gone). Clock → Sequencer → Sampler → Delay, and a Sampler and Test sound playing a dropped file, render sample-identical in the bench and in the exported page.
- Round-trip test after pass one: 214 items, fingerprint a3e9a91e322b1cb4, without code modules d8e5405d1c288451 (it was a3d7d58ca6386b03 while the older modules were in the tray; it now covers Basic kernels and Kobs only). After pass two: 215 items, fingerprint 84fd21ac041009fd, without code modules d8e5405d1c288451.
