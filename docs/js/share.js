// Saving and sharing files, plus the 6 second clip recorder.

export function canShareFile(file) {
  try {
    return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
  } catch (e) {
    return false;
  }
}

export async function shareFile(file, title, text) {
  await navigator.share({ files: [file], title, text });
}

export function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function safeName(text) {
  const s = (text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  return s || 'print';
}

// ---- clip recording ----

const TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function clipType() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  if (!MediaRecorder.isTypeSupported) return '';
  for (const t of TYPES) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* try next */ }
  }
  return null;
}

export function clipSupported() {
  return clipType() !== null;
}

// Records `seconds` of the given canvas plus an optional audio stream.
export function recordClip(canvas, audioStream, seconds, onTick) {
  return new Promise((resolve, reject) => {
    const type = clipType();
    if (type === null) { reject(new Error('unsupported')); return; }
    let stream;
    try {
      stream = canvas.captureStream(30);
      if (audioStream) audioStream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch (e) { reject(e); return; }
    let rec;
    try {
      rec = type ? new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4000000 }) : new MediaRecorder(stream);
    } catch (e) {
      try { rec = new MediaRecorder(stream); } catch (e2) { reject(e2); return; }
    }
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onerror = (e) => reject(e.error || new Error('record'));
    rec.onstop = () => {
      stream.getVideoTracks().forEach((t) => t.stop());
      const mime = (rec.mimeType || type || 'video/webm').split(';')[0];
      const blob = new Blob(chunks, { type: mime });
      if (!blob.size) reject(new Error('empty')); else resolve(blob);
    };
    rec.start(250);
    const start = performance.now();
    const timer = setInterval(() => {
      const left = seconds - (performance.now() - start) / 1000;
      if (onTick) onTick(Math.max(0, left));
      if (left <= 0) {
        clearInterval(timer);
        if (rec.state !== 'inactive') rec.stop();
      }
    }, 100);
  });
}
