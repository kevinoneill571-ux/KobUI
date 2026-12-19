/* KobUI Patch Bench: the App maps view.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= app maps ================= */
let curMap = null;
const NODE_TAG = t => { const m = /<(kernel-[a-z-]+)/.exec(T[t]?.html || ''); return m ? m[1] : ''; };
function openMap(key) {
  const m = MAPS.find(x => x.key === key); if (!m) return;
  curMap = m;
  document.querySelectorAll('.appbtn').forEach(b => b.classList.toggle('on', b.dataset.map === key));
  $('mv-name').textContent = m.name;
  $('mv-what').textContent = m.what;
  const gaps = m.nodes.filter(n => n[3] === null).length;
  $('mv-count').textContent = `${kernelCount(m)} kernels` + (gaps ? ` · ${gaps} part${gaps > 1 ? 's' : ''} not in KobUI yet` : '');
  const cv = $('mv-canvas');
  cv.innerHTML = m.stages.map((st, i) => `<div class="mv-col"><div class="mv-st"><b>${i + 1}</b>${esc(st)}</div>${
    m.nodes.filter(n => n[0] === i).map(([, id, name, t, html]) => {
      if (t === 'io') return `<div class="node io" data-n="${id}">${esc(name)}</div>`;
      if (t === null) return `<div class="node gap" data-n="${id}"><div class="nh">${esc(name)}</div><div class="nb"><b>Not in KobUI yet</b>${esc(html || '')}</div></div>`;
      const tags = [...new Set([...(html || T[t]?.html || '').matchAll(/<(kernel-[a-z-]+)/g)].map(x => x[1]))].join(' + ');
      return `<div class="node" data-n="${id}"><div class="nh">${esc(name)}<small>${tags}</small><button class="cbtn" title="Show the code (or Option-click a control)" aria-label="Show the code of ${esc(name)}">&lt;/&gt;</button></div><div class="nb">${html || T[t]?.html || ''}</div></div>`;
    }).join('')}</div>`).join('') + '<svg aria-hidden="true"></svg>';
  $('stage').hidden = true; $('mapview').hidden = false;
  $('mv-body').scrollTo(0, 0);
  listenOpen(m);
  requestAnimationFrame(() => requestAnimationFrame(drawMap)); setTimeout(drawMap, 120);  /* again once the kernels have settled their size */
}
function closeMap() {
  listenStop();
  curMap = null; $('mapview').hidden = true; $('stage').hidden = false;
  document.querySelectorAll('.appbtn.on').forEach(b => b.classList.remove('on'));
  requestAnimationFrame(draw);
}
function drawMap() {
  const m = curMap; if (!m) return;
  const cv = $('mv-canvas'), svg = cv.querySelector('svg'), c = cv.getBoundingClientRect();
  const box = id => { const el = cv.querySelector(`.node[data-n="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left - c.left, r: r.right - c.left, t: r.top - c.top, b: r.bottom - c.top, y: r.top - c.top + r.height / 2 }; };
  const col = id => m.nodes.find(n => n[1] === id)?.[0];
  const cols = [...cv.querySelectorAll('.mv-col')].map(el => el.getBoundingClientRect().bottom - c.top);
  let lanes = 0;
  svg.innerHTML = m.links.map(([a, b, kind, label]) => {
    const A = box(a), B = box(b); if (!A || !B) return '';
    let d, lx, ly;
    if (col(b) > col(a) + 1) {
      /* skips a stage: run along a lane under the stages in between instead of behind their parts */
      const y = Math.max(...cols.slice(col(a) + 1, col(b))) + 26 + 12 * lanes++, x1 = A.r, x2 = B.l;
      d = `M${x1} ${A.y}C${x1 + 36} ${A.y},${x1 + 36} ${y},${x1 + 62} ${y}L${x2 - 62} ${y}C${x2 - 36} ${y},${x2 - 36} ${B.y},${x2} ${B.y}`; lx = (x1 + x2) / 2; ly = y - 5;
    } else if (col(b) > col(a)) { const x1 = A.r, x2 = B.l, dx = Math.max(40, (x2 - x1) / 2); d = `M${x1} ${A.y}C${x1 + dx} ${A.y},${x2 - dx} ${B.y},${x2} ${B.y}`; lx = (x1 + x2) / 2; ly = (A.y + B.y) / 2 - 6; }
    else if (col(b) === col(a)) { const x = Math.max(A.r, B.r), y1 = A.y, y2 = B.y; d = `M${A.r} ${y1}C${x + 34} ${y1},${x + 34} ${y2},${B.r} ${y2}`; lx = x + 26; ly = (y1 + y2) / 2; }
    else { const y = Math.max(A.b, B.b, ...cols.slice(col(b), col(a) + 1)) + 26 + 12 * lanes++; d = `M${(A.l + A.r) / 2} ${A.b}C${(A.l + A.r) / 2} ${y},${(B.l + B.r) / 2} ${y},${(B.l + B.r) / 2} ${B.b}`; lx = (A.l + A.r + B.l + B.r) / 4; ly = y + 2; }
    const aud = kind === 'a', colr = aud ? 'var(--aud)' : '#c792ea';
    return `<g class="mv-link" data-a="${a}" data-b="${b}"><path d="${d}" fill="none" stroke="${colr}" stroke-width="${aud ? 4 : 2}" stroke-linecap="round"${aud ? '' : ' stroke-dasharray="6 5"'}/>` +
      (label ? `<text class="mv-lab" x="${lx}" y="${ly}" text-anchor="middle">${esc(label)}</text>` : '') + '</g>';
  }).join('');
}
$('tray').addEventListener('click', e => { const b = e.target.closest('.appbtn'); if (b) openMap(b.dataset.map); });
$('mv-back').addEventListener('click', closeMap);
new ResizeObserver(() => curMap && drawMap()).observe($('mv-canvas'));
$('mv-canvas').addEventListener('pointerover', e => {
  const n = e.target.closest('.node'), cv = $('mv-canvas');
  cv.querySelectorAll('.hl').forEach(x => x.classList.remove('hl'));
  cv.classList.toggle('hov', !!n); if (!n) return;
  cv.querySelectorAll(`.mv-link[data-a="${n.dataset.n}"],.mv-link[data-b="${n.dataset.n}"]`).forEach(l => {
    l.classList.add('hl'); [l.dataset.a, l.dataset.b].forEach(id => cv.querySelector(`.node[data-n="${id}"]`)?.classList.add('hl'));
  });
});
$('mv-canvas').addEventListener('pointerleave', () => { const cv = $('mv-canvas'); cv.classList.remove('hov'); cv.querySelectorAll('.hl').forEach(x => x.classList.remove('hl')); });
/* the same map as working kernels on the bench: one column per stage, control cables wired where both ends have sockets */
$('mv-live').addEventListener('click', () => {
  const m = curMap; if (!m) return;
  closeMap(); snapshot();
  const right = Math.max(0, ...[...mods.values()].map(x => x.el.offsetLeft + x.el.offsetWidth));
  const x0 = mods.size ? right + 120 : 40, y0 = 60, ids = {};
  let x = x0;
  m.stages.forEach((st, i) => {
    let y = y0, w = 0;
    m.nodes.filter(n => n[0] === i && n[3] && T[n[3]]).forEach(([, id, name, t, html]) => {
      const mod = addMod({ type: t, name, src: m.name, app: m.key, mid: id, html: html || T[t].html }, x, y);
      ids[id] = mod.id; y += mod.el.offsetHeight + 28; w = Math.max(w, mod.el.offsetWidth);
    });
    if (w) x += w + 90;
  });
  let wired = 0;
  m.links.forEach(([a, b, kind]) => {
    if (kind !== 'c' || !ids[a] || !ids[b]) return;
    const ta = T[mods.get(ids[a]).item.type], tb = T[mods.get(ids[b]).item.type];
    /* same-named sockets, or a value into the target's first input; an on/off or a pick into a knob would only jam it */
    const fp = ta.outs?.[0], tp = tb.ins?.includes(fp) ? fp : fp === 'value' ? tb.ins?.[0] : null;
    if (!fp || !tp) return;
    cables.push({ from: ids[a], fp, to: ids[b], tp, inv: false }); wired++;
  });
  requestAnimationFrame(() => { draw(); for (const id of Object.values(ids)) { const s = mods.get(id); if (s && Object.keys(s.out).length) send(s, { ...s.out }); } });
  stage.scrollTo({ left: Math.max(0, x0 - 40), top: 0 });
  save();
  toast(`${m.name} is on the bench: ${Object.keys(ids).length} kernels, ${wired} cables`);
});
