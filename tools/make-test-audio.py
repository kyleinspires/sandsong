# Makes the test sound files in tests/audio. These stand in for a microphone during tests.
# Usage: python tools/make-test-audio.py
import numpy as np, wave, os
SR = 48000
OUT = os.path.join("tests", "audio")
os.makedirs(OUT, exist_ok=True)

def save(name, x):
    x = np.clip(x, -1, 1)
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32000).astype("<i2").tobytes())
    print(name, len(x) / SR, "seconds")

def tone(f, sec, amp=0.35):
    t = np.arange(int(SR * sec)) / SR
    x = amp * np.sin(2 * np.pi * f * t)
    ramp = int(SR * 0.02)
    x[:ramp] *= np.linspace(0, 1, ramp); x[-ramp:] *= np.linspace(1, 0, ramp)
    return x

def silence(sec):
    return np.zeros(int(SR * sec))

# Check 3: tone, silence, a different tone, silence (loops).
save("tone-sequence.wav", np.concatenate([tone(220, 2.5), silence(2.0), tone(440, 2.5), silence(2.0)]))
for f in (110, 220, 440, 880):
    save(f"tone-{f}.wav", tone(f, 3.0))

# A rough singing voice: a buzz with many overtones, shaped by vowel resonances.
VOWELS = {"a": [(730, 90), (1090, 110), (2440, 160)], "i": [(270, 60), (2290, 120), (3010, 170)],
          "o": [(570, 80), (840, 100), (2410, 160)], "e": [(530, 70), (1840, 110), (2480, 160)],
          "u": [(300, 60), (870, 90), (2240, 150)],
          "a2": [(850, 100), (1220, 120), (2810, 170)]}

def voice(segments, seed, breath=0.004):
    """segments: list of (seconds, start_hz, end_hz, vowel) ; vowel None means a pause."""
    rng = np.random.default_rng(seed)
    out = []
    phase = 0.0
    for sec, f0a, f0b, vowel in segments:
        n = int(SR * sec)
        if vowel is None:
            out.append(rng.normal(0, breath, n)); continue
        f0 = np.linspace(f0a, f0b, n) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * np.arange(n) / SR))
        ph = phase + np.cumsum(2 * np.pi * f0 / SR)
        phase = ph[-1]
        x = np.zeros(n)
        for k in range(1, 30):
            fk = f0 * k
            gain = 1.0 / k
            for fc, bw in VOWELS[vowel]:
                gain = gain * (1 + 6.0 / (1 + ((fk - fc) / bw) ** 2))
            gain = np.where(fk < SR / 2 - 1000, gain, 0)
            x += gain * np.sin(k * ph)
        x /= np.max(np.abs(x)) + 1e-9
        env = np.minimum(1, np.minimum(np.arange(n), n - np.arange(n)) / (SR * 0.04))
        out.append(0.4 * x * env + rng.normal(0, breath, n))
    return np.concatenate(out)

# The same word ("Maya") said by two different people: a lower voice and a higher, brighter one.
save("voice-a.wav", voice([(0.3, 0, 0, None), (0.55, 118, 132, "a"), (0.15, 0, 0, None), (0.7, 128, 104, "a"), (1.0, 0, 0, None), (0.2, 0, 0, None)], 1))
save("voice-b.wav", voice([(0.3, 0, 0, None), (0.5, 230, 262, "a2"), (0.12, 0, 0, None), (0.8, 270, 208, "a2"), (1.0, 0, 0, None), (0.2, 0, 0, None)], 2))
# Room noise only: should do nothing.
save("room-noise.wav", np.random.default_rng(3).normal(0, 0.01, SR * 3))
