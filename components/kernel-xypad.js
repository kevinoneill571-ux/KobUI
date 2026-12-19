/* <kernel-xypad> — two values on one plane. Standalone: no imports, no globals.
   Attributes: x y (0..1) default-x default-y label disabled
   Events:     input {x,y} while moving · change {x,y} on release
   Gestures:   press jumps the handle to the pointer, then drag (Shift = fine) · arrows · double-click = defaults
   Styling:    --kernel-accent --kernel-screen --kernel-grid --kernel-dim, --width --height */
(() => {
  const TAG = 'kernel-xypad';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,160px);font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e);user-select:none;-webkit-user-select:none;touch-action:none}
.pad{position:relative;height:var(--height,160px);border-radius:6px;cursor:crosshair;outline:none;overflow:hidden;
background:linear-gradient(var(--kernel-grid,#ffffff0d) 1px,transparent 1px) 0 0/25% 25%,linear-gradient(90deg,var(--kernel-grid,#ffffff0d) 1px,transparent 1px) 0 0/25% 25%,var(--kernel-screen,#1c1e22);
border:1px solid var(--kernel-outline,#444a53)}
.pad:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e8a33d)}
.h,.v{position:absolute;background:color-mix(in srgb,var(--kernel-accent,#e8a33d) 45%,transparent)}
.h{left:0;right:0;height:1px}.v{top:0;bottom:0;width:1px}
.dot{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:var(--kernel-accent,#e8a33d);box-shadow:0 0 0 4px color-mix(in srgb,var(--kernel-accent,#e8a33d) 25%,transparent)}
.lab{display:flex;justify-content:space-between;margin-top:5px;text-transform:uppercase;font-variant-numeric:tabular-nums}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelXYPad extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "turn", does: "two values 0..1 on a plane", apps: ["openflowfm/widgets"], events: ["input", "change"] };
    static observedAttributes = ['x', 'y', 'label'];
    constructor() {
      super();
      this._x = .5; this._y = .5;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="pad" tabindex="0" role="group" part="pad"><div class="h"></div><div class="v"></div><div class="dot" part="handle"></div></div><div class="lab"><span class="l"></span><span class="n"></span></div>`;
      this.$ = sel => s.querySelector(sel);
      const pad = this.$('.pad');
      let drag = false, lx = 0, ly = 0;
      pad.addEventListener('pointerdown', e => {
        if (e.button) return;
        try { pad.setPointerCapture(e.pointerId); } catch {}; pad.focus(); drag = true;
        const r = pad.getBoundingClientRect();
        this._set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, 'input');
        lx = e.clientX; ly = e.clientY;
      });
      pad.addEventListener('pointermove', e => {
        if (!drag) return;
        const r = pad.getBoundingClientRect(), k = e.shiftKey ? .1 : 1;
        this._set(this._x + (e.clientX - lx) / r.width * k, this._y - (e.clientY - ly) / r.height * k, 'input');
        lx = e.clientX; ly = e.clientY;
      });
      const up = () => { if (drag) { drag = false; this._emit('change'); } };
      pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
      pad.addEventListener('dblclick', () => { this._set(this._n('default-x', .5), this._n('default-y', .5), 'input'); this._emit('change'); });
      pad.addEventListener('keydown', e => {
        const k = e.shiftKey ? .002 : .02, m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, k], ArrowDown: [0, -k] }[e.key];
        if (m) { e.preventDefault(); this._set(this._x + m[0], this._y + m[1], 'input'); this._emit('change'); }
      });
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get x() { return this._x; } set x(v) { this._x = this._c(v); this._render(); }
    get y() { return this._y; } set y(v) { this._y = this._c(v); this._render(); }
    _c(v) { return Math.min(1, Math.max(0, +v || 0)); }
    _set(x, y, ev) {
      x = this._c(x); y = this._c(y);
      if (x === this._x && y === this._y) return;
      this._x = x; this._y = y; this._render(); this._emit(ev);
    }
    _emit(type) { this.dispatchEvent(new CustomEvent(type, { detail: { x: this._x, y: this._y }, bubbles: true, composed: true })); }
    attributeChangedCallback(name) {
      if (name === 'x') this._x = this._c(this._n('x', .5));
      if (name === 'y') this._y = this._c(this._n('y', .5));
      this._render();
    }
    _render() {
      const X = this._x * 100, Y = (1 - this._y) * 100;
      this.$('.dot').style.cssText = `left:${X}%;top:${Y}%`;
      this.$('.h').style.top = Y + '%'; this.$('.v').style.left = X + '%';
      this.$('.l').textContent = this.getAttribute('label') || '';
      this.$('.n').textContent = `${this._x.toFixed(2)} · ${this._y.toFixed(2)}`;
      this.$('.pad').setAttribute('aria-label', `${this.getAttribute('label') || 'XY pad'}: x ${this._x.toFixed(2)}, y ${this._y.toFixed(2)}`);
    }
  }
  customElements.define(TAG, KernelXYPad);
})();
