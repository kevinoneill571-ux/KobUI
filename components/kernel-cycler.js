/* <kernel-cycler> — one hardware button that steps through modes, shown on a column of labelled LEDs.
   Standalone: no imports, no globals. From Duress (its RATIO, DET and AUDIO buttons).
   Attributes: leds("NUKE|20:1|10:1") = the LED labels, top to bottom
               states("0|1|2|0,1,2") = what each press lights, one state per |, LED indices joined by ,
                                       (leave out: one state per LED, each lighting just that LED; "-" = a state with none lit)
               value(state index) label(button text) colors("#ffb43a,#ff4a3a" per LED) side(left|right|below: where the button sits)
   Use:        click the button for the next state, Shift-click for the one before; click an LED label to jump to
               the first state that lights exactly that LED (else the first that includes it).
   Events:     change {value, lit:[LED indices]}
   Keys:       Enter/Space next, Arrow keys next/previous
   Styling:    --kernel-accent (LED on) --kernel-led-off --kernel-btn --kernel-text --kernel-dim, --led-size */
(() => {
  const TAG = 'kernel-cycler';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:10px;font:700 10px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e);user-select:none}
:host([side=left]){flex-direction:row-reverse}:host([side=right]){flex-direction:row}
.leds{display:flex;flex-direction:column;gap:5px}
.led{display:flex;align-items:center;gap:8px;cursor:pointer;letter-spacing:.06em;white-space:nowrap}
.led.on{color:var(--kernel-text,#e6eaee)}
i{width:var(--led-size,9px);height:var(--led-size,9px);border-radius:50%;background:var(--kernel-led-off,#2a2e35);box-shadow:inset 0 1px 1px #000;transition:background .05s}
.on i{background:var(--c);box-shadow:0 0 8px var(--c)}
button{all:unset;cursor:pointer;min-width:44px;height:28px;padding:0 8px;box-sizing:border-box;border-radius:4px;text-align:center;line-height:28px;letter-spacing:.12em;
  background:var(--kernel-btn,linear-gradient(#4a4d53,#2e3034));color:var(--kernel-text,#e6eaee);box-shadow:0 3px 0 #0b0b0c,inset 0 1px #ffffff30}
button:active{transform:translateY(2px);box-shadow:0 1px 0 #0b0b0c}
button:focus-visible{outline:2px solid var(--kernel-accent,#ffb43a);outline-offset:2px}`;

  class KernelCycler extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "one button stepping through modes on a column of labelled LEDs; a mode can light several LEDs; Shift-click back, click a label to jump (Duress's RATIO, DET and AUDIO buttons)", apps: ["Duress"], events: ["change"] };
    static observedAttributes = ['leds', 'states', 'value', 'label', 'colors'];
    constructor() {
      super();
      this._v = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="leds" part="leds"></div><button part="button"></button>`;
      this.$ = q => s.querySelector(q);
      this.$('button').addEventListener('click', e => this._step(e.shiftKey ? -1 : 1));
      this.$('button').addEventListener('keydown', e => {
        const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
        if (d) { e.preventDefault(); this._step(d); }
      });
      this.$('.leds').addEventListener('click', e => {
        const l = e.target.closest('.led'); if (!l) return;
        const i = +l.dataset.i, st = this.states;
        let k = st.findIndex(s => s.length === 1 && s[0] === i);
        if (k < 0) k = st.findIndex(s => s.includes(i));
        if (k >= 0) this._set(k);
      });
    }
    get labels() { return (this.getAttribute('leds') || 'A|B|C').split('|'); }
    get states() {
      const a = this.getAttribute('states');
      if (!a) return this.labels.map((_, i) => [i]);
      return a.split('|').map(s => (s.trim() === '-' || s.trim() === '' ? [] : s.split(',').map(Number)));
    }
    get value() { return this._v; }
    set value(v) { this._v = Math.max(0, Math.min(this.states.length - 1, Math.round(+v) || 0)); this._render(); }
    get lit() { return this.states[this._v] || []; }
    _step(d) { const n = this.states.length; this._set((this._v + d + n) % n); }
    _set(v) {
      this.value = v;
      this.dispatchEvent(new CustomEvent('change', { detail: { value: this._v, lit: this.lit }, bubbles: true, composed: true }));
    }
    attributeChangedCallback(name) {
      if (name === 'value') this._v = parseInt(this.getAttribute('value'), 10) || 0;
      if (name === 'leds' || name === 'colors' || !this.$('.leds').children.length) this._build();
      this._render();
    }
    _build() {
      const cols = (this.getAttribute('colors') || '').split(',').map(c => c.trim()).filter(Boolean);
      this.$('.leds').innerHTML = this.labels.map((t, i) =>
        `<div class="led" data-i="${i}" style="--c:${cols[i] || cols[cols.length - 1] || 'var(--kernel-accent,#ffb43a)'}"><i></i><span></span></div>`).join('');
      this.$('.leds').querySelectorAll('span').forEach((s, i) => { s.textContent = this.labels[i]; });
    }
    _render() {
      const lit = this.lit;
      this.$('.leds').querySelectorAll('.led').forEach((l, i) => l.classList.toggle('on', lit.includes(i)));
      const b = this.$('button');
      b.textContent = this.getAttribute('label') || 'MODE';
      b.setAttribute('aria-label', `${b.textContent}: ${lit.map(i => this.labels[i]).join(' + ') || 'off'}`);
    }
  }
  customElements.define(TAG, KernelCycler);
})();
