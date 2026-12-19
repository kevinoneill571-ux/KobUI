/* <kernel-leds> — LED ladder (e.g. gain reduction). Display only. Standalone: no imports, no globals.
   Attributes: steps("-3,-6,-10,-14,-20") colors("#e5c049,#e5c049,#e5c049,#e0574a,#e0574a") value orientation(vertical|horizontal) direction(down|up) label
     direction=down (default): an LED lights when value <= its step (reduction: -6 dB lights -3 and -6)
     direction=up:            an LED lights when value >= its step (plain level ladder)
     direction=dot:           only the LED whose step is nearest the value lights (balance / position indicator,
                              e.g. steps="1,0,-1" colors="#45c46a,#e8a33a,#e0453c" for a + 0 - stack, from Clarion's 822)
   Styling:    --kernel-led-off --kernel-dim, --led-size */
(() => {
  const TAG = 'kernel-leds';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:6px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.row{display:flex;flex-direction:column;gap:5px}
:host([orientation=horizontal]) .row{flex-direction:row}
.led{display:flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums}
:host([orientation=horizontal]) .led{flex-direction:column-reverse;gap:4px}
i{width:var(--led-size,10px);height:var(--led-size,10px);border-radius:50%;background:var(--kernel-led-off,#2a2e35);transition:background .06s,box-shadow .06s}
i.on{background:var(--c);box-shadow:0 0 8px var(--c)}
.lab{text-transform:uppercase}`;

  class KernelLeds extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "LED ladder (display); `direction=\"dot\"` lights only the nearest LED, a balance stack (Clarion 822 Hi Contour)", apps: ["SSL strip", "Clarion"], events: [] };
    static observedAttributes = ['steps', 'colors', 'value', 'label', 'direction'];
    constructor() {
      super();
      this._v = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="row" role="meter" part="row"></div><span class="lab" part="label"></span>`;
      this.$ = sel => s.querySelector(sel);
    }
    get steps() { return (this.getAttribute('steps') || '-3,-6,-10,-14,-20').split(',').map(Number); }
    get value() { return this._v; }
    set value(v) { this._v = +v; this._render(); }
    attributeChangedCallback(name) {
      if (name === 'value') this._v = parseFloat(this.getAttribute('value')) || 0;
      if (name === 'steps' || name === 'colors' || !this.$('.row').children.length) this._build();
      this._render();
    }
    _build() {
      const cols = (this.getAttribute('colors') || '').split(',').map(c => c.trim());
      const row = this.$('.row'); row.innerHTML = '';
      this.steps.forEach((st, i) => {
        const d = document.createElement('div'); d.className = 'led';
        const led = document.createElement('i'); led.style.setProperty('--c', cols[i] || cols[cols.length - 1] || '#e5c049');
        const t = document.createElement('span'); t.textContent = st;
        d.append(led, t); row.append(d);
      });
    }
    _render() {
      const dir = this.getAttribute('direction');
      const steps = this.steps;
      let near = -1;
      if (dir === 'dot') steps.forEach((st, i) => { if (near < 0 || Math.abs(this._v - st) < Math.abs(this._v - steps[near])) near = i; });
      this.$('.row').querySelectorAll('i').forEach((led, i) => {
        const st = steps[i];
        led.classList.toggle('on', dir === 'dot' ? i === near : dir === 'up' ? this._v >= st : this._v <= st);
      });
      this.$('.lab').textContent = this.getAttribute('label') || '';
      this.$('.row').setAttribute('aria-label', this.getAttribute('label') || 'LEDs');
      this.$('.row').setAttribute('aria-valuenow', this._v);
    }
  }
  customElements.define(TAG, KernelLeds);
})();
