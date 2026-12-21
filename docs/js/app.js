// The app screen: wires the plate, the sand, the sound, and the buttons together.

import { CONFIG } from './config.js';
import { isUnlocked, FEATURES } from './entitlements.js';
import { compileField, modeCount } from './modes.js';
import { Sand, MIN_GRAINS, MAX_GRAINS } from './sand.js';
import { Renderer } from './render.js';
import { FigureTracker, figureFor } from './mapper.js';
import { availableLooks, lookById, rgb, swatch } from './looks.js';
import { PLATES } from './plates.js';
import { AudioEngine } from './audio.js';
import { noteName } from './pitch.js';
import { layersFromFrames, renderPrint, canvasToBlob } from './print.js';
import { canShareFile, shareFile, downloadFile, safeName, clipSupported, recordClip } from './share.js';

const $ = (id) => document.getElementById(id);
const canvasEl = $('plate');

// ---------- state ----------
const state = {
  mode: 'intro',
  pendingMode: 'live',
  shape: 'square',
  look: lookById('silver'),
  shake: 0,
  lastVoiced: -10,
  lastFreq: 0,
  tone: { freq: 220, octave: 3, sound: true, lastChange: -10 },
  take: null,       // active recording of numbers for Name Print or Duet
  duet: { a: null, b: null },
  lastPrint: null,  // settings to redraw the last print at any size
  clip: null,       // active clip recording
  time: 0,
  hidden: false,
};

const sand = new Sand(MAX_GRAINS);
const renderer = new Renderer(canvasEl);
const tracker = new FigureTracker('square');
let audio = null; // created lazily on first tap
let field = compileField('square', []); // the current figure
let waves = [];                         // every vibration in the plate right now

// ---------- intro sweep (silent until a tap: browsers block sound before that) ----------
const SWEEP = {
  square: [[8, 1], [10, 1], [15, 1], [3, 1], [17, 1], [9, -1], [21, 1], [12, 1]],
  round: [[14, 1], [9, 1], [18, 1], [6, 1], [23, 1], [12, 1]],
  hex: [[6, 1], [11, -1], [16, 1], [3, -1], [20, 1], [8, 1]],
};
const sweep = { i: 0, t: 0, hold: 3.4 };
function sweepFigure() {
  const list = SWEEP[state.shape];
  const [idx, sign] = list[sweep.i % list.length];
  const i = Math.min(modeCount(state.shape) - 1, idx);
  return { key: 'sweep' + i + sign, idx: i, sign, terms: [{ idx: i, sign, w: 1 }] };
}
tracker.accept(sweepFigure(), true);

// ---------- sizing ----------
function resize() {
  const rect = canvasEl.getBoundingClientRect();
  renderer.resize(rect.width || 360, window.devicePixelRatio || 1);
}
window.addEventListener('resize', resize);
renderer.setLook(state.look);
resize();

// ---------- messages ----------
let toastTimer = 0;
function toast(msg, ms = 4200) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function setStatus(msg) {
  const s = $('status');
  if (s.textContent !== msg) s.textContent = msg;
}
function overlay(msg) {
  const o = $('overlay');
  if (!msg) { o.hidden = true; return; }
  o.textContent = msg;
  o.hidden = false;
}

// ---------- audio ----------
// Sound must be started straight from a tap on iPhone, so nothing here waits before it.
function getAudio() {
  if (!audio) audio = new AudioEngine();
  return audio;
}
function describe(freq) {
  if (!(freq > 0)) return '';
  return `${noteName(freq)} · ${Math.round(freq)} Hz`;
}

async function askForMic() {
  const btn = $('btn-voice');
  btn.disabled = true;
  btn.textContent = 'Waiting for permission';
  try {
    const a = getAudio();
    a.ensureContext();
    await a.startMic();
    state.micDenied = false;
    setMode(state.pendingMode || 'live');
  } catch (err) {
    console.warn('microphone', err && err.name);
    state.micDenied = true;
    setMode('tone');
    const name = err && err.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      toast('No problem. The microphone is off, so here is Tone mode. Pick a note to shape the sand.', 7000);
    } else {
      toast('The microphone could not start on this device, so here is Tone mode. Pick a note to shape the sand.', 7000);
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Use my voice';
  }
}

