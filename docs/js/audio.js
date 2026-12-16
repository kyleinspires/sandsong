// Sound in and out. The microphone is read inside the browser only.
// Nothing here uploads or stores sound.

import { detectPitch, harmonicsFromSpectrum, rms } from './pitch.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.mic = null;
    this.micSource = null;
    this.timeBuf = null;
    this.freqBuf = null;
    this.tone = null;
    this.noiseFloor = -70;
    this.last = { db: -100, freq: 0, clarity: 0, harmonics: new Float32Array(8), gate: -50, voiced: false, loud: 0 };
  }

  // Must be called from a tap (iPhone rule).
  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('no-audio');
      this.ctx = new AC();
      this.recDest = this.ctx.createMediaStreamDestination ? this.ctx.createMediaStreamDestination() : null;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  get micOn() { return !!this.mic; }

  async startMic() {
    const ctx = this.ensureContext();
    if (this.mic) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const e = new Error('no-mic'); e.name = 'NotSupportedError'; throw e;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
    this.mic = stream;
    this.micSource = ctx.createMediaStreamSource(stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    this.spectrum = ctx.createAnalyser();
    this.spectrum.fftSize = 4096;
    this.spectrum.smoothingTimeConstant = 0.3;
    this.micSource.connect(this.analyser);
    this.micSource.connect(this.spectrum);
    if (this.recDest) this.micSource.connect(this.recDest);
    this.timeBuf = new Float32Array(this.analyser.fftSize);
    this.freqBuf = new Float32Array(this.spectrum.frequencyBinCount);
    this.noiseFloor = -70;
    this.calib = 0;
    this.calibSum = 0;
    this.calibN = 0;
  }

  stopMic() {
    if (!this.mic) return;
    this.mic.getTracks().forEach((t) => t.stop());
    try { this.micSource.disconnect(); } catch (e) { /* already gone */ }
    this.mic = null;
    this.micSource = null;
  }

  // Reads the latest sound and returns numbers only.
  analyze(dt) {
    const out = this.last;
    if (!this.mic || !this.analyser) { out.voiced = false; out.db = -100; out.loud = 0; return out; }
    const sr = this.ctx.sampleRate;
    if (this.analyser.getFloatTimeDomainData) this.analyser.getFloatTimeDomainData(this.timeBuf);
    else {
      const b = new Uint8Array(this.timeBuf.length);
      this.analyser.getByteTimeDomainData(b);
      for (let i = 0; i < b.length; i++) this.timeBuf[i] = (b[i] - 128) / 128;
    }
    const level = rms(this.timeBuf);
    const db = 20 * Math.log10(level + 1e-9);
    // Noise gate that learns the room. First listen for a moment to hear the room,
    // then follow quiet moments down fast and up slowly.
    if (this.calib < 0.4) {
      this.calib += dt;
      this.calibSum += db; this.calibN++;
      this.noiseFloor = Math.min(-35, this.calibSum / this.calibN);
    } else if (db < this.noiseFloor) this.noiseFloor += (db - this.noiseFloor) * Math.min(1, dt * 4);
    else this.noiseFloor += Math.min(db - this.noiseFloor, 3) * dt * 0.05;
    const gate = Math.max(-58, Math.min(-30, this.noiseFloor + 12));
    out.db = db;
    out.gate = gate;
    out.loud = Math.max(0, Math.min(1, (db - gate) / 24));
    out.voiced = false;
    out.freq = 0;
    if (db > gate) {
      const p = detectPitch(this.timeBuf, sr);
      out.clarity = p.clarity;
      if (p.freq > 0 && p.clarity > 0.8) {
        out.freq = p.freq;
        out.voiced = true;
        this.spectrum.getFloatFrequencyData(this.freqBuf);
        out.harmonics = harmonicsFromSpectrum(this.freqBuf, sr, this.spectrum.fftSize, p.freq);
      }
    }
    return out;
  }

  // ---- pure tone for Tone mode ----
  startTone(freq) {
    const ctx = this.ensureContext();
    if (this.tone) { this.setToneFreq(freq); return; }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (this.recDest) gain.connect(this.recDest);
    osc.start();
    gain.gain.setTargetAtTime(0.18, ctx.currentTime, 0.04);
    this.tone = { osc, gain };
  }
  setToneFreq(freq) {
    if (!this.tone) return;
    this.tone.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
  }
  stopTone() {
    if (!this.tone) return;
    const { osc, gain } = this.tone;
    const t = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.05);
    setTimeout(() => { try { osc.stop(); osc.disconnect(); gain.disconnect(); } catch (e) { /* done */ } }, 400);
    this.tone = null;
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
}
