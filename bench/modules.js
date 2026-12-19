/* KobUI Patch Bench: the sound and effect modules. Every one is a code module (docs/DECISIONS.md D8 and D9): it has named params
   and writes its own lines of patch code, and bench/codepatch.js compiles those lines and the cables between modules into the
   one program that plays. One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared
   at the top of one file is visible in the files after it. No imports and no build step.

   A code module's type:
     name, g ('sound', 'ctl' or 'fx'), prefix (its name in the code: osc1, drum2), note (the comment over its lines)
     params    each one is a choice (options; changing it writes a new program and runs it again), a knob on an AudioParam
               (at: where that AudioParam is in the code), a knob on a plain number (box: kob.value), or steps (kob.steps).
               Every knob is also a round control socket that a cable can turn.
     events    its event ins: a socket name → the function it calls (trigger: 'Hit' → drum1Hit(time, velocity, length))
     cOuts     its control outs: 'event' (a call at an exact time), 'signal' (audio-rate, into an AudioParam) or 'watch' (for the screen)
     ains, aouts, audioIn(v, port), audioOut(v)   its audio sockets and the nodes they are in the code
     lines(v, x) the lines it writes; x is the compiler (bench/codepatch.js) that writes knobs and cables for it
     old       how a patch saved before D9 maps onto it: the type it was saved as, its list of values → params, renamed sockets */
const cap = s => s[0].toUpperCase() + s.slice(1);
const dbToGain = db => Math.round(Math.pow(10, db / 20) * 100) / 100;

