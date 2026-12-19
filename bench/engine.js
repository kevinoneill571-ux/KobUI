/* KobUI Patch Bench: helpers and the Listen panel's sound engine (Web Audio). The bench's sound modules play from their patch code instead (codepatch.js).
   One of the bench's plain scripts, loaded in order by patch.html. They share one scope: a name declared at the top
   of one file is visible in the files after it. No imports and no build step. */
const $ = id => document.getElementById(id);
const clamp01 = v => Math.min(1, Math.max(0, v));
const q = (m, sel) => m.root.querySelector(sel), qa = (m, sel) => [...m.root.querySelectorAll(sel)];

/* ================= sound engine (app-level; the parts know nothing about it) ================= */
const AC = new (window.AudioContext || window.webkitAudioContext)();
const master = AC.createGain();   /* the Listen panel plays through this */
master.connect(AC.destination);
const scratch = new Float32Array(512);
document.addEventListener('pointerdown', () => { if (AC.state === 'suspended') AC.resume(); }, true);
document.addEventListener('keydown', () => { if (AC.state === 'suspended') AC.resume(); }, true);
const dbGain = db => Math.pow(10, db / 20);
/* the test sounds in samples/ (made by samples/make-samples.py), shared by the Listen panel and the Test sound module's patch code */
const SHELF = [['beat', 'Drum and bass loop'], ['chord', 'Sustained chord'], ['voice', 'Spoken voice'], ['mix', 'Full mix']];
const shelfBufs = {};
function levelOf(an) { an.getFloatTimeDomainData(scratch); let pk = 0; for (let i = 0; i < an.fftSize; i++) pk = Math.max(pk, Math.abs(scratch[i])); return clamp01((20 * Math.log10(pk || 1e-6) + 48) / 48); }
function drumLoop() {
  const SR = 44100, STEP = 0.3, PAT = 'KHSHKKSH', n = Math.round(SR * STEP * PAT.length), d = new Float32Array(n);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
  [...PAT].forEach((k, s) => {
    const o = Math.round(s * STEP * SR); let ph = 0, prev = 0;
    for (let i = 0; i < SR * STEP; i++) {
      const t = i / SR; let v = 0;
      if (k === 'K') { ph += 2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) / SR; v = Math.sin(ph) * Math.exp(-t * 9) * .95; }
      if (k === 'S') { ph += 2 * Math.PI * 190 / SR; v = rnd() * .55 * Math.exp(-t * 16) + Math.sin(ph) * .4 * Math.exp(-t * 22); }
      if (k === 'H') { const r = rnd(); v = (r - prev) * .3 * Math.exp(-t * 45); prev = r; }
      d[o + i] += v;
    }
  });
  const b = AC.createBuffer(1, n, SR); b.copyToChannel(d, 0); return b;
}
const LOOP = drumLoop();
const peaksOf = buf => customElements.get('kernel-waveform').peaksFrom(buf.getChannelData(0), 300);
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
