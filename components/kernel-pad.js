/* <kernel-pad> — MPC-style drum pad with a lit edge. Standalone: no imports, no globals.
   Attributes: label sub (small second line) state(empty|loaded|selected) disabled
   Events:     trigger {velocity 1..127} on press (higher press point = harder hit) · release
   Methods:    flash() lights the pad, e.g. when a sequencer plays it
   Keys:       Space / Enter = hit at velocity 100
   Styling:    --kernel-led-empty --kernel-led-loaded --kernel-led-selected --kernel-led-hit --kernel-pad --kernel-text, --size */
(() => {
  const TAG = 'kernel-pad';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--size,72px);aspect-ratio:1;font:600 12px/1.2 var(--kernel-font,system-ui,sans-serif);user-select:none;-webkit-user-select:none;touch-action:none;--led:var(--kernel-led-loaded,#f5c400)}
:host([state=empty]){--led:var(--kernel-led-empty,#e5203a)}
:host([state=selected]){--led:var(--kernel-led-selected,#63e463)}
button{all:unset;box-sizing:border-box;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:7px 8px;border-radius:6px;cursor:pointer;
background:var(--kernel-pad,#0c0c0e);color:var(--kernel-text,#c9ced6);box-shadow:inset 0 0 0 2px var(--led),inset 0 -14px 18px -14px var(--led);transition:box-shadow .25s,background .25s}
button:focus-visible{outline:2px solid var(--kernel-text,#fff);outline-offset:2px}
button.hit{transition:none;background:color-mix(in srgb,var(--kernel-led-hit,#fff) 22%,var(--kernel-pad,#0c0c0e));box-shadow:inset 0 0 0 3px var(--kernel-led-hit,#fff),0 0 18px color-mix(in srgb,var(--led) 60%,transparent)}
.sub{font-weight:500;font-size:11px;color:var(--kernel-dim,#8e959e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelPad extends HTMLElement {
    static observedAttributes = ['label', 'sub'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><button part="pad"><span class="l"></span><span class="sub"></span></button>`;
      const b = this._b = s.querySelector('button');
      const fire = (t, d) => this.dispatchEvent(new CustomEvent(t, { detail: d, bubbles: true, composed: true }));
      let down = false;
      b.addEventListener('pointerdown', e => {
        if (e.button) return;
        down = true; try { b.setPointerCapture(e.pointerId); } catch {};
        const r = b.getBoundingClientRect(), v = Math.round(1 + 126 * (1 - (e.clientY - r.top) / r.height));
        this.flash(true); fire('trigger', { velocity: Math.max(1, Math.min(127, v)) });
      });
      const up = () => { if (!down) return; down = false; this.flash(false); fire('release', {}); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); this.flash(true); fire('trigger', { velocity: 100 }); } });
      b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { this.flash(false); fire('release', {}); } });
    }
    /* flash() = short blink; flash(true) holds lit until flash(false) */
    flash(hold) {
      clearTimeout(this._t);
      if (hold === false) { this._b.classList.remove('hit'); return; }
      this._b.classList.add('hit');
      if (hold !== true) this._t = setTimeout(() => this._b.classList.remove('hit'), 90);
    }
    attributeChangedCallback() {
      const s = this.shadowRoot;
      s.querySelector('.l').textContent = this.getAttribute('label') || '';
      s.querySelector('.sub').textContent = this.getAttribute('sub') || '';
      this._b.setAttribute('aria-label', [this.getAttribute('label'), this.getAttribute('sub')].filter(Boolean).join(' ') || 'pad');
    }
  }
  customElements.define(TAG, KernelPad);
})();
