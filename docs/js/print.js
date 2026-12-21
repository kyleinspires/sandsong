// Builds finished pictures: Name Prints, Duet prints, and saved snapshots.

import { compileField, evalField } from './modes.js';
import { figureFor } from './mapper.js';
import { drawPlate, grainColor, rgb, seeded } from './looks.js';
import { insidePlate } from './plates.js';

// From the numbers recorded during a take (never the sound itself),
// find the figures the voice passed through and how long each lasted.
export function layersFromFrames(frames, shape) {
  const groups = new Map();
  let sign = 0;
  let total = 0;
  for (const f of frames) {
    if (!f.voiced) continue;
    const fig = figureFor(f.freq, f.harmonics, shape, sign);
    sign = fig.sign;
    const weight = f.dt * (0.4 + 0.6 * f.loud);
    let g = groups.get(fig.idx + ':' + fig.sign);
    if (!g) { g = { weight: 0, terms: new Map() }; groups.set(fig.idx + ':' + fig.sign, g); }
    g.weight += weight;
    // Average the blended shapes inside this group, weighted by time.
    for (const t of fig.terms) {
      const k = t.idx + ':' + t.sign;
      g.terms.set(k, { idx: t.idx, sign: t.sign, w: (g.terms.get(k)?.w || 0) + t.w * weight });
    }
    total += weight;
  }
  if (total <= 0) return [];
  let layers = [...groups.values()].map((g) => ({
    weight: g.weight / total,
    terms: [...g.terms.values()].map((t) => ({ ...t, w: t.w / g.weight })),
  }));
  layers.sort((a, b) => b.weight - a.weight);
  layers = layers.filter((l) => l.weight >= 0.08).slice(0, 4);
  const sum = layers.reduce((s, l) => s + l.weight, 0);
  layers.forEach((l) => { l.weight /= sum; });
  return layers;
}

// Places grains on the still lines of a field: start anywhere, step onto the nearest line,
// then shift a little to give the sand its texture.
function sampleLines(field, count, rnd, shape, spread, out) {
  const tmp = new Float32Array(3);
  let k = 0;
  let tries = 0;
  while (k < count && tries < count * 3) {
    tries++;
    let x = rnd(), y = rnd();
    if (!insidePlate(shape, x, y)) continue;
    let ok = false;
    for (let it = 0; it < 8; it++) {
      evalField(field, x, y, tmp);
      const g2 = tmp[1] * tmp[1] + tmp[2] * tmp[2] + 1e-6;
      let sx = (-tmp[0] * tmp[1]) / g2, sy = (-tmp[0] * tmp[2]) / g2;
      const sl = Math.sqrt(sx * sx + sy * sy);
      if (sl > 0.04) { sx *= 0.04 / sl; sy *= 0.04 / sl; }
      x += sx; y += sy;
      if (x < 0 || x > 1 || y < 0 || y > 1) break;
      if (Math.abs(tmp[0]) / Math.sqrt(g2) < 0.0008) { ok = true; break; }
    }
    if (!ok) continue;
    // Gaussian scatter around the line.
    const s = rnd() < 0.82 ? spread : spread * 3.5;
    const u = Math.max(1e-9, rnd()), v = rnd();
    const m = Math.sqrt(-2 * Math.log(u)) * s;
    x += m * Math.cos(6.2832 * v);
    y += m * Math.sin(6.2832 * v);
    if (!insidePlate(shape, x, y)) continue;
    out[2 * k] = x; out[2 * k + 1] = y;
    k++;
  }
  return k;
}

