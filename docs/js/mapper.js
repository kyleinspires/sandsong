// Turns what the voice is doing into a plate figure.
// Pitch picks the main shape: higher notes give more detailed shapes.
// The overtone pattern (it changes with vowels and from person to person)
// picks the variant and blends in up to two more shapes.

import { modeCount, modeFamily } from './modes.js';

export const LOW_HZ = 70;
export const HIGH_HZ = 1100;

// Index into the shape table, by semitone, spread evenly over the voice range.
export function pitchToIndex(freq, shape = 'square') {
  const count = modeCount(shape);
  const lo = 12 * Math.log2(LOW_HZ / 440);
  const hi = 12 * Math.log2(HIGH_HZ / 440);
  const semi = Math.round(12 * Math.log2(Math.max(freq, 1) / 440));
  const t = (semi - lo) / (hi - lo);
  return Math.max(0, Math.min(count - 1, Math.floor(t * count)));
}

// Overtone features from normalized harmonic strengths h[0..7] (h[0] is the fundamental).
export function overtoneFeatures(h) {
  let even = 0, odd = 0, total = 0, centroid = 0, strongest = 1, strongestVal = 0;
  for (let k = 0; k < h.length; k++) {
    const v = h[k] || 0;
    total += v;
    centroid += (k + 1) * v;
    if (k > 0) {
      if ((k + 1) % 2 === 0) even += v; else odd += v;
      if (v > strongestVal) { strongestVal = v; strongest = k + 1; }
    }
  }
  if (total <= 0) return { richness: 0, evenShare: 0.5, brightness: 0, strongest: 2, strongestVal: 0 };
  centroid /= total;
  const richness = 1 - (h[0] || 0) / total;
  const evenShare = even + odd > 0 ? even / (even + odd) : 0.5;
  return {
    richness,
    evenShare,
    brightness: Math.max(0, Math.min(1, (centroid - 1) / 4)),
    strongest,
    strongestVal: strongestVal / total,
  };
}

// The figure for one moment of sound. prevSign gives a little hysteresis.
export function figureFor(freq, harmonics, shape = 'square', prevSign = 0) {
  const count = modeCount(shape);
  const idx = pitchToIndex(freq, shape);
  const f = overtoneFeatures(harmonics || []);
  let sign;
  if (f.richness < 0.12) {
    // A pure tone: the variant alternates along the table for variety.
    sign = idx % 2 === 0 ? 1 : -1;
  } else if (f.evenShare > 0.55) sign = 1;
  else if (f.evenShare < 0.45) sign = -1;
  else sign = prevSign || 1;

  const terms = [{ idx, sign, w: 1 }];
  let key = idx + (sign > 0 ? '+' : '-');
  if (f.richness >= 0.12) {
    // Blend in shapes from the same family and variant, so the figure keeps its symmetry.
    const fam = modeFamily(shape, idx);
    const pick = (from) => {
      for (let i = from; i < count; i++) if (modeFamily(shape, i) === fam) return i;
      for (let i = from - 1; i > idx; i--) if (modeFamily(shape, i) === fam) return i;
      return -1;
    };
    const idx2 = pick(idx + 1 + Math.round(f.brightness * 3));
    if (idx2 > idx) {
      terms.push({ idx: idx2, sign, w: Math.min(0.32, f.richness * 0.4) });
      key += '|' + idx2;
    }
    if (f.strongestVal > 0.12) {
      const idx3 = pick(idx + f.strongest + 2);
      if (idx3 > idx && idx3 !== idx2) {
        terms.push({ idx: idx3, sign, w: Math.min(0.2, f.strongestVal * 0.5) });
        key += '|' + idx3;
      }
    }
  }
  return { key, idx, sign, terms };
}

// Keeps the figure steady: a new figure must hold for about a tenth of a second.
// Then, like a real plate, the new vibration builds up while the old one dies away.
// The two are never averaged into an in-between figure. Both shake the plate for a moment,
// and the sand has to find the new still lines by itself.
export class FigureTracker {
  constructor(shape = 'square') {
    this.shape = shape;
    this.holdTime = 0.1;
    this.riseTime = 0.1;   // the new vibration builds up
    this.fallTime = 0.16;  // the old one rings out
    this.driftTime = 0.15; // changes in vowel sound glide
    this.reset();
  }
  reset(startFigure) {
    this.waves = new Map(); // "idx:sign" -> { gain, target, terms }
    this.main = null;
    this.key = '';
    this.candidate = null;
    this.candidateAge = 0;
    this.sign = 0;
    this.version = 0;
    if (startFigure) this.accept(startFigure, true);
  }
  setShape(shape) {
    if (shape !== this.shape) { this.shape = shape; this.reset(); }
  }
  accept(fig, instant = false) {
    const id = fig.idx + ':' + fig.sign;
    if (instant) this.waves.clear();
    for (const w of this.waves.values()) w.target = 0;
    let wave = this.waves.get(id);
    if (!wave) {
      wave = { gain: instant ? 1 : 0, target: 1, terms: new Map() };
      for (const t of fig.terms) wave.terms.set(t.idx + ':' + t.sign, { idx: t.idx, sign: t.sign, w: t.w, target: t.w });
      this.waves.set(id, wave);
    }
    wave.target = 1;
    this.main = wave;
    this.retarget(fig);
    this.key = fig.key;
    this.sign = fig.sign;
    this.version++;
  }
  // Aim the blend of the figure already showing at new weights.
  retarget(fig) {
    const terms = this.main.terms;
    for (const t of terms.values()) t.target = 0;
    for (const t of fig.terms) {
      const k = t.idx + ':' + t.sign;
      const cur = terms.get(k);
      if (cur) cur.target = t.w;
      else terms.set(k, { idx: t.idx, sign: t.sign, w: 0, target: t.w });
    }
  }
  // fig may be null (silence or no clear pitch): the figure holds.
  update(fig, dt) {
    if (fig) {
      if (fig.key === this.key) {
        this.candidate = null;
        this.retarget(fig);
      } else if (this.candidate && this.candidate.key === fig.key) {
        this.candidateAge += dt;
        this.candidate = fig;
        if (this.candidateAge >= this.holdTime || !this.key) this.accept(fig);
      } else {
        this.candidate = fig;
        this.candidateAge = 0;
        if (!this.key) this.accept(fig);
      }
    }
    const drift = 1 - Math.exp(-dt / this.driftTime);
    for (const [id, w] of this.waves) {
      w.gain += (w.target - w.gain) * (1 - Math.exp(-dt / (w.target > w.gain ? this.riseTime : this.fallTime)));
      if (w.target === 0 && w.gain < 0.01) { this.waves.delete(id); continue; }
      for (const [k, t] of w.terms) {
        t.w += (t.target - t.w) * drift;
        if (t.target === 0 && t.w < 0.003) w.terms.delete(k);
      }
    }
  }
  // The blend of shapes in the current figure.
  terms() { return this.main ? termList(this.main) : []; }
  // Every vibration in the plate right now, the current figure first.
  vibrations() {
    const out = [];
    for (const w of this.waves.values()) {
      const v = { terms: termList(w), gain: w.gain };
      if (w === this.main) out.unshift(v); else out.push(v);
    }
    return out;
  }
}
function termList(wave) {
  const out = [];
  for (const t of wave.terms.values()) if (t.w > 0.003) out.push({ idx: t.idx, sign: t.sign, w: t.w });
  return out;
}
