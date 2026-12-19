/* <kernel-checklist> — a list of requirements, each marked met, not met, unknown or n/a, with an optional note. Standalone: no imports, no globals.
   Attributes: items = one item per line: "Text|status|note"   (status: met, fail, unknown, na; note optional)
               title = optional heading above the list
               selectable = rows can be picked; the picked row is outlined
               value = index of the picked row (with selectable)
   Property:   .items = [{text, status, note}]  (same as the attribute, without escaping worries)
   Events:     change {value, item}  when a row is picked (selectable only)
   Keys:       arrows move the pick, Enter/Space picks the focused row
   Came from:  Implant Review Assistant (FDA indication criteria: each requirement met, not met or not documented)
   Styling:    --kernel-good --kernel-bad --kernel-warn --kernel-dim --kernel-text --kernel-outline --kernel-bg --kernel-accent --kernel-font */
(() => {
  const TAG = 'kernel-checklist';
  if (customElements.get(TAG)) return;
  const MARK = { met: '✓', fail: '✕', unknown: '?', na: '–' };
  const SAY = { met: 'Met', fail: 'Not met', unknown: 'Not documented', na: 'Not applicable' };
  const css = `
:host{display:block;font:14px/1.35 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
h4{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--kernel-dim,#8e959e)}
ul{list-style:none;margin:0;padding:0;border:1px solid var(--kernel-outline,#444a53);border-radius:6px;overflow:hidden;background:var(--kernel-bg,transparent)}
li{display:grid;grid-template-columns:22px 1fr;gap:8px;padding:8px 10px;align-items:start}
li+li{border-top:1px solid var(--kernel-outline,#444a53)}
.m{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;color:#fff;margin-top:1px}
[data-s=met] .m{background:var(--kernel-good,#2f9e5b)}
[data-s=fail] .m{background:var(--kernel-bad,#d23b3b)}
[data-s=unknown] .m{background:var(--kernel-warn,#d99a1e);color:#1c1c1c}
[data-s=na] .m{background:var(--kernel-outline,#444a53)}
[data-s=na] .t{color:var(--kernel-dim,#8e959e)}
.n{display:block;margin-top:2px;font-size:12.5px;color:var(--kernel-dim,#8e959e)}
:host([selectable]) li{cursor:pointer}
:host([selectable]) li:hover{background:rgba(127,127,127,.08)}
li[aria-selected=true]{box-shadow:inset 3px 0 0 var(--kernel-accent,#e5203a);background:rgba(127,127,127,.10)}
li:focus-visible{outline:2px solid var(--kernel-accent,#e5203a);outline-offset:-2px}`;

  class KernelChecklist extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "requirements marked met / not met / not documented / n/a, each with a note; `selectable` to pick a row (Implant Review Assistant)", apps: ["Implant Review Assistant"], events: ["change"] };
    static observedAttributes = ['items', 'title', 'value', 'selectable'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><h4 part="title" hidden></h4><ul part="list"></ul>`;
      this._h = s.querySelector('h4'); this._u = s.querySelector('ul');
      this._u.addEventListener('click', e => { const li = e.target.closest('li'); if (li) this._pick(+li.dataset.i); });
      this._u.addEventListener('keydown', e => {
        if (!this.hasAttribute('selectable')) return;
        const li = e.target.closest('li'); if (!li) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._pick(+li.dataset.i); return; }
        const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
        e.preventDefault(); this._u.children[Math.max(0, Math.min(this._u.children.length - 1, +li.dataset.i + d))]?.focus();
      });
    }
    get items() {
      if (this._items) return this._items;
      return (this.getAttribute('items') || '').split('\n').map(l => l.trim()).filter(Boolean)
        .map(l => { const [text, status, ...note] = l.split('|'); return { text, status: (status || 'unknown').trim(), note: note.join('|') }; });
    }
    set items(a) { this._items = Array.isArray(a) ? a : null; this._render(); }
    get value() { const v = parseInt(this.getAttribute('value')); return Number.isFinite(v) ? v : -1; }
    set value(v) { this.setAttribute('value', v); }
    _pick(i) {
      if (!this.hasAttribute('selectable') || i === this.value) return;
      this.value = i;
      this.dispatchEvent(new CustomEvent('change', { detail: { value: i, item: this.items[i] }, bubbles: true, composed: true }));
    }
    attributeChangedCallback() { this._render(); }
    connectedCallback() { this._render(); }
    _render() {
      const t = this.getAttribute('title'); this._h.hidden = !t; this._h.textContent = t || '';
      const sel = this.hasAttribute('selectable'), v = this.value;
      this._u.setAttribute('role', sel ? 'listbox' : 'list');
      this._u.innerHTML = '';
      this.items.forEach((it, i) => {
        const s = MARK[it.status] ? it.status : 'unknown';
        const li = document.createElement('li');
        li.dataset.i = i; li.dataset.s = s; li.setAttribute('part', 'item');
        li.setAttribute('role', sel ? 'option' : 'listitem');
        if (sel) { li.tabIndex = i === Math.max(v, 0) ? 0 : -1; li.setAttribute('aria-selected', i === v); }
        const m = document.createElement('span'); m.className = 'm'; m.textContent = MARK[s]; m.title = SAY[s]; m.setAttribute('aria-label', SAY[s]);
        const t2 = document.createElement('span'); t2.className = 't'; t2.textContent = it.text || '';
        if (it.note) { const n = document.createElement('span'); n.className = 'n'; n.textContent = it.note; t2.appendChild(n); }
        li.append(m, t2); this._u.appendChild(li);
      });
    }
  }
  customElements.define(TAG, KernelChecklist);
})();
