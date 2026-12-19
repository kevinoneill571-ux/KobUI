/* KobUI Patch Bench: the patch library: saving, opening, exporting and importing patches.
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
/* ================= patch library: saved to the viewer's Claude account (db), else this browser ================= */
/* patches saved before the rename to kernels lived under lego-* keys: move them across once */
try { for (const k of ['current', 'library', 'v2']) { const o = localStorage.getItem('lego-patch-bench-' + k); if (o != null && localStorage.getItem('kernel-patch-bench-' + k) == null) localStorage.setItem('kernel-patch-bench-' + k, o); } } catch {}
const CUR_KEY = 'kernel-patch-bench-current', LOCAL_LIB = 'kernel-patch-bench-library';
let cur = { id: null, name: '', dirty: false };
try { cur = { ...cur, ...JSON.parse(localStorage.getItem(CUR_KEY) || '{}') }; } catch {}
function showCur() {
  $('cur-label').textContent = cur.name || 'Untitled patch';
  $('cur-dirty').hidden = !(cur.name && cur.dirty);
  try { localStorage.setItem(CUR_KEY, JSON.stringify(cur)); } catch {}
}
function setDirty(v) { if (cur.dirty !== v) { cur.dirty = v; showCur(); } }
const prevCur = { ...cur };
cur = { id: null, name: '', dirty: false };   /* the app always opens on a blank, untitled bench; the stored one stays until the bench changes */

