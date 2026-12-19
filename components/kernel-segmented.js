/* <kernel-segmented> — one-of-many selector (or some-of-many with `multiple`). Standalone: no imports, no globals.
   Attributes: options("OFF|E|B") value(index; with multiple: "0,2") variant(pills|tabs) multiple disabled
     tones("bad|good|warn") = colour each option when it is selected: good, bad, warn or plain (Implant Review Assistant's Deny / Allow / Pend)
     multiple = each option turns on and off, the last one on stays on (Slice Lab step pages 1-16 … 49-64)
     pills = joined segments (Slice Lab chop mode, SSL EQ type)
     tabs  = bottom-bar mode tabs with a marker on the selected one (Slice Lab CHOP / PAD / PROCESS)
   Events:     change {value,text} (multiple: {value:"0,2", values:[0,2], text:"1-16, 33-48"})
   Keys:       arrows move the choice
   Styling:    --kernel-on --kernel-on-text --kernel-accent --kernel-btn --kernel-outline --kernel-text --kernel-dim, --height
               tones: --kernel-good --kernel-bad --kernel-warn (+ --kernel-tone-text) */
(() => {
  const TAG = 'kernel-segmented';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;font:600 13px/1 var(--kernel-font,system-ui,sans-serif)}
.g{display:flex;width:100%;border:1px solid var(--kernel-outline,#444a53);border-radius:4px;overflow:hidden;background:var(--kernel-btn,#2b2f36)}
button{all:unset;box-sizing:border-box;flex:1;min-height:var(--height,32px);padding:0 12px;display:flex;align-items:center;justify-content:center;cursor:pointer;text-transform:uppercase;color:var(--kernel-text,#e6eaee);white-space:nowrap}
button+button{border-left:1px solid var(--kernel-outline,#444a53)}
button:hover{background:var(--kernel-btn-hover,#33373e)}
button:focus-visible{box-shadow:inset 0 0 0 2px var(--kernel-accent,#e5203a)}
button[aria-checked=true]{background:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#1d3a44)}
button[aria-checked=true][data-tone=good]{background:var(--kernel-good,#2f9e5b);color:var(--kernel-tone-text,#fff)}
button[aria-checked=true][data-tone=bad]{background:var(--kernel-bad,#d23b3b);color:var(--kernel-tone-text,#fff)}
button[aria-checked=true][data-tone=warn]{background:var(--kernel-warn,#d99a1e);color:var(--kernel-tone-text,#1c1c1c)}
:host([variant=tabs]) .g{border:0;border-radius:0;background:var(--kernel-bar,#191b1f)}
:host([variant=tabs]) button{border:0;color:var(--kernel-dim,#8e959e);min-height:var(--height,40px);border-top:3px solid transparent}
:host([variant=tabs]) button[aria-checked=true]{background:none;color:var(--kernel-text,#e6eaee);border-top-color:var(--kernel-accent,#e5203a)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelSegmented extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "one of many (pills or tabs); `multiple`: each on/off, last one stays on (Slice Lab step pages); `tones` colours the picked option good/bad/warn (Implant Review Assistant)", apps: ["Slice Lab", "SSL strip", "Implant Review Assistant"], events: ["change"] };
    static observedAttributes = ['options', 'value', 'multiple', 'tones'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="g" role="radiogroup" part="group"></div>`;
      this._g = s.querySelector('.g');
      this._g.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this._pick(+b.dataset.i); });
      this._g.addEventListener('keydown', e => {
        if (this.multiple) {
          if (e.key === ' ' || e.key === 'Enter') { const b = e.target.closest('button'); if (b) { e.preventDefault(); this._pick(+b.dataset.i); } return; }
          const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (!d) return; e.preventDefault();
          const n = this.options.length, i = (+(e.target.dataset.i || 0) + d + n) % n;
          this._g.children[i]?.focus(); return;
        }
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return; e.preventDefault();
        const n = this.options.length; this._pick((this.value + d + n) % n);
        this._g.children[this.value]?.focus();
      });
    }
    get options() { return (this.getAttribute('options') || '').split('|').filter(Boolean); }
    get multiple() { return this.hasAttribute('multiple'); }
    get values() {
      const n = this.options.length;
      const v = [...new Set(String(this.getAttribute('value') ?? '0').split(',').map(x => parseInt(x)).filter(x => x >= 0 && x < n))].sort((a, b) => a - b);
      return v.length ? v : [0];
    }
    set values(a) { this.setAttribute('value', a.join(',')); }
    get value() { return this.multiple ? this.values.join(',') : Math.max(0, Math.min(this.options.length - 1, parseInt(this.getAttribute('value')) || 0)); }
    set value(v) { this.setAttribute('value', v); }
    get text() { return this.multiple ? this.values.map(i => this.options[i]).join(', ') : this.options[this.value]; }
    _pick(i) {
      if (this.multiple) {
        const v = this.values, at = v.indexOf(i);
        if (at < 0) v.push(i); else if (v.length > 1) v.splice(at, 1); else return;   // the last one on stays on
        this.values = v.sort((a, b) => a - b);
        this.dispatchEvent(new CustomEvent('change', { detail: { value: this.value, values: this.values, text: this.text }, bubbles: true, composed: true }));
        return;
      }
      if (i === this.value) return;
      this.value = i;
      this.dispatchEvent(new CustomEvent('change', { detail: { value: i, text: this.text }, bubbles: true, composed: true }));
    }
    attributeChangedCallback(name) {
      if (name === 'options' || this._g.children.length !== this.options.length) {
        this._g.innerHTML = this.options.map((_, i) => `<button role="radio" data-i="${i}" part="option"></button>`).join('');
        [...this._g.children].forEach((b, i) => b.textContent = this.options[i]);
      }
      this._g.setAttribute('role', this.multiple ? 'group' : 'radiogroup');
      const tones = (this.getAttribute('tones') || '').split('|');
      [...this._g.children].forEach((b, i) => { if (tones[i]) b.dataset.tone = tones[i]; else delete b.dataset.tone; });
      const vals = this.multiple ? this.values : [this.value];
      [...this._g.children].forEach((b, i) => {
        const on = vals.includes(i);
        b.setAttribute('role', this.multiple ? 'checkbox' : 'radio');
        b.setAttribute('aria-checked', on);
        b.tabIndex = this.multiple ? (i === vals[0] ? 0 : -1) : on ? 0 : -1;
      });
    }
  }
  customElements.define(TAG, KernelSegmented);
})();