// ---------- modes ----------
const MIC_MODES = new Set(['live', 'name', 'duet']);
function setMode(mode) {
  if (mode === 'duet' && !isUnlocked(FEATURES.DUET)) { toast('Duet is not available right now.'); return; }
  if (state.take) return; // finish the current take first
  let panel = mode;
  if (state.mode === 'tone' && mode !== 'tone' && audio) audio.stopTone();
  if (MIC_MODES.has(mode) && !(audio && audio.micOn)) {
    state.pendingMode = mode;
    panel = 'start';
    state.mode = 'intro';
  } else {
    state.mode = mode;
  }
  $('panel-start').hidden = panel !== 'start' && panel !== 'intro';
  $('panel-live').hidden = panel !== 'live';
  $('panel-name').hidden = panel !== 'name';
  $('panel-duet').hidden = panel !== 'duet';
  $('panel-tone').hidden = panel !== 'tone';
  document.querySelectorAll('.mode').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.mode === panel ? 'true' : 'false');
  });
  mode = panel;
  if (mode === 'start') {
    const names = { live: 'Live', name: 'Name Print', duet: 'Duet' };
    setStatus(`${names[state.pendingMode] || 'This'} uses your voice. Tap Use my voice to start.`);
  }
  if (mode === 'live') setStatus('Listening. Hum a low note, then a high one.');
  if (mode === 'name') setStatus('Type a name, tap Record, then say it.');
  if (mode === 'duet') { resetDuet(); setStatus('Two voices, one print.'); }
  if (mode === 'tone') {
    applyTone(false);
    setStatus(describe(state.tone.freq) || 'Pick a note.');
  }
}

document.querySelectorAll('.mode').forEach((b) => {
  b.addEventListener('click', () => setMode(b.dataset.mode));
});
$('btn-voice').addEventListener('click', askForMic);
$('btn-try-tone').addEventListener('click', () => setMode('tone'));

// ---------- Tone mode ----------
const SLIDER_LO = 65, SLIDER_HI = 1050;
function sliderToFreq(v) { return SLIDER_LO * Math.pow(SLIDER_HI / SLIDER_LO, v / 1000); }
function freqToSlider(f) { return Math.round((1000 * Math.log(f / SLIDER_LO)) / Math.log(SLIDER_HI / SLIDER_LO)); }
const KEYS = [['C', 0], ['D', 2], ['E', 4], ['F', 5], ['G', 7], ['A', 9], ['B', 11], ['C', 12]];
function buildKeys() {
  const wrap = $('keys');
  wrap.innerHTML = '';
  KEYS.forEach(([name, semi], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'key';
    const oct = state.tone.octave + (i === 7 ? 1 : 0);
    b.textContent = name + oct;
    b.setAttribute('aria-label', `Play ${name}${oct}`);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      const midi = 12 * (state.tone.octave + 1) + semi;
      setToneFreq(440 * Math.pow(2, (midi - 69) / 12), true);
      wrap.querySelectorAll('.key').forEach((k) => k.setAttribute('aria-pressed', k === b ? 'true' : 'false'));
    });
    wrap.appendChild(b);
  });
}
buildKeys();
$('btn-oct-down').addEventListener('click', () => { state.tone.octave = Math.max(2, state.tone.octave - 1); buildKeys(); });
$('btn-oct-up').addEventListener('click', () => { state.tone.octave = Math.min(5, state.tone.octave + 1); buildKeys(); });
$('tone-slider').addEventListener('input', (e) => {
  setToneFreq(sliderToFreq(+e.target.value), true);
  $('keys').querySelectorAll('.key').forEach((k) => k.setAttribute('aria-pressed', 'false'));
});
$('btn-sound').addEventListener('click', () => {
  state.tone.sound = !state.tone.sound;
  $('btn-sound').textContent = state.tone.sound ? 'Sound is on' : 'Sound is off';
  $('btn-sound').setAttribute('aria-pressed', state.tone.sound ? 'true' : 'false');
  applyTone(true);
});
function setToneFreq(f, fromTap) {
  state.tone.freq = f;
  state.tone.lastChange = state.time;
  $('tone-slider').value = String(freqToSlider(f));
  $('tone-slider').setAttribute('aria-valuetext', describe(f) || `${Math.round(f)} hertz`);
  setStatus(describe(f));
  applyTone(fromTap);
}
function applyTone(fromTap) {
  if (state.mode !== 'tone') return;
  if (!state.tone.sound) { if (audio) audio.stopTone(); return; }
  if (!fromTap && !(audio && audio.ctx)) return; // no sound before a tap
  try {
    getAudio().startTone(state.tone.freq);
  } catch (e) { /* no sound available: the sand still moves */ }
}

