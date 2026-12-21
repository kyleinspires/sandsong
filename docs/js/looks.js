// Color looks for the plate and sand. The first three are free.
// Extra looks go through the entitlements module so they can be locked later.

import { isUnlocked, FEATURES } from './entitlements.js';
import { tracePlate } from './plates.js';

// sand: the main grain color. second: the other voice in a Duet.
// sands: three colors for mixed sand. across: the colors run over the plate instead of being mixed.
// light: dark sand on a pale plate.
export const LOOKS = [
  { id: 'silver', label: 'Silver', sand: [0.86, 0.9, 0.96], second: [1.0, 0.72, 0.36], bg: '#020203', plateA: '#1a1c20', plateB: '#08090b', ink: '#e9edf3', extra: false },
  { id: 'gold', label: 'Gold', sand: [1.0, 0.8, 0.4], second: [0.5, 0.85, 1.0], bg: '#020818', plateA: '#0f1f4a', plateB: '#040b22', ink: '#f6dfa6', extra: false },
  { id: 'white', label: 'White', sand: [1.0, 1.0, 1.0], second: [1.0, 0.55, 0.55], bg: '#151a20', plateA: '#2d3540', plateB: '#161b22', ink: '#ffffff', extra: false },
  { id: 'ember', label: 'Ember', sand: [1.0, 0.55, 0.25], second: [0.6, 0.8, 1.0], bg: '#0a0504', plateA: '#22140f', plateB: '#0b0605', ink: '#ffc9a6', extra: true },
  { id: 'jade', label: 'Jade', sand: [0.5, 1.0, 0.78], second: [1.0, 0.6, 0.85], bg: '#020a08', plateA: '#0e231d', plateB: '#04100c', ink: '#bff5e0', extra: true },
  { id: 'rose', label: 'Rose', sand: [1.0, 0.56, 0.7], second: [0.6, 0.95, 0.9], bg: '#0b0408', plateA: '#2a121e', plateB: '#10060b', ink: '#ffd0dc', extra: true },
  { id: 'violet', label: 'Violet', sand: [0.74, 0.58, 1.0], second: [1.0, 0.85, 0.45], bg: '#06040e', plateA: '#1c1536', plateB: '#0a0716', ink: '#ded0ff', extra: true },
  { id: 'ocean', label: 'Ocean', sand: [0.36, 0.76, 1.0], second: [1.0, 0.7, 0.45], bg: '#02070d', plateA: '#0a2236', plateB: '#040d17', ink: '#bfe4ff', extra: true },
  { id: 'lime', label: 'Lime', sand: [0.78, 0.98, 0.32], second: [0.8, 0.62, 1.0], bg: '#060903', plateA: '#1a2310', plateB: '#0a0e06', ink: '#e4f9b0', extra: true },
  { id: 'desert', label: 'Desert', sand: [0.9, 0.7, 0.46], sands: [[0.98, 0.86, 0.64], [0.84, 0.6, 0.36], [0.6, 0.34, 0.2]], second: [0.5, 0.85, 0.95], bg: '#0a0705', plateA: '#2a211a', plateB: '#120d0a', ink: '#f4dcb8', extra: true },
  { id: 'sunset', label: 'Sunset', sand: [1.0, 0.55, 0.4], sands: [[1.0, 0.8, 0.32], [1.0, 0.42, 0.38], [0.68, 0.36, 0.95]], across: true, second: [0.5, 0.95, 0.95], bg: '#0a0410', plateA: '#251434', plateB: '#0d0614', ink: '#ffd2ac', extra: true },
  { id: 'aurora', label: 'Aurora', sand: [0.35, 0.95, 0.75], sands: [[0.4, 1.0, 0.5], [0.22, 0.86, 0.95], [0.62, 0.45, 1.0]], across: true, second: [1.0, 0.75, 0.5], bg: '#02060c', plateA: '#0c1d2c', plateB: '#040a12', ink: '#c4f7e4', extra: true },
  { id: 'candy', label: 'Candy', sand: [1.0, 0.62, 0.8], sands: [[1.0, 0.3, 0.58], [1.0, 0.68, 0.5], [0.72, 0.42, 1.0]], second: [0.6, 1.0, 0.6], bg: '#07060c', plateA: '#1d1a2b', plateB: '#0b0a12', ink: '#ffdbe9', extra: true },
  { id: 'ink', label: 'Black sand', sand: [0.09, 0.1, 0.13], second: [0.72, 0.16, 0.12], bg: '#17140f', plateA: '#e9e0cd', plateB: '#c2b69d', ink: '#f1e8d5', light: true, extra: true },
];

