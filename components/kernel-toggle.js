/* <kernel-toggle> — pill button. Latching by default, or momentary. Standalone: no imports, no globals.
   Content:    its text (slot), e.g. <kernel-toggle>Link slices</kernel-toggle>
   Attributes: on momentary tone(pale|outline|solid) disabled
     pale    = turns pale when on (Slice Lab pills)
     outline = accent outline when on (pad bank buttons, SSL toggles)
     solid   = always-filled accent action button (pair with momentary)
   Events:     change {on} when latched state flips · press / release (momentary)
   Styling:    --kernel-accent --kernel-on --kernel-on-text --kernel-btn --kernel-outline --kernel-text, --height */
(() => {
  const TAG = 'kernel-toggle';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;font:600 13px/1 var(--kernel-font,system-ui,sans-serif)}
button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:var(--height,32px);min-width:100%;padding:0 12px;border-radius:4px;cursor:pointer;
text-transform:uppercase;color:var(--kernel-text,#e6eaee);background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-outline,#444a53);transition:background .08s}
button:hover{background:var(--kernel-btn-hover,#33373e)}
button:active{filter:brightness(.85)}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e5203a)}
button[aria-pressed=true]{background:var(--kernel-on,#d3ebf1);border-color:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#1d3a44)}
:host([tone=outline]) button[aria-pressed=true]{background:color-mix(in srgb,var(--kernel-accent,#e5203a) 14%,transparent);border-color:var(--kernel-accent,#e5203a);color:var(--kernel-accent,#e5203a)}
:host([tone=solid]) button{background:var(--kernel-accent,#e5203a);border-color:var(--kernel-accent,#e5203a);color:#fff}
:host([tone=solid]) button[aria-pressed=true]{filter:brightness(.8)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelToggle extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "latching or momentary pill button", apps: ["Slice Lab", "openflowfm/widgets"], events: ["change", "press", "release"] };
    static observedAttributes = ['on'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><button part="button" aria-pressed="false"><slot></slot></button>`;
      const b = this._b = s.querySelector('button');
      const fire = (t, d) => this.dispatchEvent(new CustomEvent(t, { detail: d, bubbles: true, composed: true }));
      const press = () => { if (!this.hasAttribute('momentary')) return; this._show(true); fire('press', { on: true }); };
      const release = () => { if (!this.hasAttribute('momentary') || b.getAttribute('aria-pressed') !== 'true') return; this._show(false); fire('release', { on: false }); };
      b.addEventListener('pointerdown', e => { if (!e.button) press(); });
      b.addEventListener('pointerup', release); b.addEventListener('pointerleave', release);
      b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(); });
      b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') release(); });
      b.addEventListener('click', () => {
        if (this.hasAttribute('momentary')) return;
        this.on = !this.on; fire('change', { on: this.on });
      });
    }
    get on() { return this.hasAttribute('on'); }
    set on(v) { this.toggleAttribute('on', !!v); }
    _show(v) { this._b.setAttribute('aria-pressed', String(v)); }
    attributeChangedCallback() { this._show(this.on); }
  }
  customElements.define(TAG, KernelToggle);
})();
