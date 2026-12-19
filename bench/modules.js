/* KobUI Patch Bench: the sound and effect modules: Clock, sequencer, voices, filter, delay, reverb and the rest.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
Object.assign(T, {
  /* ---------- sound modules ---------- */
  clock:  { name: 'Clock', g: 'sound', composite: true, ins: ['bpm', 'run'], outs: ['gate', 'step'],
            html: '<kernel-toggle class="run">Run</kernel-toggle><kernel-knob class="bpm" label="Tempo" min="40" max="240" value="120" step="1" unit=" bpm" style="--kernel-accent:#63e463"></kernel-knob><kernel-segmented class="div" options="1/4|1/8|1/16" value="1"></kernel-segmented>',
            setup: m => { m.acc = 0; m.k = -1; },
            write: (el, p, n, m) => { if (p === 'bpm') knobSet(q(m, '.bpm'), n); if (p === 'run') q(m, '.run').on = n >= .5; },
            tick: (m, dt) => {
              if (!q(m, '.run').on) { m.acc = .999; return; }
              m.acc += dt * q(m, '.bpm').value / 60 * [1, 2, 4][q(m, '.div').value];
              if (m.acc >= 1) { m.acc %= 1; m.k = (m.k + 1) % 16; send(m, { step: m.k / 15 }); pulse(m, 'gate', 1); }
            } },
  seq:    { name: 'Step sequencer', g: 'sound', composite: true, ins: ['clock', 'reset'], outs: ['gate', 'step'],
            html: [1, 2, 3, 4, 5, 6, 7, 8].map(i => `<kernel-toggle style="--height:30px"${[1, 5].includes(i) ? ' on' : ''}>${i}</kernel-toggle>`).join(''),
            setup: m => { m.k = -1; m.part.parentElement.style.maxWidth = '260px'; },
            write: (el, p, n, m) => {
              if (p === 'reset' && rising(m, p, n)) m.k = -1;
              if (p !== 'clock' || !rising(m, p, n)) return;
              const t = qa(m, 'kernel-toggle'); m.k = (m.k + 1) % t.length;
              t.forEach((x, i) => x.classList.toggle('cur', i === m.k));
              send(m, { step: m.k / (t.length - 1) });
              if (t[m.k].on) pulse(m, 'gate', n);
            } },
  drum:   { name: 'Drum voice', g: 'sound', composite: true, aouts: ['audio'], ins: ['trigger', 'tune', 'decay'], outs: ['level'],
            html: '<kernel-segmented class="kind" options="Kick|Snare|Hat" value="0"></kernel-segmented><kernel-knob class="tune" label="Tune" min="-12" max="12" home="0" value="0" step="1" unit="st" style="--kernel-accent:#63e463"></kernel-knob><kernel-knob class="decay" label="Decay" min="0.2" max="2" home="1" value="1" decimals="1" unit="×" style="--kernel-accent:#63e463"></kernel-knob><kernel-pad class="play" label="Play" style="--size:60px"></kernel-pad>',
            setup: m => { voiceOut(m); q(m, '.play').addEventListener('trigger', e => T.drum.hit(m, e.detail.velocity / 127)); },
            hit: (m, vel) => {
              const now = AC.currentTime, tr = Math.pow(2, q(m, '.tune').value / 12), dec = q(m, '.decay').value, kind = q(m, '.kind').value;
              const env = (node, peak, len) => { const g = AC.createGain(); g.gain.setValueAtTime(peak * vel, now); g.gain.exponentialRampToValueAtTime(.0001, now + len); node.connect(g).connect(m.g); return g; };
              if (kind === 0) { const o = AC.createOscillator(); o.frequency.setValueAtTime(150 * tr, now); o.frequency.exponentialRampToValueAtTime(45 * tr, now + .15); env(o, 1, .5 * dec); o.start(now); o.stop(now + .6 * dec + .05); }
              else {
                const nz = AC.createBufferSource(); nz.buffer = noiseBuf; const hp = AC.createBiquadFilter(); hp.type = 'highpass';
                hp.frequency.value = (kind === 1 ? 1200 : 7000) * tr; nz.connect(hp); env(hp, kind === 1 ? .7 : .35, (kind === 1 ? .25 : .06) * dec);
                nz.start(now); nz.stop(now + .5 * dec + .05);
                if (kind === 1) { const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.value = 190 * tr; env(o, .5, .12 * dec); o.start(now); o.stop(now + .3); }
              }
              q(m, '.play').flash();
            },
            write: (el, p, n, m) => { if (p === 'trigger' && rising(m, p, n)) T.drum.hit(m, Math.max(.2, n)); if (p === 'tune') knobSet(q(m, '.tune'), n); if (p === 'decay') knobSet(q(m, '.decay'), n); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  synth:  { name: 'Synth voice', g: 'sound', composite: true, aouts: ['audio'], ins: ['gate', 'note', 'cutoff'], outs: ['level'],
            html: '<kernel-segmented class="wave" options="Sine|Saw|Square" value="1"></kernel-segmented><kernel-knob class="note" label="Note" min="36" max="84" value="57" step="1" style="--kernel-accent:#63e463"></kernel-knob><kernel-knob class="cut" label="Cutoff" min="0" max="100" value="60" step="1" unit="%" style="--kernel-accent:#63e463"></kernel-knob><kernel-knob class="rel" label="Release" min="0.02" max="2" value="0.3" unit=" s" style="--kernel-accent:#63e463"></kernel-knob><kernel-toggle class="hold" momentary tone="solid">Hold</kernel-toggle>',
            setup: m => {
              voiceOut(m);
              m.osc = AC.createOscillator(); m.flt = AC.createBiquadFilter(); m.vca = AC.createGain(); m.vca.gain.value = 0;
              m.flt.type = 'lowpass'; m.flt.Q.value = 6; m.osc.connect(m.flt).connect(m.vca).connect(m.g); m.osc.start();
              { const nk = q(m, '.note'); nk.format = noteName; nk.value = nk.value; }
              m.apply = () => {
                m.osc.type = ['sine', 'sawtooth', 'square'][q(m, '.wave').value];
                m.osc.frequency.setTargetAtTime(440 * Math.pow(2, (q(m, '.note').value - 69) / 12), AC.currentTime, .005);
                m.flt.frequency.setTargetAtTime(80 * Math.pow(2, q(m, '.cut').value / 100 * 8), AC.currentTime, .01);
              };
              ['input', 'change'].forEach(ev => m.part.parentElement.addEventListener(ev, m.apply));
              q(m, '.hold').addEventListener('press', () => T.synth.gate(m, .8));
              q(m, '.hold').addEventListener('release', () => T.synth.gate(m, 0));
              m.apply();
            },
            gate: (m, n) => { const now = AC.currentTime; m.vca.gain.cancelScheduledValues(now); m.vca.gain.setTargetAtTime(n > .05 ? .35 * n : 0, now, n > .05 ? .004 : q(m, '.rel').value / 4); },
            write: (el, p, n, m) => {
              if (p === 'gate') { const was = (m.prev.gate ?? 0) > .05, is = n > .05; m.prev.gate = n; if (is !== was) T.synth.gate(m, n); }
              if (p === 'note') knobSet(q(m, '.note'), n);
              if (p === 'cutoff') knobSet(q(m, '.cut'), n);
              m.apply();
            },
            tick: m => send(m, { level: levelOf(m.an) }) },
  // the Listen panel's test sounds as a bench source: pick one (or drop your own), Play; wire its square socket into effects
  testsound:{ name: 'Test sound', g: 'sound', composite: true, aouts: ['audio'], ins: ['play'], outs: ['level'],
            html: '<kernel-segmented class="pick" options="Beat|Chord|Voice|Mix|Your file" value="0"></kernel-segmented><kernel-dropzone class="file" placeholder="Or drop your own sound" style="width:100%"></kernel-dropzone><kernel-toggle class="play" tone="solid" style="--kernel-accent:#52b56e">▶ Play</kernel-toggle><kernel-toggle class="loop" tone="outline" on style="--kernel-accent:#7fd4ff">Loop</kernel-toggle>',
            setup: m => {
              voiceOut(m); m.part.parentElement.style.width = '330px';
              const pick = q(m, '.pick'), play = q(m, '.play');
              m.go = async () => {
                try { m.src?.stop(); } catch {} m.src = null;
                if (!play.on) return;
                if (AC.state === 'suspended') await AC.resume();
                const i = +pick.value, buf = i === 4 ? m.file : await shelfBuf(SHELF[i][0]).catch(() => null);
                if (!buf || !play.on) { if (!buf) { play.on = false; toast(i === 4 ? 'Drop a sound file on the module first' : 'Could not load that test sound'); } return; }
                const s = AC.createBufferSource(); s.buffer = buf; s.loop = q(m, '.loop').on; s.connect(m.g); s.start();
                s.onended = () => { if (m.src === s) { m.src = null; play.on = false; } };
                m.src = s;
              };
              play.addEventListener('change', m.go); pick.addEventListener('change', () => play.on && m.go());
              q(m, '.loop').addEventListener('change', e => { if (m.src) m.src.loop = e.detail.on; });
              q(m, '.file').addEventListener('file', async e => {
                try { m.file = await AC.decodeAudioData(await e.detail.file.arrayBuffer()); pick.value = 4; play.on = true; m.go(); }
                catch { q(m, '.file').setAttribute('name', 'Could not read that file'); }
              });
            },
            write: (el, p, n, m) => { if (p === 'play') { const on = n > .5; if (on !== q(m, '.play').on) { q(m, '.play').on = on; m.go(); } } },
            tick: m => send(m, { level: levelOf(m.an) }) },
  sampler:{ name: 'Sampler', g: 'sound', composite: true, aouts: ['audio'], ins: ['trigger', 'start', 'rate'], outs: ['position', 'level'],
            html: '<kernel-dropzone class="file" placeholder="Built-in drum loop · drop your own" style="width:100%"></kernel-dropzone><kernel-waveform class="wave" position="0" style="width:100%;--height:64px"></kernel-waveform><kernel-knob class="rate" label="Rate" min="25" max="200" home="100" value="100" step="1" unit="%" style="--kernel-accent:#63e463"></kernel-knob><kernel-pad class="play" label="Play" style="--size:60px"></kernel-pad>',
            setup: m => {
              voiceOut(m); m.buf = LOOP; m.start = 0; m.part.parentElement.style.width = '290px';
              const w = q(m, '.wave'); w.peaks = peaksOf(m.buf); w.markers = [0, .25, .5, .75];
              w.addEventListener('seek', e => { m.start = e.detail.position; });
              q(m, '.play').addEventListener('trigger', e => T.sampler.play(m, e.detail.velocity / 127));
              q(m, '.file').addEventListener('file', async e => {
                try { m.buf = await AC.decodeAudioData(await e.detail.file.arrayBuffer()); w.peaks = peaksOf(m.buf); m.start = 0; w.setAttribute('position', 0); }
                catch { q(m, '.file').setAttribute('name', 'Could not read that file'); }
              });
            },
            play: (m, vel) => {
              try { m.src?.stop(); } catch {}
              const s = AC.createBufferSource(), g = AC.createGain(), rate = q(m, '.rate').value / 100;
              s.buffer = m.buf; s.playbackRate.value = rate; g.gain.value = vel;
              s.connect(g).connect(m.g); s.start(0, m.start * m.buf.duration);
              m.src = s; m.t0 = AC.currentTime; m.from = m.start; m.rate = rate; m.playing = true;
              s.onended = () => { if (m.src === s) m.playing = false; };
              q(m, '.play').flash();
            },
            write: (el, p, n, m) => {
              if (p === 'trigger' && rising(m, p, n)) T.sampler.play(m, Math.max(.2, n));
              if (p === 'start') { m.start = n; if (!m.playing) q(m, '.wave').setAttribute('position', n); }
              if (p === 'rate') knobSet(q(m, '.rate'), n);
            },
            tick: m => {
              const out = { level: levelOf(m.an) };
              if (m.playing) { const pos = Math.min(1, m.from + (AC.currentTime - m.t0) * m.rate / m.buf.duration); q(m, '.wave').setAttribute('position', pos); out.position = pos; }
              send(m, out);
            } },
  output: { name: 'Output', g: 'sound', composite: true, ains: ['in'], ins: ['volume'], outs: ['level'],
            html: '<kernel-fader class="vol" label="Volume" min="-40" max="6" value="0" step="0.5" decimals="1" unit=" dB" style="--length:120px"></kernel-fader><kernel-meter class="mtr" label="Master" min="-48" max="0" style="--length:140px"></kernel-meter>',
            setup: m => { m.ains = { in: master }; const f = q(m, '.vol'); m.apply = () => master.gain.setTargetAtTime(dbGain(f.value), AC.currentTime, .01); f.addEventListener('input', m.apply); m.apply(); },
            write: (el, p, n, m) => { knobSet(q(m, '.vol'), n); m.apply(); },
            tick: m => { const lv = levelOf(masterAn); q(m, '.mtr').value = -48 + lv * 48; send(m, { level: lv }); } },

  /* ---------- effects: square audio sockets in/out, round control sockets for their knobs ---------- */
  filter: { name: 'Filter', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['cutoff', 'res'], outs: ['level'],
            html: `<kernel-segmented class="type" options="LP|BP|HP" value="0"></kernel-segmented>${FXK('cut', 'Cutoff', 0, 100, 60, 'step="1" unit="%"')}${FXK('res', 'Res', 0, 20, 4, 'decimals="1"')}`,
            setup: m => {
              m.f = AC.createBiquadFilter(); m.ains = { in: m.f }; m.aout = m.f; tap(m);
              m.apply = () => { m.f.type = ['lowpass', 'bandpass', 'highpass'][q(m, '.type').value]; m.f.frequency.setTargetAtTime(40 * Math.pow(2, q(m, '.cut').value / 100 * 9), AC.currentTime, .01); m.f.Q.setTargetAtTime(.3 + q(m, '.res').value, AC.currentTime, .01); };
              fxWire(m);
            },
            write: (el, p, n, m) => { knobSet(q(m, p === 'cutoff' ? '.cut' : '.res'), n); m.apply(); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  drive:  { name: 'Drive', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['drive', 'tone'], outs: ['level'],
            html: `${FXK('amt', 'Drive', 0, 100, 30, 'step="1" unit="%"')}${FXK('tone', 'Tone', 0, 100, 70, 'step="1" unit="%"')}${FXK('lvl', 'Level', -24, 0, -6, 'step="0.5" decimals="1" unit="dB"')}`,
            setup: m => {
              m.inG = AC.createGain(); m.sh = AC.createWaveShaper(); m.sh.oversample = '2x'; m.lp = AC.createBiquadFilter(); m.outG = AC.createGain();
              m.inG.connect(m.sh).connect(m.lp).connect(m.outG); m.ains = { in: m.inG }; m.aout = m.outG; tap(m);
              m.apply = () => { m.sh.curve = shaperCurve(q(m, '.amt').value * 0.6); m.lp.frequency.setTargetAtTime(500 * Math.pow(2, q(m, '.tone').value / 100 * 5.3), AC.currentTime, .01); m.outG.gain.setTargetAtTime(dbGain(q(m, '.lvl').value), AC.currentTime, .01); };
              fxWire(m);
            },
            write: (el, p, n, m) => { knobSet(q(m, p === 'drive' ? '.amt' : '.tone'), n); m.apply(); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  delay:  { name: 'Delay', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['time', 'feedback', 'mix'], outs: ['level'],
            html: `${FXK('time', 'Time', 0.02, 1.2, 0.35, 'unit=" s"')}${FXK('fb', 'Feedback', 0, 90, 40, 'step="1" unit="%"')}${FXK('mix', 'Mix', 0, 100, 35, 'step="1" unit="%"')}`,
            setup: m => {
              dryWet(m); m.d = AC.createDelay(2); m.fb = AC.createGain();
              m.inG.connect(m.d); m.d.connect(m.wet); m.d.connect(m.fb).connect(m.d);
              m.apply = () => { const t = AC.currentTime; m.d.delayTime.setTargetAtTime(q(m, '.time').value, t, .05); m.fb.gain.setTargetAtTime(q(m, '.fb').value / 100, t, .01); m.wet.gain.setTargetAtTime(q(m, '.mix').value / 100, t, .01); };
              fxWire(m);
            },
            write: (el, p, n, m) => { knobSet(q(m, { time: '.time', feedback: '.fb', mix: '.mix' }[p]), n); m.apply(); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  reverb: { name: 'Reverb', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['size', 'mix'], outs: ['level'],
            html: `${FXK('size', 'Size', 0.3, 5, 2, 'decimals="1" unit=" s"')}${FXK('mix', 'Mix', 0, 100, 30, 'step="1" unit="%"')}`,
            setup: m => {
              dryWet(m); m.cv = AC.createConvolver(); m.inG.connect(m.cv).connect(m.wet); m.size = 0;
              m.apply = () => {
                const sz = q(m, '.size').value;
                if (Math.abs(sz - m.size) > .15) { m.size = sz; m.cv.buffer = impulse(sz); }
                m.wet.gain.setTargetAtTime(q(m, '.mix').value / 100 * 1.4, AC.currentTime, .01);
              };
              fxWire(m);
            },
            write: (el, p, n, m) => { knobSet(q(m, p === 'size' ? '.size' : '.mix'), n); m.apply(); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  comp:   { name: 'Compressor', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['thresh'], outs: ['gr', 'level'],
            html: `${FXK('th', 'Thresh', -60, 0, -24, 'step="0.5" decimals="1" unit="dB"')}${FXK('ratio', 'Ratio', 1, 20, 4, 'decimals="1" unit=":1"')}${FXK('mk', 'Makeup', 0, 24, 6, 'step="0.5" decimals="1" unit="dB"')}<kernel-leds class="gr" label="GR" steps="-3,-6,-10,-14,-20" colors="#e5c049,#e5c049,#e5c049,#e0574a,#e0574a"></kernel-leds>`,
            setup: m => {
              m.inG = AC.createGain(); m.c = AC.createDynamicsCompressor(); m.outG = AC.createGain();
              m.c.attack.value = .003; m.c.release.value = .25; m.c.knee.value = 6;
              m.inG.connect(m.c).connect(m.outG); m.ains = { in: m.inG }; m.aout = m.outG; tap(m);
              m.apply = () => { const t = AC.currentTime; m.c.threshold.setTargetAtTime(q(m, '.th').value, t, .01); m.c.ratio.setTargetAtTime(q(m, '.ratio').value, t, .01); m.outG.gain.setTargetAtTime(dbGain(q(m, '.mk').value), t, .01); };
              fxWire(m);
            },
            write: (el, p, n, m) => { knobSet(q(m, '.th'), n); m.apply(); },
            tick: m => { const r = m.c.reduction; q(m, '.gr').value = r; send(m, { gr: clamp01(-r / 20), level: levelOf(m.an) }); } },
  vca:    { name: 'VCA', g: 'fx', composite: true, ains: ['in'], aouts: ['audio'], ins: ['gain'], outs: ['level'],
            html: FXK('gain', 'Gain', 0, 100, 100, 'step="1" unit="%"'),
            setup: m => { m.v = AC.createGain(); m.ains = { in: m.v }; m.aout = m.v; tap(m); m.apply = () => m.v.gain.setTargetAtTime(q(m, '.gain').value / 100, AC.currentTime, .005); fxWire(m); },
            write: (el, p, n, m) => { knobSet(q(m, '.gain'), n); m.apply(); },
            tick: m => send(m, { level: levelOf(m.an) }) },
  mixer:  { name: 'Mixer', g: 'fx', composite: true, ains: ['in 1', 'in 2', 'in 3', 'in 4'], aouts: ['audio'], ins: [], outs: ['level'],
            html: [1, 2, 3, 4].map(i => FXK('ch' + i, 'Ch ' + i, 0, 100, 80, 'step="1" unit="%"')).join(''),
            setup: m => {
              m.outG = AC.createGain(); m.aout = m.outG; tap(m); m.ains = {}; m.chs = [];
              for (let i = 1; i <= 4; i++) { const g = AC.createGain(); g.connect(m.outG); m.ains['in ' + i] = g; m.chs.push(g); }
              m.part.parentElement.style.maxWidth = '200px';
              m.apply = () => m.chs.forEach((g, i) => g.gain.setTargetAtTime(q(m, '.ch' + (i + 1)).value / 100, AC.currentTime, .01));
              fxWire(m);
            },
            tick: m => send(m, { level: levelOf(m.an) }) },
});

/* ---------- code modules (trial, docs/DECISIONS.md D8) ----------
   A code module has named params and writes its own lines of patch code (bench/codepatch.js compiles them; the code is what plays).
   node: the Web Audio node it makes. A param with options is a choice written into the node's options (opt); changing it re-runs the code.
   A param with min/max is a knob on one of the node's AudioParams (param); turning it changes that number in the code and the sound at once.
   Code modules connect only to each other for now. */
function codeHTML(t, p = {}) {
  const v = k => p[k] ?? t.params[k].def;
  return '<div class="cm">' + Object.entries(t.params).map(([k, s]) => s.options
    ? `<kernel-segmented data-p="${k}" options="${s.options.join('|')}" value="${Math.max(0, s.options.indexOf(v(k)))}"></kernel-segmented>`
    : `<kernel-knob data-p="${k}" label="${s.label}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v(k)}"${s.unit ? ` unit=" ${s.unit}"` : ''} style="--kernel-accent:#c3e88d"></kernel-knob>`).join('') + '</div>';
}
Object.assign(T, {
  osc:   { name: 'Oscillator', g: 'code', code: true, prefix: 'osc', note: 'makes a steady tone', node: 'OscillatorNode', start: true,
           ins: [], outs: [], ains: [], aouts: ['audio'], setup: m => codeSetup(m),
           params: { wave: { label: 'Wave', options: ['sine', 'triangle', 'sawtooth', 'square'], def: 'sawtooth', opt: 'type' },
                     pitch: { label: 'Pitch', min: 20, max: 1000, step: 1, def: 110, unit: 'Hz', param: 'frequency' } } },
  cfilter: { name: 'Filter', g: 'code', code: true, prefix: 'filter', note: 'keeps some of the sound and softens the rest', node: 'BiquadFilterNode',
           ins: [], outs: [], ains: ['in'], aouts: ['audio'], setup: m => codeSetup(m),
           params: { kind: { label: 'Kind', options: ['lowpass', 'highpass', 'bandpass'], def: 'lowpass', opt: 'type' },
                     cutoff: { label: 'Cutoff', min: 20, max: 12000, step: 1, def: 800, unit: 'Hz', param: 'frequency' },
                     resonance: { label: 'Resonance', min: 0.1, max: 20, step: 0.1, def: 1, param: 'Q' } } },
  cvol:  { name: 'Volume', g: 'code', code: true, prefix: 'volume', note: 'makes the sound louder or quieter', node: 'GainNode',
           ins: [], outs: [], ains: ['in'], aouts: ['audio'], setup: m => codeSetup(m),
           params: { level: { label: 'Level', min: 0, max: 1, step: 0.01, def: 0.5, param: 'gain' } } },
});
for (const t of Object.values(T)) if (t.code) t.html = codeHTML(t);
