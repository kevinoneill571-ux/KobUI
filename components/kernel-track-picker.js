/* <kernel-track-picker> — a tick list of arranged tracks, each with a picture of its blocks over the bars.
   From Slice Lab's Export panel (Export Grid tracks). Standalone: no imports, no globals.
   Data:       el.tracks = [{ name, source, colour, blocks: [[startBar, bars], ...], on, muted }]
   Attributes: bars (how many bars the pictures span, default 8) · start (first bar number shown, default 1)
   Events:     change {selected: [index...], count} when a tick flips or all/none is pressed
   Styling:    --kernel-accent --kernel-text --kernel-dim --kernel-line --kernel-lane */
(() => {
  const TAG = 'kernel-track-picker';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;color:var(--kernel-text,#e6eaee);font:500 13px/1.2 var(--kernel-font,system-ui,sans-serif)}
.ruler,.row{display:grid;grid-template-columns:24px 140px 1fr 56px;gap:10px;align-items:center}
.ruler{color:var(--kernel-dim,#8e959e);font-size:11px;margin-bottom:2px}
.ruler .nums{display:grid}
.row{padding:6px 0;border-bottom:1px solid var(--kernel-line,#2a2e35)}
input{width:16px;height:16px;margin:0;accent-color:var(--kernel-accent,#e5203a);cursor:pointer}
input:focus-visible{outline:2px solid var(--kernel-accent,#e5203a);outline-offset:2px}
.name{border-left:4px solid;padding-left:8px;min-width:0}
.name b{display:block;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.name small{color:var(--kernel-dim,#8e959e);font-size:11px}
.row.off .name b{color:var(--kernel-dim,#8e959e)}
.lane{position:relative;height:18px;border-radius:2px;background:var(--kernel-lane,#2b2f36)}
.lane i{position:absolute;top:0;bottom:0;border-radius:2px;border-right:1px solid rgba(0,0,0,.35)}
.row.off .lane i{opacity:.3}
.len{color:var(--kernel-dim,#8e959e);text-align:right;font-size:12px}
.sel{display:flex;gap:8px;margin-top:8px}
button{all:unset;cursor:pointer;padding:5px 10px;border:1px solid #444a53;border-radius:4px;font-size:12px;text-transform:uppercase;background:#2b2f36}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#e5203a)}
.empty{color:var(--kernel-dim,#8e959e);padding:12px 0;text-align:center}`;

  class KernelTrackPicker extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "tick list of arranged tracks, each with a picture of its blocks over the bars; muted ones start unticked; Select all / none (Slice Lab's Export)", apps: ["Slice Lab"], events: ["change"] };
    static observedAttributes = ['bars', 'start'];
    constructor() {
      super();
      this._tracks = [];
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="ruler" part="ruler"><span></span><span></span><div class="nums"></div><span></span></div>
<div class="list" role="group" aria-label="Tracks to export"></div>
<div class="sel"><button type="button" data-all>Select all</button><button type="button" data-none>Select none</button></div>`;
      this._list = s.querySelector('.list');
      this._nums = s.querySelector('.nums');
      s.querySelector('[data-all]').addEventListener('click', () => this._setAll(true));
      s.querySelector('[data-none]').addEventListener('click', () => this._setAll(false));
    }
    connectedCallback() { this._render(); }
    attributeChangedCallback() { this._render(); }
    get bars() { return Math.max(1, Math.trunc(Number(this.getAttribute('bars')) || 8)); }
    get start() { return Math.max(1, Math.trunc(Number(this.getAttribute('start')) || 1)); }
    get tracks() { return this._tracks; }
    set tracks(v) {
      this._tracks = (Array.isArray(v) ? v : []).map(t => ({ ...t, on: t.on ?? !t.muted }));
      this._render();
    }
    get selected() { return this._tracks.map((t, i) => t.on ? i : -1).filter(i => i >= 0); }
    _fire() {
      const selected = this.selected;
      this.dispatchEvent(new CustomEvent('change', { detail: { selected, count: selected.length }, bubbles: true, composed: true }));
    }
    _setAll(on) { this._tracks.forEach(t => { t.on = on; }); this._render(); this._fire(); }
    _render() {
      if (!this._list) return;
      const n = this.bars, first = this.start - 1, every = n <= 16 ? 1 : n <= 32 ? 4 : 8;
      this._nums.style.gridTemplateColumns = `repeat(${n},1fr)`;
      this._nums.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i % every ? '' : first + i + 1}</span>`).join('');
      this._list.innerHTML = '';
      if (!this._tracks.length) { this._list.innerHTML = '<div class="empty">Nothing arranged yet</div>'; return; }
      this._tracks.forEach((t, i) => {
        const row = document.createElement('div');
        row.className = 'row' + (t.on ? '' : ' off');
        row.setAttribute('part', 'row');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !!t.on;
        box.setAttribute('aria-label', `Export ${t.name}`);
        box.addEventListener('change', () => { t.on = box.checked; row.classList.toggle('off', !t.on); this._fire(); });
        const name = document.createElement('div');
        name.className = 'name';
        name.style.borderColor = t.colour || '#888';
        name.innerHTML = '<b></b><small></small>';
        name.querySelector('b').textContent = t.name || 'Track';
        name.querySelector('small').textContent = (t.source || '') + (t.muted ? ' · muted' : '');
        const lane = document.createElement('div');
        lane.className = 'lane';
        (t.blocks || []).forEach(([s, len]) => {
          const a = Math.max(s - first, 0), e = Math.min(s - first + len, n);
          if (e <= a) return;
          const b = document.createElement('i');
          b.style.cssText = `left:${a / n * 100}%;width:${(e - a) / n * 100}%;background:${t.colour || '#888'}`;
          lane.append(b);
        });
        const len = document.createElement('span');
        len.className = 'len';
        len.textContent = `${n} ${n === 1 ? 'bar' : 'bars'}`;
        row.append(box, name, lane, len);
        this._list.append(row);
      });
    }
  }
  customElements.define(TAG, KernelTrackPicker);
})();
