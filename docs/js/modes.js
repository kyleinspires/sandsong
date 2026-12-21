// Standing wave shapes for a vibrating plate.
// A simulation based on the physics of vibrating plates, not an exact model of a real plate.
//
// Square plate: each shape uses two whole numbers (n, m).
//   symmetric:      cos(n pi x) cos(m pi y) + cos(m pi x) cos(n pi y)
//   antisymmetric:  cos(n pi x) cos(m pi y) - cos(m pi x) cos(n pi y)
// Round plate: J_n(a r) cos(n t), where J_n is a Bessel function.
// Hexagon plate: plane waves in three directions, added so that every side is a free edge.
//   They also use two whole numbers (a, b). One variant has six matching points, the other three.
// Sand gathers where the value is zero (the still lines).

const TAB = 2048;

// ---------- square plate ----------

const cosCache = new Map();
function cosTable(n) {
  let t = cosCache.get(n);
  if (!t) {
    const c = new Float32Array(TAB + 2);
    const d = new Float32Array(TAB + 2);
    for (let i = 0; i <= TAB + 1; i++) {
      const x = i / TAB;
      c[i] = Math.cos(n * Math.PI * x);
      d[i] = -n * Math.PI * Math.sin(n * Math.PI * x);
    }
    t = { c, d };
    cosCache.set(n, t);
  }
  return t;
}

// Mode pairs ordered by complexity (n*n + m*m), simplest first.
// Both numbers share the same evenness, which gives the classic balanced figures.
function buildSquareModes() {
  const list = [];
  for (let m = 2; m <= 18; m++) {
    for (let n = m % 2; n < m; n += 2) list.push([n, m]);
  }
  list.sort((p, q) => (p[0] ** 2 + p[1] ** 2) - (q[0] ** 2 + q[1] ** 2) || p[0] - q[0]);
  // Plain diagonal grids (n = 0 with a large m) look alike, so keep only the first two.
  return list.filter(([n, m]) => !(n === 0 && m >= 6)).slice(0, 36);
}
export const SQUARE_MODES = buildSquareModes();

// ---------- round plate ----------

// Bessel function J_n(x) by its integral form, computed with a fine trapezoid rule.
function besselJ(n, x) {
  const N = 160;
  let s = 0;
  for (let i = 0; i <= N; i++) {
    const t = (Math.PI * i) / N;
    const v = Math.cos(n * t - x * Math.sin(t));
    s += (i === 0 || i === N) ? v * 0.5 : v;
  }
  return s / N;
}
function besselJd(n, x) {
  if (n === 0) return -besselJ(1, x);
  return 0.5 * (besselJ(n - 1, x) - besselJ(n + 1, x));
}
// Zeros of J_n'(x): a free edge has no slope at the rim.
function derivZeros(n, count) {
  const out = [];
  const step = 0.02;
  let x = n === 0 ? 0.5 : Math.max(0.3, n * 0.8);
  let prev = besselJd(n, x);
  while (out.length < count && x < 60) {
    const nx = x + step;
    const v = besselJd(n, nx);
    if ((prev < 0 && v >= 0) || (prev > 0 && v <= 0)) {
      let a = x, b = nx, fa = prev;
      for (let k = 0; k < 30; k++) {
        const mid = (a + b) / 2;
        const fm = besselJd(n, mid);
        if ((fa < 0) === (fm < 0)) { a = mid; fa = fm; } else { b = mid; }
      }
      out.push((a + b) / 2);
    }
    prev = v;
    x = nx;
  }
  return out;
}

let roundModesCache = null;
export function roundModes() {
  if (roundModesCache) return roundModesCache;
  const list = [];
  for (let n = 0; n <= 9; n++) {
    const zeros = derivZeros(n, 5);
    zeros.forEach((a, k) => list.push([n, k + 1, a]));
  }
  list.sort((p, q) => p[2] - q[2]);
  // Skip (0,1): one plain ring and (1,1): one plain line.
  roundModesCache = list.filter(([n, k]) => !(n === 1 && k === 1)).slice(0, 36);
  return roundModesCache;
}
export const ROUND_COUNT = 36;

