/* <kernel-fader> — linear slider / channel fader. Standalone: no imports, no globals besides its tag.
   Attributes: value min max step default home orientation(vertical|horizontal) label unit decimals disabled
     home = where the fill starts (omit: fills from min; middle: bipolar, e.g. pan)
   Events:   input {value} while moving · change {value} on release
   Gestures: drag the cap (relative, Shift = fine) · click the track to jump · wheel · arrows · double-click = default
   Styling:  --kernel-accent --kernel-track --kernel-cap --kernel-text --kernel-dim, --length --thickness */
(() => {
  const TAG = 'kernel-fader';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:4px;font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#dadde1);user-select:none;-webkit-user-select:none;touch-action:none}
:host([orientation=horizontal]){flex-direction:row;gap:10px}
.rail{position:relative;width:var(--thickness,36px);height:var(--length,150px);outline:none;cursor:pointer}
:host([orientation=horizontal]) .rail{width:var(--length,160px);height:var(--thickness,30px)}
.rail:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e8a33d);border-radius:4px}
.slot{position:absolute;inset:0 calc(50% - 3px);border-radius:3px;background:var(--kernel-track,#2a2e35)}
:host([orientation=horizontal]) .slot{inset:calc(50% - 3px) 0}
.fill{position:absolute;left:calc(50% - 3px);width:6px;border-radius:3px;background:var(--kernel-accent,#e8a33d)}
:host([orientation=horizontal]) .fill{top:calc(50% - 3px);height:6px;left:auto;width:auto}
.cap{position:absolute;left:0;right:0;height:18px;margin-top:-9px;border-radius:3px;cursor:ns-resize;
background:linear-gradient(var(--kernel-cap,#3a3f47) 0 44%,var(--kernel-pointer,#fff) 44% 56%,var(--kernel-cap,#3a3f47) 56%);box-shadow:0 2px 4px #0008}
:host([orientation=horizontal]) .cap{top:0;bottom:0;left:auto;right:auto;width:14px;height:auto;margin:0 0 0 -7px;cursor:ew-resize;
background:linear-gradient(90deg,var(--kernel-cap,#3a3f47) 0 40%,var(--kernel-pointer,#fff) 40% 60%,var(--kernel-cap,#3a3f47) 60%)}
.lab{color:var(--kernel-dim,#8e959e);font-size:11px;text-transform:uppercase}
.val{font-variant-numeric:tabular-nums;min-width:4ch;text-align:center}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelFader extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "turn", does: "linear value, vertical/horizontal (SSL strip fader; Slice Lab & SliceBox Click level, horizontal)", apps: ["SSL strip", "Slice Lab"], events: ["input", "change"] };
    static observedAttributes = ['value', 'min', 'max', 'step', 'home', 'label', 'unit', 'decimals', 'orientation'];
    constructor() {
      super();
      this._v = 0; this.format = null;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><span class="lab" part="label"></span>
<div class="rail" tabindex="0" role="slider" part="rail"><div class="slot"></div><div class="fill"></div><div class="cap" part="cap"></div></div>
<span class="val" part="value"></span>`;
      this.$ = sel => s.querySelector(sel);
      const rail = this.$('.rail');
      let last = 0, pos = 0, dragging = false;
      const coord = e => this._h ? e.clientX : -e.clientY;
      rail.addEventListener('pointerdown', e => {
        if (e.button) return;
        try { rail.setPointerCapture(e.pointerId); } catch {}; rail.focus(); dragging = true;
        if (e.target !== this.$('.cap')) {
          const r = rail.getBoundingClientRect();
          this._set(this._val(this._h ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height), 'input');
        }
        last = coord(e); pos = this._pos(this._v);
      });
      rail.addEventListener('pointermove', e => {
        if (!dragging) return;
        const r = rail.getBoundingClientRect(), len = this._h ? r.width : r.height;
        pos = Math.min(1, Math.max(0, pos + (coord(e) - last) / len * (e.shiftKey ? .1 : 1)));
        last = coord(e);
        this._set(this._val(pos), 'input');
      });
      const up = () => { if (dragging) { dragging = false; this._emit('change'); } };
      rail.addEventListener('pointerup', up); rail.addEventListener('pointercancel', up);
      rail.addEventListener('dblclick', () => { this._set(this._def(), 'input'); this._emit('change'); });
      rail.addEventListener('wheel', e => { e.preventDefault(); this._nudge(e.deltaY < 0 ? 1 : -1, e.shiftKey); this._emit('change'); }, { passive: false });
      rail.addEventListener('keydown', e => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); this._nudge(d, e.shiftKey); this._emit('change'); }
      });
    }
    get _h() { return this.getAttribute('orientation') === 'horizontal'; }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get min() { return this._n('min', 0); }
    get max() { return this._n('max', 1); }
    get step() { return this._n('step', 0); }
    get value() { return this._v; }
    set value(v) { this._v = this._clamp(+v); this._render(); }
    _def() { return this._n('default', this._n('value', this._n('home', this.min))); }
    _clamp(v) {
      const { min, max, step } = this;
      if (step > 0) v = min + Math.round((v - min) / step) * step;
      return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
    }
    _pos(v) { return (v - this.min) / (this.max - this.min || 1); }
    _val(p) { return this.min + Math.min(1, Math.max(0, p)) * (this.max - this.min); }
    _nudge(dir, fine) {
      const s = this.step;
      this._set(s > 0 && !fine ? this._v + dir * s : this._val(this._pos(this._v) + dir * (fine ? .002 : .01)), 'input');
    }
    _set(v, ev) { const n = this._clamp(v); if (n === this._v) return; this._v = n; this._render(); this._emit(ev); }
    _emit(type) { this.dispatchEvent(new CustomEvent(type, { detail: { value: this._v }, bubbles: true, composed: true })); }
    text(v = this._v) {
      if (this.format) return this.format(v);
      const d = this.hasAttribute('decimals') ? this._n('decimals', 0) : (this.step >= 1 ? 0 : 2);
      return v.toFixed(d) + (this.getAttribute('unit') || '');
    }
    attributeChangedCallback(name) {
      if (name === 'value') this._v = this._clamp(this._n('value', this.min));
      this._render();
    }
    _render() {
      const p = this._pos(this._v) * 100, h0 = this._pos(this._clamp(this._n('home', this.min))) * 100;
      const lo = Math.min(p, h0), hi = Math.max(p, h0), cap = this.$('.cap'), fill = this.$('.fill');
      if (this._h) { cap.style.cssText = `left:${p}%`; fill.style.cssText = `left:${lo}%;width:${hi - lo}%`; }
      else { cap.style.cssText = `top:${100 - p}%`; fill.style.cssText = `bottom:${lo}%;height:${hi - lo}%`; }
      const lab = this.getAttribute('label') || '';
      this.$('.lab').textContent = lab; this.$('.lab').hidden = !lab;
      this.$('.val').textContent = this.text();
      const r = this.$('.rail');
      r.setAttribute('aria-label', lab || 'fader'); r.setAttribute('aria-orientation', this._h ? 'horizontal' : 'vertical');
      r.setAttribute('aria-valuemin', this.min); r.setAttribute('aria-valuemax', this.max);
      r.setAttribute('aria-valuenow', this._v); r.setAttribute('aria-valuetext', this.text());
    }
  }
  customElements.define(TAG, KernelFader);
})();
