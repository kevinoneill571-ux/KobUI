/* <kernel-lfo> — LFO screen: one cycle of the shape, with a dot that runs along it. Standalone: no imports, no globals.
   Attributes: shape (sine|triangle|saw-up|saw-down|square|random|wander) rate (Hz, default 1) depth (0..1, default 1)
               phase (degrees, start offset) running (it moves; without it the dot holds still) label
     Click the screen to pick a shape from a menu, or scroll on it to step through the shapes.
   Events:   input {value, phase} every frame while running (value -1..1 after depth) · change {shape} when a shape is picked
   Map:      add map for a MAP button under the screen (from CrystalShift's LFOs). Press it and every element on the page
             matching map-targets (default "[data-map]") lights up; click one to make it the target, or press Esc / click
             anywhere else to cancel. × clears the target. target holds the picked element's data-map (or label / id).
             Sends change {target} when the target is picked or cleared.
   Power:    add power for an on/off switch (from CrystalShift's LFO lanes). It's off until the on attribute is set: off
             folds the screen and MAP away into a slim bar (label, > target, "click to open"), holds the value at 0
             and sends no input events. Click the bar or the switch to turn it on and unfold; the switch turns it off.
             Sends change {on} when it flips.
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
li:hover,li[aria-selected=true]{background:var(--kernel-highlight,#3f95ab)}
.map{display:none;align-items:center;gap:6px;margin-top:6px}
:host([map]) .map{display:flex}
.map button{font:600 11px/1 inherit;font-family:inherit;border-radius:4px;cursor:pointer;border:1px solid var(--kernel-outline,#33373e);background:var(--kernel-screen,#1c1e22);color:var(--kernel-lfo,#38d6e0)}
.mapbtn{padding:6px 12px;letter-spacing:.06em}.mapbtn[aria-pressed=true]{background:var(--kernel-lfo,#38d6e0);color:#000}
.tname{flex:1;color:var(--kernel-dim,#8e959e);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.clear{padding:3px 6px;color:var(--kernel-dim,#8e959e)!important}
.head{display:none;align-items:center;gap:8px;margin-bottom:6px}
:host([power]) .head{display:flex}
.pwr{font:600 11px/1 inherit;font-family:inherit;padding:5px 10px;border-radius:4px;cursor:pointer;border:1px solid var(--kernel-outline,#33373e);background:var(--kernel-screen,#1c1e22);color:var(--kernel-lfo,#38d6e0)}
:host([on]) .pwr{background:var(--kernel-lfo,#38d6e0);color:#000}
.htgt{flex:1;color:var(--kernel-lfo,#38d6e0);text-transform:uppercase;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hint{display:none;color:var(--kernel-dim,#8e959e);white-space:nowrap}
:host([power]:not([on])) .head{margin:0;padding:5px 8px;border-radius:5px;background:var(--kernel-screen,#1c1e22);border:1px solid var(--kernel-outline,#33373e);cursor:pointer}
:host([power]:not([on])) .htgt{opacity:.55}
:host([power]:not([on])) .hint{display:inline}
:host([power]:not([on])) .box,:host([power]:not([on])) .map,:host([power]:not([on])) ul{display:none!important}
.veil{position:fixed;inset:0;z-index:2147483000;cursor:default}
.veil i{position:fixed;border:1px solid var(--kernel-lfo,#38d6e0);border-radius:5px;background:transparent;cursor:pointer;box-shadow:0 0 0 9999px transparent}
.veil i:hover{border-width:2px;background:color-mix(in srgb,var(--kernel-lfo,#38d6e0) 18%,transparent)}
.veil i.on{border-style:dashed}
.veil .dim{position:fixed;inset:0;background:#000a;pointer-events:none}
.veil b{position:fixed;left:50%;top:14px;transform:translateX(-50%);padding:8px 14px;border-radius:6px;background:#111317f2;border:1px solid var(--kernel-lfo,#38d6e0);color:var(--kernel-lfo,#38d6e0);font:600 12px/1 var(--kernel-font,system-ui,sans-serif);pointer-events:none}`;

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
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "an LFO screen: one cycle of the shape with a running dot, click to pick from 7 shapes or scroll to step through them; `rate`, `depth`, `phase`, `running`, `restart()` (Slice Lab Bass LFO); `map` adds a MAP button: press it, click any `[data-map]` control on the page to make it the `target`, × clears it (CrystalShift's LFOs); `power` adds an on/off switch, off until `on` is set: off folds it into a slim bar and holds it at 0, and clicking the bar turns it on and unfolds it (CrystalShift's LFO lanes)", apps: ["Slice Lab", "CrystalShift"], events: ["input", "change"] };
    static observedAttributes = ['shape', 'rate', 'depth', 'phase', 'running', 'label', 'target', 'power', 'on'];
    constructor() {
      super();
      this._cycle = 0; this._ph = 0; this._v = 0; this._from = 0; this._to = Math.random() * 2 - 1; this._last = 0; this._raf = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="head" part="head"><button class="pwr" aria-pressed="false" title="LFO on/off"></button><span class="htgt"></span><span class="hint">click to open</span></div><div class="box" tabindex="0" role="button" part="screen"><span class="lab" part="label"></span><span class="name" part="shape"></span>
<svg viewBox="0 0 100 100" preserveAspectRatio="none"><line class="axis" x1="0" y1="50" x2="100" y2="50" vector-effect="non-scaling-stroke"/><path class="curve"/></svg>
<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="dotlayer"><ellipse class="dot" rx="2.2" ry="5"/></svg></div><ul role="listbox" hidden></ul>
<div class="map" part="map"><button class="mapbtn" aria-pressed="false" title="Press, then click the control to modulate">MAP</button><span class="tname"></span><button class="clear" title="Clear the target" aria-label="Clear target">×</button></div>`;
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
      this.$('.pwr').addEventListener('click', e => { e.stopPropagation(); this._power(!this.on); });
      this.$('.head').addEventListener('click', () => { if (!this.on) this._power(true); });
      this.$('.mapbtn').addEventListener('click', () => this._veil ? this._unmap() : this._arm());
      this.$('.clear').addEventListener('click', () => this._pick(''));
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
    // Without power the LFO is always on (the original behaviour).
    get on() { return !this.hasAttribute('power') || this.hasAttribute('on'); }
    set on(v) { v ? this.setAttribute('on', '') : this.removeAttribute('on'); }
    _power(v) {
      if (v === this.on) return;
      this.on = v;
      if (!v) this._unmap();
      this.dispatchEvent(new CustomEvent('change', { detail: { on: v }, bubbles: true, composed: true }));
    }
    get target() { return this.getAttribute('target') || ''; }
    set target(v) { v ? this.setAttribute('target', v) : this.removeAttribute('target'); }
    // Map mode: a veil over the page with a lit box over every mappable element.
    _arm() {
      const sel = this.getAttribute('map-targets') || '[data-map]';
      const els = [...document.querySelectorAll(sel)].filter(el => el !== this && el.getClientRects().length);
      const v = document.createElement('div'); v.className = 'veil'; v.setAttribute('part', 'veil');
      v.innerHTML = '<div class="dim"></div>';
      els.forEach(el => {
        const r = el.getBoundingClientRect(), name = el.dataset.map || el.getAttribute('label') || el.id || el.tagName.toLowerCase();
        const box = document.createElement('i'); box.title = name;
        Object.assign(box.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
        box.classList.toggle('on', name === this.target);
        box.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); this._pick(name); });
        v.append(box);
      });
      // cut holes in the dim layer over each target
      v.querySelector('.dim').style.clipPath = `path(evenodd, '${['M0 0H' + innerWidth + 'V' + innerHeight + 'H0Z', ...els.map(el => { const r = el.getBoundingClientRect(); return `M${r.left - 3} ${r.top - 3}h${r.width + 6}v${r.height + 6}h${-r.width - 6}Z`; })].join(' ')}')`;
      const b = document.createElement('b'); b.textContent = `${this.getAttribute('label') || 'LFO'}: click a control to modulate (Esc cancels)`; v.append(b);
      v.addEventListener('pointerdown', () => this._unmap());
      this._esc = e => { if (e.key === 'Escape') this._unmap(); };
      document.addEventListener('keydown', this._esc);
      this.shadowRoot.append(v); this._veil = v;
      this.$('.mapbtn').setAttribute('aria-pressed', 'true'); this.$('.mapbtn').textContent = 'MAPPING';
    }
    _unmap() {
      if (!this._veil) return;
      this._veil.remove(); this._veil = null;
      document.removeEventListener('keydown', this._esc);
      this.$('.mapbtn').setAttribute('aria-pressed', 'false'); this.$('.mapbtn').textContent = 'MAP';
    }
    _pick(name) {
      this._unmap(); this.target = name;
      this.dispatchEvent(new CustomEvent('change', { detail: { target: name }, bubbles: true, composed: true }));
    }
    connectedCallback() { this._draw(); this._step(0); this._run(); }
    disconnectedCallback() { cancelAnimationFrame(this._raf); this._raf = 0; this._unmap(); }
    attributeChangedCallback(name) {
      if (name === 'running') this._run();
      if (name === 'shape' || name === 'label' || name === 'target' || name === 'power' || name === 'on') this._draw();
      if (name !== 'running') this._step(0);
    }
    _run() {
      cancelAnimationFrame(this._raf); this._raf = 0;
      if (!this.hasAttribute('running') || !this.isConnected) return;
      let prev = performance.now();
      const frame = now => {
        const dt = Math.min(.1, (now - prev) / 1000); prev = now;
        this._step(dt);
        if (this.on) this.dispatchEvent(new CustomEvent('input', { detail: { value: this._v, phase: this._ph }, bubbles: true, composed: true }));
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
      this._v = this.on ? raw * this.depth : 0;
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
      this.$('.tname').textContent = this.target || 'OFF';
      this.$('.clear').hidden = !this.target;
      this.$('.pwr').textContent = this.getAttribute('label') || 'LFO';
      this.$('.pwr').setAttribute('aria-pressed', String(this.on));
      this.$('.htgt').textContent = '> ' + (this.target || 'off');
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
