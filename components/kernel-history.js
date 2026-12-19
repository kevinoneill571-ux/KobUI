/* Undo/Redo bar. Set can-undo and can-redo from the host's history.
   Emits undo and redo requests. The host owns the history. */
(() => {
  const tag = 'kernel-history';
  if (customElements.get(tag)) return;
  class KernelHistory extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "Undo/Redo banner with host-controlled availability", apps: ["Slice Lab"], events: ["undo", "redo"] };
    static observedAttributes = ['can-undo', 'can-redo'];
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
:host{display:block;color:#d5dae1;font:700 12px var(--kernel-font,system-ui,sans-serif)}
div{display:flex;justify-content:flex-end;gap:6px;padding:6px;background:var(--kernel-history-bg,#1b1e21);border-radius:4px}
button{font:inherit;text-transform:uppercase;color:inherit;min-height:34px;min-width:56px;padding:0 10px;border:1px solid #444a54;border-radius:3px;background:#2b2e35;cursor:pointer}
button:hover:enabled{background:#393e47}button:disabled{color:#9097a0;cursor:default}
button:focus-visible{outline:2px solid var(--kernel-accent,#d3ebf1);outline-offset:2px}
</style><div part="bar" role="group" aria-label="Edit history"><button type="button" disabled>Undo</button><button type="button" disabled>Redo</button></div>`;
      this.buttons = [...root.querySelectorAll('button')];
      this.buttons.forEach((button, i) => button.addEventListener('click', () =>
        this.dispatchEvent(new CustomEvent(i ? 'redo' : 'undo', { bubbles: true, composed: true }))));
    }
    attributeChangedCallback() {
      this.buttons[0].disabled = !this.hasAttribute('can-undo');
      this.buttons[1].disabled = !this.hasAttribute('can-redo');
    }
  }
  customElements.define(tag, KernelHistory);
})();
