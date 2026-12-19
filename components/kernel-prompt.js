/* <kernel-prompt> — a labelled free-text box for a few lines of words. Standalone: no imports, no globals.
   Covers: Pocket Drummer's vibe / notes box ("a genre, a feel, or what to change"), sent to Claude with Return.
   Attributes: label placeholder lines(2) value disabled
     lines = how many lines tall the box is; longer text scrolls inside it
   Property:   value — the text (setting it sends no event)
   Events:     input {value} on every keystroke · change {value} on Enter (Shift+Enter makes a new line)
   Styling:    --kernel-accent (focus ring) --kernel-field --kernel-outline --kernel-text --kernel-dim, --width */
(() => {
  const TAG = 'kernel-prompt';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-block;width:var(--width,260px);font:500 12px/1.3 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-text,#e6eaee)}
label{display:grid;gap:4px}
.lab{font-size:11px;color:var(--kernel-dim,#8e959e);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lab:empty{display:none}
textarea{all:unset;box-sizing:border-box;display:block;width:100%;padding:6px 9px;border-radius:4px;font-size:13px;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere;overflow-y:auto;resize:none;
background:var(--kernel-field,#2b2f36);border:1.5px solid var(--kernel-outline,#444a53);color:var(--kernel-text,#e6eaee);cursor:text}
textarea::placeholder{color:var(--kernel-dim,#8e959e);opacity:1}
textarea:focus{border-color:var(--kernel-accent,#e5203a)}
textarea.sent{border-color:var(--kernel-good,#2f9e5b);transition:border-color .4s}
:host([disabled]){opacity:.45;pointer-events:none}`;

  class KernelPrompt extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "press", does: "labelled free-text box a few `lines` tall: `input` as you type, `change` on Enter, Shift+Enter for a new line (Pocket Drummer's vibe / notes for Claude)", apps: ["Pocket Drummer"], events: ["input", "change"] };
    static observedAttributes = ['label', 'placeholder', 'lines', 'value', 'disabled'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><label><span class="lab" part="label"></span><textarea part="box" spellcheck="true"></textarea></label>`;
      this.$ = sel => s.querySelector(sel);
      const ta = this._t = this.$('textarea');
      const fire = t => this.dispatchEvent(new CustomEvent(t, { detail: { value: ta.value }, bubbles: true, composed: true }));
      ta.addEventListener('input', e => { e.stopPropagation(); fire('input'); });
      ta.addEventListener('change', e => e.stopPropagation());
      ta.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
        e.preventDefault(); fire('change');
        ta.classList.add('sent'); clearTimeout(this._fl); this._fl = setTimeout(() => ta.classList.remove('sent'), 500);
      });
    }
    get value() { return this._t.value; }
    set value(v) { this._t.value = v == null ? '' : String(v); }
    attributeChangedCallback(name) {
      const ta = this._t;
      if (name === 'value') { this.value = this.getAttribute('value'); return; }
      this.$('.lab').textContent = this.getAttribute('label') || '';
      ta.placeholder = this.getAttribute('placeholder') || '';
      ta.setAttribute('aria-label', this.getAttribute('label') || this.getAttribute('placeholder') || 'text');
      const n = Math.max(1, Math.round(parseFloat(this.getAttribute('lines')) || 2));
      ta.rows = n; ta.style.height = `calc(${n * 1.35}em + 15px)`;
      ta.disabled = this.hasAttribute('disabled');
    }
    connectedCallback() { this.attributeChangedCallback('label'); }
  }
  customElements.define(TAG, KernelPrompt);
})();
