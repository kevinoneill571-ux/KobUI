/* <kernel-beatring> — a ring that closes on every beat: act when it shuts. Gold for beat one of the bar. Display only.
   From funkadelic-astronaut's timing ring. It keeps no time itself: the host sets position from its own clock. Standalone: no imports, no globals.
   Attributes: position (in beats from beat one: 5.5 is halfway between the 6th and 7th beats)  beats (per bar; 4)
               window (how close to the beat counts as on it, in beats; 0.15)  label
               still (keep the ring one size and only light it on the beat; reduced motion does this by itself)
   Properties: position (set it every frame), on (true inside the window), down (true when the ring is closing on beat one)
   Styling:    --kernel-accent (beats) --kernel-one (beat one) --kernel-outline (the size it closes to) --kernel-dim, --size */
(() => {
  const TAG = 'kernel-beatring';
  if (customElements.get(TAG)) return;
  const OPEN = 46, SHUT = 28;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:4px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
svg{width:var(--size,96px);height:var(--size,96px);display:block}
circle{fill:none;vector-effect:non-scaling-stroke}
.shut{stroke:var(--kernel-outline,#444a53);stroke-width:1;stroke-dasharray:3 4}
.ring{stroke:var(--kernel-accent,#5afff4);stroke-width:1.5;opacity:.5}
.ring.down{stroke:var(--kernel-one,#ffd060)}
.ring.on{stroke-width:3.5;opacity:1}
.lab:empty{display:none}`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  class KernelBeatRing extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "a ring that closes on every beat and turns gold for beat one, thick while you are on the beat; the host sets `position` in beats (display; funkadelic-astronaut's timing ring)", apps: ["funkadelic-astronaut"], events: [] };
    static observedAttributes = ['position', 'beats', 'window', 'still', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><svg viewBox="0 0 100 100" role="img" part="svg"><circle class="shut" cx="50" cy="50" r="${SHUT}"/><circle class="ring" part="ring" cx="50" cy="50" r="${OPEN}"/></svg><span class="lab" part="label"></span>`;
      this.$ = sel => s.querySelector(sel);
      this._pos = 0;
    }
    connectedCallback() { this._render(); }
    attributeChangedCallback(name) { if (name === 'position') this._pos = this._n('position', 0); this._render(); }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get beats() { return Math.max(1, Math.round(this._n('beats', 4))); }
    get position() { return this._pos; }
    set position(v) { this._pos = Number.isFinite(+v) ? +v : 0; this._render(); }
    get on() { return Math.abs(this._pos - Math.round(this._pos)) <= Math.min(.5, Math.max(0, this._n('window', .15))); }
    // just after a beat the ring still belongs to that beat; after that it is closing on the next one
    get _late() { return this.on && this._pos >= Math.round(this._pos); }
    get down() { return (this._late ? Math.round(this._pos) : Math.floor(this._pos) + 1) % this.beats === 0; }

    _render() {
      const ring = this.$('.ring'), phase = this._pos - Math.floor(this._pos);
      const still = this.hasAttribute('still') || calm.matches;
      ring.setAttribute('r', still ? SHUT : (SHUT + (OPEN - SHUT) * (this._late ? 0 : 1 - phase)).toFixed(2));
      ring.classList.toggle('on', this.on);
      ring.classList.toggle('down', this.down);
      const label = this.getAttribute('label') || '';
      if (this.$('.lab').textContent !== label) this.$('.lab').textContent = label;
      this.$('svg').setAttribute('aria-label', label || 'Beat ring');
    }
  }
  customElements.define(TAG, KernelBeatRing);
})();
