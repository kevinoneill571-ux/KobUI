/* <kernel-status> — one status line with a coloured state dot. Display only. Standalone: no imports, no globals.
   Covers: Pocket Drummer's status line ("Recording 4 bars at 143.0 BPM…", "Claude is writing a beat…",
           the take's name and why, or "Error: …").
   Attributes: state(idle|busy|ok|error) text label
     idle  = dim dot · busy = warn dot that pulses gently · ok = good dot · error = bad dot and text
   Events:     none (the host sets state and text)
   Styling:    --kernel-dim (idle) --kernel-warn (busy) --kernel-good (ok) --kernel-bad (error) --kernel-text
               --kernel-field (background), --width --lines (most lines shown before "…", default 2) */
(() => {
  const TAG = 'kernel-status';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,260px);font:500 12px/1.35 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
.s{display:grid;grid-template-columns:auto 1fr;gap:3px 8px;align-items:start;padding:6px 9px;border-radius:4px;background:var(--kernel-field,#1c1e22)}
.lab{grid-column:1/-1;font-size:11px;color:var(--kernel-dim,#8e959e);text-transform:uppercase}
.lab:empty{display:none}
i{width:8px;height:8px;margin-top:4px;border-radius:50%;background:var(--c);box-shadow:0 0 0 0 transparent}
.t{font-size:13px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--lines,2);overflow-wrap:anywhere}
.s{--c:var(--kernel-dim,#8e959e)}
.s[data-state=busy]{--c:var(--kernel-warn,#d99a1e)}
.s[data-state=ok]{--c:var(--kernel-good,#2f9e5b)}
.s[data-state=error]{--c:var(--kernel-bad,#d23b3b)}
.s[data-state=error] .t{color:var(--kernel-bad,#d23b3b)}
.s[data-state=idle] .t{color:var(--kernel-dim,#8e959e)}
.s[data-state=busy] i{box-shadow:0 0 6px 1px color-mix(in srgb,var(--c) 70%,transparent);animation:p 1.6s ease-in-out infinite}
.s[data-state=ok] i{box-shadow:0 0 6px 1px color-mix(in srgb,var(--c) 60%,transparent)}
@keyframes p{50%{opacity:.35;transform:scale(.8)}}
@media(prefers-reduced-motion:reduce){.s[data-state=busy] i{animation:none}}`;
  const STATES = ['idle', 'busy', 'ok', 'error'];

  class KernelStatus extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "one status line with a state dot: `state` idle / busy (pulses gently) / ok / error, `text` the message (display; Pocket Drummer's status line)", apps: ["Pocket Drummer"], events: [] };
    static observedAttributes = ['state', 'text', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><div class="s" part="box" role="status" aria-live="polite"><span class="lab" part="label"></span><i part="dot"></i><span class="t" part="text"></span></div>`;
      this.$ = sel => s.querySelector(sel);
    }
    get state() { const v = this.getAttribute('state'); return STATES.includes(v) ? v : 'idle'; }
    set state(v) { this.setAttribute('state', v); }
    get text() { return this.getAttribute('text') || ''; }
    set text(v) { this.setAttribute('text', v == null ? '' : String(v)); }
    attributeChangedCallback() {
      const box = this.$('.s'), st = this.state;
      box.dataset.state = st;
      this.$('.lab').textContent = this.getAttribute('label') || '';
      this.$('.t').textContent = this.text;
      this.$('.t').title = this.text;
      this.$('i').setAttribute('aria-label', st);
    }
    connectedCallback() { this.attributeChangedCallback(); }
  }
  customElements.define(TAG, KernelStatus);
})();
