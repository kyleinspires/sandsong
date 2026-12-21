// Draws the plate and the glowing sand. WebGL first; a plain 2D canvas if WebGL is missing.

import { drawPlate, grainColor, rgb } from './looks.js';

const PLATE_INSET = 0.03; // share of the canvas left around the plate

const VS_BG = `
attribute vec2 p;
varying vec2 uv;
void main(){ uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS_BG = `
precision mediump float;
varying vec2 uv;
uniform sampler2D tex;
void main(){ gl_FragColor = texture2D(tex, uv); }`;
// Grains in the air are drawn a little higher, bigger, and brighter, with a shadow below them.
const VS_SAND = `
attribute vec2 pos;
attribute float lift;
attribute vec2 look;    // brightness, color position
uniform vec4 rect;      // plate x0, y0, size in clip units (x), size in clip units (y)
uniform float size;
uniform float shadow;   // 1 while drawing shadows
uniform vec3 colA, colB, colC;
uniform float across;   // 1 if the colors run over the plate
varying vec3 tone;
varying float fade;
void main(){
  float h = min(lift, 1.6);
  vec2 p = pos;
  if (shadow > 0.5) p += vec2(0.006, 0.008) * h;
  else p += (pos - 0.5) * 0.03 * h - vec2(0.0, 0.012) * h;
  float u = across > 0.5 ? 0.5 * (pos.x + pos.y) * 1.3 - 0.15 + (look.y - 0.5) * 0.22 : look.y;
  u = clamp(u, 0.0, 1.0) * 2.0;
  tone = (u < 1.0 ? mix(colA, colB, u) : mix(colB, colC, u - 1.0)) * look.x * (1.0 + 0.35 * h);
  fade = shadow > 0.5 ? 1.0 / (1.0 + 2.0 * h) : 1.0;
  gl_Position = vec4(rect.x + p.x * rect.z, rect.y - p.y * rect.w, 0.0, 1.0);
  if (shadow > 0.5 && lift <= 0.02) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  gl_PointSize = size * (0.75 + 0.5 * look.y) * (1.0 + (shadow > 0.5 ? 0.9 : 0.55) * h);
}`;
const FS_SAND = `
precision mediump float;
uniform float alpha;
uniform float soft;
uniform float glow;     // 1: light is added, 0: solid grains
varying vec3 tone;
varying float fade;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float a = alpha * fade * (1.0 - smoothstep(1.0 - soft, 1.0, d));
  vec3 t = glow > 0.5 ? tone : tone * (1.0 - 0.45 * (c.x + c.y)); // lit from the top left
  gl_FragColor = vec4(min(t, 1.0) * a, glow > 0.5 ? 0.0 : a);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  return p;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.look = null;
    this.shape = 'square';
    this.bgDirty = true;
    this.px = 0;
    this.gl = null;
    try {
      this.gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
    } catch (e) { this.gl = null; }
    if (this.gl) {
      try { this.initGL(); } catch (e) { console.warn('WebGL setup failed, using 2D', e); this.gl = null; }
    }
    if (!this.gl) {
      // A fresh canvas is needed: one that tried WebGL cannot give a 2D context.
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) {
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        this.canvas = fresh;
        this.ctx = fresh.getContext('2d');
      }
    }
    this.mode = this.gl ? 'webgl' : '2d';
    this.bgCanvas = document.createElement('canvas');
  }

  initGL() {
    const gl = this.gl;
    this.pBg = program(gl, VS_BG, FS_BG);
    this.pSand = program(gl, VS_SAND, FS_SAND);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.posBuf = gl.createBuffer();
    this.liftBuf = gl.createBuffer();
    this.lookBuf = gl.createBuffer();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.loc = {
      bgP: gl.getAttribLocation(this.pBg, 'p'),
      tex: gl.getUniformLocation(this.pBg, 'tex'),
      pos: gl.getAttribLocation(this.pSand, 'pos'),
      lift: gl.getAttribLocation(this.pSand, 'lift'),
      look: gl.getAttribLocation(this.pSand, 'look'),
    };
    for (const name of ['rect', 'size', 'shadow', 'colA', 'colB', 'colC', 'across', 'alpha', 'soft', 'glow']) {
      this.loc[name] = gl.getUniformLocation(this.pSand, name);
    }
    this.maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;
    this.lookUploaded = false;
  }

  resize(cssSize, dpr) {
    const px = Math.max(64, Math.round(cssSize * Math.min(2, dpr)));
    if (px !== this.px) {
      this.px = px;
      this.canvas.width = px;
      this.canvas.height = px;
      this.bgDirty = true;
    }
  }

  setLook(look) { if (look !== this.look) { this.look = look; this.bgDirty = true; } }
  setShape(shape) { if (shape !== this.shape) { this.shape = shape; this.bgDirty = true; } }

  plateRect() {
    const inset = Math.round(this.px * PLATE_INSET);
    return { x: inset, y: inset, size: this.px - 2 * inset };
  }

  buildBackground() {
    const bc = this.bgCanvas;
    bc.width = this.px; bc.height = this.px;
    const c = bc.getContext('2d');
    c.fillStyle = this.look.bg;
    c.fillRect(0, 0, this.px, this.px);
    const r = this.plateRect();
    drawPlate(c, r.x, r.y, r.size, this.look, this.shape);
    if (this.gl) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bc);
    }
    this.bgDirty = false;
  }

  // Grain sizes and brightness scale with the plate size and grain count.
  styleFor(count) {
    const unit = this.plateRect().size / 760;
    const density = Math.sqrt(30000 / Math.max(1, count));
    return {
      core: Math.max(1.6, 2.5 * unit),
      glow: Math.max(4, 11 * unit),
      coreAlpha: Math.min(1, 0.85 * density),
      glowAlpha: Math.min(0.1, 0.028 * density),
    };
  }

  draw(sand) {
    if (!this.look || !this.px) return;
    if (this.bgDirty) this.buildBackground();
    if (this.gl) this.drawGL(sand); else this.draw2D(sand);
  }

  drawGL(sand) {
    const gl = this.gl, L = this.loc;
    gl.viewport(0, 0, this.px, this.px);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pBg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(L.tex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(L.bgP);
    gl.vertexAttribPointer(L.bgP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(L.bgP);

    const n = sand.count;
    gl.useProgram(this.pSand);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sand.pos.subarray(0, n * 2), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(L.pos);
    gl.vertexAttribPointer(L.pos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.liftBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sand.height.subarray(0, n), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(L.lift);
    gl.vertexAttribPointer(L.lift, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lookBuf);
    if (!this.lookUploaded) {
      gl.bufferData(gl.ARRAY_BUFFER, sand.look, gl.STATIC_DRAW);
      this.lookUploaded = true;
    }
    gl.enableVertexAttribArray(L.look);
    gl.vertexAttribPointer(L.look, 2, gl.FLOAT, false, 0, 0);

    const r = this.plateRect();
    const k = 2 / this.px;
    gl.uniform4f(L.rect, -1 + r.x * k, 1 - r.y * k, r.size * k, r.size * k);
    const look = this.look;
    const setColors = (c) => { gl.uniform3fv(L.colA, c[0]); gl.uniform3fv(L.colB, c[1]); gl.uniform3fv(L.colC, c[2]); };
    gl.uniform1f(L.across, look.across ? 1 : 0);
    const st = this.styleFor(n);
    const pass = (size, alpha, soft, glow, shadow) => {
      gl.uniform1f(L.size, Math.min(this.maxPoint, size));
      gl.uniform1f(L.alpha, alpha);
      gl.uniform1f(L.soft, soft);
      gl.uniform1f(L.glow, glow);
      gl.uniform1f(L.shadow, shadow);
      gl.drawArrays(gl.POINTS, 0, n);
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (sand.busy > 0) {
      setColors([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
      pass(st.core * 1.5, look.light ? 0.28 : 0.6, 0.9, 0, 1);
    }
    setColors(look.sands || [look.sand, look.sand, look.sand]);
    if (!look.light) pass(st.glow, st.glowAlpha, 1.0, 1, 0);
    pass(st.core, st.coreAlpha, 0.5, 0, 0);
    gl.disableVertexAttribArray(L.pos);
    gl.disableVertexAttribArray(L.lift);
    gl.disableVertexAttribArray(L.look);
  }

  draw2D(sand) {
    const ctx = this.ctx;
    ctx.drawImage(this.bgCanvas, 0, 0);
    const r = this.plateRect();
    const st = this.styleFor(sand.count);
    const P = sand.pos, H = sand.height;
    const bins = 6; // a few shades, so the brush color changes rarely
    for (let b = 0; b < bins; b++) {
      const c = grainColor(this.look, (b + 0.5) / bins, 0.5, 0.5);
      ctx.fillStyle = rgb(c, Math.min(1, st.coreAlpha * 0.8));
      for (let i = b; i < sand.count; i += bins) {
        const h = H[i], s = st.core * (1 + 0.5 * h);
        ctx.fillRect(r.x + P[2 * i] * r.size - s / 2, r.y + (P[2 * i + 1] - 0.012 * h) * r.size - s / 2, s, s);
      }
    }
  }
}
