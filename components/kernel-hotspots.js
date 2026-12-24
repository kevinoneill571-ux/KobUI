/* <kernel-hotspots> — landmarks pinned over a map or picture; pick one, click it again to show all. Standalone: no imports, no globals.
   Attributes: spots("Main Stage@18,30|Food Court@81,29") — label@x,y in percent of the area
               icons("◉|◇")  optional glyph per spot
               states("ready|issue") optional status dot per spot: ready busy issue unknown
               value(index of the picked spot, -1 = none)  src(background image)  label(aria name)  disabled
   Events:     change {value, text}  (value -1 and text "" when the pick is cleared)
   Keys:       arrows move between spots, Enter/Space picks, Escape clears
   Styling:    --kernel-panel --kernel-text --kernel-dim --kernel-accent --kernel-outline --kernel-btn,
               --kernel-ready --kernel-busy --kernel-issue --kernel-unknown, --width --height
   (from an event dashboard's map landmarks) */
(() => {
  const TAG = 'kernel-hotspots';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,320px);font:600 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.area{position:relative;width:100%;height:var(--height,200px);border:1px solid var(--kernel-outline,#444a53);border-radius:6px;overflow:hidden;
  background:var(--kernel-panel,#1c1f24) center/cover no-repeat}
button{all:unset;box-sizing:border-box;position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer}
.icon{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;font-size:15px;background:var(--kernel-btn,#2b2f36);
  border:2px solid var(--kernel-outline,#444a53);transition:transform .12s,border-color .12s}
.name{display:flex;align-items:center;gap:5px;padding:3px 7px;border-radius:10px;background:rgba(0,0,0,.6);white-space:nowrap;color:var(--kernel-text,#e6eaee)}
i{width:7px;height:7px;border-radius:50%;background:var(--kernel-unknown,#8e959e)}
i[hidden]{display:none}
i.ready{background:var(--kernel-ready,#52b56e)} i.busy{background:var(--kernel-busy,#e5c049)} i.issue{background:var(--kernel-issue,#e0574a)}
button:hover .icon{transform:scale(1.08)}
button:focus-visible .icon{box-shadow:0 0 0 3px var(--kernel-accent,#e5203a)}
button[aria-pressed=true] .icon{border-color:var(--kernel-accent,#e5203a);transform:scale(1.15)}
button[aria-pressed=true] .name{background:var(--kernel-accent,#e5203a);color:var(--kernel-on-text,#fff)}
.area.picked button[aria-pressed=false]{opacity:.55}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelHotspots extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "pick one landmark pinned over a map or picture, click again to clear; optional icon and status dot per spot (an event dashboard's map)", apps: ["Event dashboard"], events: ["change"] };
    static observedAttributes = ['spots', 'icons', 'states', 'value', 'src', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="area" role="group" part="area"></div>`;
      this._a = s.querySelector('.area');
      this._a.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this._pick(+b.dataset.i); });
      this._a.addEventListener('keydown', e => {
        if (e.key === 'Escape') { if (this.value >= 0) { e.preventDefault(); this._set(-1); } return; }
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return; e.preventDefault();
        const n = this.spots.length; if (!n) return;
        const at = e.target.closest?.('button') ? +e.target.dataset.i : Math.max(0, this.value);
        this._a.children[(at + d + n) % n]?.focus();
      });
    }
    get spots() {
      return (this.getAttribute('spots') || '').split('|').filter(Boolean).map(t => {
        const at = t.lastIndexOf('@'), [x, y] = (at < 0 ? '' : t.slice(at + 1)).split(',').map(Number);
        return { text: (at < 0 ? t : t.slice(0, at)).trim(), x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 50 };
      });
    }
    get value() { const v = parseInt(this.getAttribute('value')); return v >= 0 && v < this.spots.length ? v : -1; }
    set value(v) { this.setAttribute('value', v); }
    get text() { return this.spots[this.value]?.text || ''; }
    _set(i) {
      this.value = i;
      this.dispatchEvent(new CustomEvent('change', { detail: { value: this.value, text: this.text }, bubbles: true, composed: true }));
    }
    _pick(i) { this._set(i === this.value ? -1 : i); }
    attributeChangedCallback(name) {
      const spots = this.spots, list = k => (this.getAttribute(k) || '').split('|');
      if (name !== 'value' || this._a.children.length !== spots.length) {
        this._a.replaceChildren(...spots.map((sp, i) => {
          const b = document.createElement('button');
          b.dataset.i = i; b.setAttribute('part', 'spot');
          b.style.left = sp.x + '%'; b.style.top = sp.y + '%';
          b.innerHTML = '<span class="icon" aria-hidden="true"></span><span class="name"><i></i><span></span></span>';
          b.querySelector('.name span').textContent = sp.text;
          return b;
        }));
      }
      const src = this.getAttribute('src');
      this._a.style.backgroundImage = src ? `url("${src.replace(/["\\]/g, '\\$&')}")` : '';
      this._a.setAttribute('aria-label', this.getAttribute('label') || 'Map');
      const icons = list('icons'), states = list('states'), v = this.value;
      this._a.classList.toggle('picked', v >= 0);
      [...this._a.children].forEach((b, i) => {
        b.querySelector('.icon').textContent = icons[i] || '●';
        const st = ['ready', 'busy', 'issue', 'unknown'].includes(states[i]) ? states[i] : '';
        const dot = b.querySelector('i'); dot.className = st; dot.hidden = !st;
        b.setAttribute('aria-pressed', i === v);
        b.setAttribute('aria-label', spots[i].text + (st ? ', ' + st : ''));
        b.tabIndex = i === (v >= 0 ? v : 0) ? 0 : -1;
      });
    }
  }
  customElements.define(TAG, KernelHotspots);
})();