// ---------- looks and plate shape ----------
function setLook(look) {
  state.look = look;
  renderer.setLook(look);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', look.bg);
  document.documentElement.style.setProperty('--bg', look.bg);
  updatePickers();
}
function setShape(shape) {
  const plate = PLATES.find((p) => p.id === shape);
  if (plate.feature && !isUnlocked(plate.feature)) { toast('That plate is not available right now.'); return; }
  if (state.take || shape === state.shape) return;
  state.shape = shape;
  renderer.setShape(shape);
  sand.pour(shape); // a new plate gets fresh sand, poured from above
  tracker.setShape(shape);
  const fig = state.mode === 'tone' ? figureFor(state.tone.freq, null, shape) : state.lastFreq > 0 && state.mode !== 'intro' ? figureFor(state.lastFreq, null, shape) : sweepFigure();
  tracker.accept(fig, true);
  state.shake = Math.max(state.shake, 0.7);
  state.kick = 2;
  updatePickers();
}

// The Color and Plate buttons each open a small tray of choices.
let tray = '';
function buildTray(id, items, isOn, choose) {
  const wrap = $(id);
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick';
    b.dataset.id = item.id;
    const dot = document.createElement('span');
    dot.className = 'dot ' + (item.sand ? '' : 'plate-' + item.id);
    if (item.sand) {
      const s = swatch(item);
      dot.style.background = s.sand;
      dot.style.borderColor = s.plate;
    }
    b.append(dot, item.label);
    b.addEventListener('click', () => choose(item));
    wrap.appendChild(b);
  }
  return () => wrap.querySelectorAll('.pick').forEach((b) => b.setAttribute('aria-pressed', isOn(b.dataset.id) ? 'true' : 'false'));
}
const markLooks = buildTray('tray-look', availableLooks(), (id) => id === state.look.id, setLook);
const markPlates = buildTray('tray-shape', PLATES, (id) => id === state.shape, (p) => setShape(p.id));
function updatePickers() {
  markLooks(); markPlates();
  $('btn-look').textContent = `Color: ${state.look.label}`;
  $('btn-shape').textContent = `Plate: ${PLATES.find((p) => p.id === state.shape).label}`;
}
function openTray(name) {
  tray = tray === name ? '' : name;
  for (const n of ['look', 'shape']) {
    $('tray-' + n).hidden = tray !== n;
    $('btn-' + n).setAttribute('aria-expanded', tray === n ? 'true' : 'false');
  }
  if (!tray) return;
  const on = $('tray-' + tray).querySelector('[aria-pressed="true"]');
  if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}
$('btn-look').addEventListener('click', () => openTray('look'));
$('btn-shape').addEventListener('click', () => openTray('shape'));

// ---------- recording takes (numbers only, never sound) ----------
const TAKE_SECONDS = 4;
function startTake(kind, onDone) {
  if (!audio || !audio.micOn) { setMode(kind); return; }
  state.take = { kind, frames: [], t: 0, onDone, heard: 0 };
  document.querySelectorAll('.mode, .act, .pick').forEach((b) => { b.disabled = true; });
}
function takeStep(dt, a) {
  const take = state.take;
  take.t += dt;
  take.frames.push({ dt, freq: a.freq, loud: a.loud, voiced: a.voiced, harmonics: Array.from(a.harmonics) });
  if (a.voiced) take.heard += dt;
  const left = Math.max(0, TAKE_SECONDS - take.t);
  overlay(`Say it now · ${left.toFixed(1)}`);
  if (take.t >= TAKE_SECONDS) finishTake();
}
async function finishTake() {
  const take = state.take;
  state.take = null;
  overlay('');
  document.querySelectorAll('.mode, .act, .pick').forEach((b) => { b.disabled = false; });
  const layers = layersFromFrames(take.frames, state.shape);
  if (!layers.length || take.heard < 0.15) {
    toast('I did not hear a voice. Try again a little closer and a little louder.', 6000);
    take.onDone(null);
    return;
  }
  take.onDone(layers);
}

$('btn-name-rec').addEventListener('click', () => {
  if (state.take) return;
  const caption = $('name-input').value.trim() || 'My voice';
  startTake('name', (layers) => {
    if (!layers) return;
    showFigure(layers[0]);
    state.lastPrint = { kind: 'name', caption, layers: layers.map((l) => ({ ...l })), seed: (Math.random() * 1e9) | 0 };
    openPrintSheet('Your Name Print');
  });
});

