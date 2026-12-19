/* <kernel-lattice> — a living kagome lattice (from CrystalShift's Herbertsmithite spin liquid). Standalone: no imports, no globals.
   Twelve sites on a kagome torus, drawn tiled like a crystal. Neighbouring sites pair into singlets (accent bonds) and the
   pairing keeps re-arranging. When energy is above the gap, pairs break into spinons (glowing sites) that hop through the
   lattice; circling one of the two visons (shaded hexagons) flips a spinon's phase (it turns the flip colour). Below the gap,
   spinons that meet pair up again. Click a site to break its pair by hand.
   Geometry (a Z2 spin liquid on a torus, after Savary & Balents' review): where the visons sit, which of the four topological
   sectors the torus is in, and which sites are non-magnetic Zn holes (an odd number of holes leaves one spinon unpaired).
   Heat breaks singlets with weight exp(-10 K / T) and makes vison pairs with exp(-4 K / T); visons hop, and two that meet annihilate.
   Attributes: energy(0..1) gap(0..1, default 0.5) rate(moves per second, default 3) running label
               visons(pair|none|row|column|crystal|wide) sector(0..3: flux through the torus's holes, bit 0 = x, bit 1 = y)
               defects(none|pair|triangle|line|sublattice|cluster) temperature(kelvin, default 0) vison-hop(moves per second, default 0)
   Properties: energy, spinons, braids, visonCount, sector (read-only: measured Wilson-loop signs, same bits)
   Events:     input  { spinons, braids, visons } whenever the pairing or the visons change
               change { spinons, braids, visons } when a spinon's phase flips (a braid)
   Styling:    --kernel-accent (singlets) --kernel-spinon --kernel-flip --kernel-vison --kernel-site --kernel-bg --kernel-dim
               --kernel-hole --width --height */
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
  const bIdx = new Map(bonds.map(([a, b], i) => [key(a, b), i]));
  const hexes = []; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++)
    hexes.push({ c: [x + 0.5 * y + 0.75, y * R3 / 2 + R3 / 4], ring: [site(x, y, 1), site(x + 1, y, 0), site(x + 1, y, 2), site(x, y + 1, 1), site(x, y + 1, 0), site(x, y, 2)] });
  const tris = []; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++)
    tris.push([site(x, y, 0), site(x, y, 1), site(x, y, 2)], [site(x, y, 0), site(x - 1, y, 1), site(x, y - 1, 2)]);
  const loopX = [site(0, 0, 0), site(0, 0, 1), site(1, 0, 0), site(1, 0, 1)], loopY = [site(0, 0, 0), site(0, 0, 2), site(0, 1, 0), site(0, 1, 2)];
  const bondHex = new Array(bonds.length).fill(-1);
  hexes.forEach((h, hi) => h.ring.forEach((v, k) => { bondHex[bIdx.get(key(v, h.ring[(k + 1) % 6]))] = hi; }));
  const cycleBits = ring => ring.reduce((m, v, k) => m ^ (1 << bIdx.get(key(v, ring[(k + 1) % ring.length]))), 0);
  // the original two visons: flip two bonds of one triangle -> flux -1 through two hexagons
  const LEGACY = (1 << bIdx.get(key(site(0, 0, 0), site(0, 0, 1)))) | (1 << bIdx.get(key(site(0, 0, 0), site(0, 0, 2))));
  const VISONS = { pair: 0b0110, none: 0, row: 0b0011, column: 0b0101, crystal: 0b1111, wide: 0b1001 };
  const DEFECTS = { none: [], pair: [site(1, 0, 0), site(0, 1, 0)], triangle: [site(0, 0, 1), site(1, 0, 1), site(0, 1, 1)],
    line: [site(0, 0, 1), site(0, 0, 2), site(1, 1, 1), site(1, 1, 2)], sublattice: [site(0, 0, 1), site(1, 0, 1), site(0, 1, 1), site(1, 1, 1)],
    cluster: [site(1, 0, 0), site(1, 0, 1), site(1, 0, 2)] };
  // Gauge field (bit b = bond b is -1) with these hexagon fluxes, +1 on every triangle and Wilson loops wx, wy: GF(2) elimination.
  const solve = (vis, wx, wy) => {
    const rows = [...hexes.map((h, i) => cycleBits(h.ring) | (((vis >> i) & 1) << 24)), ...tris.map(cycleBits),
      cycleBits(loopX) | (wx << 24), cycleBits(loopY) | (wy << 24)];
    const piv = []; let rank = 0;
    for (let col = 0; col < 24; col++) { const p = rows.findIndex((r, i) => i >= rank && (r >> col) & 1); if (p < 0) continue;
      [rows[rank], rows[p]] = [rows[p], rows[rank]]; rows.forEach((r, i) => { if (i !== rank && (r >> col) & 1) rows[i] ^= rows[rank]; }); piv[col] = rank++; }
    let out = 0; piv.forEach((r, col) => { if (r != null && (rows[r] >> 24) & 1) out |= 1 << col; }); return out;
  };
  const adj = (a, b) => nbr[a].includes(b);
  const disp = (a, b) => { const [xa, ya] = pos(a), [xb, yb] = pos(b); let best = [0, 0], d2 = 1e9;
    for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const dx = xb - xa + 2 * m + n, dy = yb - ya + R3 * n;
      if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; best = [dx, dy]; } } return best; };

  class KernelLattice extends HTMLElement {
    // Catalogue facts. components/README.md is written from these: run tools/catalogue.sh
    static meta = { kind: "show", does: "a living kagome lattice: singlet pairs that keep re-pairing, spinons when `energy` is above `gap`, braids around two visons flip a spinon's colour; click a site to break its pair. Geometry attributes: `visons` (pair/none/row/column/crystal/wide), `sector` (0–3, the four topological ground states), `defects` (none/pair/triangle/line/sublattice/cluster zinc holes; an odd count leaves a lone spinon), `temperature` (K: thermal spinon and vison pairs) and `vison-hop` (visons wander and annihilate). Display + click; CrystalShift's Herbertsmithite spin liquid", apps: ["CrystalShift"], events: ["input", "change"] };
    static observedAttributes = ['energy', 'gap', 'rate', 'running', 'label', 'visons', 'sector', 'defects'];
    constructor() {
      super();
      const s = this.attachShadow({ mode: 'open' });
      s.innerHTML = `<style>${css}</style><canvas part="lattice" role="img"></canvas><div class="row"><span class="lab" part="label"></span><span class="info" part="info"></span></div>`;
      this.$ = q => s.querySelector(q);
      this.partner = new Array(N).fill(-1); this.phase = new Array(N).fill(1); this.theta = new Array(N).fill(1);
      this._energy = 0; this._braids = 0; this._wait = 0; this._vwait = 0; this._busy = null;
      this.u = new Map(gauge); this.hole = new Array(N).fill(false);
      this._setGauge(); this._setDefects();
      this.$('canvas').addEventListener('pointerdown', e => this._click(e));
    }
    get energy() { return this._energy; }
    set energy(v) { this._energy = Math.max(0, Math.min(1, +v || 0)); }
    get spinons() { return this.partner.filter((p, i) => p < 0 && !this.hole[i]).length; }
    get visonCount() { return hexes.filter((h, i) => this._flux(i) < 0).length; }
    get sector() { return (this._wilson(loopX) < 0 ? 1 : 0) | (this._wilson(loopY) < 0 ? 2 : 0); }
    _flux(h) { return hexes[h].ring.reduce((f, v, k) => f * this.u.get(key(v, hexes[h].ring[(k + 1) % 6])), 1); }
    _wilson(l) { return l.reduce((f, v, k) => f * this.u.get(key(v, l[(k + 1) % 4])), 1); }
    _setGauge() {
      const pat = (this.getAttribute('visons') || 'pair').toLowerCase(), sec = (num(this, 'sector', 0) | 0) & 3;
      const bits = (pat in VISONS && pat !== 'pair' ? solve(VISONS[pat], 0, 0) : LEGACY) ^ (sec ? solve(0, sec & 1, (sec >> 1) & 1) : 0);
      bonds.forEach(([a, b], i) => this.u.set(key(a, b), (bits >> i) & 1 ? -1 : 1));
    }
    _setDefects() {
      this.hole.fill(false); (DEFECTS[(this.getAttribute('defects') || 'none').toLowerCase()] || []).forEach(i => { this.hole[i] = true; });
      this._busy = null; this.partner.fill(-1); this.phase.fill(1); this.theta.fill(1);
      this._seed(0, (N - this.hole.filter(Boolean).length) % 2);
    }
    get braids() { return this._braids; }
    connectedCallback() { this._last = performance.now(); this._tick = t => { this._step(t); this._raf = requestAnimationFrame(this._tick); }; this._raf = requestAnimationFrame(this._tick); }
    disconnectedCallback() { cancelAnimationFrame(this._raf); }
    attributeChangedCallback(n, o, v) {
      if (n === 'energy') this.energy = parseFloat(v);
      if ((n === 'visons' || n === 'sector') && o !== v) { this._setGauge(); this._emit('input'); }
      if (n === 'defects' && o !== v) { this._setDefects(); this._emit('input'); }
      this.$('.lab').textContent = this.getAttribute('label') || ''; }

    // A perfect pairing of the magnetic sites (skips = how many may stay unpaired: 1 when their count is odd).
    _seed(i, skips) { const P = this.partner, H = this.hole; while (i < N && (P[i] >= 0 || H[i])) i++; if (i >= N) return skips === 0;
      for (const n of nbr[i]) if (P[n] < 0 && !H[n]) { P[i] = n; P[n] = i; if (this._seed(i + 1, skips)) return true; P[i] = P[n] = -1; }
      return skips > 0 && this._seed(i + 1, skips - 1); }
    _emit(type) { this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: { spinons: this.spinons, braids: this._braids, visons: this.visonCount } })); }
    // One vison move: flip two bonds of a triangle that border different hexagons (hop, annihilate, or a thermal pair).
    _visonMove(pCreate) {
      const c = []; tris.forEach(t => { for (let k = 0; k < 3; k++) { const b1 = bIdx.get(key(t[k], t[(k + 1) % 3])), b2 = bIdx.get(key(t[(k + 1) % 3], t[(k + 2) % 3]));
        if (bondHex[b1] !== bondHex[b2]) c.push([b1, b2]); } });
      const [b1, b2] = c[(Math.random() * c.length) | 0];
      if (this._flux(bondHex[b1]) > 0 && this._flux(bondHex[b2]) > 0 && Math.random() >= pCreate) return false;
      [b1, b2].forEach(b => { const k = key(...bonds[b]); this.u.set(k, -this.u.get(k)); }); return true;
    }

    // A move = pairs to dissolve, then pairs to form (each ramps over ~120 ms).
    _plan(forceSite) {
      const P = this.partner, H = this.hole, pick = a => a[(Math.random() * a.length) | 0];
      const over = this._energy - num(this, 'gap', 0.5), n = this.spinons, T = num(this, 'temperature', 0);
      const thermal = over <= 0 && T > 0 && Math.random() < Math.exp(-10 / T);
      if (forceSite != null) { if (P[forceSite] >= 0 && n < 4) return { rm: [[forceSite, P[forceSite]]], add: [], brk: true }; return null; }
      if (n < 4 && (thermal || (over > 0 && Math.random() < Math.max(0.2, Math.min(1, over * 4))))) {
        const a = pick([...Array(N).keys()].filter(i => P[i] > i)); return a == null ? null : { rm: [[a, P[a]]], add: [], brk: true };
      }
      if (n > 0) {
        if (over <= 0 && !thermal) { const b = bonds.filter(([a, c]) => P[a] < 0 && P[c] < 0 && !H[a] && !H[c]); if (b.length) return { rm: [], add: [pick(b)] }; }
        const hops = []; P.forEach((p, s) => { if (p < 0 && !H[s]) nbr[s].forEach(m => { if (P[m] >= 0) hops.push([s, m, P[m]]); }); });
        if (hops.length) { const [s, m, q] = pick(hops); return { rm: [[m, q]], add: [[s, m]], from: s, to: q, ph: this.u.get(key(s, m)) * this.u.get(key(m, q)) }; }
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
      const T = num(this, 'temperature', 0), hop = num(this, 'vison-hop', 0);
      const run = this.hasAttribute('running') || this._busy || this.spinons > 0 || this._energy > 0 || T > 0;
      if (hop > 0 && (this._vwait -= dt) <= 0) {
        if (this._visonMove(T > 0 ? Math.exp(-4 / T) : 0)) this._emit('input');
        this._vwait = -Math.log(1 - Math.random()) / hop;
      }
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
      if (best < 0 || this.hole[best]) return;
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
        vis = v('--kernel-vison', '#8a6cff'), siteC = v('--kernel-site', '#c98a5a'), dim = v('--kernel-dim', '#8e959e'),
        holeC = v('--kernel-hole', dim), bg = v('--kernel-bg', '#1d2127');
      const visons = hexes.filter((h, i) => this._flux(i) < 0);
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
        if (this.hole[i]) { x.globalAlpha = 1; x.fillStyle = bg; x.strokeStyle = holeC; x.lineWidth = 1.2;
          x.beginPath(); x.arc(...p, r * 1.4, 0, 7); x.fill(); x.stroke(); }
        else if (this.partner[i] < 0) { const col = this.phase[i] < 0 ? flip : spin;
          x.fillStyle = col; x.globalAlpha = 0.25; x.beginPath(); x.arc(...p, r * 2.5, 0, 7); x.fill();
          x.globalAlpha = 1; x.beginPath(); x.arc(...p, r * 1.3, 0, 7); x.fill(); }
        else { x.fillStyle = siteC; x.globalAlpha = 1; x.beginPath(); x.arc(...p, r, 0, 7); x.fill(); } } });
      x.globalAlpha = 1;
      this.$('.info').textContent = `spinons ${this.spinons} · visons ${visons.length} · braids ${this._braids}`;
      c.setAttribute('aria-label', `Kagome lattice: ${this.spinons} spinons, ${this._braids} braids`);
    }
  }
  const num = (el, n, d) => { const v = parseFloat(el.getAttribute(n)); return Number.isFinite(v) ? v : d; };
  customElements.define(TAG, KernelLattice);
})();
