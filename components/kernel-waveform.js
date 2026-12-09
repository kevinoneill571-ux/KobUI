/* <kernel-waveform> — waveform display with playhead and markers. Standalone: no imports, no globals.
   Properties: peaks   — array of numbers 0..1, or of [min,max] pairs -1..1 (you compute them; the part just draws)
               markers — array of positions 0..1 (e.g. slice points); drawn as numbered tags
   Attributes: position (playhead 0..1, omit to hide) label
   Events:     seek {position} on click/drag
   Helper:     customElements.get('kernel-waveform').peaksFrom(Float32Array, buckets) turns raw samples into [min,max] pairs
   Styling:    --kernel-wave-bg --kernel-wave --kernel-marker --kernel-marker-text --kernel-playhead, --height */
(() => {
  const TAG = 'kernel-waveform';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;font:600 10px/1 var(--kernel-font,system-ui,sans-serif);user-select:none;-webkit-user-select:none;touch-action:none}
.w{position:relative;height:var(--height,120px);border-radius:4px;overflow:hidden;background:var(--kernel-wave-bg,#2b6c7d);cursor:text}
canvas{position:absolute;inset:0;width:100%;height:100%}`;

  class KernelWaveform extends HTMLElement {
    static observedAttributes = ['position', 'label'];
    static peaksFrom(data, n = 400) {
      const out = [], size = Math.max(1, Math.floor(data.length / n));
      for (let i = 0; i < n; i++) {
        let lo = 1, hi = -1;
        for (let j = i * size; j < Math.min(data.length, (i + 1) * size); j++) { const v = data[j]; if (v < lo) lo = v; if (v > hi) hi = v; }
        out.push([Math.min(lo, 0), Math.max(hi, 0)]);
      }
      return out;
    }
    constructor() {
      super();
      this._peaks = []; this._markers = [];
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="w" part="screen" role="img"><canvas></canvas></div>`;
      this._w = s.querySelector('.w'); this._c = s.querySelector('canvas');
      this._ro = new ResizeObserver(() => this._draw()); this._ro.observe(this._w);
      let drag = false;
      const seek = e => {
        const r = this._w.getBoundingClientRect(), p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        this.setAttribute('position', p);
        this.dispatchEvent(new CustomEvent('seek', { detail: { position: p }, bubbles: true, composed: true }));
      };
      this._w.addEventListener('pointerdown', e => { if (e.button) return; drag = true; try { this._w.setPointerCapture(e.pointerId); } catch {}; seek(e); });
      this._w.addEventListener('pointermove', e => { if (drag) seek(e); });
      this._w.addEventListener('pointerup', () => drag = false);
    }
    get peaks() { return this._peaks; } set peaks(p) { this._peaks = p || []; this._draw(); }
    get markers() { return this._markers; } set markers(m) { this._markers = m || []; this._draw(); }
    attributeChangedCallback() { this._w.setAttribute('aria-label', this.getAttribute('label') || 'waveform'); this._draw(); }
    _draw() {
      const c = this._c, W = this._w.clientWidth, H = this._w.clientHeight;
      if (!W || !H) return;
      const dpr = devicePixelRatio || 1; c.width = W * dpr; c.height = H * dpr;
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const cs = getComputedStyle(this), col = (n, d) => cs.getPropertyValue(n).trim() || d;
      const P = this._peaks, n = P.length, mid = H / 2, top = 16;
      g.fillStyle = col('--kernel-wave', '#c4f1fb');
      for (let x = 0; x < W; x++) {
        if (!n) break;
        const p = P[Math.min(n - 1, Math.floor(x / W * n))];
        const [lo, hi] = Array.isArray(p) ? p : [-p, p];
        const y0 = mid + 2 - hi * (mid - top / 2 - 2), y1 = mid + 2 - lo * (mid - top / 2 - 2);
        g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
      }
      const mk = col('--kernel-marker', '#63e463');
      this._markers.forEach((m, i) => {
        const x = Math.round(m * W) + .5;
        g.fillStyle = mk; g.fillRect(x - .5, 0, 1, H);
        const label = String(i + 1), tw = g.measureText(label).width + 8;
        g.fillRect(x - .5, 0, tw, 13);
        g.fillStyle = col('--kernel-marker-text', '#10300f'); g.font = '600 10px system-ui,sans-serif'; g.fillText(label, x + 3.5, 10);
      });
      const pos = parseFloat(this.getAttribute('position'));
      if (Number.isFinite(pos)) { g.fillStyle = col('--kernel-playhead', '#ffffff'); g.fillRect(Math.round(pos * W) - 1, 0, 2, H); }
    }
    disconnectedCallback() { /* observer is kept so re-attaching still draws */ }
  }
  customElements.define(TAG, KernelWaveform);
})();