function resetDuet() {
  state.duet = { a: null, b: null };
  $('btn-duet-rec').textContent = 'Record first voice';
  $('duet-hint').textContent = 'Two people take turns. Each gets 4 seconds. Your prints overlap in two colors.';
}
$('btn-duet-rec').addEventListener('click', () => {
  if (state.take) return;
  const second = !!state.duet.a && !state.duet.b;
  startTake('duet', (layers) => {
    if (!layers) return;
    showFigure(layers[0]);
    if (!second) {
      state.duet.a = layers;
      $('btn-duet-rec').textContent = 'Record second voice';
      $('duet-hint').textContent = 'Great. Now pass the phone to the second person.';
      setStatus('First voice saved. Second voice next.');
    } else {
      state.duet.b = layers;
      const a = $('duet-a').value.trim(), b = $('duet-b').value.trim();
      const caption = a && b ? `${a} + ${b}` : a || b || 'Duet';
      state.lastPrint = {
        kind: 'duet', caption, seed: (Math.random() * 1e9) | 0,
        layers: [
          ...state.duet.a.slice(0, 3).map((l) => ({ ...l, weight: l.weight * 0.5, voice: 0 })),
          ...state.duet.b.slice(0, 3).map((l) => ({ ...l, weight: l.weight * 0.5, voice: 1 })),
        ],
      };
      openPrintSheet('Your Duet print');
      resetDuet();
    }
  });
});

function showFigure(layer) {
  tracker.accept({ key: 'print' + Math.random(), idx: layer.terms[0].idx, sign: layer.terms[0].sign, terms: layer.terms }, false);
  state.shake = Math.max(state.shake, 0.6);
  state.kick = 0.8;
}

// ---------- pictures ----------
let sheetBlob = null, sheetName = '', sheetUrl = '';
async function makePrintBlob(size) {
  const p = state.lastPrint;
  const look = state.look;
  const layers = p.layers.map((l) => ({ ...l, color: l.voice === 1 ? look.second : null }));
  const c = document.createElement('canvas');
  renderPrint(c, { size, look, shape: p.shape || state.shape, layers, caption: p.caption, siteLabel: CONFIG.siteLabel, seed: p.seed });
  window.__sandsong.lastPrintCanvas = c;
  return canvasToBlob(c, 'image/png');
}
async function openPrintSheet(title) {
  state.lastPrint.shape = state.shape;
  const blob = await makePrintBlob(1080);
  showSheet(title, blob, `${safeName(state.lastPrint.caption)}-${CONFIG.name.toLowerCase()}.png`, true);
}
function snapshot() {
  const terms = tracker.terms();
  const caption = (state.mode === 'tone' && describe(state.tone.freq)) || (state.lastFreq > 0 && state.mode !== 'intro' && describe(state.lastFreq)) || CONFIG.name;
  state.lastPrint = { kind: 'snap', caption, layers: [{ terms, weight: 1 }], seed: (Math.random() * 1e9) | 0 };
  return openPrintSheet('Your picture');
}
$('btn-save').addEventListener('click', () => {
  if ((state.mode === 'name' || state.mode === 'duet') && state.lastPrint && state.lastPrint.kind === state.mode) {
    return openPrintSheet(state.mode === 'duet' ? 'Your Duet print' : 'Your Name Print');
  }
  return snapshot();
});

