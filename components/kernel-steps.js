/* <kernel-steps> — a strip of step cells showing which steps have a hit, with an optional playhead. Standalone.
   Covers: Slice Lab's Patterns page (a pattern's steps at a glance; drag a lit step to move its notes), and
           Slice Lab's Bass page step row (notes mode: a pitch and length on each step, drawn with the mouse).
   Attributes: steps     = a string of 0 / 1, one per step ("1000100010001000"); its length is the step count
               position  = the step playing (0-based), -1 or absent for none
               label
               movable   = drag a lit step onto another step to move it there (the target stays lit if it
                           was). While dragging the old step dims and a ghost marks where it lands.
               notes     = notes mode: one token per step, comma-separated, instead of steps. Empty = no note,
                           "36" = a MIDI note (36 = C1, as Live names it), "36:2" = held for 2 steps, a trailing
                           "*" = recorded with its played timing (shown as a dot). "36:2,,,48,,39*"
               editable  = notes mode: click a step to add a note (the pitch of the note before it), click a note
                           to select it and again to remove it, drag a note up or down or scroll on it to change
                           its pitch. Editing a recorded note drops its "*" (it goes on the grid).
               mode      = notes mode, editable: "notes" (default) or "length" (a click makes the note last
                           1, 2, 4, 8 or 16 steps)
               selected  = notes mode: the selected step, -1 or absent for none
               length    = the pattern's length in steps: the steps past it show greyed out (Slice Lab's Drums page
                           shows 8 bars, greying the bars past a shorter pattern's end)
               per-row   = stack the steps in rows of this many (16: one bar per row)
               extends   = with length: a click on a greyed step lights it and lengthens the pattern to reach it,
                           to the next whole repeat of the length (4 bars, a step in bar 6: 8 bars)
   Methods:    setPitch(note) sets the selected note's pitch, as a key played on a keyboard would; false if none.
   Events:     movable: input {from, to} while dragging; change {from, to, steps} on drop
               notes:   input {notes, selected} while dragging a pitch; change {steps, notes, selected} on each edit
               extends: change {steps, length, step} when a greyed step lengthens the pattern
   Styling:    --kernel-accent (hits) --kernel-track (empty steps) --kernel-play (playhead) --kernel-dim, --cell, --gap;
               notes mode: --kernel-note (#e5203a) --kernel-select (#f0a020) --kernel-rec (#38d6e0) --note-w --note-h */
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
.s.past{opacity:.3}
:host([extends]) .s.past{cursor:pointer}
.s.p{box-shadow:0 0 0 1.5px var(--kernel-play,#63e463)}
.s:nth-child(4n+1):not(:first-child){margin-left:3px}
:host([movable]) .s.on{cursor:grab}
:host([movable]) .row.drag,:host([movable]) .row.drag .s{cursor:grabbing}
.s.from{background:var(--kernel-track,#2b2f36)}
.s.to{background:var(--kernel-accent,#c4f1fb);box-shadow:0 0 0 1.5px var(--kernel-text,#e6e9ed)}
.row.notes{gap:3px;touch-action:none}
.n{position:relative;box-sizing:border-box;width:var(--note-w,34px);height:var(--note-h,42px);border-radius:3px;
   border:1px solid var(--kernel-outline,#444a53);background:var(--kernel-track,#2b2f36);color:#fff;
   display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:3px 0;font-weight:600;user-select:none}
.n:nth-child(8n+5),.n:nth-child(8n+6),.n:nth-child(8n+7),.n:nth-child(8n+8){background:color-mix(in srgb,var(--kernel-track,#2b2f36),#fff 6%)}
.n:nth-child(4n+1):not(:first-child){margin-left:5px}
.n.on{background:var(--kernel-note,#e5203a)}
.n.held{background:color-mix(in srgb,var(--kernel-note,#e5203a) 40%,var(--kernel-track,#2b2f36))}
.n.p{box-shadow:inset 0 0 0 2px var(--kernel-play,#fff)}
.n.sel{box-shadow:inset 0 0 0 2px var(--kernel-select,#f0a020)}
.n.rec::after{content:'';position:absolute;top:3px;right:3px;width:6px;height:6px;border-radius:50%;background:var(--kernel-rec,#38d6e0)}
.n small{font-size:10px;font-weight:500}
:host([editable]) .n{cursor:pointer}
:host([editable]) .n.on{cursor:ns-resize}`;

  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const noteName = n => NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 2);
  const parse = tok => {
    const m = /^\s*(\d+)(?::(\d+))?\s*(\*)?\s*$/.exec(tok || '');
    return m ? { note: Math.min(127, +m[1]), len: Math.max(1, Math.min(16, +(m[2] || 1))), rec: !!m[3] } : null;
  };
  const format = n => (n ? n.note + (n.len > 1 ? ':' + n.len : '') + (n.rec ? '*' : '') : '');
  const pitchBefore = (list, i) => { for (let b = i - 1; b >= 0; b--) if (list[b]) return list[b].note; return 36; };

  class KernelSteps extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "strip of steps showing hits, with a playhead (Slice Lab's Patterns page); `movable` lets you drag a lit step to another step; `notes` + `editable` draw a pitch and length on each step, with a selected note a key can re-pitch (Slice Lab's Bass page); `length` greys the steps past a pattern's end, `per-row` stacks them a bar per row, and `extends` lengthens the pattern when a greyed step is clicked (Slice Lab's Drums page)", apps: ["Slice Lab"], events: ["input", "change"] };
    static observedAttributes = ['steps', 'position', 'label', 'movable', 'notes', 'selected', 'editable', 'mode', 'length', 'per-row', 'extends'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="lab" part="label"></div><div class="row" role="img" part="steps"></div>`;
      this.$ = sel => s.querySelector(sel);
      const row = this.$('.row');
      this.drag = null;
      this.pitch = null;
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
      this.emit = (type, detail) => this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
      row.addEventListener('pointerdown', e => {
        const cell = e.target.closest && e.target.closest('.s,.n');
        const i = [...row.children].indexOf(cell);
        if (i < 0) return;
        if (this.isNotes) { if (this.hasAttribute('editable')) this.noteDown(e, i, row); return; }
        if (this.hasAttribute('extends') && i >= this.length) { this.extendTo(i); return; }
        if (!this.hasAttribute('movable') || this.steps[i] !== '1') return;
        e.preventDefault();
        row.setPointerCapture(e.pointerId);
        this.drag = { from: i, to: i };
        row.classList.add('drag');
        paintDrag();
      });
      row.addEventListener('pointermove', e => {
        if (this.pitch) { this.noteMove(e); return; }
        if (!this.drag) return;
        const to = cellAt(e);
        if (to < 0 || to === this.drag.to) return;
        this.drag.to = to;
        paintDrag();
        this.emit('input', { from: this.drag.from, to });
      });
      const end = () => {
        if (this.pitch) { this.noteUp(); return; }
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
        this.emit('change', { from, to, steps: this.steps });
      };
      row.addEventListener('pointerup', end);
      row.addEventListener('pointercancel', () => { this.drag = null; this.pitch = null; row.classList.remove('drag'); paintDrag(); });
      row.addEventListener('wheel', e => {
        if (!this.isNotes || !this.hasAttribute('editable')) return;
        const cell = e.target.closest && e.target.closest('.n');
        const i = [...row.children].indexOf(cell);
        const n = this.noteList[i];
        if (!n || !e.deltaY) return;
        e.preventDefault();
        this.setNote(i, n.note + (e.deltaY < 0 ? 1 : -1));
        this.changed();
      }, { passive: false });
    }

    // ---- notes mode ----
    get isNotes() { return this.hasAttribute('notes'); }
    get noteList() { return (this.getAttribute('notes') || '').split(',').map(parse); }
    set noteList(list) { this.setAttribute('notes', list.map(format).join(',')); }
    get notes() { return this.getAttribute('notes') || ''; }
    set notes(v) { this.setAttribute('notes', Array.isArray(v) ? v.join(',') : v); }
    get selected() { const p = parseInt(this.getAttribute('selected'), 10); return Number.isFinite(p) ? p : -1; }
    set selected(v) { if (v < 0) this.removeAttribute('selected'); else this.setAttribute('selected', v); }
    setNote(i, note) {
      const list = this.noteList;
      if (!list[i]) return;
      list[i] = { ...list[i], note: Math.max(0, Math.min(127, note)), rec: false };
      this.noteList = list;
    }
    changed() { this.emit('change', { steps: this.steps, notes: this.notes, selected: this.selected }); }
    setPitch(note) {
      const i = this.selected;
      if (i < 0 || !this.noteList[i]) return false;
      this.setNote(i, note);
      this.changed();
      return true;
    }
    noteDown(e, i, row) {
      e.preventDefault();
      const list = this.noteList, n = list[i];
      if (this.getAttribute('mode') === 'length' || !n) {
        list[i] = !n ? { note: pitchBefore(list, i), len: 1, rec: false }
                     : { ...n, len: n.len >= 16 ? 1 : n.len * 2, rec: false };
        this.noteList = list;
        this.selected = i;
        this.changed();
        return;
      }
      try { row.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
      this.pitch = { i, y: e.clientY, start: n.note, moved: false, wasSelected: this.selected === i };
      this.selected = i;
    }
    noteMove(e) {
      const semis = Math.round((this.pitch.y - e.clientY) / 6);
      if (semis) this.pitch.moved = true;
      if (!this.pitch.moved) return;
      this.setNote(this.pitch.i, this.pitch.start + semis);
      this.emit('input', { notes: this.notes, selected: this.selected });
    }
    noteUp() {
      const { i, moved, wasSelected } = this.pitch;
      this.pitch = null;
      if (!moved && wasSelected) {
        const list = this.noteList;
        list[i] = null;
        this.noteList = list;
        this.selected = -1;
      }
      this.changed();
    }

    get steps() {
      if (this.isNotes) return this.noteList.map(n => (n ? '1' : '0')).join('');
      return (this.getAttribute('steps') || '').replace(/[^01]/g, '');
    }
    set steps(v) { this.setAttribute('steps', Array.isArray(v) ? v.map(b => (b ? 1 : 0)).join('') : v); }
    get length() { const n = parseInt(this.getAttribute('length'), 10); return Number.isFinite(n) && n > 0 ? n : this.steps.length; }
    set length(v) { this.setAttribute('length', v); }
    extendTo(step) {
      const old = this.length, total = this.steps.length;
      let len = old * (Math.floor(step / old) + 1);
      if (len > total) len = Math.min(total, (Math.floor(step / 16) + 1) * 16);
      const st = [...this.steps];
      st[step] = '1';
      this.setAttribute('steps', st.join(''));
      this.setAttribute('length', len);
      this.emit('change', { steps: this.steps, length: len, step });
    }
    get position() { const p = parseInt(this.getAttribute('position'), 10); return Number.isFinite(p) ? p : -1; }
    set position(v) { this.setAttribute('position', v); }
    attributeChangedCallback(name) {
      const st = this.steps, pos = this.position, row = this.$('.row');
      const lab = this.getAttribute('label') || '';
      this.$('.lab').textContent = lab;
      row.classList.toggle('notes', this.isNotes);
      if (this.isNotes) {
        const list = this.noteList, sel = this.selected;
        let holdUntil = -1;
        row.innerHTML = list.map((n, i) => {
          const held = !n && i <= holdUntil;
          if (n) holdUntil = i + n.len - 1;
          const cls = ['n', n ? 'on' : '', held ? 'held' : '', n && n.rec ? 'rec' : '', i === pos ? 'p' : '', n && i === sel ? 'sel' : '']
            .filter(Boolean).join(' ');
          return `<span class="${cls}"><span>${n ? noteName(n.note) : ''}</span><small>${n && n.len > 1 ? 'L' + n.len : ''}</small></span>`;
        }).join('');
        const count = list.filter(Boolean).length;
        row.setAttribute('aria-label', `${lab ? lab + ': ' : ''}${count} notes over ${list.length} steps`
                         + (sel >= 0 && list[sel] ? `, step ${sel + 1} selected (${noteName(list[sel].note)})` : '')
                         + (this.hasAttribute('editable') ? '. Click a step to add a note; drag a note to change its pitch.' : ''));
        return;
      }
      if (name !== 'position' || row.children.length !== st.length || row.querySelector('.n'))
        row.innerHTML = [...st].map(c => `<span class="s${c === '1' ? ' on' : ''}"></span>`).join('');
      const len = this.length, per = parseInt(this.getAttribute('per-row'), 10) || 0;
      // stacked rows: the row is as wide as `per` cells (and their gaps), and each row starts flush left
      row.style.width = per > 0 ? `calc(${per} * var(--cell,9px) + ${per - 1} * var(--gap,2px) + ${Math.ceil(per / 4) - 1} * 3px)` : '';
      row.style.rowGap = per > 0 ? 'calc(var(--gap,2px) + 1px)' : '';
      [...row.children].forEach((c, i) => {
        c.classList.toggle('p', i === pos);
        c.classList.toggle('past', i >= len);
        c.style.marginLeft = per > 0 && i % per === 0 ? '0' : '';
      });
      const hits = [...st].filter(c => c === '1').length;
      row.setAttribute('aria-label', `${lab ? lab + ': ' : ''}${hits} of ${st.length} steps have a hit`
                       + (len < st.length ? `; the pattern is ${len} steps, the rest greyed out` : '')
                       + (this.hasAttribute('movable') ? '. Drag a lit step to move it.' : ''));
    }
  }
  customElements.define(TAG, KernelSteps);
})();
