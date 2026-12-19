/* <kernel-shotlist> — a cut list: each shot is a time range with a camera pick (yadlos-wokshop's Auto-Cut Performance rough cut).
   Standalone: no imports, no globals.
   Attributes: shots("0:A|5.2:B|10:C" = start seconds : angle) angles("A|B|C") length(seconds, end of the last shot)
               prefix("Camera ") unit(" s") disabled
   Properties: .shots = [{start, angle}] (read or set), .angles, .length
   Events:     change {index, angle, shots} when a shot's camera is changed
   Styling:    --kernel-text --kernel-dim --kernel-btn --kernel-outline --kernel-accent --kernel-font, --width */
(() => {
  const TAG = 'kernel-shotlist';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;width:var(--width,100%);font:500 13px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
ol{display:grid;gap:5px;margin:0;padding:0;list-style:none}
li{display:flex;align-items:center;gap:8px}
.n{min-width:1.6em;color:var(--kernel-dim,#8e959e);font-variant-numeric:tabular-nums}
.t{flex:1;font-variant-numeric:tabular-nums}
select{min-height:28px;padding:0 8px;border:1px solid var(--kernel-outline,#444a53);border-radius:4px;background:var(--kernel-btn,#2b2f36);color:inherit;font:inherit}
select:focus-visible{outline:2px solid var(--kernel-accent,#e5203a);outline-offset:1px}
.empty{color:var(--kernel-dim,#8e959e)}
:host([disabled]){opacity:.45;pointer-events:none}`;
  const fmt = v => Number(v).toFixed(3).replace(/\.?0+$/, '');

  class KernelShotlist extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "cut list: each shot's time range with a camera pick (yadlos-wokshop's Auto-Cut Performance)", apps: ["yadlos-wokshop"], events: ["change"] };
    static observedAttributes = ['shots', 'angles', 'length', 'prefix', 'unit', 'disabled'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><ol part="list"></ol>`;
      this._ol = s.querySelector('ol');
      this._ol.addEventListener('change', e => {
        const sel = e.target.closest('select'); if (!sel) return;
        const i = +sel.dataset.i, list = this.shots;
        list[i].angle = sel.value;
        this._set(list);
        this.dispatchEvent(new CustomEvent('change', { detail: { index: i, angle: sel.value, shots: this.shots }, bubbles: true, composed: true }));
      });
    }
    get angles() { return (this.getAttribute('angles') || 'A|B|C').split('|').filter(Boolean); }
    get length() { return parseFloat(this.getAttribute('length')) || 0; }
    get shots() {
      return (this.getAttribute('shots') || '').split('|').filter(Boolean).map(p => {
        const [start, angle] = p.split(':'); return { start: parseFloat(start) || 0, angle: angle ?? this.angles[0] };
      }).sort((a, b) => a.start - b.start);
    }
    set shots(list) { this._set(list); }
    _set(list) { this.setAttribute('shots', list.map(s => fmt(s.start) + ':' + s.angle).join('|')); }
    attributeChangedCallback() { this._render(); }
    connectedCallback() { this._render(); }
    _render() {
      const shots = this.shots, angles = this.angles, prefix = this.getAttribute('prefix') ?? 'Camera ', unit = this.getAttribute('unit') ?? ' s';
      const focused = this.shadowRoot.activeElement?.dataset.i;
      if (!shots.length) { this._ol.innerHTML = '<li class="empty">No shots yet</li>'; return; }
      this._ol.replaceChildren(...shots.map((shot, i) => {
        const end = shots[i + 1]?.start ?? (this.length || shot.start);
        const li = document.createElement('li'); li.setAttribute('part', 'shot');
        const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
        const t = document.createElement('span'); t.className = 't'; t.textContent = fmt(shot.start) + '–' + fmt(end) + unit;
        const sel = document.createElement('select'); sel.dataset.i = i; sel.setAttribute('part', 'pick');
        sel.setAttribute('aria-label', 'Camera for shot ' + (i + 1) + ' at ' + fmt(shot.start) + ' seconds');
        const opts = angles.includes(shot.angle) ? angles : [...angles, shot.angle];
        opts.forEach(a => { const o = document.createElement('option'); o.value = a; o.textContent = prefix + a; sel.append(o); });
        sel.value = shot.angle;
        sel.disabled = this.hasAttribute('disabled');
        li.append(n, t, sel); return li;
      }));
      if (focused != null) this._ol.querySelector(`select[data-i="${focused}"]`)?.focus();
    }
  }
  customElements.define(TAG, KernelShotlist);
})();
