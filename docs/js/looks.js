// Color looks for the plate and sand. The first three are free.
// Extra looks go through the entitlements module so they can be locked later.

import { isUnlocked, FEATURES } from './entitlements.js';

export const LOOKS = [
  { id: 'silver', label: 'Silver', sand: [0.86, 0.9, 0.96], second: [1.0, 0.72, 0.36], bg: '#020203', plateA: '#1a1c20', plateB: '#08090b', ink: '#e9edf3', extra: false },
  { id: 'gold', label: 'Gold', sand: [1.0, 0.8, 0.4], second: [0.5, 0.85, 1.0], bg: '#020818', plateA: '#0f1f4a', plateB: '#040b22', ink: '#f6dfa6', extra: false },
  { id: 'white', label: 'White', sand: [1.0, 1.0, 1.0], second: [1.0, 0.55, 0.55], bg: '#151a20', plateA: '#2d3540', plateB: '#161b22', ink: '#ffffff', extra: false },
  { id: 'ember', label: 'Ember', sand: [1.0, 0.55, 0.25], second: [0.6, 0.8, 1.0], bg: '#0a0504', plateA: '#22140f', plateB: '#0b0605', ink: '#ffc9a6', extra: true },
  { id: 'jade', label: 'Jade', sand: [0.5, 1.0, 0.78], second: [1.0, 0.6, 0.85], bg: '#020a08', plateA: '#0e231d', plateB: '#04100c', ink: '#bff5e0', extra: true },
];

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
  ctx.beginPath();
  if (shape === 'round') ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  else {
    const r = size * 0.012;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + size, y, x + size, y + size, r);
    ctx.arcTo(x + size, y + size, x, y + size, r);
    ctx.arcTo(x, y + size, x, y, r);
    ctx.arcTo(x, y, x + size, y, r);
    ctx.closePath();
  }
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
  v.addColorStop(1, 'rgba(0,0,0,0.45)');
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
  if (shape === 'round') {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2 - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth);
  }
  ctx.restore();
}
