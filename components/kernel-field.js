/* <kernel-field> — MPC-style data field: small label over a big value. Standalone: no imports, no globals.
   Attributes: value min max step default label unit decimals choices("A|B|C") disabled
     With choices, value is the index and a click opens the menu.
   Events:   input {value,text} while changing · change {value,text} when settled
   Gestures: drag up/down (Shift = fine) · wheel · arrows · double-click to type a number · Enter/Esc
   Styling:  --kernel-focus (outline when selected) --kernel-field --kernel-outline --kernel-text --kernel-dim, --width */
(() => {
  const TAG = 'kernel-field';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;position:relative;width:var(--width,110px);font:500 12px/1.15 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee);user-select:none;-webkit-user-select:none;touch-action:none}
.box{display:grid;gap:2px;padding:6px 9px 7px;border-radius:4px;background:var(--kernel-field,#2b2f36);border:1.5px solid var(--kernel-outline,#444a53);cursor:ns-resize;outline:none}
:host([choices]) .box{cursor:pointer}
.box:focus,.box.on{border-color:var(--kernel-focus,#f0a020)}
.lab{font-size:11px;color:var(--kernel-dim,#8e959e);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.val{font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;justify-content:space-between;gap:4px}
.arrow{font-size:11px;color:var(--kernel-dim,#8e959e);align-self:center}
input{all:unset;width:100%;font-size:20px;font-weight:600;color:var(--kernel-text,#fff)}
ul{position:absolute;z-index:10;left:0;right:0;top:100%;margin:4px 0 0;padding:4px;list-style:none;border-radius:4px;background:var(--kernel-menu,#24272c);border:1px solid var(--kernel-outline,#444a53);box-shadow:0 8px 20px #0009;max-height:220px;overflow:auto}
li{padding:7px 8px;border-radius:3px;font-size:14px;cursor:pointer}
li:hover,li[aria-selected=true]{background:var(--kernel-highlight,#3f95ab)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelField extends HTMLElement {
    static observedAttributes = ['value', 'min', 'max', 'step', 'label', 'unit', 'decimals', 'choices'];
    constructor() {
      super();
      this._v = 0; this.format = null; this.parse = null;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="box" tabindex="0" role="spinbutton" part="box"><span class="lab" part="label"></span><span class="val" part="value"></span></div><ul role="listbox" hidden></ul>`;
      this.$ = sel => s.querySelector(sel);
      const box = this.$('.box');
      let last = 0, acc = 0, dragging = false, moved = false;
      box.addEventListener('pointerdown', e => {
        if (e.button || this._editing) return;
        try { box.setPointerCapture(e.pointerId); } catch {}; box.focus(); dragging = true; moved = false; last = e.clientY; acc = 0;
      });
      box.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dy = last - e.clientY; last = e.clientY;
        if (Math.abs(dy) > 0) moved = true;
        acc += dy * (e.shiftKey ? .1 : 1);
        const per = this._choices ? 12 : 4, steps = Math.trunc(acc / per);
        if (steps) { acc -= steps * per; this._bump(steps, e.shiftKey); }
      });
      box.addEventListener('pointerup', () => {
        if (!dragging) return; dragging = false;
        if (moved) this._emit('change'); else if (this._choices) this._menu(true);
      });
      box.addEventListener('dblclick', () => { if (!this._choices) this._edit(); });
      box.addEventListener('wheel', e => { e.preventDefault(); this._bump(e.deltaY < 0 ? 1 : -1, e.shiftKey); this._emit('change'); }, { passive: false });
      box.addEventListener('keydown', e => {
        if (this._editing) return;
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); this._bump(d, e.shiftKey); this._emit('change'); }
        else if (e.key === 'Enter') { e.preventDefault(); this._choices ? this._menu(true) : this._edit(); }
      });
      box.addEventListener('blur', () => setTimeout(() => { if (!s.activeElement) this._menu(false); }, 120));
      this.$('ul').addEventListener('pointerdown', e => {
        const li = e.target.closest('li'); if (!li) return;
        e.preventDefault(); this._set(+li.dataset.i, 'input'); this._emit('change'); this._menu(false); box.focus();
      });
    }
    get _choices() { const c = this.getAttribute('choices'); return c ? c.split('|') : null; }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get min() { return this._choices ? 0 : this._n('min', 0); }
    get max() { return this._choices ? this._choices.length - 1 : this._n('max', 100); }
    get step() { return this._choices ? 1 : this._n('step', 1); }
    get value() { return this._v; }
    set value(v) { this._v = this._clamp(+v); this._render(); }
    get text() {
      const c = this._choices; if (c) return c[this._v] ?? '';
      if (this.format) return this.format(this._v);
      const d = this.hasAttribute('decimals') ? this._n('decimals', 0) : (this.step >= 1 ? 0 : 2);
      return this._v.toFixed(d) + (this.getAttribute('unit') || '');
    }
    _clamp(v) {
      const { min, max, step } = this;
      if (step > 0) v = min + Math.round((v - min) / step) * step;
      return Math.min(max, Math.max(min, Number.isFinite(v) ? +v.toFixed(10) : min));
    }
    _bump(n, fine) { const s = this.step || 1; this._set(this._v + n * (fine && !this._choices ? s : s * (this._choices ? 1 : Math.max(1, Math.round((this.max - this.min) / s / 200)))), 'input'); }
    _set(v, ev) { const n = this._clamp(v); if (n === this._v) return; this._v = n; this._render(); this._emit(ev); }
    _emit(type) { this.dispatchEvent(new CustomEvent(type, { detail: { value: this._v, text: this.text }, bubbles: true, composed: true })); }
    _edit() {
      const val = this.$('.val'); this._editing = true;
      val.innerHTML = '<input inputmode="decimal">';
      const inp = val.firstChild; inp.value = String(this._v); inp.focus(); inp.select();
      const done = ok => {
        if (!this._editing) return; this._editing = false;
        if (ok) { const v = this.parse ? this.parse(inp.value) : parseFloat(inp.value); if (Number.isFinite(v)) { this._set(v, 'input'); this._emit('change'); } }
        this._render(); this.$('.box').focus();
      };
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
      inp.addEventListener('blur', () => done(true));
    }
    _menu(open) {
      const ul = this.$('ul'), c = this._choices;
      if (!c) return;
      ul.hidden = !open; this.$('.box').classList.toggle('on', open);
      if (open) ul.innerHTML = c.map((t, i) => `<li role="option" data-i="${i}" aria-selected="${i === this._v}"></li>`).join('');
      if (open) ul.querySelectorAll('li').forEach((li, i) => li.textContent = c[i]);
    }
    attributeChangedCallback(name) {
      if (name === 'value') this._v = this._clamp(this._n('value', this.min));
      this._render();
    }
    _render() {
      if (this._editing) return;
      this.$('.lab').textContent = this.getAttribute('label') || '';
      const val = this.$('.val'); val.textContent = this.text;
      if (this._choices) val.insertAdjacentHTML('beforeend', '<span class="arrow">▼</span>');
      const b = this.$('.box');
      b.setAttribute('aria-label', this.getAttribute('label') || 'field');
      b.setAttribute('aria-valuenow', this._v); b.setAttribute('aria-valuetext', this.text);
    }
  }
  customElements.define(TAG, KernelField);
})();
