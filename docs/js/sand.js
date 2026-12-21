// The sand, moved the way loose grains move on a real shaking plate.
//
// Nothing here steers a grain to its place in the figure. Each grain only knows what the
// plate does right under it:
//   1. Where the plate shakes hard enough, it throws the grain up. The grain flies, falls, and lands.
//   2. Harder shaking throws it higher and farther. The plate tilts away from its busy spots,
//      so throws lean a little toward calmer metal, but every throw also has a random part.
//   3. Where the plate is nearly still, a grain is not lifted at all and comes to rest.
//   4. Grains take up room. Where too many land, they spill to the side and build a ridge.
// The figure appears because the still lines are the only places a grain can stay.

import { evalField } from './modes.js';
import { insidePlate, keepInside } from './plates.js';

export const MIN_GRAINS = 20000;
export const MAX_GRAINS = 50000;

const FLIGHT = 0.17;    // seconds in the air for the hardest throw
const SPEED = 0.75;     // sideways speed of the hardest throw, in plates per second
const LEAN = 0.35;      // how much throws lean toward calmer metal
const LIFT = 0.028;     // shaking weaker than this cannot lift a grain
const SLUMP = 0.03;     // how far a crowded grain can slide along a line
const CARRY = 0.25;     // share of sideways speed kept through a landing
const GRAVITY = 8 / (FLIGHT * FLIGHT); // the hardest throw peaks at height 1
const CELLS = 256;      // grid used to feel how crowded a spot is

export class Sand {
  constructor(max = MAX_GRAINS) {
    this.max = max;
    this.count = Math.min(max, 30000);
    this.pos = new Float32Array(max * 2);
    this.vel = new Float32Array(max * 2);
    this.height = new Float32Array(max);
    this.rise = new Float32Array(max);   // upward speed
    this.moving = new Uint8Array(max);   // 0 at rest, 1 hopping or flying
    this.look = new Float32Array(max * 2); // brightness, color position (both fixed for life)
    this.crowd = new Uint16Array(CELLS * CELLS);
    this.shape = 'square';
    this.tmp = new Float32Array(3);
    this.pt = new Float32Array(2);
    this.tick = 0;
    this.busy = 0; // how many grains are off their resting place
    for (let i = 0; i < max; i++) { this.look[2 * i] = 0.5 + 0.5 * Math.random(); this.look[2 * i + 1] = Math.random(); }
    this.pour('square', 0.4);
  }

  // Drops all the sand onto a clean plate from above.
  pour(shape = this.shape, from = 1.6) {
    this.shape = shape;
    for (let i = 0; i < this.max; i++) {
      let x, y;
      do { x = Math.random(); y = Math.random(); } while (!insidePlate(shape, x, y));
      this.pos[2 * i] = x; this.pos[2 * i + 1] = y;
      this.vel[2 * i] = (Math.random() - 0.5) * 0.1;
      this.vel[2 * i + 1] = (Math.random() - 0.5) * 0.1;
      this.height[i] = from * (0.15 + 0.85 * Math.random());
      this.rise[i] = 0;
      this.moving[i] = 1;
    }
    this.busy = this.count;
  }

  setCount(n) {
    const next = Math.max(MIN_GRAINS, Math.min(this.max, n | 0));
    // New grains start next to settled ones, so adding sand never blurs the figure.
    for (let i = this.count; i < next; i++) {
      const j = (Math.random() * this.count) | 0;
      keepInside(this.shape, this.pos[2 * j] + (Math.random() - 0.5) * 0.004, this.pos[2 * j + 1] + (Math.random() - 0.5) * 0.004, this.pt);
      this.pos[2 * i] = this.pt[0]; this.pos[2 * i + 1] = this.pt[1];
      this.height[i] = 0; this.rise[i] = 0; this.moving[i] = 1;
    }
    this.count = next;
  }

