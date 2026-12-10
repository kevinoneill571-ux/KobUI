# Kernels

Nineteen standalone UI parts (kernels) for audio apps and plugins. Each `.js` file is complete on its own:
no imports, no shared state, styles sealed in Shadow DOM. Use only the ones you need.

```html
<script src="kernel-knob.js"></script>
<kernel-knob label="Gain" min="-15" max="15" home="0" value="0" unit="dB"></kernel-knob>
<script>
  document.querySelector('kernel-knob').addEventListener('input', e => console.log(e.detail.value));
</script>
```

| Kernel | Does one thing | Events |
|---|---|---|
| kernel-knob | rotary value (plain, bipolar, or uneven halves via `home`); a stepped named selector with `options` | input, change |
| kernel-fader | linear value, vertical/horizontal | input, change |
| kernel-field | MPC data field: drag/scroll/type, or a dropdown with `choices` | input, change |
| kernel-xypad | two values 0..1 on a plane | input, change |
| kernel-toggle | latching or momentary pill button | change, press, release |
| kernel-segmented | one of many (pills or tabs); `multiple`: each on/off, last one stays on (Slice Lab step pages) | change |
| kernel-pad | drum pad with lit edge, sends velocity; `key` plays it from the computer keyboard (Slice Lab) | trigger, release |
| kernel-dropzone | click/drop a file | file |
| kernel-pager | ◀ [Bar 5 of 16] ▶, one page at a time (Slice Lab's step pages) | input, change |
| kernel-chip | tag with a label and an × to remove it (Slice Lab's pattern parts) | change |
| kernel-meter | dB level bar with peak hold (display) | none |
| kernel-leds | LED ladder (display); `direction="dot"` lights only the nearest LED, a balance stack (Clarion 822 Hi Contour) | none |
| kernel-bar | thin bar with target marker (display) | none |
| kernel-steps | strip of steps showing hits, with a playhead (display; Slice Lab's Patterns page) | none |
| kernel-waveform | waveform and playhead, optional draggable slices, crop handles, and overview | seek, input, change, viewportchange |
| kernel-transport | shared Play/Stop/Rec banner with target, count-in, and recording setup | transport-action |
| kernel-history | Undo/Redo banner with host-controlled availability | undo, redo |
| kernel-quantize | playback quantize toggle and note division | change |
| kernel-sample-transfer | gold transfer action with sample or stem metadata | transfer |

**Typing pad shortcut** (from Slice Lab's Edit and Tracks pages):
`<kernel-pad label="A01" key="A"></kernel-pad>`. Pressing that letter anywhere on the page hits the pad at
velocity 100, and holding it holds the pad. Key repeat, modifier keys and typing in text fields are ignored.
Slice Lab lays pads 1–16 out as `A W S E D F T G Y H U J K O L P`; to follow a bank, keep the keys and relabel the pads.

**Stepped selector knob** (from CrystalShift's LFO Target):
`<kernel-knob label="Target" options="OFF|Detune|Wah"></kernel-knob>`. The value is the index, the readout
shows the name, a dot marks each step, and events carry `detail.option` as well as `detail.value`.
Double-click returns to the first option (or `default`).

**Part chip** (from Slice Lab's Patterns page): `<kernel-chip label="Drums · 14 hits"></kernel-chip>`. Clicking the ×
sends `change` with `detail.removed` and `detail.label`; the chip stays put until its owner removes it.
`removable="false"` hides the ×.

**Bar pager** (from Slice Lab's Drums and Sequencer pages): `<kernel-pager count="16" value="4"></kernel-pager>`.
`value` counts from 0; `format` sets the label (`{n}` from 1, `{count}`), default `Bar {n} of {count}`.

**Step strip** (from Slice Lab's Patterns page): `<kernel-steps steps="1000100010001000" position="4"></kernel-steps>`.
One cell per character of `steps`, lit for `1`, grouped in fours; `position` outlines the step playing.

**Waveform editing** uses `editable` for numbered handles, or `crop="0.1,0.9"` for gold In and Out
handles. Supply normalized `.markers` and waveform `.peaks`. Add `overview` and set
`viewport="0,0.6"` to preview a zoomed region. Marker events carry `detail.kind`, `detail.index`,
`detail.position`, and either `detail.markers` or `detail.range`. Overview navigation sends
`viewportchange` with `detail.viewport`. Crop markers describe the region to retain.

**Shared transport** uses `page` to select the playback and recording targets. Play and Stop target
the Grid arrangement on `page="grid"` and the selected track elsewhere. Rec targets Bass or Drums on
those pages, and the selected track elsewhere. The host sets `playing`, `recording`, and `count-in`.
A take retains its source while a recording or count-in is active. Keep `playing` set after a take
starts looping so Stop stays available. Use `track-label` or `playing-label` to display the current target.
`transport-action` carries `{ action, target }`, with actions `play`, `stop`, `record`, `finish`, and `setup`.
The host owns the transport, recording settings and audio. Patch Bench sends one action pulse and a
normalized target signal (track = 0, Bass = 1/3, Drums = 2/3, Grid = 1).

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
