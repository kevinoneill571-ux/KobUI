/* <kernel-knob> — rotary control. Standalone: no imports, no globals besides its tag.
   Attributes: value min max step default home label unit decimals disabled
     home  = where the fill starts and the 12 o'clock point. Omit for a normal knob (fills from min);
             set to the middle for bipolar; set anywhere for uneven halves (e.g. tempo 10..100..200).
   Events:   input  {value} while turning · change {value} on release
   Gestures: drag up/down (Shift = fine) · wheel · arrow keys · double-click = default
   Styling:  --kernel-accent --kernel-track --kernel-face --kernel-outline --kernel-pointer --kernel-text --kernel-dim, --size */
(() => {
  const TAG = 'kernel-knob';
  if (customElements.get(TAG)) return;
  const SWEEP = 135;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:3px;width:var(--size,60px);font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#dadde1);user-select:none;-webkit-user-select:none;touch-action:none}
svg{width:100%;aspect-ratio:1;display:block;cursor:ns-resize;outline:none;border-radius:50%;overflow:visible}
svg:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e8a33d)}
.track{stroke:var(--kernel-track,#2a2e35)}.fill{stroke:var(--kernel-accent,#e8a33d)}
.face{fill:var(--kernel-face,#23272d);stroke:var(--kernel-outline,#444a53)}
svg:hover .face{stroke:var(--kernel-dim,#8e959e)}
.ptr{stroke:var(--kernel-pointer,#fff)}.tick{stroke:var(--kernel-dim,#8e959e)}
.lab{color:var(--kernel-dim,#8e959e);font-size:11px;text-transform:uppercase}
.val{font-variant-numeric:tabular-nums}
:host([disabled]){opacity:.45;pointer-events:none}`;
  const pt = (a, r) => { const t = a * Math.PI / 180; return [50 + r * Math.sin(t), 50 - r * Math.cos(t)]; };
  const arc = (a0, a1, r) => {
    if (Math.abs(a1 - a0) < .01) return '';
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
    return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };

  class KernelKnob extends HTMLElement {
    static observedAttributes = ['value', 'min', 'max', 'step', 'home', 'label', 'unit', 'decimals'];
    constructor() {
      super();
      this._v = 0; this.format = null;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><svg viewBox="0 0 100 100" tabindex="0" role="slider" part="dial">
<path class="track" fill="none" stroke-width="7" stroke-linecap="round"/><path class="fill" fill="none" stroke-width="7" stroke-linecap="round"/>
<line class="tick" stroke-width="2.5" x1="50" y1="0" x2="50" y2="7" visibility="hidden"/>
<circle class="face" cx="50" cy="50" r="33" stroke-width="1.5"/><line class="ptr" x1="50" y1="50" stroke-width="5" stroke-linecap="round"/></svg>
<span class="lab" part="label"></span><span class="val" part="value"></span>`;
      this.$ = sel => s.querySelector(sel);
      const svg = this.$('svg');
      let lastY = 0, pos = 0, dragging = false;
      svg.addEventListener('pointerdown', e => {
        if (e.button) return;
        try { svg.setPointerCapture(e.pointerId); } catch {}; svg.focus();
        dragging = true; lastY = e.clientY; pos = this._pos(this._v);
      });
      svg.addEventListener('pointermove', e => {
        if (!dragging) return;
        pos = Math.min(1, Math.max(0, pos + (lastY - e.clientY) / 200 * (e.shiftKey ? 0.1 : 1)));
        lastY = e.clientY;
        this._set(this._val(pos), 'input');
      });
      const up = () => { if (dragging) { dragging = false; this._emit('change'); } };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      svg.addEventListener('dblclick', () => { this._set(this._def(), 'input'); this._emit('change'); });
      svg.addEventListener('wheel', e => {
        e.preventDefault();
        this._nudge(e.deltaY < 0 ? 1 : -1, e.shiftKey); this._emit('change');
      }, { passive: false });
      svg.addEventListener('keydown', e => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); this._nudge(d, e.shiftKey); this._emit('change'); }
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); this._set(e.key === 'Home' ? this.min : this.max, 'input'); this._emit('change'); }
      });
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get min() { return this._n('min', 0); }
    get max() { return this._n('max', 1); }
    get step() { return this._n('step', 0); }
    get home() { return this.hasAttribute('home') ? this._n('home', this.min) : null; }
    get value() { return this._v; }
    set value(v) { this._v = this._clamp(+v); this._render(); }
    _def() { return this._n('default', this._n('value', this.home ?? this.min)); }
    _clamp(v) {
      const { min, max, step } = this;
      if (step > 0) v = min + Math.round((v - min) / step) * step;
      return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
    }
    /* position 0..1 along the sweep, honouring uneven halves around home */
    _pos(v) {
      const { min, max } = this, h = this.home;
      if (h === null || h <= min || h >= max) return (v - min) / (max - min || 1);
      return v >= h ? .5 + .5 * (v - h) / (max - h) : .5 - .5 * (h - v) / (h - min);
    }
    _val(p) {
      p = Math.min(1, Math.max(0, p));
      const { min, max } = this, h = this.home;
      if (h === null || h <= min || h >= max) return min + p * (max - min);
      return p >= .5 ? h + (p - .5) * 2 * (max - h) : h - (.5 - p) * 2 * (h - min);
    }
    _nudge(dir, fine) {
      const s = this.step;
      this._set(s > 0 && !fine ? this._v + dir * s : this._val(this._pos(this._v) + dir * (fine ? .002 : .01)), 'input');
    }
    _set(v, ev) {
      const n = this._clamp(v);
      if (n === this._v) return;
      this._v = n; this._render(); this._emit(ev);
    }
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
      const h = this.home, a = this._pos(this._v) * 2 * SWEEP - SWEEP;
      const a0 = h === null ? -SWEEP : this._pos(h) * 2 * SWEEP - SWEEP;
      this.$('.track').setAttribute('d', arc(-SWEEP, SWEEP, 44));
      this.$('.fill').setAttribute('d', arc(Math.min(a0, a), Math.max(a0, a), 44));
      this.$('.tick').setAttribute('visibility', h === null ? 'hidden' : 'visible');
      const [x, y] = pt(a, 26);
      this.$('.ptr').setAttribute('x2', x); this.$('.ptr').setAttribute('y2', y);
      const lab = this.getAttribute('label') || '';
      this.$('.lab').textContent = lab;
      this.$('.val').textContent = this.text();
      const svg = this.$('svg');
      svg.setAttribute('aria-label', lab || 'knob');
      svg.setAttribute('aria-valuemin', this.min); svg.setAttribute('aria-valuemax', this.max);
      svg.setAttribute('aria-valuenow', this._v); svg.setAttribute('aria-valuetext', this.text());
    }
  }
  customElements.define(TAG, KernelKnob);
})();
