/* Standalone waveform. Provide .peaks and normalized .markers (or a comma-separated markers attribute).
   editable enables numbered handles; crop="in,out" switches to a trim range with gold handles.
   overview shows the full waveform; viewport="start,end" sets the visible portion.
   .frames = [image URLs] swaps the peaks for a filmstrip of video thumbnails, to trim a video clip (yadlos-wokshop).
   With crop, entire shows an "entire file" checkbox; checking it (or setting whole) locks the range to 0,1 and shows the
   whole file, and unchecking restores the earlier trim and zoom (yadlos-wokshop Studio). change detail gains whole.
   Events: seek {position}, input/change {kind, index, position, markers | range},
   and viewportchange {viewport}. The host applies any audio edits. */
(() => {
  const tag = 'kernel-waveform';
  if (customElements.get(tag)) return;
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const parse = raw => raw ? raw.split(',').map(Number).filter(Number.isFinite) : [];
  const interval = ([a, b]) => {
    const start = clamp(Number.isFinite(a) ? a : 0, 0, .999);
    return [start, clamp(Number.isFinite(b) ? b : 1, start + .001)];
  };
  const css = `
:host{display:block;font:600 10px/1 var(--kernel-font,system-ui,sans-serif);user-select:none;-webkit-user-select:none;touch-action:none}
.w,.overview{position:relative;overflow:hidden;border-radius:4px}
.w{height:var(--height,120px);background:var(--kernel-wave-bg,#2b6c7d);cursor:text}
canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.film{position:absolute;inset:0;display:flex;pointer-events:none}.film[hidden]{display:none}
.film img{flex:1 1 0;min-width:0;width:0;height:100%;object-fit:cover}.film img+img{border-left:1px solid #0005}
.overview{height:var(--overview-height,22px);margin-top:4px;background:#16181b;cursor:ew-resize}
.overview:focus-visible{outline:2px solid #d3ebf1;outline-offset:2px}
.handle{position:absolute;top:0;height:100%;width:12px;transform:translateX(-50%);border:0;padding:0;background:none;cursor:ew-resize;touch-action:none;color:var(--kernel-marker,#63e463)}
.handle::before{content:"";width:2px;height:100%;background:currentColor;position:absolute;top:0;left:5px}
.handle span{position:absolute;top:3px;left:6px;padding:3px 5px;white-space:nowrap;font:inherit;background:var(--kernel-marker,#63e463);color:var(--kernel-marker-text,#10300f)}
.handle.crop{color:var(--kernel-crop,#e8b747)}
.handle.crop span{background:var(--kernel-crop,#e8b747);color:#221900}
.handle.out span{inset:auto 6px 3px auto}.handle.near-right:not(.out) span{left:auto;right:6px}
.handle.near-left.out span{right:auto;left:6px}
.handle:focus-visible{outline:2px solid #fff;outline-offset:-1px}
.handle:disabled{cursor:default;opacity:.6}
.entire{display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-top:5px;font-size:12px;color:var(--kernel-text,#d8dde2);cursor:pointer}
.entire[hidden]{display:none}
.entire input{width:16px;height:16px;margin:0;accent-color:var(--kernel-crop,#e8b747);cursor:inherit}
.entire:has(input:disabled){opacity:.45;cursor:default}`;
  class KernelWaveform extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "waveform and playhead, optional draggable slices, crop handles, and overview; `.frames` trims over video thumbnails and `entire` adds an entire-file checkbox (yadlos-wokshop)", apps: ["Slice Lab", "yadlos-wokshop"], events: ["seek", "input", "change", "viewportchange"] };
    static observedAttributes = ['position', 'label', 'markers', 'editable', 'crop', 'overview', 'viewport', 'entire', 'whole'];
    static peaksFrom(data, n = 400) {
      const count = Math.max(1, Math.min(data.length, n));
      return Array.from({ length: count }, (_, i) => {
        let lo = 0, hi = 0;
        for (let j = Math.floor(i * data.length / count); j < Math.floor((i + 1) * data.length / count); j++) {
          lo = Math.min(lo, data[j]); hi = Math.max(hi, data[j]);
        }
        return [lo, hi];
      });
    }
    constructor() {
      super();
      this._peaks = [];
      this._markers = [];
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${css}</style><div class="w" part="screen"><div class="film" part="frames" hidden></div><canvas aria-hidden="true"></canvas></div><div class="overview" part="overview" aria-label="Waveform overview" role="slider" aria-valuemin="0" aria-valuemax="100" tabindex="0" hidden><canvas aria-hidden="true"></canvas></div><label class="entire" part="entire" hidden><input type="checkbox"> entire file</label>`;
      this.screen = root.querySelector('.w');
      this.film = root.querySelector('.film');
      this._frames = [];
      this.overview = root.querySelector('.overview');
      this.entireRow = root.querySelector('.entire');
      this.entireBox = this.entireRow.querySelector('input');
      this.entireBox.addEventListener('change', () => {
        this.whole = this.entireBox.checked;
        this.emit('change', this.detail(0));
      });
      this.handles = [];
      this.observer = new ResizeObserver(() => this.draw());
      for (const surface of [this.screen, this.overview]) {
        surface.addEventListener('pointerdown', e => this.startDrag(e, surface));
        surface.addEventListener('pointermove', e => this.dragTo(e));
        surface.addEventListener('pointerup', e => this.endDrag(e));
        surface.addEventListener('pointercancel', e => this.endDrag(e));
        surface.addEventListener('lostpointercapture', e => this.endDrag(e));
      }
      this.overview.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const [a, b] = this.viewport;
        this.pan(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : (a + b) / 2 + (e.key === 'ArrowLeft' ? -.05 : .05));
      });
    }
    connectedCallback() {
      this.observer.observe(this.screen);
      this.observer.observe(this.overview);
      this.draw();
    }
    disconnectedCallback() { this.observer.disconnect(); }
    get peaks() { return this._peaks; }
    set peaks(peaks) { this._peaks = peaks || []; this.draw(); }
    get frames() { return this._frames; }
    set frames(list) { this._frames = Array.from(list || []); this._filmCount = -1; this.draw(); }
    get markers() { return [...this._markers]; }
    set markers(values) {
      this._markers = Array.from(values || []).filter(Number.isFinite).map(v => clamp(v)).sort((a, b) => a - b);
      this.updateHandles(); this.draw();
    }
    get cropRange() { return this.hasAttribute('crop') ? interval(parse(this.getAttribute('crop'))) : null; }
    set cropRange(range) {
      if (range) this.setAttribute('crop', interval(range).join(','));
      else this.removeAttribute('crop');
    }
    get whole() { return this.hasAttribute('whole') && !!this.cropRange; }
    set whole(on) { this.toggleAttribute('whole', !!on); }
    get value() { return { markers: this.markers, crop: this.cropRange, viewport: this.viewport, whole: this.whole }; }
    set value(state) {
      if (Array.isArray(state.markers)) this.markers = state.markers;
      if (this.hasAttribute('crop') && Array.isArray(state.crop)) this.cropRange = state.crop;
      if (Array.isArray(state.viewport)) this.viewport = state.viewport;
    }
    get viewport() { return interval(parse(this.getAttribute('viewport'))); }
    set viewport(range) { this.setAttribute('viewport', interval(range).join(',')); }
    attributeChangedCallback(name, old, value) {
      if (name === 'label') this.screen.setAttribute('aria-label', value || 'Waveform');
      if (name === 'markers') { this.markers = parse(value); return; }
      if (name === 'overview') this.overview.hidden = value === null;
      if (name === 'entire') this.entireRow.hidden = value === null;
      if (name === 'whole' && (old === null) !== (value === null)) this.applyWhole(value !== null);
      if (name === 'editable' || (name === 'crop' && (old === null || value === null))) this.updateHandles();
      this.draw();
    }
    applyWhole(on) {
      if (on) {
        if (!this.hasAttribute('crop')) return;
        this._restore = { crop: this.getAttribute('crop'), viewport: this.getAttribute('viewport') };
        this.setAttribute('crop', '0,1');
        this.setAttribute('viewport', '0,1');
      } else if (this._restore) {
        const { crop, viewport } = this._restore;
        this._restore = null;
        if (this.hasAttribute('crop')) this.setAttribute('crop', crop);
        if (viewport === null) this.removeAttribute('viewport'); else this.setAttribute('viewport', viewport);
      }
    }
    emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true })); }
    updateHandles() {
      for (const handle of this.handles) handle.remove();
      this.handles = [];
      const crop = this.cropRange;
      if (!crop && !this.hasAttribute('editable')) return;
      this.handles = (crop || this._markers).map((_, index) => {
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = crop ? 'handle crop' + (index ? ' out' : '') : 'handle';
        handle.dataset.index = index;
        handle.setAttribute('aria-label', crop ? (index ? 'Crop out' : 'Crop in') : `Slice ${index + 1} start`);
        handle.setAttribute('role', 'slider');
        handle.setAttribute('aria-valuemin', '0');
        handle.setAttribute('aria-valuemax', '100');
        const label = document.createElement('span');
        label.textContent = crop ? (index ? 'OUT' : 'IN') : index + 1;
        handle.append(label);
        handle.addEventListener('keydown', e => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || this.whole) return;
          e.preventDefault();
          const current = (this.cropRange || this._markers)[index];
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? 1 :
            current + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .001 : .01);
          this.moveHandle(index, next, 'input');
          this.emit('change', this.detail(index));
        });
        this.screen.append(handle);
        return handle;
      });
    }
    detail(index) {
      const range = this.cropRange;
      return range ? { kind: 'crop', index, position: range[index], range, whole: this.whole } :
        { kind: 'slice', index, position: this._markers[index], markers: this.markers };
    }
    moveHandle(index, position, event) {
      const range = this.cropRange;
      if (range) {
        range[index] = index ? clamp(position, range[0] + .001, 1) : clamp(position, 0, range[1] - .001);
        this.cropRange = range;
      } else {
        const marks = this._markers;
        marks[index] = clamp(position, marks[index - 1] ?? 0, marks[index + 1] ?? 1);
        this.draw();
      }
      this.emit(event, this.detail(index));
    }
    pointerPosition(e, surface) {
      const bounds = surface.getBoundingClientRect();
      return (e.clientX - bounds.left) / Math.max(1, bounds.width);
    }
    startDrag(e, surface) {
      if (e.button !== 0 || this.drag) return;
      const handle = e.target.closest('.handle');
      const index = handle ? Number(handle.dataset.index) : -1;
      if (surface === this.screen && this.cropRange && (index < 0 || this.whole)) return;
      const [a, b] = this.viewport;
      const relative = this.pointerPosition(e, surface);
      const offset = handle ? a + relative * (b - a) - (this.cropRange || this._markers)[index] : 0;
      this.drag = { surface, index, id: e.pointerId, offset };
      surface.setPointerCapture(e.pointerId);
      if (!handle) this.dragTo(e);
    }
    dragTo(e) {
      const drag = this.drag;
      if (!drag || drag.id !== e.pointerId) return;
      const relative = this.pointerPosition(e, drag.surface);
      if (drag.surface === this.overview) { this.pan(relative); return; }
      const [a, b] = this.viewport;
      if (drag.index >= 0) {
        this.moveHandle(drag.index, relative <= 0 ? a : relative >= 1 ? b : a + relative * (b - a) - drag.offset, 'input');
      } else {
        const position = a + clamp(relative) * (b - a);
        this.setAttribute('position', position);
        this.emit('seek', { position });
      }
    }
    endDrag(e) {
      if (!this.drag || this.drag.id !== e.pointerId) return;
      const { index } = this.drag;
      this.drag = null;
      if (index >= 0) this.emit('change', this.detail(index));
    }
    pan(center) {
      const [a, b] = this.viewport, length = b - a;
      const start = clamp(center - length / 2, 0, 1 - length);
      this.viewport = [start, start + length];
      this.emit('viewportchange', { viewport: this.viewport });
    }
    paint(surface, a, b, overview = false) {
      const canvas = surface.querySelector('canvas'), w = surface.clientWidth, h = surface.clientHeight;
      if (!w || !h) return;
      const dpr = devicePixelRatio || 1;
      canvas.width = w * dpr; canvas.height = h * dpr;
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const style = getComputedStyle(this);
      const color = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
      const toX = p => (p - a) / (b - a) * w;
      const peaks = overview || !this._frames.length ? this._peaks : [], mid = h / 2, gain = mid - (overview ? 2 : 6);
      g.fillStyle = color(overview ? '--kernel-overview-wave' : '--kernel-wave', overview ? '#72929c' : '#c4f1fb');
      for (let x = 0; x < w && peaks.length; x++) {
        const peak = peaks[Math.min(peaks.length - 1, Math.floor((a + x / w * (b - a)) * peaks.length))];
        const [low, high] = Array.isArray(peak) ? peak : [-peak, peak];
        g.fillRect(x, mid - high * gain, 1, Math.max(1, (high - low) * gain));
      }
      if (overview) {
        const [start, end] = this.viewport;
        g.strokeStyle = color('--kernel-overview-window', '#e5203a');
        g.strokeRect(start * w + .5, .5, Math.max(1, (end - start) * w - 1), h - 1);
        return;
      }
      const crop = this.cropRange;
      if (crop) {
        g.fillStyle = 'rgba(0,0,0,.62)';
        g.fillRect(0, 0, clamp(toX(crop[0]), 0, w), h);
        const right = clamp(toX(crop[1]), 0, w);
        g.fillRect(right, 0, w - right, h);
      } else if (!this.hasAttribute('editable')) {
        g.font = '600 10px system-ui,sans-serif';
        this._markers.forEach((position, i) => {
          if (position < a || position > b) return;
          const x = Math.min(w - 1, Math.round(toX(position)));
          const label = String(i + 1);
          g.fillStyle = color('--kernel-marker', '#63e463');
          g.fillRect(x, 0, 1, h);
          g.fillRect(x, 0, g.measureText(label).width + 8, 13);
          g.fillStyle = color('--kernel-marker-text', '#10300f');
          g.fillText(label, x + 4, 10);
        });
      }
      const playhead = parseFloat(this.getAttribute('position'));
      if (playhead >= a && playhead <= b) {
        g.fillStyle = color('--kernel-playhead', '#ffffff');
        g.fillRect(clamp(Math.round(toX(playhead)) - 1, 0, w - 2), 0, 2, h);
      }
    }
    draw() {
      const [a, b] = this.viewport, positions = this.cropRange || this._markers;
      this.handles.forEach((handle, index) => {
        const position = positions[index];
        const relative = (position - a) / (b - a);
        handle.hidden = relative < -1e-9 || relative > 1 + 1e-9;
        handle.style.left = `clamp(1px, ${relative * 100}%, calc(100% - 1px))`;
        handle.classList.toggle('near-right', relative > .9);
        handle.classList.toggle('near-left', relative < .1);
        handle.setAttribute('aria-valuenow', (position * 100).toFixed(1));
        handle.disabled = this.whole;
      });
      this.entireBox.checked = this.whole;
      this.entireBox.disabled = !this.cropRange;
      const frames = this._frames;
      const count = frames.length ? Math.min(frames.length, Math.max(1, Math.floor(this.screen.clientWidth / 42))) : 0;
      this.film.hidden = !count;
      if (count !== this._filmCount) {
        this._filmCount = count;
        this.film.replaceChildren(...Array.from({ length: count }, (_, i) => {
          const img = document.createElement('img');
          img.alt = '';
          img.src = frames[Math.floor((i + .5) * frames.length / count)];
          return img;
        }));
      }
      this.overview.setAttribute('aria-valuenow', ((a + b) * 50).toFixed(1));
      this.paint(this.screen, a, b);
      if (!this.overview.hidden) this.paint(this.overview, 0, 1, true);
    }
  }
  customElements.define(tag, KernelWaveform);
})();
