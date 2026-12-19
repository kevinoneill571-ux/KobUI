/* <kernel-pager> — ◀ [Bar 5 of 16] ▶: steps through pages one at a time. Standalone.
   Covers: Slice Lab's Drums and Sequencer pages (the step pages of patterns longer than 4 bars),
           and its skin picker (◀ Studio Dark ▶, named pages that go round);
           SliceLab's Tracks and Bass pattern bar (◀ Pattern 2 ▾ ▶, with grow and menu).
   Attributes: value  = the page shown, from 0
               count  = how many pages (at least 1); with labels, the number of labels
               labels = optional page names, separated by | ("Studio Dark|Ivory Hardware|Phosphor")
               wrap   = ▶ on the last page goes to the first, ◀ on the first to the last
               grow   = ▶ on the last page adds a new page after it (count goes up by one); not with labels
               menu   = optional actions, separated by | ("Start new pattern|Duplicate|Clear"): the label gets
                        a ▾ and clicking it lists them
               format = the label, with {n} for the page (from 1), {count} and {label}; default
                        "{label}" with labels, otherwise "Bar {n} of {count}"
   Events:     input and change, detail { value }, when ◀ or ▶ (or the Left / Right / Home / End keys) moves it;
               with grow, detail { value, added: true } when ▶ adds a page;
               change, detail { value, action, index }, when a menu action is picked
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
.w{flex:1;position:relative;display:flex}
.l{flex:1;min-width:110px;display:grid;place-items:center;padding:0 12px;border-radius:4px;text-transform:uppercase;white-space:nowrap;
  background:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#1d3a44)}
.l.m{cursor:pointer}
.mn{position:absolute;top:100%;left:0;min-width:100%;z-index:10;margin-top:4px;padding:4px;box-sizing:border-box;border-radius:4px;display:none;flex-direction:column;gap:2px;
  background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-outline,#444a53)}
.mn.o{display:flex}
.mn button{display:block;min-height:26px;line-height:26px;padding:0 10px;border:0;text-align:left;font-weight:500;white-space:nowrap}`;

  class KernelPager extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "◀ [Bar 5 of 16] ▶, one page at a time (Slice Lab's step pages); `labels` names the pages and `wrap` goes round (Slice Lab's skin picker); `grow` adds a page past the last and `menu` lists actions on the label (SliceLab's Tracks and Bass pattern bar)", apps: ["Slice Lab"], events: ["input", "change"] };
    static observedAttributes = ['value', 'count', 'format', 'labels', 'wrap', 'grow', 'menu'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="p" part="pager"><button class="a prev" part="prev" type="button" aria-label="Previous page">◀</button><div class="w"><div class="l" part="label" aria-live="polite"></div><div class="mn" part="menu" role="menu"></div></div><button class="a next" part="next" type="button" aria-label="Next page">▶</button></div>`;
      this.$ = sel => s.querySelector(sel);
      this.$('.prev').addEventListener('click', () => this._go(this.value - 1));
      this.$('.next').addEventListener('click', () => {
        if (this.grow && this.value >= this.count - 1) return this._add();
        this._go(this.value + 1);
      });
      const mn = this.$('.mn');
      this.$('.l').addEventListener('click', () => { if (this.menu) mn.classList.toggle('o'); });
      mn.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        mn.classList.remove('o');
        const index = +b.dataset.i;
        this.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true, detail: { value: this.value, action: this.menu[index], index } }));
      });
      this.addEventListener('focusout', e => { if (!s.contains(e.relatedTarget)) mn.classList.remove('o'); });
      this.addEventListener('keydown', e => {
        if (e.key === 'Escape') { mn.classList.remove('o'); return; }
        if ((e.key === 'Enter' || e.key === ' ') && s.activeElement === this.$('.l')) { e.preventDefault(); this.$('.l').click(); return; }
        if (mn.classList.contains('o')) return;
        const to = { ArrowLeft: this.value - 1, ArrowRight: this.value + 1, Home: 0, End: this.count - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); this._go(to); }
      });
    }
    get labels() { const l = this.getAttribute('labels'); return l ? l.split('|') : null; }
    get wrap() { return this.hasAttribute('wrap'); }
    get grow() { return this.hasAttribute('grow') && ! this.labels; }
    get menu() { const m = this.getAttribute('menu'); return m ? m.split('|') : null; }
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
    _add() {
      const v = this.count;
      this.setAttribute('count', v + 1);
      this.value = v;
      for (const type of ['input', 'change'])
        this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: { value: v, added: true } }));
    }
    attributeChangedCallback() {
      const v = this.value, c = this.count;
      const labels = this.labels, menu = this.menu, l = this.$('.l');
      l.textContent = (this.getAttribute('format') || (labels ? '{label}' : 'Bar {n} of {count}'))
        .replace('{n}', v + 1).replace('{count}', c).replace('{label}', labels ? labels[v] : '') + (menu ? '  ▾' : '');
      l.classList.toggle('m', !! menu);
      if (menu) { l.setAttribute('role', 'button'); l.tabIndex = 0; } else { l.removeAttribute('role'); l.removeAttribute('tabindex'); }
      const mn = this.$('.mn');
      mn.replaceChildren(...(menu || []).map((m, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.i = i; b.textContent = m;
        return b;
      }));
      if (! menu) mn.classList.remove('o');
      this.$('.prev').disabled = ! this.wrap && v <= 0;
      this.$('.next').disabled = ! this.wrap && ! this.grow && v >= c - 1;
    }
  }
  customElements.define(TAG, KernelPager);
})();
