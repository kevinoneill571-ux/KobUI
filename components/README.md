# Lego box parts

Twelve standalone UI parts for audio apps and plugins. Each `.js` file is complete on its own:
no imports, no shared state, styles sealed in Shadow DOM. Use only the ones you need.

```html
<script src="lego-knob.js"></script>
<lego-knob label="Gain" min="-15" max="15" home="0" value="0" unit="dB"></lego-knob>
<script>
  document.querySelector('lego-knob').addEventListener('input', e => console.log(e.detail.value));
</script>
```

| Part | Does one thing | Events |
|---|---|---|
| lego-knob | rotary value (plain, bipolar, or uneven halves via `home`) | input, change |
| lego-fader | linear value, vertical/horizontal | input, change |
| lego-field | MPC data field: drag/scroll/type, or a dropdown with `choices` | input, change |
| lego-xypad | two values 0..1 on a plane | input, change |
| lego-toggle | latching or momentary pill button | change, press, release |
| lego-segmented | one of many (pills or tabs) | change |
| lego-pad | drum pad with lit edge, sends velocity | trigger, release |
| lego-dropzone | click/drop a file | file |
| lego-meter | dB level bar with peak hold (display) | none |
| lego-leds | LED ladder (display) | none |
| lego-bar | thin bar with target marker (display) | none |
| lego-waveform | draws peaks, markers, playhead | seek |

**Rules every part follows:** `input` while moving, `change` on release; drag with Shift for fine control,
wheel, arrow keys, double-click to reset; theme with `--lego-*` CSS variables; set `.format = v => text`
on value parts for custom readouts.

**In a JUCE plugin:** JUCE 8's WebBrowserComponent can host these files as the plugin UI. Bridge each part's
events to parameters with a few lines of glue per device.
