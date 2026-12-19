/* Playback quantization controls. Defaults to on at 1/16.
   Set .value = { on, division }; change emits the same shape for the host to apply.
   apply adds a one-shot Quantize button that snaps a recorded pattern to the grid for good
   (Slice Lab's Patterns page); pressing it emits change with { on, division, apply: true }.
   apply-only shows just that button. grid-only shows just the note value menu (Slice Lab's top bar);
   that menu also holds 'Recorded hits play quantized' (ticked while on) to switch on and off,
   and reads Quantize Off while off. */
(() => {
  const tag = 'kernel-quantize';
  if (customElements.get(tag)) return;
  const divisions = [64, 32, 16, 8, 4];
  class KernelQuantize extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "playback quantize toggle and note division; `apply` adds a one-shot Quantize button that snaps a recorded pattern for good (`apply-only` shows just it; Slice Lab's Patterns page); `grid-only` shows just the 1/4–1/64 note menu (Slice Lab's top bar), which also holds 'Recorded hits play quantized' to switch on/off and reads Quantize Off while off (SliceLab)", apps: ["Slice Lab"], events: ["change"] };
    static observedAttributes = ['off', 'division', 'apply', 'apply-only', 'grid-only'];
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
:host{display:inline-block;font:700 13px var(--kernel-font,system-ui,sans-serif)}
div{display:flex;gap:6px} button,select{font:inherit;min-height:34px;color:#e6e9ed;background:#272b31;border:1px solid #444a54;border-radius:4px;padding:0 10px;cursor:pointer}
button{min-width:106px}[hidden]{display:none}button[aria-pressed=true]{background:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#17252e)}
button:focus-visible,select:focus-visible{outline:2px solid var(--kernel-accent,#d3ebf1);outline-offset:2px}
</style><div role="group" aria-label="Playback quantization"><button type="button" class="toggle">Quantize On</button><select aria-label="Quantize note division">${divisions.map(n => `<option value="${n}">1/${n} note</option>`).join('')}<option value="off" hidden>Quantize Off</option><option class="toggleitem" value="toggle">Recorded hits play quantized</option></select><button type="button" class="apply" hidden>Quantize</button></div>`;
      this.button = root.querySelector('.toggle');
      this.applyButton = root.querySelector('.apply');
      this.applyButton.addEventListener('click', () => this.emitChange(true));
      this.select = root.querySelector('select');
      this.button.addEventListener('click', () => { this.toggleAttribute('off'); this.emitChange(); });
      this.toggleItem = root.querySelector('.toggleitem');
      this.select.addEventListener('change', () => {
        if (this.select.value === 'toggle') this.toggleAttribute('off');
        else if (this.select.value !== 'off') this.setAttribute('division', this.select.value);
        this.attributeChangedCallback();
        this.emitChange();
      });
    }
    connectedCallback() { this.attributeChangedCallback(); }
    get value() {
      const division = Number(this.getAttribute('division'));
      return { on: !this.hasAttribute('off'), division: divisions.includes(division) ? division : 16 };
    }
    set value({ on, division }) {
      this.toggleAttribute('off', !on);
      this.setAttribute('division', division);
    }
    attributeChangedCallback() {
      const { on, division } = this.value;
      this.button.textContent = on ? 'Quantize On' : 'Quantize Off';
      this.button.setAttribute('aria-pressed', String(on));
      const only = this.hasAttribute('apply-only'), gridOnly = this.hasAttribute('grid-only');
      this.toggleItem.hidden = !gridOnly;
      this.toggleItem.textContent = (on ? '\u2713 ' : '') + 'Recorded hits play quantized';
      this.select.value = gridOnly && !on ? 'off' : division;
      this.applyButton.hidden = gridOnly || (!only && !this.hasAttribute('apply'));
      this.button.hidden = only || gridOnly;
      this.select.hidden = only;
      this.applyButton.title = `Snap the recorded hits to 1/${division} for good`;
    }
    emitChange(apply = false) {
      const detail = apply ? { ...this.value, apply: true } : this.value;
      this.dispatchEvent(new CustomEvent('change', { detail, bubbles: true, composed: true }));
    }
  }
  customElements.define(tag, KernelQuantize);
})();
