/* <kernel-reward> — one achievement: its name, how to earn it, how far along it is, then a button to collect it once.
   From funkadelic-astronaut's Cosmic Collection. It keeps no record of its own: the host stores what was collected. Standalone: no imports, no globals.
   Attributes: name how prize ("+3 ◉") · value goal (progress, default 0 of 1) · collected · disabled
     The button appears when value reaches goal. Until then the prize is only shown. With a goal of 1 the count is hidden.
   Methods:    collect() does what the button does; it returns false when there is nothing to collect
   Events:     change {collected: true}, once, when the person collects it (none when the host sets collected)
   Styling:    --kernel-accent (bar, button) --kernel-good (collected) --kernel-text --kernel-dim --kernel-field --width */
(() => {
  const TAG = 'kernel-reward';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,280px);font:500 13px/1.3 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:8px 10px;border-radius:6px;background:var(--kernel-field,#1c1e22)}
b,.how{overflow-wrap:anywhere}
.how,.n{font-size:11.5px;color:var(--kernel-dim,#8e959e)}
.n{font-variant-numeric:tabular-nums}
.end{grid-column:2;grid-row:1/3;justify-self:end}
.bar{grid-column:1;height:3px;margin-top:3px;border-radius:3px;background:color-mix(in srgb,var(--kernel-dim,#8e959e) 30%,transparent);overflow:hidden}
.bar i{display:block;height:100%;width:var(--p,0%);background:var(--kernel-accent,#ffb454)}
.n{grid-column:2;justify-self:end}
.prize{font-weight:700;color:var(--kernel-accent,#ffb454);white-space:nowrap}
button{font:700 12px var(--kernel-font,system-ui,sans-serif);padding:6px 9px;border:0;border-radius:5px;background:var(--kernel-accent,#ffb454);color:#1d1204;cursor:pointer;white-space:nowrap}
button:focus-visible{outline:2px solid var(--kernel-text,#e6eaee);outline-offset:2px}
button:disabled{opacity:.45;cursor:default}
[hidden]{display:none}
.got b,.got .prize{color:var(--kernel-good,#2f9e5b)}
.got .bar i{background:var(--kernel-good,#2f9e5b)}`;

  class KernelReward extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "one achievement: `name`, `how` to earn it and progress (`value` of `goal`), then a button that collects the `prize` once; `collected` shows it as done (funkadelic-astronaut's Cosmic Collection)", apps: ["funkadelic-astronaut"], events: ["change"] };
    static observedAttributes = ['name', 'how', 'prize', 'value', 'goal', 'collected', 'disabled'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="r" part="box"><b part="name"></b><span class="how" part="how"></span><span class="end"><span class="prize" part="prize"></span><button type="button" part="button"></button></span><span class="bar" part="bar" role="progressbar" aria-valuemin="0"><i></i></span><span class="n" part="count"></span></div>`;
      this.$ = sel => s.querySelector(sel);
      this.$('button').addEventListener('click', () => this.collect());
    }
    get goal() { const v = parseFloat(this.getAttribute('goal')); return v > 0 ? v : 1; }
    set goal(v) { this.setAttribute('goal', v); }
    get value() { const v = parseFloat(this.getAttribute('value')); return Number.isFinite(v) ? Math.min(this.goal, Math.max(0, v)) : 0; }
    set value(v) { this.setAttribute('value', v); }
    get collected() { return this.hasAttribute('collected'); }
    set collected(v) { this.toggleAttribute('collected', !!v); }
    get ready() { return !this.collected && this.value >= this.goal; }
    collect() {
      if (!this.ready || this.hasAttribute('disabled')) return false;
      this.collected = true;
      this.dispatchEvent(new CustomEvent('change', { detail: { collected: true }, bubbles: true, composed: true }));
      return true;
    }
    attributeChangedCallback() {
      const got = this.collected, prize = this.getAttribute('prize') || '', name = this.getAttribute('name') || '';
      this.$('.r').classList.toggle('got', got);
      this.$('b').textContent = name;
      this.$('.how').textContent = this.getAttribute('how') || '';
      this.$('.prize').textContent = got ? 'Collected' : prize;
      this.$('.prize').hidden = this.ready;
      const b = this.$('button');
      b.hidden = !this.ready; b.disabled = this.hasAttribute('disabled');
      b.textContent = ('Collect ' + prize).trim(); b.setAttribute('aria-label', `Collect ${prize} for ${name}`);
      const bar = this.$('.bar');
      bar.style.setProperty('--p', (got ? 100 : this.value / this.goal * 100) + '%');
      bar.setAttribute('aria-valuemax', this.goal); bar.setAttribute('aria-valuenow', got ? this.goal : this.value); bar.setAttribute('aria-label', name || 'Progress');
      this.$('.n').textContent = got || this.goal === 1 ? '' : `${Math.floor(this.value)} / ${this.goal}`;
    }
    connectedCallback() { this.attributeChangedCallback(); }
  }
  customElements.define(TAG, KernelReward);
})();
