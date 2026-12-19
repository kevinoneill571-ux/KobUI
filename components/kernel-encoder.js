/* <kernel-encoder> — endless encoder with an LED ring and a push switch, as on a hardware panel.
   Standalone: no imports, no globals besides its tag. It has no value of its own: it says how far it turned.
   Attributes: label · led (ring colour: off white red orange yellow green teal blue purple magenta,
               "dim green", or a CSS colour) · disabled
   Events:     input {delta, turns} while turning (delta: +1, -2 ...; turns: the running total)
               change {pressed: true|false} when pushed and let go
   Gestures:   drag up/down or wheel to turn (Shift = one step per notch) · click to push ·
               arrow keys turn, Enter/Space pushes
   Styling:    --kernel-face --kernel-outline --kernel-pointer --kernel-text --kernel-led-off, --size
   From SliceBox's control panel (the data wheel and the seven knobs). */
(() => {
  const TAG = 'kernel-encoder';
  if (customElements.get(TAG)) return;
  const PALETTE = { off: '', white: '#f0f0f0', red: '#ff3030', orange: '#ff8c1a', yellow: '#ffe030', green: '#30e060',
                    teal: '#20d0c0', blue: '#3070ff', purple: '#a050ff', magenta: '#ff40c0' };
  const css = `
:host{display:inline-flex;flex-direction:column;align-items:center;gap:4px;width:var(--size,64px);font:500 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#dadde1);user-select:none;-webkit-user-select:none;touch-action:none}
.ring{position:relative;width:100%;aspect-ratio:1;border-radius:50%;box-sizing:border-box;border:3px solid var(--led,var(--kernel-led-off,#2a2e35));box-shadow:0 0 10px var(--glow,transparent);cursor:ns-resize;outline:none;transition:border-color .08s,box-shadow .08s}
.ring:focus-visible{outline:2px solid var(--kernel-text,#fff);outline-offset:3px}
.face{position:absolute;inset:5px;border-radius:50%;background:var(--kernel-face,#23272d);border:1px solid var(--kernel-outline,#444a53)}
.ring.down .face{filter:brightness(1.5)}
.ptr{position:absolute;left:50%;top:12%;width:2px;height:34%;margin-left:-1px;background:var(--kernel-pointer,#fff);transform-origin:50% 112%;border-radius:1px}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelEncoder extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "turn", does: "endless encoder with an LED ring in a panel colour (`led=\"green\"`, `\"dim teal\"`) and a push switch; says how far it turned, not a value (SliceBox's data wheel and knobs)", apps: ["SliceBox"], events: ["input", "change"] };
    static observedAttributes = ['label', 'led'];
    constructor() {
      super();
      this._turns = 0;
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="ring" tabindex="0" role="slider" part="ring"><div class="face"><div class="ptr"></div></div></div><span part="label"></span>`;
      const ring = this._ring = s.querySelector('.ring');
      const fire = (t, d) => this.dispatchEvent(new CustomEvent(t, { detail: d, bubbles: true, composed: true }));
      const push = pressed => { ring.classList.toggle('down', pressed); fire('change', { pressed }); };
      this._turn = delta => {
        if (!delta) return;
        this._turns += delta;
        this._draw();
        fire('input', { delta, turns: this._turns });
      };
      let drag = null;
      ring.addEventListener('pointerdown', e => {
        if (e.button) return;
        try { ring.setPointerCapture(e.pointerId); } catch {}
        drag = { y: e.clientY, acc: 0, moved: false };
      });
      ring.addEventListener('pointermove', e => {
        if (!drag) return;
        drag.acc += drag.y - e.clientY; drag.y = e.clientY;
        const steps = Math.trunc(drag.acc / 6);
        if (steps) { drag.acc -= steps * 6; drag.moved = true; this._turn(steps); }
      });
      const up = () => {
        if (drag && !drag.moved) { push(true); setTimeout(() => push(false), 80); }
        drag = null;
      };
      ring.addEventListener('pointerup', up); ring.addEventListener('pointercancel', () => { drag = null; });
      let wheel = 0;
      ring.addEventListener('wheel', e => {
        e.preventDefault();
        if (e.shiftKey || e.deltaMode) { this._turn(e.deltaY < 0 ? 1 : -1); return; }
        wheel -= e.deltaY;
        const steps = Math.trunc(wheel / 40);
        if (steps) { wheel -= steps * 40; this._turn(steps); }
      }, { passive: false });
      ring.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); this._turn(1); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); this._turn(-1); }
        else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); push(true); }
      });
      ring.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') push(false); });
    }
    connectedCallback() { this._draw(); }
    attributeChangedCallback() { this._draw(); }
    get turns() { return this._turns; }
    /** Turns it from code (a MIDI encoder, say): sends input like a hand would. */
    turn(delta) { this._turn(Math.round(+delta) || 0); }
    _draw() {
      const s = this.shadowRoot;
      s.querySelector('[part=label]').textContent = this.getAttribute('label') || '';
      this._ring.setAttribute('aria-label', this.getAttribute('label') || 'Encoder');
      s.querySelector('.ptr').style.transform = `rotate(${this._turns * 20}deg)`;
      const raw = (this.getAttribute('led') || 'off').trim().toLowerCase();
      const dim = raw.startsWith('dim ');
      const name = dim ? raw.slice(4).trim() : raw;
      const col = name in PALETTE ? PALETTE[name] : name;
      const shown = !col ? '' : dim ? `color-mix(in srgb,${col} 33%,#000)` : col;
      this.style.setProperty('--led', shown || 'var(--kernel-led-off,#2a2e35)');
      this.style.setProperty('--glow', shown && !dim ? col : 'transparent');
    }
  }
  customElements.define(TAG, KernelEncoder);
})();
