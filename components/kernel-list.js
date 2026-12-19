/* <kernel-list> — a list of rows to pick one from, with an optional search field that filters it. Standalone: no imports, no globals.
   Attributes: items("Title;subtitle;meta|Title 2;…") value(index, -1 = none) search placeholder("Search") empty("No matches") removable disabled
     Each row is up to three lines split by ";": a bold title, an accent subtitle and a dim meta line
     (Handoff Desk's brief inbox and Decision Finder results: project, title, date).
     search = show a filter field above the rows; it matches any of a row's lines, ignoring case.
     removable = each row gets a trash button that takes it out of items (yadlos-wokshop's File and Clip Library).
     marks("index:text|index:text") = a tick and a short note at the right of those rows, for rows already dealt with
       (SliceBox's Pull from project: "2:Pattern 9" once row 2 was pulled). mark(i, text) sets one ('' clears it).
   Events:     input {query, visible:[indices]} as the search text changes
               change {value, text} when a row is picked
               change {removed, text, value} when a row is removed (removed = its old index, value = the pick after)
   Keys:       Up/Down move the pick through the visible rows, Home/End jump; Enter in the search field picks the first match;
               Delete/Backspace removes the picked row when removable
   Styling:    --kernel-accent --kernel-text --kernel-dim --kernel-btn --kernel-outline --kernel-bg --kernel-danger(trash), --width --height */
