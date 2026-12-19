/* KobUI Patch Bench: patch code (docs/DECISIONS.md D2, D8 and D9).
   One of the bench's plain scripts, loaded last by patch.html. It turns the code modules on the bench into one short program,
   shows it in the Patch code panel, runs it (the code is what plays), and exports it as a standalone HTML page.
   - codeCompile() writes the program from each code module's named params and the cables between them: audio cables are
     connect() lines, event cables are calls with an exact time, an LFO's cable is a connect() into an AudioParam.
   - Turning a knob changes its number in the program and the running sound at once (kob.set); nothing restarts.
   - Any other change (a module, a cable, a choice such as the wave) writes a different program, which is run again from the start.
   - Each run gets its own AudioContext, so stopping or re-running closes everything the last run made.
   - Parts on the bench that are not code (Basic kernels) talk to the program through kob: they turn its knobs (kob.set), press its
     buttons (kob.fire), and hear what it does (kob.show, kob.watch).
   Only text this file writes is ever run: params are checked against their module's list or range before they reach the code. */

/* ---------- params ---------- */
const codeNum = (s, v) => { v = +v; return Number.isFinite(v) ? Math.min(s.max, Math.max(s.min, v)) : s.def; };
function codeClean(t, p = {}) {
  const out = {};
  for (const [k, s] of Object.entries(t.params)) {
    const v = p?.[k];
    out[k] = s.options ? (s.options.includes(v) ? v : s.def)
      : s.steps ? s.def.map((d, i) => Array.isArray(v) && i < v.length ? (v[i] ? 1 : 0) : d)
      : codeNum(s, v ?? s.def);
  }
  return out;
}
/* an older saved module (before D9: its type, plus a list of values) as a code module: its type, params and renamed sockets */
function codeFromOld(r) {
  const [type, t] = Object.entries(T).find(([k, t]) => t.code && t.old && (t.old.type || k) === r.type && !r.params) || [];
  if (!t || !Array.isArray(r.vals)) return null;
  let params = {};
  try { params = t.old.vals(r.vals.map(v => typeof v === 'boolean' ? +v : v)); } catch {}
  return { type, params, ports: t.old.ports || {} };
}
/* called from a code module's setup when it lands on the bench: show its params and listen to its kernels */
function codeSetup(m) {
  const t = T[m.item.type];
  m.params = codeClean(t, m.item.params);
  m.root.querySelectorAll('[data-p]').forEach(el => {
    const k = el.dataset.p, s = t.params[k];
    if (s.options) {
      el.setAttribute('value', s.options.indexOf(m.params[k]));
      el.addEventListener('change', e => { m.params[k] = s.options[e.detail?.value ?? el.value] ?? s.def; });   // the canvas hears this next and saves, which re-runs
    } else if (s.steps) {
      const i = +el.dataset.i;
      el.on = !!m.params[k][i];
      el.addEventListener('change', () => { m.params[k][i] = el.on ? 1 : 0; codeKnob(m, k, i); });
    } else {
      el.value = m.params[k];
      ['input', 'change'].forEach(ev => el.addEventListener(ev, () => { m.params[k] = codeNum(s, el.value); codeKnob(m, k); }));
    }
  });
}
/* a module that takes a dropped file keeps its bytes in memory (never saved: D4), and switches its choice to "your file" */
function codeFileDrop(m, k) {
  q(m, '.file').addEventListener('file', async e => {
    let buf;
    try { m.fileBytes = await e.detail.file.arrayBuffer(); buf = await AC.decodeAudioData(m.fileBytes.slice(0)); }
    catch { m.fileBytes = null; q(m, '.file').setAttribute('name', 'Could not read that file'); return; }
    m.fileBuf = buf; m.showSound?.(buf);
    const was = m.params[k];
    m.params[k] = 'your file';
    const seg = m.root.querySelector(`kernel-segmented[data-p="${k}"]`);
    seg?.setAttribute('value', T[m.item.type].params[k].options.indexOf('your file'));
    save();
    if (codeRun && was === 'your file') codeStart();   // the same program, but its sound changed: play it again from the start
  });
}
/* the built-in drum loop (engine.js) as the bytes of a WAV file, so patch code asks for it by name like any recording */
let codeLoopWav = null;
function codeWav(buf) {
  const d = buf.getChannelData(0), out = new DataView(new ArrayBuffer(44 + d.length * 2));
  const str = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) out.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, d[i])) * 32767), true);
  return out.buffer;
}

