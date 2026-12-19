/* <kernel-filepicker> — browse drives and folders with big touch rows, tick files (or choose a folder), then confirm. Standalone: no imports, no globals.
   Came from:  SliceBox's Import, Export and Open project (SD cards and USB drives on a 10" touchscreen)
   Attributes: paths = every file the picker knows, split by "|", folders by "/". The first folder of each path is a place
                       (a drive) shown on the left. A path ending in "/" is an empty folder.
                       e.g. "SD card/Samples/Kick.wav|SD card/Samples/Loops/Break.wav|This box/"
               mode = files (tick files in any folders; the default), file (pick one file: a second tap swaps it)
                      or folder (open a folder, then choose it)
               accept = file extensions to show, split by ";" (e.g. "wav;aif;flac"); empty shows every file
               title = the heading ("Import samples")   confirm = the confirm button's word ("Import", "Export here")
               disabled
   Properties: .folder = the open folder as a path ("SD card/Samples")   .picked = the ticked file paths   .places
   Events:     input  {folder, picked}  when a folder opens or a file is ticked or unticked
               change {files}           confirm, in files mode
               change {file}            confirm, in file mode
               change {folder}          confirm, in folder mode
               change {cancelled: true} Cancel
   Keys:       Up/Down move between rows, Enter or Space opens a folder or ticks a file, Backspace goes up a folder
   Styling:    --kernel-accent(place, ticks) --kernel-confirm(confirm button) --kernel-text --kernel-dim --kernel-btn --kernel-outline
               --kernel-bg --kernel-font, --width --height --row(row height, 48px) */