function showSheet(title, blob, filename, isPicture) {
  if (sheetUrl) URL.revokeObjectURL(sheetUrl);
  sheetBlob = blob; sheetName = filename;
  sheetUrl = URL.createObjectURL(blob);
  $('sheet-title').textContent = title;
  const media = $('sheet-media');
  media.innerHTML = '';
  if (isPicture) {
    const img = document.createElement('img');
    img.src = sheetUrl;
    img.alt = title;
    media.appendChild(img);
  } else {
    const v = document.createElement('video');
    v.src = sheetUrl; v.controls = true; v.playsInline = true; v.loop = true;
    v.setAttribute('aria-label', title);
    media.appendChild(v);
  }
  $('sheet-hq').hidden = !isPicture || !isUnlocked(FEATURES.PRINT_QUALITY);
  $('sheet-share').hidden = !canShareFile(new File([blob], filename, { type: blob.type }));
  $('sheet').hidden = false;
  $('sheet-close').focus();
}
function closeSheet() {
  $('sheet').hidden = true;
  const v = $('sheet-media').querySelector('video');
  if (v) v.pause();
}
$('sheet-close').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
$('sheet-share').addEventListener('click', async () => {
  const file = new File([sheetBlob], sheetName, { type: sheetBlob.type });
  try {
    await shareFile(file, CONFIG.name, `Made with ${CONFIG.name}. ${CONFIG.siteUrl}`);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    downloadFile(sheetBlob, sheetName);
  }
});
$('sheet-save').addEventListener('click', async () => {
  downloadFile(sheetBlob, sheetName);
  toast('Saved. Look in your downloads or photos.');
});
$('sheet-hq').addEventListener('click', async () => {
  if (!isUnlocked(FEATURES.PRINT_QUALITY)) { toast('Print quality is not available right now.'); return; }
  const btn = $('sheet-hq');
  btn.disabled = true;
  btn.textContent = 'Making a large picture';
  try {
    const blob = await makePrintBlob(4096);
    const name = `${safeName(state.lastPrint.caption)}-${CONFIG.name.toLowerCase()}-4096.png`;
    showSheet('Print quality picture (4096 pixels)', blob, name, true);
    $('sheet-hq').hidden = true;
    toast('Your print quality picture is ready. Tap Share or Save.');
  } catch (e) {
    toast('That picture was too large for this device. The normal one still works.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save print quality (4096 pixels)';
  }
});

// ---------- clip ----------
const CLIP_SECONDS = 6;
const clipCanvas = document.createElement('canvas');
clipCanvas.width = 720; clipCanvas.height = 720;
$('btn-clip').addEventListener('click', async () => {
  if (state.clip) return;
  if (!clipSupported()) {
    toast('Video recording does not work in this browser, so here is a picture instead.', 6000);
    snapshot();
    return;
  }
  let audioStream = null;
  try {
    if (audio && audio.ctx && audio.recDest && (audio.micOn || audio.tone)) audioStream = audio.recDest.stream;
  } catch (e) { audioStream = null; }
  state.clip = { t: 0 };
  $('btn-clip').disabled = true;
  drawClipFrame();
  try {
    const blob = await recordClip(clipCanvas, audioStream, CLIP_SECONDS, (left) => overlay(`Recording · ${left.toFixed(0)}`));
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    window.__sandsong.lastClip = { size: blob.size, type: blob.type };
    showSheet('Your clip', blob, `${CONFIG.name.toLowerCase()}-clip.${ext}`, false);
  } catch (e) {
    console.warn('clip', e);
    toast('The clip could not be recorded here, so here is a picture instead.', 6000);
    snapshot();
  } finally {
    state.clip = null;
    overlay('');
    $('btn-clip').disabled = false;
  }
});
function drawClipFrame() {
  const c = clipCanvas.getContext('2d');
  c.drawImage(renderer.canvas, 0, 0, 720, 720);
  c.font = '400 15px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  c.textAlign = 'right';
  c.fillStyle = rgb([1, 1, 1], 0.6);
  c.fillText(CONFIG.siteLabel, 705, 712);
}

// ---------- main loop ----------
let last = 0;
let raf = 0;
const perf = { frames: 0, acc: 0, fps: 60, simMs: 0, stepMs: 2, window: [], lastAdjust: 0 };

function frame(now) {
  raf = requestAnimationFrame(frame);
  let dt = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  dt = Math.min(dt, state.time < 1.5 ? 0.25 : 0.1);
  state.time += dt;

  let fig = null;
  let shakeTarget = 0;
  if (state.mode === 'intro') {
    sweep.t += dt;
    if (sweep.t > sweep.hold) { sweep.t = 0; sweep.i++; }
    fig = sweepFigure();
    shakeTarget = 0.8;
  } else if (state.mode === 'tone') {
    fig = figureFor(state.tone.freq, null, state.shape);
    const active = (audio && audio.tone) || state.time - state.tone.lastChange < 2.5;
    shakeTarget = active ? 0.75 : 0;
  } else if (audio && audio.micOn) {
    const a = audio.analyze(dt);
    if (a.voiced) {
      fig = figureFor(a.freq, a.harmonics, state.shape, tracker.sign);
      state.lastVoiced = state.time;
      state.lastFreq = a.freq;
      // Only announce when the note changes, so screen readers are not flooded.
      const note = noteName(a.freq);
      if (note !== state.lastNote && state.time - (state.noteAt || 0) > 0.4) {
        state.lastNote = note;
        state.noteAt = state.time;
        setStatus(describe(a.freq));
      }
    }
    // Only a voice shakes the plate: steady room noise does nothing.
    const recent = state.time - state.lastVoiced < 0.25;
    shakeTarget = recent ? Math.max(0.3, a.loud) : 0;
    if (state.take) takeStep(dt, a);
  }
  if (state.kick > 0) { state.kick -= dt; shakeTarget = Math.max(shakeTarget, 0.7); }

  const tau = shakeTarget > state.shake ? 0.05 : 0.35;
  state.shake += (shakeTarget - state.shake) * (1 - Math.exp(-dt / tau));
  tracker.update(fig, dt);
  waves = tracker.vibrations().map((v) => ({ field: compileField(state.shape, v.terms), power: v.gain * v.gain }));
  field = waves.length ? waves[0].field : compileField(state.shape, []);

  const t0 = performance.now();
  // Slow frames are split into short steps, so the sand keeps real time on any device.
  // On first open, settle twice as fast so a figure shows up quickly even on a slow phone.
  const simTime = state.mode === 'intro' && state.time < 1.4 ? dt * 2 : dt;
  // Never spend so long on steps that they slow the frames down further.
  const budget = state.time < 1.5 ? 40 : 7;
  const steps = Math.max(1, Math.min(Math.ceil(simTime / 0.025), Math.floor(budget / perf.stepMs)));
  const s0 = performance.now();
  for (let k = 0; k < steps; k++) sand.step(waves, state.shake, simTime / steps);
  perf.stepMs = perf.stepMs * 0.8 + Math.max(0.1, (performance.now() - s0) / steps) * 0.2;
  renderer.draw(sand);
  perf.simMs = perf.simMs * 0.9 + (performance.now() - t0) * 0.1;
  if (state.clip) drawClipFrame();
  adjustGrains(dt, now);
}

// Keeps the frame rate up by changing the grain count (never below 20,000).
function adjustGrains(dt, now) {
  perf.frames++;
  perf.acc += dt;
  if (perf.acc >= 1) {
    perf.fps = perf.frames / perf.acc;
    perf.window.push(perf.fps);
    if (perf.window.length > 3) perf.window.shift();
    perf.frames = 0; perf.acc = 0;
    if (now - perf.lastAdjust > 1500 && perf.window.length >= 2) {
      const avg = perf.window.reduce((s, v) => s + v, 0) / perf.window.length;
      if (avg < 50 && sand.count > MIN_GRAINS) {
        sand.setCount(sand.count * 0.82);
        perf.lastAdjust = now; perf.window.length = 0;
      } else if (avg > 57 && perf.simMs < 5 && sand.count < MAX_GRAINS) {
        sand.setCount(sand.count * 1.12);
        perf.lastAdjust = now; perf.window.length = 0;
      }
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
    if (audio) audio.suspend();
  } else if (!raf) {
    last = 0;
    if (audio) audio.resume();
    raf = requestAnimationFrame(frame);
  }
});

// ---------- install and offline ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// ---------- names from config ----------
document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = CONFIG.name; });
updatePickers();