/* ---------- compiler: the bench's code modules → one program ---------- */
const codeFmt = v => String(Math.round(v * 1e4) / 1e4);
const codeMark = (name, num) => `\u0001${name}\u0002${num}\u0003`;
const codeRange = s => `{ min: ${s.min}, max: ${s.max}${s.unit ? `, unit: '${s.unit}'` : ''} }`;
const codeBox = (s, v, k) => s.name ? s.name(v) : v + cap(k);
const isCodeMod = id => !!T[mods.get(id)?.item.type]?.code;
function codeCompile() {
  const list = [...mods.values()].filter(m => T[m.item.type].code).sort((a, b) => a.id - b.id);
  const names = new Map(), nums = new Map(), count = {}, byName = {};
  list.forEach(m => { const p = T[m.item.type].prefix; count[p] = (count[p] || 0) + 1; names.set(m.id, p + count[p]); nums.set(m.id, count[p]); byName[p + count[p]] = m.id; });
  const ctl = cables.filter(c => !c.kind && mods.has(c.from) && mods.has(c.to));
  const label = (id, port) => { const m = mods.get(id), t = T[m.item.type]; return `${t.code ? `${t.name} ${nums.get(id)}` : m.item.name} ${port}`; };
  const helpers = new Set(), late = [], body = [];
  for (const m of list) {
    const t = T[m.item.type], v = names.get(m.id), p = m.params;
    const outCables = port => ctl.filter(c => c.from === m.id && c.fp === port);
    const x = {
      n: nums.get(m.id),
      p: k => p[k],
      knob: k => { const s = t.params[k]; return `kob.knob('${v}.${k}', ${s.at(v)}, ${codeMark(`${v}.${k}`, codeFmt(p[k]))}, ${codeRange(s)});`; },
      value: (k, onSet) => {
        const s = t.params[k], call = `kob.value('${v}.${k}', ${codeMark(`${v}.${k}`, codeFmt(p[k]))}, ${codeRange(s)}${onSet ? ', ' + [].concat(onSet).join('\n') : ''});`;
        return s.bare ? call : `const ${codeBox(s, v, k)} = ${call}`;
      },
      steps: k => `const ${v} = kob.steps('${v}.${k}', [${p[k].map((b, i) => codeMark(`${v}.${k}.${i}`, b)).join(', ')}]);`,
      has: port => outCables(port).length > 0,
      wanted: port => ctl.some(c => c.to === m.id && c.tp === port),
      helper: name => { helpers.add(name); return null; },
      late: lines => late.push('', ...lines),
      /* the lines an event out writes where it happens: a call to each module it is cabled to, at time */
      emit: (port, { velocity = 'velocity', value, shown } = {}) => {
        const out = [], val = value ?? velocity; let toBench = false;
        for (const c of outCables(port)) {
          const tt = T[mods.get(c.to).item.type];
          if (!tt.code) { toBench = true; continue; }
          const tv = names.get(c.to), note = `   // cable: ${label(m.id, port)} → ${label(c.to, c.tp)}`;
          if (tt.events[c.tp]) { out.push(`  ${tv}${tt.events[c.tp]}(time, ${velocity}, length);${note}`); continue; }
          const s = tt.params[c.tp]; if (!s || !(s.at || s.box)) continue;
          const to = `${s.min} + ${c.inv ? `(1 - ${val})` : val} * ${codeFmt(s.max - s.min)}`;
          out.push(s.at ? `  ${s.at(tv)}.setValueAtTime(${to}, time);${note}` : `  kob.set('${tv}.${c.tp}', ${to}, time);${note}`);
        }
        if (toBench && !shown) out.unshift(`  kob.show('${v}.${port}', ${val}, time);   // for the parts cabled to it on the bench`);
        return out;
      },
    };
    const lines = t.lines(v, x).flat().filter(l => typeof l === 'string');
    for (const [port, fn] of Object.entries(t.events)) {
      const always = t.always?.includes(port), bench = ctl.some(c => c.to === m.id && c.tp === port && !isCodeMod(c.from));
      if (always || bench) lines.push(`kob.on('${v}.${port}', ${v}${fn});${' '.repeat(Math.max(1, 30 - v.length - port.length - fn.length))}// ${always ? 'its button on the bench' : 'a part on the bench'} can call it too`);
    }
    const note = typeof t.note === 'function' ? t.note(p.kind) : t.note;
    body.push('', `// ${t.name} ${nums.get(m.id)}: ${note}`, ...lines);
  }
  let text = '';
  const add = (...ls) => ls.forEach(l => { text += l + '\n'; });
  add('// Your patch, written as code. This is what plays.', '// audio is the Web Audio context; kob is KobUI\'s small helper (kob.js).');
  if (list.length) {
    add(...body);
    const out = (id) => { const t = T[mods.get(id).item.type], v = names.get(id); return t.audioOut ? t.audioOut(v) : v; };
    const into = (id, port) => { const t = T[mods.get(id).item.type], v = names.get(id); return t.audioIn ? t.audioIn(v, port) : v; };
    const wires = cables.filter(c => c.kind === 'audio' && names.has(c.from) && names.has(c.to));
    const loose = list.filter(m => T[m.item.type].aouts.length && !wires.some(c => c.from === m.id));
    if (wires.length || loose.length) {
      add('', '// Audio cables. Anything with no cable out goes to the speakers (kob.out).');
      for (const c of wires) add(`${out(c.from)}.connect(${into(c.to, c.tp)});`);
      for (const m of loose) add(`${out(m.id)}.connect(kob.out);`);
    }
    // signals (an LFO into a knob), and what the screen watches (a level, an LFO's wave) for the parts cabled to them on the bench
    const sig = [];
    for (const m of list) {
      const t = T[m.item.type], v = names.get(m.id);
      for (const [port, kind] of Object.entries(t.cOuts)) {
        const cs = ctl.filter(c => c.from === m.id && c.fp === port);
        if (kind === 'signal') for (const c of cs.filter(c => isCodeMod(c.to))) {
          const s = T[mods.get(c.to).item.type].params[c.tp]; if (!s?.at) continue;
          const g = codeFmt((s.max - s.min) / 2 * (c.inv ? -1 : 1));
          sig.push(`${t.signal[port](v)}.connect(new GainNode(audio, { gain: ${g} })).connect(${s.at(names.get(c.to))});   // cable: ${label(m.id, port)} → ${label(c.to, c.tp)} (${g} each way at full depth)`);
        }
        if (kind !== 'event' && cs.some(c => !isCodeMod(c.to)))
          sig.push(`kob.watch('${v}.${port}', ${t.watchAt?.[port]?.(v) ?? (kind === 'signal' ? t.signal[port](v) : out(m.id))});   // for the parts cabled to it on the bench`);
      }
    }
    if (sig.length) add('', '// Control cables that move knobs smoothly, and what the screen watches.', ...sig);
    if (late.length) add('', '// Clocks. Each one calls the control cables above at the exact time of every step.', ...late.slice(1));
    if (helpers.size) add('', '// Helpers: small functions the modules above use.', ...[...helpers].flatMap(h => ['', ...CODE_HELPERS[h]]).slice(1));
  }
  // take the marks out: their places are where each knob's number sits in the text
  const marks = {};
  let clean = '', at = 0;
  for (const mt of text.matchAll(/\u0001([^\u0002]*)\u0002([^\u0003]*)\u0003/g)) {
    clean += text.slice(at, mt.index);
    marks[mt[1]] = [clean.length, clean.length + mt[2].length];
    clean += mt[2]; at = mt.index + mt[0].length;
  }
  text = clean + text.slice(at);
  // the program's shape with every knob number blanked out: if only numbers moved, the running program is still the right one
  let key = text;
  Object.values(marks).sort((a, b) => b[0] - a[0]).forEach(([a, b]) => { key = key.slice(0, a) + '#' + key.slice(b); });
  return { text, marks, key, names, byName, count: list.length };
}
/* why a control cable between two code modules cannot be written as code (or '' when it can) */
function codeCableWhy(from, fp, to, tp, kind) {
  if (kind === 'audio') return '';
  const a = T[mods.get(from)?.item.type], b = T[mods.get(to)?.item.type];
  if (!a?.code || !b?.code) return '';
  const out = a.cOuts[fp], s = b.params[tp];
  if (out === 'watch') return `${fp === 'gr' ? 'Gain reduction' : 'Level'} goes only to parts on the bench, not into the patch code (yet)`;
  if (out === 'signal' && !s?.at) return b.events[tp] ? 'An LFO moves knobs; it cannot press a module\'s button' : 'An LFO can only move a knob that changes the sound smoothly (not this one, yet)';
  if (out === 'event' && b.events[tp]) {   // a call that leads back to where it came from would never end
    const seen = new Set(), stack = [to];
    while (stack.length) {
      const id = stack.pop(); if (id === from) return 'That cable would make a loop of calls that never ends';
      if (seen.has(id)) continue; seen.add(id);
      for (const c of cables) if (!c.kind && c.from === id && T[mods.get(id)?.item.type]?.cOuts?.[c.fp] === 'event' && T[mods.get(c.to)?.item.type]?.events?.[c.tp]) stack.push(c.to);
    }
  }
  return '';
}

