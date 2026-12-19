/* KobUI Patch Bench: the code inspector, beside the bench or an app map.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= code viewer: read any kernel's own file, beside the bench or an app map =================
   Open it with a module's </> button or Option-click on any control (hold Option to see which kernel is under the pointer).
   Guide explains the file in eight parts, Code shows it coloured by part, Try it edits the live part's attributes,
   and Live events lists what the part sends, flashing the line that sent it. */
{
const ci = $('ci'), ciCode = $('ci-code'), ciLog = $('ci-log'), main = document.querySelector('.main');
const PARTS = {
  doc:   ['Manual', 'The comment at the top. It lists the attributes the kernel accepts, the events it sends, its gestures and its --kernel-* colours. Read this first.'],
  setup: ['Setup',  'Names the tag (customElements.define) and lists the attributes it watches. When one of them changes, attributeChangedCallback runs. Its meta line holds the catalogue facts: what it does, which apps it came from and the events it sends.'],
  look:  ['Look',   'Its CSS. It lives inside Shadow DOM, so the app\'s styles can\'t leak in. Every colour is a --kernel-* variable with a fallback, and that is how an app themes it.'],
  build: ['Build',  'The HTML inside its shadow root: the shapes and labels you actually see.'],
  input: ['Input',  'Listens to the pointer, wheel and keys, and turns what your hand does into a new value.'],
  logic: ['Logic',  'The maths in between: keeping the value in range, snapping to steps, converting between value and position. No drawing and no events, just numbers.'],
  draw:  ['Draw',   'Takes the current value and updates the picture (moves the pointer, fills the arc, sets the text).'],
  out:   ['Output', 'Tells the outside world. It sends input/change CustomEvents that bubble out of the shadow root. Your app listens for these.'],
};
const ORDER = ['doc', 'setup', 'look', 'build', 'input', 'logic', 'draw', 'out'];
const HINT = 'Pick a part to light up its lines. The coloured edge on each line shows which part it belongs to.';

/* Tag each line of a kernel file with its part. Pattern rules, but every kernel follows the same shape. */
function classify(src) {
  const L = src.split('\n'), tag = new Array(L.length).fill('');
  const block = (i, kind) => {            // from line i until its brackets close again
    let d = 0, j = i;
    for (; j < L.length; j++) {
      for (const ch of L[j].replace(/(['"`]).*?\1/g, '')) { if ('({['.includes(ch)) d++; else if (')}]'.includes(ch)) d--; }
      if (!tag[j] || kind === 'out') tag[j] = kind;
      if (d <= 0) break;
    }
    return j;
  };
  let i = 0;
  if (L[0].trim().startsWith('/*')) for (; i < L.length; i++) { tag[i] = 'doc'; if (L[i].includes('*/')) { i++; break; } }
  for (let j = i; j < L.length; j++) {
    const s = L[j];
    const kind = /\bconst css\s*=\s*`/.test(s) ? 'look' : /innerHTML\s*=\s*`|attachShadow/.test(s) ? 'build' : '';
    if (!kind) continue;
    tag[j] = kind;
    if ((s.match(/`/g) || []).length % 2) { let k = j; while (++k < L.length) { tag[k] = kind; if (L[k].includes('`')) break; } j = k; }
  }
  for (let j = i; j < L.length; j++) {
    const s = L[j];
    if (/addEventListener\(/.test(s) && !tag[j]) { j = block(j, 'input'); continue; }
    if (/^\s+_?(emit|fire|send)\w*\s*\([^)]*\)\s*\{/.test(s)) { j = block(j, 'out'); continue; }
    if (/^\s+_?(render|draw|paint)\s*\([^)]*\)\s*\{/.test(s)) { j = block(j, 'draw'); continue; }
  }
  L.forEach((s, j) => {
    if (/dispatchEvent|new CustomEvent/.test(s)) tag[j] = 'out';
    else if (!tag[j] && /customElements\.(define|get)|observedAttributes|static meta\b|Catalogue facts\.|attributeChangedCallback|const TAG\b|connectedCallback/.test(s)) tag[j] = 'setup';
    else if (!tag[j] && !/^[\s(){};]*$/.test(s)) tag[j] = 'logic';
  });
  return tag;
}

/* Small JS highlighter; tokens are split per line so each line stays its own element. */
function highlight(src) {
  const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\b(const|let|var|class|extends|static|return|if|else|for|of|new|this|super|function|try|catch|get|set|true|false|null|undefined|typeof|delete|in|do|while|break|continue)\b|(\b\d+(?:\.\d+)?\b)/g;
  const lines = [[]]; let last = 0, m;
  const push = (text, cls) => text.split('\n').forEach((part, k) => { if (k) lines.push([]); if (part) lines[lines.length - 1].push(cls ? `<span class="${cls}">${esc(part)}</span>` : esc(part)); });
  while ((m = re.exec(src))) { push(src.slice(last, m.index)); push(m[0], m[1] ? 't-c' : m[2] ? 't-s' : m[3] ? 't-k' : 't-n'); last = re.lastIndex; }
  push(src.slice(last));
  return lines.map(l => l.join(''));
}

/* The manual comment, as named sections (Attributes, Events, Gestures, Styling ...). */
function manual(src) {
  const m = src.match(/^\/\*([\s\S]*?)\*\//); if (!m) return { lead: '', fields: [] };
  const lines = m[1].split('\n');
  const lead = lines.shift().replace(/^\s*<[^>]+>\s*[—-]\s*/, '').replace(/Standalone:.*$/, '').trim();
  const fields = []; let cur = null;
  for (const raw of lines) {
    const f = raw.match(/^\s*([A-Z][\w ]+):\s*(.*)$/);
    if (f) fields.push(cur = [f[1], f[2]]);
    else if (cur && raw.trim()) cur[1] += '\n' + raw.trim();
  }
  return { lead: lead && lead[0].toUpperCase() + lead.slice(1), fields };
}

const isKernel = el => el?.tagName?.startsWith('KERNEL-');
const kernelFrom = e => e.composedPath().find(isKernel);
const inArea = el => el && (canvas.contains(el) || $('mv-canvas').contains(el));
const files = {};
const load = tag => files[tag] ||= fetch(`components/${tag}.js`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(e => { delete files[tag]; throw e; });
let cur = null, curTag = '', lineTags = [], focus = '';

const relayout = () => { requestAnimationFrame(() => { draw(); if (curMap) drawMap(); }); };
function mark(el) {
  document.querySelectorAll('.ci-picked').forEach(x => x.classList.remove('ci-picked'));
  document.querySelectorAll('.cbtn.on').forEach(x => x.classList.remove('on'));
  if (!el) return;
  el.classList.remove('ci-hov'); el.classList.add('ci-picked');
  el.closest('.mod,.node')?.querySelector('.cbtn')?.classList.add('on');
}

async function inspect(el) {
  cur = el; mark(el);
  const tag = el.tagName.toLowerCase();
  if (ci.hidden) { ci.hidden = false; main.classList.add('ci-open'); relayout(); }
  $('ci-tag').textContent = `<${tag}>`;
  $('ci-sub').textContent = `components/${tag}.js · loading…`;
  let src;
  try { src = await load(tag); }
  catch { if (cur === el) $('ci-sub').textContent = `Couldn't read components/${tag}.js.`; return; }
  if (cur !== el) return;
  const fresh = curTag !== tag; curTag = tag;
  $('ci-sub').textContent = `components/${tag}.js · ${src.split('\n').length} lines · one file, no imports`;
  lineTags = classify(src);
  guide(src, tag); code(src); tryIt(el, src);
  if (fresh) clearLog();
}

function guide(src, tag) {
  const { lead, fields } = manual(src);
  const count = Object.fromEntries(ORDER.map(p => [p, lineTags.filter(t => t === p).length]));
  const used = [];
  for (const m of MAPS) {
    const hits = m.nodes.filter(([, , , t, html]) => t && t !== 'io' && (html || T[t]?.html || '').includes(`<${tag}`)).map(n => n[2]);
    if (hits.length) used.push(`<b>${esc(m.name)}</b> · ${esc(hits.length > 4 ? hits.slice(0, 4).join(', ') + ` and ${hits.length - 4} more` : hits.join(', '))}`);
  }
  const g = $('ci-guide');
  const meta = customElements.get(tag)?.meta, KIND = { turn: 'You turn it to set a value', press: 'You press it to choose or act', show: 'It shows something; you don\'t touch it' };
  g.innerHTML = `<p class="ci-lead">${esc(lead || 'A KobUI kernel.')}</p>
    ${meta ? `<p class="ci-mute">${esc(KIND[meta.kind] || '')}. From ${esc(meta.apps.join(', '))}. Sends ${meta.events.length ? meta.events.map(e => `<code>${esc(e)}</code>`).join(', ') : 'no events'}.</p>` : ''}
    <div><h4>How the file is laid out</h4><div class="ci-parts">${ORDER.filter(p => count[p]).map(p => `
      <button class="ci-pbtn" data-part="${p}"><i style="background:var(--p-${p})"></i><b>${PARTS[p][0]}</b><small>${count[p]} line${count[p] === 1 ? '' : 's'} →</small><span>${esc(PARTS[p][1])}</span></button>`).join('')}</div></div>
    ${fields.length ? `<div><h4>From its manual</h4><dl class="ci-api">${fields.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` : ''}
    <div><h4>Where your apps use it</h4>${used.length ? `<ul class="ci-used">${used.map(u => `<li>${u}</li>`).join('')}</ul>` : '<p class="ci-mute">No app map uses it yet.</p>'}</div>`;
  g.querySelectorAll('.ci-pbtn').forEach(b => b.onclick = () => { tab('code'); setFocus(b.dataset.part, true); });
}

function code(src) {
  const html = highlight(src);
  ciCode.innerHTML = html.map((h, i) => `<span class="ci-ln ${lineTags[i]}" data-i="${i}">${h || ' '}</span>`).join('');
  $('ci-codebar').innerHTML = ORDER.filter(p => lineTags.includes(p)).map(p => `<button data-part="${p}" aria-pressed="false"><i style="background:var(--p-${p})"></i>${PARTS[p][0]}</button>`).join('') + `<p class="ci-why" id="ci-why">${HINT}</p>`;
  $('ci-codebar').querySelectorAll('button').forEach(b => b.onclick = () => setFocus(focus === b.dataset.part ? '' : b.dataset.part, true));
  setFocus(focus && lineTags.includes(focus) ? focus : '', false);
}
function setFocus(p, scroll) {
  focus = p;
  ciCode.classList.toggle('focus', !!p);
  ciCode.querySelectorAll('.ci-ln').forEach((l, i) => l.classList.toggle('on', !!p && lineTags[i] === p));
  $('ci-codebar').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.part === p));
  $('ci-why').textContent = p ? PARTS[p][1] : HINT;
  if (p && scroll) ciCode.querySelector('.ci-ln.on')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

const asHTML = el => el.outerHTML.replace(/\s?ci-(picked|hov)/g, '').replace(/ class=""/g, '').replace(/>[\s\S]*<\//, m => m.length > 60 ? '>…</' : m);
function tryIt(el, src) {
  const tag = el.tagName.toLowerCase();
  const obs = (src.match(/observedAttributes\s*=\s*\[([^\]]*)\]/)?.[1] || '').match(/'([^']+)'/g)?.map(s => s.slice(1, -1)) || [];
  const t = $('ci-try');
  t.innerHTML = `<p class="ci-mute">Change an attribute and watch the part update. This is the same thing an app does from its own code.</p>
    ${obs.map(a => `<div class="ci-attr"><label for="ci-a-${a}">${a}</label><input id="ci-a-${a}" data-a="${a}" value="${esc(el.getAttribute(a) ?? '')}" placeholder="not set" spellcheck="false" autocomplete="off"></div>`).join('')}
    <p class="ci-mute" style="margin-top:8px">How you'd write this one in an app:</p><pre class="ci-snip" id="ci-snip"></pre>
    <p class="ci-mute">And how the app hears it:</p><pre class="ci-snip">document.querySelector('${tag}')
  .addEventListener('input', e => {
    console.log(e.detail);   // see Live events below
  });</pre>`;
  const sn = $('ci-snip'); sn.textContent = asHTML(el);
  t.querySelectorAll('input').forEach(inp => inp.oninput = () => {
    inp.value === '' ? el.removeAttribute(inp.dataset.a) : el.setAttribute(inp.dataset.a, inp.value);
    sn.textContent = asHTML(el);
  });
}

function tab(name) {
  ci.querySelectorAll('.ci-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === name));
  ci.querySelectorAll('.ci-pane').forEach(p => p.hidden = p.dataset.p !== name);
}
ci.querySelectorAll('.ci-tabs button').forEach(b => b.onclick = () => tab(b.dataset.t));

function close() {
  cur = null; mark(null);
  ci.hidden = true; main.classList.remove('ci-open'); relayout();
}
$('ci-close').onclick = close;
ci.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.target.closest('input')) close(); });

/* open: a module's </> button, or Option-click any control. "Follow" opens whatever you touch. */
const openFrom = root => { const k = [...root.querySelectorAll('*')].find(isKernel); if (k) inspect(k); };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.cbtn');
  if (b && inArea(b)) { e.preventDefault(); e.stopPropagation(); openFrom(b.closest('.mod,.node').querySelector('.part,.nb')); return; }
  const k = kernelFrom(e); if (!k || !inArea(k)) return;
  if (e.altKey) { e.preventDefault(); e.stopPropagation(); inspect(k); }
  else if (!ci.hidden && $('ci-follow').checked && k !== cur) inspect(k);
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList?.contains('cbtn')) openFrom(e.target.closest('.mod,.node').querySelector('.part,.nb')); });

/* hold Option to see which kernel is under the pointer */
const tip = $('ci-tip'); let hov = null;
const unhover = () => { tip.hidden = true; hov?.classList.remove('ci-hov'); hov = null; };
addEventListener('pointermove', e => {
  const k = e.altKey ? kernelFrom(e) : null;
  if (!k || !inArea(k)) return unhover();
  if (k !== hov) { hov?.classList.remove('ci-hov'); hov = k; if (k !== cur) k.classList.add('ci-hov'); }
  tip.hidden = false; tip.textContent = `<${k.tagName.toLowerCase()}>  click for code`;
  tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 16 + 'px';
});
addEventListener('keyup', e => { if (e.key === 'Alt') unhover(); });
addEventListener('blur', unhover);

/* Live events: every CustomEvent the open part sends is logged, and the line that sent it flashes */
const realDispatch = EventTarget.prototype.dispatchEvent;
EventTarget.prototype.dispatchEvent = function (ev) {
  if (cur && this === cur && ev instanceof CustomEvent) setTimeout(() => logEvent(ev), 0);
  return realDispatch.call(this, ev);
};
function clearLog() { ciLog.querySelectorAll('div').forEach(d => d.remove()); ciLog.insertAdjacentHTML('beforeend', '<div class="ci-none">Move the open part and its events show up here.</div>'); }
let lastFlash = 0;
function logEvent(ev) {
  ciLog.querySelector('.ci-none')?.remove();
  const outs = [...ciCode.querySelectorAll('.ci-ln.out')];
  const where = outs.find(l => /dispatchEvent/.test(l.textContent)) || outs[0];
  const n = where ? +where.dataset.i + 1 : 0;
  let detail = ''; try { detail = JSON.stringify(ev.detail, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v) || ''; } catch {}
  const d = document.createElement('div');
  d.innerHTML = `<b>${esc(ev.type)}</b> ${esc(detail.slice(0, 120))} ${n ? `<a>line ${n}</a>` : ''}`;
  d.querySelector('a')?.addEventListener('click', () => { tab('code'); const l = ciCode.children[n - 1]; l.scrollIntoView({ block: 'center' }); l.classList.remove('flash'); void l.offsetWidth; l.classList.add('flash'); });
  ciLog.append(d);
  while (ciLog.querySelectorAll('div').length > 40) ciLog.querySelector('div').remove();
  ciLog.scrollTop = ciLog.scrollHeight;
  const now = performance.now();
  if (now - lastFlash > 250) { lastFlash = now; outs.forEach(l => { l.classList.remove('flash'); void l.offsetWidth; l.classList.add('flash'); }); }
}

/* resize: drag the panel's left edge or the top of Live events; double-click resets. Remembered. */
const rs = document.documentElement.style, SK = 'kobui-code-viewer-sizes';
let sizes = {}; try { sizes = JSON.parse(localStorage.getItem(SK) || '{}'); } catch {}
const keep = () => { try { localStorage.setItem(SK, JSON.stringify(sizes)); } catch {} };
const setW = w => { sizes.w = Math.round(Math.min(main.clientWidth - 236 - 240, Math.max(340, w))); rs.setProperty('--ci-w', sizes.w + 'px'); relayout(); };
const setH = h => { sizes.h = Math.round(Math.min(Math.max(60, ci.clientHeight - 200), Math.max(60, h))); rs.setProperty('--ci-log-h', sizes.h + 'px'); };
if (sizes.w) rs.setProperty('--ci-w', sizes.w + 'px');
if (sizes.h) rs.setProperty('--ci-log-h', sizes.h + 'px');
function grip(el, axis, get, set, reset) {
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); document.body.classList.add('ci-sizing');
    const start = axis === 'x' ? e.clientX : e.clientY, from = get();
    const move = ev => set(from - ((axis === 'x' ? ev.clientX : ev.clientY) - start));
    const up = () => { el.removeEventListener('pointermove', move); el.classList.remove('on'); document.body.classList.remove('ci-sizing'); keep(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up, { once: true }); el.addEventListener('pointercancel', up, { once: true });
  });
  el.addEventListener('dblclick', () => { reset(); keep(); relayout(); });
  el.addEventListener('keydown', e => {
    const d = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
    if (d) { e.preventDefault(); set(get() + d * (e.shiftKey ? 80 : 20)); keep(); }
  });
}
grip($('ci-grip-w'), 'x', () => ci.offsetWidth, setW, () => { delete sizes.w; rs.removeProperty('--ci-w'); });
grip($('ci-grip-h'), 'y', () => ciLog.offsetHeight, setH, () => { delete sizes.h; rs.removeProperty('--ci-log-h'); });
window.kobCodeViewer = { inspect, close };   /* for testing from the console */
}
