/* <kernel-lfo> — LFO screen: one cycle of the shape, with a dot that runs along it. Standalone: no imports, no globals.
   Attributes: shape (sine|triangle|saw-up|saw-down|square|random|wander) rate (Hz, default 1) depth (0..1, default 1)
               phase (degrees, start offset) running (it moves; without it the dot holds still) label
     Click the screen to pick a shape from a menu, or scroll on it to step through the shapes.
   Events:   input {value, phase} every frame while running (value -1..1 after depth) · change {shape} when a shape is picked
   Methods:  restart() puts the cycle back to its start (a retriggered note)
   Styling:  --kernel-lfo (curve) --kernel-screen --kernel-outline --kernel-dim --kernel-text --kernel-menu --kernel-highlight, --width --height
   From Slice Lab's Bass page LFO. */
(() => {
  const TAG = 'kernel-lfo';
  if (customElements.get(TAG)) return;
  const SHAPES = ['sine', 'triangle', 'saw-up', 'saw-down', 'square', 'random', 'wander'];
  const NAMES = ['Sine', 'Triangle', 'Saw up', 'Saw down', 'Square', 'Random', 'Wander'];
  const css = `
:host{display:inline-block;position:relative;width:var(--width,220px);font:500 11px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee);user-select:none;-webkit-user-select:none}
.box{position:relative;height:var(--height,80px);border-radius:4px;background:var(--kernel-screen,#1c1e22);border:1px solid var(--kernel-outline,#33373e);cursor:pointer;outline:none}
.box:focus-visible{border-color:var(--kernel-lfo,#38d6e0)}
svg{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);overflow:visible}
.axis{stroke:var(--kernel-outline,#33373e)}.curve{fill:none;stroke:var(--kernel-lfo,#38d6e0);stroke-width:2;vector-effect:non-scaling-stroke;opacity:.85}
.dot{fill:#fff}
.name{position:absolute;top:4px;right:8px;color:var(--kernel-dim,#8e959e);text-transform:uppercase;letter-spacing:.03em}
.lab{position:absolute;top:4px;left:8px;color:var(--kernel-dim,#8e959e);text-transform:uppercase}
ul{position:absolute;z-index:10;right:0;top:100%;margin:4px 0 0;padding:4px;list-style:none;border-radius:4px;background:var(--kernel-menu,#24272c);border:1px solid var(--kernel-outline,#444a53);box-shadow:0 8px 20px #0009;min-width:120px}
li{padding:6px 8px;border-radius:3px;font-size:13px;cursor:pointer}
li:hover,li[aria-selected=true]{background:var(--kernel-highlight,#3f95ab)}`;

  const shapeAt = (i, t) => {
    t -= Math.floor(t);
    switch (i) {
      case 0: return Math.sin(2 * Math.PI * t);
      case 1: return t < .25 ? 4 * t : t < .75 ? 2 - 4 * t : 4 * t - 4;
      case 2: return 2 * t - 1;
      case 3: return 1 - 2 * t;
      case 4: return t < .5 ? 1 : -1;
      case 5: return [.6, -.3, .9, -.8][Math.min(3, Math.floor(t * 4))];
      default: { const p = [-.2, .7, -.6, .4, -.2], x = t * 4, k = Math.min(3, Math.floor(x)), e = .5 - .5 * Math.cos(Math.PI * (x - k)); return p[k] + (p[k + 1] - p[k]) * e; }
    }
  };

  class KernelLfo extends HTMLElement {
    static observedAttributes = ['shape', 'rate', 'depth', 'phase', 'running', 'label'];
    constructor() {
      super();
      this._cycle = 0; this._ph = 0; this._v = 0; this._from = 0; this._to = Math.random() * 2 - 1; this._last = 0; this._raf = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="box" tabindex="0" role="button" part="screen"><span class="lab" part="label"></span><span class="name" part="shape"></span>
<svg viewBox="0 0 100 100" preserveAspectRatio="none"><line class="axis" x1="0" y1="50" x2="100" y2="50" vector-effect="non-scaling-stroke"/><path class="curve"/></svg>
<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="dotlayer"><ellipse class="dot" rx="2.2" ry="5"/></svg></div><ul role="listbox" hidden></ul>`;
      this.$ = sel => s.querySelector(sel);
      const box = this.$('.box');
      box.addEventListener('click', () => this._menu(this.$('ul').hidden));
      box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._menu(true); } if (e.key === 'Escape') this._menu(false); });
      box.addEventListener('wheel', e => {
        e.preventDefault();
        const n = SHAPES.length, next = (this._shapeIndex + (e.deltaY > 0 ? 1 : -1) + n) % n;
        this.shape = SHAPES[next];
        this.dispatchEvent(new CustomEvent('change', { detail: { shape: this.shape }, bubbles: true, composed: true }));
      }, { passive: false });
      box.addEventListener('blur', () => setTimeout(() => { if (!s.activeElement) this._menu(false); }, 120));
      this.$('ul').addEventListener('pointerdown', e => {
        const li = e.target.closest('li'); if (!li) return;
        e.preventDefault(); this.shape = SHAPES[+li.dataset.i]; this._menu(false); box.focus();
        this.dispatchEvent(new CustomEvent('change', { detail: { shape: this.shape }, bubbles: true, composed: true }));
      });
    }
    get _shapeIndex() { const i = SHAPES.indexOf(this.getAttribute('shape') || 'sine'); return i < 0 ? 0 : i; }
    get shape() { return SHAPES[this._shapeIndex]; }
    set shape(v) { this.setAttribute('shape', v); }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get rate() { return Math.max(0, this._n('rate', 1)); }
    set rate(v) { this.setAttribute('rate', v); }
    get depth() { return Math.min(1, Math.max(0, this._n('depth', 1))); }
    set depth(v) { this.setAttribute('depth', v); }
    get value() { return this._v; }
    get position() { return this._ph; }
    restart() { this._cycle = 0; this._last = 1; this._step(0); }
    connectedCallback() { this._draw(); this._step(0); this._run(); }
    disconnectedCallback() { cancelAnimationFrame(this._raf); this._raf = 0; }
    attributeChangedCallback(name) {
      if (name === 'running') this._run();
      if (name === 'shape' || name === 'label') this._draw();
      if (name !== 'running') this._step(0);
    }
    _run() {
      cancelAnimationFrame(this._raf); this._raf = 0;
      if (!this.hasAttribute('running') || !this.isConnected) return;
      let prev = performance.now();
      const frame = now => {
        const dt = Math.min(.1, (now - prev) / 1000); prev = now;
        this._step(dt);
        this.dispatchEvent(new CustomEvent('input', { detail: { value: this._v, phase: this._ph }, bubbles: true, composed: true }));
        this._raf = requestAnimationFrame(frame);
      };
      this._raf = requestAnimationFrame(frame);
    }
    _step(dt) {
      this._cycle = (this._cycle + dt * this.rate) % 1;
      const ph = (this._cycle + this._n('phase', 0) / 360 + 1) % 1, i = this._shapeIndex;
      if (ph < this._last - .5) { this._from = this._to; this._to = Math.random() * 2 - 1; }
      this._last = ph; this._ph = ph;
      const raw = i === 5 ? this._to : i === 6 ? this._from + (this._to - this._from) * (.5 - .5 * Math.cos(Math.PI * ph)) : shapeAt(i, ph);
      this._v = raw * this.depth;
      const dot = this.$('.dot');
      dot.setAttribute('cx', ph * 100); dot.setAttribute('cy', 50 - this._v * 45);
    }
    _draw() {
      const i = this._shapeIndex;
      let d = '';
      for (let k = 0; k <= 100; k++) d += (k ? 'L' : 'M') + k + ' ' + (50 - shapeAt(i, k / 100) * 45);
      this.$('.curve').setAttribute('d', d);
      this.$('.name').textContent = NAMES[i] + ' ▾';
      this.$('.lab').textContent = this.getAttribute('label') || '';
      this.$('.box').setAttribute('aria-label', (this.getAttribute('label') || 'LFO') + ': ' + NAMES[i]);
    }
    _menu(open) {
      const ul = this.$('ul'); ul.hidden = !open;
      if (!open) return;
      ul.innerHTML = NAMES.map((n, k) => `<li role="option" data-i="${k}" aria-selected="${k === this._shapeIndex}">${n}</li>`).join('');
    }
  }
  customElements.define(TAG, KernelLfo);
})();
