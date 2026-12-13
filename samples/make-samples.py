#!/usr/bin/env python3
"""Makes the Listen panel's test sounds: plain Python, plus macOS `say` for the voice.
Run from anywhere:  python3 samples/make-samples.py
All sounds are made here from scratch, so they are free to use and share."""
import array, math, os, random, subprocess, tempfile, wave

SR, BPM = 44100, 120
BEAT = 60 / BPM
HERE = os.path.dirname(os.path.abspath(__file__))
rnd = random.Random(7)


def blank(sec):
    return [0.0] * int(sec * SR)


def add(buf, at, sig, gain=1.0):
    i0 = int(at * SR)
    for i, v in enumerate(sig):
        if i0 + i < len(buf):
            buf[i0 + i] += v * gain


def kick():
    out, ph = [], 0.0
    for i in range(int(0.35 * SR)):
        t = i / SR
        ph += 2 * math.pi * (45 + 110 * math.exp(-t * 28)) / SR
        out.append(math.sin(ph) * math.exp(-t * 7.5))
    return out


def snare():
    return [((rnd.random() * 2 - 1) * 0.7 + math.sin(2 * math.pi * 190 * i / SR) * 0.4) * math.exp(-i / SR * 20)
            for i in range(int(0.22 * SR))]


def hat(open_=False):
    d = 9 if open_ else 55
    prev, out = 0.0, []
    for i in range(int((0.25 if open_ else 0.06) * SR)):
        n = rnd.random() * 2 - 1
        out.append((n - prev) * 0.5 * math.exp(-i / SR * d))  # first difference = bright
        prev = n
    return out


def bass_note(freq, sec):
    out, ph = [], 0.0
    for i in range(int(sec * SR)):
        t = i / SR
        ph += freq / SR
        saw = 2 * (ph % 1) - 1
        sine = math.sin(2 * math.pi * ph)
        env = min(1, t * 200) * math.exp(-t * 2.2)
        out.append((0.55 * sine + 0.25 * saw) * env)
    return out


def chord(freqs, sec):
    out = []
    for i in range(int(sec * SR)):
        t = i / SR
        v = 0.0
        for f in freqs:
            for h, a in ((1, 1), (2, 0.35), (3, 0.18), (4, 0.08)):
                v += a * math.sin(2 * math.pi * f * h * t + h) * (1 + 0.003 * math.sin(2 * math.pi * 5 * t))
        env = min(1, t * 3) * min(1, (sec - t) * 3)
        out.append(v * env / len(freqs) * 0.45)
    return out


def drums(bars=2):
    b = blank(bars * 4 * BEAT)
    for bar in range(bars):
        o = bar * 4 * BEAT
        for s in range(16):
            at = o + s * BEAT / 4
            if s in (0, 6, 10) or (bar % 2 and s == 14):
                add(b, at, kick(), 0.95)
            if s in (4, 12):
                add(b, at, snare(), 0.6)
            add(b, at, hat(s == 14), 0.22 if s % 2 == 0 else 0.12)
    return b


def bassline(bars=2):
    b = blank(bars * 4 * BEAT)
    notes = [(0, 55, 1.5), (1.5, 55, 0.5), (2, 65.4, 1), (3, 49, 1)]
    for bar in range(bars):
        for at, f, ln in notes:
            add(b, bar * 4 * BEAT + at * BEAT, bass_note(f, ln * BEAT), 0.5)
    return b


def voice():
    text = "This is the K O B U I listening panel. One, two, three, four. Every change you make, you can hear."
    with tempfile.TemporaryDirectory() as d:
        aiff, wav = os.path.join(d, 'v.aiff'), os.path.join(d, 'v.wav')
        subprocess.run(['say', '-r', '175', '-o', aiff, text], check=True)
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{SR}', '-c', '1', aiff, wav], check=True)
        with wave.open(wav) as w:
            a = array.array('h', w.readframes(w.getnframes()))
    return [v / 32768 for v in a]


def mix(*parts):
    n = max(len(p) for p, _ in parts)
    out = [0.0] * n
    for p, g in parts:
        for i, v in enumerate(p):
            out[i] += v * g
    return out


def save(name, buf, peak_db=-1.0):
    pk = max(1e-9, max(abs(v) for v in buf))
    g = 10 ** (peak_db / 20) / pk
    a = array.array('h', (int(max(-1, min(1, v * g)) * 32767) for v in buf))
    with wave.open(os.path.join(HERE, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(a.tobytes())
    print(f'{name}: {len(buf) / SR:.1f} s')


d, bs = drums(), bassline()
save('beat.wav', mix((d, 1), (bs, 1)))
ch = []
for f in ([220, 261.6, 329.6], [196, 246.9, 293.7]):
    ch += chord(f, 4 * BEAT)
save('chord.wav', ch)
v = voice()
save('voice.wav', v)
loop = mix((d, 1), (bs, 1))
loops = loop * max(1, math.ceil(len(v) / len(loop)))
chords = (ch * 4)[:len(loops)]
save('mix.wav', mix((loops, 0.8), (chords, 0.45), (v, 0.9)))
