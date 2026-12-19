/* <kernel-bar> — thin horizontal bar with an optional target marker. Display only. Standalone.
   Covers: SSL drum-gate attenuation bar (origin=end), the practice tracker's tempo track (start → goal).
   Attributes: value min(0) max(1) target origin(start|end) label readout
     readout = text shown at the right (e.g. "112 / 140 BPM"); omit to hide
   Styling:    --kernel-accent --kernel-target --kernel-track --kernel-text --kernel-dim, --thickness */
(() => {
  const TAG = 'kernel-bar';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#dadde1)}
.top{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px}
.top:empty,.top.none{display:none}
.lab{color:var(--kernel-dim,#8e959e);text-transform:uppercase;font-size:11px}
.ro{font-variant-numeric:tabular-nums;white-space:nowrap}
.t{position:relative;height:var(--thickness,8px);border-radius:99px;background:var(--kernel-track,#2a2e35)}
.f{position:absolute;top:0;bottom:0;border-radius:99px;background:var(--kernel-accent,#e8a33d);transition:width .08s}
.g{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--kernel-target,#d9ac45)}`;

  class KernelBar extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "thin bar with target marker (display)", apps: ["Practice tracker", "SSL strip"], events: [] };
    static observedAttributes = ['value', 'min', 'max', 'target', 'origin', 'label', 'readout'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="top"><span class="lab" part="label"></span><span class="ro" part="readout"></span></div><div class="t" role="meter" part="track"><div class="f" part="fill"></div><div class="g" part="target"></div></div>`;
      this.$ = sel => s.querySelector(sel);
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get value() { return this._n('value', 0); }
    set value(v) { this.setAttribute('value', v); }
    _p(v) { const a = this._n('min', 0), b = this._n('max', 1); return Math.min(1, Math.max(0, (v - a) / (b - a || 1))) * 100; }
    attributeChangedCallback() {
      const p = this._p(this.value), end = this.getAttribute('origin') === 'end';
      this.$('.f').style.cssText = end ? `right:0;width:${p}%` : `left:0;width:${p}%`;
      const g = this.$('.g'); g.hidden = !this.hasAttribute('target'); g.style.left = this._p(this._n('target', 0)) + '%';
      const lab = this.getAttribute('label') || '', ro = this.getAttribute('readout') || '';
      this.$('.lab').textContent = lab; this.$('.ro').textContent = ro;
      this.$('.top').classList.toggle('none', !lab && !ro);
      const t = this.$('.t'); t.setAttribute('aria-label', lab || 'bar'); t.setAttribute('aria-valuenow', this.value);
    }
  }
  customElements.define(TAG, KernelBar);
})();
