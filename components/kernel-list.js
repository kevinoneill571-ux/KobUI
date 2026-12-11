/* <kernel-list> — a list of rows to pick one from, with an optional search field that filters it. Standalone: no imports, no globals.
   Attributes: items("Title;subtitle;meta|Title 2;…") value(index, -1 = none) search placeholder("Search") empty("No matches") disabled
     Each row is up to three lines split by ";": a bold title, an accent subtitle and a dim meta line
     (Handoff Desk's brief inbox and Decision Finder results: project, title, date).
     search = show a filter field above the rows; it matches any of a row's lines, ignoring case.
   Events:     input {query, visible:[indices]} as the search text changes
               change {value, text} when a row is picked
   Keys:       Up/Down move the pick through the visible rows, Home/End jump; Enter in the search field picks the first match
   Styling:    --kernel-accent --kernel-text --kernel-dim --kernel-btn --kernel-outline --kernel-bg, --width --height */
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
.r{all:unset;box-sizing:border-box;display:flex;flex-direction:column;gap:3px;padding:8px 9px;border-radius:7px;cursor:pointer}
.r:hover{background:color-mix(in srgb,var(--kernel-accent,#3fd1c4) 7%,transparent)}
.r[aria-selected=true]{background:color-mix(in srgb,var(--kernel-accent,#3fd1c4) 16%,transparent)}
.r[hidden]{display:none}
.t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.s{font-size:12px;color:var(--kernel-accent,#3fd1c4);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m{font-size:11px;color:var(--kernel-dim,#8e959e)}
.e{padding:14px 6px;text-align:center;color:var(--kernel-dim,#8e959e)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelList extends HTMLElement {
    static observedAttributes = ['items', 'value', 'search', 'placeholder', 'empty'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><input type="search" part="search" hidden><div class="l" role="listbox" tabindex="0" part="list"></div>`;
      this._q = s.querySelector('input');
      this._l = s.querySelector('.l');
      this._l.addEventListener('click', e => { const r = e.target.closest('.r'); if (r) this._pick(+r.dataset.i); });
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
    get visible() { return [...this._l.querySelectorAll('.r')].filter(r => !r.hidden).map(r => +r.dataset.i); }
    _key(e) {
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
      this._l.querySelectorAll('.r').forEach(r => { r.hidden = !!q && !rows[+r.dataset.i].some(x => x.toLowerCase().includes(q)); if (!r.hidden) shown++; });
      const e = this._l.querySelector('.e');
      e.hidden = shown > 0;
      e.textContent = this.getAttribute('empty') || (rows.length ? 'No matches' : 'Nothing here yet');
    }
    attributeChangedCallback(name) {
      this._q.hidden = !this.hasAttribute('search');
      this._q.placeholder = this.getAttribute('placeholder') || 'Search';
      if (name === 'items' || !this._l.children.length) {
        this._l.innerHTML = '';
        this.rows.forEach((row, i) => {
          const b = document.createElement('button');
          b.className = 'r'; b.dataset.i = i; b.setAttribute('role', 'option'); b.tabIndex = -1; b.setAttribute('part', 'row');
          ['t', 's', 'm'].forEach((c, j) => { if (row[j]) { const d = document.createElement('div'); d.className = c; d.textContent = row[j]; b.append(d); } });
          this._l.append(b);
        });
        const e = document.createElement('div'); e.className = 'e'; this._l.append(e);
      }
      this._l.querySelectorAll('.r').forEach(r => r.setAttribute('aria-selected', +r.dataset.i === this.value));
      this._filter();
    }
  }
  customElements.define(TAG, KernelList);
})();
