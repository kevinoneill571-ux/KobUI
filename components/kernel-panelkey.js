/* <kernel-panelkey> — a hardware panel key lit in one LED colour (like a NeoKey), held while pressed.
   Standalone: no imports, no globals besides its tag.
   Attributes: label · sub (small second line, e.g. the Shift action) · led (off white red orange yellow
               green teal blue purple magenta, "dim green", or a CSS colour) · key (a computer-keyboard
               letter that holds it) · disabled
   Events:     change {pressed: true|false} on press and release
   Keys:       Space / Enter, or the `key` letter, held = held; key repeat and typing in fields are ignored
   Styling:    --kernel-led-off --kernel-text --kernel-dim, --size
   From SliceBox's control panel (16 keys: Shift, Execute, Back, Undo, Play...). */
(() => {
  const TAG = 'kernel-panelkey';
  if (customElements.get(TAG)) return;
  const PALETTE = { off: '', white: '#f0f0f0', red: '#ff3030', orange: '#ff8c1a', yellow: '#ffe030', green: '#30e060',
                    teal: '#20d0c0', blue: '#3070ff', purple: '#a050ff', magenta: '#ff40c0' };
  const css = `
:host{display:inline-block;width:var(--size,64px);aspect-ratio:1;font:600 12px/1.15 var(--kernel-font,system-ui,sans-serif);user-select:none;-webkit-user-select:none;touch-action:none}
button{all:unset;box-sizing:border-box;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;padding:4px;border-radius:7px;cursor:pointer;
background:var(--led,var(--kernel-led-off,#22252a));color:var(--ink,var(--kernel-text,#dadde1));box-shadow:inset 0 -3px 0 rgba(0,0,0,.35),0 0 12px var(--glow,transparent);transition:filter .06s,transform .06s}
button.down{filter:brightness(1.35);transform:translateY(1px);box-shadow:inset 0 -1px 0 rgba(0,0,0,.35),0 0 16px var(--glow,transparent)}
button:focus-visible{outline:2px solid var(--kernel-text,#fff);outline-offset:2px}
.sub{font-weight:500;font-size:10px;opacity:.7}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelPanelKey extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "hardware key lit in one LED colour (`led`), held while pressed; `key` holds it from the computer keyboard (SliceBox's 20 panel keys)", apps: ["SliceBox"], events: ["change"] };
    static observedAttributes = ['label', 'sub', 'led', 'key'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><button part="key"><span class="l"></span><span class="sub"></span></button>`;
      const b = this._b = s.querySelector('button');
      this._down = new Set();
      const set = (who, on) => {
        const was = this._down.size > 0;
        on ? this._down.add(who) : this._down.delete(who);
        const now = this._down.size > 0;
        if (now === was) return;
        b.classList.toggle('down', now);
        this.dispatchEvent(new CustomEvent('change', { detail: { pressed: now }, bubbles: true, composed: true }));
      };
      b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} set('pointer', true); });
      b.addEventListener('pointerup', () => set('pointer', false));
      b.addEventListener('pointercancel', () => set('pointer', false));
      const btnKey = e => e.key === ' ' || e.key === 'Enter';
      b.addEventListener('keydown', e => { if (btnKey(e) && !e.repeat) { e.preventDefault(); set('button', true); } });
      b.addEventListener('keyup', e => { if (btnKey(e)) set('button', false); });
      b.addEventListener('blur', () => set('button', false));
      const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.composedPath()[0]?.tagName || '') || e.composedPath()[0]?.isContentEditable;
      const mine = e => this._key && e.key?.toLowerCase() === this._key && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e);
      this._kd = e => { if (mine(e) && !e.repeat && !this.hasAttribute('disabled')) set('letter', true); };
      this._ku = e => { if (e.key?.toLowerCase() === this._key) set('letter', false); };
      this._blur = () => set('letter', false);
    }
    connectedCallback() {
      addEventListener('keydown', this._kd); addEventListener('keyup', this._ku); addEventListener('blur', this._blur);
      this._draw();
    }
    disconnectedCallback() { removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku); removeEventListener('blur', this._blur); }
    attributeChangedCallback() { this._draw(); }
    get pressed() { return this._down.size > 0; }
    _draw() {
      const s = this.shadowRoot;
      s.querySelector('.l').textContent = this.getAttribute('label') || '';
      s.querySelector('.sub').textContent = this.getAttribute('sub') || '';
      this._key = (this.getAttribute('key') || '').toLowerCase();
      const raw = (this.getAttribute('led') || 'off').trim().toLowerCase();
      const dim = raw.startsWith('dim ');
      const name = dim ? raw.slice(4).trim() : raw;
      const col = name in PALETTE ? PALETTE[name] : name;
      const shown = !col ? '' : dim ? `color-mix(in srgb,${col} 33%,#000)` : col;
      this.style.setProperty('--led', shown || 'var(--kernel-led-off,#22252a)');
      this.style.setProperty('--glow', shown && !dim ? `color-mix(in srgb,${col} 50%,transparent)` : 'transparent');
      // dark text on bright keys
      this.style.setProperty('--ink', shown && !dim && ['white', 'yellow', 'green', 'teal', 'orange'].includes(name) ? '#111' : 'var(--kernel-text,#dadde1)');
    }
  }
  customElements.define(TAG, KernelPanelKey);
})();
