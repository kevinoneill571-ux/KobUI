/* <kernel-pad> — MPC-style drum pad with a lit edge. Standalone: no imports, no globals.
   Attributes: label sub (small second line) state(empty|loaded|selected) disabled
               key: a computer-keyboard letter that plays the pad
               bank and slot: optional Slice Lab address (A–H, 1–16)
               key-scope="group": only listen within the focused [data-pad-bank] group
               (Slice Lab's A W S E D F T G Y H U J K O L P pad shortcuts)
   Events:     trigger {velocity 1..127} on press · release. Banked events also carry {bank, slot, index, pad}.
   Methods:    flash() lights the pad, e.g. when a sequencer plays it
   Keys:       Space / Enter = hit at velocity 100. The `key` letter = hit at velocity 100, held until the
               key goes up; key repeat, modifier keys and typing in text fields are ignored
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
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "drum pad with lit edge, sends velocity; `key` plays it from the computer keyboard (Slice Lab)", apps: ["Slice Lab"], events: ["trigger", "release"] };
    static observedAttributes = ['label', 'sub', 'key', 'bank', 'slot'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><button part="pad"><span class="l"></span><span class="sub"></span></button>`;
      const b = this._b = s.querySelector('button');
      const fire = (t, d) => this.dispatchEvent(new CustomEvent(t, { detail: d, bubbles: true, composed: true }));
      const hit = velocity => {
        const address = this.address;
        this.flash(true);
        fire('trigger', { ...address, velocity });
        return () => { this.flash(false); fire('release', address); };
      };
      let pointerRelease, buttonRelease, typingRelease;
      b.addEventListener('pointerdown', e => {
        if (e.button || pointerRelease || this.hasAttribute('disabled')) return;
        try { b.setPointerCapture(e.pointerId); } catch {};
        const r = b.getBoundingClientRect(), v = Math.round(1 + 126 * (1 - (e.clientY - r.top) / r.height));
        pointerRelease = hit(Math.max(1, Math.min(127, v)));
      });
      const up = () => { pointerRelease?.(); pointerRelease = null; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      const buttonKey = e => e.key === ' ' || e.key === 'Enter';
      b.addEventListener('keydown', e => {
        if (!buttonKey(e) || e.repeat || buttonRelease || this.hasAttribute('disabled')) return;
        e.preventDefault();
        buttonRelease = hit(100);
      });
      const releaseButton = () => { buttonRelease?.(); buttonRelease = null; };
      b.addEventListener('keyup', e => { if (buttonKey(e)) releaseButton(); });
      b.addEventListener('blur', releaseButton);

      const mine = e => !!this._key && e.key?.toUpperCase() === this._key.toUpperCase();
      const letGo = () => { typingRelease?.(); typingRelease = null; };
      this._kd = e => {
        if (!mine(e) || e.metaKey || e.ctrlKey || e.altKey || this.hasAttribute('disabled')) return;
        const path = e.composedPath();
        const source = path[0];
        if (source?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(source?.tagName)) return;
        const group = path.find(node => node.hasAttribute?.('data-pad-bank'));
        if (this.getAttribute('key-scope') === 'group') {
          if (!group || this.closest('[data-pad-bank]') !== group || e.shiftKey) return;
        } else if (group) return;
        e.preventDefault();
        if (!typingRelease && !e.repeat) typingRelease = hit(100);
      };
      this._ku = e => { if (mine(e)) letGo(); };
      this._letGo = letGo;
    }
    get address() {
      const bank = this.getAttribute('bank');
      const slot = Number(this.getAttribute('slot'));
      if (!bank || !/^[A-H]$/.test(bank) || !Number.isInteger(slot) || slot < 1 || slot > 16) return {};
      return { bank, slot, index: (bank.charCodeAt(0) - 65) * 16 + slot - 1, pad: bank + slot };
    }
    connectedCallback() {
      window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku); window.addEventListener('blur', this._letGo);
    }
    disconnectedCallback() {
      window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku); window.removeEventListener('blur', this._letGo);
      this._letGo();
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
      const label = this.address.pad || this.getAttribute('label') || '';
      s.querySelector('.l').textContent = label;
      s.querySelector('.sub').textContent = this.getAttribute('sub') || '';
      this._b.setAttribute('aria-label', [label, this.getAttribute('sub')].filter(Boolean).join(' ') || 'pad');
      const k = this.getAttribute('key');
      if (k) this._b.setAttribute('aria-keyshortcuts', k.toUpperCase()); else this._b.removeAttribute('aria-keyshortcuts');
      if (k !== this._key) { this._key = k; this._letGo(); }  // a held pad lets go when its key changes
    }
  }
  customElements.define(TAG, KernelPad);
})();