Object.assign(T, {
  /* ---------- sound ---------- */
  osc:   { name: 'Oscillator', g: 'sound', prefix: 'osc', note: 'makes a steady tone',
           ains: [], aouts: ['audio'], cOuts: { level: 'watch' },
           params: { wave: { label: 'Wave', options: ['sine', 'triangle', 'sawtooth', 'square'], def: 'sawtooth' },
                     pitch: { label: 'Pitch', min: 20, max: 1000, step: 1, def: 110, unit: 'Hz', at: v => `${v}.frequency` } },
           lines: (v, x) => [
             `const ${v} = new OscillatorNode(audio, { type: '${x.p('wave')}' });`,
             x.knob('pitch'),
             `${v}.start();`] },
  drum:  { name: 'Drum voice', g: 'sound', prefix: 'drum', note: k => `a ${k} drum`,
           ains: [], aouts: ['audio'], events: { trigger: 'Hit' }, always: ['trigger'], cOuts: { level: 'watch' },
           params: { kind: { label: 'Kind', options: ['kick', 'snare', 'hat'], def: 'kick' },
                     tune: { label: 'Tune', min: -12, max: 12, step: 1, def: 0, unit: 'st', box: true },
                     decay: { label: 'Decay', min: 0.2, max: 2, step: 0.1, def: 1, box: true } },
           extra: '<kernel-pad class="play" label="Play" style="--size:60px"></kernel-pad>',
           more: m => q(m, '.play').addEventListener('trigger', e => codePlay(m, 'trigger', e.detail.velocity / 127, 0)),
           lines: (v, x) => {
             const kind = x.p('kind'), hiss = kind !== 'kick';
             const fade = (node, peak, len) => [
               `  const ${node}Fade = new GainNode(audio);`,
               `  ${node}Fade.gain.setValueAtTime(${peak} * velocity, time);`,
               `  ${node}Fade.gain.exponentialRampToValueAtTime(0.0001, time + ${len});`];
             return [
               `const ${v} = new GainNode(audio);`,
               x.value('tune'), x.value('decay'),
               hiss && `const ${v}Hiss = noise(1);                               // a second of hiss to play from (a helper, at the end)`,
               hiss && x.helper('noise'),
               `function ${v}Hit(time, velocity) {`,
               `  const pitch = Math.pow(2, ${v}Tune.value / 12);   // 12 semitones up doubles the pitch`,
               ...(kind === 'kick' ? [
                 `  const length = 0.5 * ${v}Decay.value;`,
                 `  const body = new OscillatorNode(audio);`,
                 `  const fade = new GainNode(audio);`,
                 `  body.frequency.setValueAtTime(150 * pitch, time);`,
                 `  body.frequency.exponentialRampToValueAtTime(45 * pitch, time + 0.15);   // the thump: the pitch falls fast`,
                 `  fade.gain.setValueAtTime(velocity, time);`,
                 `  fade.gain.exponentialRampToValueAtTime(0.0001, time + length);`,
                 `  body.connect(fade).connect(${v});`,
                 `  body.start(time);`,
                 `  body.stop(time + length + 0.05);`]
               : [
                 `  const hiss = new AudioBufferSourceNode(audio, { buffer: ${v}Hiss });`,
                 `  const bright = new BiquadFilterNode(audio, { type: 'highpass', frequency: ${kind === 'snare' ? 1200 : 7000} * pitch });`,
                 ...fade('hiss', kind === 'snare' ? 0.7 : 0.35, `${kind === 'snare' ? 0.25 : 0.06} * ${v}Decay.value`),
                 `  hiss.connect(bright).connect(hissFade).connect(${v});`,
                 `  hiss.start(time);`,
                 `  hiss.stop(time + 0.5 * ${v}Decay.value + 0.05);`,
                 ...(kind === 'snare' ? [
                   `  const body = new OscillatorNode(audio, { type: 'triangle', frequency: 190 * pitch });   // the snare's drum skin`,
                   ...fade('body', 0.5, `0.12 * ${v}Decay.value`),
                   `  body.connect(bodyFade).connect(${v});`,
                   `  body.start(time);`,
                   `  body.stop(time + 0.3);`] : [])]),
               `}`];
           },
           old: { vals: ([k, tune, decay]) => ({ kind: ['kick', 'snare', 'hat'][k], tune, decay }) } },
  synth: { name: 'Synth voice', g: 'sound', prefix: 'synth', note: 'a note through a filter, sounding while its gate is open',
           ains: [], aouts: ['audio'], events: { gate: 'Gate' }, releases: ['gate'], always: ['gate'], cOuts: { level: 'watch' },
           params: { wave: { label: 'Wave', options: ['sine', 'sawtooth', 'square'], def: 'sawtooth' },
                     note: { label: 'Note', min: 36, max: 84, step: 1, def: 57, box: true },
                     cutoff: { label: 'Cutoff', min: 80, max: 20000, step: 1, def: 2200, unit: 'Hz', at: v => `${v}Filter.frequency` },
                     release: { label: 'Release', min: 0.02, max: 2, step: 0.01, def: 0.3, unit: 's', box: true } },
           extra: '<kernel-toggle class="hold" momentary tone="solid">Hold</kernel-toggle>',
           more: m => {
             q(m, '.hold').addEventListener('press', () => codePlay(m, 'gate', 0.8, 0));
             q(m, '.hold').addEventListener('release', () => codePlay(m, 'gate', 0, 0, true));
           },
           lines: (v, x) => [
             `const ${v} = new GainNode(audio, { gain: 0 });              // silent until a gate opens it`,
             `const ${v}Osc = new OscillatorNode(audio, { type: '${x.p('wave')}' });`,
             `const ${v}Filter = new BiquadFilterNode(audio, { type: 'lowpass', Q: 6 });`,
             x.value('note', [
               `(note, time) => {   // a MIDI note number: 69 is the A at 440 Hz, and each 12 up doubles it`,
               `  ${v}Osc.frequency.setTargetAtTime(440 * Math.pow(2, (note - 69) / 12), time, 0.005);`,
               `}`]),
             x.knob('cutoff'),
             x.value('release'),
             `${v}Osc.connect(${v}Filter).connect(${v});`,
             `${v}Osc.start();`,
             `function ${v}Gate(time, velocity, length) {   // velocity 0 lets go; a length lets go by itself halfway through the step`,
             `  ${v}.gain.cancelScheduledValues(time);`,
             `  if (velocity > 0) ${v}.gain.setTargetAtTime(0.35 * velocity, time, 0.004);`,
             `  if (velocity === 0 || length) ${v}.gain.setTargetAtTime(0, velocity === 0 ? time : time + length / 2, ${v}Release.value / 4);`,
             `}`],
           old: { vals: ([w, note, cut, release]) => ({ wave: ['sine', 'sawtooth', 'square'][w], note, cutoff: 80 * Math.pow(2, cut / 100 * 8), release }) } },
  testsound: { name: 'Test sound', g: 'sound', prefix: 'testsound', note: 'plays one of KobUI\'s test recordings, or yours',
           ains: [], aouts: ['audio'], cOuts: { level: 'watch' },
           params: { sound: { label: 'Sound', options: ['beat', 'chord', 'voice', 'mix', 'your file'], def: 'beat' },
                     loop: { label: 'Loop', options: ['loop', 'once'], def: 'loop' } },
           extra: '<kernel-dropzone class="file" placeholder="Or drop your own sound" style="width:100%"></kernel-dropzone>',
           more: m => { m.part.parentElement.style.width = '300px'; codeFileDrop(m, 'sound'); },
           lines: (v, x) => {
             const s = x.p('sound'), file = s === 'your file';
             return [
               `const ${v} = new GainNode(audio);`,
               `kob.sample('${file ? v + '.file' : s}').then(buffer => {   // ${file ? 'the sound you dropped on the module' : `the test recording "${s}"`}, once it has loaded`,
               `  const play = new AudioBufferSourceNode(audio, { buffer, loop: ${x.p('loop') === 'loop'} });`,
               `  play.connect(${v});`,
               `  play.start();`,
               `});`];
           },
           old: { vals: ([pick, , loop]) => ({ sound: ['beat', 'chord', 'voice', 'mix', 'your file'][pick], loop: loop ? 'loop' : 'once' }), ports: { play: null } } },

  sampler: { name: 'Sampler', g: 'sound', prefix: 'sampler', note: 'plays a recording from a point you choose, at a speed you choose',
           ains: [], aouts: ['audio'], events: { trigger: 'Hit' }, always: ['trigger'], cOuts: { level: 'watch' },
           params: { sound: { label: 'Sound', options: ['drum loop', 'your file'], def: 'drum loop' },
                     start: { label: 'Start', min: 0, max: 1, step: 0.01, def: 0, box: true },
                     rate: { label: 'Rate', min: 0.25, max: 2, step: 0.01, def: 1, box: true } },
           extra: '<kernel-dropzone class="file" placeholder="Built-in drum loop · drop your own" style="width:100%"></kernel-dropzone><kernel-waveform class="wave" position="0" style="width:100%;--height:64px"></kernel-waveform><kernel-pad class="play" label="Play" style="--size:60px"></kernel-pad>',
           more: m => {
             m.part.parentElement.style.width = '290px';
             const w = q(m, '.wave'), knob = m.root.querySelector('kernel-knob[data-p="start"]');
             w.markers = [0, .25, .5, .75];
             m.showSound = buf => { w.peaks = peaksOf(buf); w.setAttribute('position', m.params.start); };
             m.showSound(LOOP);
             w.addEventListener('seek', e => { m.params.start = codeNum(T.sampler.params.start, e.detail.position); knob.value = m.params.start; codeKnob(m, 'start'); });
             knob.addEventListener('input', () => w.setAttribute('position', m.params.start));
             codeFileDrop(m, 'sound');
             m.root.querySelector('kernel-segmented[data-p="sound"]').addEventListener('change', () => setTimeout(() => m.showSound(m.params.sound === 'your file' && m.fileBuf || LOOP)));
             q(m, '.play').addEventListener('trigger', e => codePlay(m, 'trigger', e.detail.velocity / 127, 0));
           },
           lines: (v, x) => {
             const file = x.p('sound') === 'your file';
             return [
               `const ${v} = new GainNode(audio);`,
               x.value('start'), x.value('rate'),
               `let ${v}Sound = null, ${v}Playing = null;`,
               `kob.sample('${file ? v + '.file' : 'drumloop'}').then(buffer => { ${v}Sound = buffer; });   // ${file ? 'the sound you dropped on the module' : 'the bench\'s built-in drum loop'}, once it has loaded`,
               `function ${v}Hit(time, velocity) {`,
               `  if (!${v}Sound) return;                                    // not loaded yet`,
               `  if (${v}Playing) ${v}Playing.stop(time);                  // one at a time: a new hit cuts the last`,
               `  const play = new AudioBufferSourceNode(audio, { buffer: ${v}Sound, playbackRate: ${v}Rate.value });`,
               `  const level = new GainNode(audio, { gain: velocity });`,
               `  play.connect(level).connect(${v});`,
               `  play.start(time, ${v}Start.value * ${v}Sound.duration);   // start is 0 to 1 of the way through`,
               `  ${v}Playing = play;`,
               `}`];
           },
           old: { vals: ([rate]) => ({ rate: rate / 100 }), ports: { position: null } } },

  /* ---------- control: they say when, and move knobs ---------- */
  clock: { name: 'Clock', g: 'ctl', prefix: 'clock', note: 'counts time in steps',
           ains: [], aouts: [], cOuts: { gate: 'event', step: 'event' },
           params: { tempo: { label: 'Tempo', min: 40, max: 240, step: 1, def: 120, unit: 'bpm', box: true, name: v => v },
                     division: { label: 'Steps', options: ['1/4', '1/8', '1/16'], def: '1/8' } },
           lines: (v, x) => {
             const per = { '1/4': 1, '1/8': 2, '1/16': 4 }[x.p('division')], counts = x.has('step');
             const body = [...(counts ? [`  ${v}At = (${v}At + 1) % 16;`, ...x.emit('step', { value: `${v}At / 15` })] : []), ...x.emit('gate', { velocity: '1' })];
             x.late([
               `kob.clock(${v}, ${per}, (time, length) => {   // ${per} step${per > 1 ? 's' : ''} to a beat, each scheduled a little ahead at its exact time`,
               ...(body.length ? body : [`  // cable Clock ${x.n}'s gate to something and it is called here`]),
               `});`]);
             return [x.value('tempo'), counts && `let ${v}At = -1;                                 // which of 16 steps it is on`];
           },
           old: { vals: ([, tempo, d]) => ({ tempo, division: ['1/4', '1/8', '1/16'][d] }), ports: { bpm: 'tempo', run: null } } },
  seq:   { name: 'Step sequencer', g: 'ctl', prefix: 'seq', note: 'eight steps; a 1 plays, a 0 rests',
           ains: [], aouts: [], events: { clock: 'Clock', reset: 'Reset' }, cOuts: { gate: 'event', step: 'event' },
           params: { steps: { label: 'Steps', steps: 8, def: [1, 0, 0, 0, 1, 0, 0, 0] } },
           more: m => { m.part.parentElement.style.maxWidth = '260px'; },
           lines: (v, x) => {
             const gate = x.emit('gate', { velocity: 'velocity' });
             return [
               x.steps('steps'),
               `let ${v}At = -1;                                 // which step it is on`,
               `function ${v}Clock(time, velocity, length) {     // the clock calls this on every step`,
               `  ${v}At = (${v}At + 1) % ${v}.length;`,
               `  kob.show('${v}.step', ${v}At / 7, time);         // lights the step on the bench`,
               ...x.emit('step', { value: `${v}At / 7`, shown: true }),
               `  if (${v}[${v}At]) {`,
               ...(gate.length ? gate.map(l => '  ' + l) : [`    // cable the gate to a drum or a synth and it is called here`]),
               `  }`,
               `}`,
               x.wanted('reset') && `function ${v}Reset() {`,
               x.wanted('reset') && `  ${v}At = -1;`,
               x.wanted('reset') && `}`];
           },
           old: { vals: vals => ({ steps: vals.map(s => s ? 1 : 0) }) } },
  clfo:  { name: 'LFO', g: 'ctl', prefix: 'lfo', note: 'a slow wave that moves another module\'s knob',
           ains: [], aouts: [], cOuts: { wave: 'signal' }, signal: { wave: v => `${v}Depth` },
           params: { wave: { label: 'Wave', options: ['sine', 'triangle', 'square', 'sawtooth'], def: 'sine' },
                     rate: { label: 'Rate', min: 0.05, max: 20, step: 0.01, def: 0.5, unit: 'Hz', at: v => `${v}.frequency` },
                     depth: { label: 'Depth', min: 0, max: 1, step: 0.01, def: 0.5, at: v => `${v}Depth.gain` } },
           lines: (v, x) => [
             `const ${v} = new OscillatorNode(audio, { type: '${x.p('wave')}' });`,
             `const ${v}Depth = new GainNode(audio);                   // how far it moves a knob: 1 is half the knob's range each way`,
             x.knob('rate'), x.knob('depth'),
             `${v}.connect(${v}Depth);`,
             `${v}.start();`] },

  /* ---------- effects: square audio sockets in and out ---------- */
  cfilter: { name: 'Filter', g: 'fx', prefix: 'filter', note: 'keeps some of the sound and softens the rest',
           ains: ['in'], aouts: ['audio'], cOuts: { level: 'watch' },
           params: { kind: { label: 'Kind', options: ['lowpass', 'highpass', 'bandpass'], def: 'lowpass' },
                     cutoff: { label: 'Cutoff', min: 20, max: 12000, step: 1, def: 800, unit: 'Hz', at: v => `${v}.frequency` },
                     resonance: { label: 'Resonance', min: 0.1, max: 20, step: 0.1, def: 1, at: v => `${v}.Q` } },
           lines: (v, x) => [`const ${v} = new BiquadFilterNode(audio, { type: '${x.p('kind')}' });`, x.knob('cutoff'), x.knob('resonance')],
           old: { type: 'filter', vals: ([t, cut, res]) => ({ kind: ['lowpass', 'bandpass', 'highpass'][t], cutoff: 40 * Math.pow(2, cut / 100 * 9), resonance: 0.3 + res }), ports: { res: 'resonance' } } },
  cvol:  { name: 'Volume', g: 'fx', prefix: 'volume', note: 'makes the sound louder or quieter',
           ains: ['in'], aouts: ['audio'], cOuts: { level: 'watch' },
           params: { level: { label: 'Level', min: 0, max: 1, step: 0.01, def: 0.5, at: v => `${v}.gain` } },
           lines: (v, x) => [`const ${v} = new GainNode(audio);`, x.knob('level')],
           old: { type: 'vca', vals: ([g]) => ({ level: g / 100 }), ports: { gain: 'level' } } },
  drive: { name: 'Drive', g: 'fx', prefix: 'drive', note: 'squashes the sound\'s peaks until it growls',
           ains: ['in'], aouts: ['audio'], cOuts: { level: 'watch' }, audioIn: v => `${v}.in`, audioOut: v => `${v}.out`,
           params: { drive: { label: 'Drive', min: 0, max: 100, step: 1, def: 30, unit: '%', box: true, bare: true },
                     tone: { label: 'Tone', min: 500, max: 20000, step: 1, def: 3500, unit: 'Hz', at: v => `${v}Tone.frequency` },
                     level: { label: 'Level', min: 0, max: 1, step: 0.01, def: 0.5, at: v => `${v}.out.gain` } },
           lines: (v, x) => [
             `const ${v} = { in: new WaveShaperNode(audio, { oversample: '2x' }), out: new GainNode(audio) };`,
             `const ${v}Tone = new BiquadFilterNode(audio, { type: 'lowpass' });`,
             x.value('drive', `amount => { ${v}.in.curve = driveCurve(amount * 0.6); }`), x.helper('driveCurve'),
             x.knob('tone'), x.knob('level'),
             `${v}.in.connect(${v}Tone).connect(${v}.out);`],
           old: { vals: ([drive, tone, lvl]) => ({ drive, tone: 500 * Math.pow(2, tone / 100 * 5.3), level: dbToGain(lvl) }) } },
  delay: { name: 'Delay', g: 'fx', prefix: 'delay', note: 'repeats the sound, each echo quieter',
           ains: ['in'], aouts: ['audio'], cOuts: { level: 'watch' }, audioIn: v => `${v}.in`, audioOut: v => `${v}.out`,
           params: { time: { label: 'Time', min: 0.02, max: 1.2, step: 0.01, def: 0.35, unit: 's', at: v => `${v}Echo.delayTime` },
                     feedback: { label: 'Feedback', min: 0, max: 0.9, step: 0.01, def: 0.4, at: v => `${v}Again.gain` },
                     mix: { label: 'Mix', min: 0, max: 1, step: 0.01, def: 0.35, at: v => `${v}Wet.gain` } },
           lines: (v, x) => [
             `const ${v} = { in: new GainNode(audio), out: new GainNode(audio) };`,
             `const ${v}Echo = new DelayNode(audio, { maxDelayTime: 2 });`,
             `const ${v}Again = new GainNode(audio);`,
             `const ${v}Wet = new GainNode(audio);`,
             x.knob('time'), x.knob('feedback'), x.knob('mix'),
             `${v}.in.connect(${v}.out);                                    // the dry sound`,
             `${v}.in.connect(${v}Echo).connect(${v}Wet).connect(${v}.out);`,
             `${v}Echo.connect(${v}Again).connect(${v}Echo);              // each echo goes round again`],
           old: { vals: ([time, fb, mix]) => ({ time, feedback: fb / 100, mix: mix / 100 }) } },
  reverb: { name: 'Reverb', g: 'fx', prefix: 'reverb', note: 'puts the sound in a room',
           ains: ['in'], aouts: ['audio'], cOuts: { level: 'watch' }, audioIn: v => `${v}.in`, audioOut: v => `${v}.out`,
           params: { size: { label: 'Size', min: 0.3, max: 5, step: 0.1, def: 2, unit: 's', box: true, bare: true },
                     mix: { label: 'Mix', min: 0, max: 1.5, step: 0.01, def: 0.4, at: v => `${v}Wet.gain` } },
           lines: (v, x) => [
             `const ${v} = { in: new GainNode(audio), out: new GainNode(audio) };`,
             `const ${v}Room = new ConvolverNode(audio);                // plays the sound through the echo of a room`,
             `const ${v}Wet = new GainNode(audio);`,
             x.value('size', `seconds => { ${v}Room.buffer = roomSound(seconds); }`), x.helper('roomSound'),
             x.knob('mix'),
             `${v}.in.connect(${v}.out);                                    // the dry sound`,
             `${v}.in.connect(${v}Room).connect(${v}Wet).connect(${v}.out);`],
           old: { vals: ([size, mix]) => ({ size, mix: mix / 100 * 1.4 }) } },
  comp:  { name: 'Compressor', g: 'fx', prefix: 'comp', note: 'turns the loud parts down, then the whole sound up',
           ains: ['in'], aouts: ['audio'], cOuts: { gr: 'watch', level: 'watch' }, audioOut: v => `${v}Makeup`, watchAt: { gr: v => v },
           params: { threshold: { label: 'Threshold', min: -60, max: 0, step: 0.5, def: -24, unit: 'dB', at: v => `${v}.threshold` },
                     ratio: { label: 'Ratio', min: 1, max: 20, step: 0.1, def: 4, at: v => `${v}.ratio` },
                     makeup: { label: 'Makeup', min: 1, max: 16, step: 0.01, def: 2, at: v => `${v}Makeup.gain` } },
           lines: (v, x) => [
             `const ${v} = new DynamicsCompressorNode(audio, { knee: 6, attack: 0.003, release: 0.25 });`,
             `const ${v}Makeup = new GainNode(audio);`,
             x.knob('threshold'), x.knob('ratio'), x.knob('makeup'),
             `${v}.connect(${v}Makeup);`],
           old: { vals: ([threshold, ratio, mk]) => ({ threshold, ratio, makeup: dbToGain(mk) }), ports: { thresh: 'threshold' } } },
  mixer: { name: 'Mixer', g: 'fx', prefix: 'mixer', note: 'adds up to four sounds, each at its own level',
           ains: ['in 1', 'in 2', 'in 3', 'in 4'], aouts: ['audio'], cOuts: { level: 'watch' },
           audioIn: (v, p) => `${v}.in${p.slice(3)}`, audioOut: v => `${v}.out`,
           params: Object.fromEntries([1, 2, 3, 4].map(i => ['ch' + i, { label: 'Ch ' + i, min: 0, max: 1, step: 0.01, def: 0.8, at: v => `${v}.in${i}.gain` }])),
           more: m => { m.part.parentElement.style.maxWidth = '200px'; },
           lines: (v, x) => [
             `const ${v} = { in1: new GainNode(audio), in2: new GainNode(audio), in3: new GainNode(audio), in4: new GainNode(audio), out: new GainNode(audio) };`,
             x.knob('ch1'), x.knob('ch2'), x.knob('ch3'), x.knob('ch4'),
             `[${v}.in1, ${v}.in2, ${v}.in3, ${v}.in4].forEach(input => input.connect(${v}.out));`],
           old: { vals: chs => Object.fromEntries(chs.map((c, i) => ['ch' + (i + 1), c / 100])) } },
  output: { name: 'Output', g: 'fx', prefix: 'output', note: 'the last stop before the speakers',
           ains: ['in'], aouts: [], cOuts: { level: 'watch' },
           params: { volume: { label: 'Volume', min: 0, max: 2, step: 0.01, def: 1, at: v => `${v}.gain` } },
           lines: (v, x) => [`const ${v} = new GainNode(audio);`, x.knob('volume'), `${v}.connect(kob.out);`],
           old: { vals: ([db]) => ({ volume: Math.min(2, dbToGain(db)) }) } },
});

