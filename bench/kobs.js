/* KobUI Patch Bench: Kobs, the presets of real controls from each app.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= Kobs: presets of the real controls from each app ================= */
const K = (label, min, max, value, extra = '', col = '') => `<kernel-knob label="${label}" min="${min}" max="${max}" value="${value}" ${extra}${col ? ` style="--kernel-accent:${col}"` : ''}></kernel-knob>`;
const F = (label, min, max, value, extra = '') => `<kernel-field label="${label}" min="${min}" max="${max}" value="${value}" ${extra}></kernel-field>`;
const S = (options, value = 0, extra = '') => `<kernel-segmented options="${options}" value="${value}" ${extra}></kernel-segmented>`;
const C = { white: '#cfd3d8', amber: '#e8a33d', red: '#e0574a', green: '#52b56e', blue: '#4f8fd6', brown: '#b08356', yellow: '#e5c049' };
const momentary = (label, gold = false) =>
  `<kernel-toggle momentary ${gold ? 'style="--kernel-btn:#e8b747;--kernel-text:#171203;--kernel-accent:#e8b747"' : 'tone="solid"'}>${label}</kernel-toggle>`;
const CG = { sat: ['saturation', 0, 200], contrast: ['contrast', -100, 100], exposure: ['exposure', -2, 2], hue: ['hue', -180, 180], temp: ['temperature', -100, 100], tint: ['tint', -100, 100] };
const cgNorm = v => Object.fromEntries(Object.entries(CG).map(([p, [k, lo, hi]]) => [p, (v[k] - lo) / (hi - lo)]));
const PRESETS = [
  { key: 'slice', name: 'Slice Lab', short: 'Slice Lab', sx: 1.3, note: 'MPC-style sample chopper', parts: [
    { id: 'sample', type: 'drop', name: 'Sample', x: 0, y: 0, html: '<kernel-dropzone style="width:240px"></kernel-dropzone>' },
    { id: 'tabs', type: 'seg', name: 'Edit page tabs (Sample first)', x: 380, y: 0, html: S('Sample|Trim|Process|Chop|Pad', 0, 'variant="tabs" style="width:380px"') },
    { id: 'import', type: 'button', name: 'Import (Sample tab, first)', x: 800, y: 0, html: momentary('Import', true) },
    { id: 'library', type: 'button', name: 'Library (Sample tab)', x: 800, y: 60, html: momentary('Library') },
    { id: 'wave', type: 'wave', name: 'Waveform', x: 0, y: 130, html: '<kernel-waveform position="0" style="width:300px;--height:90px"></kernel-waveform>' },
    { id: 'mode', type: 'seg', name: 'Chop mode', x: 420, y: 140, html: S('Regions|Manual|Threshold|BPM', 0) },
    { id: 'slices', type: 'field', name: 'Number of Slices', x: 420, y: 230, html: F('Number of Slices', 2, 128, 16, 'wheel-needs-click style="--width:150px"') },
    { id: 'start', type: 'field', name: 'Start', x: 0, y: 320, html: F('Start', 0, 96000, 0, 'step="1"') },
    { id: 'end', type: 'field', name: 'End', x: 200, y: 320, html: F('End', 0, 96000, 96000, 'step="1"') },
    { id: 'cue', type: 'field', name: 'Cue', x: 400, y: 320, html: F('Cue', 0, 96000, 0, 'step="1"') },
    { id: 'slice', type: 'field', name: 'Slice', x: 600, y: 320, html: F('Slice', 1, 64, 1) },
    { id: 'link', type: 'toggle', name: 'Link slices', x: 0, y: 460, html: '<kernel-toggle on>Link slices</kernel-toggle>' },
    { id: 'sens', type: 'field', name: 'Sensitivity', x: 200, y: 460, html: F('Sensitivity', 0, 100, 50, 'unit="%"') },
    { id: 'key', type: 'field', name: 'Key', x: 400, y: 460, html: F('Key', 0, 11, 0, `choices="${NOTES.join('|')}"`) },
    { id: 'bpm', type: 'field', name: 'BPM', x: 600, y: 460, html: F('BPM', 40, 240, 120, 'step="0.1" decimals="1"') },
    { id: 'pitch', type: 'knob', name: 'Pitch dial', x: 0, y: 600, html: K('Pitch', -12, 12, 0, 'home="0" step="1" unit=" st"', '#e5203a') },
    { id: 'tempo', type: 'knob', name: 'Tempo dial', x: 200, y: 600, html: K('Tempo', 10, 200, 100, 'home="100" step="1" unit="%"', '#e5203a') },
    { id: 'bank', type: 'toggle', name: 'Bank A', x: 400, y: 620, html: '<kernel-toggle tone="outline" on>Bank A</kernel-toggle>' },
    ...[1, 2, 3, 4].map((i, j) => ({ id: 'pad' + i, type: 'pad', name: 'Pad A0' + i, x: j * 180, y: 790, html: `<kernel-pad label="A0${i}" sub="${['Kick', 'Snare', 'Hat', 'Perc'][j]}"${j ? '' : ' state="selected"'} style="--size:76px"></kernel-pad>` })),
    { id: 'loop', type: 'seg', name: 'Loop', x: 0, y: 960, html: S('Loop off|Forward|Reverse|Alternating', 0) },
    { id: 'tune', type: 'field', name: 'Tune', x: 500, y: 950, html: F('Tune', -24, 24, 0, 'unit=" st"') },
    { id: 'level', type: 'field', name: 'Level', x: 700, y: 950, html: F('Level', 0, 100, 100, 'unit="%"') },
    { id: 'countin', type: 'field', name: 'Count-in', x: 160, y: 1210, html: F('Count-in', 0, 2, 0, 'choices="1 bar|2 bars|4 bars" style="--width:110px"') },
    { id: 'takelen', type: 'field', name: 'Take length', x: 340, y: 1210, html: F('Take length', 0, 4, 0, 'choices="1 bar|2 bars|4 bars|8 bars|16 bars" style="--width:120px"') },
    { id: 'click', type: 'toggle', name: 'Click', x: 530, y: 1220, html: '<kernel-toggle>Click</kernel-toggle>' },
    { id: 'clicklevel', type: 'fader', name: 'Click level (Rec \u25be menu)', x: 900, y: 1220, html: '<kernel-fader orientation="horizontal" label="Click level" min="-24" max="12" value="0" home="0" step="0.5" decimals="1" unit=" dB" style="--length:140px"></kernel-fader>' },
    { id: 'barpager', type: 'pager', name: 'Bar pager', x: 680, y: 1220, html: '<kernel-pager count="8" value="0"></kernel-pager>' },
    { id: 'skin', type: 'skinpager', name: 'Skin picker', x: 680, y: 1320, html: '<kernel-pager labels="Studio Dark|Ivory Hardware|Phosphor|Neon Night|Walnut &amp; Amber|Graph Paper|Arctic" wrap></kernel-pager>' },
    { id: 'playslice', type: 'button', name: 'Play slice', x: 180, y: 1320, html: '<kernel-toggle momentary>Play slice</kernel-toggle>' },
    { id: 'steppages', type: 'seg', name: 'Step pages', x: 0, y: 1380, html: '<kernel-segmented multiple options="1-16|17-32|33-48|49-64" value="0,2"></kernel-segmented>' },
    { id: 'patopen', type: 'button', name: 'Open pattern', x: 480, y: 1320, html: '<kernel-toggle momentary>Open</kernel-toggle>' },
    { id: 'patplay', type: 'button', name: 'Play / pause pattern', x: 360, y: 1320, html: '<kernel-toggle>\u25b6</kernel-toggle>' },
    { id: 'patstop', type: 'button', name: 'Stop pattern', x: 420, y: 1320, html: '<kernel-toggle momentary>\u25a0</kernel-toggle>' },
    { id: 'deltake', type: 'button', name: 'Delete take', x: 0, y: 1320, html: '<kernel-toggle momentary>Delete take</kernel-toggle>' },
    { id: 'padscut', type: 'field', name: 'Pads cut', x: 400, y: 1090, html: F('Pads cut', 0, 2, 2, 'choices="Off|Same pad|Any pad" style="--width:130px"') },
    { id: 'pattern', type: 'steps', name: 'Pattern 1', x: 0, y: 1090, html: '<kernel-steps movable label="Pattern 1" steps="1001001001001011" style="--cell:12px"></kernel-steps>' },
    { id: 'mainpages', type: 'seg', name: 'Top navigation', x: 0, y: 1520, html: S('Dig|Edit|Tracks|Bass|Drums|Sequencer|Patterns|Grid', 1, 'variant="tabs"') },
    { id: 'transport', type: 'transport', name: 'Master Play / Stop / Rec', x: 360, y: 2670, html: T.transport.html.replace('<kernel-transport ', '<kernel-transport master grid-blocks="22" page="drums" ') },
    { id: 'trackpicker', type: 'trackpicker', name: 'Export track picker', x: 0, y: 2760, html: T.trackpicker.html },
    { id: 'drumwork', type: 'button', name: 'Working pattern · Load', x: 0, y: 2670, html: '<kernel-toggle momentary style="width:320px">Working pattern \u00b7 based on Pattern 3 \u25be</kernel-toggle>' },
    { id: 'trackpatbar', type: 'patternbar', name: 'Tracks / Bass pattern bar', x: 0, y: 2570, html: T.patternbar.html },
    { id: 'trackdub', type: 'toggle', name: 'Overdub (Shift+Rec)', x: 310, y: 2570, html: '<kernel-toggle>Overdub</kernel-toggle>' },
    { id: 'drumworkplay', type: 'toggle', name: 'Play working pattern', x: 330, y: 2620, html: '<kernel-toggle>Play</kernel-toggle>' },
    { id: 'statusline', type: 'status', name: 'Status line (longest wording that fits)', x: 0, y: 1630, html: '<kernel-status state="error" text="3 MIDI note-ons not received since this project opened" forms="3 note-ons not received|3 not received" style="--width:240px;--kernel-bad:#f0a020"></kernel-status>' },
    { id: 'history', type: 'history', name: 'Undo / Redo bar', x: 425, y: 1630, html: T.history.html },
    { id: 'editingwave', type: 'editingwave', name: 'Slice markers + overview', x: 0, y: 1800, html: T.editingwave.html },
    { id: 'cropwave', type: 'cropwave', name: 'Crop In / Out markers', x: 310, y: 1800, html: T.cropwave.html },
    { id: 'quantize', type: 'quantize', name: 'Quantize toggle & grid', x: 630, y: 1800, html: T.quantize.html },
    { id: 'quantizegrid', type: 'quantize', name: 'Quantize menu (top bar, with On/Off)', x: 630, y: 1960, html: '<kernel-quantize grid-only></kernel-quantize>' },
    { id: 'ownbpm', type: 'field', name: 'Tempo (top bar)', x: 830, y: 1960, html: F('Tempo', 20, 300, 120, 'step="0.1" decimals="1"') },
    { id: 'quantizepattern', type: 'quantizeapply', name: 'Quantize pattern (Patterns page)', x: 630, y: 1880, html: T.quantizeapply.html },
    { id: 'patswing', type: 'knob', name: 'Pattern swing (Patterns page)', x: 1000, y: 1790, html: K('Swing', 50, 75, 50, 'step="1" unit="%"', '#f0a020') },
    { id: 'patswingdiv', type: 'seg', name: 'Swing 1/8 or 1/16', x: 1000, y: 1920, html: S('1/8|1/16', 1) },
    { id: 'target', type: 'seg', name: 'Process target', x: 0, y: 2050, html: S('Range|Slice|Whole', 1) },
    { id: 'normalize', type: 'button', name: 'Normalize whole sample', x: 260, y: 2050, html: momentary('Normalize') },
    { id: 'trimsample', type: 'button', name: 'Trim sample (Trim tab)', x: 260, y: 2130, html: momentary('Trim sample') },
    { id: 'cropin', type: 'field', name: 'Crop In (seconds)', x: 430, y: 2050, html: F('In (seconds)', 0, 30, 0, 'step="0.001" decimals="3"') },
    { id: 'cropout', type: 'field', name: 'Crop Out (seconds)', x: 620, y: 2050, html: F('Out (seconds)', 0, 30, 30, 'step="0.001" decimals="3"') },
    { id: 'applycrop', type: 'button', name: 'Apply crop', x: 0, y: 2220, html: momentary('Apply crop', true) },
    { id: 'cancelcrop', type: 'button', name: 'Cancel crop', x: 160, y: 2220, html: momentary('Cancel') },
    { id: 'transfer', type: 'transfer', name: 'Send to Edit', x: 310, y: 2220, html: T.transfer.html },
    { id: 'receive', type: 'button', name: 'Receive Sample', x: 600, y: 2220, html: momentary('Receive Sample') },
    { id: 'auditiontempo', type: 'seg', name: 'Audition tempo', x: 0, y: 2410, html: S('Original Tempo|Project Tempo', 0) },
    { id: 'choptopads', type: 'button', name: 'Chop to Pads', x: 310, y: 2460, html: momentary('Chop to Pads') },
    { id: 'cropmode', type: 'button', name: 'Open Crop', x: 510, y: 2460, html: momentary('Crop') },
    { id: 'padbank', type: 'padbank', name: 'Edit / Tracks typing pads', x: 0, y: 2680, html: T.padbank.html },
    { id: 'drumkit', type: 'seg', name: 'Drum kit', x: 360, y: 2510, html: S(drumKits.join('|')) },
    { id: 'drumsteps', type: 'steps', name: 'Programmed drum steps', x: 0, y: 3000, html: `<kernel-steps steps="${drumPatternSteps}" style="--cell:12px"></kernel-steps>` },
    // Bass page LFOs: LFO 1 above LFO 2, beside both the Synth and FX views
    ...[0, 1].flatMap(n => {
      const y = 3400 + n * 300, pre = n ? 'lfo2' : 'lfo', name = `LFO ${n + 1}`, col = n ? '#b48cff' : '#38d6e0';
      return [
        { id: pre + 'screen', type: 'lfoscope', name: `Bass ${name} screen`, x: 0, y, html: `<kernel-lfo running rate="${n ? 0.5 : 2}" label="${name}" style="--width:240px;--height:80px;--kernel-lfo:${col}"></kernel-lfo>` },
        { id: pre + 'sync', type: 'toggle', name: `${name} Sync`, x: 280, y, html: '<kernel-toggle on>Sync</kernel-toggle>' },
        { id: pre + 'retrig', type: 'toggle', name: `${name} Retrig`, x: 380, y, html: '<kernel-toggle>Retrig</kernel-toggle>' },
        { id: pre + 'map', type: 'toggle', name: `${name} Map`, x: 480, y, html: '<kernel-toggle>Map</kernel-toggle>' },
        { id: pre + 'rate', type: 'stepknob', name: `${name} Rate (synced)`, x: 0, y: y + 140, html: K('Rate', 0, 16, n ? 3 : 11, 'options="8 bars|4 bars|2 bars|1 bar|1/2D|1/2|1/2T|1/4D|1/4|1/4T|1/8D|1/8|1/8T|1/16D|1/16|1/16T|1/32"', col) },
        { id: pre + 'depth', type: 'knob', name: `${name} Depth`, x: 120, y: y + 140, html: K('Depth', 0, 100, 100, 'step="1" unit="%"', col) },
        { id: pre + 'phase', type: 'knob', name: `${name} Phase`, x: 240, y: y + 140, html: K('Phase', 0, 360, 0, 'step="1" unit="°"', col) },
        { id: pre + 'fade', type: 'knob', name: `${name} Fade`, x: 360, y: y + 140, html: K('Fade', 0, 4000, 0, 'step="1" unit=" ms"', col) },
        { id: pre + 'amount', type: 'knob', name: `${name} amount (${n ? 'Reso' : 'LP cutoff'})`, x: 480, y: y + 140, html: K(n ? 'Reso' : 'LP cutoff', -100, 100, 50, 'home="0" step="1" unit="%"', col) },
      ];
    }),
    { id: 'lfocutoff', type: 'modknob', name: 'LP cutoff (moved by LFO 1)', x: 620, y: 3540, html: K('LP cutoff', 20, 20000, 1200, 'step="1" unit=" Hz" mod="0.25"') },
    { id: 'lforeso', type: 'modknob', name: 'Reso (moved by LFO 2)', x: 620, y: 3840, html: K('Reso', 0, 100, 20, 'step="1" unit="%" mod="0.25" style="--kernel-mod:#b48cff"') },
    // Bass page step row: notes drawn on steps under both views (a key played sets the selected note's pitch)
    { id: 'basssteps', type: 'notesteps', name: 'Bass steps', x: 0, y: 4040, html: '<kernel-steps editable label="Steps \u00b7 Pattern 1" notes="36:2,,,36,48,,39*,,41:3,,,,43,,46," selected="4"></kernel-steps>' },
    { id: 'bassstepmode', type: 'seg', name: 'Bass step mode', x: 0, y: 4140, html: S('Notes|Length|Prob', 0) },
    { id: 'bassstepclear', type: 'button', name: 'Clear bass steps', x: 300, y: 4140, html: '<kernel-toggle momentary>Clear</kernel-toggle>' },
    { id: 'drumviews', type: 'seg', name: 'Drums step views (touch layout: Bars 1-4 ... 13-16)', x: 0, y: 4260, html: S('Bars 1-8|Bars 9-16', 0) },
    { id: 'drumsteps', type: 'barsteps', name: 'Drum steps · 8 bars, greyed past the end', x: 0, y: 4340, html: '<kernel-steps extends label="Snare \u00b7 bars 1-8" length="64" per-row="16" steps="00001000000010000000100000001000000010000000100000001000000010000000000000000000000000000000000000000000000000000000000000000000" style="--cell:12px"></kernel-steps>' },
    ...decayPorts.map((port, i) => {
      const kit = drumKits[Math.floor(i / 2)], hat = i % 2 ? 'Closed Hat' : 'Open Hat';
      return { id: port, type: 'knob', name: `${kit} ${hat}`, x: 320 + (i % 2) * 220, y: 2990 + Math.floor(i / 2) * 170,
        html: K(`${hat} Decay`, 0, 100, 100, 'default="100" step="1" unit="%"') };
    }),
  ], cables: [
    ['start', 'value', 'wave', 'position'], ['tempo', 'value', 'bpm', 'value'],
    ['mainpages', 'pick', 'transport', 'page'], ['drumkit', 'pick', 'transport', 'kit'],
    ...decayPorts.map(port => [port, 'value', 'transport', port]),
    ['lfoscreen', 'wave', 'lfocutoff', 'mod'], ['lfodepth', 'value', 'lfoscreen', 'depth'],
    ['lfo2screen', 'wave', 'lforeso', 'mod'], ['lfo2depth', 'value', 'lfo2screen', 'depth']
  ] },

  { key: 'ssl', name: 'SSL channel strip', short: 'SSL', note: 'GritStrip console channel', parts: [
    { id: 'in', type: 'knob', name: 'Input', x: 0, y: 0, html: K('Input', -20, 20, 0, 'home="0" step="0.5" unit="dB" decimals="1"', C.white) },
    { id: 'drive', type: 'knob', name: 'Drive', x: 0, y: 170, html: K('Drive', 0, 24, 0, 'step="0.5" unit="dB" decimals="1"', C.amber) },
    { id: 'console', type: 'seg', name: 'Console', x: 0, y: 340, html: S('Off|E|B', 0) },
    { id: 'bypass', type: 'toggle', name: 'Bypass', x: 0, y: 470, html: '<kernel-toggle tone="outline" style="--kernel-accent:#e0574a">Bypass</kernel-toggle>' },
    { id: 'hpf', type: 'knob', name: 'HPF', x: 230, y: 0, html: K('HPF', 16, 350, 16, 'step="1" unit=" Hz"', C.white) },
    { id: 'lpf', type: 'knob', name: 'LPF', x: 230, y: 170, html: K('LPF', 3, 22, 22, 'step="0.1" decimals="1" unit="k"', C.white) },
    { id: 'eqin', type: 'toggle', name: 'EQ in', x: 230, y: 360, html: '<kernel-toggle tone="outline" on style="--kernel-accent:#52b56e">EQ in</kernel-toggle>' },
    { id: 'hfg', type: 'knob', name: 'HF gain', x: 430, y: 0, html: K('HF gain', -20, 20, 0, 'home="0" step="0.5" unit="dB" decimals="1"', C.red) },
    { id: 'hff', type: 'knob', name: 'HF freq', x: 430, y: 170, html: K('HF freq', 1.5, 22, 8, 'decimals="1" unit="k"', C.red) },
    { id: 'hmfg', type: 'knob', name: 'HMF gain', x: 430, y: 340, html: K('HMF gain', -20, 20, 0, 'home="0" step="0.5" unit="dB" decimals="1"', C.green) },
    { id: 'hmff', type: 'knob', name: 'HMF freq', x: 430, y: 510, html: K('HMF freq', 0.6, 7, 2.5, 'decimals="1" unit="k"', C.green) },
    { id: 'lmfg', type: 'knob', name: 'LMF gain', x: 630, y: 0, html: K('LMF gain', -20, 20, 0, 'home="0" step="0.5" unit="dB" decimals="1"', C.blue) },
    { id: 'lmff', type: 'knob', name: 'LMF freq', x: 630, y: 170, html: K('LMF freq', 0.2, 2, 0.8, 'decimals="2" unit="k"', C.blue) },
    { id: 'lfg', type: 'knob', name: 'LF gain', x: 630, y: 340, html: K('LF gain', -20, 20, 0, 'home="0" step="0.5" unit="dB" decimals="1"', C.brown) },
    { id: 'lff', type: 'knob', name: 'LF freq', x: 630, y: 510, html: K('LF freq', 40, 600, 100, 'step="1" unit=" Hz"', C.brown) },
    { id: 'ratio', type: 'knob', name: 'Ratio', x: 830, y: 0, html: K('Ratio', 1, 20, 4, 'decimals="1" unit=":1"', C.yellow) },
    { id: 'thresh', type: 'knob', name: 'Comp thresh', x: 830, y: 170, html: K('Thresh', -40, 10, 0, 'step="0.5" unit="dB" decimals="1"', C.yellow) },
    { id: 'rel', type: 'knob', name: 'Release', x: 830, y: 340, html: K('Release', 0.1, 4, 0.4, 'unit=" s"', C.yellow) },
    { id: 'mix', type: 'knob', name: 'Mix', x: 830, y: 510, html: K('Mix', 0, 100, 100, 'step="1" unit="%"', C.yellow) },
    { id: 'compled', type: 'leds', name: 'Comp GR', x: 1030, y: 0, html: '<kernel-leds label="Comp" steps="-3,-6,-10,-14,-20" colors="#e5c049,#e5c049,#e5c049,#e0574a,#e0574a"></kernel-leds>' },
    { id: 'grange', type: 'knob', name: 'Gate range', x: 1030, y: 170, html: K('Range', 0, 40, 20, 'step="1" unit="dB"', C.green) },
    { id: 'gthresh', type: 'knob', name: 'Gate thresh', x: 1030, y: 340, html: K('Thresh', -60, 0, -60, 'step="0.5" unit="dB" decimals="1"', C.green) },
    { id: 'gateled', type: 'leds', name: 'Gate GR', x: 1030, y: 510, html: '<kernel-leds label="Gate" steps="-4,-10,-20,-30,-40" colors="#52b56e"></kernel-leds>' },
    { id: 'key', type: 'seg', name: 'Drum gate key', x: 1210, y: 0, html: S('Off|LP|BP|HP', 0) },
    { id: 'dgbar', type: 'bar', name: 'Drum gate', x: 1210, y: 130, html: '<kernel-bar label="Drum gate" origin="end" min="0" max="40" value="0" style="width:180px"></kernel-bar>' },
    { id: 'pan', type: 'knob', name: 'Pan', x: 1210, y: 260, html: K('Pan', -1, 1, 0, 'home="0"', C.white) },
    { id: 'fader', type: 'fader', name: 'Fader', x: 1470, y: 0, html: '<kernel-fader label="Fader" min="-60" max="12" value="0" step="0.5" decimals="1" unit=" dB" style="--length:150px"></kernel-fader>' },
    { id: 'outm', type: 'meter', name: 'Out meter', x: 1470, y: 290, html: '<kernel-meter label="Out" style="--length:150px"></kernel-meter>' },
  ], cables: [['fader', 'value', 'outm', 'level'], ['thresh', 'value', 'compled', 'amount', true], ['gthresh', 'value', 'gateled', 'amount']] },

  { key: 'drum', name: 'Drum tracker', short: 'Tracker', sx: 1.3, note: 'Tempo goals and practice log', parts: [
    { id: 'para', type: 'bar', name: 'Paradiddle', x: 0, y: 0, html: '<kernel-bar label="Paradiddle" readout="112 BPM" data-unit=" BPM" min="60" max="140" value="112" target="140" style="width:240px;--kernel-accent:#ff4b52;--kernel-target:#d9ac45"></kernel-bar>' },
    { id: 'flam', type: 'bar', name: 'Flam tap', x: 330, y: 0, html: '<kernel-bar label="Flam tap" readout="90 BPM" data-unit=" BPM" min="60" max="140" value="90" target="120" style="width:240px;--kernel-accent:#ff4b52;--kernel-target:#d9ac45"></kernel-bar>' },
    { id: 'tempo', type: 'knob', name: 'Tempo', x: 0, y: 130, html: K('Tempo', 40, 240, 112, 'step="1" unit=" bpm"', '#ff4b52') },
    { id: 'cur', type: 'field', name: 'Current BPM', x: 200, y: 140, html: F('Current BPM', 40, 240, 112) },
    { id: 'goal', type: 'field', name: 'Goal BPM', x: 400, y: 140, html: F('Goal BPM', 40, 240, 140) },
    { id: 'status', type: 'seg', name: 'Status', x: 0, y: 310, html: S('New|Working|Solid|Mastered', 1) },
    { id: 'click', type: 'toggle', name: 'Metronome', x: 470, y: 310, html: '<kernel-toggle tone="outline" style="--kernel-accent:#ff4b52">Click</kernel-toggle>' },
    { id: 'log', type: 'button', name: 'Log session', x: 0, y: 430, html: '<kernel-toggle tone="solid" momentary style="--kernel-accent:#ff4b52">Log session</kernel-toggle>' },
    { id: 'week', type: 'bar', name: 'This week', x: 230, y: 430, html: '<kernel-bar label="Minutes this week" readout="85 min" data-unit=" min" min="0" max="150" value="85" target="120" style="width:220px;--kernel-accent:#5cc489;--kernel-target:#d9ac45"></kernel-bar>' },
  ], cables: [['tempo', 'value', 'cur', 'value'], ['cur', 'value', 'para', 'value']] },
];

// Slice Lab's top bar: the same kernel in master mode (green Play = the Grid, red Rec = this page)
T.mastertransport = { ...T.transport, name: 'Master Play / Stop / Rec (green / red)',
                      html: '<kernel-transport master grid-blocks="8" page="drums" style="width:360px"></kernel-transport>' };
