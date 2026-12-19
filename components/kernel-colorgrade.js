/* <kernel-colorgrade> — colour-grade panel: six sliders with readouts and a Reset button. Standalone: no imports, no globals.
   From yadlos-wokshop's Dry Video Color panel (Add Effects page). It only holds the numbers; the app applies them to its picture.
   Attributes: saturation(0..200, 100) contrast(-100..100, 0) exposure(-2..2 EV, 0, step .1) hue(-180..180°, 0)
               temperature(-100..100, 0) tint(-100..100, 0) label("Color") disabled
   Properties: .value = {saturation,contrast,exposure,hue,temperature,tint}; .neutral (true when nothing is changed); reset()
   Events:     input  {name, value, values} while a slider moves
               change {name, value, values} when a slider is let go, or {name:'reset', values} from Reset
   Styling:    --kernel-panel --kernel-outline --kernel-text --kernel-dim --kernel-accent --kernel-btn --kernel-btn-hover, --width */
(() => {
  const TAG = 'kernel-colorgrade';
  if (customElements.get(TAG)) return;
  const CONTROLS = [
    ['saturation', 'Saturation', 0, 200, 1, 100, '%'],
    ['contrast', 'Contrast', -100, 100, 1, 0, ''],
    ['exposure', 'Exposure', -2, 2, 0.1, 0, ' EV'],
    ['hue', 'Hue', -180, 180, 1, 0, '°'],
    ['temperature', 'Temperature', -100, 100, 1, 0, ''],
    ['tint', 'Tint', -100, 100, 1, 0, ''],
  ];
  const css = `
:host{display:block;width:var(--width,320px);font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.p{border:1px solid var(--kernel-outline,#444a53);border-radius:6px;background:var(--kernel-panel,#22252a);padding:9px 12px;display:grid;gap:8px}
.h{display:flex;justify-content:space-between;align-items:center;gap:8px}
h2{margin:0;font-size:13px;font-weight:700}
button{all:unset;cursor:pointer;padding:4px 9px;border:1px solid var(--kernel-outline,#444a53);border-radius:4px;background:var(--kernel-btn,#2b2f36)}
button:hover{background:var(--kernel-btn-hover,#33373e)}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e5203a)}
button:disabled{opacity:.45;cursor:default}
.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}
label{display:grid;gap:2px;min-width:0}
.l{display:flex;justify-content:space-between;gap:6px}
output{font-family:ui-monospace,Menlo,monospace;color:var(--kernel-dim,#8e959e)}
input{width:100%;margin:0;accent-color:var(--kernel-accent,#e5203a)}
:host([disabled]) .g{opacity:.55;pointer-events:none}`;

  const fmt = (name, v, unit) => (v > 0 && name !== 'saturation' ? '+' : '') + v + unit;

  class KernelColorgrade extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "Saturation / Contrast / Exposure / Hue / Temperature / Tint sliders with readouts and Reset color (yadlos-wokshop's Dry Video Color)", apps: ["yadlos-wokshop"], events: ["input", "change"] };
    static observedAttributes = ['label', 'disabled', ...CONTROLS.map(c => c[0])];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="p" part="panel"><div class="h"><h2 part="title"></h2><button type="button" part="reset">Reset color</button></div><div class="g">${
        CONTROLS.map(([n, label, min, max, step]) => `<label><span class="l">${label} <output data-o="${n}"></output></span><input type="range" data-n="${n}" aria-label="${label}" min="${min}" max="${max}" step="${step}"></label>`).join('')
      }</div></div>`;
      this._h = s.querySelector('h2');
      this._reset = s.querySelector('button');
      this._inputs = {};
      for (const i of s.querySelectorAll('input')) {
        this._inputs[i.dataset.n] = i;
        i.addEventListener('input', () => this._set(i.dataset.n, +i.value, 'input'));
        i.addEventListener('change', () => this._set(i.dataset.n, +i.value, 'change'));
      }
      this._reset.addEventListener('click', () => { this.reset(); this._emit('change', 'reset'); });
      this._render();
    }
    _get(n) {
      const c = CONTROLS.find(c => c[0] === n);
      const v = parseFloat(this.getAttribute(n));
      return Number.isFinite(v) ? Math.min(c[3], Math.max(c[2], v)) : c[5];
    }
    get value() { return Object.fromEntries(CONTROLS.map(c => [c[0], this._get(c[0])])); }
    set value(o) { for (const [n] of CONTROLS) if (o && o[n] != null) this.setAttribute(n, o[n]); }
    get neutral() { return CONTROLS.every(c => this._get(c[0]) === c[5]); }
    reset() { for (const c of CONTROLS) this.removeAttribute(c[0]); }
    _set(n, v, type) {
      v = Math.round(v * 10) / 10;
      this.setAttribute(n, v);
      this._emit(type, n, v);
    }
    _emit(type, name, value) {
      this.dispatchEvent(new CustomEvent(type, { detail: { name, value, values: this.value }, bubbles: true, composed: true }));
    }
    _render() {
      this._h.textContent = this.getAttribute('label') ?? 'Color';
      for (const [n, , , , , , unit] of CONTROLS) {
        const v = this._get(n), i = this._inputs[n], text = fmt(n, v, unit);
        if (+i.value !== v) i.value = v;
        i.setAttribute('aria-valuetext', text);
        i.disabled = this.hasAttribute('disabled');
        this.shadowRoot.querySelector(`[data-o="${n}"]`).textContent = text;
      }
      this._reset.disabled = this.hasAttribute('disabled') || this.neutral;
    }
    attributeChangedCallback() { if (this._h) this._render(); }
  }
  customElements.define(TAG, KernelColorgrade);
})();
