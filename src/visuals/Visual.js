// The pictures in the middle: lines and light bars (one shader), the spark well and the liquid. WebGL2, no libraries.
//
// Every draw gets the state s of all orbits, innermost first: ph (place on the orbit, 0 to 1, 0 is the goal), hit (time
// since the last note, 99 = never), hp (where that was), spd (rounds per second), col (RGB), fresh (indices of the
// orbits that played since the last frame) and drop (size of a drop of paint). Throws without WebGL2.
import {
  ADV,
  ADVD,
  CAUF,
  CAUV,
  CURL,
  DIV,
  DOWN,
  DROP,
  FORCE,
  GRAD,
  JAC,
  LINEF,
  LINES,
  MAX,
  POINTF,
  POINTS,
  RINGS,
  UP,
  VORT,
  VS,
  WATER,
  WAVE,
  WELLPOST,
  WET,
} from './shaders';

// Radius of the innermost orbit and the distance to the next one, as shares of the disc. Few orbits stand further apart.
const spread = (from, width, most) => ({ from, gap: (n) => Math.min(most, width / Math.max(n - 1, 1)) });
export const RINGS_AT = spread(0.2, 0.693, 0.16);
export const LIQUID_AT = spread(0.19, 0.657, 0.16);

// In the liquid the dots start all around, so they stir everywhere.
export const spoon = (ph, i, n) => ({ a: ph * 6.2831853 + i * 2.4, r: LIQUID_AT.from + i * LIQUID_AT.gap(n) });
export const wellRadius = (i, n) => 0.8 + (i * 2.3) / Math.max(n - 1, 1);
export const wellDepth = (r) => 0.38 - 1.25 / (r * 1.5 + 0.38);

