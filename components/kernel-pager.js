/* <kernel-pager> — ◀ [Bar 5 of 16] ▶: steps through pages one at a time. Standalone.
   Covers: Slice Lab's Drums and Sequencer pages (the step pages of patterns longer than 4 bars),
           and its skin picker (◀ Studio Dark ▶, named pages that go round).
   Attributes: value  = the page shown, from 0
               count  = how many pages (at least 1); with labels, the number of labels
               labels = optional page names, separated by | ("Studio Dark|Ivory Hardware|Phosphor")
               wrap   = ▶ on the last page goes to the first, ◀ on the first to the last
               format = the label, with {n} for the page (from 1), {count} and {label}; default
                        "{label}" with labels, otherwise "Bar {n} of {count}"
   Events:     input and change, detail { value }, when ◀ or ▶ (or the Left / Right / Home / End keys) moves it
   Styling:    --kernel-btn --kernel-outline --kernel-on --kernel-on-text --kernel-text --kernel-dim, --height */
(() => {
  const TAG = 'kernel-pager';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;font:600 13px/1 var(--kernel-font,system-ui,sans-serif)}
.p{display:flex;gap:6px;align-items:stretch;width:100%}
button{all:unset;box-sizing:border-box;display:inline-grid;place-items:center;min-height:var(--height,32px);border-radius:4px;cursor:pointer;
  background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-outline,#444a53);color:var(--kernel-text,#e6eaee)}
button.a{width:var(--height,32px)}
button:hover{background:var(--kernel-btn-hover,#33373e)}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e5203a)}
button[disabled]{color:var(--kernel-dim,#5d636b);cursor:default;background:var(--kernel-btn,#2b2f36)}
.l{flex:1;min-width:110px;display:grid;place-items:center;padding:0 12px;border-radius:4px;text-transform:uppercase;white-space:nowrap;
  background:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#1d3a44)}`;

  class KernelPager extends HTMLElement {
    static observedAttributes = ['value', 'count', 'format', 'labels', 'wrap'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="p" part="pager"><button class="a prev" part="prev" type="button" aria-label="Previous page">◀</button><div class="l" part="label" aria-live="polite"></div><button class="a next" part="next" type="button" aria-label="Next page">▶</button></div>`;
      this.$ = sel => s.querySelector(sel);
      this.$('.prev').addEventListener('click', () => this._go(this.value - 1));
      this.$('.next').addEventListener('click', () => this._go(this.value + 1));
      this.addEventListener('keydown', e => {
        const to = { ArrowLeft: this.value - 1, ArrowRight: this.value + 1, Home: 0, End: this.count - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); this._go(to); }
      });
    }
    get labels() { const l = this.getAttribute('labels'); return l ? l.split('|') : null; }
    get wrap() { return this.hasAttribute('wrap'); }
    get count() {
      if (this.labels) return this.labels.length;
      const c = parseInt(this.getAttribute('count'), 10); return Number.isFinite(c) && c > 0 ? c : 1;
    }
    set count(v) { this.setAttribute('count', v); }
    get value() { const v = parseInt(this.getAttribute('value'), 10); return Math.min(this.count - 1, Math.max(0, Number.isFinite(v) ? v : 0)); }
    set value(v) { this.setAttribute('value', v); }
    _go(v) {
      const c = this.count;
      v = this.wrap ? ((v % c) + c) % c : Math.min(c - 1, Math.max(0, v));
      if (v === this.value) return;
      this.value = v;
      for (const type of ['input', 'change'])
        this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: { value: v } }));
    }
    attributeChangedCallback() {
      const v = this.value, c = this.count;
      const labels = this.labels;
      this.$('.l').textContent = (this.getAttribute('format') || (labels ? '{label}' : 'Bar {n} of {count}'))
        .replace('{n}', v + 1).replace('{count}', c).replace('{label}', labels ? labels[v] : '');
      this.$('.prev').disabled = ! this.wrap && v <= 0;
      this.$('.next').disabled = ! this.wrap && v >= c - 1;
    }
  }
  customElements.define(TAG, KernelPager);
})();
