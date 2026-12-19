/* <kernel-chip> — a small tag with a label and an × to remove it. Standalone.
   Covers: Slice Lab's Patterns page (a pattern's parts, "Drums · 14 hits", each with an × that deletes it).
   Attributes: label, removable (show the ×; on by default, removable="false" hides it)
   Events:     change, detail { removed: true, label } when the × is clicked (or Delete / Backspace pressed).
               The chip doesn't remove itself: whatever owns it decides.
   Styling:    --kernel-chip --kernel-line --kernel-text --kernel-dim --kernel-danger */
(() => {
  const TAG = 'kernel-chip';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;font:500 13px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#c9ced6)}
.c{display:inline-flex;align-items:center;gap:6px;min-height:24px;padding:0 4px 0 9px;border-radius:3px;
   background:var(--kernel-chip,#2b2f36);border:1px solid var(--kernel-line,#444a53);white-space:nowrap}
:host([removable="false"]) .c{padding-right:9px}
.x{display:inline-grid;place-items:center;width:22px;height:22px;border:0;border-radius:3px;padding:0;
   background:none;color:var(--kernel-dim,#8e959e);font:600 15px/1 system-ui,sans-serif;cursor:pointer}
.x:hover,.x:focus-visible{color:var(--kernel-danger,#e5203a);outline:none;background:rgba(255,255,255,.06)}
:host([removable="false"]) .x{display:none}`;

  class KernelChip extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "tag with a label and an × to remove it (Slice Lab's pattern parts)", apps: ["Slice Lab"], events: ["change"], bench: false };
    static observedAttributes = ['label', 'removable'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><span class="c" part="chip"><span class="l" part="label"></span><button class="x" part="remove" type="button">×</button></span>`;
      this.$ = sel => s.querySelector(sel);
      const remove = () => this.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true, detail: { removed: true, label: this.label } }));
      this.$('.x').addEventListener('click', remove);
      this.$('.x').addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); } });
    }
    get label() { return this.getAttribute('label') || ''; }
    set label(v) { this.setAttribute('label', v); }
    attributeChangedCallback() {
      this.$('.l').textContent = this.label;
      this.$('.x').setAttribute('aria-label', 'Remove ' + (this.label || 'item'));
    }
  }
  customElements.define(TAG, KernelChip);
})();
