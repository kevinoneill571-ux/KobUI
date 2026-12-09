/* <kernel-steps> — a strip of step cells showing which steps have a hit, with an optional playhead. Display only. Standalone.
   Covers: Slice Lab's Patterns page (a pattern's steps at a glance).
   Attributes: steps     = a string of 0 / 1, one per step ("1000100010001000"); its length is the step count
               position  = the step playing (0-based), -1 or absent for none
               label
   Styling:    --kernel-accent (hits) --kernel-track (empty steps) --kernel-play (playhead) --kernel-dim, --cell, --gap */
(() => {
  const TAG = 'kernel-steps';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;font:500 11px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
.lab{text-transform:uppercase;margin-bottom:5px}
.lab:empty{display:none}
.row{display:flex;flex-wrap:wrap;gap:var(--gap,2px)}
.s{width:var(--cell,9px);height:var(--cell,9px);border-radius:1px;background:var(--kernel-track,#2b2f36)}
.s.on{background:var(--kernel-accent,#c4f1fb)}
.s.p{box-shadow:0 0 0 1.5px var(--kernel-play,#63e463)}
.s:nth-child(4n+1):not(:first-child){margin-left:3px}`;

  class KernelSteps extends HTMLElement {
    static observedAttributes = ['steps', 'position', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="lab" part="label"></div><div class="row" role="img" part="steps"></div>`;
      this.$ = sel => s.querySelector(sel);
    }
    get steps() { return (this.getAttribute('steps') || '').replace(/[^01]/g, ''); }
    set steps(v) { this.setAttribute('steps', Array.isArray(v) ? v.map(b => (b ? 1 : 0)).join('') : v); }
    get position() { const p = parseInt(this.getAttribute('position'), 10); return Number.isFinite(p) ? p : -1; }
    set position(v) { this.setAttribute('position', v); }
    attributeChangedCallback(name) {
      const st = this.steps, pos = this.position, row = this.$('.row');
      if (name !== 'position' || row.children.length !== st.length)
        row.innerHTML = [...st].map(c => `<span class="s${c === '1' ? ' on' : ''}"></span>`).join('');
      [...row.children].forEach((c, i) => c.classList.toggle('p', i === pos));
      const lab = this.getAttribute('label') || '';
      this.$('.lab').textContent = lab;
      const hits = [...st].filter(c => c === '1').length;
      row.setAttribute('aria-label', `${lab ? lab + ': ' : ''}${hits} of ${st.length} steps have a hit`);
    }
  }
  customElements.define(TAG, KernelSteps);
})();