/* the helper functions a patch gets at its end, only when a module asks for one (x.helper). Seeded, so every run sounds the same. */
const CODE_HELPERS = {
  noise: [
    `function noise(seconds) {   // a buffer of hiss, the same every time (each number comes from the one before it)`,
    `  const buffer = new AudioBuffer({ length: Math.round(audio.sampleRate * seconds), sampleRate: audio.sampleRate });`,
    `  const data = buffer.getChannelData(0);`,
    `  let seed = 7;`,
    `  for (let i = 0; i < data.length; i++) {`,
    `    seed = (seed * 16807) % 2147483647;`,
    `    data[i] = seed / 1073741823.5 - 1;`,
    `  }`,
    `  return buffer;`,
    `}`],
  roomSound: [
    `function roomSound(seconds) {   // hiss that dies away over seconds: what a room does to one click`,
    `  const length = Math.max(1, Math.round(audio.sampleRate * seconds));`,
    `  const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: audio.sampleRate });`,
    `  let seed = 11;`,
    `  for (let channel = 0; channel < 2; channel++) {`,
    `    const data = buffer.getChannelData(channel);`,
    `    for (let i = 0; i < length; i++) {`,
    `      seed = (seed * 16807) % 2147483647;`,
    `      data[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / length, 3);`,
    `    }`,
    `  }`,
    `  return buffer;`,
    `}`],
  driveCurve: [
    `function driveCurve(amount) {   // the shape that squashes the peaks: the bigger the amount, the harder`,
    `  const curve = new Float32Array(1024);`,
    `  for (let i = 0; i < curve.length; i++) {`,
    `    const x = i / (curve.length - 1) * 2 - 1;`,
    `    curve[i] = (1 + amount) * x / (1 + amount * Math.abs(x));`,
    `  }`,
    `  return curve;`,
    `}`],
};

