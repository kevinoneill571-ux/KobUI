/* <kernel-cliplane> — one timeline lane of clips laid end to end, each as wide as its length. Pick one, drag it or move it earlier or later, or remove it.
   Standalone: no imports, no globals. (Yadlo's Wokshop's Studio timeline: a Video and an Audio lane of grabbed clips.)
   Attributes: clips("Title;detail;seconds|…") value(index, -1 = none) position(0..1 playhead, empty = hidden) label tools("false" hides ◀ ▶ 🗑) drag("false" turns off drag-to-reorder) disabled
     Each clip is split by ";": a bold title, a dim detail line (e.g. "0:08–0:38") and its length in seconds.
     ruler: shows a time ruler (0, ¼, ½, ¾, end) above the lane. ruler="90" fits the lane to a shared 90-second ruler, so
       stacked lanes (Merge audio + video) line up and a shorter lane leaves empty space (yadlos-wokshop Merge tracks).
   Events:     change {action:'pick'|'move'|'remove', value, from, to, clip:[title,detail,seconds], clips} — the lane reorders itself;
               the host decides what the media does.
   Mouse:      drag a clip left or right to reorder it; an accent bar shows where it will land (sends a 'move' change)
   Keys:       Left/Right/Home/End pick a clip; Alt+Left/Right move it; Delete or Backspace removes it
   Styling:    --kernel-accent --kernel-text --kernel-dim --kernel-clip --kernel-btn --kernel-outline --kernel-bg, --width --height */
