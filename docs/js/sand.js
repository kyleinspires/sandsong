// The sand. Each grain hops by an amount that grows with how hard the plate
// shakes where it sits, so grains leave busy areas and settle on the still lines.

import { evalField } from './modes.js';

export const MIN_GRAINS = 20000;
export const MAX_GRAINS = 50000;
export const HUB = 0.045; // radius of the center bolt on the round plate (plate is 0..1)
const HUB2 = HUB * HUB;

export class Sand {
  constructor(max = MAX_GRAINS) {
    this.max = max;
    this.count = Math.min(max, 30000);
    this.pos = new Float32Array(max * 2);
    this.bright = new Float32Array(max);
    this.shape = 'square';
    this.tmp = new Float32Array(3);
    for (let i = 0; i < max; i++) this.bright[i] = 0.55 + 0.45 * Math.random();
    this.scatter();
  }

  scatter(shape = this.shape) {
    this.shape = shape;
    for (let i = 0; i < this.max; i++) this.placeRandom(i);
  }

  placeRandom(i) {
    let x, y;
    if (this.shape === 'round') {
      do { x = Math.random(); y = Math.random(); } while ((x - 0.5) ** 2 + (y - 0.5) ** 2 > 0.245 || (x - 0.5) ** 2 + (y - 0.5) ** 2 < HUB2);
    } else {
      x = 0.005 + Math.random() * 0.99; y = 0.005 + Math.random() * 0.99;
    }
    this.pos[2 * i] = x; this.pos[2 * i + 1] = y;
  }

  setCount(n) {
    const next = Math.max(MIN_GRAINS, Math.min(this.max, n | 0));
    // New grains start next to settled ones, so adding sand never blurs the figure.
    for (let i = this.count; i < next; i++) {
      const j = (Math.random() * this.count) | 0;
      this.pos[2 * i] = this.pos[2 * j] + (Math.random() - 0.5) * 0.004;
      this.pos[2 * i + 1] = this.pos[2 * j + 1] + (Math.random() - 0.5) * 0.004;
    }
    this.count = next;
  }

  // One step. shake is 0..1. dt in seconds.
  step(field, shake, dt) {
    if (shake <= 0.001 || !field || field.items.length === 0) return;
    const frames = Math.min(3, dt * 60);
    const root = Math.sqrt(frames);
    const hop = 0.02 * shake * root;         // hop size where the plate moves most
    const fine = 0.0019 * shake * root;       // tiny hop that gives lines their texture
    const slide = 0.006 * shake * root;       // grains on a line creep along it, which evens them out
    const pull = 1 - Math.pow(1 - 0.07 * Math.min(1, shake * 1.4), frames); // drift toward still lines
    const maxStep = 0.03;
    const reach = 0.03;                       // grains feel the pull mostly when close to a line
    const P = this.pos, out = this.tmp;
    const round = this.shape === 'round';
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const ix = 2 * i;
      let x = P[ix], y = P[ix + 1];
      evalField(field, x, y, out);
      const z = out[0], gx = out[1], gy = out[2];
      const g2 = gx * gx + gy * gy + 1e-4;
      const gl = Math.sqrt(g2);
      let sx = (-z * gx) / g2, sy = (-z * gy) / g2;
      const sl = sx * sx + sy * sy;
      if (sl > maxStep * maxStep) { const k = maxStep / Math.sqrt(sl); sx *= k; sy *= k; }
      const a = z < 0 ? -z : z;
      const d = a / gl;                        // rough distance to the nearest still line
      const near = Math.exp(-(d * d) / (reach * reach));
      const p = pull * (0.25 + 0.75 * near);
      const amp = fine + hop * a;
      const along = (Math.random() - 0.5) * 2 * slide * near;
      x += sx * p + (Math.random() - 0.5) * 2 * amp - (gy / gl) * along;
      y += sy * p + (Math.random() - 0.5) * 2 * amp + (gx / gl) * along;
      if (round) {
        const dx = x - 0.5, dy = y - 0.5, r2 = dx * dx + dy * dy;
        if (r2 > 0.2450) { const k = 0.494 / Math.sqrt(r2); x = 0.5 + dx * k; y = 0.5 + dy * k; }
        else if (r2 < HUB2) {
          // The round plate is held by a bolt in the middle; sand slides off it.
          const r = Math.sqrt(r2) + 1e-6, k = (HUB + 0.002 + Math.random() * 0.004) / r;
          x = 0.5 + dx * k; y = 0.5 + dy * k;
        }
      } else {
        if (x < 0.002) x = 0.004 - x; else if (x > 0.998) x = 1.996 - x;
        if (y < 0.002) y = 0.004 - y; else if (y > 0.998) y = 1.996 - y;
      }
      P[ix] = x; P[ix + 1] = y;
    }
  }

  // Share of grains that sit close to a still line (used by tests and the intro).
  order(field, sample = 2000) {
    if (!field || field.items.length === 0) return 0;
    let near = 0;
    const out = this.tmp;
    const step = Math.max(1, Math.floor(this.count / sample));
    let total = 0;
    for (let i = 0; i < this.count; i += step) {
      evalField(field, this.pos[2 * i], this.pos[2 * i + 1], out);
      const g = Math.sqrt(out[1] * out[1] + out[2] * out[2]) + 1e-6;
      if (Math.abs(out[0]) / g < 0.006) near++;
      total++;
    }
    return near / total;
  }
}
