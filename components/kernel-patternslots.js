/* <kernel-patternslots> — a row of numbered pattern slots: tap one to pick it. Standalone.
   Covers: SliceBox's Seq page (the 16 pattern slots along its top, in place of Slice Lab's Patterns page),
           paging through banks of 16 since Slice Lab has no 16-pattern limit.
   Attributes: count  = how many slots in a row (default 16)
               total  = how many patterns there are (default count). More than count: arrows at each end
                        page through banks of count (1-16, 17-32 ...), and the bank follows the pick
               value  = the slot picked, from 0, in any bank (outlined)
               colors = what each slot holds, | between slots, a comma list of colours in each (one stripe
                        per part: "#f0997b|#5dcaa5||#f0997b,#afa9ec"); a slot with colours is filled, an empty one isn't
               marked = slots with a dot (the song uses them), comma list of indexes ("0,3")
   Events:     input and change, detail { value }, when a tap (or Left / Right / Home / End) picks a slot
               (the arrows only page: they pick nothing);
               change, detail { value, hold: true }, when a slot is held (half a second) or right-clicked,
               without picking it (an app opens its Copy / Quantize / Delete menu)
   Styling:    --kernel-btn --kernel-empty --kernel-outline --kernel-text --kernel-dim --kernel-accent (picked)
               --kernel-mark (the dot), --height, --gap, --arrow (the arrows' width) */