/* every code module: the sockets the bench draws, and its controls */
function codeHTML(t) {
  const knob = (k, s) => `<kernel-knob data-p="${k}" label="${s.label}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.def}"${s.unit ? ` unit=" ${s.unit}"` : ''} style="--kernel-accent:#c3e88d"></kernel-knob>`;
  return '<div class="cm">' + Object.entries(t.params).map(([k, s]) =>
    s.options ? `<kernel-segmented data-p="${k}" options="${s.options.join('|')}" value="${Math.max(0, s.options.indexOf(s.def))}"></kernel-segmented>`
    : s.steps ? `<div class="cm-steps">${s.def.map((on, i) => `<kernel-toggle data-p="${k}" data-i="${i}" style="--height:30px"${on ? ' on' : ''}>${i + 1}</kernel-toggle>`).join('')}</div>`
    : knob(k, s)).join('') + (t.extra || '') + '</div>';
}
for (const [k, t] of Object.entries(T)) if (t.prefix) {
  t.code = true;
  t.events = t.events || {};
  t.cOuts = t.cOuts || {};
  t.ins = [...Object.keys(t.events), ...Object.keys(t.params).filter(p => t.params[p].at || t.params[p].box)];
  t.outs = Object.keys(t.cOuts);
  t.html = codeHTML(t);
  t.setup = m => { codeSetup(m); t.more?.(m); };
  t.write = (el, port, n, m) => codeWrite(m, port, n);
}