(() => {
  const TAG = 'kernel-cliplane';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;align-items:stretch;gap:7px;width:var(--width,360px);height:var(--height,48px);font:12px/1.25 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.n{flex:0 0 auto;align-self:center;min-width:44px;color:var(--kernel-dim,#8e959e);font-size:11px}
.n:empty{display:none}
.k{flex:1;min-width:0;display:flex;flex-direction:column}
.r{display:flex;justify-content:space-between;align-items:end;padding:0 1px 2px;border-bottom:1px solid var(--kernel-outline,#444a53);font:10px/1 ui-monospace,monospace;color:var(--kernel-dim,#8e959e);white-space:nowrap}
.r[hidden]{display:none}
.l{position:relative;flex:1;min-width:0;display:flex;gap:2px;padding:3px 0;outline:none;border-radius:4px;background:var(--kernel-bg,repeating-linear-gradient(90deg,#ffffff14 0 1px,transparent 1px 25%));border-top:1px solid var(--kernel-outline,#444a53)}
.l:focus-visible{box-shadow:inset 0 0 0 2px var(--kernel-accent,#3fd1c4)}
.c{all:unset;box-sizing:border-box;min-width:0;display:grid;align-content:center;gap:2px;padding:3px 6px;border-radius:5px;border:1px solid transparent;background:var(--kernel-clip,#3a4a63);cursor:pointer}
.c.d{opacity:.4;cursor:grabbing}
.c[data-side]{position:relative}
.c[data-side]::after{content:'';position:absolute;top:2px;bottom:2px;width:3px;border-radius:2px;background:var(--kernel-accent,#3fd1c4);pointer-events:none}
.c[data-side=before]::after{left:-3px}
.c[data-side=after]::after{right:-3px}
.c[aria-selected=true]{border-color:var(--kernel-accent,#3fd1c4);box-shadow:inset 0 0 0 1px var(--kernel-accent,#3fd1c4)}
.c b{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c span{font:10px/1 ui-monospace,monospace;color:var(--kernel-dim,#a9b0b8);overflow:hidden;white-space:nowrap}
.e{align-self:center;padding:0 8px;color:var(--kernel-dim,#8e959e)}
.p{position:absolute;top:0;bottom:0;width:2px;background:var(--kernel-accent,#3fd1c4);pointer-events:none;transform:translateX(-1px)}
.p[hidden],.t[hidden]{display:none}
.t{flex:0 0 auto;display:flex;align-items:center;gap:3px}
.t button{all:unset;box-sizing:border-box;width:26px;height:26px;display:grid;place-items:center;border-radius:5px;border:1px solid var(--kernel-outline,#444a53);background:var(--kernel-btn,#2b2f36);cursor:pointer;font-size:12px}
.t button:disabled{opacity:.35;cursor:default}
.t button:focus-visible{border-color:var(--kernel-accent,#3fd1c4)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelCliplane extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "timeline lane of clips sized by length: pick one, drag or move it earlier/later or remove it, with a playhead (yadlos-wokshop's Studio timeline and Merge tracks; `drag=\"false\"` turns off drag-to-reorder; `ruler` adds a shared time ruler)", apps: ["yadlos-wokshop"], events: ["change"] };
    static observedAttributes = ['clips', 'value', 'position', 'label', 'tools', 'ruler'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><span class="n" part="label"></span><div class="k"><div class="r" part="ruler" aria-hidden="true" hidden></div><div class="l" role="listbox" aria-orientation="horizontal" tabindex="0" part="lane"></div></div>
<div class="t" part="tools"><button data-a="-1" aria-label="Move clip earlier">◀</button><button data-a="1" aria-label="Move clip later">▶</button><button data-a="x" aria-label="Remove clip">✕</button></div>`;
      this._n = s.querySelector('.n');
      this._l = s.querySelector('.l');
      this._r = s.querySelector('.r');
      this._t = s.querySelector('.t');
      this._l.addEventListener('click', e => { const c = e.target.closest('.c'); if (this._dragged) this._dragged = false; else if (c) this._pick(+c.dataset.i); });
      this._l.addEventListener('keydown', e => this._key(e));
      this._l.addEventListener('pointerdown', e => this._drag(e));
      this._t.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.dataset.a === 'x' ? this._remove() : this._move(+b.dataset.a); });
    }
    get clips() {
      return (this.getAttribute('clips') || '').split('|').filter(Boolean).map(r => {
        const [title = '', detail = '', len] = r.split(';').map(x => x.trim());
        return [title, detail, Math.max(0, parseFloat(len) || 1)];
      });
    }
    set clips(list) { this.setAttribute('clips', list.map(c => c.join(';')).join('|')); }
    get value() { const v = parseInt(this.getAttribute('value')); return v >= 0 && v < this.clips.length ? v : -1; }
    set value(v) { this.setAttribute('value', v); }
    get length() { return this.clips.reduce((t, c) => t + c[2], 0); }
    /* seconds the lane's full width stands for: the shared ruler length if longer than the clips */
    get span() { return Math.max(this.length, parseFloat(this.getAttribute('ruler')) || 0); }
    /* seconds from the lane's start to clip i */
    startOf(i) { return this.clips.slice(0, i).reduce((t, c) => t + c[2], 0); }
    _send(action, from, to, clip) {
      this.dispatchEvent(new CustomEvent('change', { detail: { action, value: this.value, from, to, clip, clips: this.clips }, bubbles: true, composed: true }));
    }
    _focus() { this._l.querySelector(`.c[data-i="${this.value}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    _pick(i) {
      if (i === this.value) return;
      this.value = i; this._focus();
      this._send('pick', i, i, this.clips[i]);
    }
    _move(d) { this._moveTo(this.value, this.value + d); }
    _moveTo(from, to) {
      const list = this.clips;
      if (from < 0 || to < 0 || to >= list.length || from === to) return;
      const [clip] = list.splice(from, 1); list.splice(to, 0, clip);
      this.clips = list; this.value = to; this._focus();
      this._send('move', from, to, clip);
    }
    /* drag a clip along the lane; on release it lands before/after the clip under the pointer */
    _drag(e) {
      const c = e.target.closest('.c');
      if (!c || e.button !== 0 || this.getAttribute('drag') === 'false' || this.hasAttribute('disabled')) return;
      const from = +c.dataset.i, x0 = e.clientX;
      let to = from, on = false;
      const clear = () => this._l.querySelectorAll('[data-side]').forEach(b => b.removeAttribute('data-side'));
      const move = ev => {
        if (!on && Math.abs(ev.clientX - x0) < 5) return;
        if (!on) { on = true; c.classList.add('d'); }
        clear();
        const cs = [...this._l.querySelectorAll('.c')];
        let i = cs.findIndex(b => { const r = b.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
        if (i < 0) i = cs.length; /* insertion slot 0..n */
        to = i > from ? i - 1 : i;
        if (to !== from) cs[Math.min(i, cs.length - 1)].dataset.side = i < cs.length ? 'before' : 'after';
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        c.classList.remove('d'); clear();
        if (on) { this._dragged = true; setTimeout(() => { this._dragged = false; }); if (this.value !== from) this._pick(from); this._moveTo(from, to); }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }
    _remove() {
      const list = this.clips, from = this.value;
      if (from < 0) return;
      const [clip] = list.splice(from, 1);
      this.clips = list; this.value = list.length ? Math.min(from, list.length - 1) : -1;
      this._send('remove', from, -1, clip);
    }
    _key(e) {
      const n = this.clips.length; if (!n) return;
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); this._move(e.key === 'ArrowLeft' ? -1 : 1); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this._remove(); return; }
      const at = this.value;
      const i = { ArrowRight: Math.min(n - 1, at + 1), ArrowLeft: Math.max(0, at - 1), Home: 0, End: n - 1 }[e.key];
      if (i === undefined) return;
      e.preventDefault(); this._pick(i);
    }
    attributeChangedCallback(name) {
      this._n.textContent = this.getAttribute('label') || '';
      this._l.setAttribute('aria-label', this.getAttribute('label') || 'Clips');
      const list = this.clips, total = this.span || 1;
      const showRuler = this.hasAttribute('ruler') && this.span > 0;
      this._r.hidden = !showRuler;
      if (showRuler) {
        const fmt = t => { const s = Math.round(t), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
          return total >= 3600 ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${Math.floor(s / 60)}:${x}`; };
        this._r.replaceChildren(...[0, .25, .5, .75, 1].map(f => { const e = document.createElement('span'); e.textContent = fmt(total * f); return e; }));
      }
      if (name === 'clips' || name === 'ruler' || !this._l.children.length) {
        this._l.innerHTML = '';
        list.forEach(([title, detail, len], i) => {
          const b = document.createElement('button');
          b.className = 'c'; b.dataset.i = i; b.tabIndex = -1; b.setAttribute('role', 'option'); b.setAttribute('part', 'clip');
          b.style.flex = `0 1 ${100 * len / total}%`;
          b.title = detail ? `${title} · ${detail}` : title;
          const t = document.createElement('b'); t.textContent = title; b.append(t);
          if (detail) { const d = document.createElement('span'); d.textContent = detail; b.append(d); }
          this._l.append(b);
        });
        if (!list.length) { const e = document.createElement('span'); e.className = 'e'; e.textContent = 'No clips'; this._l.append(e); }
        const p = document.createElement('i'); p.className = 'p'; this._l.append(p);
      }
      const v = this.value;
      this._l.querySelectorAll('.c').forEach(c => c.setAttribute('aria-selected', +c.dataset.i === v));
      const pos = parseFloat(this.getAttribute('position')), p = this._l.querySelector('.p');
      p.hidden = !Number.isFinite(pos);
      if (!p.hidden) p.style.left = `${Math.min(1, Math.max(0, pos)) * 100}%`;
      this._t.hidden = this.getAttribute('tools') === 'false';
      const [l, r, x] = this._t.querySelectorAll('button');
      l.disabled = v <= 0; r.disabled = v < 0 || v >= list.length - 1; x.disabled = v < 0;
    }
  }
  customElements.define(TAG, KernelCliplane);
})();