const localStore = {
  kind: 'local',
  read() { try { return JSON.parse(localStorage.getItem(LOCAL_LIB) || '{}') || {}; } catch { return {}; } },
  write(all) { localStorage.setItem(LOCAL_LIB, JSON.stringify(all)); },
  async list() { return Object.entries(this.read()).map(([id, r]) => ({ id, ...r })); },
  async put(id, rec) { const all = this.read(); all[id] = rec; this.write(all); },
  async del(id) { const all = this.read(); delete all[id]; this.write(all); },
};
let store = localStore, items = [], libState = 'loading';
async function cloudStore() {
  if (!window.claude?.use) return null;
  const db = await window.claude.use('db'), user = await window.claude.use('user');
  if (!db || !user) return null;
  const uid = await user.id(); if (!uid) return null;
  const col = db.collection('data/users/' + uid);
  return {
    kind: 'cloud',
    async list() { const snap = await col.get(); return snap.docs.map(d => ({ id: d.id, ...d.data() })); },
    async put(id, rec) { await col.doc(id).set(rec); },
    async del(id) { await col.doc(id).delete(); },
  };
}
async function refresh() {
  libState = 'loading'; renderLib();
  const timer = setTimeout(() => { if (libState === 'loading') { libState = 'slow'; renderLib(); } }, 10000);
  try { items = (await store.list()).filter(x => typeof x.json === 'string'); libState = 'ok'; }
  catch { libState = 'error'; }
  clearTimeout(timer); renderLib();
}
function noteStore() {
  const n = $('store-note');
  n.className = 'store-note' + (store.kind === 'cloud' ? ' cloud' : '');
  n.textContent = store.kind === 'cloud' ? 'Saved privately to your Claude account, so they are there on any device.'
    : nativeApp ? 'Saved on this Mac. Use Export to move a patch to another computer.'
    : 'Saved in this browser only. Open the bench signed in to Claude to keep patches in your account.';
}
const fmtDate = ms => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const statsOf = json => { try { const d = JSON.parse(json); return `${d.mods.length} kernels · ${d.cables.length} cables`; } catch { return ''; } };
let confirmDel = null, renaming = null;
function renderLib() {
  const lib = $('lib'); lib.innerHTML = '';
  if (libState === 'loading') { lib.innerHTML = '<p class="lib-empty">Loading your patches…</p>'; return; }
  if (libState === 'slow') { lib.innerHTML = '<p class="lib-empty">Still loading. Your patches are safe; close and reopen this panel to try again.</p>'; return; }
  if (libState === 'error') { lib.innerHTML = '<p class="lib-empty">Could not read your saved patches right now. Close and reopen this panel to try again.</p>'; return; }
  if (!items.length) { lib.innerHTML = '<p class="lib-empty">No saved patches yet. Name the bench above and press Save.</p>'; return; }
  items.sort((a, b) => (b.updated || 0) - (a.updated || 0)).forEach(it => {
    const el = document.createElement('div'); el.className = 'pt' + (it.id === cur.id ? ' on' : ''); el.dataset.id = it.id;
    if (renaming === it.id) {
      el.innerHTML = '<div class="row2"><input type="text" class="rn" maxlength="80" aria-label="New name"><button class="pri" data-a="rn-ok">Rename</button><button data-a="rn-x">Cancel</button></div>';
      el.querySelector('.rn').value = it.name;
    } else if (confirmDel === it.id) {
      el.innerHTML = '<span class="warn"></span><div class="pt-acts"><button class="pri" data-a="del-ok">Delete</button><button data-a="del-x">Keep it</button></div>';
      el.querySelector('.warn').textContent = `Delete "${it.name}"? This can't be undone.`;
    } else {
      el.innerHTML = '<div class="pt-top"><span class="pt-name"></span></div><span class="pt-meta"></span><div class="pt-acts"><button class="pri" data-a="load">Load</button><button data-a="rename">Rename</button><button data-a="del">Delete</button></div>';
      el.querySelector('.pt-name').textContent = it.name + (it.id === cur.id ? ' (open)' : '');
      el.querySelector('.pt-meta').textContent = [statsOf(it.json), it.updated ? 'saved ' + fmtDate(it.updated) : ''].filter(Boolean).join(' · ');
    }
    lib.append(el);
  });
  lib.querySelector('.rn')?.focus();
}
$('lib').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('.pt').dataset.id, it = items.find(x => x.id === id); if (!it) return;
  const a = b.dataset.a;
  if (a === 'load') {
    if (mods.size) snapshot();
    load(it.json); try { localStorage.setItem(KEY, it.json); } catch {}
    cur = { id: it.id, name: it.name, dirty: false }; showCur(); closeSheet(); toast(`Loaded "${it.name}". Undo brings back the previous bench.`);
  }
  if (a === 'rename') { renaming = id; confirmDel = null; renderLib(); }
  if (a === 'rn-x') { renaming = null; renderLib(); }
  if (a === 'rn-ok') {
    const name = b.closest('.pt').querySelector('.rn').value.trim(); if (!name) return;
    try { await store.put(id, { ...it, name }); it.name = name; if (cur.id === id) { cur.name = name; showCur(); } } catch { toast('Rename failed. Try again.'); }
    renaming = null; renderLib();
  }
  if (a === 'del') { confirmDel = id; renaming = null; renderLib(); }
  if (a === 'del-x') { confirmDel = null; renderLib(); }
  if (a === 'del-ok') {
    try { await store.del(id); items = items.filter(x => x.id !== id); if (cur.id === id) { cur = { id: null, name: cur.name, dirty: true }; showCur(); } toast(`Deleted "${it.name}"`); }
    catch { toast('Delete failed. Try again.'); }
    confirmDel = null; renderLib();
  }
});
$('lib').addEventListener('keydown', e => { if (e.target.classList.contains('rn')) { if (e.key === 'Enter') e.target.closest('.pt').querySelector('[data-a=rn-ok]').click(); if (e.key === 'Escape') { renaming = null; renderLib(); } } });

