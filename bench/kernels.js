/* KobUI Patch Bench: how each basic kernel speaks on cables, and the Basic kernels tray (the T table starts here).
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= adapters: how each module speaks on cables (numbers 0..1) =================
   Basic parts: listen + fromEvent (part event → outputs), write (input → part), read (current outputs).
   Composite modules (helpers, sound): setup(m) wires their inner parts, write(m.part, port, n, m), tick(m, dt). */
const norm = el => (el.value - el.min) / ((el.max - el.min) || 1);
const num = (el, a, d) => { const v = parseFloat(el.getAttribute(a)); return Number.isFinite(v) ? v : d; };
const ranged = { listen: ['input', 'change'], ins: ['value'], outs: ['value'],
  read: el => ({ value: norm(el) }), fromEvent: el => ({ value: norm(el) }),
  write: (el, p, n) => { el.value = el.min + n * (el.max - el.min); return { value: norm(el) }; } };
const rising = (m, p, n) => { const r = n > .05 && !((m.prev[p] ?? 0) > .05); m.prev[p] = n; return r; };
const pulse = (m, port, n, ms = 60) => { send(m, { [port]: n }); m.off = m.off || {}; m.off[port] = performance.now() + ms; };
const knobSet = (k, n) => { k.value = k.min + n * (k.max - k.min); };
const FXK = (cls, label, min, max, value, extra = '') => `<kernel-knob class="${cls}" label="${label}" min="${min}" max="${max}" value="${value}" ${extra} style="--kernel-accent:#7fd4ff"></kernel-knob>`;

const padBanks = 'ABCDEFGH';
const setPadBank = (el, bank) => {
  el.querySelector('select').value = bank;
  el.querySelectorAll('kernel-pad').forEach(pad => pad.setAttribute('bank', bank));
};
const drumPatternSteps = '1000100010001010';
const drumKits = ['Analog', 'Hybrid'];
const decayPorts = ['analog-open', 'analog-closed', 'hybrid-open', 'hybrid-closed'];