// The color of one grain. t is its color position (0..1), x and y its place on the plate.
export function grainColor(look, t, x, y) {
  if (!look.sands) return look.sand;
  const [a, b, c] = look.sands;
  let u = look.across ? 0.5 * (x + y) * 1.3 - 0.15 + (t - 0.5) * 0.22 : t;
  u = Math.max(0, Math.min(1, u)) * 2;
  const p = u < 1 ? a : b, q = u < 1 ? b : c, k = u < 1 ? u : u - 1;
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
}

// A CSS background that previews a look on its button.
export function swatch(look) {
  const c = look.sands || [look.sand, look.sand, look.sand];
  const sand = look.across || !look.sands
    ? `linear-gradient(135deg, ${rgb(c[0])}, ${rgb(c[1])}, ${rgb(c[2])})`
    : `conic-gradient(${rgb(c[0])} 0 17%, ${rgb(c[1])} 0 33%, ${rgb(c[2])} 0 50%, ${rgb(c[0])} 0 67%, ${rgb(c[1])} 0 83%, ${rgb(c[2])} 0)`;
  return { sand, plate: look.plateA };
}

export function availableLooks() {
  const extra = isUnlocked(FEATURES.EXTRA_LOOKS);
  return LOOKS.filter((l) => !l.extra || extra);
}

export function lookById(id) {
  return LOOKS.find((l) => l.id === id) || LOOKS[0];
}

export function rgb(c, a = 1) {
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
}

// Small seeded random numbers so the metal grain looks the same each time.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Draws the dark metal plate into a 2D context, inside the square (x, y, size).
export function drawPlate(ctx, x, y, size, look, shape) {
  ctx.save();
  tracePlate(ctx, x, y, size, shape);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, look.plateA);
  g.addColorStop(1, look.plateB);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, size, size);
  // Brushed metal streaks.
  const rnd = seeded(7);
  const lines = 260;
  for (let i = 0; i < lines; i++) {
    const yy = y + rnd() * size;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, yy, size, Math.max(1, size * 0.0015 * (0.5 + rnd())));
  }
  // Soft sheen.
  const sh = ctx.createRadialGradient(x + size * 0.3, y + size * 0.22, 0, x + size * 0.3, y + size * 0.22, size * 0.8);
  sh.addColorStop(0, 'rgba(255,255,255,0.07)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(x, y, size, size);
  // Dark edge.
  const v = ctx.createRadialGradient(x + size / 2, y + size / 2, size * 0.35, x + size / 2, y + size / 2, size * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, look.light ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(x, y, size, size);
  ctx.restore();
  if (shape === 'round') {
    // The bolt that holds a round plate in the middle.
    const cx = x + size / 2, cy = y + size / 2, br = size * 0.04;
    const bg = ctx.createRadialGradient(cx - br * 0.3, cy - br * 0.3, br * 0.1, cx, cy, br);
    bg.addColorStop(0, 'rgba(255,255,255,0.28)');
    bg.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = look.plateB;
    ctx.beginPath(); ctx.arc(cx, cy, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(cx, cy, br, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = Math.max(1, size * 0.003);
    ctx.stroke();
  }
  // Thin rim.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = Math.max(1, size * 0.002);
  tracePlate(ctx, x, y, size, shape, ctx.lineWidth / 2);
  ctx.stroke();
  ctx.restore();
}