let saving = false;
async function saveAs(name, id) {
  if (saving) return; saving = true;
  const rec = { name, json: serial(), updated: Date.now() };
  const pid = id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try {
    await store.put(pid, rec);
    const i = items.findIndex(x => x.id === pid); if (i >= 0) items[i] = { id: pid, ...rec }; else items.push({ id: pid, ...rec });
    cur = { id: pid, name, dirty: false }; showCur(); toast(`Saved "${name}"`);
  } catch { toast('Saving failed. Your bench is unchanged; try again.'); }
  saving = false; renderLib();
}
$('save-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('save-name').value.trim(); if (!name) { $('save-name').focus(); return; }
  const same = items.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (same && same.id !== cur.id) { $('save-confirm').hidden = false; $('save-replace').dataset.id = same.id; return; }
  saveAs(name, same?.id);
});
$('save-replace').addEventListener('click', () => { $('save-confirm').hidden = true; saveAs($('save-name').value.trim(), $('save-replace').dataset.id); });
$('save-cancel').addEventListener('click', () => { $('save-confirm').hidden = true; $('save-name').focus(); });
function quickSave() { if (cur.id && items.some(x => x.id === cur.id)) saveAs(cur.name, cur.id); else openSheet(); }

function openSheet() {
  $('scrim').hidden = false; $('sheet').hidden = false; $('save-confirm').hidden = true;
  $('save-name').value = cur.name || ''; noteStore(); refresh(); $('save-name').focus();
}
function closeSheet() { $('scrim').hidden = true; $('sheet').hidden = true; renaming = confirmDel = null; $('patches-btn').focus(); }
$('patches-btn').addEventListener('click', openSheet);
$('sh-close').addEventListener('click', closeSheet);
$('scrim').addEventListener('click', closeSheet);
$('sheet').addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* files: export via the downloads capability (or copy), import from a chosen file */
const fileName = () => (cur.name || 'patch').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.kobpatch.json';
$('export-btn').addEventListener('click', async () => {
  const json = serial();
  if (nativeApp) { nativeApp.postMessage({ type: 'save', filename: fileName(), text: json }); return; }
  const dl = window.claude?.use ? await window.claude.use('downloads') : null;
  if (dl) { try { await dl.save({ filename: fileName(), data: json }); toast('Patch file offered for download'); return; } catch { } }
  copyText(json).then(() => toast('Download not available here, so the patch was copied as text'), () => toast('Export is not available in this view'));
});
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async () => {
  const f = $('import-file').files[0]; $('import-file').value = ''; if (!f) return;
  let txt = ''; try { txt = await f.text(); } catch {}
  let d = null; try { d = JSON.parse(txt); } catch {}
  if (!d || !Array.isArray(d.mods) || !Array.isArray(d.cables)) { toast('That file is not a Kernel patch'); return; }
  if (mods.size) snapshot();
  load(txt); try { localStorage.setItem(KEY, serial()); } catch {}
  cur = { id: null, name: f.name.replace(/\.kobpatch\.json$|\.json$/i, ''), dirty: true }; showCur();
  $('save-name').value = cur.name; toast('Imported. Press Save to keep it in your patches.');
});
$('new-btn').addEventListener('click', () => {
  if (mods.size) snapshot();
  load('{"mods":[],"cables":[]}'); try { localStorage.setItem(KEY, serial()); } catch {}
  cur = { id: null, name: '', dirty: false }; showCur(); closeSheet(); toast('New empty bench. Undo brings the last one back.');
});

/* switch to the account store once it answers; keep the browser store if it never does */
cloudStore().then(s => { if (s) { store = s; noteStore(); if (!$('sheet').hidden) refresh(); else store.list().then(l => { items = l.filter(x => typeof x.json === 'string'); libState = 'ok'; }).catch(() => {}); } }).catch(() => {});
refresh();

let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
/* offer the last bench back instead of loading it, so the app opens blank */
try {
  const last = saved ? JSON.parse(saved) : null, n = last?.mods?.length || 0;
  if (n) {
    const b = $('restore');
    b.textContent = `Restore last bench (${n} kernel${n === 1 ? "" : "s"}${prevCur.name ? ': ' + prevCur.name : ''})`;
    b.hidden = false;
    b.addEventListener('click', () => { load(saved); try { localStorage.setItem(KEY, saved); } catch {} cur = { ...prevCur }; showCur(); b.hidden = true; });
  }
} catch {}
addEventListener('resize', draw);