// ---------- hooks for automated tests (read only, harmless) ----------
window.__sandsong = {
  get mode() { return state.mode; },
  get figureKey() { return tracker.key; },
  get figureVersion() { return tracker.version; },
  get terms() { return tracker.terms(); },
  get shake() { return state.shake; },
  get fps() { return perf.fps; },
  get simMs() { return perf.simMs; },
  get grains() { return sand.count; },
  get renderer() { return renderer.mode; },
  get busy() { return sand.busy / sand.count; },
  get shape() { return state.shape; },
  get look() { return state.look.id; },
  get lastFreq() { return state.lastFreq; },
  get taking() { return !!state.take; },
  get lastPrintInfo() {
    const p = state.lastPrint;
    return p && { kind: p.kind, caption: p.caption, layers: p.layers.map((l) => l.terms.map((t) => t.idx + (t.sign > 0 ? '+' : '-') + t.w.toFixed(2)).join(' ') + ' @' + l.weight.toFixed(2)) };
  },
  order() { return sand.order(field); },
  setGrains(n) { sand.setCount(n); perf.lastAdjust = performance.now() + 1e9; },
  setToneFreq(f) { setToneFreq(f, false); },
  lastPrintCanvas: null,
  lastClip: null,
};

raf = requestAnimationFrame(frame);
