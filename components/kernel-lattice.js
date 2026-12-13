/* <kernel-lattice> — a living kagome lattice (from CrystalShift's Herbertsmithite spin liquid). Standalone: no imports, no globals.
   Twelve sites on a kagome torus, drawn tiled like a crystal. Neighbouring sites pair into singlets (accent bonds) and the
   pairing keeps re-arranging. When energy is above the gap, pairs break into spinons (glowing sites) that hop through the
   lattice; circling one of the two visons (shaded hexagons) flips a spinon's phase (it turns the flip colour). Below the gap,
   spinons that meet pair up again. Click a site to break its pair by hand.
   Attributes: energy(0..1) gap(0..1, default 0.5) rate(moves per second, default 3) running label
   Properties: energy, spinons (read-only), braids (read-only)
   Events:     input  { spinons, braids } whenever the pairing changes
               change { spinons, braids } when a spinon's phase flips (a braid)
   Styling:    --kernel-accent (singlets) --kernel-spinon --kernel-flip --kernel-vison --kernel-site --kernel-bg --kernel-dim
               --width --height */
(() => {
  const TAG = 'kernel-lattice';
  if (customElements.get(TAG)) return;
  const css = `
:host{display:inline-flex;flex-direction:column;gap:4px;font:500 11px/1 var(--kernel-font,system-ui,sans-serif);color:var(--kernel-dim,#8e959e)}
canvas{width:var(--width,240px);height:var(--height,150px);border-radius:6px;background:var(--kernel-bg,#1d2127);cursor:pointer;display:block}
.row{display:flex;justify-content:space-between;gap:8px;text-transform:uppercase}`;

  // ---- kagome torus, 2x2 cells: sites A,B,C per cell ----
  const L = 2, N = 12, R3 = Math.sqrt(3);
  const site = (x, y, s) => 3 * ((((y % L) + L) % L) * L + (((x % L) + L) % L)) + s;
  const pos = i => { const c = (i / 3) | 0, x = c % L, y = (c / L) | 0, s = i % 3;
    return [x + 0.5 * y + [0, 0.5, 0.25][s], y * R3 / 2 + [0, 0, R3 / 4][s]]; };
  const bonds = [], nbr = Array.from({ length: N }, () => []), gauge = new Map();
  const key = (a, b) => a < b ? a * N + b : b * N + a;
  const bond = (a, b) => { bonds.push([a, b]); nbr[a].push(b); nbr[b].push(a); gauge.set(key(a, b), 1); };
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const A = site(x, y, 0), B = site(x, y, 1), C = site(x, y, 2);
    bond(A, B); bond(A, C); bond(B, C); bond(A, site(x - 1, y, 1)); bond(A, site(x, y - 1, 2)); bond(B, site(x + 1, y - 1, 2));
  }
  // two visons: flip two bonds of one triangle -> flux -1 through two hexagons
  gauge.set(key(site(0, 0, 0), site(0, 0, 1)), -1); gauge.set(key(site(0, 0, 0), site(0, 0, 2)), -1);
  const hexes = []; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++)
    hexes.push({ c: [x + 0.5 * y + 0.75, y * R3 / 2 + R3 / 4], ring: [site(x, y, 1), site(x + 1, y, 0), site(x + 1, y, 2), site(x, y + 1, 1), site(x, y + 1, 0), site(x, y, 2)] });
  const visons = hexes.filter(h => h.ring.reduce((f, v, k) => f * gauge.get(key(v, h.ring[(k + 1) % 6])), 1) < 0);
  const adj = (a, b) => nbr[a].includes(b);
  const disp = (a, b) => { const [xa, ya] = pos(a), [xb, yb] = pos(b); let best = [0, 0], d2 = 1e9;
    for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const dx = xb - xa + 2 * m + n, dy = yb - ya + R3 * n;
      if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; best = [dx, dy]; } } return best; };

  class KernelLattice extends HTMLElement {
    static observedAttributes = ['energy', 'gap', 'rate', 'running', 'label'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><canvas part="lattice" role="img"></canvas><div class="row"><span class="lab" part="label"></span><span class="info" part="info"></span></div>`;
      this.$ = q => s.querySelector(q);
      this.partner = new Array(N).fill(-1); this.phase = new Array(N).fill(1); this.theta = new Array(N).fill(1);
      this._energy = 0; this._braids = 0; this._wait = 0; this._busy = null;
      this._seed(0);
      this.$('canvas').addEventListener('pointerdown', e => this._click(e));
    }
    get energy() { return this._energy; }
    set energy(v) { this._energy = Math.max(0, Math.min(1, +v || 0)); }
    get spinons() { return this.partner.filter(p => p < 0).length; }
    get braids() { return this._braids; }
    connectedCallback() { this._last = performance.now(); this._tick = t => { this._step(t); this._raf = requestAnimationFrame(this._tick); }; this._raf = requestAnimationFrame(this._tick); }
    disconnectedCallback() { cancelAnimationFrame(this._raf); }
    attributeChangedCallback(n) { if (n === 'energy') this.energy = parseFloat(this.getAttribute('energy')); this.$('.lab').textContent = this.getAttribute('label') || ''; }

    _seed(i) { while (i < N && this.partner[i] >= 0) i++; if (i >= N) return true;
      for (const n of nbr[i]) if (this.partner[n] < 0) { this.partner[i] = n; this.partner[n] = i; if (this._seed(i + 1)) return true; this.partner[i] = this.partner[n] = -1; }
      return false; }
    _emit(type) { this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: { spinons: this.spinons, braids: this._braids } })); }

    // A move = pairs to dissolve, then pairs to form (each ramps over ~120 ms).
    _plan(forceSite) {
      const P = this.partner, pick = a => a[(Math.random() * a.length) | 0];
      const over = this._energy - num(this, 'gap', 0.5), n = this.spinons;
      if (forceSite != null) { if (P[forceSite] >= 0 && n < 4) return { rm: [[forceSite, P[forceSite]]], add: [], brk: true }; return null; }
      if (over > 0 && n < 4 && Math.random() < Math.max(0.2, Math.min(1, over * 4))) {
        const a = pick([...Array(N).keys()].filter(i => P[i] > i)); return a == null ? null : { rm: [[a, P[a]]], add: [], brk: true };
      }
      if (n > 0) {
        if (over <= 0) { const b = bonds.filter(([a, c]) => P[a] < 0 && P[c] < 0); if (b.length) return { rm: [], add: [pick(b)] }; }
        const hops = []; P.forEach((p, s) => { if (p < 0) nbr[s].forEach(m => { if (P[m] >= 0) hops.push([s, m, P[m]]); }); });
        if (hops.length) { const [s, m, q] = pick(hops); return { rm: [[m, q]], add: [[s, m]], from: s, to: q, ph: gauge.get(key(s, m)) * gauge.get(key(m, q)) }; }
      }
      const loops = [];
      for (let a = 0; a < N; a++) { const b = P[a]; if (b < a) continue;
        for (const c of nbr[b]) { const d = P[c]; if (c === a || d < 0 || d === a || d === b) continue;
          for (const e of nbr[d]) { const f = P[e]; if (f < 0 || [a, b, c, d].includes(e) || [a, b, c, d].includes(f)) continue;
            if (adj(f, a)) loops.push([a, b, c, d, e, f]); } } }
      if (!loops.length) return null;
      const [a, b, c, d, e, f] = pick(loops); return { rm: [[a, b], [c, d], [e, f]], add: [[b, c], [d, e], [f, a]] };
    }
    _rewire(m) {
      const P = this.partner;
      m.rm.forEach(([a, b]) => { P[a] = P[b] = -1; if (m.brk) this.phase[a] = this.phase[b] = 1; });
      if (m.from != null) { this.phase[m.to] = this.phase[m.from] * m.ph; this.phase[m.from] = 1; if (m.ph < 0) { this._braids++; this._flipped = true; } }
      m.add.forEach(([a, b]) => { P[a] = b; P[b] = a; this.theta[a] = this.theta[b] = 0; this.phase[a] = this.phase[b] = 1; });
    }
    _step(t) {
      const dt = Math.min(0.1, (t - this._last) / 1000); this._last = t;
      const run = this.hasAttribute('running') || this._busy || this.spinons > 0 || this._energy > 0;
      if (run) {
        const sp = dt / 0.12;
        if (this._busy) {
          const m = this._busy;
          if (m.stage === 'down') { let done = true;
            m.rm.forEach(([a, b]) => { this.theta[a] = this.theta[b] = Math.max(0, this.theta[a] - sp); done = done && this.theta[a] <= 0; });
            if (done) { this._rewire(m); m.stage = 'up'; this._emit('input'); if (this._flipped) { this._flipped = false; this._emit('change'); } } }
          else { let done = true;
            m.add.forEach(([a, b]) => { this.theta[a] = this.theta[b] = Math.min(1, this.theta[a] + sp); done = done && this.theta[a] >= 1; });
            if (done) this._busy = null; }
        } else if ((this._wait -= dt) <= 0) {
          const m = this._plan(); if (m) { m.stage = 'down'; this._busy = m; }
          this._wait = -Math.log(1 - Math.random()) / Math.max(0.05, num(this, 'rate', 3));
        }
      }
      this._draw();
    }
    _click(e) {
      if (this._busy) return;
      const [px, py] = this._toLattice(e.offsetX, e.offsetY); let best = -1, d2 = 0.04;
      this._images().forEach(([ix, iy]) => { for (let i = 0; i < N; i++) { const [x, y] = pos(i), dx = x + ix - px, dy = y + iy - py;
        if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; best = i; } } });
      if (best < 0) return;
      const m = this._plan(best); if (m) { m.stage = 'down'; this._busy = m; }
    }
    _geom() { const c = this.$('canvas'), w = c.clientWidth, h = c.clientHeight, sc = w / 3.4; return { w, h, sc, x0: 0.15, y0: 0.65 - 0.5 * h / sc }; }
    _toLattice(x, y) { const g = this._geom(); return [g.x0 + x / g.sc, g.y0 + (g.h - y) / g.sc]; }
    _images() { const g = this._geom(), out = [];
      for (let m = -3; m <= 3; m++) for (let n = -2; n <= 2; n++) { const ix = 2 * m + n, iy = R3 * n;
        if (ix + 2.6 > g.x0 - 0.6 && ix < g.x0 + g.w / g.sc + 0.6 && iy + 1.8 > g.y0 - 0.6 && iy < g.y0 + g.h / g.sc + 0.6) out.push([ix, iy]); }
      return out; }
    _draw() {
      const c = this.$('canvas'), g = this._geom(), dpr = window.devicePixelRatio || 1;
      if (!g.w) return;
      if (c.width !== Math.round(g.w * dpr)) { c.width = Math.round(g.w * dpr); c.height = Math.round(g.h * dpr); }
      const x = c.getContext('2d'), cs = getComputedStyle(this), v = (n, d) => cs.getPropertyValue(n).trim() || d;
      const acc = v('--kernel-accent', '#3fd39f'), spin = v('--kernel-spinon', '#4fd1c5'), flip = v('--kernel-flip', '#ff5fd2'),
        vis = v('--kernel-vison', '#8a6cff'), siteC = v('--kernel-site', '#c98a5a'), dim = v('--kernel-dim', '#8e959e');
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, g.w, g.h);
      const P = (px, py) => [(px - g.x0) * g.sc, g.h - (py - g.y0) * g.sc], imgs = this._images();
      const line = (a, b, w, col, al) => { const [xa, ya] = pos(a), [dx, dy] = disp(a, b); x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = w;
        imgs.forEach(([ix, iy]) => { const p = P(xa + ix, ya + iy), q = P(xa + dx + ix, ya + dy + iy); x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); }); };
      imgs.forEach(([ix, iy]) => visons.forEach(h => { x.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k, p = P(h.c[0] + ix + 0.5 * Math.cos(a), h.c[1] + iy + 0.5 * Math.sin(a)); k ? x.lineTo(...p) : x.moveTo(...p); }
        x.closePath(); x.fillStyle = vis; x.globalAlpha = 0.22; x.fill(); }));
      bonds.forEach(([a, b]) => line(a, b, 1, dim, 0.35));
      this.partner.forEach((p, i) => { if (p > i) line(i, p, 1.5 + 2.5 * this.theta[i], acc, 0.25 + 0.75 * this.theta[i]); });
      const r = Math.max(2.5, g.sc * 0.05);
      imgs.forEach(([ix, iy]) => { for (let i = 0; i < N; i++) { const [px, py] = pos(i), p = P(px + ix, py + iy);
        if (this.partner[i] < 0) { const col = this.phase[i] < 0 ? flip : spin;
          x.fillStyle = col; x.globalAlpha = 0.25; x.beginPath(); x.arc(...p, r * 2.5, 0, 7); x.fill();
          x.globalAlpha = 1; x.beginPath(); x.arc(...p, r * 1.3, 0, 7); x.fill(); }
        else { x.fillStyle = siteC; x.globalAlpha = 1; x.beginPath(); x.arc(...p, r, 0, 7); x.fill(); } } });
      x.globalAlpha = 1;
      this.$('.info').textContent = `spinons ${this.spinons} · braids ${this._braids}`;
      c.setAttribute('aria-label', `Kagome lattice: ${this.spinons} spinons, ${this._braids} braids`);
    }
  }
  const num = (el, n, d) => { const v = parseFloat(el.getAttribute(n)); return Number.isFinite(v) ? v : d; };
  customElements.define(TAG, KernelLattice);
})();
