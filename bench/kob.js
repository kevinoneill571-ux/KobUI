/* kob.js — the small helper that patch code calls (see docs/DECISIONS.md, D2, D8 and D9).
   Patch code is the program the Patch Bench writes from your patch; it is what plays. It is plain Web Audio plus these:
     kob.knob(name, param, value, range)         sets an AudioParam to value and remembers it under a name, so a knob can move it while it plays
     kob.value(name, value, range, onSet)        a number that is not an AudioParam (a tempo, a drum's tune): the code reads box.value when
                                                 it needs it; onSet(value, time) runs now and whenever the knob moves
     kob.steps(name, [1, 0, ...])                a sequencer's steps, a list the knobs on the bench can change while it plays
     kob.set(name, value, time)                  moves any of those (what turning a knob does); time, if given, is when on the audio clock
     kob.clock(tempo, perBeat, onTick)           calls onTick(time, length) for every step, a little ahead of time, with the exact time
                                                 on the audio clock that the step should sound (look-ahead scheduling). It starts once
                                                 the recordings the patch asked for (kob.sample) have loaded.
     kob.on(name, fn) / kob.fire(name, ...)      lets something outside the code (a pad on the bench) call one of its functions now
     kob.show(name, value, time)                 tells the screen something happens at time (a sequencer's light); does nothing on its own
     kob.watch(name, node)                       lets the screen read a node (a level meter); does nothing on its own
     kob.sample(name)                            a recording, decoded: a Promise of an AudioBuffer (a silent one if it is missing)
     kob.out                                     the speakers, at a safe level (a quarter of full scale)
   makeKob({ audio, onKnob, onShow, onWatch, sounds, until }) makes one helper for one run of a patch. onKnob(name, value, range) is
   told about each knob as the code creates it (an exported page uses it to draw the knobs). sounds maps a name to the bytes of a
   recording (an ArrayBuffer, or a function that returns one or a Promise of one). until is set only for an offline render: the clock
   then schedules every step up to that time at once. kob.stop() stops the clock. renderKob(patch, seconds) plays a patch silently
   into a buffer. This file is copied whole into every patch exported as HTML, so it must stay standalone: no imports, nothing from the bench. */
function makeKob({ audio, onKnob, onShow, onWatch, sounds = {}, until } = {}) {
  const knobs = new Map(), events = new Map(), timers = [], loading = [];
  let stopped = false;
  const out = new GainNode(audio, { gain: 0.25 });
  out.connect(audio.destination);
  return {
    out,
    knob(name, param, value, range = {}) {
      param.value = value;
      knobs.set(name, { param });
      if (onKnob) onKnob(name, value, range);
      return param;
    },
    value(name, value, range = {}, onSet) {
      const box = { value };
      knobs.set(name, { box, onSet });
      if (onSet) onSet(value, audio.currentTime);
      if (onKnob) onKnob(name, value, range);
      return box;
    },
    steps(name, list) {
      const steps = list.slice();
      knobs.set(name, { steps });
      return steps;
    },
    set(name, value, time = audio.currentTime) {
      const k = knobs.get(name);
      if (!k) return;
      if (k.param) k.param.setTargetAtTime(value, time, 0.01);
      else if (k.box) { k.box.value = value; if (k.onSet) k.onSet(value, time); }
      else if (k.steps) k.steps.splice(0, k.steps.length, ...value);
    },
    clock(tempo, perBeat, onTick) {
      let next = 0;
      const schedule = upTo => {
        while (next < upTo) {
          const length = 60 / tempo.value / perBeat;   // seconds per step, read again each step so the tempo knob works while it plays
          onTick(next, length);
          next += length;
        }
      };
      // it starts once the patch's recordings have loaded, so the first steps have something to play
      const start = Promise.all(loading).then(() => {
        if (stopped) return;
        next = audio.currentTime + 0.05;   // the first step, just after the start
        if (until !== undefined) { schedule(until); return; }
        schedule(audio.currentTime + 0.1);
        timers.push(setInterval(() => schedule(audio.currentTime + 0.1), 25));   // wake every 25 ms, schedule what is due in the next 0.1 s
      });
      loading.push(start);
    },
    on(name, fn) { events.set(name, fn); },
    fire(name, ...args) { const fn = events.get(name); if (fn) fn(audio.currentTime, ...args); },
    show(name, value, time) { if (onShow) onShow(name, value, time); },
    watch(name, node) { if (onWatch) onWatch(name, node); },
    sample(name) {
      const s = sounds[name];
      const p = Promise.resolve(typeof s === 'function' ? s() : s)
        .then(bytes => audio.decodeAudioData(bytes.slice(0)))
        .catch(() => new AudioBuffer({ length: 1, sampleRate: audio.sampleRate }));
      loading.push(p);
      return p;
    },
    ready() { return Promise.all(loading); },
    stop() { stopped = true; timers.forEach(clearInterval); timers.length = 0; },
  };
}
async function renderKob(patch, seconds = 1, sampleRate = 44100, sounds = {}) {
  const audio = new OfflineAudioContext(2, Math.round(seconds * sampleRate), sampleRate);
  const kob = makeKob({ audio, sounds, until: seconds });
  patch(audio, kob);
  await kob.ready();
  return audio.startRendering();
}
