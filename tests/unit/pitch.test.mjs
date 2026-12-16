import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch, harmonicsFromSpectrum } from '../../docs/js/pitch.js';
import { figureFor, pitchToIndex, FigureTracker } from '../../docs/js/mapper.js';

const SR = 48000;
function sine(freq, n = 2048, sr = SR, phase = 0.3) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = 0.5 * Math.sin(2 * Math.PI * freq * i / sr + phase);
  return b;
}
function voiceLike(freq, amps, n = 2048, sr = SR) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * freq * (k + 1) * i / sr + k); });
    b[i] = 0.3 * v;
  }
  return b;
}

for (const f of [110, 220, 440, 880]) {
  test(`pitch detector is within 3 percent at ${f} Hz`, () => {
    for (const sr of [44100, 48000]) {
      const { freq, clarity } = detectPitch(sine(f, 2048, sr), sr);
      const err = Math.abs(freq - f) / f;
      assert.ok(err < 0.03, `${sr} Hz rate: got ${freq.toFixed(2)} Hz for ${f} Hz (${(err * 100).toFixed(2)} percent off)`);
      assert.ok(clarity > 0.9, `clarity ${clarity}`);
    }
  });
}

test('pitch detector handles voice-like tones with strong overtones', () => {
  for (const f of [98, 147, 262, 523]) {
    const { freq } = detectPitch(voiceLike(f, [0.5, 1, 0.7, 0.4, 0.3, 0.2]), SR);
    assert.ok(Math.abs(freq - f) / f < 0.03, `got ${freq} for ${f}`);
  }
});

test('silence and noise give no pitch', () => {
  assert.equal(detectPitch(new Float32Array(2048), SR).freq, 0);
  const noise = new Float32Array(2048).map(() => Math.random() - 0.5);
  const r = detectPitch(noise, SR);
  assert.ok(r.freq === 0 || r.clarity < 0.8, `noise gave ${r.freq} Hz with clarity ${r.clarity}`);
});

test('the four test tones map to four different figures', () => {
  const keys = [110, 220, 440, 880].map((f) => figureFor(f, null, 'square').key);
  assert.equal(new Set(keys).size, 4, keys.join(', '));
  const idx = [110, 220, 440, 880].map((f) => pitchToIndex(f));
  assert.ok(idx[0] < idx[1] && idx[1] < idx[2] && idx[2] < idx[3], 'higher notes give more detailed figures');
  const round = [110, 220, 440, 880].map((f) => figureFor(f, null, 'round').key);
  assert.equal(new Set(round).size, 4, round.join(', '));
});

test('overtones change the figure for the same pitch', () => {
  const ah = figureFor(220, [0.3, 0.25, 0.2, 0.1, 0.06, 0.04, 0.03, 0.02], 'square');
  const ee = figureFor(220, [0.5, 0.05, 0.25, 0.03, 0.12, 0.02, 0.02, 0.01], 'square');
  assert.notEqual(ah.key, ee.key);
});

test('harmonic strengths are read from a spectrum', () => {
  const fft = 4096;
  const db = new Float32Array(fft / 2).fill(-120);
  const binHz = SR / fft;
  [[1, -10], [2, -16], [3, -30]].forEach(([k, v]) => { db[Math.round(200 * k / binHz)] = v; });
  const h = harmonicsFromSpectrum(db, SR, fft, 200);
  assert.ok(h[0] > h[1] && h[1] > h[2] && h[2] > h[3]);
  assert.ok(Math.abs(h.reduce((a, b) => a + b, 0) - 1) < 1e-5);
});

test('a new figure must hold for about a tenth of a second', () => {
  const t = new FigureTracker('square');
  const a = figureFor(220, null), b = figureFor(440, null);
  t.update(a, 1 / 60);
  assert.equal(t.key, a.key);
  for (let i = 0; i < 4; i++) t.update(b, 1 / 60); // about 0.07 s
  assert.equal(t.key, a.key, 'switched too early');
  for (let i = 0; i < 4; i++) t.update(b, 1 / 60);
  assert.equal(t.key, b.key, 'did not switch after holding');
  for (let i = 0; i < 120; i++) t.update(null, 1 / 60); // silence holds
  assert.equal(t.key, b.key);
});