(() => {
  const TAG = 'kernel-list';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;gap:8px;width:var(--width,220px);height:var(--height,260px);font:13px/1.3 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
input{all:unset;box-sizing:border-box;height:30px;padding:0 10px;border:1px solid var(--kernel-outline,#444a53);border-radius:6px;background:var(--kernel-btn,#2b2f36);color:inherit}
input::placeholder{color:var(--kernel-dim,#8e959e)}
input:focus-visible{border-color:var(--kernel-accent,#3fd1c4)}
input[hidden]{display:none}
.l{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:4px;outline:none;background:var(--kernel-bg,transparent);border-radius:6px}
.l:focus-visible{box-shadow:inset 0 0 0 2px var(--kernel-accent,#3fd1c4)}
.w{display:flex;align-items:center;gap:4px}
.w[hidden]{display:none}
.x{all:unset;box-sizing:border-box;flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:6px;color:var(--kernel-danger,#f07a8a);cursor:pointer;opacity:.75}
.x:hover,.x:focus-visible{opacity:1;background:color-mix(in srgb,var(--kernel-danger,#f07a8a) 14%,transparent)}
.x:focus-visible{box-shadow:0 0 0 2px var(--kernel-danger,#f07a8a)}
.x svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.r{all:unset;box-sizing:border-box;flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;padding:8px 9px;border-radius:7px;cursor:pointer}
.r:hover{background:color-mix(in srgb,var(--kernel-accent,#3fd1c4) 7%,transparent)}
.r[aria-selected=true]{background:color-mix(in srgb,var(--kernel-accent,#3fd1c4) 16%,transparent)}
.t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.s{font-size:12px;color:var(--kernel-accent,#3fd1c4);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m{font-size:11px;color:var(--kernel-dim,#8e959e)}
.k{flex:none;padding:0 8px;font-size:11px;color:var(--kernel-accent,#3fd1c4);white-space:nowrap}
.k::before{content:"\\2713  "}
.e{padding:14px 6px;text-align:center;color:var(--kernel-dim,#8e959e)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelList extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "pick one row of a list, each up to three lines; `search` adds a field that filters it (handoff-desk); `removable` adds a trash button per row (yadlos-wokshop); `marks` ticks rows already dealt with (SliceBox's Pull from project)", apps: ["handoff-desk"], events: ["input", "change"] };
    static observedAttributes = ['items', 'value', 'search', 'placeholder', 'empty', 'removable', 'marks'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><input type="search" part="search" hidden><div class="l" role="listbox" tabindex="0" part="list"></div>`;
      this._q = s.querySelector('input');
      this._l = s.querySelector('.l');
      this._l.addEventListener('click', e => {
        const x = e.target.closest('.x'); if (x) return this.remove(+x.dataset.i);
        const r = e.target.closest('.r'); if (r) this._pick(+r.dataset.i);
      });
      this._l.addEventListener('keydown', e => this._key(e));
      this._q.addEventListener('input', e => {
        e.stopPropagation();   // the native input event is composed; send only ours
        this._filter();
        this.dispatchEvent(new CustomEvent('input', { detail: { query: this.query, visible: this.visible }, bubbles: true, composed: true }));
      });
      this._q.addEventListener('keydown', e => {
        if (e.key === 'Enter' && this.visible.length) { e.preventDefault(); this._pick(this.visible[0]); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); this._l.focus(); this._key(e); }
      });
    }
    get rows() { return (this.getAttribute('items') || '').split('|').filter(Boolean).map(r => r.split(';').map(x => x.trim())); }
    get value() { const v = parseInt(this.getAttribute('value')); return v >= 0 && v < this.rows.length ? v : -1; }
    set value(v) { this.setAttribute('value', v); }
    get text() { return this.value < 0 ? '' : this.rows[this.value][0]; }
    get query() { return this._q.value; }
    set query(q) { this._q.value = q; this._filter(); }
    get marks() {
      const m = {};
      (this.getAttribute('marks') || '').split('|').forEach(x => { const c = x.indexOf(':'); if (c > 0 && x.slice(c + 1).trim()) m[+x.slice(0, c)] = x.slice(c + 1).trim(); });
      return m;
    }
    mark(i, text) {
      const m = this.marks;
      if (text) m[i] = text; else delete m[i];
      this.setAttribute('marks', Object.entries(m).map(([k, v]) => k + ':' + v).join('|'));
    }
    get visible() { return [...this._l.querySelectorAll('.w')].filter(w => !w.hidden).map(w => +w.dataset.i); }
    remove(i) {
      // a bare remove() keeps the HTMLElement meaning: take the element itself out of the page
      if (i === undefined) return super.remove();
      const rows = this.rows; if (!(i >= 0 && i < rows.length)) return;
      const text = rows[i][0], was = this.value, back = !!this.shadowRoot.activeElement?.classList.contains('x');
      const next = was === i ? -1 : was > i ? was - 1 : was;
      rows.splice(i, 1);
      this.setAttribute('items', rows.map(r => r.join(';')).join('|'));
      this.value = next;
      // keep keyboard focus nearby: the trash button now in the same place, else the list
      if (back) (this._l.querySelector(`.w:not([hidden]) .x[data-i="${Math.min(i, rows.length - 1)}"]`) || this._l).focus();
      this.dispatchEvent(new CustomEvent('change', { detail: { removed: i, text, value: next }, bubbles: true, composed: true }));
    }
    _key(e) {
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.hasAttribute('removable') && this.value >= 0 && e.target === this._l) { e.preventDefault(); return this.remove(this.value); }
      const v = this.visible; if (!v.length) return;
      const at = v.indexOf(this.value);
      const i = { ArrowDown: Math.min(v.length - 1, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: v.length - 1 }[e.key];
      if (i === undefined) return;
      e.preventDefault(); this._pick(v[i]);
    }
    _pick(i) {
      if (i === this.value) return;
      this.value = i;
      this._l.querySelector(`.r[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
      this.dispatchEvent(new CustomEvent('change', { detail: { value: i, text: this.text }, bubbles: true, composed: true }));
    }
    _filter() {
      const q = this.query.trim().toLowerCase(), rows = this.rows;
      let shown = 0;
      this._l.querySelectorAll('.w').forEach(w => { w.hidden = !!q && !rows[+w.dataset.i].some(x => x.toLowerCase().includes(q)); if (!w.hidden) shown++; });
      const e = this._l.querySelector('.e');
      e.hidden = shown > 0;
      e.textContent = this.getAttribute('empty') || (rows.length ? 'No matches' : 'Nothing here yet');
    }
    attributeChangedCallback(name) {
      this._q.hidden = !this.hasAttribute('search');
      this._q.placeholder = this.getAttribute('placeholder') || 'Search';
      if (name === 'items' || name === 'removable' || name === 'marks' || !this._l.children.length) {
        this._l.innerHTML = '';
        const removable = this.hasAttribute('removable'), marks = this.marks;
        this.rows.forEach((row, i) => {
          const w = document.createElement('div'); w.className = 'w'; w.dataset.i = i; w.setAttribute('role', 'presentation');
          const b = document.createElement('button');
          b.className = 'r'; b.dataset.i = i; b.setAttribute('role', 'option'); b.tabIndex = -1; b.setAttribute('part', 'row');
          ['t', 's', 'm'].forEach((c, j) => { if (row[j]) { const d = document.createElement('div'); d.className = c; d.textContent = row[j]; b.append(d); } });
          w.append(b);
          if (marks[i]) { const k = document.createElement('span'); k.className = 'k'; k.setAttribute('part', 'mark'); k.textContent = marks[i]; w.append(k); }
          if (removable) {
            const x = document.createElement('button');
            x.className = 'x'; x.dataset.i = i; x.setAttribute('part', 'remove');
            x.title = 'Remove ' + row[0]; x.setAttribute('aria-label', 'Remove ' + row[0]);
            x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
            w.append(x);
          }
          this._l.append(w);
        });
        const e = document.createElement('div'); e.className = 'e'; this._l.append(e);
      }
      this._l.querySelectorAll('.r').forEach(r => r.setAttribute('aria-selected', +r.dataset.i === this.value));
      this._filter();
    }
  }
  customElements.define(TAG, KernelList);
})();
