/* <kernel-dotscope> — events as dots on a time line: left to right is when, height is spread, size is power. Display only.
   From funkadelic-astronaut's synth rack, where it previews every echo and grain one shot turns into. Standalone: no imports, no globals.
   Attributes: dots="time,height,size,style|..."  time in seconds; height either side of 0 (up is positive); size 0..1 (default 0.5);
                 style is any of: alt (second colour), dim (might not happen), square
               span (seconds across; default fits the last dot)  spread (height at the edge; default fits the furthest dot)
               label
   Property:   dots (an array of {time, height, size, alt, dim, square})
   Method:     play() shows the dots again, each arriving at its own time. New dots play by themselves; reduced motion shows them at once
   Styling:    --kernel-accent (dots) --kernel-alt (alt dots) --kernel-track (background) --kernel-outline (grid) --kernel-dim, --width --height */
(() => {
  const TAG = 'kernel-dotscope';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;gap:4px;width:var(--width,280px);max-width:100%;font:500 11px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.box{position:relative;height:var(--height,72px);border-radius:6px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--kernel-outline,#3a424d);
  background:linear-gradient(transparent calc(50% - .5px),var(--kernel-outline,#3a424d) 0 calc(50% + .5px),transparent 0),
    repeating-linear-gradient(90deg,color-mix(in srgb,var(--kernel-outline,#3a424d) 55%,transparent) 0 1px,transparent 1px 5%),var(--kernel-track,#090d19)}
i{position:absolute;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);background:var(--kernel-accent,#5afff4);animation:in .5s ease-out backwards}
i.alt{background:var(--kernel-alt,#ff93de)}
i.dim{filter:opacity(.45)}
i.square{border-radius:0}
.foot{display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums}
@keyframes in{from{scale:2;opacity:0}}
@media(prefers-reduced-motion:reduce){i{animation:none}}`;

  class KernelDotScope extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "events as dots on a time line: across is when, height is spread, size is power; each dot arrives at its own time (display; funkadelic-astronaut's shot preview)", apps: ["funkadelic-astronaut"], events: [] };
    static observedAttributes = ['dots', 'span', 'spread', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="box" role="img" part="scope"></div><div class="foot"><span class="lab" part="label"></span><span class="time" part="time"></span></div>`;
      this.$ = sel => s.querySelector(sel);
      this._dots = [];
    }
    connectedCallback() { this._render(); }
    attributeChangedCallback(name, old, now) {
      if (name === 'dots') this._dots = (now || '').split('|').filter(x => x.trim()).map(x => {
        const [time, height, size, style = ''] = x.split(',').map(y => y.trim());
        return { time: +time, height: +height || 0, size: size ? +size : .5, alt: /\balt\b/.test(style), dim: /\bdim\b/.test(style), square: /\bsquare\b/.test(style) };
      });
      this._render();
    }
    get dots() { return this._dots.map(d => ({ ...d })); }
    set dots(list) { this._dots = [...(list || [])]; this._render(); }
    play() { this._render(); }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return v > 0 ? v : d; }

    _render() {
      const list = this._dots.filter(d => Number.isFinite(d.time) && d.time >= 0), box = this.$('.box');
      const last = Math.max(0, ...list.map(d => d.time)), span = this._n('span', last || 1);
      const spread = this._n('spread', Math.max(0, ...list.map(d => Math.abs(d.height || 0))) || 1);
      box.textContent = '';
      for (const d of list) {
        if (d.time > span) continue;
        const el = document.createElement('i'), size = Math.min(1, Math.max(0, d.size ?? .5));
        const h = Math.max(-1, Math.min(1, (d.height || 0) / spread));
        for (const k of ['alt', 'dim', 'square']) el.classList.toggle(k, !!d[k]);
        el.style.cssText = `left:${5 + 90 * d.time / span}%;top:${50 - 37 * h}%;width:${(5 + 13 * size).toFixed(1)}px;animation-delay:${d.time}s`;
        box.append(el);
      }
      const label = this.getAttribute('label') || '';
      this.$('.lab').textContent = label;
      this.$('.time').textContent = `${Math.round(span * 1000)} ms`;
      box.setAttribute('aria-label', `${label || 'Dots in time'}: ${list.length} over ${Math.round(last * 1000)} ms`);
    }
  }
  customElements.define(TAG, KernelDotScope);
})();