/* ---------- running it ---------- */
let codeOut = null, codeRun = null, codeErr = '', codeFlash = '', codeSeen = false;
const codeByteCache = {};
const codeShelf = k => codeByteCache[k] ||= fetch(`samples/${k}.wav`).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); });
/* the recordings a run can ask for by name (kob.sample): KobUI's test sounds, and any file dropped on a module */
function codeSounds() {
  const s = {};
  for (const [k] of SHELF) s[k] = () => codeShelf(k);
  s.drumloop = () => (codeLoopWav ||= codeWav(LOOP));
  for (const m of mods.values()) if (m.fileBytes && codeOut.names.has(m.id)) s[`${codeOut.names.get(m.id)}.file`] = m.fileBytes;
  return s;
}
function codeStart() {
  codeStop(true);
  if (!codeOut?.count) { codeRender(); return; }
  const ctx = new AudioContext(), run = { ctx, watches: [], byName: codeOut.byName };
  run.kob = makeKob({ audio: ctx, sounds: codeSounds(),
    onShow: (name, value, time) => setTimeout(() => { if (codeRun === run) codeShow(name, value); }, Math.max(0, (time - ctx.currentTime) * 1000)),
    onWatch: (name, node) => {
      const an = new AnalyserNode(ctx, { fftSize: 512 });
      node.connect(an).connect(new GainNode(ctx, { gain: 0 })).connect(ctx.destination);   // silent: only so the analyser keeps running
      run.watches.push({ name, node, an });
    } });
  try { new Function('audio', 'kob', codeOut.text)(ctx, run.kob); codeRun = run; codeErr = ''; }
  catch (e) { run.kob.stop(); ctx.close(); codeErr = String(e.message || e); }
  codeRender();
}
function codeStop(quiet) {
  if (codeRun) { codeRun.kob.stop(); codeRun.ctx.close(); codeRun = null; }
  document.querySelectorAll('.cm-steps kernel-toggle.cur').forEach(t => t.classList.remove('cur'));
  if (!quiet) codeRender();
}
/* the program said something happens now (kob.show): light a sequencer's step, and pass it on to the parts cabled to it */
function codeShow(name, value) {
  const [v, port] = name.split('.'), m = mods.get(codeRun?.byName[v]); if (!m) return;
  if (m.item.type === 'seq' && port === 'step') qa(m, '.cm-steps kernel-toggle').forEach((t, i) => t.classList.toggle('cur', i === Math.round(value * 7)));
  if (cables.some(c => !c.kind && c.from === m.id && c.fp === port && !isCodeMod(c.to))) port === 'gate' ? pulse(m, port, value) : send(m, { [port]: value });
}
/* every frame: read what the program lets the screen watch (kob.watch), for the parts cabled to it */
function codeTick() {
  if (!codeRun) return;
  for (const w of codeRun.watches) {
    const [v, port] = w.name.split('.'), m = mods.get(codeRun.byName[v]); if (!m) continue;
    let n;
    if (port === 'gr') n = clamp01(-w.node.reduction / 20);
    else if (port === 'wave') { w.an.getFloatTimeDomainData(scratch); n = clamp01(.5 + .5 * scratch[scratch.length - 1]); }
    else n = levelOf(w.an);
    send(m, { [port]: n });
  }
}
/* the bench changed (called by save and load): rewrite the program, and run it again if its shape changed */
function codeChanged() {
  const c = codeCompile(), reshaped = !codeOut || c.key !== codeOut.key;
  codeOut = c;
  if (reshaped && codeRun) codeStart();
  if (c.count && !codeSeen) { codeSeen = true; $('pc').hidden = false; }
  codeRender();
}
/* a knob (or a step) moved: the same program, one number different */
function codeKnob(m, k, i, quiet) {
  codeOut = codeCompile();
  const name = `${codeOut.names.get(m.id)}.${k}`;
  codeRun?.kob.set(name, m.params[k]);
  if (!quiet) codeFlash = i === undefined ? name : `${name}.${i}`;
  codeRender();
}
/* a part on the bench, cabled into a code module, moved: press its button, or turn its knob */
function codeWrite(m, port, n) {
  const t = T[m.item.type];
  if (t.events[port]) {
    const was = (m.prev[port] ?? 0) > .05, is = n > .05; m.prev[port] = n;
    if (is && !was) codeFire(m, port, Math.max(.2, n), 0);
    else if (!is && was && t.releases?.includes(port)) codeFire(m, port, 0, 0);
    return;
  }
  const s = t.params[port]; if (!s || !(s.at || s.box)) return;
  m.params[port] = codeNum(s, s.min + n * (s.max - s.min));
  const el = m.root.querySelector(`kernel-knob[data-p="${port}"]`); if (el) el.value = m.params[port];
  codeKnob(m, port, undefined, true);
}
function codeFire(m, port, ...args) { codeRun?.kob.fire(`${codeOut.names.get(m.id)}.${port}`, ...args); }
/* a module's own button (a drum's Play pad): starts the patch if it is not playing, then presses */
function codePlay(m, port, velocity, length, release) {
  if (!codeRun && !release) { codeOut = codeCompile(); codeStart(); }
  codeFire(m, port, velocity, length);
}

