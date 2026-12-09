/* <kernel-segmented> — one-of-many selector. Standalone: no imports, no globals.
   Attributes: options("OFF|E|B") value(index) variant(pills|tabs) disabled
     pills = joined segments (Slice Lab chop mode, SSL EQ type)
     tabs  = bottom-bar mode tabs with a marker on the selected one (Slice Lab CHOP / PAD / PROCESS)
   Events:     change {value,text}
   Keys:       arrows move the choice
   Styling:    --kernel-on --kernel-on-text --kernel-accent --kernel-btn --kernel-outline --kernel-text --kernel-dim, --height */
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
:host([variant=tabs]) .g{border:0;border-radius:0;background:var(--kernel-bar,#191b1f)}
:host([variant=tabs]) button{border:0;color:var(--kernel-dim,#8e959e);min-height:var(--height,40px);border-top:3px solid transparent}
:host([variant=tabs]) button[aria-checked=true]{background:none;color:var(--kernel-text,#e6eaee);border-top-color:var(--kernel-accent,#e5203a)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelSegmented extends HTMLElement {
    static observedAttributes = ['options', 'value'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="g" role="radiogroup" part="group"></div>`;
      this._g = s.querySelector('.g');
      this._g.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this._pick(+b.dataset.i); });
      this._g.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return; e.preventDefault();
        const n = this.options.length; this._pick((this.value + d + n) % n);
        this._g.children[this.value]?.focus();
      });
    }
    get options() { return (this.getAttribute('options') || '').split('|').filter(Boolean); }
    get value() { return Math.max(0, Math.min(this.options.length - 1, parseInt(this.getAttribute('value')) || 0)); }
    set value(v) { this.setAttribute('value', v); }
    get text() { return this.options[this.value]; }
    _pick(i) {
      if (i === this.value) return;
      this.value = i;
      this.dispatchEvent(new CustomEvent('change', { detail: { value: i, text: this.text }, bubbles: true, composed: true }));
    }
    attributeChangedCallback(name) {
      if (name === 'options' || this._g.children.length !== this.options.length) {
        this._g.innerHTML = this.options.map((_, i) => `<button role="radio" data-i="${i}" part="option"></button>`).join('');
        [...this._g.children].forEach((b, i) => b.textContent = this.options[i]);
      }
      [...this._g.children].forEach((b, i) => { const on = i === this.value; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    }
  }
  customElements.define(TAG, KernelSegmented);
})();
