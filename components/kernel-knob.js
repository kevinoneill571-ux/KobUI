/* <kernel-knob> — rotary control. Standalone: no imports, no globals besides its tag.
   Attributes: value min max step default home label unit decimals options disabled editable ticks
     home    = where the fill starts and the 12 o'clock point. Omit for a normal knob (fills from min);
               set to the middle for bipolar; set anywhere for uneven halves (e.g. tempo 10..100..200).
     options = "OFF|Detune|Wah" turns it into a stepped selector: value is the index (0..n-1), the
               readout shows the name, and a dot marks each step. min/max/step are ignored.
     editable = click the readout to type a value; Enter sets it, Esc cancels. A k suffix means ×1000
               ("1.2k", "1.2 kHz"). From Red-Shift's typed pitch and cutoff readouts.
     ticks    = "16" draws a scale of 17 marks round the dial, every 4th longer, home's mark brightest (Red-Shift).
     mod      = how far a modulator (an LFO) moves it, as a share of the range each way (0..1): draws a thin
               ring outside the dial over that reach. mod-pos (-1..1) puts a dot where the modulator has it now.
               The knob's own value doesn't change (Slice Lab Bass LFO).
   Events:   input  {value[, option]} while turning · change {value[, option]} on release
   Gestures: drag up/down (Shift = fine) · wheel · arrow keys · double-click = default
   Styling:  --kernel-mod (modulation ring) --kernel-accent --kernel-track --kernel-face --kernel-outline --kernel-pointer --kernel-text --kernel-dim, --size */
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
.ptr{stroke:var(--kernel-pointer,#fff)}.mod{stroke:var(--kernel-mod,#38d6e0);opacity:.6}.modpos{fill:var(--kernel-mod,#38d6e0)}.tick{stroke:var(--kernel-dim,#8e959e)}
.steps circle{fill:var(--kernel-dim,#8e959e);opacity:.55}.steps circle.on{opacity:1;fill:var(--kernel-accent,#e8a33d)}
.lab{color:var(--kernel-dim,#8e959e);font-size:11px;text-transform:uppercase}
.val{font-variant-numeric:tabular-nums}
:host([editable]) .val{cursor:text;border-bottom:1px dotted var(--kernel-dim,#8e959e)}
.ed{width:100%;box-sizing:border-box;font:inherit;text-align:center;color:inherit;background:var(--kernel-face,#23272d);border:1px solid var(--kernel-accent,#e8a33d);border-radius:3px;padding:0 2px;outline:none}
.ed[hidden],.val[hidden]{display:none}
.scale line{stroke:var(--kernel-dim,#8e959e);opacity:.6}.scale line.major{opacity:1}.scale line.home{stroke:var(--kernel-pointer,#fff);opacity:1}
:host([disabled]){opacity:.45;pointer-events:none}`;
  const pt = (a, r) => { const t = a * Math.PI / 180; return [50 + r * Math.sin(t), 50 - r * Math.cos(t)]; };
  const arc = (a0, a1, r) => {
    if (Math.abs(a1 - a0) < .01) return '';
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
    return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };

  class KernelKnob extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "turn", does: "rotary value (plain, bipolar, or uneven halves via `home`); a stepped named selector with `options`; `editable` typed readout and `ticks` scale (Red-Shift); `mod` / `mod-pos` draw a modulator's reach and position as a ring (Slice Lab Bass LFO)", apps: ["SSL strip", "Slice Lab", "CrystalShift", "Red-Shift"], events: ["input", "change"] };
    static observedAttributes = ['value', 'min', 'max', 'step', 'home', 'label', 'unit', 'decimals', 'options', 'ticks', 'mod', 'mod-pos'];
    constructor() {
      super();
      this._v = 0; this.format = null;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><svg viewBox="0 0 100 100" tabindex="0" role="slider" part="dial">
<path class="track" fill="none" stroke-width="7" stroke-linecap="round"/><path class="fill" fill="none" stroke-width="7" stroke-linecap="round"/>
<path class="mod" fill="none" stroke-width="3" stroke-linecap="round"/><circle class="modpos" r="4" visibility="hidden"/><g class="scale"></g><line class="tick" stroke-width="2.5" x1="50" y1="0" x2="50" y2="7" visibility="hidden"/><g class="steps"></g>
<circle class="face" cx="50" cy="50" r="33" stroke-width="1.5"/><line class="ptr" x1="50" y1="50" stroke-width="5" stroke-linecap="round"/></svg>
<span class="lab" part="label"></span><span class="val" part="value"></span><input class="ed" part="editor" hidden>`;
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
      const val = this.$('.val'), ed = this.$('.ed');
      const close = commit => {
        if (ed.hidden) return;
        const m = ed.value.trim().replace(',', '.').replace('−', '-').match(/^([-+]?\d*\.?\d+)\s*(k)?/i);
        ed.hidden = true; val.hidden = false;
        if (commit && m && !this.options) {
          const before = this._v;
          this._set(parseFloat(m[1]) * (m[2] ? 1000 : 1), 'input');
          if (this._v !== before) this._emit('change');
        }
      };
      val.addEventListener('click', () => {
        if (!this.hasAttribute('editable') || this.options) return;
        ed.value = String(+this._v.toFixed(6)); val.hidden = true; ed.hidden = false; ed.focus(); ed.select();
      });
      ed.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); close(true); }
        else if (e.key === 'Escape') { e.preventDefault(); close(false); }
        e.stopPropagation();
      });
      ed.addEventListener('blur', () => close(true));
      svg.addEventListener('keydown', e => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); this._nudge(d, e.shiftKey); this._emit('change'); }
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); this._set(e.key === 'Home' ? this.min : this.max, 'input'); this._emit('change'); }
      });
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    /* stepped selector: list of names, or null for a normal knob */
    get options() {
      const o = this.getAttribute('options');
      return o ? o.split('|').map(t => t.trim()) : null;
    }
    get option() { const o = this.options; return o ? o[this._v] : undefined; }
    get min() { return this.options ? 0 : this._n('min', 0); }
    get max() { const o = this.options; return o ? Math.max(0, o.length - 1) : this._n('max', 1); }
    get step() { return this.options ? 1 : this._n('step', 0); }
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
    _emit(type) {
      const detail = { value: this._v };
      if (this.options) detail.option = this.option;
      this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
    }
    text(v = this._v) {
      if (this.format) return this.format(v);
      const o = this.options;
      if (o) return o[v] ?? '';
      const d = this.hasAttribute('decimals') ? this._n('decimals', 0) : (this.step >= 1 ? 0 : 2);
      return v.toFixed(d) + (this.getAttribute('unit') || '');
    }
    attributeChangedCallback(name) {
      if (name === 'value' || name === 'options') this._v = this._clamp(this._n('value', this.min));
      this._render();
    }
    _render() {
      const h = this.home, a = this._pos(this._v) * 2 * SWEEP - SWEEP;
      const a0 = h === null ? -SWEEP : this._pos(h) * 2 * SWEEP - SWEEP;
      this.$('.track').setAttribute('d', arc(-SWEEP, SWEEP, 44));
      this.$('.fill').setAttribute('d', arc(Math.min(a0, a), Math.max(a0, a), 44));
      this.$('.tick').setAttribute('visibility', h === null ? 'hidden' : 'visible');
      const o = this.options, g = this.$('.steps');
      if (!o) g.replaceChildren();
      else {
        if (g.childElementCount !== o.length)
          g.replaceChildren(...o.map((_, i) => {
            const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            const [cx, cy] = pt(o.length > 1 ? i / (o.length - 1) * 2 * SWEEP - SWEEP : 0, 55);
            c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', o.length > 16 ? 1.8 : 2.6);
            return c;
          }));
        [...g.children].forEach((c, i) => c.classList.toggle('on', i <= this._v));
      }
      const n = Math.round(this._n('ticks', 0)), sc = this.$('.scale');
      if (n < 1 || o) { sc.replaceChildren(); delete sc.dataset.k; }
      else if (sc.dataset.k !== `${n}:${a0}`) {
        sc.dataset.k = `${n}:${a0}`;
        sc.replaceChildren(...Array.from({ length: n + 1 }, (_, i) => {
          const t = i / n * 2 * SWEEP - SWEEP, major = i % 4 === 0 || i === n;
          const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          const [x1, y1] = pt(t, 51), [x2, y2] = pt(t, major ? 57 : 54);
          l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
          l.setAttribute('stroke-width', major ? 1.6 : 1);
          l.setAttribute('class', h !== null && Math.abs(t - a0) < .5 ? 'home' : major ? 'major' : '');
          return l;
        }));
      }
      const reach = Math.min(1, Math.max(0, this._n('mod', 0))), mp = this.$('.modpos');
      if (reach > 0) {
        const p = this._pos(this._v), at = q => Math.min(1, Math.max(0, q)) * 2 * SWEEP - SWEEP;
        this.$('.mod').setAttribute('d', arc(at(p - reach), at(p + reach), 53));
        const [mx, my] = pt(at(p + reach * Math.min(1, Math.max(-1, this._n('mod-pos', 0)))), 53);
        mp.setAttribute('cx', mx); mp.setAttribute('cy', my); mp.setAttribute('visibility', 'visible');
      } else { this.$('.mod').setAttribute('d', ''); mp.setAttribute('visibility', 'hidden'); }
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