const radialCache = new Map();
function radialTable(n, alpha) {
  const key = n + ':' + alpha.toFixed(6);
  let t = radialCache.get(key);
  if (!t) {
    const R = new Float32Array(TAB + 2);
    const dR = new Float32Array(TAB + 2);
    let max = 1e-9;
    for (let i = 0; i <= TAB + 1; i++) {
      const r = Math.min(i / TAB, 1);
      R[i] = besselJ(n, alpha * r);
      max = Math.max(max, Math.abs(R[i]));
    }
    for (let i = 0; i <= TAB + 1; i++) {
      const r = Math.min(i / TAB, 1);
      R[i] /= max;
      dR[i] = (alpha * besselJd(n, alpha * r)) / max;
    }
    t = { R, dR };
    radialCache.set(key, t);
  }
  return t;
}

// ---------- hexagon plate ----------

// Whole number pairs ordered by a*a + a*b + b*b. Each pair is listed twice, once for each variant,
// so neighboring notes always give different figures.
function buildHexModes() {
  const list = [];
  for (let a = 2; a <= 8; a++) for (let b = 0; b < a; b++) list.push([a, b]);
  const q = ([a, b]) => a * a + a * b + b * b;
  list.sort((p, r) => q(p) - q(r) || p[1] - r[1]);
  return list.slice(0, 16).flatMap((m) => [m, m]);
}
export const HEX_MODES = buildHexModes();

const WAVE = 4096;
const SIN = new Float32Array(WAVE);
for (let i = 0; i < WAVE; i++) SIN[i] = Math.sin((2 * Math.PI * i) / WAVE);

const hexCache = new Map();
function hexWaves(a, b, sign) {
  const key = a + ':' + b + ':' + sign;
  let h = hexCache.get(key);
  if (h) return h;
  const S = Math.sqrt(3) / 2;
  const e = [[0, 1], [-S, -0.5], [S, -0.5]];
  const seen = new Set(), kx = [], ky = [];
  // Every order of (a + b, b, 0) over the three directions. 4/3 fits the waves to the plate.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i === j) continue;
    const x = (4 / 3) * ((a + b) * e[i][0] + b * e[j][0]);
    const y = (4 / 3) * ((a + b) * e[i][1] + b * e[j][1]);
    const id = x.toFixed(4) + ',' + y.toFixed(4);
    if (!seen.has(id)) { seen.add(id); kx.push(x); ky.push(y); }
  }
  h = { kx, ky, shift: sign > 0 ? WAVE / 4 : 0, norm: 1 / kx.length };
  if (sign < 0) {
    // Scale the three-point variant so its strongest spot is 1 too.
    let max = 1e-6;
    for (let u = 0; u < 60; u++) for (let v = 0; v < 60; v++) {
      let z = 0;
      for (let k = 0; k < kx.length; k++) z += Math.sin(2 * Math.PI * (kx[k] * u + ky[k] * v) / 60);
      max = Math.max(max, Math.abs(z));
    }
    h.norm = 1 / max;
  }
  hexCache.set(key, h);
  return h;
}

// Shapes in the same family share their symmetry, so blending them keeps the figure balanced.
export function modeFamily(shape, idx) {
  if (shape === 'round') return roundModes()[idx][0] % 2;
  if (shape === 'hex') return 0; // every blend of the same variant keeps the symmetry
  return SQUARE_MODES[idx][0] % 2;
}

export function modeCount(shape) {
  return shape === 'round' ? ROUND_COUNT : shape === 'hex' ? HEX_MODES.length : SQUARE_MODES.length;
}

// ---------- fields ----------
// A term is { idx, sign, w }: a table index, a variant (+1 or -1) and a weight.
// compileField turns terms into fast lookup data.

