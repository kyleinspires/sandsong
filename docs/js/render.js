// Draws the plate and the glowing sand. WebGL first; a plain 2D canvas if WebGL is missing.

import { drawPlate } from './looks.js';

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
const VS_SAND = `
attribute vec2 pos;
attribute float bright;
uniform vec4 rect;      // plate x0, y0, size in clip units (x), size in clip units (y)
uniform float size;
varying float b;
void main(){
  b = bright;
  gl_Position = vec4(rect.x + pos.x * rect.z, rect.y - pos.y * rect.w, 0.0, 1.0);
  gl_PointSize = size;
}`;
const FS_SAND = `
precision mediump float;
uniform vec3 color;
uniform float alpha;
uniform float soft;
varying float b;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float a = alpha * b * (1.0 - smoothstep(1.0 - soft, 1.0, d));
  gl_FragColor = vec4(color * a, a);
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
    this.brightBuf = gl.createBuffer();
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
      bright: gl.getAttribLocation(this.pSand, 'bright'),
      rect: gl.getUniformLocation(this.pSand, 'rect'),
      size: gl.getUniformLocation(this.pSand, 'size'),
      color: gl.getUniformLocation(this.pSand, 'color'),
      alpha: gl.getUniformLocation(this.pSand, 'alpha'),
      soft: gl.getUniformLocation(this.pSand, 'soft'),
    };
    this.maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;
    this.brightUploaded = 0;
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
    const plate = this.plateRect().size;
    const unit = plate / 760;
    const density = Math.sqrt(30000 / Math.max(1, count));
    return {
      core: Math.max(1.4, 2.2 * unit),
      glow: Math.max(3, 7 * unit),
      coreAlpha: Math.min(1, 0.5 * density),
      glowAlpha: Math.min(0.2, 0.05 * density),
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
    gl.bindBuffer(gl.ARRAY_BUFFER, this.brightBuf);
    if (this.brightUploaded !== sand.max) {
      gl.bufferData(gl.ARRAY_BUFFER, sand.bright, gl.STATIC_DRAW);
      this.brightUploaded = sand.max;
    }
    gl.enableVertexAttribArray(L.bright);
    gl.vertexAttribPointer(L.bright, 1, gl.FLOAT, false, 0, 0);

    const r = this.plateRect();
    const k = 2 / this.px;
    gl.uniform4f(L.rect, -1 + r.x * k, 1 - r.y * k, r.size * k, r.size * k);
    const c = this.look.sand;
    gl.uniform3f(L.color, c[0], c[1], c[2]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const st = this.styleFor(n);
    gl.uniform1f(L.size, Math.min(this.maxPoint, st.glow));
    gl.uniform1f(L.alpha, st.glowAlpha);
    gl.uniform1f(L.soft, 1.0);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.uniform1f(L.size, Math.min(this.maxPoint, st.core));
    gl.uniform1f(L.alpha, st.coreAlpha);
    gl.uniform1f(L.soft, 0.5);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.disableVertexAttribArray(L.pos);
    gl.disableVertexAttribArray(L.bright);
  }

  draw2D(sand) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.bgCanvas, 0, 0);
    const r = this.plateRect();
    const c = this.look.sand;
    const st = this.styleFor(sand.count);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0},${Math.min(1, st.coreAlpha * 0.7)})`;
    const s = st.core;
    const P = sand.pos;
    for (let i = 0; i < sand.count; i++) {
      ctx.fillRect(r.x + P[2 * i] * r.size - s / 2, r.y + P[2 * i + 1] * r.size - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