// Draws a finished square picture.
// opts: { size, look, shape, layers: [{terms, weight, color}], caption, subcaption, siteLabel, seed }
export function renderPrint(canvas, opts) {
  const S = opts.size;
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d');
  const look = opts.look;
  const rnd = seeded(opts.seed || ((Math.random() * 1e9) | 0));
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, S, S);

  const hasCaption = !!opts.caption;
  const plate = Math.round(S * (hasCaption ? 0.80 : 0.9));
  const px = Math.round((S - plate) / 2);
  const py = Math.round(hasCaption ? S * 0.045 : (S - plate) / 2);
  drawPlate(ctx, px, py, plate, look, opts.shape);

  // Grain count grows with picture size so lines stay fine and full.
  const totalGrains = Math.round(70000 * Math.pow(S / 1080, 1.4));
  const unit = plate / 860;
  const core = Math.max(1, 1.5 * unit);
  const glow = Math.max(2, 4.5 * unit);
  const buf = new Float32Array(totalGrains * 2);
  // Light sand glows on a dark plate. Dark sand simply covers a pale one.
  ctx.globalCompositeOperation = look.light ? 'source-over' : 'lighter';
  const dot = (x, y, s) => ctx.fillRect(px + x * plate - s / 2, py + y * plate - s / 2, s, s);
  const top = Math.max(...opts.layers.map((l) => l.weight), 1e-6);
  for (const layer of opts.layers) {
    if (!layer.terms.length || layer.weight <= 0) continue;
    const field = compileField(opts.shape, layer.terms);
    const want = Math.max(4000, Math.round(totalGrains * Math.sqrt(layer.weight / top) / opts.layers.length));
    const n = sampleLines(field, want, rnd, opts.shape, 0.0013, buf);
    // The figure the voice held longest is brightest; brief ones are fainter.
    const fade = 0.3 + 0.7 * (layer.weight / top);
    // Sort grains into a few color groups so the brush color changes rarely.
    const mixed = !layer.color && look.sands;
    const groups = mixed ? 24 : 1;
    const which = mixed ? new Uint8Array(n) : null;
    if (mixed) for (let i = 0; i < n; i++) which[i] = Math.min(groups - 1, (look.across ? Math.max(0, Math.min(1, 0.5 * (buf[2 * i] + buf[2 * i + 1]) + (rnd() - 0.5) * 0.17)) : rnd()) * groups);
    const colorOf = (q) => {
      if (!mixed) return layer.color || look.sand;
      const t = (q + 0.5) / groups;
      return look.across ? grainColor(look, 0.5, t, t) : grainColor(look, t, 0.5, 0.5);
    };
    // Mixed colors are laid down as solid grains, a handful at a time. Added light would wash them out.
    const speckled = mixed && !look.across;
    const batches = speckled ? 16 : 1;
    for (const [size, alpha] of [[glow, look.light ? 0.03 : 0.05], [speckled ? core * 1.25 : core, speckled ? 0.85 : look.light ? 0.6 : 0.34]]) {
      if (speckled) ctx.globalCompositeOperation = size === glow ? 'lighter' : 'source-over';
      for (let part = 0; part < batches; part++) {
        const from = Math.floor((n * part) / batches), to = Math.floor((n * (part + 1)) / batches);
        for (let q = 0; q < groups; q++) {
          ctx.fillStyle = rgb(colorOf(q), alpha * fade);
          for (let i = from; i < to; i++) if (!mixed || which[i] === q) dot(buf[2 * i], buf[2 * i + 1], size);
        }
      }
    }
    ctx.globalCompositeOperation = look.light ? 'source-over' : 'lighter';
  }
  // A few loose grains left in the busy areas.
  const loose = Math.round(totalGrains * 0.02);
  ctx.fillStyle = rgb(look.sand, look.light ? 0.5 : 0.25);
  for (let i = 0; i < loose; i++) {
    const x = rnd(), y = rnd();
    if (!insidePlate(opts.shape, x, y)) continue;
    if (i % 50 === 0 || look.across) ctx.fillStyle = rgb(grainColor(look, rnd(), x, y), look.light ? 0.5 : 0.25);
    dot(x, y, core);
  }
  ctx.globalCompositeOperation = 'source-over';

  const font = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  ctx.textBaseline = 'alphabetic';
  if (hasCaption) {
    ctx.fillStyle = look.ink;
    ctx.textAlign = 'center';
    let fs = Math.round(S * 0.058);
    ctx.font = `600 ${fs}px ${font}`;
    while (ctx.measureText(opts.caption).width > S * 0.86 && fs > S * 0.025) {
      fs -= 2;
      ctx.font = `600 ${fs}px ${font}`;
    }
    ctx.fillText(opts.caption, S / 2, py + plate + S * 0.085);
    if (opts.subcaption) {
      ctx.globalAlpha = 0.6;
      ctx.font = `400 ${Math.round(S * 0.022)}px ${font}`;
      ctx.textAlign = 'left';
      ctx.fillText(opts.subcaption, S * 0.03, S - S * 0.022);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = look.ink;
  ctx.textAlign = 'right';
  ctx.font = `400 ${Math.round(S * 0.02)}px ${font}`;
  ctx.fillText(opts.siteLabel, S - S * 0.03, S - S * 0.022);
  ctx.globalAlpha = 1;
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), type, quality);
    else {
      const data = atob(canvas.toDataURL(type).split(',')[1]);
      const arr = new Uint8Array(data.length);
      for (let i = 0; i < data.length; i++) arr[i] = data.charCodeAt(i);
      resolve(new Blob([arr], { type }));
    }
  });
}
