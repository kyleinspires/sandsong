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

// Keeps the figure steady: a new figure must hold for about a tenth of a second,
// then weights glide over to it so nothing flickers.
export class FigureTracker {
  constructor(shape = 'square') {
    this.shape = shape;
    this.holdTime = 0.1;
    this.fadeTime = 0.12; // time constant; about 0.35 s to finish
    this.reset();
  }
  reset(startFigure) {
    this.current = new Map(); // termKey -> {idx, sign, w, target}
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
    for (const t of this.current.values()) t.target = 0;
    for (const t of fig.terms) {
      const k = t.idx + ':' + t.sign;
      const cur = this.current.get(k);
      if (cur) cur.target = Math.max(cur.target, t.w);
      else this.current.set(k, { idx: t.idx, sign: t.sign, w: instant ? t.w : 0, target: t.w });
    }
    if (instant) for (const t of this.current.values()) t.w = t.target;
    this.key = fig.key;
    this.sign = fig.sign;
    this.version++;
  }
  // Refresh the weights of the figure already showing (timbre drifts smoothly).
  retarget(fig) {
    for (const t of fig.terms) {
      const cur = this.current.get(t.idx + ':' + t.sign);
      if (cur && cur.target > 0) cur.target = t.w;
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
    const a = 1 - Math.exp(-dt / this.fadeTime);
    for (const [k, t] of this.current) {
      t.w += (t.target - t.w) * a;
      if (t.target === 0 && t.w < 0.003) this.current.delete(k);
    }
  }
  terms() {
    const out = [];
    for (const t of this.current.values()) if (t.w > 0.003) out.push({ idx: t.idx, sign: t.sign, w: t.w });
    return out;
  }
}