  // One step. waves is a list of { field, power }: every vibration in the plate right now.
  // While one note gives way to the next, the old vibration dies out as the new one builds.
  // They run at different speeds, so their energies add. shake is 0..1, dt is in seconds.
  step(waves, shake, dt) {
    // Quiet sounds still move the sand well, and the last bit of ringing fades to nothing.
    const drive = Math.pow(Math.max(0, shake), 0.35) * Math.min(1, shake / 0.08);
    const live = drive > LIFT && waves.length > 0;
    if (!live && this.busy === 0) return;
    const { pos: P, vel: V, height: H, rise: R, moving: M, crowd: C, tmp, pt, shape, count: n } = this;
    const tick = this.tick = (this.tick + 1) % 3;

    C.fill(0);
    for (let i = 0; i < n; i++) if (H[i] <= 0) C[((P[2 * i + 1] * CELLS) | 0) * CELLS + ((P[2 * i] * CELLS) | 0)]++;
    // A cell holds about this many grains before they spill sideways.
    const room = Math.max(4, n / 5500);

    // Higher notes move the plate in smaller, tighter waves, so throws are shorter too.
    let tight = 0, power = 0;
    for (const w of waves) { tight += w.power * w.field.k; power += w.power; }
    const reach = power > 0 ? Math.min(1.25, 17 / (tight / power)) : 1;
    const speed = SPEED * reach;

    let busy = 0;
    for (let i = 0; i < n; i++) {
      const ix = 2 * i, iy = ix + 1;
      if (H[i] > 0) {
        // In the air: only gravity acts.
        R[i] -= GRAVITY * dt;
        const h = H[i] + R[i] * dt;
        keepInside(shape, P[ix] + V[ix] * dt, P[iy] + V[iy] * dt, pt);
        P[ix] = pt[0]; P[iy] = pt[1];
        if (h > 0) { H[i] = h; busy++; continue; }
        H[i] = 0;
      } else if (!M[i] && (i + tick) % 3 !== 0) continue; // resting grains are checked in turns

      // Touching the plate. How hard does it shake right here, and which way is calmer?
      let x = P[ix], y = P[iy];
      let e = 0, ex = 0, ey = 0;
      if (live) {
        for (let k = 0; k < waves.length; k++) {
          const w = waves[k];
          evalField(w.field, x, y, tmp);
          const zp = tmp[0] * w.power;
          e += zp * tmp[0]; ex += zp * tmp[1]; ey += zp * tmp[2];
        }
      }
      const a = drive * Math.sqrt(e);
      const cx = (x * CELLS) | 0, cy = (y * CELLS) | 0, c = cy * CELLS + cx;
      const over = live ? C[c] - room : 0;
      if (over > 0 && Math.random() * C[c] < over) {
        // Too crowded: the pile slumps. Grains slide along the still line toward its emptier end...
        const g = 1 / (Math.sqrt(ex * ex + ey * ey) + 1e-12);
        const tx = -ey * g, ty = ex * g;
        const far = SLUMP * (0.3 + Math.random());
        const ahead = this.crowdAt(x + tx * far, y + ty * far), behind = this.crowdAt(x - tx * far, y - ty * far);
        const way = ahead === behind ? (Math.random() < 0.5 ? 1 : -1) : ahead < behind ? 1 : -1;
        if (Math.min(ahead, behind) < C[c]) { x += tx * far * way; y += ty * far * way; }
        // ...and spill a little to both sides, which gives the line its width.
        x += (Math.random() - 0.5) * 1.2 / CELLS;
        y += (Math.random() - 0.5) * 1.2 / CELLS;
      }
      if (a < LIFT) {
        // Too calm to lift the grain: it rests here.
        M[i] = 0; V[ix] = 0; V[iy] = 0; R[i] = 0;
      } else {
        const g = 1 / (Math.sqrt(ex * ex + ey * ey) + 1e-9);
        const ang = Math.random() * 6.2832;
        const flight = FLIGHT * a * (0.6 + 0.8 * Math.random());
        const v = speed * a;
        if (flight > dt) {
          V[ix] = V[ix] * CARRY + v * (Math.cos(ang) - ex * g * LEAN);
          V[iy] = V[iy] * CARRY + v * (Math.sin(ang) - ey * g * LEAN);
          R[i] = GRAVITY * flight * 0.5;
          H[i] = 1e-4;
        } else {
          // Tiny hops, several per frame: add them up.
          const jig = v * Math.sqrt(flight * dt);
          x += jig * Math.cos(ang) - v * dt * ex * g * LEAN;
          y += jig * Math.sin(ang) - v * dt * ey * g * LEAN;
          V[ix] = 0; V[iy] = 0;
        }
        M[i] = 1; busy++;
      }
      if (!(x > 0.01 && x < 0.99 && y > 0.01 && y < 0.99) || shape !== 'square') {
        keepInside(shape, x, y, pt); x = pt[0]; y = pt[1];
      }
      P[ix] = x; P[iy] = y;
    }
    this.busy = busy;
  }

  crowdAt(x, y) {
    if (!insidePlate(this.shape, x, y)) return 65535;
    return this.crowd[((y * CELLS) | 0) * CELLS + ((x * CELLS) | 0)];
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