(() => {
  const TAG = 'kernel-filepicker';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-grid;grid-template:auto auto 1fr auto/minmax(110px,28%) 1fr;gap:8px 12px;box-sizing:border-box;width:var(--width,520px);height:var(--height,340px);
  padding:12px;border:1px solid var(--kernel-outline,#444a53);border-radius:10px;background:var(--kernel-bg,#1b1e23);font:14px/1.3 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
h4{grid-column:1/3;margin:0;font-size:17px;font-weight:600}
button{all:unset;box-sizing:border-box;cursor:pointer;border-radius:7px}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#3fd1c4)}
.btn{display:grid;place-items:center;min-height:34px;padding:0 14px;border:1px solid var(--kernel-outline,#444a53);background:var(--kernel-btn,#2b2f36);font-size:12px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.btn[disabled]{opacity:.4;cursor:default}
.btn[hidden]{display:none}
.places{grid-row:2/4;display:flex;flex-direction:column;gap:6px;overflow:auto}
.places .btn{min-height:var(--row,48px);text-transform:none;letter-spacing:0;font-size:13px}
.places .btn[aria-pressed=true]{background:var(--kernel-accent,#3fd1c4);border-color:transparent;color:#111}
.bar{display:flex;align-items:center;gap:10px;min-width:0}
.where{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--kernel-dim,#8e959e)}
.rows{display:flex;flex-direction:column;gap:5px;overflow:auto;min-height:0;outline:none;touch-action:pan-y}
.r{display:flex;align-items:center;gap:12px;min-height:var(--row,48px);padding:0 12px;border:1px solid transparent;background:var(--kernel-btn,#2b2f36)}
.r[aria-checked=true]{border-color:var(--kernel-accent,#3fd1c4);background:color-mix(in srgb,var(--kernel-accent,#3fd1c4) 14%,var(--kernel-btn,#2b2f36))}
.i{flex:none;width:22px;height:22px;display:grid;place-items:center;border-radius:5px;color:var(--kernel-dim,#8e959e)}
.f .i{border:2px solid var(--kernel-outline,#444a53)}
.r[aria-checked=true] .i{border-color:var(--kernel-accent,#3fd1c4);color:var(--kernel-accent,#3fd1c4)}
.i svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.d .i svg{fill:currentColor;stroke:none}
.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d .n{font-weight:600}
.e{padding:18px 6px;text-align:center;color:var(--kernel-dim,#8e959e)}
.foot{grid-column:1/3;display:flex;align-items:center;gap:10px}
.status{flex:1;color:var(--kernel-dim,#8e959e);font-size:12.5px}
.go{background:var(--kernel-confirm,#e0483a);border-color:transparent;color:#fff;min-width:130px;min-height:40px}
:host([disabled]){opacity:.45;pointer-events:none}`;
  const FOLDER = '<svg viewBox="0 0 24 24"><path d="M2 6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';

  class KernelFilePicker extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "browse places (drives) and folders with big touch rows; tick files in any folders and confirm, `mode=\"folder\"` to choose a folder, or `mode=\"file\"` to pick one file (SliceBox's Import, Save project, Open project and Pull from project)", apps: ["SliceBox"], events: ["input", "change"] };
    static observedAttributes = ['paths', 'mode', 'accept', 'title', 'confirm'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><h4 part="title"></h4><div class="places" part="places"></div>
<div class="bar"><button class="btn up" part="up">◀ Up</button><span class="where"></span><button class="btn all" part="all">Select all</button></div>
<div class="rows" role="listbox" aria-multiselectable="true" tabindex="0" part="rows"></div>
<div class="foot"><span class="status" aria-live="polite"></span><button class="btn cancel" part="cancel">Cancel</button><button class="btn go" part="confirm"></button></div>`;
      this._$ = q => s.querySelector(q);
      this._at = []; this._picked = new Set(); this._focus = 0;
      this._$('.places').addEventListener('click', e => { const b = e.target.closest('.btn'); if (b) this.open([b.dataset.p]); });
      this._$('.up').addEventListener('click', () => { if (this._at.length > 1) this.open(this._at.slice(0, -1)); });
      this._$('.all').addEventListener('click', () => { this._entries().files.forEach(f => this._picked.add(this._path(f))); this._render(); this._tell(); });
      this._$('.rows').addEventListener('click', e => { const r = e.target.closest('.r'); if (r) this._tap(+r.dataset.i); });
      this._$('.rows').addEventListener('keydown', e => this._key(e));
      this._$('.cancel').addEventListener('click', () => this._send({ cancelled: true }));
      this._$('.go').addEventListener('click', () => this.confirmPick());
    }
    get mode() { const m = this.getAttribute('mode'); return m === 'folder' || m === 'file' ? m : 'files'; }
    get _tree() {
      const root = {};
      const ok = (this.getAttribute('accept') || '').split(';').map(x => x.trim().toLowerCase()).filter(Boolean);
      for (const p of (this.getAttribute('paths') || '').split('|').map(x => x.trim()).filter(Boolean)) {
        const parts = p.split('/'), file = parts.pop();
        let node = root;
        for (const f of parts.filter(Boolean)) node = node[f] = node[f] || {};
        if (file && (!ok.length || ok.includes(file.split('.').pop().toLowerCase()))) node[file] = null;
      }
      return root;
    }
    get places() { return Object.keys(this._tree); }
    get folder() { return this._at.join('/'); }
    set folder(p) { this.open(String(p).split('/').filter(Boolean)); }
    get picked() { return [...this._picked]; }
    open(at) {
      // walk as far down the path as the tree goes
      let node = this._tree; const ok = [];
      for (const f of at) { if (!node[f]) break; ok.push(f); node = node[f]; }
      this._at = ok.length ? ok : this.places.slice(0, 1);
      this._focus = 0; this._render(); this._tell();
    }
    confirmPick() {
      if (this.mode === 'folder') { if (this._at.length) this._send({ folder: this.folder }); }
      else if (this.mode === 'file') { if (this._picked.size) this._send({ file: this.picked[0] }); }
      else if (this._picked.size) this._send({ files: this.picked });
    }
    _send(detail) { this.dispatchEvent(new CustomEvent('change', { detail, bubbles: true, composed: true })); }
    _tell() { this.dispatchEvent(new CustomEvent('input', { detail: { folder: this.folder, picked: this.picked }, bubbles: true, composed: true })); }
    _path(name) { return [...this._at, name].join('/'); }
    _entries() {
      let node = this._tree;
      for (const f of this._at) node = node?.[f];
      const names = Object.keys(node || {}).filter(n => !n.startsWith('.')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const folders = names.filter(n => node[n]), files = this.mode === 'folder' ? [] : names.filter(n => !node[n]);
      return { folders, files, all: [...folders, ...files] };
    }
    _tap(i) {
      const { folders, all } = this._entries(), name = all[i];
      if (name === undefined) return;
      this._focus = i;
      if (i < folders.length) return this.open([...this._at, name]);
      const p = this._path(name);
      if (this.mode === 'file') this._picked = this._picked.has(p) ? new Set() : new Set([p]);
      else this._picked.has(p) ? this._picked.delete(p) : this._picked.add(p);
      this._render(); this._tell();
    }
    _key(e) {
      const n = this._entries().all.length;
      if (e.key === 'Backspace') { e.preventDefault(); if (this._at.length > 1) this.open(this._at.slice(0, -1)); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return this._tap(this._focus); }
      const i = { ArrowDown: Math.min(n - 1, this._focus + 1), ArrowUp: Math.max(0, this._focus - 1), Home: 0, End: n - 1 }[e.key];
      if (i === undefined || n === 0) return;
      e.preventDefault(); this._focus = i; this._render();
      this._$(`.r[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    _render() {
      const one = this.mode === 'file', files = this.mode !== 'folder';
      this._$('h4').textContent = this.getAttribute('title') || (one ? 'Open a file' : files ? 'Choose files' : 'Choose a folder');
      this._$('.rows').setAttribute('aria-multiselectable', this.mode === 'files');
      const places = this._$('.places'); places.innerHTML = '';
      for (const p of this.places) {
        const b = document.createElement('button'); b.className = 'btn'; b.dataset.p = p; b.textContent = p;
        b.setAttribute('aria-pressed', p === this._at[0]); places.append(b);
      }
      this._$('.up').toggleAttribute('disabled', this._at.length <= 1);
      this._$('.where').textContent = this._at.join('  /  ');
      const { folders, all } = this._entries();
      const all$ = this._$('.all'); all$.hidden = this.mode !== 'files'; all$.toggleAttribute('disabled', all.length === folders.length);
      const rows = this._$('.rows'); rows.innerHTML = '';
      all.forEach((name, i) => {
        const dir = i < folders.length, on = !dir && this._picked.has(this._path(name));
        const r = document.createElement('button');
        r.className = 'r ' + (dir ? 'd' : 'f'); r.dataset.i = i; r.tabIndex = -1; r.setAttribute('part', 'row');
        r.setAttribute('role', 'option'); r.setAttribute('aria-checked', on);
        if (i === this._focus) r.setAttribute('aria-current', 'true');
        r.innerHTML = `<span class="i">${dir ? FOLDER : on ? TICK : ''}</span><span class="n"></span>${dir ? '<span>›</span>' : ''}`;
        r.querySelector('.n').textContent = name;
        rows.append(r);
      });
      if (!all.length) { const e = document.createElement('div'); e.className = 'e'; e.textContent = files ? 'No files or folders here' : 'No folders here'; rows.append(e); }
      const go = this._$('.go'), word = this.getAttribute('confirm') || (one ? 'Open' : files ? 'Choose' : 'Choose here');
      const k = this._picked.size;
      go.textContent = files && !one && k ? `${word} ${k}` : word;
      go.toggleAttribute('disabled', files ? k === 0 : !this._at.length);
      this._$('.status').textContent = one ? (k ? this.picked[0].split('/').pop() : 'Tap a file to pick it')
        : files ? (k ? `${k} ticked` : 'Tap files to tick them') : `Saves into ${this._at.at(-1) || '…'}`;
    }
    attributeChangedCallback(name) {
      if (name === 'paths' || name === 'mode' || name === 'accept') {
        const known = new Set();
        const walk = (node, at) => Object.entries(node).forEach(([k, v]) => v ? walk(v, [...at, k]) : known.add([...at, k].join('/')));
        walk(this._tree, []);
        this._picked = new Set([...this._picked].filter(p => known.has(p) && this.mode !== 'folder').slice(0, this.mode === 'file' ? 1 : undefined));
        return this.open(this._at);
      }
      this._render();
    }
    connectedCallback() { if (!this._at.length) this.open([]); }
  }
  customElements.define(TAG, KernelFilePicker);
})();
