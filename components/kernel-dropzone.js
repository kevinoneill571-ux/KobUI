/* <kernel-dropzone> — the SAMPLE box: click to choose a file or drop one on it. Standalone: no imports, no globals.
   Attributes: caption("SAMPLE") placeholder name accept("audio/*") disabled
   Events:     file {file} — you decide what loading means; the part only shows the name
   Styling:    --kernel-accent --kernel-field --kernel-text --kernel-dim */
(() => {
  const TAG = 'kernel-dropzone';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif)}
button{all:unset;box-sizing:border-box;display:grid;gap:4px;width:100%;padding:9px 12px;border-radius:4px;cursor:pointer;background:var(--kernel-field,#1c1e22);border:1.5px solid var(--kernel-accent,#e5203a)}
button:hover,button.over{background:color-mix(in srgb,var(--kernel-accent,#e5203a) 12%,var(--kernel-field,#1c1e22))}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e5203a)}
.c{color:var(--kernel-accent,#e5203a);font-size:11px;font-weight:700;text-transform:uppercase}
.n{color:var(--kernel-text,#e6eaee);font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.n.ph{color:var(--kernel-dim,#8e959e);font-weight:500;font-size:14px}
input{display:none}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelDropzone extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "click/drop a file", apps: ["Slice Lab"], events: ["file"] };
    static observedAttributes = ['caption', 'placeholder', 'name', 'accept'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><button part="box"><span class="c"></span><span class="n"></span></button><input type="file">`;
      const b = s.querySelector('button'), inp = s.querySelector('input');
      this.$ = sel => s.querySelector(sel);
      const take = f => {
        if (!f) return;
        this.setAttribute('name', f.name);
        this.dispatchEvent(new CustomEvent('file', { detail: { file: f }, bubbles: true, composed: true }));
      };
      b.addEventListener('click', () => inp.click());
      inp.addEventListener('change', () => { take(inp.files[0]); inp.value = ''; });
      b.addEventListener('dragover', e => { e.preventDefault(); b.classList.add('over'); });
      b.addEventListener('dragleave', () => b.classList.remove('over'));
      b.addEventListener('drop', e => { e.preventDefault(); b.classList.remove('over'); take(e.dataTransfer.files[0]); });
    }
    attributeChangedCallback() {
      const name = this.getAttribute('name'), n = this.$('.n');
      this.$('.c').textContent = this.getAttribute('caption') || 'Sample';
      n.textContent = name || this.getAttribute('placeholder') || 'Click to load, or drag a sample here';
      n.classList.toggle('ph', !name);
      this.$('input').accept = this.getAttribute('accept') || 'audio/*';
    }
    connectedCallback() { this.attributeChangedCallback(); }
  }
  customElements.define(TAG, KernelDropzone);
})();
