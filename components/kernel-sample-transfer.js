/* Metadata and gold action for one selected section or stem.
   Set .sample to a host-owned object (including its audio or source ID).
   Emits transfer { sample }; the host performs the transfer. */
(() => {
  const tag = 'kernel-sample-transfer';
  if (customElements.get(tag)) return;
  class KernelSampleTransfer extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "gold transfer action with sample or stem metadata", apps: ["Crate-Digger", "Slice Lab"], events: ["transfer"] };
    static observedAttributes = ['title', 'kind', 'bpm', 'key', 'credit', 'action', 'disabled'];
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
:host{display:block;color:#eee;font:500 13px/1.35 var(--kernel-font,system-ui,sans-serif)}
article{display:grid;gap:6px;padding:12px;border-radius:5px;background:#181818;border:1px solid #343434}
strong,span{overflow-wrap:anywhere}span{color:#b8b8b8}span:empty{display:none}
button{justify-self:start;font:700 13px var(--kernel-font,system-ui,sans-serif);min-height:34px;padding:0 12px;border:0;border-radius:4px;background:var(--kernel-transfer,#e8b747);color:#171203;cursor:pointer}
button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:2px solid #fff;outline-offset:2px}
</style><article><strong></strong><span class="detail"></span><span class="credit"></span><button type="button"></button></article>`;
      this.nameEl = root.querySelector('strong');
      this.detailsEl = root.querySelector('.detail');
      this.creditEl = root.querySelector('.credit');
      this.button = root.querySelector('button');
      this.button.addEventListener('click', () => this.dispatchEvent(new CustomEvent('transfer', {
        detail: { sample: this.sample }, bubbles: true, composed: true
      })));
    }
    connectedCallback() { this.attributeChangedCallback(); }
    get sample() {
      return this._sample ?? Object.fromEntries(['title', 'kind', 'bpm', 'key', 'credit'].map(key => [key, this.getAttribute(key)]));
    }
    set sample(value) { this._sample = value; this.attributeChangedCallback(); }
    attributeChangedCallback() {
      const { title, kind, bpm, key, credit } = this.sample;
      this.nameEl.textContent = title || 'Selected audio';
      this.detailsEl.textContent = [kind, bpm && `${bpm} BPM`, key].filter(Boolean).join(' · ');
      this.creditEl.textContent = credit || '';
      this.button.textContent = this.getAttribute('action') || 'Send to Edit';
      this.button.disabled = this.hasAttribute('disabled');
    }
  }
  customElements.define(tag, KernelSampleTransfer);
})();
