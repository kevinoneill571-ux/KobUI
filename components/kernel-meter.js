/* <kernel-meter> — level meter bar with peak hold. Display only. Standalone: no imports, no globals.
   Attributes: value (dB) min(-60) max(+6) hold(ms, 0 = off; default 1200) orientation(vertical|horizontal) label
   Property:   value — set it as often as you like (e.g. every animation frame)
   Styling:    --kernel-meter-low --kernel-meter-mid --kernel-meter-high --kernel-track --kernel-dim, --length --thickness
   Colour zones: green below -12 dB, yellow to -3 dB, red above (relative to min..max). */
(() => {
  const TAG = 'kernel-meter';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:4px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.t{position:relative;width:var(--thickness,10px);height:var(--length,150px);border-radius:2px;overflow:hidden;background:var(--kernel-track,#2a2e35)}
:host([orientation=horizontal]) .t{width:var(--length,160px);height:var(--thickness,10px)}
.f{position:absolute;inset:0;background:linear-gradient(to top,var(--kernel-meter-low,#52b56e) 0 var(--a),var(--kernel-meter-mid,#e5c049) var(--a) var(--b),var(--kernel-meter-high,#e0574a) var(--b));clip-path:inset(var(--cut) 0 0 0)}
:host([orientation=horizontal]) .f{background:linear-gradient(to right,var(--kernel-meter-low,#52b56e) 0 var(--a),var(--kernel-meter-mid,#e5c049) var(--a) var(--b),var(--kernel-meter-high,#e0574a) var(--b));clip-path:inset(0 var(--cut) 0 0)}
.p{position:absolute;left:0;right:0;height:2px;background:var(--kernel-text,#dadde1)}
:host([orientation=horizontal]) .p{top:0;bottom:0;width:2px;height:auto}
.lab{text-transform:uppercase}`;

  class KernelMeter extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "dB level bar with peak hold (display)", apps: ["SSL strip"], events: [] };
    static observedAttributes = ['value', 'min', 'max', 'label'];
    constructor() {
      super();
      this._v = -Infinity; this._peak = -Infinity; this._at = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="t" role="meter" part="track"><div class="f" part="fill"></div><div class="p" part="peak"></div></div><span class="lab" part="label"></span>`;
      this.$ = sel => s.querySelector(sel);
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get min() { return this._n('min', -60); }
    get max() { return this._n('max', 6); }
    get value() { return this._v; }
    set value(db) {
      this._v = +db; const now = performance.now(), hold = this._n('hold', 1200);
      if (this._v >= this._peak || now - this._at > hold) { this._peak = this._v; this._at = now; }
      this._render();
    }
    _p(db) { return Math.min(1, Math.max(0, (db - this.min) / (this.max - this.min))); }
    attributeChangedCallback(name) { if (name === 'value') this.value = this._n('value', -Infinity); else this._render(); }
    _render() {
      const h = this.getAttribute('orientation') === 'horizontal', p = this._p(this._v), pk = this._p(this._peak);
      const f = this.$('.f');
      f.style.setProperty('--cut', `${(1 - p) * 100}%`);
      f.style.setProperty('--a', `${this._p(-12) * 100}%`); f.style.setProperty('--b', `${this._p(-3) * 100}%`);
      const peak = this.$('.p'); peak.hidden = this._n('hold', 1200) <= 0 || pk <= 0;
      peak.style.cssText = h ? `left:calc(${pk * 100}% - 2px)` : `bottom:calc(${pk * 100}% - 2px)`;
      this.$('.lab').textContent = this.getAttribute('label') || '';
      const t = this.$('.t');
      t.setAttribute('aria-label', this.getAttribute('label') || 'level');
      t.setAttribute('aria-valuemin', this.min); t.setAttribute('aria-valuemax', this.max);
      t.setAttribute('aria-valuenow', Number.isFinite(this._v) ? this._v.toFixed(1) : this.min);
    }
  }
  customElements.define(TAG, KernelMeter);
})();
