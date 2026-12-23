/* <kernel-chain> — a chain of things in order (effects), left to right, with arrows to reorder them and × to take one out.
   From funkadelic-astronaut's synth rack, where the order of the effects changes the sound. Standalone: no imports, no globals.
   Attributes: items="Delay|Granulator" (in order)  slots (how many fit; 4)  empty ("Empty": what a free slot says)
               label (names the chain for screen readers)  disabled
   Properties: items (an array of names), full (true when no slot is free)
   Methods:    add(name) puts one in the first free slot and returns false when full; it sends no event
   Events:     change {action, from, to, item, items} when one is moved or removed: action is "move" or "remove",
               to is -1 for remove, items is the new order (bubbles, composed)
   Gestures:   ← → move, × removes; with a slot's button focused, Alt+Left/Right moves it and Delete removes it
   Styling:    --kernel-accent (filled slots) --kernel-btn --kernel-text --kernel-dim --kernel-outline --kernel-danger, --width --height */
(() => {
  const TAG = 'kernel-chain';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:block;width:var(--width,480px);max-width:100%;font:600 12px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.path{display:flex;align-items:center;gap:6px}
.slot{flex:1 1 0;min-width:0;box-sizing:border-box;min-height:var(--height,52px);padding:5px;border-radius:7px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;
  border:1px solid var(--kernel-accent,#79f3ee);background:var(--kernel-btn,#2b2f36)}
.slot.free{border:1px dashed var(--kernel-outline,#55606c);background:none;color:var(--kernel-dim,#8e959e);font-weight:500}
.name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arrow{flex:none;color:var(--kernel-accent,#79f3ee)}
.tools{display:flex;gap:3px;max-width:100%}
button{all:unset;box-sizing:border-box;flex:0 1 22px;min-width:0;height:20px;text-align:center;line-height:18px;cursor:pointer;border-radius:4px;border:1px solid var(--kernel-outline,#55606c)}
button:hover{border-color:var(--kernel-accent,#79f3ee)}
button.x:hover{border-color:var(--kernel-danger,#e0574a);color:var(--kernel-danger,#e0574a)}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#79f3ee)}
button:disabled{opacity:.3;cursor:default;border-color:var(--kernel-outline,#55606c)}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelChain extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "a chain of effects in order, left to right: arrows move one earlier or later, × takes it out, free `slots` show dashed (funkadelic-astronaut's synth rack)", apps: ["funkadelic-astronaut"], events: ["change"] };
    static observedAttributes = ['items', 'slots', 'empty', 'label', 'disabled'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="path" role="list" part="path"></div>`;
      this._path = s.querySelector('.path');
      this._path.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const i = +b.dataset.i;
        if (b.dataset.act === 'remove') this._remove(i); else this._move(i, i + +b.dataset.step, b.dataset.act);
      });
      this._path.addEventListener('keydown', e => {
        const b = e.target.closest('button'); if (!b) return;
        const i = +b.dataset.i, step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (e.altKey && step) { e.preventDefault(); this._move(i, i + step, b.dataset.act); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this._remove(i); }
      });
    }
    connectedCallback() { this._render(); }
    attributeChangedCallback() { this._render(); }
    get items() { return (this.getAttribute('items') || '').split('|').map(x => x.trim()).filter(Boolean); }
    set items(list) { this.setAttribute('items', [...list].join('|')); }
    get slots() { const n = parseInt(this.getAttribute('slots'), 10); return Math.max(this.items.length, n > 0 ? Math.min(n, 32) : 4); }
    get full() { return this.items.length >= this.slots; }
    add(name) { if (this.full) return false; this.items = [...this.items, name]; return true; }

    _move(from, to, act) {
      const list = this.items;
      if (to < 0 || to >= list.length) return;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
      this.items = list;
      this._focus(to, act);
      this._emit({ action: 'move', from, to, item, items: list });
    }
    _remove(from) {
      const list = this.items, [item] = list.splice(from, 1);
      if (item === undefined) return;
      this.items = list;
      this._focus(Math.min(from, list.length - 1), 'remove');
      this._emit({ action: 'remove', from, to: -1, item, items: list });
    }
    // Drawing again replaces the buttons, so put the focus back on the same thing. At an end its arrow is off: use ×.
    _focus(i, act) {
      const at = a => this._path.querySelector(`button[data-i="${i}"][data-act="${a}"]:not(:disabled)`);
      (at(act) || at('remove'))?.focus();
    }
    _emit(detail) { this.dispatchEvent(new CustomEvent('change', { detail, bubbles: true, composed: true })); }
    _render() {
      const list = this.items, n = this.slots, path = this._path, stuck = this.hasAttribute('disabled');
      path.setAttribute('aria-label', this.getAttribute('label') || 'Chain');
      path.textContent = '';
      for (let i = 0; i < n; i++) {
        if (i) { const a = document.createElement('span'); a.className = 'arrow'; a.textContent = '→'; a.setAttribute('aria-hidden', 'true'); path.append(a); }
        const slot = document.createElement('div'), name = document.createElement('span'), item = list[i];
        slot.className = item ? 'slot' : 'slot free'; slot.setAttribute('role', 'listitem'); slot.setAttribute('part', item ? 'slot' : 'free');
        name.className = 'name'; name.textContent = name.title = item || this.getAttribute('empty') || 'Empty';
        slot.append(name);
        if (item) {
          const tools = document.createElement('div'); tools.className = 'tools';
          for (const [act, step, icon, say, off] of [['left', -1, '←', `Move ${item} earlier`, i === 0], ['right', 1, '→', `Move ${item} later`, i === list.length - 1], ['remove', 0, '×', `Remove ${item}`, false]]) {
            const b = document.createElement('button');
            b.textContent = icon; b.title = say; b.setAttribute('aria-label', say); b.disabled = off || stuck;
            b.dataset.i = i; b.dataset.act = act; b.dataset.step = step;
            if (act === 'remove') b.className = 'x';
            tools.append(b);
          }
          slot.append(tools);
        }
        path.append(slot);
      }
    }
  }
  customElements.define(TAG, KernelChain);
})();
