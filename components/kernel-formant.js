/* <kernel-formant> — formant peaks before and after a shift. Display only. Standalone: no imports, no globals.
   From Red-Shift's Formant card: the dashed line is the original voice, the solid line is where its
   formant peaks land after the shift.
   Attributes: shift (semitones the formants move; default 0)
               peaks ("500,1500,2600" Hz: the formant centres) heights ("1,0.75,0.5": each peak's height)
               min (100 Hz) max (6000 Hz): the log frequency axis
               original ("false" hides the dashed original) label
   Property:   shift — set it as often as you like
   Styling:    --kernel-accent (shifted line) --kernel-dim (original line, axis labels) --kernel-track (background)
               --kernel-outline --kernel-font, --width --height */
(() => {
  const TAG = 'kernel-formant';
  if (customElements.get(TAG)) return;
  const W = 200, H = 80;
  const css = `
:host{display:inline-flex;flex-direction:column;gap:4px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.box{position:relative;width:var(--width,180px);height:var(--height,72px);border-radius:5px;overflow:hidden;
  background:var(--kernel-track,#16181c);box-shadow:inset 0 0 0 1px var(--kernel-outline,#2f333a)}
svg{position:absolute;inset:0;width:100%;height:100%}
.orig{fill:none;stroke:var(--kernel-dim,#8e959e);stroke-width:1;stroke-dasharray:3 3;opacity:.8}
.line{fill:none;stroke:var(--kernel-accent,#ff2440);stroke-width:1.6}
.fill{fill:var(--kernel-accent,#ff2440);opacity:.18}
.ax{position:absolute;bottom:3px;font-size:8px}
.lo{left:5px}.hi{right:5px}
.lab{text-transform:uppercase}`;

  const hz = f => f >= 1000 ? `${+(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`;

  class KernelFormant extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "formant peaks before (dashed) and after a shift in semitones (display; Red-Shift's Formant card)", apps: ["Red-Shift"], events: [] };
    static observedAttributes = ['shift', 'peaks', 'heights', 'min', 'max', 'original', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="box" role="img" part="graph">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
          <path class="fill" part="fill"></path><path class="orig" part="original" vector-effect="non-scaling-stroke"></path>
          <path class="line" part="line" vector-effect="non-scaling-stroke"></path></svg>
        <span class="ax lo"></span><span class="ax hi"></span></div><span class="lab" part="label"></span>`;
      this.$ = sel => s.querySelector(sel);
      this._shift = 0;
    }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    _list(a, d) {
      const v = (this.getAttribute(a) || '').split(',').map(parseFloat).filter(Number.isFinite);
      return v.length ? v : d;
    }
    get shift() { return this._shift; }
    set shift(st) { this._shift = Number.isFinite(+st) ? +st : 0; this._render(); }
    connectedCallback() { this._render(); }
    attributeChangedCallback(name) { if (name === 'shift') this.shift = this._n('shift', 0); else this._render(); }

    _path(semitones) {
      const peaks = this._list('peaks', [500, 1500, 2600]), heights = this._list('heights', [1, 0.75, 0.5]);
      const lo = Math.max(1, this._n('min', 100)), hi = Math.max(lo * 1.01, this._n('max', 6000));
      const ratio = Math.pow(2, semitones / 12);
      let d = '';
      for (let x = 0; x <= W; x += 1) {
        const f = lo * Math.pow(hi / lo, x / W);
        let level = 0;
        peaks.forEach((c, i) => { const o = Math.log2(f / (c * ratio)); level += (heights[i] ?? heights.at(-1)) * Math.exp(-o * o / 0.06); });
        d += `${x ? 'L' : 'M'}${x},${(H - 8 - Math.min(1, level) * (H - 16)).toFixed(2)}`;
      }
      return d;
    }
    _render() {
      if (!this.$) return;
      const line = this._path(this._shift);
      this.$('.line').setAttribute('d', line);
      this.$('.fill').setAttribute('d', `${line}L${W},${H - 8}L0,${H - 8}Z`);
      const orig = this.$('.orig');
      orig.style.display = this.getAttribute('original') === 'false' ? 'none' : '';
      orig.setAttribute('d', this._path(0));
      this.$('.lo').textContent = hz(this._n('min', 100));
      this.$('.hi').textContent = hz(this._n('max', 6000));
      const label = this.getAttribute('label') || '';
      this.$('.lab').textContent = label;
      const st = Math.round(this._shift * 10) / 10;
      this.$('.box').setAttribute('aria-label',
        `${label || 'Formants'}: ${st === 0 ? 'at the original place' : `moved ${st > 0 ? '+' : ''}${st} semitones`}`);
    }
  }
  customElements.define(TAG, KernelFormant);
})();
