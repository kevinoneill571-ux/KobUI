/* Shared Play / Stop / Rec controls. The host sets page and transport state;
   transport-action emits { action, target } with a drum snapshot when available.
   `master`: Play is always green and always plays the Grid arrangement (off when `empty-grid`),
   Rec is always red and records for the page that's open; the status shows both on two lines. */
(() => {
  const tag = 'kernel-transport';
  if (customElements.get(tag)) return;

  class KernelTransport extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "shared Play/Stop/Rec banner with target, count-in, and recording setup; `master` makes Play green (always the Grid arrangement, off when `empty-grid`) and Rec red, with a two-line Play/Rec note (Slice Lab)", apps: ["Slice Lab"], events: ["transport-action"] };
    static observedAttributes = ['page', 'track-label', 'playing-label', 'playing', 'recording', 'count-in', 'no-track', 'empty-grid', 'master', 'grid-blocks'];

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
:host{display:block;min-width:0;color:#d5dae1;font:700 12px var(--kernel-font,system-ui,sans-serif)}
.bar{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px;padding:6px;background:var(--kernel-transport-bg,#1b1e21);border-radius:4px}
.status{flex:1 1 108px;min-width:0;padding-inline:4px;color:#adb7c0;text-align:right;font-weight:500;overflow-wrap:anywhere;white-space:pre-line;font-size:11px;line-height:1.35}
:host([master]) button.play{background:var(--kernel-go,#3fbf5a);border-color:var(--kernel-go,#3fbf5a);color:var(--kernel-go-text,#0f2a14)}
:host([master]) button.rec{background:var(--kernel-rec,#e5203a);border-color:var(--kernel-rec,#e5203a);color:#fff}
:host([master]) button.play:disabled,:host([master]) button.rec:disabled{filter:saturate(.45) brightness(.6);color:rgba(255,255,255,.6)}
:host([master]) button.play[aria-pressed=true],:host([master]) button.rec[aria-pressed=true]{filter:brightness(1.18)}
.controls{display:flex;gap:4px}
button{min-height:34px;min-width:49px;padding:0 7px;border:1px solid #444a54;border-radius:3px;background:#2b2e35;color:inherit;font:inherit;text-transform:uppercase;cursor:pointer}
button.setup{min-width:26px;padding:0}
button:hover:enabled{background:#393e47}button:disabled{color:#9097a0;cursor:default}
button.play[aria-pressed=true]{background:var(--kernel-on,#d3ebf1);color:var(--kernel-on-text,#17252e)}
button.rec[aria-pressed=true]{background:var(--kernel-rec,#e5203a);border-color:var(--kernel-rec,#e5203a);color:#fff}
button:focus-visible{outline:2px solid var(--kernel-accent,#d3ebf1);outline-offset:2px}
</style><div class="bar" part="bar"><span class="status" part="status" aria-live="polite"></span>
<div class="controls" role="group" aria-label="Playback and recording">
<button class="play" type="button">Play</button><button class="stop" type="button">Stop</button>
<button class="rec" type="button">Rec</button><button class="setup" type="button" aria-label="Recording setup">▾</button></div></div>`;
      this.status = root.querySelector('.status');
      this.play = root.querySelector('.play');
      this.stop = root.querySelector('.stop');
      this.rec = root.querySelector('.rec');
      this.setup = root.querySelector('.setup');
      this.play.addEventListener('click', () => this.request('play', this.playbackTarget));
      this.stop.addEventListener('click', () => this.request('stop', this.taking ? this.armedTarget : this.playbackTarget));
      this.rec.addEventListener('click', () => {
        const target = this.armedTarget ?? this.recordingTarget;
        const action = this.taking ? 'finish' : target === 'drums' ? 'capture' : 'record';
        this.request(action, target);
      });
      this.setup.addEventListener('click', () => this.request('setup', this.armedTarget ?? this.recordingTarget));
    }

    connectedCallback() { this.render(); }
    attributeChangedCallback() { this.render(); }
    get page() { return this.getAttribute('page') || 'tracks'; }
    get countIn() {
      const value = Number(this.getAttribute('count-in'));
      return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
    }
    get taking() { return this.hasAttribute('recording') || this.countIn > 0; }
    get master() { return this.hasAttribute('master'); }
    get playbackTarget() { return this.master || this.page === 'grid' ? 'grid' : 'track'; }
    get recordingTarget() { return ['bass', 'drums'].includes(this.page) ? this.page : 'track'; }

    request(action, target) {
      const detail = { action, target };
      if (action === 'capture' && target === 'drums' && this.drumPattern != null) {
        detail.snapshot = structuredClone(this.drumPattern);
      }
      this.dispatchEvent(new CustomEvent('transport-action', { detail, bubbles: true, composed: true }));
    }

    render() {
      const track = this.getAttribute('track-label') || 'Selected track';
      if (this.taking && this.armedTarget == null) {
        this.armedTarget = this.recordingTarget;
        this.armedTrack = track;
      } else if (!this.taking) {
        this.armedTarget = this.armedTrack = null;
      }

      const playing = this.hasAttribute('playing');
      const grid = this.playbackTarget === 'grid';
      const trackMissing = this.hasAttribute('no-track');
      const recordTarget = this.armedTarget ?? this.recordingTarget;
      const sourceLabel = recordTarget === 'track' ? (this.armedTrack ?? track) : recordTarget === 'bass' ? 'Bass' : 'Drums';
      const playLabel = grid ? 'Grid arrangement' : track;
      const playingLabel = this.getAttribute('playing-label') || playLabel;
      if (this.master) {
        const blocks = Number(this.getAttribute('grid-blocks'));
        const playLine = playing ? 'Grid arrangement · Playing' : this.hasAttribute('empty-grid') ? 'Play: the Grid is empty'
          : `Play: Grid arrangement${Number.isFinite(blocks) && blocks > 0 ? ` (${blocks} blocks)` : ''}`;
        const recLine = this.taking ? `${this.countIn ? 'Count-in' : 'Recording'} · ${sourceLabel}`
          : recordTarget === 'drums' ? 'Rec: saves a new Drums pattern' : recordTarget === 'bass' ? 'Rec: records a Bass pattern'
          : trackMissing ? 'Rec: select a track to record' : `Rec: records ${sourceLabel}`;
        this.status.textContent = `${playLine}\n${recLine}`;
      } else
      this.status.textContent = this.taking ? `${this.countIn ? 'Count-in' : 'Recording'} · ${sourceLabel}`
        : playing ? `${playingLabel} · Playing` : !grid && trackMissing ? 'No track selected' : playLabel;
      this.play.disabled = this.taking || playing || (grid ? this.hasAttribute('empty-grid') : trackMissing);
      this.stop.disabled = !playing && !this.taking;
      this.rec.disabled = !this.taking && this.recordingTarget === 'track' && trackMissing;
      this.play.setAttribute('aria-pressed', String(playing && !this.taking));
      this.play.setAttribute('aria-label', `Play ${playLabel}`);
      this.rec.textContent = this.countIn || 'Rec';
      this.rec.setAttribute('aria-pressed', String(this.taking));
      const recordLabel = this.taking ? `Finish ${sourceLabel} take`
        : recordTarget === 'drums' ? 'Save programmed drum pattern' : `Record ${sourceLabel}`;
      this.rec.setAttribute('aria-label', this.countIn ? `${this.countIn} beats left. ${recordLabel}` : recordLabel);
    }
  }
  customElements.define(tag, KernelTransport);
})();
