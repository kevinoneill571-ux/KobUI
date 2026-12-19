/* KobUI Patch Bench: the Listen panel: hear an app map as you change it.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= listen: hear an app map as you change it =================
   Two copies of the app's sound chain run side by side from the same test sound:
   A = the app now (the map's own settings), B = your experiment (the map as you've set it).
   Both are approximations built from Web Audio parts; each map lists what the preview leaves out. */
async function shelfBuf(key) {
  if (!shelfBufs[key]) shelfBufs[key] = fetch(`samples/${key}.wav`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b));
  return shelfBufs[key];
}
const SPN = (fn, ch = 1) => { const n = AC.createScriptProcessor(2048, ch, 1); n.channelCountMode = 'explicit'; n.channelInterpretation = 'speakers'; n.onaudioprocess = e => fn(e.inputBuffer.getChannelData(0), e.outputBuffer.getChannelData(0)); return n; };
const curveOf = (kind, k) => {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1, d = x * k;
    c[i] = kind === 'tube' ? Math.tanh(d + .25) - Math.tanh(.25)
      : kind === 'iron' ? Math.tanh(d) * .8 + Math.tanh(d * 3) * .2
      : kind === 'fet' ? d / (1 + Math.abs(d))
      : kind === 'diode' ? Math.max(-1, Math.min(1, d * (1 - .15 * Math.abs(d))))
      : Math.tanh(d);
  }
  return c;
};
/* each block: { input, output, set(p) }. p.on === false makes a block pass sound through untouched. */
const BLOCKS = {
  gain: () => { const g = AC.createGain(); return { input: g, output: g, set: p => g.gain.setTargetAtTime(dbGain(p.db ?? 0), AC.currentTime, .02) }; },
  pan: () => { const g = AC.createStereoPanner(); return { input: g, output: g, set: p => g.pan.setTargetAtTime(p.pan ?? 0, AC.currentTime, .02) }; },
  ...Object.fromEntries(['hp', 'lp', 'peak', 'lowshelf', 'highshelf', 'bp'].map(kind => [kind, () => {
    const f = AC.createBiquadFilter();
    f.type = { hp: 'highpass', lp: 'lowpass', peak: 'peaking', lowshelf: 'lowshelf', highshelf: 'highshelf', bp: 'peaking' }[kind];
    return { input: f, output: f, set: p => {
      const on = p.on !== false, t = AC.currentTime;
      const fr = kind === 'hp' ? (on ? p.freq : 5) : kind === 'lp' ? (on ? p.freq : 22000) : p.freq;
      f.frequency.setTargetAtTime(Math.max(5, Math.min(22000, fr || 1000)), t, .02);
      f.gain.setTargetAtTime(on ? p.gain ?? 0 : 0, t, .02);
      f.Q.setTargetAtTime(p.q ?? (kind === 'hp' || kind === 'lp' ? .707 : 1), t, .02);
    } };
  }])),
  tilt: () => {
    const lo = AC.createBiquadFilter(), hi = AC.createBiquadFilter(); lo.type = 'lowshelf'; hi.type = 'highshelf'; lo.frequency.value = 500; hi.frequency.value = 1800; lo.connect(hi);
    return { input: lo, output: hi, set: p => { const a = p.on === false ? 0 : p.amount ?? 0; lo.gain.setTargetAtTime(-6 * a, AC.currentTime, .02); hi.gain.setTargetAtTime(6 * a, AC.currentTime, .02); } };
  },
  shaper: () => {
    const pre = AC.createGain(), ws = AC.createWaveShaper(), post = AC.createGain(); ws.oversample = '4x'; pre.connect(ws).connect(post); let key = '';
    return { input: pre, output: post, set: p => {
      const on = p.on !== false && (p.drive ?? 0) > 0.001, k = 1 + (p.drive ?? 0) * 14, nk = `${on}|${p.curve}|${k.toFixed(2)}`;
      if (nk !== key) { key = nk; ws.curve = on ? curveOf(p.curve, k) : null; }
      post.gain.setTargetAtTime(on ? dbGain(p.makeup ?? -(p.drive ?? 0) * 9) : 1, AC.currentTime, .02);
    } };
  },
  comp: () => {
    const c = AC.createDynamicsCompressor(), mk = AC.createGain(), dry = AC.createGain(), out = AC.createGain(), inp = AC.createGain();
    inp.connect(c).connect(mk).connect(out); inp.connect(dry).connect(out);
    return { input: inp, output: out, set: p => {
      const on = p.on !== false, t = AC.currentTime;
      c.threshold.setTargetAtTime(p.thresh ?? -18, t, .02); c.ratio.setTargetAtTime(Math.min(20, p.ratio ?? 4), t, .02);
      c.attack.setTargetAtTime(p.attack ?? .01, t, .02); c.release.setTargetAtTime(p.release ?? .2, t, .02); c.knee.value = p.knee ?? 6;
      mk.gain.setTargetAtTime(on ? dbGain(p.makeup ?? 0) : 0, t, .02); dry.gain.setTargetAtTime(on ? 0 : 1, t, .02);
    } };
  },
  /* pitch: two read heads sweeping a short delay line, crossfaded (a classic delay-line shifter) */
  pitch: () => {
    const W = 2048, N = 8192, buf = new Float32Array(N); let w = 0, ph = 0, r = 1;
    const rd = d => { const x = w - d, i = Math.floor(x), f = x - i, a = buf[i & (N - 1)], b = buf[(i + 1) & (N - 1)]; return a + (b - a) * f; };
    const n = SPN((inp, out) => {
      for (let i = 0; i < inp.length; i++) {
        buf[w & (N - 1)] = inp[i];
        if (r === 1) out[i] = inp[i];
        else {
          ph += (1 - r) / W; ph -= Math.floor(ph); const p2 = (ph + .5) % 1;
          const s1 = Math.sin(Math.PI * ph), s2 = Math.sin(Math.PI * p2);
          out[i] = rd(ph * W + 1) * s1 * s1 + rd(p2 * W + 1) * s2 * s2;
        }
        w++;
      }
    });
    return { input: n, output: n, set: p => { r = p.on === false ? 1 : Math.pow(2, (p.st ?? 0) / 12); } };
  },
  /* frequency shift: a Hilbert pair makes the signal one-sided, then it is turned by hz */
  fshift: () => {
    const L = 127, C = 63, h = new Float32Array(L), N = 256, hist = new Float32Array(N); let w = 0, th = 0, hz = 0;
    for (let i = 0; i < L; i++) { const k = i - C; h[i] = k % 2 ? 2 / (Math.PI * k) * (.42 - .5 * Math.cos(2 * Math.PI * i / (L - 1)) + .08 * Math.cos(4 * Math.PI * i / (L - 1))) : 0; }
    const n = SPN((inp, out) => {
      const dth = 2 * Math.PI * hz / AC.sampleRate;
      for (let i = 0; i < inp.length; i++) {
        hist[w & (N - 1)] = inp[i];
        if (!hz) { out[i] = hist[(w - C) & (N - 1)]; w++; continue; }
        let im = 0; for (let j = 1; j < L; j += 2) im += h[j] * hist[(w - j) & (N - 1)];
        const re = hist[(w - C) & (N - 1)];
        th += dth; if (th > Math.PI) th -= 2 * Math.PI; else if (th < -Math.PI) th += 2 * Math.PI;
        out[i] = re * Math.cos(th) - im * Math.sin(th); w++;
      }
    });
    return { input: n, output: n, set: p => { hz = p.on === false ? 0 : p.hz ?? 0; } };
  },
  /* tape stop: everything goes through a tape loop; pulling it slows the read head to a halt */
  tapestop: () => {
    const N = 1 << 20, buf = new Float32Array(N); let w = 0, r = 0, state = 'live', t = 0, latched = false, wasDown = false, P = {};
    const rd = x => { const i = Math.floor(x), f = x - i, a = buf[i & (N - 1)], b = buf[(i + 1) & (N - 1)]; return a + (b - a) * f; };
    const shape = q => Math.pow(q, Math.pow(2, -(P.curve ?? 0) * 1.5));
    const n = SPN((inp, out) => {
      const sr = AC.sampleRate;
      for (let i = 0; i < inp.length; i++) {
        buf[w & (N - 1)] = inp[i];
        let y = inp[i];
        if (state === 'stop') { t += 1 / sr; const q = Math.min(1, t / (P.stop || .5)), s = 1 - shape(q); r += s; y = rd(r) * Math.min(1, (1 - q) * 30); }
        else if (state === 'up') { t += 1 / sr; const q = Math.min(1, t / (P.up || .5)), s = shape(q); r += s; y = rd(r) * Math.min(1, q * 30); if (q >= 1) state = 'live'; }
        out[i] = y; w++;
      }
    });
    return { input: n, output: n, set: p => {
      P = p; const down = !!p.press;
      if (p.hold) latched = down; else if (down && !wasDown) latched = !latched;
      wasDown = down;
      if (latched && state !== 'stop') { state = 'stop'; t = 0; r = w; }
      else if (!latched && state === 'stop') { if (p.spin) { state = 'up'; t = 0; } else state = 'live'; }
    } };
  },
  /* mix: blend the chain's own input (dry) back in */
  mix: (dry) => {
    const wet = AC.createGain(), d = AC.createGain(), out = AC.createGain(); wet.connect(out); dry.connect(d).connect(out);
    return { input: wet, output: out, set: p => { const m = p.on === false ? 1 : p.wet ?? 1; wet.gain.setTargetAtTime(m, AC.currentTime, .02); d.gain.setTargetAtTime(1 - m, AC.currentTime, .02); } };
  },
  /* addlow: add a clean low-passed copy of the dry sound (a sub layer) */
  addlow: (dry) => {
    const pass = AC.createGain(), lp = AC.createBiquadFilter(), g = AC.createGain(), out = AC.createGain(); lp.type = 'lowpass'; pass.connect(out); dry.connect(lp).connect(g).connect(out);
    return { input: pass, output: out, set: p => { lp.frequency.value = p.freq ?? 110; g.gain.setTargetAtTime(p.on === false ? 0 : p.amount ?? 0, AC.currentTime, .02); } };
  },
};
function buildChain(spec, src) {
  const inp = AC.createGain(); src.connect(inp);
  let last = inp; const blocks = [];
  for (const [kind, fn] of spec) { const b = BLOCKS[kind](inp); last.connect(b.input); last = b.output; blocks.push([b, fn]); }
  return { inp, out: last, blocks, update: V => blocks.forEach(([b, fn]) => { try { b.set(fn(V) || {}); } catch {} }) };
}
/* V reads a map part's kernels: V(id, i) its i-th value, V.on(id, i) on/off (momentary buttons: held down), V.pick = index */
const pressed = new WeakSet();
function reader(get) {
  const V = (id, i = 0) => +get(id, i) || 0;
  V.on = (id, i = 0) => !!get(id, i, true);
  V.pick = V;
  return V;
}
const mapEls = id => [...($('mv-canvas').querySelector(`.node[data-n="${id}"] .nb`)?.children || [])].filter(e => e.tagName.startsWith('KERNEL-'));
const elVal = (e, asOn) => e.tagName === 'KERNEL-TOGGLE' ? (e.hasAttribute('momentary') ? pressed.has(e) : e.on) : asOn ? +e.value > 0 : e.value;
const liveV = reader((id, i, asOn) => { const e = mapEls(id)[i]; return e ? elVal(e, asOn) : 0; });
const mapDefaults = {}, mapTweaks = {};
/* only settings count: knobs, faders, fields, toggles, choices (not running screens like an LFO) */
const SETTING = new Set(['KERNEL-KNOB', 'KERNEL-FADER', 'KERNEL-FIELD', 'KERNEL-TOGGLE', 'KERNEL-SEGMENTED', 'KERNEL-CYCLER']);
const snapVals = m => Object.fromEntries(m.nodes.map(n => [n[1], mapEls(n[1]).map(e => !SETTING.has(e.tagName) ? null : e.tagName === 'KERNEL-TOGGLE' ? (e.hasAttribute('momentary') ? false : e.on) : e.value)]));
const defV = () => reader((id, i, asOn) => { const v = mapDefaults[curMap.key]?.[id]?.[i]; return asOn && typeof v !== 'boolean' ? +v > 0 : v; });
function applyVals(vals) {
  for (const [id, arr] of Object.entries(vals || {})) mapEls(id).forEach((e, i) => {
    const v = arr[i]; if (v === undefined || v === null || !SETTING.has(e.tagName)) return;
    if (e.tagName === 'KERNEL-TOGGLE') { if (!e.hasAttribute('momentary')) e.on = !!v; } else e.value = v;
  });
}
/* plain words for a changed control */
function describe(e, v, part) {
  const lab = e.getAttribute('label') || e.textContent.trim() || e.tagName.slice(7).toLowerCase();
  if (e.tagName === 'KERNEL-TOGGLE') return [lab, v ? 'on' : 'off'];
  if (e.tagName === 'KERNEL-SEGMENTED') return [part, (e.getAttribute('options') || '').split('|')[+v] ?? v];
  const opts = e.getAttribute('options'); if (opts) return [lab, opts.split('|')[+v] ?? v];
  const d = +(e.getAttribute('decimals') ?? (String(e.getAttribute('step') || '1').split('.')[1]?.length || 0));
  return [lab, (+v).toFixed(Math.min(3, d)) + (e.getAttribute('unit') || '')];
}
function changes() {
  const m = curMap, out = [];
  for (const n of m.nodes) mapEls(n[1]).forEach((e, i) => {
    if (!SETTING.has(e.tagName) || (e.tagName === 'KERNEL-TOGGLE' && e.hasAttribute('momentary'))) return;
    const a = mapDefaults[m.key]?.[n[1]]?.[i], b = e.tagName === 'KERNEL-TOGGLE' ? e.on : e.value;
    if (a === undefined || String(a) === String(b)) return;
    const [lab, from] = describe(e, a, n[2]), [, to] = describe(e, b, n[2]);
    out.push(`${lab} ${from} → ${to}`);
  });
  return out;
}
const L = { on: false, ab: 1, src: null, a: null, b: null, anA: null, anB: null, bus: null, sum: null };
const aWeight = f => { const f2 = f * f, ra = 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); return ra * ra * 1.585; };
function bands(an) {
  const f = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(f);
  const hz = AC.sampleRate / 2 / f.length, e = [0, 0, 0, 0];
  /* the overall level is A-weighted, so it follows how loud it sounds rather than how much bass energy there is */
  f.forEach((db, i) => { const p = Math.pow(10, db / 10), fr = i * hz; e[fr < 250 ? 0 : fr < 4000 ? 1 : 2] += p; if (fr > 10) e[3] += p * aWeight(fr); });
  return e.map(x => 10 * Math.log10(x + 1e-12));
}
function listenStop() {
  try { L.src?.stop?.(); } catch {} try { L.src?.disconnect(); } catch {}
  try { L.bus?.disconnect(); } catch {}
  L.on = false; L.src = null; clearInterval(L.timer);
  const p = $('ls-play'); if (p) p.on = false;
  if ($('ls-meter')) $('ls-meter').value = -60;
}
/* Real build: the test sound as rendered through the branch's actual plugin by Apply to app */
async function realStart(shelfSrc) {
  try { shelfSrc.disconnect?.(); } catch {}
  const m = curMap, rb = realBuild(m.key), pick = +$('ls-shelf').value;
  if (!rb || pick >= SHELF.length) { toast(rb ? 'The real build has renders of the four test sounds only' : 'No real build yet'); $('ls-play').on = false; return; }
  let buf;
  try { buf = await AC.decodeAudioData(await (await fetch(`renders/${encodeURIComponent(rb.id)}/${SHELF[pick][0]}.wav`)).arrayBuffer()); }
  catch { toast('That test sound has no render from the real build'); $('ls-play').on = false; return; }
  const src = AC.createBufferSource(), an = AC.createAnalyser(), g = AC.createGain(); an.fftSize = 4096;
  src.buffer = buf; src.loop = $('ls-loop').on; src.connect(g).connect(master); g.connect(an);
  src.onended = () => { if (L.src === src) listenStop(); };
  Object.assign(L, { on: true, src, bus: g, a: null, b: null, gA: AC.createGain(), gB: AC.createGain(), anA: an, anB: an, hist: [] });
  src.start(); $('ls-play').on = true; L.timer = setInterval(listenTick, 120); listenSummary();
}
async function listenStart() {
  const m = curMap; if (!m?.audio) return;
  listenStop();
  if (AC.state === 'suspended') await AC.resume();
  const pick = $('ls-shelf').value;
  let src;
  try {
    if (pick === SHELF.length + 1) {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('mic');
      L.stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      src = AC.createMediaStreamSource(L.stream);
    } else {
      const buf = pick === SHELF.length ? L.fileBuf : await shelfBuf(SHELF[pick][0]);
      if (!buf) { $('ls-file').click(); return; }
      src = AC.createBufferSource(); src.buffer = buf; src.loop = $('ls-loop').on;
      src.onended = () => { if (L.src === src) listenStop(); };
    }
  } catch (err) {
    toast(pick === SHELF.length + 1 ? 'The microphone is not available here' : 'Could not load that test sound');
    $('ls-play').on = false; return;
  }
  if (L.ab === 2) return realStart(src);
  const bus = AC.createGain(); src.connect(bus);
  const a = buildChain(m.audio.chain, bus), b = buildChain(m.audio.chain, bus);
  a.update(defV()); b.update(liveV);
  const gA = AC.createGain(), gB = AC.createGain(), anA = AC.createAnalyser(), anB = AC.createAnalyser();
  [anA, anB].forEach(x => { x.fftSize = 4096; x.smoothingTimeConstant = .85; });
  a.out.connect(anA); b.out.connect(anB); a.out.connect(gA).connect(master); b.out.connect(gB).connect(master);
  gA.gain.value = L.ab === 0 ? 1 : 0; gB.gain.value = L.ab === 1 ? 1 : 0;
  Object.assign(L, { on: true, src, bus, a, b, gA, gB, anA, anB, hist: [] });
  src.start?.();
  $('ls-play').on = true;
  L.timer = setInterval(listenTick, 120);
}
function listenAB(v) {
  const wasReal = L.ab === 2; L.ab = v;
  if (!L.on) return;
  if (wasReal || v === 2) { listenStart(); return; }   /* the real build plays its own render, so restart */
  const t = AC.currentTime;
  L.gA.gain.setTargetAtTime(v === 0 ? 1 : 0, t, .015); L.gB.gain.setTargetAtTime(v === 1 ? 1 : 0, t, .015);
}
function listenTick() {
  if (!L.on) return;
  const an = L.ab === 0 ? L.anA : L.anB, buf = new Float32Array(an.fftSize); an.getFloatTimeDomainData(buf);
  let pk = 0; for (const x of buf) pk = Math.max(pk, Math.abs(x));
  $('ls-meter').value = Math.max(-60, 20 * Math.log10(pk || 1e-6));
  const A = bands(L.anA), B = bands(L.anB);
  if (A[3] > -90) { L.hist.push(B.map((x, i) => x - A[i])); if (L.hist.length > 25) L.hist.shift(); }
  if (++L.n % 4 === 0 || !L.n) listenSummary();
}
L.n = 0;
function listenSummary() {
  const m = curMap; if (!m?.audio) return;
  const ch = changes(), el = $('ls-sum');
  let txt;
  const rb = L.ab === 2 && realBuild(m.key);
  if (rb) { el.textContent = `Playing the real build: ${rb.title || 'your change'}. ${rb.summary || ''} This is the actual ${m.name} code from Apply to app, rendered at its default settings${rb.state === 'merged' ? ' (now merged)' : ', not merged yet'}.`; return; }
  if (!ch.length) txt = 'Your experiment matches the app now. Turn something on the map above and switch between the two to hear what it does.';
  else {
    txt = 'You changed: ' + ch.slice(0, 6).join(', ') + (ch.length > 6 ? `, and ${ch.length - 6} more` : '') + '.';
    if (L.on && L.hist.length > 3) {
      const avg = [0, 1, 2, 3].map(i => L.hist.reduce((s, h) => s + h[i], 0) / L.hist.length), lv = avg[3], words = [];
      words.push(Math.abs(lv) < 1 ? 'about the same level' : `about ${Math.abs(lv).toFixed(0)} dB ${lv > 0 ? 'louder' : 'quieter'}`);
      const lo = avg[0] - lv, hi = avg[2] - lv;
      if (lo > 1.5) words.push('more low end'); else if (lo < -1.5) words.push('less low end');
      if (hi > 1.5) words.push('brighter'); else if (hi < -1.5) words.push('darker');
      txt += ` Compared with the app now, your experiment sounds ${words.join(', ')}.`;
    } else if (!L.on) txt += ' Press Play to hear it.';
  }
  if (m.audio.skip?.length) txt += ` The preview leaves out ${m.audio.skip.join(', ')}.`;
  el.textContent = txt;
}
function listenChanged() { if (L.on && L.b) L.b.update(liveV); if (curMap) mapTweaks[curMap.key] = snapVals(curMap); listenSummary(); }
['input', 'change'].forEach(ev => $('mv-canvas').addEventListener(ev, () => curMap && listenChanged()));
$('mv-canvas').addEventListener('press', e => { pressed.add(e.target); listenChanged(); });
$('mv-canvas').addEventListener('release', e => { pressed.delete(e.target); listenChanged(); });
$('ls-play').addEventListener('change', e => { if (e.detail.on) listenStart(); else listenStop(); });
$('ls-shelf').addEventListener('change', () => { if (+$('ls-shelf').value === SHELF.length && !L.fileBuf) { $('ls-file').click(); return; } if (L.on) listenStart(); });
$('ls-ab').addEventListener('change', e => { const v = +$('ls-ab').value; if (v === 2 && !realBuild(curMap?.key)) { $('ls-ab').value = L.ab; toast('No real build yet. Use Apply to app: once Claude has built your change, you can hear the real plugin here'); return; } listenAB(v); });
$('ls-loop').addEventListener('change', e => { if (L.src && 'loop' in L.src) L.src.loop = e.detail.on; });
$('ls-reset').addEventListener('click', () => { if (!curMap) return; applyVals(mapDefaults[curMap.key]); delete mapTweaks[curMap.key]; listenChanged(); toast('Back to the app now'); });
$('ls-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { L.fileBuf = await AC.decodeAudioData(await f.arrayBuffer()); $('ls-shelf').value = SHELF.length; $('ls-filename').textContent = f.name; listenStart(); }
  catch { toast('Could not read that file'); }
});
/* called by openMap once the map's kernels are on screen */
function listenOpen(m) {
  listenStop();
  $('listen').hidden = !m.audio;
  if (!m.audio) return;
  mapDefaults[m.key] ??= snapVals(m);
  applyVals(mapTweaks[m.key]);
  $('ls-ab').value = L.ab = 1;
  listenSummary();
}
