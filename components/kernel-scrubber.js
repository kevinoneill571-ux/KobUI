/* <kernel-scrubber> — media player bar: Play/Pause, a scrub slider and a "00:00 / 00:00" readout
   (yadlos-wokshop's Studio, selection, merged-clip and result previews). Standalone: no imports, no globals.
   It plays nothing itself: the host plays the media, keeps `position` in step with it, and listens.
   Attributes: duration position playing disabled label step
     duration = length in seconds (0 or unset = nothing loaded: the bar greys out)
     position = playhead in seconds; while the user drags, the host's updates wait until release
     playing  = shows Pause instead of Play
     label    = names the bar for screen readers, e.g. "merged clip" → "Play merged clip", "Scrub merged clip"
     step     = scrub step in seconds (default 0.01)
   Events:     input {position} while scrubbing · change {position} on release ·
               play {position} / pause {position} from the button (the bar flips `playing` itself; set it back to refuse)
   Keys:       the slider takes arrows / Home / End; Space or Enter on the button plays or pauses.
   Styling:    --kernel-accent --kernel-text --kernel-dim --kernel-btn --kernel-btn-hover --kernel-track --kernel-outline
               --kernel-font, --width */
(() => {
  const TAG = 'kernel-scrubber';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,320px);max-width:100%;font:500 12px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.bar{display:grid;grid-template-columns:auto minmax(45px,1fr) auto;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;background:var(--kernel-btn,#2b2f36);border:1px solid var(--kernel-outline,#444a53)}
button{all:unset;box-sizing:border-box;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;cursor:pointer;color:var(--kernel-text,#e6eaee);background:var(--kernel-btn-hover,#33373e)}
button:hover{filter:brightness(1.15)}
button:focus-visible,input:focus-visible{outline:2px solid var(--kernel-accent,#e5203a);outline-offset:2px}
button svg{width:14px;height:14px;fill:currentColor}
input{-webkit-appearance:none;appearance:none;width:100%;height:18px;margin:0;background:transparent;cursor:pointer;--p:0%}
input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--kernel-accent,#e5203a) var(--p),var(--kernel-track,#1a1d22) var(--p))}
input::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--kernel-accent,#e5203a) var(--p),var(--kernel-track,#1a1d22) var(--p))}
input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-4px;border-radius:50%;background:var(--kernel-text,#e6eaee);border:0}
input::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:var(--kernel-text,#e6eaee);border:0}
.time{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums;color:var(--kernel-dim,#8e959e);white-space:nowrap}
:host([disabled]) .bar,.bar.empty{opacity:.45;pointer-events:none}`;
  const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>';
  const clock = s => {
    s = Math.max(0, Math.floor(Number(s) || 0));
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
  };

  class KernelScrubber extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "turn", does: "media player bar: Play/Pause, scrub slider and `mm:ss / mm:ss` readout; the host plays the media and keeps `position` in step (yadlos-wokshop's Studio, merged-clip and result previews)", apps: ["yadlos-wokshop"], events: ["input", "change", "play", "pause"] };
    static observedAttributes = ['duration', 'position', 'playing', 'disabled', 'label', 'step'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="bar" part="bar"><button part="play" type="button"></button>` +
        `<input part="scrub" type="range" min="0" value="0"><span class="time" part="time"></span></div>`;
      this._bar = s.querySelector('.bar'); this._b = s.querySelector('button');
      this._r = s.querySelector('input'); this._t = s.querySelector('.time');
      this._drag = false;
      const fire = (t, d) => this.dispatchEvent(new CustomEvent(t, { detail: d, bubbles: true, composed: true }));
      this._b.addEventListener('click', () => {
        this.playing = !this.playing;
        fire(this.playing ? 'play' : 'pause', { position: this.position });
      });
      this._r.addEventListener('input', () => {
        this._drag = true;
        this._set(Number(this._r.value));
        fire('input', { position: this.position });
      });
      this._r.addEventListener('change', () => {
        this._drag = false;
        this._set(Number(this._r.value));
        fire('change', { position: this.position });
      });
    }
    connectedCallback() { this._render(); }
    get duration() { return Math.max(0, Number(this.getAttribute('duration')) || 0); }
    set duration(v) { this.setAttribute('duration', v); }
    get position() { return Math.min(this.duration, Math.max(0, Number(this.getAttribute('position')) || 0)); }
    set position(v) { if (!this._drag) this.setAttribute('position', v); }
    get playing() { return this.hasAttribute('playing'); }
    set playing(v) { this.toggleAttribute('playing', !!v); }
    _set(v) { this._own = true; this.setAttribute('position', v); this._own = false; }
    attributeChangedCallback(name) {
      if (name === 'position' && this._drag && !this._own) return; // the user is scrubbing: host updates wait
      this._render();
    }
    _render() {
      const d = this.duration, p = this.position, label = this.getAttribute('label') || 'media';
      const r = this._r;
      r.max = String(d); r.step = this.getAttribute('step') || '0.01';
      if (!this._drag) r.value = String(p);
      r.disabled = !d || this.hasAttribute('disabled');
      r.style.setProperty('--p', d ? (p / d * 100) + '%' : '0%');
      r.setAttribute('aria-label', 'Scrub ' + label);
      r.setAttribute('aria-valuetext', `${clock(p)} of ${clock(d)}`);
      this._b.innerHTML = this.playing ? PAUSE : PLAY;
      this._b.setAttribute('aria-label', (this.playing ? 'Pause ' : 'Play ') + label);
      this._b.disabled = r.disabled;
      this._bar.classList.toggle('empty', !d);
      this._t.textContent = `${clock(p)} / ${clock(d)}`;
    }
  }
  customElements.define(TAG, KernelScrubber);
})();