/* ---------- the panel ---------- */
function codeHighlight(s) {
  return s.replace(/(\/\/[^\n]*)|('[^'\n]*')|\b(const|let|new|function|if|return|for|start|connect)\b|(\b\d+(?:\.\d+)?\b)|[&<>]/g, (x, c, str, kw, n) =>
    c ? `<span class="c">${esc(c)}</span>` : str ? `<span class="s">${esc(str)}</span>` : kw ? `<span class="k">${kw}</span>` : n ? `<span class="n">${n}</span>` : esc(x));
}
function codeRender() {
  const pre = $('pc-code'); if (!pre || !codeOut) return;
  const { text, marks } = codeOut;
  if (!codeOut.count) pre.innerHTML = `<span class="c">// Drag a module from Sound, Control or Effects onto the bench and its code appears here.</span>`;
  else {
    let html = '', at = 0;
    for (const [name, [a, b]] of Object.entries(marks).sort((x, y) => x[1][0] - y[1][0])) {
      html += codeHighlight(text.slice(at, a)) + `<mark data-k="${name}" title="${name}: turn its knob on the bench">${text.slice(a, b)}</mark>`;
      at = b;
    }
    pre.innerHTML = html + codeHighlight(text.slice(at));
  }
  if (codeFlash) { const el = pre.querySelector(`mark[data-k="${codeFlash}"]`); if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); } codeFlash = ''; }
  $('pc-play').textContent = codeRun ? '■ Stop' : '▶ Play';
  $('pc-play').classList.toggle('on', !!codeRun);
  $('pc-play').disabled = !codeOut.count;
  $('pc-export').disabled = !codeOut.count;
  $('pc-err').hidden = !codeErr;
  $('pc-err').textContent = codeErr ? `The code stopped with an error: ${codeErr}` : '';
}
$('pc-play').addEventListener('click', () => { if (codeRun) codeStop(); else { codeOut = codeCompile(); codeStart(); } });
$('pc-close').addEventListener('click', () => { $('pc').hidden = true; });
$('code-btn').addEventListener('click', () => { $('pc').hidden = !$('pc').hidden; if (!$('pc').hidden) { codeOut = codeCompile(); codeRender(); } });

