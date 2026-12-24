# Kernels

Standalone UI parts (kernels) for audio apps, plugins and dashboards. Each `.js` file is complete on its own:
no imports, no shared state, styles sealed in Shadow DOM. Use only the ones you need.

```html
<script src="kernel-knob.js"></script>
<kernel-knob label="Gain" min="-15" max="15" home="0" value="0" unit="dB"></kernel-knob>
<script>
  document.querySelector('kernel-knob').addEventListener('input', e => console.log(e.detail.value));
</script>
```

<!-- kernels:start · written by tools/catalogue.sh from each kernel's static meta: edit those, not this -->

44 kernels, by what you do with them.

### Turn: set a value

| Kernel | Does one thing | From | Events |
|---|---|---|---|
| kernel-encoder | endless encoder with an LED ring in a panel colour (`led="green"`, `"dim teal"`) and a push switch; says how far it turned, not a value (SliceBox's data wheel and knobs) | SliceBox | input, change |
| kernel-fader | linear value, vertical/horizontal (SSL strip fader; Slice Lab & SliceBox Click level, horizontal) | SSL strip · Slice Lab | input, change |
| kernel-field | MPC data field: drag/scroll/type, or a dropdown with `choices`; `default` plus `reset()` or Alt-click puts it back there (Slice Lab Master, reset to a safe -12 dB); `wheel-needs-click` makes the wheel work only after a click (Slice Lab Number of Slices); `timecode` makes a click-to-type H:MM:SS time entry with compact digits, Enter to apply and Esc to discard (from yadlos-wokshop Studio In/Out) | Slice Lab · yadlos-wokshop | input, change |
| kernel-knob | rotary value (plain, bipolar, or uneven halves via `home`); a stepped named selector with `options`; `editable` typed readout and `ticks` scale (Red-Shift); `mod` / `mod-pos` draw a modulator's reach and position as a ring (Slice Lab Bass LFO) | SSL strip · Slice Lab · CrystalShift · Red-Shift | input, change |
| kernel-scrubber | media player bar: Play/Pause, scrub slider and `mm:ss / mm:ss` readout; the host plays the media and keeps `position` in step (yadlos-wokshop's Studio, merged-clip and result previews) | yadlos-wokshop | input, change, play, pause |
| kernel-xypad | two values 0..1 on a plane | openflowfm/widgets | input, change |

### Press: choose or act

| Kernel | Does one thing | From | Events |
|---|---|---|---|
| kernel-chain | a chain of effects in order, left to right: arrows move one earlier or later, × takes it out, free `slots` show dashed (funkadelic-astronaut's synth rack) | funkadelic-astronaut | change |
| kernel-checklist | requirements marked met / not met / not documented / n/a, each with a note; `selectable` to pick a row (Implant Review Assistant) | Implant Review Assistant | change |
| kernel-chip | tag with a label and an × to remove it (Slice Lab's pattern parts) | Slice Lab | change |
| kernel-cliplane | timeline lane of clips sized by length: pick one, drag or move it earlier/later or remove it, with a playhead (yadlos-wokshop's Studio timeline and Merge tracks; `drag="false"` turns off drag-to-reorder; `ruler` adds a shared time ruler) | yadlos-wokshop | change |
| kernel-colorgrade | Saturation / Contrast / Exposure / Hue / Temperature / Tint sliders with readouts and Reset color (yadlos-wokshop's Dry Video Color) | yadlos-wokshop | input, change |
| kernel-cycler | one button stepping through modes on a column of labelled LEDs; a mode can light several LEDs; Shift-click back, click a label to jump (Duress's RATIO, DET and AUDIO buttons) | Duress | change |
| kernel-dropzone | click/drop a file | Slice Lab | file |
| kernel-filepicker | browse places (drives) and folders with big touch rows; tick files in any folders and confirm, `mode="folder"` to choose a folder, or `mode="file"` to pick one file (SliceBox's Import, Save project, Open project and Pull from project) | SliceBox | input, change |
| kernel-history | Undo/Redo banner with host-controlled availability | Slice Lab | undo, redo |
| kernel-hotspots | pick one landmark pinned over a map or picture, click again to clear; optional icon and status dot per spot (TTSU-Dashboard) | TTSU-Dashboard | change |
| kernel-insertslot | an insert slot holding one of a set of things (an effect) or nothing: tap its name to pick or empty it, its switch to turn it off and on; `selected` outlines it (SliceBox's FX page) | SliceBox | change |
| kernel-list | pick one row of a list, each up to three lines; `search` adds a field that filters it (handoff-desk); `removable` adds a trash button per row (yadlos-wokshop); `marks` ticks rows already dealt with (SliceBox's Pull from project) | handoff-desk | input, change |
| kernel-pad | drum pad with lit edge, sends velocity; `key` plays it from the computer keyboard (Slice Lab) | Slice Lab | trigger, release |
| kernel-pager | ◀ [Bar 5 of 16] ▶, one page at a time (Slice Lab's step pages); `labels` names the pages and `wrap` goes round (Slice Lab's skin picker); `grow` adds a page past the last and `menu` lists actions on the label (SliceLab's Tracks and Bass pattern bar) | Slice Lab | input, change |
| kernel-panelkey | hardware key lit in one LED colour (`led`), held while pressed; `key` holds it from the computer keyboard (SliceBox's 20 panel keys) | SliceBox | change |
| kernel-patternslots | a row of numbered pattern slots: tap to pick one, hold for its menu; stripes show each slot's parts, a dot the ones the song uses; `total` past `count` pages through banks of 16 with arrows (SliceBox's Seq page) | SliceBox | input, change |
| kernel-prompt | labelled free-text box a few `lines` tall: `input` as you type, `change` on Enter, Shift+Enter for a new line (Pocket Drummer's vibe / notes for Claude) | Pocket Drummer | input, change |
| kernel-quantize | playback quantize toggle and note division; `apply` adds a one-shot Quantize button that snaps a recorded pattern for good (`apply-only` shows just it; Slice Lab's Patterns page); `grid-only` shows just the 1/4–1/64 note menu (Slice Lab's top bar), which also holds 'Recorded hits play quantized' to switch on/off and reads Quantize Off while off (SliceLab) | Slice Lab | change |
| kernel-reward | one achievement: `name`, `how` to earn it and progress (`value` of `goal`), then a button that collects the `prize` once; `collected` shows it as done (funkadelic-astronaut's Cosmic Collection) | funkadelic-astronaut | change |
| kernel-sample-transfer | gold transfer action with sample or stem metadata | Crate-Digger · Slice Lab | transfer |
| kernel-segmented | one of many (pills or tabs); `multiple`: each on/off, last one stays on (Slice Lab step pages); `tones` colours the picked option good/bad/warn (Implant Review Assistant) | Slice Lab · SSL strip · Implant Review Assistant | change |
| kernel-shotlist | cut list: each shot's time range with a camera pick (yadlos-wokshop's Auto-Cut Performance) | yadlos-wokshop | change |
| kernel-taptempo | tap a button in time to set a BPM, with a dot per beat of the bar; uneven taps start again, `key` taps from the computer keyboard and `clock` can follow a media player (funkadelic-astronaut's Rhythm panel) | funkadelic-astronaut | input, change |
| kernel-toggle | latching or momentary pill button | Slice Lab · openflowfm/widgets | change, press, release |
| kernel-track-picker | tick list of arranged tracks, each with a picture of its blocks over the bars; muted ones start unticked; Select all / none (Slice Lab's Export) | Slice Lab | change |
| kernel-transport | shared Play/Stop/Rec banner with target, count-in, and recording setup; `master` makes Play green (always the Grid arrangement, off when `empty-grid`) and Rec red, with a two-line Play/Rec note (Slice Lab) | Slice Lab | transport-action |

### Show: display only

| Kernel | Does one thing | From | Events |
|---|---|---|---|
| kernel-bar | thin bar with target marker (display) | Practice tracker · SSL strip | none |
| kernel-beatring | a ring that closes on every beat and turns gold for beat one, thick while you are on the beat; the host sets `position` in beats (display; funkadelic-astronaut's timing ring) | funkadelic-astronaut | none |
| kernel-dotscope | events as dots on a time line: across is when, height is spread, size is power; each dot arrives at its own time (display; funkadelic-astronaut's shot preview) | funkadelic-astronaut | none |
| kernel-formant | formant peaks before (dashed) and after a shift in semitones (display; Red-Shift's Formant card) | Red-Shift | none |
| kernel-lattice | a living kagome lattice: singlet pairs that keep re-pairing, spinons when `energy` is above `gap`, braids around two visons flip a spinon's colour; click a site to break its pair. Geometry attributes: `visons` (pair/none/row/column/crystal/wide), `sector` (0–3, the four topological ground states), `defects` (none/pair/triangle/line/sublattice/cluster zinc holes; an odd count leaves a lone spinon), `temperature` (K: thermal spinon and vison pairs) and `vison-hop` (visons wander and annihilate). Display + click; CrystalShift's Herbertsmithite spin liquid | CrystalShift | input, change |
| kernel-leds | LED ladder (display); `direction="dot"` lights only the nearest LED, a balance stack (Clarion 822 Hi Contour) | SSL strip · Clarion | none |
| kernel-lfo | an LFO screen: one cycle of the shape with a running dot, click to pick from 7 shapes or scroll to step through them; `rate`, `depth`, `phase`, `running`, `restart()` (Slice Lab Bass LFO); `map` adds a MAP button: press it, click any `[data-map]` control on the page to make it the `target`, × clears it (CrystalShift's LFOs); `power` adds an on/off switch, off until `on` is set: off folds it into a slim bar and holds it at 0, and clicking the bar turns it on and unfolds it (CrystalShift's LFO lanes) | Slice Lab · CrystalShift | input, change |
| kernel-meter | dB level bar with peak hold (display) | SSL strip | none |
| kernel-notebars | one bar per note over a MIDI range: height = how hard it rings, lit = active (display; Feedback Bloom's strings display) | Feedback Bloom | none |
| kernel-status | one status line with a state dot: `state` idle / busy (pulses gently) / ok / error, `text` the message (display; Pocket Drummer's status line); `forms` gives shorter wordings and shows the longest that fits, with the whole text as its tooltip (Slice Lab's status line) | Pocket Drummer · Slice Lab | none |
| kernel-steps | strip of steps showing hits, with a playhead (Slice Lab's Patterns page); `movable` lets you drag a lit step to another step; `notes` + `editable` draw a pitch and length on each step, with a selected note a key can re-pitch (Slice Lab's Bass page); `length` greys the steps past a pattern's end, `per-row` stacks them a bar per row, and `extends` lengthens the pattern when a greyed step is clicked (Slice Lab's Drums page) | Slice Lab | input, change |
| kernel-waveform | waveform and playhead, optional draggable slices, crop handles, and overview; `.frames` trims over video thumbnails and `entire` adds an entire-file checkbox (yadlos-wokshop) | Slice Lab · yadlos-wokshop | seek, input, change, viewportchange |

<!-- kernels:end -->

**Typing pad shortcut** (from Slice Lab's Edit and Tracks pages):
`<kernel-pad label="A01" key="A"></kernel-pad>`. Pressing that letter anywhere on the page hits the pad at
velocity 100, and holding it holds the pad. Key repeat, modifier keys and typing in text fields are ignored.
Slice Lab's pads 1–16 use `A W S E D F T G Y H U J K O L P`. For a banked pad, set
`bank="A"` and `slot="16"` for A16. Update `bank` to change the pad address while keeping the same key.
The trigger and release events carry `bank`, `slot` (1–16), `index` (0–127), and `pad` (such as B16).
Release uses the address from the original press. Use `key-scope="group"` with a focusable
`[data-pad-bank]` container to restrict shortcuts to the active pad group.

**Stepped selector knob** (from CrystalShift's LFO Target):
`<kernel-knob label="Target" options="OFF|Detune|Wah"></kernel-knob>`. The value is the index, the readout
shows the name, a dot marks each step, and events carry `detail.option` as well as `detail.value`.
Double-click returns to the first option (or `default`).

**Typed dial with a scale** (from Red-Shift's Pitch, Low Cut and High Cut dials):
`<kernel-knob label="Pitch" min="-24" max="24" home="0" step="1" unit=" st" editable ticks="16"></kernel-knob>`.
`editable` lets you click the readout and type a value; Enter sets it (clamped and stepped), Esc cancels, and a
`k` suffix multiplies by 1000, so `1.2 kHz` gives 1200. `ticks="16"` draws 17 scale marks, every 4th longer, with
home's mark brightest. Pair it with a `kernel-toggle` for an on/off filter card like Red-Shift's cuts.

**Formant card** (from Red-Shift's Formant control):
`<kernel-knob label="Formant" min="-12" max="12" home="0" step="0.5" unit=" st" ticks="8"></kernel-knob>`
`<kernel-formant shift="0"></kernel-formant>` with a `kernel-toggle`. Set the graph's `shift` from the knob's
`input` events; the dashed line stays at the original voice and the solid line shows where the peaks land.

**Map hotspots** (from TTSU-Dashboard's festival map):
`<kernel-hotspots src="map.jpg" spots="Universal Eyes@18,30|Crystallize@81,29" icons="◉|◇" states="ready|issue"></kernel-hotspots>`.
Each spot is `label@x,y` in percent of the area. `value` is the picked index, `-1` for none; clicking the picked
spot again or pressing Escape clears it. `states` takes `ready`, `busy`, `issue` or `unknown` per spot; the host
works out each status. `change` carries `detail.value` and `detail.text`.

**File picker** (from SliceBox's Import and Export, for SD cards and USB drives on a touchscreen):
`<kernel-filepicker title="Import samples" confirm="Import" accept="wav;aif" paths="SD card/Samples/Kick.wav|SD card/Samples/Loops/Break.wav|This box/"></kernel-filepicker>`.
`paths` lists every file split by `|`, folders by `/`; the first folder of each path is a place shown on the left, and
a path ending in `/` is an empty folder. Tap a folder to open it and a file to tick it; ticks are kept across folders.
Confirm sends `change` with `detail.files`. `mode="folder"` shows only folders and its confirm sends `detail.folder`;
Cancel sends `detail.cancelled`. `input` carries `detail.folder` and `detail.picked` as you browse. The picker reads no
drives itself: the app lists them.

**Searchable list** (from handoff-desk's brief inbox and Decision Finder results):
`<kernel-list search placeholder="Search briefs" items="KobUI;Add list kernel;Dec 10, 10:23|Slice Lab;Pad banks;Dec 9"></kernel-list>`.
Rows are split by `|` and each row's lines by `;`: a bold title, an accent subtitle and a dim meta line. `value` is
the picked index, `-1` for none. Typing in the search field hides rows that don't contain the text in any line and
sends `input` with `detail.query` and `detail.visible`; Enter picks the first match. Up/Down, Home and End move the
pick. `change` carries `detail.value` and `detail.text` (the row's title). `empty` sets the no-match message.
`removable` (from yadlos-wokshop's File Library and Clip Library remove controls) puts a trash button on each row;
clicking it, or pressing Delete/Backspace on the picked row, takes the row out of `items` and sends `change` with
`detail.removed` (its old index), `detail.text` and `detail.value` (the pick afterwards, shifted to stay on the same
row). Focus moves to the trash button that slides into its place. `--kernel-danger` colours the button.
`marks="1:Pattern 9|3:Pattern 10"` (from SliceBox's Pull from project) puts a tick and a short note at the right of
those rows, in the accent colour, for rows already dealt with; `mark(i, text)` sets one from code (`''` clears it).
Marked rows can still be picked.

**Clip lane** (from yadlos-wokshop's Studio timeline):
`<kernel-cliplane label="Video" value="0" position="0.3" clips="Room cam;0:08–0:38;30|Stage left;1:12–1:27;15"></kernel-cliplane>`.
Clips are split by `|` and each clip's parts by `;`: a title, a dim detail line and its length in seconds, which sets its
width. `value` is the picked index, `-1` for none; `position` (0..1) draws a playhead. The ◀ ▶ ✕ buttons (or Alt+Left/Right
and Delete) reorder or remove the picked clip; the lane updates its own `clips` and sends `change` with `detail.action`
(`pick`, `move` or `remove`), `from`, `to`, `clip` and the new `clips`. `startOf(i)` gives a clip's start in seconds.
`tools="false"` hides the buttons. Stack two lanes (Video, then Audio with a tinted `--kernel-clip`) for a multitrack timeline.
`ruler` draws a time ruler (0, ¼, ½, ¾, end) above the lane; `ruler="90"` sizes the clips against a shared 90-second length
so stacked lanes line up, as in yadlos-wokshop's Merge tracks (`.span` gives the seconds the lane's width stands for).

**Media player bar** (from yadlos-wokshop's Studio, merged-clip and result previews):
`<kernel-scrubber label="preview" duration="94"></kernel-scrubber>`. The kernel plays nothing: on `play`, start
your media; on `pause`, stop it; on `input`/`change`, seek to `e.detail.position` (seconds). While the media plays,
set `.position = media.currentTime` and `.duration` once it loads; updates wait while the user is dragging.

**Colour grade** (from yadlos-wokshop's Dry Video Color panel):
`<kernel-colorgrade label="Dry Video Color" saturation="125" exposure="0.3"></kernel-colorgrade>`.
Each slider is an attribute: `saturation` 0..200 (100 = as shot), `contrast`, `temperature`, `tint` -100..100, `exposure`
-2..2 EV and `hue` -180..180°, all 0 when neutral. `.value` gets or sets all six as an object, `.neutral` is true when nothing
is changed and `reset()` puts them back. Moving a slider sends `input` (and `change` on release) with `detail.name`,
`detail.value` and `detail.values`; Reset color sends `change` with `detail.name` = `reset`. The kernel draws no picture.

**Shot list** (from yadlos-wokshop's Auto-Cut Performance):
`<kernel-shotlist angles="A|B|C" length="30" shots="0:A|4.8:B|10.25:C"></kernel-shotlist>`. Each shot is
`start:angle`, and it runs to the next shot's start (the last one to `length`). Picking another camera sends `change`
with `detail.index`, `detail.angle` and `detail.shots` (`[{start, angle}]`); set `.shots` to load a new cut.

**Tap tempo** (from funkadelic-astronaut's Rhythm panel): `<kernel-taptempo beats="4" key="T"></kernel-taptempo>`.
Each counted tap sends `input` with `detail.count`, `needed` and `uneven`; from the fourth even tap on, `change` carries
`detail.value` (BPM) and `detail.first` (when the first tap was, in seconds: beat one). To tap along to a player, set
`el.clock = () => audio.currentTime`. Set `beat` (from 0) to light a dot as the bar goes round. `reset()` forgets the taps.

**Achievement** (from funkadelic-astronaut's Cosmic Collection): `<kernel-reward name="Heavy Rotation" how="Free 5 gold-framed elites" value="3" goal="5" prize="+2 ◉"></kernel-reward>`. A button appears when `value` reaches `goal`; collecting sends `change` once and sets `collected`. The host keeps the record.

**Beat ring** (from funkadelic-astronaut's timing ring): `<kernel-beatring beats="4"></kernel-beatring>`. Every frame, set
`el.position = (audio.currentTime - first) * bpm / 60`. It closes on each beat, gold for beat one; `el.on` says whether you
are within `window` beats of one (0.15). `still`, or reduced motion, keeps it one size.

**Effects chain** (from funkadelic-astronaut's synth rack): `<kernel-chain items="Delay|Granulator" slots="4"></kernel-chain>`.
The arrows and × change `items` and send `change` with `detail.action` (`move` or `remove`), `from`, `to`, `item` and the new
`items` array. `add('Phase')` fills the first free slot and returns false when there is none. The app does the processing.

**Dot scope** (from funkadelic-astronaut's shot preview): `<kernel-dotscope dots="0,0,1|0.25,0.4,0.6,alt|0.5,-0.4,0.3,dim square"></kernel-dotscope>`.
Each dot is `time,height,size,style`: seconds, spread either side of 0, power 0..1, and any of `alt`, `dim` and `square`. From
script, set `el.dots = [{time, height, size, alt, dim, square}]`. `play()` shows them again, each at its own time.

**Part chip** (from Slice Lab's Patterns page): `<kernel-chip label="Drums · 14 hits"></kernel-chip>`. Clicking the ×
sends `change` with `detail.removed` and `detail.label`; the chip stays put until its owner removes it.
`removable="false"` hides the ×.

**Prompt box** (from Pocket Drummer's vibe / notes box):
`<kernel-prompt label="Vibe or notes for Claude" placeholder="A genre, a feel, or what to change" lines="2"></kernel-prompt>`.
Typing sends `input` and Enter sends `change`, both with `detail.value` (the text); Shift+Enter adds a new line and the
text stays in the box after Enter. `lines` (default 2) sets the height; longer text scrolls. Set `value` (attribute or
property) to fill it from the host; that sends no event. The kernel sends nothing anywhere: the app decides what Enter does.

**Status line** (from Pocket Drummer's status line):
`<kernel-status state="busy" text="Recording 4 bars at 143.0 BPM…"></kernel-status>`. `state` is `idle` (dim dot),
`busy` (amber dot that pulses gently; still with reduced motion), `ok` (green) or `error` (red dot and text), coloured by
`--kernel-dim`, `--kernel-warn`, `--kernel-good` and `--kernel-bad`. Set `text` (attribute or `.text`) for the message; long
text stops at `--lines` lines (default 2) with the full message as a tooltip. Display only: it sends no events.
For a narrow line (Slice Lab's), give `forms` shorter wordings of the text, longest first, split by `|`:
`text="3 MIDI note-ons not received since this project opened" forms="3 note-ons not received|3 not received"`. It then
stays one line high and shows the longest wording that fits, choosing again when its width changes; the tooltip is always
the whole text. From script, `el.forms` also takes an array.

**Bar pager** (from Slice Lab's Drums and Sequencer pages): `<kernel-pager count="16" value="4"></kernel-pager>`.
`value` counts from 0; `format` sets the label (`{n}` from 1, `{count}`), default `Bar {n} of {count}`.

**Skin picker** (from Slice Lab's toolbar): `<kernel-pager labels="Studio Dark|Ivory Hardware|Phosphor" wrap></kernel-pager>`.
`labels` gives each page a name (`{label}` in `format`, the default when labels are set) and sets the count;
`wrap` makes ▶ on the last page go to the first and ◀ on the first go to the last.

**Pattern bar** (from SliceLab's Tracks and Bass pages):
`<kernel-pager count="3" value="1" grow format="Pattern {n}" menu="Start new pattern|Duplicate as a new pattern|Clear this pattern's steps"></kernel-pager>`.
`grow` makes ▶ on the last page add a new one (`input`/`change` with `{ value, added: true }`); `menu` puts a ▾ on the
label, which opens the listed actions, and picking one sends `change` with `{ value, action, index }`.

**Pattern slots** (from SliceBox's Seq page): `<kernel-patternslots value="0" colors="#f0997b|#5dcaa5|#f0997b,#afa9ec|#f0997b|||#ed93b1" marked="0,3"></kernel-patternslots>`. Hold a slot: `change` with `{ value, hold: true }`.
Add `total="40"` for more patterns than a row holds: ◀ ▶ at each end page through banks of `count` (1-16, 17-32 ...); `value`, `colors` and `marked` count from pattern 1 across every bank.

**Step strip** (from Slice Lab's Patterns page): `<kernel-steps steps="1000100010001000" position="4"></kernel-steps>`.
Add `movable` to drag a lit step onto another: `input` fires with `{from, to}` while dragging and `change`
with `{from, to, steps}` on drop (Slice Lab moves that step's notes there).
One cell per character of `steps`, lit for `1`, grouped in fours; `position` outlines the step playing.

**Note steps** (from Slice Lab's Bass page): `<kernel-steps editable notes="36:2,,,48,,39*" selected="3"></kernel-steps>`.
One comma-separated token per step: empty for none, `36` for a MIDI note (36 = C1, as Live names it), `36:2` held
for 2 steps, a trailing `*` for a note recorded with its played timing (a dot). With `editable`, a click adds a note
at the pitch before it, the first click on a note selects it and a second removes it, and dragging a note up or
down (or scrolling on it) changes its pitch; `mode="length"` makes a click cycle the length 1, 2, 4, 8, 16.
`setPitch(note)` sets the selected note's pitch, as a key played would. Editing a recorded note drops its `*`.
`change` carries `{steps, notes, selected}`; `input` carries `{notes, selected}` while dragging a pitch.

**Bars of steps** (from Slice Lab's Drums page): `<kernel-steps steps="..." length="64" per-row="16" extends></kernel-steps>`
with 128 characters in `steps` shows 8 bars stacked a bar per row, bars 5-8 greyed out past the 4-bar pattern.
With `extends`, clicking a greyed step lights it and lengthens the pattern to the next whole repeat that reaches it
(a step in bar 6 makes it 8 bars); `change` carries `{steps, length, step}`.

**Waveform editing** uses `editable` for numbered handles, or `crop="0.1,0.9"` for gold In and Out
handles. Supply normalized `.markers` and waveform `.peaks`. Add `overview` and set
`viewport="0,0.6"` to preview a zoomed region. Marker events carry `detail.kind`, `detail.index`,
`detail.position`, and either `detail.markers` or `detail.range`. Overview navigation sends
`viewportchange` with `detail.viewport`. Crop markers describe the region to retain.
To trim a video clip (from yadlos-wokshop's Merge panel), set `.frames` to an array of thumbnail image URLs:
the filmstrip replaces the peaks behind the In and Out handles, one frame per ~42px of width.
With `crop`, `entire` shows an "entire file" checkbox (from yadlos-wokshop's Studio). Ticking it sets `whole`: the range
locks to `0,1`, the view zooms out to the whole file and the handles are disabled; unticking (or removing `whole`) restores
the earlier crop and viewport. The checkbox sends `change` with `detail.whole`; `.whole` gets or sets it from the host.

**Shared transport** uses `page` to select the playback and recording targets. Play and Stop target
the Grid arrangement on `page="grid"` and the selected track elsewhere. Rec records Bass or the selected track.
On Drums, idle Rec captures the existing steps and current kit settings. The host sets `playing`, `recording`, and `count-in`.
A take retains its source while a recording or count-in is active. Keep `playing` set after a take
starts looping so Stop stays available. Use `track-label` or `playing-label` to display the current target.
`transport-action` carries `{ action, target }`, with actions `play`, `stop`, `record`, `capture`, `finish`, and `setup`.
Set `.drumPattern` to a cloneable object containing the programmed steps and the current drum kit settings.
A Drums `capture` action includes a copy in `detail.snapshot`. The host can call `request('record', 'drums')`
from the recording setup menu for live hits. The host manages playback and persists patterns.
Patch Bench sends one action pulse and a normalized target signal (track = 0, Bass = 1/3, Drums = 2/3, Grid = 1).

**Hi-hat decay** uses one `kernel-knob` each for Open Hat and Closed Hat in the Analog and Hybrid kits.
Use `min="0" max="100" value="100" default="100" step="1" unit="%"`.
At 0% Slice Lab plays a short transient. At 100% it plays the full hat sound. Each value belongs to its
own voice. The Catalogue demo and the Slice Lab Patch Bench preset show the values used at capture.

**Undo/Redo banner** reads `can-undo` and `can-redo` from the host. Its buttons request actions with
`undo` or `redo` events. The host manages the history.

**Playback quantization** defaults to on at 1/16. Set `off` and `division` in markup or set
`.value = { on, division }` in JavaScript. The `change` event carries both values.

**Sample transfer** accepts a host-owned `.sample` object that can include audio, a source ID, and the
display fields `title`, `kind`, `bpm`, `key`, and `credit`. Clicking Send to Edit emits
`transfer` with `detail.sample`. The host handles the import, and the `action` attribute changes the caption.

**Rules every kernel follows:** `input` while moving, `change` on release; drag with Shift for fine control,
wheel, arrow keys, double-click to reset; theme with `--kernel-*` CSS variables; set `.format = v => text`
on value kernels for custom readouts.

**In a JUCE plugin:** JUCE 8's WebBrowserComponent can host these files as the plugin UI. Bridge each kernel's
events to parameters with a few lines of glue per device.

**Decision switch with colours** (from Implant Review Assistant):
`<kernel-segmented options="Deny|Allow|Pend" tones="bad|good|warn"></kernel-segmented>`. The picked option is
coloured by `--kernel-bad`, `--kernel-good` or `--kernel-warn`; an empty tone keeps the normal `--kernel-on` colour.

**Requirement checklist** (from Implant Review Assistant's FDA indication checks):
`<kernel-checklist title="Approved use" items="Age 18 or over|met|Record: 59&#10;Level L2–S1|fail|Record: C5-C6"></kernel-checklist>`.
One item per line as `text|status|note`, status `met`, `fail`, `unknown` or `na`. From script, set `el.items = [{text, status, note}]`
instead. Add `selectable` to pick a row; `change` carries `{value, item}`.
