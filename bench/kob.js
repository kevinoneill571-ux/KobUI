/* kob.js — the small helper that patch code calls (see docs/DECISIONS.md, D2).
   Patch code is the program the Patch Bench writes from your patch; it is what plays. It is plain Web Audio plus three things from here:
     kob.knob(name, param, value, range)  sets an AudioParam to value and remembers it under a name, so a knob can move it while it plays
     kob.set(name, value)                 moves a remembered param smoothly (what turning a knob does)
     kob.out                              the speakers, at a safe level (a quarter of full scale)
   makeKob({ audio, onKnob }) makes one helper for one run of a patch; onKnob(name, value, range) is told about each knob as the
   code creates it (an exported page uses it to draw the knobs). renderKob(patch, seconds) plays a patch silently into a buffer.
   This file is copied whole into every patch exported as HTML, so it must stay standalone: no imports, nothing from the bench. */
function makeKob({ audio, onKnob } = {}) {
  const knobs = new Map();
  const out = new GainNode(audio, { gain: 0.25 });
  out.connect(audio.destination);
  return {
    out,
    knob(name, param, value, range = {}) {
      param.value = value;
      knobs.set(name, { param, range });
      if (onKnob) onKnob(name, value, range);
      return param;
    },
    set(name, value) {
      const k = knobs.get(name);
      if (k) k.param.setTargetAtTime(value, audio.currentTime, 0.01);
    },
  };
}
async function renderKob(patch, seconds = 1, sampleRate = 44100) {
  const audio = new OfflineAudioContext(2, Math.round(seconds * sampleRate), sampleRate);
  patch(audio, makeKob({ audio }));
  return audio.startRendering();
}