/* ---------- export: the same program, kob.js, the knob kernel and the recordings it plays, in one HTML file that plays on its own ---------- */
const codeBase64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
async function codeExportHTML() {
  const get = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.text(); });
  const [knob, kobjs] = await Promise.all([get('components/kernel-knob.js'), get('bench/kob.js')]);
  const have = codeSounds(), sounds = {};
  for (const [, name] of codeOut.text.matchAll(/kob\.sample\('([^']+)'\)/g)) if (have[name]) sounds[name] = codeBase64(await (typeof have[name] === 'function' ? have[name]() : have[name]));
  const safe = s => s.replace(/<\/script/gi, '<\\/script');
  const title = esc(cur?.name || 'KobUI patch');
  const body = codeOut.text.trimEnd().split('\n').map(l => '  ' + l).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>body{margin:0;padding:24px;background:#121417;color:#e6eaee;font:15px/1.5 system-ui,sans-serif}
button{font:600 15px system-ui,sans-serif;color:#e6eaee;background:#181a1e;border:1px solid #2a2e35;border-radius:6px;padding:8px 16px;cursor:pointer}
#controls{display:flex;flex-wrap:wrap;gap:28px;margin-top:20px}kernel-knob{--size:80px;width:120px}
pre{background:#181a1e;border:1px solid #2a2e35;border-radius:6px;padding:12px;overflow:auto;font:12.5px/1.5 ui-monospace,Menlo,monospace}</style>
</head><body>
<h1>${title}</h1>
<p>A patch made on the KobUI Patch Bench. Press Play; the knobs appear once it runs. The code below is everything that plays.</p>
<button id="play">Play</button>
<div id="controls"></div>
<pre id="code"></pre>
<script>${safe(knob)}</script>
<script>${safe(kobjs)}</script>
<script>
// The patch. It is the same code the bench ran.
function patch(audio, kob) {
${safe(body)}
}

// The recordings the patch plays (kob.sample), as base64 text.
const SOUNDS = ${JSON.stringify(sounds)};
const sounds = Object.fromEntries(Object.entries(SOUNDS).map(([name, text]) => [name, () => Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer]));

let ctx = null, kob = null;
const play = document.getElementById('play'), controls = document.getElementById('controls');
document.getElementById('code').textContent = patch.toString();
play.addEventListener('click', () => {
  if (ctx) { kob.stop(); ctx.close(); ctx = null; controls.textContent = ''; play.textContent = 'Play'; return; }
  ctx = new AudioContext();
  kob = makeKob({ audio: ctx, sounds, onKnob: (name, value, range) => {
    const k = document.createElement('kernel-knob');
    k.setAttribute('label', name); k.setAttribute('min', range.min); k.setAttribute('max', range.max);
    k.setAttribute('step', range.max - range.min > 50 ? 1 : 0.01); k.setAttribute('value', value);
    if (range.unit) k.setAttribute('unit', ' ' + range.unit);
    k.addEventListener('input', () => kob.set(name, k.value));
    controls.append(k);
  } });
  patch(ctx, kob);
  play.textContent = 'Stop';
});
</script>
</body></html>
`;
}
function codeSaveFile(filename, text) {
  if (nativeApp) { nativeApp.postMessage({ type: 'save', filename, text }); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/html' })); a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Patch exported as ' + filename);
}
$('pc-export').addEventListener('click', async () => {
  if (!codeOut?.count) return;
  try {
    const html = await codeExportHTML();
    codeSaveFile((cur?.name || 'patch').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.html', html);
  } catch { toast('Could not read the files the export needs'); }
});
codeOut = codeCompile(); codeRender();
