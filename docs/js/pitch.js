// Pitch detection with the YIN method, written for this app.
// Input: a block of audio samples. Output: the note's frequency in Hz and a clarity score (0..1).

const MIN_HZ = 60;
const MAX_HZ = 1400;
const THRESHOLD = 0.15;

let scratch = new Float32Array(0);
let half = new Float32Array(0);

// Halve the sample rate by averaging pairs. Voices sit well below the new limit,
// and this makes detection four times cheaper.
function downsample2(buf) {
  const n = buf.length >> 1;
  if (half.length !== n) half = new Float32Array(n);
  for (let i = 0; i < n; i++) half[i] = 0.5 * (buf[2 * i] + buf[2 * i + 1]);
  return half;
}

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

export function detectPitch(input, sampleRate) {
  let buf = input;
  let sr = sampleRate;
  if (sr > 30000) { buf = downsample2(input); sr = sampleRate / 2; }

  const tauMin = Math.max(2, Math.floor(sr / MAX_HZ));
  let tauMax = Math.ceil(sr / MIN_HZ);
  const N = buf.length;
  if (tauMax > N / 2) tauMax = Math.floor(N / 2);
  const W = N - tauMax;
  if (W < 32) return { freq: 0, clarity: 0 };
  if (scratch.length < tauMax + 2) scratch = new Float32Array(tauMax + 2);
  const d = scratch;

  // Difference function and its cumulative mean normalized form.
  d[0] = 1;
  let running = 0;
  let found = -1;
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const v = buf[i] - buf[i + tau];
      s += v * v;
    }
    running += s;
    d[tau] = running > 0 ? (s * tau) / running : 1;
    // Stop at the first dip under the threshold once it reaches its lowest point.
    if (found < 0 && tau > tauMin + 1 && d[tau - 1] < THRESHOLD && d[tau] >= d[tau - 1]) {
      found = tau - 1;
      break;
    }
  }

  let tau = found;
  if (tau < 0) {
    // No clear dip: take the global minimum but report low clarity.
    let best = 1e9;
    for (let t = tauMin; t <= tauMax; t++) if (d[t] < best) { best = d[t]; tau = t; }
    if (tau < 0 || best > 0.5) return { freq: 0, clarity: Math.max(0, 1 - best) };
  }
  // Refine with a parabola through the neighbours.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = d[tau - 1], b = d[tau], c = d[tau + 1];
    const den = a - 2 * b + c;
    if (den !== 0) better = tau + (0.5 * (a - c)) / den;
  }
  const freq = sr / better;
  const clarity = Math.max(0, Math.min(1, 1 - d[tau]));
  if (freq < MIN_HZ || freq > MAX_HZ) return { freq: 0, clarity: 0 };
  return { freq, clarity };
}

// Strengths of the first 8 harmonics read from a magnitude spectrum given in decibels.
export function harmonicsFromSpectrum(dbSpectrum, sampleRate, fftSize, f0, count = 8) {
  const out = new Float32Array(count);
  if (!(f0 > 0)) return out;
  const binHz = sampleRate / fftSize;
  let total = 0;
  for (let k = 1; k <= count; k++) {
    const center = Math.round((k * f0) / binHz);
    let best = -Infinity;
    for (let b = center - 2; b <= center + 2; b++) {
      if (b > 0 && b < dbSpectrum.length && dbSpectrum[b] > best) best = dbSpectrum[b];
    }
    const lin = Number.isFinite(best) ? Math.pow(10, best / 20) : 0;
    out[k - 1] = lin;
    total += lin;
  }
  if (total > 0) for (let k = 0; k < count; k++) out[k] /= total;
  return out;
}

export function noteName(freq) {
  if (!(freq > 0)) return '';
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}