(() => {
  const TAG = 'kernel-patternslots';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;font:600 15px/1 var(--kernel-font,system-ui,sans-serif);outline:none}
.w{display:flex;gap:var(--gap,4px)}
.r{flex:1;min-width:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--gap,4px)}
.a{flex:0 0 var(--arrow,30px);box-sizing:border-box;height:var(--height,42px);border-radius:5px;cursor:pointer;user-select:none;-webkit-user-select:none;
  display:grid;place-items:center;align-content:center;gap:3px;background:var(--kernel-empty,#1b1e22);border:1px solid var(--kernel-outline,#444a53);color:var(--kernel-text,#e6eaee);font-size:13px}
.a small{font:500 9px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#5d636b)}
.a.off{color:var(--kernel-dim,#5d636b);opacity:.45;cursor:default}
.a[hidden]{display:none}
.s{position:relative;box-sizing:border-box;height:var(--height,42px);border-radius:5px;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;
  display:grid;place-items:center;padding-bottom:8px;background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-outline,#444a53);color:var(--kernel-text,#e6eaee)}
.s.e{background:var(--kernel-empty,#1b1e22);color:var(--kernel-dim,#5d636b);padding-bottom:0}
.s.v{border:2px solid var(--kernel-accent,#f0a020);color:var(--kernel-accent,#f0a020)}
.st{position:absolute;left:5px;right:5px;bottom:5px;height:5px;display:flex;gap:2px}
.st i{flex:1}
.d{position:absolute;top:5px;right:5px;width:6px;height:6px;border-radius:50%;background:var(--kernel-mark,#52b56e)}
:host(:focus-visible) .s.v{box-shadow:0 0 0 2px var(--kernel-accent,#f0a020)}`;

  class KernelPatternSlots extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "a row of numbered pattern slots: tap to pick one, hold for its menu; stripes show each slot's parts, a dot the ones the song uses; `total` past `count` pages through banks of 16 with arrows (SliceBox's Seq page)", apps: ["SliceBox"], events: ["input", "change"] };
    static observedAttributes = ['count', 'total', 'value', 'colors', 'marked'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="w"><div class="a" part="arrow" data-d="-1" role="button" aria-label="Previous bank" hidden>◀<small></small></div>`
        + `<div class="r" part="slots" role="listbox" aria-label="Patterns"></div>`
        + `<div class="a" part="arrow" data-d="1" role="button" aria-label="Next bank" hidden>▶<small></small></div></div>`;
      this.$r = s.querySelector('.r');
      this.$a = [...s.querySelectorAll('.a')];
      this._bank = 0;
      this._shown = -1;
      for (const a of this.$a) a.addEventListener('click', () => this._page(+a.dataset.d));
      let held = null, timer = 0;
      const slotOf = e => { const el = e.composedPath().find(n => n.classList && n.classList.contains('s')); return el ? +el.dataset.i : -1; };
      this.$r.addEventListener('pointerdown', e => {
        const i = slotOf(e);
        if (i < 0) return;
        if (e.button === 2) return;
        held = { i, x: e.clientX, y: e.clientY, fired: false };
        clearTimeout(timer);
        timer = setTimeout(() => { if (held) { held.fired = true; this._hold(held.i); } }, 500);
      });
      this.$r.addEventListener('pointermove', e => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) { clearTimeout(timer); held = null; } });
      const end = e => {
        clearTimeout(timer);
        if (held && ! held.fired && e.type === 'pointerup' && slotOf(e) === held.i) this._pick(held.i);
        held = null;
      };
      this.$r.addEventListener('pointerup', end);
      this.$r.addEventListener('pointercancel', end);
      this.$r.addEventListener('contextmenu', e => { const i = slotOf(e); if (i >= 0) { e.preventDefault(); this._hold(i); } });
      this.addEventListener('keydown', e => {
        const to = { ArrowLeft: this.value - 1, ArrowRight: this.value + 1, Home: 0, End: this.total - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); this._pick(Math.min(this.total - 1, Math.max(0, to))); }
      });
    }
    get count() { const c = parseInt(this.getAttribute('count'), 10); return Number.isFinite(c) && c > 0 ? c : 16; }
    set count(v) { this.setAttribute('count', v); }
    get total() { const t = parseInt(this.getAttribute('total'), 10); return Number.isFinite(t) && t > 0 ? t : this.count; }
    set total(v) { this.setAttribute('total', v); }
    get bank() { return this._bank; }
    get value() { const v = parseInt(this.getAttribute('value'), 10); return Math.min(this.total - 1, Math.max(0, Number.isFinite(v) ? v : 0)); }
    set value(v) { this.setAttribute('value', v); }
    get colors() { return (this.getAttribute('colors') || '').split('|').map(s => s.split(',').map(c => c.trim()).filter(c => /^[#\w().%\s]+$/.test(c))); }
    set colors(list) { this.setAttribute('colors', list.map(c => (Array.isArray(c) ? c : [c]).filter(Boolean).join(',')).join('|')); }
    get marked() { return (this.getAttribute('marked') || '').split(',').map(n => parseInt(n, 10)).filter(Number.isFinite); }
    set marked(list) { this.setAttribute('marked', list.join(',')); }
    _send(detail) {
      for (const type of detail.hold ? ['change'] : ['input', 'change'])
        this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
    }
    _pick(i) {
      if (i === this.value) return;
      this.value = i;
      this._send({ value: i });
    }
    _hold(i) { this._send({ value: i, hold: true }); }
    _lastBank() { return Math.ceil(this.total / this.count) - 1; }
    _page(d) {
      const b = Math.min(this._lastBank(), Math.max(0, this._bank + d));
      if (b !== this._bank) { this._bank = b; this._render(); }
    }
    connectedCallback() { if (! this.hasAttribute('tabindex')) this.tabIndex = 0; this._render(); }
    attributeChangedCallback() { this._render(); }
    _render() {
      const n = this.count, total = this.total, v = this.value, colors = this.colors, marked = new Set(this.marked);
      if (v !== this._shown) { this._shown = v; this._bank = Math.floor(v / n); }   // the bank follows the pick
      this._bank = Math.min(this._lastBank(), this._bank);
      const first = this._bank * n, paged = total > n;
      this.$a.forEach((a, k) => {
        a.hidden = ! paged;
        a.classList.toggle('off', k === 0 ? this._bank === 0 : this._bank === this._lastBank());
        a.querySelector('small').textContent = k === 0 ? `${first + 1}-${first + n}` : `${this._bank + 1}/${this._lastBank() + 1}`;
      });
      let h = '';
      for (let i = first; i < first + n; i++) {
        if (i >= total) { h += '<div class="s e" part="slot" style="visibility:hidden"></div>'; continue; }
        const c = colors[i] || [];
        h += `<div class="s${c.length ? '' : ' e'}${i === v ? ' v' : ''}" part="slot" role="option" aria-selected="${i === v}" data-i="${i}">${i + 1}`
          + (marked.has(i) ? '<span class="d" part="mark"></span>' : '')
          + (c.length ? `<span class="st" part="stripes">${c.map(col => `<i style="background:${col}"></i>`).join('')}</span>` : '')
          + '</div>';
      }
      this.$r.innerHTML = h;
    }
  }
  customElements.define(TAG, KernelPatternSlots);
})();
