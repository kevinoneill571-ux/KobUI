/* KobUI Patch Bench: the bench itself: tray, modules on the canvas, signal flow, cables, dragging, selection, save and undo.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= registry + tray ================= */
const ITEMS = {};
const ports = t => { return `${(T[t].ains?.length || 0) + T[t].ins.length} in · ${(T[t].aouts?.length || 0) + T[t].outs.length} out`; };
Object.entries(T).forEach(([k, t]) => ITEMS['t:' + k] = { type: k, name: t.name, html: t.html });
PRESETS.forEach(p => p.parts.forEach((it, i) => ITEMS[`p:${p.key}:${i}`] = { type: it.type, name: it.name, html: it.html, src: p.short }));
const chip = (key, label, sub, cls = '') => `<div class="chip ${cls}" tabindex="0" role="button" data-key="${key}">${label}<small>${sub}</small></div>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MAPS = window.KOB_MAPS || [];
const kernelCount = m => m.nodes.filter(n => n[3] && n[3] !== 'io').length;
$('tray').innerHTML =
  `<p class="tray-hd">App maps</p>` +
  ['Plugins', 'Apps'].map(g => `<details open><summary>${g}<small>${MAPS.filter(m => m.group === g).length} apps</small></summary><div class="apps">${
    MAPS.filter(m => m.group === g).map(m => `<button class="appbtn" data-map="${m.key}">${esc(m.name)}<small>${kernelCount(m)}</small></button>`).join('')}</div></details>`).join('') +
  `<p class="tray-hd">Kobs</p>` +
  PRESETS.map(p => `<details><summary>${p.name}<small>${p.parts.length} kernels</small></summary><p class="note">${p.note}. Drag the whole Kob, or single kernels.</p><div class="list">
    ${chip('pa:' + p.key, 'Whole Kob', p.parts.length + " kernels", 'all')}
    ${p.parts.map((it, i) => chip(`p:${p.key}:${i}`, it.name, ports(it.type))).join('')}</div></details>`).join('') +
  `<p class="tray-hd">Modules</p>` +
  [['sound', 'Sound', 'they write the patch code'], ['ctl', 'Control', 'they say when, and move knobs'], ['fx', 'Effects', 'square = audio']].map(([g, label, sub]) =>
    `<details><summary>${label} <small>${sub}</small></summary><div class="list">${Object.entries(T).filter(([, t]) => t.code && t.g === g).map(([k, t]) => chip('t:' + k, t.name, ports(k), 'code')).join('')}</div></details>`).join('') +
  `<details><summary>Basic kernels</summary><div class="list">${Object.entries(T).filter(([, t]) => t.g === 'basic').map(([k, t]) => chip('t:' + k, t.name + (k === 'lfo' ? ' (helper)' : ''), ports(k))).join('')}</div></details>`;

/* ================= modules ================= */
const PORT_COL = { sent: '#e8a33d', state: '#c792ea', play: '#63e463', value: '#e8a33d', x: '#e8a33d', y: '#4f8fd6', on: '#d3ebf1', gate: '#e5203a', pick: '#c792ea', picked: '#c792ea', confirm: '#e5203a', hit: '#f5c400', loaded: '#e5203a', position: '#63e463', wave: '#63e463', level: '#52b56e', amount: '#e5c049', target: '#d9ac45', rate: '#63e463', bpm: '#63e463', run: '#d3ebf1', step: '#c792ea', clock: '#e5203a', reset: '#e5203a', trigger: '#e5203a', tune: '#4f8fd6', decay: '#4f8fd6', note: '#e8a33d', cutoff: '#4f8fd6', start: '#63e463', volume: '#52b56e', res: '#4f8fd6', drive: '#e8a33d', tone: '#4f8fd6', time: '#e8a33d', feedback: '#c792ea', mix: '#52b56e', size: '#c792ea', thresh: '#e5c049', gr: '#e5c049', gain: '#52b56e', tempo: '#63e463', pitch: '#e8a33d', resonance: '#4f8fd6', threshold: '#e5c049', ratio: '#e5c049', makeup: '#52b56e', release: '#4f8fd6', depth: '#63e463', ch1: '#52b56e', ch2: '#52b56e', ch3: '#52b56e', ch4: '#52b56e' };
const AUD_COL = '#7fd4ff';
const canvas = $('canvas'), stage = $('stage'), wires = $('wires');
const mods = new Map(); let cables = [], nextId = 1, selMod = null, selCable = null, zTop = 2;
const undoStack = [];
const KEY = 'kernel-patch-bench-v2';
// Every control whose value a saved patch keeps. A new kernel with a value to keep goes in this list.
const VAL_TAGS = 'kernel-knob,kernel-fader,kernel-field,kernel-toggle,kernel-segmented,kernel-xypad,kernel-quantize,kernel-taptempo,kernel-waveform[editable],kernel-waveform[crop]';
const getVals = m => qa(m, VAL_TAGS).map(e => e.tagName === 'KERNEL-XYPAD' ? [e.x, e.y] : e.tagName === 'KERNEL-TOGGLE' ? (e.hasAttribute('momentary') ? 0 : +e.on) : e.value);
const setVals = (m, vals) => qa(m, VAL_TAGS).forEach((e, i) => {
  const v = vals?.[i]; if (v === undefined || v === null) return;
  if (e.tagName === 'KERNEL-XYPAD') { e.x = v[0]; e.y = v[1]; } else if (e.tagName === 'KERNEL-TOGGLE') { if (!e.hasAttribute('momentary')) e.on = !!v; } else e.value = v;
});
function portsHTML(id, list = [], dir, aud = false) {
  return list.map(p => `<span class="port ${dir}${aud ? ' aud' : ''}" data-mod="${id}" data-port="${p}" data-dir="${dir}" data-kind="${aud ? 'audio' : 'ctl'}" style="--c:${aud ? AUD_COL : PORT_COL[p] || '#aaa'}" title="${aud ? 'audio ' : ''}${p} ${dir}"><i></i>${p}</span>`).join('');
}
function addMod(item, x, y, { id = nextId++, vals } = {}) {
  const t = T[item.type]; if (!t) return;
  nextId = Math.max(nextId, id + 1);
  const el = document.createElement('div');
  el.className = 'mod' + (t.code ? ' code' : ''); el.dataset.id = id;
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.zIndex = ++zTop;
  el.innerHTML = `<div class="hd"><span>${esc(item.name)}${item.src ? `<small>${esc(item.src)}</small>` : ''}</span><button class="cbtn" title="Show the code (or Option-click a control)" aria-label="Show the code of ${esc(item.name)}">&lt;/&gt;</button><button aria-label="Remove ${esc(item.name)}">×</button></div>
