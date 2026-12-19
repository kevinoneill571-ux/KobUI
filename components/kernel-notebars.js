/* <kernel-notebars> — one bar per note across a range: height shows how hard each note rings, and a
   lit bar is an active one. Display only. Standalone: no imports, no globals.
   Covers: Feedback Bloom's strings display (which strings ring, and which are being fed back).
   Attributes: low(33) high(88) — MIDI note range, one bar per semitone; label; levels / active — comma
               lists of 0..1, one per note (optional; the properties are faster for live updates)
   Properties: levels, active — arrays of 0..1, set as often as you like (e.g. every animation frame)
   Styling:    --kernel-accent (active bars) --kernel-idle (other bars) --kernel-track --kernel-dim --kernel-text,
               --width --height */
(() => {
  const TAG = 'kernel-notebars';
  if (customElements.get(TAG)) return;
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const css = `
:host{display:inline-flex;flex-direction:column;gap:5px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.lab{text-transform:uppercase}.lab:empty{display:none}
canvas{display:block;width:var(--width,320px);height:var(--height,110px);border-radius:6px;background:var(--kernel-track,#0f1114)}`;

  class KernelNoteBars extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "one bar per note over a MIDI range: height = how hard it rings, lit = active (display; Feedback Bloom's strings display)", apps: ["Feedback Bloom"], events: [] };
    static observedAttributes = ['low', 'high', 'label', 'levels', 'active'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><span class="lab" part="label"></span><canvas role="img" part="screen"></canvas>`;
      this.$ = sel => s.querySelector(sel);
      this._levels = []; this._active = [];
      this._ro = new ResizeObserver(() => this._draw());
    }
    connectedCallback() { this._ro.observe(this.$('canvas')); this._draw(); }
    disconnectedCallback() { this._ro.disconnect(); }
    _n(a, d) { const v = parseInt(this.getAttribute(a), 10); return Number.isFinite(v) ? v : d; }
    get low() { return this._n('low', 33); }
    get high() { return Math.max(this.low, this._n('high', 88)); }
    get count() { return this.high - this.low + 1; }
    get levels() { return this._levels; }
    set levels(a) { this._levels = Array.from(a || []); this._draw(); }
    get active() { return this._active; }
    set active(a) { this._active = Array.from(a || []); this._draw(); }
    attributeChangedCallback(name, _, v) {
      const list = s => (s || '').split(',').map(x => parseFloat(x) || 0);
      if (name === 'levels') this._levels = list(v);
      else if (name === 'active') this._active = list(v);
      else if (name === 'label') this.$('.lab').textContent = v || '';
      this._draw();
    }
    _draw() {
      const cv = this.$('canvas'), dpr = window.devicePixelRatio || 1;
      const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const g = cv.getContext('2d'), cs = getComputedStyle(this);
      const accent = cs.getPropertyValue('--kernel-accent').trim() || '#ff8a3d';
      const idle = cs.getPropertyValue('--kernel-idle').trim() || '#6fc3df';
      const dim = cs.getPropertyValue('--kernel-dim').trim() || '#8e959e';
      g.clearRect(0, 0, w, h);
      const n = this.count, labelH = 13 * dpr, pad = 4 * dpr, H = h - labelH - pad * 2, bw = (w - pad * 2) / n;
      g.font = `${10 * dpr}px system-ui, sans-serif`;
      let lit = 0;
      for (let i = 0; i < n; i++) {
        const lv = Math.min(1, Math.max(0, this._levels[i] || 0)), on = Math.min(1, Math.max(0, this._active[i] || 0));
        const bh = Math.max(dpr, lv * H), x = pad + i * bw;
        g.globalAlpha = on > 0.05 ? 0.4 + 0.6 * Math.max(on, lv) : 0.5;
        g.fillStyle = on > 0.05 ? accent : idle;
        g.fillRect(x + dpr * 0.5, pad + H - bh, Math.max(dpr, bw - dpr), bh);
        if (on > 0.05) lit++;
        const midi = this.low + i;
        if (midi % 12 === 0) { g.globalAlpha = 1; g.fillStyle = dim; g.fillText(NAMES[0] + (midi / 12 - 1), x, h - 3 * dpr); }
      }
      g.globalAlpha = 1;
      cv.setAttribute('aria-label', `${this.getAttribute('label') || 'Notes'}: ${lit} active`);
    }
    static noteName(m) { return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }
  }
  customElements.define(TAG, KernelNoteBars);
})();
