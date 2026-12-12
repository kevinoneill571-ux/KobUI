/* <kernel-steps> — a strip of step cells showing which steps have a hit, with an optional playhead. Standalone.
   Covers: Slice Lab's Patterns page (a pattern's steps at a glance; drag a lit step to move its notes).
   Attributes: steps     = a string of 0 / 1, one per step ("1000100010001000"); its length is the step count
               position  = the step playing (0-based), -1 or absent for none
               label
               movable   = drag a lit step onto another step to move it there (the target stays lit if it
                           was). While dragging the old step dims and a ghost marks where it lands.
   Events:     input  {from, to} while dragging; change {from, to, steps} on drop (movable only)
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
.s:nth-child(4n+1):not(:first-child){margin-left:3px}
:host([movable]) .s.on{cursor:grab}
:host([movable]) .row.drag,:host([movable]) .row.drag .s{cursor:grabbing}
.s.from{background:var(--kernel-track,#2b2f36)}
.s.to{background:var(--kernel-accent,#c4f1fb);box-shadow:0 0 0 1.5px var(--kernel-text,#e6e9ed)}`;

  class KernelSteps extends HTMLElement {
    static observedAttributes = ['steps', 'position', 'label', 'movable'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="lab" part="label"></div><div class="row" role="img" part="steps"></div>`;
      this.$ = sel => s.querySelector(sel);
      const row = this.$('.row');
      this.drag = null;
      const cellAt = e => {
        const cells = [...row.children];
        let best = -1, dist = Infinity;
        cells.forEach((c, i) => {
          const r = c.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2));
          if (d < dist) { dist = d; best = i; }
        });
        return best;
      };
      const paintDrag = () => [...row.children].forEach((c, i) => {
        c.classList.toggle('from', !!this.drag && i === this.drag.from && this.drag.to !== this.drag.from);
        c.classList.toggle('to', !!this.drag && i === this.drag.to);
      });
      const emit = (type, detail) => this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
      row.addEventListener('pointerdown', e => {
        if (!this.hasAttribute('movable')) return;
        const i = [...row.children].indexOf(e.target);
        if (i < 0 || this.steps[i] !== '1') return;
        e.preventDefault();
        row.setPointerCapture(e.pointerId);
        this.drag = { from: i, to: i };
        row.classList.add('drag');
        paintDrag();
      });
      row.addEventListener('pointermove', e => {
        if (!this.drag) return;
        const to = cellAt(e);
        if (to < 0 || to === this.drag.to) return;
        this.drag.to = to;
        paintDrag();
        emit('input', { from: this.drag.from, to });
      });
      const end = () => {
        if (!this.drag) return;
        const { from, to } = this.drag;
        this.drag = null;
        row.classList.remove('drag');
        paintDrag();
        if (to === from) return;
        const st = [...this.steps];
        st[from] = '0';
        st[to] = '1';
        this.setAttribute('steps', st.join(''));
        emit('change', { from, to, steps: this.steps });
      };
      row.addEventListener('pointerup', end);
      row.addEventListener('pointercancel', () => { this.drag = null; row.classList.remove('drag'); paintDrag(); });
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
      row.setAttribute('aria-label', `${lab ? lab + ': ' : ''}${hits} of ${st.length} steps have a hit`
                       + (this.hasAttribute('movable') ? '. Drag a lit step to move it.' : ''));
    }
  }
  customElements.define(TAG, KernelSteps);
})();