<div class="bd"><div class="ins">${portsHTML(id, t.ains, 'in', true)}${portsHTML(id, t.ins, 'in')}</div><div class="part">${item.html}</div><div class="outs">${portsHTML(id, t.aouts, 'out', true)}${portsHTML(id, t.outs, 'out')}</div></div>`;
  canvas.append(el);
  const root = el.querySelector('.part'), part = root.firstElementChild;
  const m = { id, item, el, root, part, out: {}, prev: {} };
  mods.set(id, m);
  t.init?.(part);
  t.setup?.(m);
  (t.listen || []).forEach(ev => part.addEventListener(ev, e => send(m, t.fromEvent(part, e))));
  if (vals) { setVals(m, vals); m.apply?.(); }
  if (t.read) Object.assign(m.out, t.read(part));
  $('empty').hidden = true;
  return m;
}
function removeMod(id) {
  const m = mods.get(id); if (!m) return;
  m.el.remove(); mods.delete(id);
  cables = cables.filter(c => c.from !== id && c.to !== id);
  if (selMod === id) selMod = null;
  draw(); $('empty').hidden = mods.size > 0;
}
/* drop a whole preset: fresh ids, positions relative to the drop point, its own cables remapped */
function addPreset(p, x, y) {
  const map = {};
  p.parts.forEach((it, i) => { const m = addMod({ ...ITEMS[`p:${p.key}:${i}`] }, x + it.x * (p.sx || 1), y + it.y); map[it.id] = m.id; });
  p.cables.forEach(([a, ap, b, bp, inv]) => cables.push({ from: map[a], fp: ap, to: map[b], tp: bp, inv: !!inv }));
  requestAnimationFrame(() => { draw(); p.cables.forEach(([a, ap]) => { const s = mods.get(map[a]); if (s.out[ap] !== undefined) send(s, { [ap]: s.out[ap] }); }); });
}

/* ================= signal flow ================= */
function send(m, outs, seen = new Set()) {
  if (!outs) return;
  seen.add(m.id);
  for (const [port, n] of Object.entries(outs)) {
    m.out[port] = n;
    m.el.querySelector(`.port[data-dir=out][data-port="${port}"]`)?.classList.toggle('live', n > .02);
    for (const c of cables) {
      if (c.kind === 'audio' || c.from !== m.id || c.fp !== port) continue;
      const t = mods.get(c.to); if (!t || seen.has(t.id)) continue;
      if (T[m.item.type].code && T[t.item.type].code) continue;   // between code modules, the patch code carries it
      const v = c.inv ? 1 - n : n; c.n = v;
      c.path?.style.setProperty('--n', v);
      t.el.querySelector(`.port[data-dir=in][data-port="${c.tp}"]`)?.classList.toggle('live', v > .02);
      send(t, T[t.item.type].write?.(t.part, c.tp, v, t), new Set(seen));
    }
  }
}
let lastT = performance.now();
function tick(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  for (const m of mods.values()) {
    T[m.item.type].tick?.(m, dt);
    if (m.off) for (const [p, at] of Object.entries(m.off)) if (now >= at) { delete m.off[p]; send(m, { [p]: 0 }); }
  }
  if (typeof codeTick === 'function') codeTick();
  for (const c of cables) if (c.kind === 'audio' && c.path) c.path.style.setProperty('--n', mods.get(c.from)?.out.level ?? 0);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* ================= cables ================= */
function portXY(id, port, dir) {
  const p = mods.get(id)?.el.querySelector(`.port[data-dir=${dir}][data-port="${port}"] i`);
  if (!p) return null;
  const r = p.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  return [r.left - c.left + r.width / 2, r.top - c.top + r.height / 2];
}
const curve = ([x1, y1], [x2, y2]) => { const d = Math.max(50, Math.abs(x2 - x1) / 2); return `M${x1} ${y1}C${x1 + d} ${y1},${x2 - d} ${y2},${x2} ${y2}`; };
function draw() {
  wires.innerHTML = '';
  cables.forEach((c, i) => {
    const a = portXY(c.from, c.fp, 'out'), b = portXY(c.to, c.tp, 'in');
    if (!a || !b) return;
    const d = curve(a, b), col = c.kind === 'audio' ? AUD_COL : PORT_COL[c.fp] || '#aaa';
    wires.insertAdjacentHTML('beforeend', `<path class="hit" data-i="${i}" d="${d}"/><path class="wire${c.kind === 'audio' ? ' aud' : ''}${c.inv ? ' inv' : ''}${selCable === c ? ' sel' : ''}" d="${d}" stroke="${col}" style="--n:${c.n ?? 0}"/>`);
    c.path = wires.lastElementChild;
  });
}
function connect(from, fp, to, tp, kind) {
  if (from === to || cables.some(c => c.from === from && c.fp === fp && c.to === to && c.tp === tp)) return;
  const why = codeCableWhy(from, fp, to, tp, kind); if (why) { toast(why); return; }
  snapshot();
  const c = { from, fp, to, tp, inv: false }; if (kind === 'audio') c.kind = 'audio';
  cables.push(c); draw();
  if (!c.kind) { const src = mods.get(from); if (src.out[fp] !== undefined) send(src, { [fp]: src.out[fp] }); }
  save();
}

/* ================= pointer handling ================= */
let drag = null;
const canvasPoint = e => { const c = canvas.getBoundingClientRect(); return [e.clientX - c.left, e.clientY - c.top]; };
function place(key, x, y) {
  snapshot();
  if (key.startsWith('pa:')) addPreset(PRESETS.find(p => p.key === key.slice(3)), x, y);
  else addMod({ ...ITEMS[key] }, x, y);
  save();
}
/* click-to-add: first free slot in the visible part of the bench */
function placeVisible(key) {
  const boxes = [...mods.values()].map(m => [m.el.offsetLeft, m.el.offsetTop, m.el.offsetWidth, m.el.offsetHeight]);
  const W = key.startsWith('pa:') ? 1700 : 250, H = key.startsWith('pa:') ? 1100 : 230;
  const cols = Math.max(1, Math.floor((stage.clientWidth - 30) / 240));
  for (let r = 0; r < 40; r++) for (let c = 0; c < cols; c++) {
    const x = stage.scrollLeft + 30 + c * 240, y = stage.scrollTop + 24 + r * 220;
    if (!boxes.some(([bx, by, bw, bh]) => x < bx + bw + 20 && x + W > bx - 20 && y < by + bh + 20 && y + H > by - 20)) return place(key, x, y);
  }
  place(key, stage.scrollLeft + 30, stage.scrollTop + 24);
}
$('tray').addEventListener('pointerdown', e => {
  const c = e.target.closest('.chip'); if (!c || e.button) return;
  e.preventDefault();
  const ghost = c.cloneNode(true); ghost.classList.add('ghost'); ghost.style.width = c.offsetWidth + 'px';
  ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
  document.body.append(ghost);
  drag = { kind: 'new', key: c.dataset.key, ghost, sx: e.clientX, sy: e.clientY };
});
$('tray').addEventListener('keydown', e => { const c = e.target.closest('.chip'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); placeVisible(c.dataset.key); } });
canvas.addEventListener('pointerdown', e => {
  if (e.button) return;
  const port = e.target.closest('.port');
  if (port) {
    e.preventDefault();
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tmp.setAttribute('class', 'wire'); tmp.setAttribute('stroke', PORT_COL[port.dataset.port] || '#aaa'); tmp.style.setProperty('--n', 1);
    wires.append(tmp); drag = { kind: 'wire', port, tmp }; return;
  }
  if (e.target.closest('.hd button:not(.cbtn)')) { snapshot(); removeMod(+e.target.closest('.mod').dataset.id); save(); return; }
  const hd = e.target.closest('.hd');
  if (hd) {
    const mod = hd.parentElement; select(+mod.dataset.id);
    drag = { kind: 'move', mod, ox: e.clientX - mod.offsetLeft, oy: e.clientY - mod.offsetTop, moved: false };
    e.preventDefault(); return;
  }
  const modEl = e.target.closest('.mod');
  select(modEl ? +modEl.dataset.id : null);
});
addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.kind === 'new') { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
  if (drag.kind === 'move') {
    if (!drag.moved) { snapshot(); drag.moved = true; }
    drag.mod.style.left = Math.max(0, e.clientX - drag.ox) + 'px'; drag.mod.style.top = Math.max(0, e.clientY - drag.oy) + 'px'; draw();
  }
  if (drag.kind === 'wire') {
    const p = drag.port, dir = p.dataset.dir, a = portXY(+p.dataset.mod, p.dataset.port, dir), b = canvasPoint(e);
    drag.tmp.setAttribute('d', dir === 'out' ? curve(a, b) : curve(b, a));
    document.querySelectorAll('.port.target').forEach(x => x.classList.remove('target'));
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.port');
    if (over && over.dataset.dir !== dir && over.dataset.kind === p.dataset.kind && over.dataset.mod !== p.dataset.mod) over.classList.add('target');
  }
});
addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.kind === 'new') {
    d.ghost.remove();
    const s = stage.getBoundingClientRect();
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) <= 6) placeVisible(d.key);
    else if (e.clientX > s.left && e.clientX < s.right && e.clientY > s.top && e.clientY < s.bottom) {
      const [x, y] = canvasPoint(e); place(d.key, Math.max(0, x - 60), Math.max(0, y - 18));
    }
  }
  if (d.kind === 'move' && d.moved) save();
  if (d.kind === 'wire') {
    d.tmp.remove(); document.querySelectorAll('.port.target').forEach(x => x.classList.remove('target'));
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.port'), p = d.port;
    if (over && over.dataset.dir !== p.dataset.dir) {
      if (over.dataset.kind !== p.dataset.kind) toast(p.dataset.kind === 'audio' ? 'Audio (square) only connects to audio' : 'Control (round) only connects to control');
      else {
        const [o, i] = p.dataset.dir === 'out' ? [p, over] : [over, p];
        connect(+o.dataset.mod, o.dataset.port, +i.dataset.mod, i.dataset.port, p.dataset.kind);
      }
    }
  }
});

function select(id) {
  selMod = id;
  document.querySelectorAll('.mod').forEach(m => m.classList.toggle('sel', +m.dataset.id === id));
  if (id && mods.has(id)) mods.get(id).el.style.zIndex = ++zTop;
}
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea') || (e.target.tagName || '').startsWith('KERNEL-')) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && selMod) { snapshot(); removeMod(selMod); save(); }
  if (e.key === 'z' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); undo(); }
  if (e.key === 's' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); quickSave(); }
});
/* save part values whenever a part settles */
canvas.addEventListener('change', () => save());

/* cable menu */
const menu = $('menu');
wires.addEventListener('click', e => {
  const h = e.target.closest('.hit'); if (!h) return;
  selCable = cables[+h.dataset.i]; draw();
  $('m-inv').hidden = selCable.kind === 'audio';
  $('m-inv').setAttribute('aria-pressed', selCable.inv);
  menu.hidden = false;
  menu.style.left = Math.min(innerWidth - 220, e.clientX + 8) + 'px'; menu.style.top = Math.min(innerHeight - 60, e.clientY + 8) + 'px';
});
$('m-inv').addEventListener('click', () => {
  if (!selCable) return; snapshot(); selCable.inv = !selCable.inv;
  $('m-inv').setAttribute('aria-pressed', selCable.inv);
  const src = mods.get(selCable.from); if (src.out[selCable.fp] !== undefined) send(src, { [selCable.fp]: src.out[selCable.fp] });
  draw(); save();
});
$('m-del').addEventListener('click', () => { if (!selCable) return; snapshot(); cables = cables.filter(c => c !== selCable); closeMenu(); save(); });
function closeMenu() { menu.hidden = true; selCable = null; draw(); }
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.hit')) closeMenu(); });

/* ================= save, undo ================= */
const serial = () => JSON.stringify({
  mods: [...mods.values()].map(m => ({ id: m.id, type: m.item.type, name: m.item.name, src: m.item.src || '', ...(m.item.app ? { app: m.item.app, mid: m.item.mid } : {}), ...(T[m.item.type].code ? {} : { html: m.item.html }), x: m.el.offsetLeft, y: m.el.offsetTop, ...(T[m.item.type].code ? { params: { ...m.params } } : { vals: getVals(m) }) })),
  cables: cables.map(({ from, fp, to, tp, inv, kind }) => ({ from, fp, to, tp, inv, kind }))
});
function load(json) {
  [...mods.keys()].forEach(removeMod);
  cables = []; selMod = null;
  let d; try { d = JSON.parse(json); } catch { d = null; }
  if (d && Array.isArray(d.mods)) {
    const renamed = {};   // a module saved before D9 loads as its code module; its sockets may have new names
    d.mods.forEach(r => {
      const was = codeFromOld(r); if (was) { renamed[r.id] = was.ports; r = { ...r, type: was.type, params: was.params }; }
      const t = T[r.type]; if (!t || !(t.code || typeof r.html === 'string')) return;
      addMod({ type: r.type, name: String(r.name || t.name), src: String(r.src || ''), ...(r.app ? { app: String(r.app), mid: String(r.mid || '') } : {}), html: t.code ? t.html : r.html, ...(t.code ? { params: r.params } : {}) }, +r.x || 0, +r.y || 0, { id: +r.id, vals: t.code ? undefined : r.vals });
    });
    const port = (id, p) => { p = String(p); const n = renamed[id]; return n && p in n ? n[p] : p; };
    cables = (d.cables || []).filter(c => mods.has(c.from) && mods.has(c.to)).map(c => ({ from: c.from, fp: port(c.from, c.fp), to: c.to, tp: port(c.to, c.tp), inv: !!c.inv, ...(c.kind === 'audio' ? { kind: 'audio' } : {}) }))
      .filter(c => c.fp !== null && c.tp !== null && !codeCableWhy(c.from, c.fp, c.to, c.tp, c.kind));
  }
  $('empty').hidden = mods.size > 0;
  requestAnimationFrame(() => { draw(); for (const m of mods.values()) if (Object.keys(m.out).length) send(m, { ...m.out }); });
  if (typeof codeChanged === 'function') codeChanged();
}
function save() { try { localStorage.setItem(KEY, serial()); } catch {} setDirty(true); if (typeof codeChanged === 'function') codeChanged(); }
function snapshot() { undoStack.push(JSON.stringify({ bench: serial(), cur: typeof cur === 'object' ? { ...cur } : null })); if (undoStack.length > 60) undoStack.shift(); $('undo').disabled = false; }
function undo() {
  const s = undoStack.pop();
  if (s) { const u = JSON.parse(s); load(u.bench); try { localStorage.setItem(KEY, u.bench); } catch {} if (u.cur) { cur = { ...u.cur, dirty: true }; showCur(); } }
  $('undo').disabled = !undoStack.length;
}
$('undo').addEventListener('click', undo);
$('clear').addEventListener('click', () => { if (!mods.size) return; snapshot(); load('{"mods":[],"cables":[]}'); save(); toast('Cleared. Undo brings it back.'); });
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }
/* inside the KobUI Mac app, copy and save go through the app; in a browser they use the web APIs */
const nativeApp = window.webkit?.messageHandlers?.kobui || null;
function copyText(txt) {
  if (nativeApp) { nativeApp.postMessage({ type: 'copy', text: txt }); return Promise.resolve(); }
  return navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject(new Error('no clipboard'));
}
$('copy').addEventListener('click', () => copyText(serial()).then(() => toast('Patch copied as JSON'), () => toast('Copy was blocked here')));