const T = {
  knob:   { name: 'Knob', g: 'basic', html: '<kernel-knob label="Amount" min="0" max="100" value="50" step="1"></kernel-knob>', ...ranged },
  typedknob: { name: 'Typed dial', g: 'basic', html: '<kernel-knob label="Pitch" min="-24" max="24" home="0" value="0" step="1" unit=" st" editable ticks="16" style="--kernel-accent:#ff5a6e"></kernel-knob>', ...ranged },
  stepknob: { name: 'Stepped knob', g: 'basic', html: '<kernel-knob label="Target" options="OFF|Detune|Bandwidth|Drive|Color|Wah|Mix" value="0" style="--kernel-accent:#3fd1c4"></kernel-knob>',
            listen: ['input', 'change'], ins: ['pick'], outs: ['pick'],
            read: el => ({ pick: norm(el) }), fromEvent: el => ({ pick: norm(el) }),
            write: (el, p, n) => { el.value = Math.round(n * el.max); return { pick: norm(el) }; } },
  fader:  { name: 'Fader', g: 'basic', html: '<kernel-fader label="Level" min="0" max="100" value="70" step="1" style="--length:120px"></kernel-fader>', ...ranged },
  field:  { name: 'Data field', g: 'basic', html: '<kernel-field label="Steps" min="1" max="16" value="8" default="8"></kernel-field>', ...ranged },
  // yadlos-wokshop's Studio In/Out: click to type a timecode, Enter applies, Esc discards
  // Slice Lab's Number of Slices: click it first, then the wheel changes it
  clickwheelfield: { name: 'Click-then-scroll field', g: 'basic', html: '<kernel-field label="Number of Slices" min="2" max="128" value="16" wheel-needs-click style="--width:150px"></kernel-field>', ...ranged },
  timefield: { name: 'Timecode field', g: 'basic', html: '<kernel-field label="In" timecode min="0" max="9000" value="8004" style="--width:120px"></kernel-field>', ...ranged },
  xy:     { name: 'XY pad', g: 'basic', html: '<kernel-xypad label="XY" style="--width:140px;--height:140px"></kernel-xypad>',
            listen: ['input', 'change'], ins: ['x', 'y'], outs: ['x', 'y'],
            read: el => ({ x: el.x, y: el.y }), fromEvent: (el, e) => ({ x: e.detail.x, y: e.detail.y }),
            write: (el, p, n) => { el[p] = n; return { [p]: el[p] }; } },
  // Slice Lab's Bass LFO: a screen that runs on its own and sends its wave; a knob that shows what an LFO does to it
  lfoscope: { name: 'LFO screen', g: 'basic', html: '<kernel-lfo running rate="1" style="--width:200px;--height:70px"></kernel-lfo>',
            listen: ['input', 'change'], ins: ['rate', 'depth'], outs: ['wave'],
            read: el => ({ wave: .5 + .5 * el.value }), fromEvent: el => ({ wave: .5 + .5 * el.value }),
            write: (el, p, n) => { if (p === 'rate') el.rate = (.05 + n * 8).toFixed(3); else el.depth = n.toFixed(3); return { wave: .5 + .5 * el.value }; } },
  modknob: { name: 'Modulated knob', g: 'basic', html: '<kernel-knob label="LP cutoff" min="20" max="20000" value="1200" step="1" unit=" Hz" mod="0.25"></kernel-knob>',
            listen: ['input', 'change'], ins: ['value', 'mod'], outs: ['value'],
            read: el => ({ value: norm(el) }), fromEvent: el => ({ value: norm(el) }),
            write: (el, p, n) => { if (p === 'mod') el.setAttribute('mod-pos', (n * 2 - 1).toFixed(3)); else el.value = el.min + n * (el.max - el.min); return { value: norm(el) }; } },
  toggle: { name: 'Toggle', g: 'basic', html: '<kernel-toggle>Toggle</kernel-toggle>',
            listen: ['change'], ins: ['on'], outs: ['on'],
            read: el => ({ on: el.on ? 1 : 0 }), fromEvent: el => ({ on: el.on ? 1 : 0 }),
            write: (el, p, n) => { el.on = n >= .5; return { on: el.on ? 1 : 0 }; } },
  button: { name: 'Button', g: 'basic', html: '<kernel-toggle tone="solid" momentary>Hit</kernel-toggle>',
            listen: ['press', 'release'], ins: [], outs: ['gate'], fromEvent: (el, e) => ({ gate: e.type === 'press' ? 1 : 0 }) },
  encoder:{ name: 'Encoder (endless)', g: 'basic', html: '<kernel-encoder label="Data" led="white"></kernel-encoder>',
            listen: ['input', 'change'], ins: ['on'], outs: ['step', 'gate'],
            fromEvent: (el, e) => e.type === 'input' ? { step: e.detail.delta > 0 ? 1 : 0 } : { gate: e.detail.pressed ? 1 : 0 },
            write: (el, p, n) => { el.setAttribute('led', n >= .5 ? 'white' : 'dim white'); return { on: n }; } },
  panelkey:{ name: 'Panel key', g: 'basic', html: '<kernel-panelkey label="Play" led="dim green"></kernel-panelkey>',
            listen: ['change'], ins: ['on'], outs: ['gate'], fromEvent: (el, e) => ({ gate: e.detail.pressed ? 1 : 0 }),
            write: (el, p, n) => { el.setAttribute('led', n >= .5 ? 'green' : 'dim green'); return { on: n }; } },
  seg:    { name: 'Segmented', g: 'basic', html: '<kernel-segmented options="A|B|C|D" value="0"></kernel-segmented>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // with multiple, the patch value follows the first option on
            read: el => ({ pick: (el.multiple ? el.values[0] : el.value) / Math.max(1, el.options.length - 1) }),
            fromEvent: el => ({ pick: (el.multiple ? el.values[0] : el.value) / Math.max(1, el.options.length - 1) }),
            write: (el, p, n) => { const k = el.options.length - 1; el.value = Math.round(n * k); return { pick: (el.multiple ? el.values[0] : el.value) / Math.max(1, k) }; } },
  hotspots: { name: 'Map hotspots', g: 'basic', html: '<kernel-hotspots label="Map" spots="North@30,30|East@72,40|South@45,75" icons="◉|◇|✦" states="ready|busy|issue" value="-1" style="--width:200px;--height:140px"></kernel-hotspots>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // pick 0 = nothing picked, then each spot in turn up to 1
            read: el => ({ pick: (el.value + 1) / Math.max(1, el.spots.length) }),
            fromEvent: el => ({ pick: (el.value + 1) / Math.max(1, el.spots.length) }),
            write: (el, p, n) => { const k = el.spots.length; el.value = Math.round(n * k) - 1; return { pick: (el.value + 1) / Math.max(1, k) }; } },
  list:   { name: 'Searchable list', g: 'basic', html: '<kernel-list search value="0" items="Alpha;First;Mon|Beta;Second;Tue|Gamma;Third;Wed|Delta;Fourth;Thu" style="--width:180px;--height:190px"></kernel-list>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // pick 0 = first row, up to 1 = last row
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            write: (el, p, n) => { const k = el.rows.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  // yadlos-wokshop's File and Clip Library: a trash button on each row removes it
  listx:  { name: 'Removable list', g: 'basic', html: '<kernel-list removable value="0" items="Take 1;Video;12:04|Bass DI;Audio;3:41|Room mic;Audio;5:10|Take 2;Video;8:22" style="--width:180px;--height:190px"></kernel-list>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // pick 0 = first row, up to 1 = last row
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            write: (el, p, n) => { const k = el.rows.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  // SliceBox's Pull from project: pick a part, then Pull; a pulled row keeps a tick and where it went
  listm:  { name: 'Marked list', g: 'basic', html: '<kernel-list value="1" marks="0:Pattern 9" items="Drums (Analog);Pattern 1;1 bar · 12 hits|Bass;Pattern 2;2 bars · 14 notes|Track: Keys;Pattern 4;4 bars · 9 hits" style="--width:200px;--height:190px"></kernel-list>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // pick 0 = first row, up to 1 = last row
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.rows.length - 1) }),
            write: (el, p, n) => { const k = el.rows.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  // SliceBox's Import: tick files on an SD card. picked counts the ticks; confirm sends 1 when the files go
  // SliceBox's FX page: an effect slot (pick GUTSHOT, Duress or the FET, or empty it; switch it off and on)
  insertslot: { name: 'Insert slot', g: 'basic', html: '<kernel-insertslot options="GUTSHOT;Saturation: grit and weight|Duress;Compressor with grit|FET;1176-style compressor" value="0" style="width:300px"></kernel-insertslot>',
            listen: ['change'], ins: ['on'], outs: ['on', 'pick'],
            // pick: 0 = empty, up to 1 = the last option
            read: el => ({ on: el.on ? 1 : 0, pick: (el.value + 1) / Math.max(1, el.options.length) }),
            fromEvent: el => ({ on: el.on ? 1 : 0, pick: (el.value + 1) / Math.max(1, el.options.length) }),
            write: (el, p, n) => { if (el.value >= 0) el.on = n >= .5; return { on: el.on ? 1 : 0 }; } },
  files:  { name: 'File picker', g: 'basic', html: '<kernel-filepicker title="Import samples" confirm="Import" accept="wav;aif" paths="SD card/Samples/Kick.wav|SD card/Samples/Snare.wav|SD card/Samples/Loops/Break.wav|SD card/Samples/Loops/Keys.wav|This box/Take 1.wav" style="--width:360px;--height:280px"></kernel-filepicker>',
            listen: ['input', 'change'], ins: [], outs: ['picked', 'confirm'],
            read: el => ({ picked: Math.min(1, el.picked.length / 4), confirm: 0 }),
            fromEvent: (el, e) => ({ picked: Math.min(1, el.picked.length / 4), confirm: e && e.type === 'change' && e.detail.files ? 1 : 0 }) },
  checklist: { name: 'Checklist', g: 'basic', html: '<kernel-checklist selectable value="0" items="Age 18 or over|met&#10;Level L2–S1|fail|Record: C5-C6&#10;6 months of therapy|unknown" style="width:220px"></kernel-checklist>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            // pick 0 = first row, up to 1 = last row
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.items.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.items.length - 1) }),
            write: (el, p, n) => { const k = el.items.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  cliplane: { name: 'Clip lane', g: 'basic', html: '<kernel-cliplane label="Video" value="0" position="0" clips="Room cam;0:08–0:38;30|Stage left;1:12–1:27;15|Drum cam;2:40–3:05;25" style="--width:300px"></kernel-cliplane>',
            listen: ['change'], ins: ['pick', 'head'], outs: ['pick'],
            // pick 0 = first clip, up to 1 = last clip; head moves the playhead 0..1
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.clips.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.clips.length - 1) }),
            write: (el, p, n) => { if (p === 'head') { el.setAttribute('position', n); return {}; } const k = el.clips.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  cliprule: { name: 'Clip lane + ruler', g: 'basic', html: '<kernel-cliplane label="Audio" value="0" position="0" ruler="90" clips="Board mix;0:00–0:45;45|Room mics;2:10–2:35;25" style="--width:300px;--height:62px"></kernel-cliplane>',
            listen: ['change'], ins: ['pick', 'head'], outs: ['pick'],
            // yadlos-wokshop's Merge tracks: clips sized against a shared 90 s ruler
            read: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.clips.length - 1) }),
            fromEvent: el => ({ pick: Math.max(0, el.value) / Math.max(1, el.clips.length - 1) }),
            write: (el, p, n) => { if (p === 'head') { el.setAttribute('position', n); return {}; } const k = el.clips.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  colorgrade: { name: 'Color grade', g: 'basic', html: '<kernel-colorgrade label="Color" style="--width:260px"></kernel-colorgrade>',
            listen: ['input', 'change'], ins: ['sat', 'contrast', 'exposure', 'hue', 'temp', 'tint'], outs: ['sat', 'contrast', 'exposure', 'hue', 'temp', 'tint'],
            // every port 0..1 across its slider's range; 0.5 = neutral (sat 0.5 = 100%)
            read: el => cgNorm(el.value),
            fromEvent: (el, e) => { const all = cgNorm(el.value), p = Object.keys(CG).find(k => CG[k][0] === e.detail.name); return p ? { [p]: all[p] } : all; },
            write: (el, p, n) => { const [k, lo, hi] = CG[p]; el.setAttribute(k, Math.round((lo + n * (hi - lo)) * 10) / 10); return { [p]: n }; } },
  // yadlos-wokshop's Auto-Cut Performance: a camera pick for each shot of a rough cut
  shotlist: { name: 'Shot list', g: 'basic', html: '<kernel-shotlist angles="A|B|C" length="20" shots="0:A|5:B|10.4:C|15:A" style="--width:220px"></kernel-shotlist>',
            listen: ['change'], ins: ['angle'], outs: ['angle'],
            // angle 0 = first camera, up to 1 = last; out follows the shot just changed, in sets the first shot
            read: el => ({ angle: Math.max(0, el.angles.indexOf(el.shots[0]?.angle)) / Math.max(1, el.angles.length - 1) }),
            fromEvent: (el, e) => ({ angle: Math.max(0, el.angles.indexOf(e.detail.angle)) / Math.max(1, el.angles.length - 1) }),
            write: (el, p, n) => {
              const k = el.angles.length - 1, list = el.shots; if (!list.length) return {};
              list[0].angle = el.angles[Math.round(n * k)]; el.shots = list; return { angle: Math.round(n * k) / Math.max(1, k) };
            } },
  scrubber: { name: 'Player bar', g: 'basic', html: '<kernel-scrubber label="preview" duration="30" position="0" style="--width:280px"></kernel-scrubber>',
            listen: ['input', 'change', 'play', 'pause'], ins: ['pos', 'play'], outs: ['pos', 'playing'],
            // pos 0..1 across the duration; play gate >= 0.5 plays. The bench stands in for the media:
            // while playing it moves the playhead in real time and stops at the end.
            read: el => ({ pos: el.duration ? el.position / el.duration : 0, playing: el.playing ? 1 : 0 }),
            fromEvent: el => ({ pos: el.duration ? el.position / el.duration : 0, playing: el.playing ? 1 : 0 }),
            write: (el, p, n) => {
              if (p === 'pos') { el.position = n * el.duration; return { pos: n }; }
              el.playing = n >= .5; return { playing: el.playing ? 1 : 0 };
            },
            tick: (m, dt) => {
              const el = m.part; if (!el.playing || !el.duration) return;
              let t = el.position + dt;
              if (t >= el.duration) { t = el.duration; el.playing = false; }
              el.position = t;
              send(m, { pos: t / el.duration, playing: el.playing ? 1 : 0 });
            } },
  pad:    { name: 'Pad', g: 'basic', html: '<kernel-pad label="Pad" sub="Hit me" style="--size:76px"></kernel-pad>',
            listen: ['trigger', 'release'], ins: ['hit'], outs: ['hit'],
            fromEvent: (el, e) => ({ hit: e.type === 'trigger' ? e.detail.velocity / 127 : 0 }),
            write: (el, p, n, m) => { if (rising(m, p, n)) el.flash(); return { hit: n }; } },
  padbank: { name: 'Bank-aware typing pads', g: 'basic',
             html: `<div><label>Bank <select aria-label="Pad bank">${[...padBanks].map(bank => `<option>${bank}</option>`).join('')}</select></label>
               <div data-pad-bank tabindex="0" role="group" aria-label="Slice Lab pads" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px">
                 ${[...'AWSEDFTGYHUJKOLP'].map((key, i) => `<kernel-pad bank="A" slot="${i + 1}" sub="${key}" key="${key}" key-scope="group" style="--size:42px"></kernel-pad>`).join('')}
               </div></div>`,
             ins: ['bank'], outs: ['bank', 'pad', 'hit'],
             setup: m => {
               const select = m.part.querySelector('select');
               select.addEventListener('change', () => {
                 setPadBank(m.part, select.value);
                 send(m, { bank: padBanks.indexOf(select.value) / 7 });
                 m.part.querySelector('[data-pad-bank]').focus();
               });
               m.part.addEventListener('trigger', ({ detail }) => {
                 send(m, { pad: detail.index / 127, hit: detail.velocity / 127 });
               });
               m.part.addEventListener('release', ({ detail }) => {
                 send(m, { pad: detail.index / 127, hit: 0 });
               });
             },
             write: (el, port, n) => {
               const bank = Math.round(n * 7);
               setPadBank(el, padBanks[bank]);
               return { bank: bank / 7 };
             } },
  drop:   { name: 'Sample box', g: 'basic', html: '<kernel-dropzone style="width:200px"></kernel-dropzone>',
            listen: ['file'], ins: [], outs: ['loaded'], fromEvent: () => ({ loaded: 1 }) },
  // funkadelic-astronaut's Rhythm panel: tap a tempo. tempo is 0..1 from min to max BPM; beat 0..1 moves along the dots
  taptempo: { name: 'Tap tempo', g: 'basic', html: '<kernel-taptempo value="120" beats="4"></kernel-taptempo>',
            listen: ['change'], ins: ['tap', 'beat'], outs: ['tempo', 'tapped'],
            read: el => ({ tempo: ((el.value ?? el.min) - el.min) / ((el.max - el.min) || 1) }),
            fromEvent: el => ({ tempo: ((el.value ?? el.min) - el.min) / ((el.max - el.min) || 1) }),
            setup: m => m.part.addEventListener('input', () => pulse(m, 'tapped', 1)),
            write: (el, p, n, m) => { if (p === 'tap') { if (rising(m, p, n)) el.tap(); } else el.beat = Math.min(el.beats - 1, Math.floor(n * el.beats)); } },
  // funkadelic-astronaut's synth rack: effects in order. filled is how full the chain is
  chain:  { name: 'Effects chain', g: 'basic', html: '<kernel-chain label="Effects" items="Delay|Granulator|Phase" slots="4" style="--width:440px"></kernel-chain>',
            listen: ['change'], ins: [], outs: ['filled', 'changed'],
            read: el => ({ filled: el.items.length / el.slots }), fromEvent: el => ({ filled: el.items.length / el.slots }),
            setup: m => m.part.addEventListener('change', () => pulse(m, 'changed', 1)) },
  // funkadelic-astronaut's shot preview: a trigger plays the dots again
  dotscope: { name: 'Dot scope', g: 'basic', html: '<kernel-dotscope label="Echoes" dots="0,0,1|0.25,0.35,0.6|0.25,-0.35,0.6|0.5,0.7,0.4,alt|0.5,-0.7,0.4,alt|0.75,0,0.3,dim square" style="--width:240px"></kernel-dotscope>',
            ins: ['play'], outs: [], write: (el, p, n, m) => { if (rising(m, p, n)) el.play(); } },
  // funkadelic-astronaut's Collection: progress 0..1 fills it, and collecting sends a pulse. A trigger on reset makes it new again
  reward: { name: 'Achievement', g: 'basic', html: '<kernel-reward name="Heavy Rotation" how="Reach the goal, then collect" value="0" goal="5" prize="+2" style="--width:240px"></kernel-reward>',
            ins: ['progress', 'reset'], outs: ['collected'],
            setup: m => m.part.addEventListener('change', () => pulse(m, 'collected', 1)),
            write: (el, p, n, m) => { if (p === 'reset') { if (rising(m, p, n)) el.collected = false; } else el.value = n * el.goal; } },
  // funkadelic-astronaut's timing ring: position 0..1 runs through one bar
  beatring: { name: 'Beat ring', g: 'basic', html: '<kernel-beatring label="On the beat"></kernel-beatring>',
            ins: ['position'], outs: [], write: (el, p, n) => { el.position = n * el.beats; } },
  // Pocket Drummer's vibe / notes box: Return sends the text
  prompt: { name: 'Prompt box', g: 'basic', html: '<kernel-prompt label="Vibe or notes" placeholder="A genre, a feel, or what to change" lines="2" style="--width:220px"></kernel-prompt>',
            ins: [], outs: ['sent'],
            setup: m => m.part.addEventListener('change', () => pulse(m, 'sent', 1, 150)) },
  // Pocket Drummer's status line: state 0..1 steps through idle, busy, ok and error
  status: { name: 'Status line', g: 'basic', html: '<kernel-status state="idle" text="Ready" style="--width:220px"></kernel-status>',
            ins: ['state'], outs: [],
            write: (el, p, n) => {
              const i = Math.min(3, Math.floor(n * 4)), st = ['idle', 'busy', 'ok', 'error'][i];
              if (el.state !== st) { el.state = st; el.text = ['Ready', 'Claude is writing a beat…', 'Take 1 · written', 'Error: no loop captured'][i]; }
            } },
  meter:  { name: 'Meter', g: 'basic', html: '<kernel-meter label="Level" style="--length:120px"></kernel-meter>',
            ins: ['level'], outs: [], write: (el, p, n) => { el.value = el.min + n * (el.max - el.min); } },
  formant:{ name: 'Formant graph', g: 'basic', html: '<kernel-formant label="Formants" style="--width:170px"></kernel-formant>',
            ins: ['shift'], outs: [], write: (el, p, n) => { el.shift = -12 + n * 24; } },
  cycler: { name: 'Mode cycler', g: 'basic', html: '<kernel-cycler label="RATIO" leds="NUKE|20:1|10:1|6:1|4:1|3:1|2:1|1:1" states="7|6|5|4|3|2|1|0|0,1,2,3,4,5,6,7" value="3"></kernel-cycler>',
            listen: ['change'], ins: ['pick'], outs: ['pick'],
            read: el => ({ pick: el.value / Math.max(1, el.states.length - 1) }), fromEvent: el => ({ pick: el.value / Math.max(1, el.states.length - 1) }),
            write: (el, p, n) => { const k = el.states.length - 1; el.value = Math.round(n * k); return { pick: el.value / Math.max(1, k) }; } },
  leds:   { name: 'LED ladder', g: 'basic', html: '<kernel-leds label="GR" steps="-3,-6,-10,-14,-20" colors="#e5c049,#e5c049,#e5c049,#e0574a,#e0574a"></kernel-leds>',
            ins: ['amount'], outs: [], write: (el, p, n) => { el.value = n * Math.min(...el.steps) * 1.01; } },
  ledsdot:{ name: 'LED balance', g: 'basic', html: '<kernel-leds label="Balance" direction="dot" steps="1,0,-1" colors="#45c46a,#e8a33a,#e0453c"></kernel-leds>',
            ins: ['balance'], outs: [], write: (el, p, n) => { el.value = n * 2 - 1; } },
  lattice:{ name: 'Kagome lattice', g: 'basic', html: '<kernel-lattice running label="Spin liquid" style="--width:220px;--height:140px"></kernel-lattice>',
            listen: ['input'], ins: ['energy', 'temperature'], outs: ['spinons', 'visons'],
            read: el => ({ spinons: el.spinons / 4, visons: el.visonCount / 4 }),
            fromEvent: (el, e) => ({ spinons: e.detail.spinons / 4, visons: e.detail.visons / 4 }),
            write: (el, p, n) => { if (p === 'temperature') { el.setAttribute('temperature', (n * 40).toFixed(2)); el.setAttribute('vison-hop', n > 0 ? 1 : 0); } else el.energy = n; } },
  bar:    { name: 'Bar', g: 'basic', html: '<kernel-bar label="Progress" data-unit="%" readout="30%" min="0" max="100" value="30" target="80" style="width:180px"></kernel-bar>',
            ins: ['value', 'target'], outs: [],
            write: (el, p, n) => { const v = num(el, 'min', 0) + n * (num(el, 'max', 1) - num(el, 'min', 0)); el.setAttribute(p, v); if (p === 'value' && el.dataset.unit) el.setAttribute('readout', Math.round(v) + el.dataset.unit); } },
  notebars: { name: 'Note bars', g: 'basic', html: '<kernel-notebars label="Strings" low="33" high="88" style="--width:260px;--height:90px"></kernel-notebars>',
            ins: ['note', 'level'], outs: [],
            write: (el, p, n) => {
              if (p === 'note') el._demoNote = n; else el._demoLevel = n;
              const c = el.count, at = (el._demoNote ?? .4) * (c - 1), lv = el._demoLevel ?? .8, L = [], A = [];
              for (let i = 0; i < c; i++) { const d = Math.abs(i - at), k = Math.exp(-d * d / 2); L.push(lv * k); A.push(d < 1.5 ? lv : 0); }
              el.levels = L; el.active = A;
            } },
  pager:  { name: 'Bar pager', g: 'basic', html: '<kernel-pager count="16" value="0"></kernel-pager>',
            listen: ['change'], ins: ['page'], outs: ['page'],
            read: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            fromEvent: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            write: (el, p, n) => { el.value = Math.round(n * (el.count - 1)); return { page: el.value / Math.max(1, el.count - 1) }; } },
  patternbar: { name: 'Pattern bar', g: 'basic', html: '<kernel-pager count="3" value="1" grow format="Pattern {n}" menu="Start new pattern (or just Rec)|Overdub this pattern (Shift+Rec)|Open another pattern|Duplicate as a new pattern|Clear this pattern\'s steps" style="width:300px"></kernel-pager>',
            listen: ['change'], ins: ['page'], outs: ['page'],
            read: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            fromEvent: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            write: (el, p, n) => { el.value = Math.round(n * (el.count - 1)); return { page: el.value / Math.max(1, el.count - 1) }; } },
  skinpager: { name: 'Skin picker', g: 'basic', html: '<kernel-pager labels="Studio Dark|Ivory Hardware|Phosphor|Neon Night|Walnut &amp; Amber|Graph Paper|Arctic" wrap></kernel-pager>',
            listen: ['change'], ins: ['page'], outs: ['page'],
            read: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            fromEvent: el => ({ page: el.value / Math.max(1, el.count - 1) }),
            write: (el, p, n) => { el.value = Math.round(n * (el.count - 1)); return { page: el.value / Math.max(1, el.count - 1) }; } },
  patternslots: { name: 'Pattern slots', g: 'basic', html: '<kernel-patternslots value="0" total="20" style="width:480px;--height:36px" colors="#f0997b|#5dcaa5|#f0997b,#afa9ec|#f0997b|||#ed93b1|||||||||||#5dcaa5|#f0997b" marked="0,3,16"></kernel-patternslots>',
            listen: ['input'], ins: ['pattern'], outs: ['pattern'],
            read: el => ({ pattern: el.value / Math.max(1, el.total - 1) }),
            fromEvent: el => ({ pattern: el.value / Math.max(1, el.total - 1) }),
            write: (el, p, n) => { el.value = Math.round(n * (el.total - 1)); return { pattern: el.value / Math.max(1, el.total - 1) }; } },
  steps:  { name: 'Step strip', g: 'basic', html: '<kernel-steps label="Pattern 1" steps="1000100010001010"></kernel-steps>',
            ins: ['position'], outs: ['moved'],
            setup: m => m.part.addEventListener('change', e => { if (e.detail && e.detail.from !== undefined) pulse(m, 'moved', 1); }),
            write: (el, p, n) => { const k = el.steps.length; el.position = n <= 0 ? -1 : Math.min(k - 1, Math.floor(n * k)); } },
  barsteps: { name: 'Bars of steps', g: 'basic', html: '<kernel-steps extends label="Snare · 8 bars" length="64" per-row="16" steps="00001000000010000000100000001000000010000000100000001000000010000000000000000000000000000000000000000000000000000000000000000000" style="--cell:9px"></kernel-steps>',
            listen: ['change'], ins: ['position'], outs: ['length'],
            read: el => ({ length: el.length / el.steps.length }),
            fromEvent: el => ({ length: el.length / el.steps.length }),
            write: (el, p, n) => { const k = el.steps.length; el.position = n <= 0 ? -1 : Math.min(k - 1, Math.floor(n * k)); } },
  notesteps: { name: 'Note steps', g: 'basic', html: '<kernel-steps editable notes="36:2,,,36,48,,39*,,41:3,,,,43,,46," selected="4"></kernel-steps>',
            listen: ['change'], ins: ['position', 'pitch'], outs: ['pitch'],
            read: el => { const n = (el.noteList[el.selected] || {}).note; return { pitch: n === undefined ? 0 : n / 127 }; },
            fromEvent: el => { const n = (el.noteList[el.selected] || {}).note; return { pitch: n === undefined ? 0 : n / 127 }; },
            write: (el, p, n) => {
              if (p === 'pitch') { el.setPitch(Math.round(n * 127)); return; }
              const k = el.steps.length; el.position = n <= 0 ? -1 : Math.min(k - 1, Math.floor(n * k));
            } },
  wave:   { name: 'Waveform', g: 'basic', html: '<kernel-waveform position="0" style="width:240px;--height:80px"></kernel-waveform>',
            listen: ['seek'], ins: ['position'], outs: ['position'],
            init: el => { el.peaks = peaksOf(LOOP); el.markers = [0, .25, .5, .75]; },
            fromEvent: (el, e) => ({ position: e.detail.position }),
            write: (el, p, n) => { el.setAttribute('position', n); return { position: n }; } },
  editingwave: { name: 'Slice waveform + overview', g: 'basic', html: '<kernel-waveform editable overview viewport="0,0.75" markers="0,.25,.5,.75" style="width:260px;--height:86px"></kernel-waveform>',
                 listen: ['seek', 'input'], ins: ['position'], outs: ['position', 'marker'],
                 init: el => { el.peaks = peaksOf(LOOP); },
                 fromEvent: (el, e) => ({ [e.type === 'seek' ? 'position' : 'marker']: e.detail.position }),
                 write: (el, p, n) => { el.setAttribute('position', n); return { position: n }; } },
  cropwave: { name: 'Crop markers', g: 'basic', html: '<kernel-waveform crop=".1,.9" overview style="width:260px;--height:86px"></kernel-waveform>',
              listen: ['input'], ins: [], outs: ['start', 'end'],
              init: el => { el.peaks = peaksOf(LOOP); },
              read: el => ({ start: el.cropRange[0], end: el.cropRange[1] }),
              fromEvent: (el, e) => ({ start: e.detail.range[0], end: e.detail.range[1] }) },
  filmtrim: { name: 'Video trim filmstrip', g: 'basic', html: '<kernel-waveform label="Video trim" crop=".15,.8" style="width:260px;--height:52px"></kernel-waveform>',
              listen: ['input'], ins: [], outs: ['start', 'end'],
              // yadlos-wokshop's Merge trim: thumbnails stand in for the peaks
              init: el => { el.frames = Array.from({ length: 10 }, (_, i) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="hsl(${250 + i * 9} 45% ${22 + i * 2}%)"/><circle cx="${4 + i % 4 * 2.5}" cy="5" r="2.2" fill="hsl(${30 + i * 6} 80% 60%)"/></svg>`)); },
              read: el => ({ start: el.cropRange[0], end: el.cropRange[1] }),
              fromEvent: (el, e) => ({ start: e.detail.range[0], end: e.detail.range[1] }) },
  wholetrim: { name: 'Trim + entire file', g: 'basic', html: '<kernel-waveform label="Source trim" crop=".3,.55" entire style="width:260px;--height:60px"></kernel-waveform>',
               listen: ['input', 'change'], ins: ['whole'], outs: ['start', 'end', 'whole'],
               // yadlos-wokshop's Studio: the entire file checkbox locks the trim to the whole recording
               init: el => { el.peaks = peaksOf(LOOP); },
               read: el => ({ start: el.cropRange[0], end: el.cropRange[1], whole: +el.whole }),
               fromEvent: (el, e) => ({ start: e.detail.range[0], end: e.detail.range[1], whole: +el.whole }),
               write: (el, p, n) => { el.whole = n >= .5; return { start: el.cropRange[0], end: el.cropRange[1], whole: +el.whole }; } },
  trackpicker: { name: 'Export track picker', g: 'basic', html: '<kernel-track-picker bars="12" style="width:600px"></kernel-track-picker>',
                 ins: [], outs: ['count'], listen: ['change'],
                 init: el => { el.tracks = [
                   { name: 'Drums', source: 'Drum synth', colour: '#f0997b', blocks: [[0, 12]] },
                   { name: 'Break', source: 'Sampler', colour: '#5dcaa5', blocks: [[0, 1], [4, 2], [8, 1]] },
                   { name: 'Bass', source: 'Bass synth', colour: '#afa9ec', blocks: [[2, 2], [6, 4]] }]; },
                 fromEvent: (el, e) => ({ count: e.detail.count }) },
  transport: { name: 'Play / Stop / Rec banner', g: 'basic', html: '<kernel-transport track-label="Track 2 · Jazz chops" style="width:330px"></kernel-transport>',
               ins: ['page', 'playing', 'recording', 'count-in', 'kit', ...decayPorts],
               outs: ['play', 'stop', 'record', 'capture', 'finish', 'setup', 'target'],
               init: el => {
                 el.drumKits = drumKits.map(() => ({ openHat: { decay: 100 }, closedHat: { decay: 100 } }));
                 el.drumPattern = { kit: drumKits[0], steps: drumPatternSteps, settings: el.drumKits[0] };
               },
               setup: m => {
                 const saved = document.createElement('output');
                 saved.style.cssText = 'display:block;margin-top:6px';
                 m.root.append(saved);
                 m.part.addEventListener('transport-action', ({ detail: { action, target, snapshot } }) => {
                   if (snapshot) {
                     const { openHat, closedHat } = snapshot.settings;
                     saved.textContent = `Saved ${snapshot.kit} · Open ${openHat.decay}% · Closed ${closedHat.decay}%`;
                   }
                   send(m, { target: ['track', 'bass', 'drums', 'grid'].indexOf(target) / 3 });
                   pulse(m, action, 1);
                 });
               },
               write: (el, port, n) => {
                 if (port === 'page') {
                   const pages = ['sampler', 'dig', 'edit', 'tracks', 'bass', 'drums', 'sequencer', 'patterns', 'grid'];
                   el.setAttribute('page', pages[Math.round(n * (pages.length - 1))]);
                 } else if (port === 'count-in') {
                   el.setAttribute('count-in', Math.round(n * 16));
                 } else if (port === 'kit') {
                   const kit = Math.round(n);
                   el.drumPattern.kit = drumKits[kit];
                   el.drumPattern.settings = el.drumKits[kit];
                 } else if (decayPorts.includes(port)) {
                   const index = decayPorts.indexOf(port);
                   const hat = index % 2 ? 'closedHat' : 'openHat';
                   el.drumKits[Math.floor(index / 2)][hat].decay = Math.round(n * 100);
                 } else {
                   el.toggleAttribute(port, n >= .5);
                 }
               } },
  history: { name: 'Undo / Redo bar', g: 'basic', html: '<kernel-history can-undo can-redo style="width:200px"></kernel-history>',
             ins: ['can-undo', 'can-redo'], outs: ['undo', 'redo'],
             setup: m => ['undo', 'redo'].forEach(action => m.part.addEventListener(action, () => pulse(m, action, 1))),
             write: (el, port, n) => { el.toggleAttribute(port, n >= .5); } },
  quantize: { name: 'Quantize toggle & grid', g: 'basic', html: '<kernel-quantize></kernel-quantize>',
              listen: ['change'], ins: ['on', 'grid'], outs: ['on', 'grid', 'apply'],
              setup: m => m.part.addEventListener('change', e => { if (e.detail && e.detail.apply) pulse(m, 'apply', 1); }),
              read: el => ({ on: +el.value.on, grid: [64, 32, 16, 8, 4].indexOf(el.value.division) / 4 }),
              fromEvent: el => ({ on: +el.value.on, grid: [64, 32, 16, 8, 4].indexOf(el.value.division) / 4 }),
              write: (el, port, n) => {
                const value = el.value;
                if (port === 'on') value.on = n >= .5;
                else value.division = [64, 32, 16, 8, 4][Math.round(n * 4)];
                el.value = value;
                return { on: +value.on, grid: [64, 32, 16, 8, 4].indexOf(value.division) / 4 };
              } },
  quantizeapply: { name: 'Quantize pattern', g: 'basic', html: '<kernel-quantize apply-only></kernel-quantize>',
              ins: [], outs: ['apply'],
              setup: m => m.part.addEventListener('change', e => { if (e.detail && e.detail.apply) pulse(m, 'apply', 1); }) },
  transfer: { name: 'Send to Edit', g: 'basic', html: '<kernel-sample-transfer title="Jazz Momentum" kind="Selected section" bpm="73.6" key="E minor" credit="Jamendo · Fortadelis" style="width:210px"></kernel-sample-transfer>',
              ins: [], outs: ['transfer'],
              setup: m => m.part.addEventListener('transfer', () => pulse(m, 'transfer', 1)) },
  lfo:    { name: 'LFO', g: 'basic', html: '<kernel-knob label="Rate" min="0.05" max="4" value="0.5" unit=" Hz" style="--kernel-accent:#63e463"></kernel-knob>',
            ins: ['rate'], outs: ['wave'], composite: true,
            setup: m => { m.phase = 0; },
            write: (el, p, n) => knobSet(el, n),
            tick: (m, dt) => { m.phase = (m.phase + dt * m.part.value) % 1; send(m, { wave: .5 + .5 * Math.sin(m.phase * 2 * Math.PI) }); } },
};