export class Visual {
  constructor(canvas) {
    this.cv = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, alpha: true, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('no webgl2');
    this.quality = 1;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.quad = gl.createVertexArray();
    gl.bindVertexArray(this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.empty = gl.createVertexArray();
    this.cache = {};
    this.t = 0;
    this.dive = 0;
    this.count = 0;
  }
  prog(fs, vs = VS) {
    const key = vs + fs;
    if (this.cache[key]) return this.cache[key];
    const gl = this.gl,
      p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s), src.slice(0, 200));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name.replace('[0]', '')] = { at: gl.getUniformLocation(p, a.name), type: a.type };
    }
    return (this.cache[key] = { p, u });
  }
  use(pr, vals) {
    const gl = this.gl;
    gl.useProgram(pr.p);
    let unit = 0;
    for (const [k, v] of Object.entries(vals)) {
      const u = pr.u[k];
      if (!u) continue;
      switch (u.type) {
        case gl.FLOAT:
          v.length ? gl.uniform1fv(u.at, v) : gl.uniform1f(u.at, v);
          break;
        case gl.INT:
          gl.uniform1i(u.at, v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.at, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.at, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.at, v);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(u.at, false, v);
          break;
        case gl.SAMPLER_2D:
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v.tex);
          gl.uniform1i(u.at, unit++);
      }
    }
  }
  pass(fs, vals, to) {
    const gl = this.gl;
    this.use(this.prog(fs), vals);
    this.target(to);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  target(to) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
    gl.viewport(0, 0, to ? to.w : this.cv.width, to ? to.w : this.cv.height);
  }
  tex(w) {
    const gl = this.gl,
      tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, w, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w };
  }
  free(...a) {
    for (const x of a.flat())
      if (x) {
        this.gl.deleteTexture(x.tex);
        this.gl.deleteFramebuffer(x.fb);
      }
  }
  voices(s, DR) {
    const col = new Float32Array(MAX * 3),
      ph = new Float32Array(MAX),
      hp = new Float32Array(MAX),
      hit = new Float32Array(MAX).fill(99);
    s.col.forEach((k, i) => col.set(k, i * 3));
    ph.set(s.ph);
    hp.set(s.hp);
    hit.set(s.hit);
    return { n: s.ph.length, ph, hit, hp, col, DR };
  }

  rings(s, th, form = 0) {
    this.pass(RINGS, { ...this.voices(s, RINGS_AT.gap(Math.max(1, s.ph.length))), form, glass: th.glass ? 1 : 0, mode: th.mode, px: 2 / this.cv.width, ink: th.ink });
  }

  well(s, th) {
    const gl = this.gl,
      W = this.cv.width,
      V = this.voices(s, 0),
      t = this.t;
    if (!this.scene || this.scene.w !== W) {
      this.free(this.scene, this.mips);
      this.scene = this.tex(W);
      this.mips = [];
      for (let i = 1, w = W >> 1; i < 7 && w > 8; i++, w >>= 1) this.mips.push(this.tex(w));
    }
    // camera: looking down into the well, breathing slowly towards it
    const tilt = 0.8 + 0.07 * Math.sin(t * 0.13),
      yaw = 0.22 * Math.sin(t * 0.09),
      dist = 5.0 + 0.25 * Math.sin(t * 0.17) + 5.5 * Math.exp(-this.dive * 0.75) - 0.16 * Math.max(0, ...Array.from(s.hit, (a) => Math.exp(-a * 5))),
      at = [0, -0.78, 0];
    const eye = [Math.sin(yaw) * Math.cos(tilt) * dist, Math.sin(tilt) * dist + at[1], Math.cos(yaw) * Math.cos(tilt) * dist];
    const sub = (a, b) => a.map((x, i) => x - b[i]),
      nrm = (a) => {
        const l = Math.hypot(...a);
        return a.map((x) => x / l);
      },
      cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(eye, at)),
      x = nrm(cr([0, 1, 0], z)),
      y = cr(z, x),
      f = 1.5,
      N = 0.1,
      F = 60,
      A = (F + N) / (N - F),
      B = (2 * F * N) / (N - F);
    const vp = (this.vp = new Float32Array([
      f * x[0],
      f * y[0],
      A * z[0],
      -z[0],
      f * x[1],
      f * y[1],
      A * z[1],
      -z[1],
      f * x[2],
      f * y[2],
      A * z[2],
      -z[2],
      -f * dot(x, eye),
      -f * dot(y, eye),
      -A * dot(z, eye) + B,
      dot(z, eye),
    ]));
    this.target(this.scene);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.empty);
    const base = { ...V, vp, t, scale: W / 7.5, hot: th.hot, cold: th.cold },
      q = this.quality;
    this.use(this.prog(LINEF, LINES), base);
    gl.drawArraysInstanced(gl.LINE_STRIP, 0, 257, V.n);
    const P = this.prog(POINTF, POINTS);
    for (const [kind, per, num] of [
      [5, 1, 2600],
      [0, 1, (90000 * q) | 0],
      [4, 700, 700 * V.n],
      [1, (1500 * q) | 0, ((1500 * q) | 0) * V.n],
      [3, 700, 700 * V.n],
      [2, 1, V.n],
    ]) {
      this.use(P, { ...base, kind, per });
      gl.drawArrays(gl.POINTS, 0, num);
    }
    gl.disable(gl.BLEND);
    let src = this.scene;
    this.mips.forEach((m, i) => {
      this.pass(DOWN, { s: src, d: [0.5 / m.w, 0.5 / m.w], first: i ? 0 : 1 }, m);
      src = m;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.mips.length - 1; i > 0; i--) {
      gl.blendColor(0.62, 0.62, 0.62, 0.62);
      gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
      this.pass(UP, { s: this.mips[i], d: [1 / this.mips[i].w, 1 / this.mips[i].w] }, this.mips[i - 1]);
    }
    gl.disable(gl.BLEND);
    const cy = 0.38 - 1.25 / 0.5,
      c = [0, 1, 3].map((r) => vp[r] * 0 + vp[4 + r] * cy + vp[12 + r]);
    const core = [(c[0] / c[2]) * 0.5 + 0.5, (c[1] / c[2]) * 0.5 + 0.5];
    this.pass(WELLPOST, { s: this.scene, b: this.mips[0], core, cr: 0.034 + 0.002 * Math.sin(t * 2), t, hot: th.hot, cold: th.cold, bg: th.bg });
  }

  liquidInit(th) {
    const q = this.quality,
      S = (this.S = q < 0.7 ? 144 : 224),
      D = (this.D = q < 0.7 ? 512 : 900);
    this.free(this.v, this.pp, this.dye, this.dv, this.cu);
    this.v = [this.tex(S), this.tex(S)];
    this.pp = [this.tex(S), this.tex(S)];
    this.dv = this.tex(S);
    this.cu = this.tex(S);
    this.dye = [this.tex(D), this.tex(D)];
    const gl = this.gl;
    for (const d of this.dye) {
      this.target(d);
      gl.clearColor(...th.base, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.liqKey = th.key;
    this.srcs = [];
    this.free(this.wv, this.ca);
    this.wv = this.ca = null;
  }
  liquidStep(s, th, dt) {
    if (!this.v || this.liqKey !== th.key) this.liquidInit(th);
    const h = 1 / this.S,
      n = s.ph.length,
      sw = (a) => a.reverse(),
      V = this.v,
      f = new Float32Array(64);
    // every dot is a spoon: it drags the liquid along its orbit
    for (let i = 0; i < n; i++) {
      const { a, r } = spoon(s.ph[i], i, n),
        sp = s.spd[i] * 6.2831853 * r * 0.7 * (i % 3 === 1 ? -0.55 : 1);
      f.set([Math.sin(a) * r, Math.cos(a) * r, Math.cos(a) * sp, -Math.sin(a) * sp], i * 4);
    }
    this.pass(FORCE, { v: V[0], k: n, f, rad: 0.0034 }, V[1]);
    sw(V);
    this.pass(CURL, { v: V[0], h }, this.cu);
    this.pass(VORT, { v: V[0], c: this.cu, h, dt, e: 0.9 }, V[1]);
    sw(V);
    this.pass(ADV, { v: V[0], s: V[0], dt, keep: Math.exp(-dt * 0.9) }, V[1]);
    sw(V);
    // every note is a drop of paint: it lands, then pushes everything else aside
    const fc = new Float32Array(48),
      fd = new Float32Array(64);
    let k = 0;
    for (const i of s.fresh)
      if (k < 16) {
        const { a, r } = spoon(s.hp[i], i, n),
          c = this.count++,
          pig = c % 5 === 4 ? th.alt[c % th.alt.length] : th.pig[i % th.pig.length];
        fd.set([Math.sin(a) * r, Math.cos(a) * r, (0.085 + 0.03 * (c % 3)) * s.drop, 1], k * 4);
        fc.set(pig, k * 3);
        k++;
        this.srcs.push({ x: Math.sin(a) * r, y: Math.cos(a) * r, age: 0, w: (0.8 + 0.35 * (c % 3)) * s.drop * s.drop });
      }
    if (k) {
      this.pass(DROP, { s: this.dye[0], k, f: fd, fc, soft: th.water ? 1 : 0 }, this.dye[1]);
      sw(this.dye);
    }
    this.srcs = this.srcs.filter((q) => (q.age += dt) < 0.7).slice(-16);
    const fs = new Float32Array(64);
    this.srcs.forEach((q, i) => fs.set([q.x, q.y, 0.005, 0.046 * q.w * Math.exp(-q.age * 5)], i * 4));
    this.pass(DIV, { v: V[0], h, k: this.srcs.length, f: fs }, this.dv);
    const J = this.quality < 0.7 ? 14 : 24;
    for (let i = 0; i < J; i++) {
      this.pass(JAC, { p: this.pp[0], d: this.dv, h }, this.pp[1]);
      sw(this.pp);
    }
    this.pass(GRAD, { p: this.pp[0], v: V[0], h }, V[1]);
    sw(V);
    if (th.water) this.waves(s, n);
    this.pass(ADVD, { v: V[0], s: this.dye[0], dt, res: this.D, fade: dt * 0.006, base: th.base }, this.dye[1]);
    sw(this.dye);
  }
  waves(s, n) {
    if (!this.wv) {
      const W = 256;
      this.wv = [this.tex(W), this.tex(W)];
      this.ca = this.tex(768);
    }
    const f = new Float32Array(64),
      g = new Float32Array(64);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const { a, r } = spoon(s.ph[i], i, n);
      f.set([Math.sin(a) * r, Math.cos(a) * r, 0.0011, s.spd[i] ? -0.00006 : 0], i * 4);
    }
    for (const i of s.fresh)
      if (k < 16) {
        const { a, r } = spoon(s.hp[i], i, n);
        g.set([Math.sin(a) * r, Math.cos(a) * r, 0.003, -0.0018], k++ * 4);
      }
    for (let q = 0; q < 2; q++) {
      this.pass(WAVE, { s: this.wv[0], v: this.v[0], h: 1 / 256, k: q || !k ? n : k, f: q || !k ? f : g }, this.wv[1]);
      this.wv.reverse();
    }
  }
  caustics() {
    const gl = this.gl;
    this.use(this.prog(CAUF, CAUV), { wv: this.wv[0], vl: this.v[0], t: this.t, pix: 2 / this.ca.w });
    this.target(this.ca);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.empty);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 170 * 170 * 6, 3);
    gl.disable(gl.BLEND);
  }
  liquid(s, th) {
    if (th.water) {
      if (!this.wv) this.waves(s, 0);
      this.caustics();
      return this.pass(WATER, {
        ...this.voices(s, LIQUID_AT.gap(Math.max(1, s.ph.length))),
        s: this.dye[0],
        wv: this.wv[0],
        vl: this.v[0],
        ca: this.ca,
        h: 1 / this.D,
        t: this.t,
      });
    }
    this.pass(WET, {
      ...this.voices(s, LIQUID_AT.gap(Math.max(1, s.ph.length))),
      s: this.dye[0],
      v: this.v[0],
      pr: this.pp[0],
      h: 1 / this.D,
      px: 2 / this.cv.width,
      metal: th.metal,
      t: this.t,
      base: th.base,
      env: th.env,
      mode: th.mode,
    });
  }
}
