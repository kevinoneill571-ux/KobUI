/* KobUI Patch Bench: patch code (trial, docs/DECISIONS.md D2 and D8).
   One of the bench's plain scripts, loaded last by patch.html. It turns the code modules on the bench into one short program,
   shows it in the Patch code panel, runs it (the code is what plays), and exports it as a standalone HTML page.
   - codeCompile() writes the program from each code module's named params and the cables between them.
   - Turning a knob changes its number in the program and the running sound at once (kob.set); nothing restarts.
   - Any other change (a module, a cable, a choice such as the wave) writes a different program, which is run again from the start.
   - Each run gets its own AudioContext, so stopping or re-running closes everything the last run made.
   Only text this file writes is ever run: params are checked against their module's list or range before they reach the code. */

/* ---------- params ---------- */
const codeNum = (s, v) => { v = +v; return Number.isFinite(v) ? Math.min(s.max, Math.max(s.min, v)) : s.def; };
function codeClean(t, p = {}) {
  const out = {};
  for (const [k, s] of Object.entries(t.params)) out[k] = s.options ? (s.options.includes(p?.[k]) ? p[k] : s.def) : codeNum(s, p?.[k] ?? s.def);
  return out;
}
/* called from a code module's setup when it lands on the bench: show its params and listen to its kernels */
function codeSetup(m) {
  const t = T[m.item.type];
  m.params = codeClean(t, m.item.params);
  m.root.querySelectorAll('[data-p]').forEach(el => {
    const k = el.dataset.p, s = t.params[k];
    if (s.options) el.setAttribute('value', s.options.indexOf(m.params[k])); else el.value = m.params[k];
    el.addEventListener('input', () => { if (!s.options) { m.params[k] = codeNum(s, el.value); codeKnob(m, k); } });
    el.addEventListener('change', e => {
      if (s.options) m.params[k] = s.options[e.detail?.value ?? el.value] ?? s.def;
      else { m.params[k] = codeNum(s, el.value); codeKnob(m, k); }
    });   // the canvas hears this change next and saves, which recompiles
  });
}

/* ---------- compiler: the bench's code modules → one program ---------- */
const codeFmt = v => String(Math.round(v * 1e4) / 1e4);
function codeCompile() {
  const list = [...mods.values()].filter(m => T[m.item.type].code).sort((a, b) => a.id - b.id);
  const names = new Map(), count = {}, marks = {};
  list.forEach(m => { const p = T[m.item.type].prefix; count[p] = (count[p] || 0) + 1; names.set(m.id, p + count[p]); });
  let text = '';
  const add = (s = '') => { text += s + '\n'; };
  add('// Your patch, written as code. This is what plays.');
  add('// audio is the Web Audio context; kob is KobUI\'s small helper (kob.js).');
  for (const m of list) {
    const t = T[m.item.type], v = names.get(m.id), p = m.params;
    const opts = Object.entries(t.params).filter(([, s]) => s.options).map(([k, s]) => `${s.opt}: '${p[k]}'`);
    add();
    add(`// ${t.name} ${v.replace(/\D+/, '')}: ${t.note}`);
    add(`const ${v} = new ${t.node}(audio${opts.length ? `, { ${opts.join(', ')} }` : ''});`);
    for (const [k, s] of Object.entries(t.params)) {
      if (s.options) continue;
      const name = `${v}.${k}`, num = codeFmt(p[k]), pre = `kob.knob('${name}', ${v}.${s.param}, `;
      marks[name] = [text.length + pre.length, text.length + pre.length + num.length];
      add(`${pre}${num}, { min: ${s.min}, max: ${s.max}${s.unit ? `, unit: '${s.unit}'` : ''} });`);
    }
    if (t.start) add(`${v}.start();`);
  }
  if (list.length) {
    const wires = cables.filter(c => c.kind === 'audio' && names.has(c.from) && names.has(c.to));
    add();
    add('// Cables. Anything with no cable out goes to the speakers (kob.out).');
    for (const c of wires) add(`${names.get(c.from)}.connect(${names.get(c.to)});`);
    for (const m of list) if (T[m.item.type].aouts.length && !wires.some(c => c.from === m.id)) add(`${names.get(m.id)}.connect(kob.out);`);
  }
  // the program's shape with every knob number blanked out: if only numbers moved, the running program is still the right one
  let key = text;
  Object.values(marks).sort((a, b) => b[0] - a[0]).forEach(([a, b]) => { key = key.slice(0, a) + '#' + key.slice(b); });
  return { text, marks, key, names, count: list.length };
}

/* ---------- running it ---------- */
let codeOut = null, codeRun = null, codeErr = '', codeFlash = '', codeSeen = false;
function codeStart() {
  codeStop(true);
  if (!codeOut?.count) { codeRender(); return; }
  const ctx = new AudioContext(), kob = makeKob({ audio: ctx });
  try { new Function('audio', 'kob', codeOut.text)(ctx, kob); codeRun = { ctx, kob }; codeErr = ''; }
  catch (e) { ctx.close(); codeErr = String(e.message || e); }
  codeRender();
}
function codeStop(quiet) { if (codeRun) { codeRun.ctx.close(); codeRun = null; } if (!quiet) codeRender(); }
/* the bench changed (called by save and load): rewrite the program, and run it again if its shape changed */
function codeChanged() {
  const c = codeCompile(), reshaped = !codeOut || c.key !== codeOut.key;
  codeOut = c;
  if (reshaped && codeRun) codeStart();
  if (c.count && !codeSeen) { codeSeen = true; $('pc').hidden = false; }
  codeRender();
}
/* a knob moved: the same program, one number different */
function codeKnob(m, k) {
  codeOut = codeCompile();
  const name = `${codeOut.names.get(m.id)}.${k}`;
  codeRun?.kob.set(name, m.params[k]);
  codeFlash = name;
  codeRender();
}

/* ---------- the panel ---------- */
function codeHighlight(s) {
  return s.replace(/(\/\/[^\n]*)|('[^'\n]*')|\b(const|new|start|connect)\b|(\b\d+(?:\.\d+)?\b)|[&<>]/g, (x, c, str, kw, n) =>
    c ? `<span class="c">${esc(c)}</span>` : str ? `<span class="s">${esc(str)}</span>` : kw ? `<span class="k">${kw}</span>` : n ? `<span class="n">${n}</span>` : esc(x));
}
function codeRender() {
  const pre = $('pc-code'); if (!pre || !codeOut) return;
  const { text, marks } = codeOut;
  if (!codeOut.count) pre.innerHTML = `<span class="c">// Drag an Oscillator from Code modules (trial) onto the bench and its code appears here.</span>`;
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

/* ---------- export: the same program, kob.js and the knob kernel, in one HTML file that plays on its own ---------- */
async function codeExportHTML() {
  const get = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.text(); });
  const [knob, kobjs] = await Promise.all([get('components/kernel-knob.js'), get('bench/kob.js')]);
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

let ctx = null;
const play = document.getElementById('play'), controls = document.getElementById('controls');
document.getElementById('code').textContent = patch.toString();
play.addEventListener('click', () => {
  if (ctx) { ctx.close(); ctx = null; controls.textContent = ''; play.textContent = 'Play'; return; }
  ctx = new AudioContext();
  let kob;
  kob = makeKob({ audio: ctx, onKnob: (name, value, range) => {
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