export function compileField(shape, terms) {
  const out = { shape, items: [], wsum: 0, k: 0 }; // k: how tightly the waves are packed
  for (const t of terms) {
    if (!(t.w > 0)) continue;
    if (shape === 'round') {
      const modes = roundModes();
      const [n, , alpha] = modes[Math.max(0, Math.min(modes.length - 1, t.idx))];
      const { R, dR } = radialTable(n, alpha);
      const phi = (t.sign < 0 && n > 0) ? Math.PI / (2 * n) : 0;
      out.items.push({ round: true, n, R, dR, cphi: Math.cos(phi), sphi: Math.sin(phi), w: t.w });
      out.k += t.w * 2 * alpha;
    } else if (shape === 'hex') {
      const [a, b] = HEX_MODES[Math.max(0, Math.min(HEX_MODES.length - 1, t.idx))];
      const h = hexWaves(a, b, t.sign < 0 ? -1 : 1);
      out.items.push({ kx: h.kx, ky: h.ky, shift: h.shift, w: t.w * h.norm });
      out.k += t.w * 2 * Math.PI * Math.hypot(h.kx[0], h.ky[0]);
    } else {
      const [n, m] = SQUARE_MODES[Math.max(0, Math.min(SQUARE_MODES.length - 1, t.idx))];
      const a = cosTable(n), b = cosTable(m);
      out.items.push({ round: false, cn: a.c, dn: a.d, cm: b.c, dm: b.d, s: t.sign < 0 ? -1 : 1, w: t.w * 0.5 });
      out.k += t.w * Math.PI * Math.hypot(n, m);
    }
    out.wsum += t.w;
  }
  if (out.wsum <= 0) out.wsum = 1;
  out.k /= out.wsum;
  return out;
}

// Fills out[0] = value (-1..1), out[1], out[2] = slope in plate units (plate is 0..1).
export function evalField(F, x, y, out) {
  let z = 0, gx = 0, gy = 0;
  const items = F.items;
  if (F.shape === 'round') {
    const dx = x - 0.5, dy = y - 0.5;
    let rho = Math.sqrt(dx * dx + dy * dy);
    if (rho < 1e-5) rho = 1e-5;
    const ct = dx / rho, st = dy / rho;
    let r = rho * 2;
    if (r > 1) r = 1;
    const i = (r * TAB + 0.5) | 0;
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      // cos(n t), sin(n t) by repeated rotation
      let c = 1, s = 0;
      for (let q = 0; q < it.n; q++) { const nc = c * ct - s * st; s = s * ct + c * st; c = nc; }
      const th = c * it.cphi - s * it.sphi;          // cos(n t + phi)
      const thd = -it.n * (s * it.cphi + c * it.sphi); // derivative in t
      const Rv = it.R[i], dRv = it.dR[i] * 2;        // d/d rho = 2 d/dr
      const w = it.w;
      z += w * Rv * th;
      const dzr = dRv * th, dzt = Rv * thd;
      gx += w * (dzr * ct - dzt * st / rho);
      gy += w * (dzr * st + dzt * ct / rho);
    }
  } else if (F.shape === 'hex') {
    const dx = (x - 0.5) * WAVE, dy = (y - 0.5) * WAVE;
    for (let k = 0; k < items.length; k++) {
      const it = items[k], kx = it.kx, ky = it.ky, w = it.w;
      for (let q = 0; q < kx.length; q++) {
        const p = Math.round(kx[q] * dx + ky[q] * dy) + it.shift;
        z += w * SIN[p & (WAVE - 1)];
        const d = w * 2 * Math.PI * SIN[(p + WAVE / 4) & (WAVE - 1)];
        gx += d * kx[q]; gy += d * ky[q];
      }
    }
  } else {
    const i = (x * TAB + 0.5) | 0;
    const j = (y * TAB + 0.5) | 0;
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      const cni = it.cn[i], cmj = it.cm[j], cmi = it.cm[i], cnj = it.cn[j], s = it.s, w = it.w;
      z += w * (cni * cmj + s * cmi * cnj);
      gx += w * (it.dn[i] * cmj + s * it.dm[i] * cnj);
      gy += w * (cni * it.dm[j] + s * cmi * it.dn[j]);
    }
  }
  const inv = 1 / F.wsum;
  out[0] = z * inv; out[1] = gx * inv; out[2] = gy * inv;
}
