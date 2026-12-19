/* <kernel-insertslot> — an insert slot: holds one of a set of things (an effect), or nothing, with a power switch.
   Tap its name to pick what goes in it (or empty it); tap the switch to turn it on and off. From SliceBox's FX page.
   Standalone: no imports, no globals.
   Attributes: options="Name;description|Name;description|..."  value(index, -1 or absent = empty)  off(present = switched off)
               label (empty text, e.g. "Slot 1: add an effect")  selected (outlined: the knobs work on it)  disabled
   Properties: value, on
   Events:     change {value, on, name} when something is picked, emptied or switched (bubbles, composed)
   Styling:    --kernel-accent --kernel-btn --kernel-outline --kernel-text --kernel-dim --kernel-panel, --width --height */
(() => {
  const TAG = 'kernel-insertslot';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;position:relative;width:var(--width,300px);max-width:100%;font:600 13px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.row{display:flex;gap:8px;padding:6px;border-radius:6px;border:1px solid var(--kernel-outline,#444a53);background:color-mix(in srgb,var(--kernel-btn,#2b2f36) 50%,transparent)}
:host([selected]) .row{border:2px solid var(--kernel-accent,#5fe07a);padding:5px}
button{all:unset;box-sizing:border-box;cursor:pointer;min-height:var(--height,40px);border-radius:4px;border:1px solid var(--kernel-outline,#444a53);background:var(--kernel-btn,#2b2f36);display:flex;align-items:center}
button:hover{filter:brightness(1.12)}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#5fe07a)}
.name{flex:1;justify-content:center;gap:8px;padding:0 12px;overflow:hidden;white-space:nowrap}
.name .d{font-weight:400;color:var(--kernel-dim,#8e959e)}
.name.empty{color:var(--kernel-dim,#8e959e);font-weight:500}
.pow{width:64px;justify-content:center;text-transform:uppercase}
.pow[aria-pressed=true]{color:var(--kernel-accent,#5fe07a);border-color:var(--kernel-accent,#5fe07a)}
.pow[hidden]{display:none}
.menu{position:absolute;left:6px;right:78px;top:calc(100% - 4px);z-index:10;display:none;flex-direction:column;padding:4px;border-radius:6px;background:var(--kernel-panel,#1d2026);border:1px solid var(--kernel-outline,#444a53);box-shadow:0 8px 24px #0008}
:host([open]) .menu{display:flex}
.menu button{border:none;background:none;padding:0 10px;gap:8px;min-height:var(--height,40px)}
.menu button:hover,.menu button.cur{background:var(--kernel-btn,#2b2f36)}
.menu button.cur::before{content:"\\2713";color:var(--kernel-accent,#5fe07a)}
.menu hr{border:none;border-top:1px solid var(--kernel-outline,#444a53);margin:4px 0}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelInsertSlot extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "an insert slot holding one of a set of things (an effect) or nothing: tap its name to pick or empty it, its switch to turn it off and on; `selected` outlines it (SliceBox's FX page)", apps: ["SliceBox"], events: ["change"] };
    static observedAttributes = ['options', 'value', 'off', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="row" part="row"><button class="name" part="name" aria-haspopup="menu"></button>`
        + `<button class="pow" part="power" aria-pressed="true">On</button></div><div class="menu" role="menu" part="menu"></div>`;
      this.$ = sel => s.querySelector(sel);
      this.$('.name').addEventListener('click', () => this.toggleAttribute('open'));
      this.$('.pow').addEventListener('click', () => { this.on = !this.on; this._fire(); });
      this._away = e => { if (!e.composedPath().includes(this)) this.removeAttribute('open'); };
    }
    connectedCallback() { document.addEventListener('pointerdown', this._away); this._render(); }
    disconnectedCallback() { document.removeEventListener('pointerdown', this._away); }
    get options() {
      return (this.getAttribute('options') || '').split('|').filter(Boolean).map(o => { const [name, desc = ''] = o.split(';'); return { name, desc }; });
    }
    get value() { const v = parseInt(this.getAttribute('value'), 10); return Number.isInteger(v) && v >= 0 && v < this.options.length ? v : -1; }
    set value(v) { this.setAttribute('value', String(v)); }
    get on() { return this.value >= 0 && !this.hasAttribute('off'); }
    set on(v) { this.toggleAttribute('off', !v); }
    _fire() {
      const o = this.options[this.value];
      this.dispatchEvent(new CustomEvent('change', { detail: { value: this.value, on: this.on, name: o ? o.name : '' }, bubbles: true, composed: true }));
    }
    _pick(v) {
      this.removeAttribute('open');
      this.value = v;
      this.removeAttribute('off');   // something new goes in switched on
      this._fire();
    }
    attributeChangedCallback() { this._render(); }
    _render() {
      if (!this.$) return;
      const opts = this.options, v = this.value, name = this.$('.name'), pow = this.$('.pow');
      const o = opts[v];
      name.classList.toggle('empty', !o);
      name.innerHTML = '';
      if (o) {
        const n = document.createElement('span'); n.textContent = o.name; name.append(n);
        if (o.desc) { const d = document.createElement('span'); d.className = 'd'; d.textContent = o.desc; name.append(d); }
      } else name.textContent = this.getAttribute('label') || 'Empty: tap to add';
      pow.hidden = !o;
      pow.setAttribute('aria-pressed', String(this.on));
      pow.textContent = this.on ? 'On' : 'Off';
      const menu = this.$('.menu');
      menu.innerHTML = '';
      opts.forEach((it, i) => {
        const b = document.createElement('button');
        b.setAttribute('role', 'menuitem');
        if (i === v) b.className = 'cur';
        b.textContent = it.desc ? `${it.name} — ${it.desc}` : it.name;
        b.addEventListener('click', () => this._pick(i));
        menu.append(b);
      });
      if (o) {
        menu.append(document.createElement('hr'));
        const e = document.createElement('button');
        e.setAttribute('role', 'menuitem');
        e.textContent = 'Empty this slot';
        e.addEventListener('click', () => this._pick(-1));
        menu.append(e);
      }
    }
  }
  customElements.define(TAG, KernelInsertSlot);
})();
