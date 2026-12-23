/* <kernel-taptempo> — tap a button in time to set a tempo, with a dot for each beat of the bar. Standalone: no imports, no globals.
   From funkadelic-astronaut's Rhythm panel. After enough even taps it works out the BPM; more taps refine it.
   Uneven taps start again from the last one, a long gap starts a new count, and a double-hit is ignored.
   Attributes: value (BPM; absent = not set yet)  min(40) max(240)  decimals(1)  taps (how many it needs; 4)
               beats (dots, one per beat of the bar; 4, or 0 for none)  beat (the lit dot from 0; absent = none lit)
               label ("Tap tempo")  key (a letter that taps from the computer keyboard)  disabled
   Properties: value, beat, count (taps so far), clock (a function giving the time in seconds: set it to follow a media
               player, e.g. el.clock = () => audio.currentTime)
   Methods:    tap(seconds?) taps once, reset() forgets the taps
   Events:     input {count, needed, uneven} on every counted tap; change {value, first} once there is a tempo, where
               first is the time of the first tap in seconds: beat one (bubbles, composed)
   Styling:    --kernel-accent (button) --kernel-on (lit dot) --kernel-one (lit first dot) --kernel-btn --kernel-text
               --kernel-dim --kernel-track --kernel-outline, --width */
(() => {
  const TAG = 'kernel-taptempo';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-grid;gap:7px;width:var(--width,190px);max-width:100%;font:600 13px/1.2 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.row{display:flex;align-items:center;gap:10px}
button{all:unset;box-sizing:border-box;flex:1;min-height:36px;padding:0 12px;text-align:center;cursor:pointer;border-radius:6px;touch-action:manipulation;user-select:none;-webkit-user-select:none;
  background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-accent,#5fe0c0);color:var(--kernel-accent,#5fe0c0)}
button:hover{filter:brightness(1.15)}
button:active{background:var(--kernel-accent,#5fe0c0);color:#0b1416}
button:focus-visible{box-shadow:0 0 0 2px var(--kernel-accent,#5fe0c0)}
.bpm{min-width:62px;text-align:right;font-variant-numeric:tabular-nums}
.bpm small{font-weight:500;font-size:10px;color:var(--kernel-dim,#8e959e)}
.dots{display:flex;gap:4px}
.dots:empty{display:none}
.dots i{flex:1;height:5px;border-radius:3px;background:var(--kernel-track,#3a4048)}
.dots .lit{background:var(--kernel-on,#6efff1)}
.dots .lit:first-child{background:var(--kernel-one,#ffd060)}
.msg{font-size:11px;font-weight:500;color:var(--kernel-dim,#8e959e);min-height:1.2em}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelTapTempo extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "tap a button in time to set a BPM, with a dot per beat of the bar; uneven taps start again, `key` taps from the computer keyboard and `clock` can follow a media player (funkadelic-astronaut's Rhythm panel)", apps: ["funkadelic-astronaut"], events: ["input", "change"] };
    static observedAttributes = ['value', 'min', 'max', 'decimals', 'taps', 'beats', 'beat', 'label', 'key', 'disabled'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="row"><button part="button"></button><span class="bpm" part="bpm"></span></div>`
        + `<div class="dots" part="dots" aria-hidden="true"></div><span class="msg" part="message" aria-live="polite"></span>`;
      this.$ = sel => s.querySelector(sel);
      this._times = []; this._msg = '';
      this.clock = () => performance.now() / 1000;
      // the press is the beat, not the release; a click with no pointer is Enter, Space or a screen reader
      this.$('button').addEventListener('pointerdown', e => { if (e.button === 0) this.tap(); });
      this.$('button').addEventListener('click', e => { if (e.detail === 0) this.tap(); });
      this._key = e => {
        const k = this.getAttribute('key');
        if (!k || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== k.toLowerCase()) return;
        const at = e.composedPath()[0];
        if (this.hasAttribute('disabled') || at?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at?.tagName || '')) return;
        e.preventDefault(); this.tap();
      };
    }
    connectedCallback() { document.addEventListener('keydown', this._key); this._render(); }
    disconnectedCallback() { document.removeEventListener('keydown', this._key); }
    attributeChangedCallback() { this._render(); }
    _n(a, d) { const v = parseFloat(this.getAttribute(a)); return Number.isFinite(v) ? v : d; }
    get min() { return Math.max(1, this._n('min', 40)); }
    get max() { return Math.max(this.min, this._n('max', 240)); }
    get needed() { return Math.max(2, Math.round(this._n('taps', 4))); }
    get beats() { return Math.min(32, Math.max(0, Math.round(this._n('beats', 4)))); }
    get count() { return this._times.length; }
    get value() { const v = this._n('value', NaN); return Number.isFinite(v) ? v : null; }
    set value(v) { if (v === null || v === undefined) this.removeAttribute('value'); else this.setAttribute('value', v); }
    get beat() { return Math.round(this._n('beat', -1)); }
    set beat(v) { this.setAttribute('beat', v); }
    reset() { this._times = []; this._msg = ''; this._render(); }

    tap(at = this.clock()) {
      if (!Number.isFinite(at)) return;
      const T = this._times, last = T[T.length - 1];
      if (T.length && (at <= last || at - last > 60 / this.min * 1.05)) T.length = 0;   // a long gap, or the player jumped back
      else if (T.length && at - last < 60 / this.max * .9) return;                      // a double-hit
      T.push(at);
      const gap = (at - T[0]) / Math.max(1, T.length - 1);
      const uneven = T.length >= this.needed && T.some((x, i) => i && Math.abs(x - T[i - 1] - gap) > .16 * gap);
      if (uneven) this._times = [at];
      const ready = !uneven && T.length >= this.needed;
      this._msg = uneven ? 'Uneven: keep tapping' : ready ? '' : `${T.length} / ${this.needed} taps`;
      if (ready) this.value = Math.min(this.max, Math.max(this.min, 60 / gap)).toFixed(Math.max(0, this._n('decimals', 1)));
      this._render();
      this._emit('input', { count: this.count, needed: this.needed, uneven });
      if (ready) this._emit('change', { value: this.value, first: T[0] });
    }
    _emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true })); }
    _render() {
      if (!this.$) return;
      const v = this.value, key = this.getAttribute('key'), dots = this.$('.dots'), beat = this.beat;
      this.$('button').textContent = (this.getAttribute('label') || 'Tap tempo') + (key ? ` · ${key.toUpperCase()}` : '');
      this.$('button').disabled = this.hasAttribute('disabled');   // so Enter and Space stop too, not just the pointer
      this.$('.bpm').innerHTML = `${v === null ? '–' : v.toFixed(Math.max(0, this._n('decimals', 1)))} <small>BPM</small>`;
      this.$('.msg').textContent = this._msg;
      while (dots.children.length > this.beats) dots.lastChild.remove();
      while (dots.children.length < this.beats) dots.append(document.createElement('i'));
      [...dots.children].forEach((d, i) => d.classList.toggle('lit', i === beat));
    }
  }
  customElements.define(TAG, KernelTapTempo);
})();
