// Plate outlines: where sand may lie, and how each plate is drawn.
// All plates live in a 0..1 square with the center at (0.5, 0.5).

import { FEATURES } from './entitlements.js';

export const PLATES = [
  { id: 'square', label: 'Square', feature: null },
  { id: 'round', label: 'Round', feature: FEATURES.ROUND_PLATE },
  { id: 'hex', label: 'Hexagon', feature: FEATURES.HEX_PLATE },
];

export const HUB = 0.045; // radius of the center bolt on the round plate
const HUB2 = HUB * HUB;
const ROUND_R = 0.494;
const HEX_H = 0.5 * Math.sqrt(3) / 2; // center to flat side
const HEX_EDGE = HEX_H - 0.004;
const S3 = Math.sqrt(3) / 2;

export function insidePlate(shape, x, y) {
  const dx = x - 0.5, dy = y - 0.5;
  if (shape === 'round') {
    const r2 = dx * dx + dy * dy;
    return r2 <= ROUND_R * ROUND_R && r2 >= HUB2;
  }
  if (shape === 'hex') {
    return Math.abs(dx) <= HEX_EDGE && Math.abs(0.5 * dx + S3 * dy) <= HEX_EDGE && Math.abs(0.5 * dx - S3 * dy) <= HEX_EDGE;
  }
  return x >= 0.003 && x <= 0.997 && y >= 0.003 && y <= 0.997;
}

// Moves a point that left the plate back inside: it bounces off the rim.
export function keepInside(shape, x, y, out) {
  if (shape === 'round') {
    const dx = x - 0.5, dy = y - 0.5, r = Math.sqrt(dx * dx + dy * dy) + 1e-9;
    let k = 1;
    if (r > ROUND_R) k = Math.max(0.4, 2 * ROUND_R - r) / r;
    // A bolt holds the round plate in the middle, and sand slides off it.
    else if (r < HUB) k = (HUB + 0.002 + Math.random() * 0.004) / r;
    x = 0.5 + dx * k; y = 0.5 + dy * k;
  } else if (shape === 'hex') {
    let dx = x - 0.5, dy = y - 0.5;
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < 3; a++) {
        const nx = a === 0 ? 1 : 0.5, ny = a === 0 ? 0 : a === 1 ? S3 : -S3;
        const d = dx * nx + dy * ny;
        if (d > HEX_EDGE) { dx -= 2 * (d - HEX_EDGE) * nx; dy -= 2 * (d - HEX_EDGE) * ny; }
        else if (d < -HEX_EDGE) { dx -= 2 * (d + HEX_EDGE) * nx; dy -= 2 * (d + HEX_EDGE) * ny; }
      }
    }
    x = 0.5 + dx; y = 0.5 + dy;
  } else {
    if (x < 0.003) x = 0.006 - x; else if (x > 0.997) x = 1.994 - x;
    if (y < 0.003) y = 0.006 - y; else if (y > 0.997) y = 1.994 - y;
  }
  out[0] = x; out[1] = y;
}

// Adds the plate outline to a 2D drawing path.
export function tracePlate(ctx, x, y, size, shape, inset = 0) {
  const cx = x + size / 2, cy = y + size / 2;
  ctx.beginPath();
  if (shape === 'round') {
    ctx.arc(cx, cy, size / 2 - inset, 0, Math.PI * 2);
  } else if (shape === 'hex') {
    const R = size / 2 - inset / S3;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      if (i) ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
      else ctx.moveTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
    }
    ctx.closePath();
  } else {
    const r = size * 0.012, x0 = x + inset, y0 = y + inset, x1 = x + size - inset, y1 = y + size - inset;
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x1, y0, x1, y1, r);
    ctx.arcTo(x1, y1, x0, y1, r);
    ctx.arcTo(x0, y1, x0, y0, r);
    ctx.arcTo(x0, y0, x1, y0, r);
    ctx.closePath();
  }
}
