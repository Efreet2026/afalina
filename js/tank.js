/* «Афалина» · живой аквариум.
   Вода, лучи света и блики на песке рисует WebGL-шейдер; растения, камни, рыбки, пузырьки и корм — canvas 2D.
   Если WebGL недоступен, под холстом остаётся CSS-градиент воды. */
(function () {
  'use strict';
  const F = window.AFISH, TAU = Math.PI * 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  function rnd(seed) { let s = Math.floor(seed) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  /* ---------- вода и свет: WebGL ---------- */

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R; uniform float T;
uniform vec3 cTop, cMid, cBot, cRay, cSand, cAir;
uniform vec4 fl; uniform vec3 fl2;
uniform float gap, rayX, rayI, caus;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float caustic(vec2 uv, float t, int it){
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p; float c = 1.0;
  for (int n = 0; n < 4; n++) {
    if (n >= it) break;
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005)));
  }
  c /= float(it);
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
void main(){
  vec2 uv = gl_FragCoord.xy / R; uv.y = 1.0 - uv.y;
  float asp = R.x / R.y, x = uv.x, y = uv.y;
  float sy = gap + 0.004 * sin(x * asp * 16.0 + T * 1.3) + 0.0025 * sin(x * asp * 37.0 - T * 2.1);
  float fy = fl.x + fl.y * sin(x * fl.z + fl.w) + fl2.x * sin(x * fl2.y + fl2.z);
  vec3 w = mix(cTop, cMid, smoothstep(0.0, 0.55, y));
  w = mix(w, cBot, smoothstep(0.5, 1.0, y));
  float pool = exp(-pow((x - rayX) * asp * 0.85, 2.0));
  w *= 0.8 + 0.34 * pool;
  vec2 d = vec2((x - rayX) * asp, y + 0.9);
  float a = atan(d.x, d.y);
  float r = pow(max(0.0, sin(a * 23.0 + T * 0.19 + sin(a * 7.0 - T * 0.11) * 1.4)), 5.0) * 0.55
          + pow(max(0.0, sin(a * 41.0 - T * 0.15 + 2.0)), 9.0) * 0.35
          + pow(max(0.0, sin(a * 13.0 + T * 0.09 + 4.0)), 3.0) * 0.4;
  r *= exp(-y * 1.9) * smoothstep(1.1, 0.15, abs(a)) * rayI;
  w += cRay * r;
  float cv = caustic(vec2(x * asp * 0.9, y * 0.9) + vec2(T * 0.01, 0.0), T * 0.35, 3);
  w += cRay * cv * 0.07 * caus * (1.0 - y * 0.8);
  vec3 col = w;
  col += cRay * exp(-max(y - sy, 0.0) * 70.0) * 0.32 * rayI;
  if (y > fy) {
    float s = clamp((y - fy) / max(1.0 - fy, 0.01), 0.0, 1.0);
    vec3 sand = cSand * mix(0.42, 1.0, smoothstep(0.0, 0.55, s)) * mix(1.0, 0.7, smoothstep(0.78, 1.0, s));
    sand *= 0.9 + 0.18 * hash(floor(gl_FragCoord.xy * 0.7));
    float cs = caustic(vec2(x * asp * 2.4, (y - fy) * 9.0 + x * 0.5), T * 0.55, 4);
    sand += cRay * cs * 0.55 * caus * (0.4 + 0.6 * pool) * smoothstep(0.0, 0.25, s);
    col = mix(col, sand, smoothstep(0.0, 0.02, y - fy));
  }
  if (y < sy) {
    vec3 air = cAir * (0.85 + 0.3 * y / max(gap, 0.001));
    col = mix(air, col, smoothstep(-0.002, 0.0, y - sy));
  }
  col += vec3(0.75, 0.97, 1.0) * exp(-abs(y - sy) * 600.0) * 0.6;
  float vx = abs(x - 0.5) * 2.0;
  col *= 1.0 - 0.32 * pow(vx, 3.0);
  col *= 1.0 - 0.18 * smoothstep(0.7, 1.0, y) * vx * vx;
  col += (hash(gl_FragCoord.xy + T) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  function makeWater(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['R', 'T', 'cTop', 'cMid', 'cBot', 'cRay', 'cSand', 'cAir', 'fl', 'fl2', 'gap', 'rayX', 'rayI', 'caus'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const w = {
      lost: false,
      look(L, narrow) {
        ['Top', 'Mid', 'Bot', 'Ray', 'Sand', 'Air'].forEach(k => gl.uniform3fv(U['c' + k], hex(L[k.toLowerCase()])));
        gl.uniform1f(U.rayI, L.rayI); gl.uniform1f(U.caus, L.caus); gl.uniform1f(U.rayX, narrow ? L.rayXn : L.rayX);
      },
      floor(f) { gl.uniform4f(U.fl, f[0], f[1], f[2], f[3]); gl.uniform3f(U.fl2, f[4], f[5], f[6]); },
      size(cw, ch, gap) { canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, cw, ch); gl.uniform2f(U.R, cw, ch); gl.uniform1f(U.gap, gap); },
      draw(t) { if (!w.lost) { gl.uniform1f(U.T, t); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); w.lost = true; canvas.parentNode.classList.remove('has-gl'); });
    return w;
  }

  /* ---------- характер рыбок ---------- */

  // sp — скорость в длинах тела в секунду, zone — где держится по высоте (0 — у поверхности, 1 — у дна)
  const BEH = {
    neon: { sp: 1.9, zone: [0.3, 0.72], ag: 2.4, curious: true },
    angel: { sp: 0.42, zone: [0.18, 0.55], ag: 0.8, curious: true },
    guppy: { sp: 1.5, zone: [0.08, 0.45], ag: 2.2, curious: true },
    cory: { sp: 1.1, zone: [1, 1], ag: 3, bottom: true },
    betta: { sp: 0.5, zone: [0.15, 0.5], ag: 1 },
    barb: { sp: 1.8, zone: [0.3, 0.7], ag: 2.4 },
    gold: { sp: 0.55, zone: [0.3, 0.7], ag: 1 },
    clown: { sp: 1, zone: [0.3, 0.7], ag: 2 }
  };
  const SIZE = { neon: 27, angel: 60, guppy: 23, cory: 36, betta: 46, barb: 34, gold: 50, clown: 40 };
  const FOOD = ['#e8742b', '#d9472f', '#f0b43c', '#8bb84a', '#c9573a', '#f08a4b'];

  /* ---------- камни, коряга, распылитель ---------- */

  function smooth(g, pts) {
    const n = pts.length;
    g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    g.closePath();
  }

  function stone(g, x, y, w, h, R, C, u) {
    g.save(); g.translate(x, y + h * 0.05); g.scale(1, 0.26);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.72);
    sh.addColorStop(0, 'rgba(0,14,12,.5)'); sh.addColorStop(1, 'rgba(0,14,12,0)');
    g.fillStyle = sh; g.beginPath(); g.arc(0, 0, w * 0.72, 0, TAU); g.fill(); g.restore();
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI, k = 0.84 + R() * 0.24; pts.push([x + Math.cos(a) * w * 0.5 * k, y + Math.sin(a) * h * k]); }
    pts.push([x + w * 0.44, y + h * 0.1], [x - w * 0.44, y + h * 0.1]);
    const gr = g.createLinearGradient(x - w * 0.4, y - h, x + w * 0.3, y + h * 0.15);
    gr.addColorStop(0, C.stone[0]); gr.addColorStop(0.5, C.stone[1]); gr.addColorStop(1, C.stone[2]);
    g.save(); g.beginPath(); smooth(g, pts); g.fillStyle = gr; g.fill(); g.clip();
    g.strokeStyle = 'rgba(15,20,18,.35)'; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const sx = x + (R() - 0.5) * w * 0.7, sy = y - h * (0.3 + R() * 0.6);
      g.lineWidth = (0.8 + R() * 1.4) * u; g.beginPath(); g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + (R() - 0.5) * w * 0.2, sy + h * 0.3, sx + (R() - 0.5) * w * 0.3, sy + h * (0.4 + R() * 0.4)); g.stroke();
    }
    g.fillStyle = C.moss;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + (R() - 0.5) * w * 0.6, y - h * (0.82 + R() * 0.2), w * (0.05 + R() * 0.07), h * 0.08, 0, 0, TAU); g.fill(); }
    g.restore();
    g.beginPath(); g.moveTo(pts[1][0], pts[1][1]);
    for (let i = 2; i < 10; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokeStyle = 'rgba(225,255,245,.18)'; g.lineWidth = 1.4 * u; g.stroke();
  }

  function wood(g, x, base, L, u, C, flip) {
    const br = [
      [17, [[0, 0], [0.05, -0.28], [0.14, -0.56], [0.24, -0.96]]],
      [9, [[0.11, -0.48], [0.25, -0.6], [0.37, -0.66]]],
      [7, [[0.17, -0.74], [0.11, -0.92], [0.05, -1.06]]],
      [11, [[0.03, -0.06], [-0.12, -0.01], [-0.24, 0.02]]],
      [6, [[0.21, -0.88], [0.33, -1], [0.4, -1.12]]],
      [5, [[0.3, -0.62], [0.36, -0.78], [0.45, -0.84]]]
    ];
    const sx = flip ? -1 : 1;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w0, p] of br) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < p.length - 1; i++) {
          const a = p[i], b = p[i + 1], k = 1 - (i / (p.length - 1)) * 0.5;
          g.beginPath();
          g.moveTo(x + a[0] * L * sx + (pass ? -1.5 * u : 0), base + a[1] * L + (pass ? -1.5 * u : 0));
          g.lineTo(x + b[0] * L * sx + (pass ? -1.5 * u : 0), base + b[1] * L + (pass ? -1.5 * u : 0));
          g.lineWidth = w0 * u * k * (pass ? 0.3 : 1);
          g.strokeStyle = pass ? C.wood[1] : C.wood[0];
          g.stroke();
        }
      }
    }
    g.fillStyle = C.moss;
    for (const [, p] of br) { const q = p[p.length - 1]; g.beginPath(); g.ellipse(x + q[0] * L * sx, base + q[1] * L, 6 * u, 3.5 * u, 0, 0, TAU); g.fill(); }
  }

  /* ---------- аквариум ---------- */

  class Tank {
    constructor(el, cfg) {
      this.el = el; this.cfg = cfg;
      this.wc = el.querySelector('.tank-water'); this.lc = el.querySelector('.tank-life');
      this.ctx = this.lc.getContext('2d');
      this.gl = makeWater(this.wc);
      if (this.gl) el.classList.add('has-gl');
      this.rng = rnd(cfg.seed || 7);
      this.fish = []; this.food = []; this.bub = []; this.rings = []; this.tips = []; this.schools = {};
      this.t = 3 + (cfg.seed || 0); this.calm = 1; this.on = false; this.seen = false; this.ptr = null;
      this.airAcc = 0; this.pearlAcc = 0;
      this.sprite = F.bubble(64);
      this.frame = this.frame.bind(this);
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(el);
      this.io = new IntersectionObserver(es => { this.seen = es[es.length - 1].isIntersecting; this.kick(); }, { rootMargin: '60px' });
      this.io.observe(el);
      document.addEventListener('visibilitychange', () => this.kick());
      el.addEventListener('click', e => {
        if (e.target.closest('a,button,input,label')) return;
        const r = el.getBoundingClientRect();
        this.feed(e.clientX - r.left, e.clientY - r.top);
      });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (this.ptr && Math.hypot(x - this.ptr.x, y - this.ptr.y) < 6) return;
        this.ptr = { x, y, at: performance.now() };
      });
      el.addEventListener('pointerleave', () => { this.ptr = null; });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.measure());
    }

    floorY(x) { const f = this.fl; const n = x / this.W; return this.H * (f[0] + f[1] * Math.sin(n * f[2] + f[3]) + f[4] * Math.sin(n * f[5] + f[6])); }
    bottomY(x, f) { const fy = this.floorY(x); return fy + (this.H - fy) * (0.16 + f.depth * 0.42); }

    resize() {
      const r = this.el.getBoundingClientRect();
      const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
      if (W === this.W && H === this.H) return;
      const first = !this.W, sx = first ? 1 : W / this.W, sy = first ? 1 : H / this.H;
      this.W = W; this.H = H;
      const d = this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.lc.width = Math.round(W * d); this.lc.height = Math.round(H * d);
      this.u = clamp(Math.min(H / 820, W / 900), 0.55, 1.15);
      this.narrow = W < 640;
      this.fl = this.narrow ? this.cfg.floorN : this.cfg.floor;
      this.gap = this.cfg.gap;
      this.surf = H * (this.gap + 0.008);
      if (this.gl) {
        const gw = Math.min(1280, Math.round(W * Math.min(d, 1.5) * 0.6)), gh = Math.max(1, Math.round(gw * H / W));
        this.gl.size(gw, gh, this.gap); this.gl.floor(this.fl); this.gl.look(this.cfg.look, this.narrow);
      }
      this.build();
      this.measure();
      if (first) this.populate();
      else for (const f of this.fish) { f.x *= sx; f.y *= sy; f.size = SIZE[f.sp] * this.u * f.k; }
      if (!this.on) this.render();
    }

    // области с текстом и кнопками — рыбки стараются их не заслонять
    measure() {
      if (!this.W) return;
      const r0 = this.el.getBoundingClientRect();
      this.avoid = [...this.el.querySelectorAll('[data-avoid]')].map(n => {
        const r = n.getBoundingClientRect();
        return { l: r.left - r0.left, t: r.top - r0.top, r: r.right - r0.left, b: r.bottom - r0.top };
      }).filter(a => a.r - a.l > 1 && a.b - a.t > 1);
    }
    inAvoid(x, y, pad) {
      for (const a of this.avoid || []) if (x > a.l - pad && x < a.r + pad && y > a.t - pad && y < a.b + pad) return a;
      return null;
    }

    build() {
      const W = this.W, H = this.H, u = this.u, R = rnd((this.cfg.seed || 7) * 31 + 5), ctx = this.ctx, C = this.cfg.colors;
      const P = this.plants = { back: [], mid: [], front: [] };
      const top = H * 0.08, fm = H * this.fl[0];
      const vg = (a, b, y0, y1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
      this.air = null;
      for (const it of this.cfg.scape) {
        if (this.narrow && it.wide) continue;
        const x = it.x * W;
        if (it.t === 'vallis') {
          const hMax = this.narrow ? Math.min(it.h[1], 0.58) : it.h[1], hMin = Math.min(it.h[0], hMax * 0.75);
          const leaves = [];
          for (let i = 0; i < it.n; i++) {
            const lx = x + (R() - 0.5) * 2 * it.spread * W;
            leaves.push({ x: lx, y: this.floorY(lx) + 3 * u, h: mix(hMin, hMax, R()) * H, w: (3.2 + R() * 3.4) * u, lean: (R() - 0.5) * 0.3, ph: R() * TAU, sp: 0.45 + R() * 0.35, dark: R() < 0.45, tip: R() < 0.35 });
          }
          P[it.layer || 'back'].push({ t: 'vallis', leaves, g1: vg(C.back[0], C.back[1], fm, top), g2: vg(C.back[2], C.back[3], fm, top) });
        } else if (it.t === 'sword' || it.t === 'crypt') {
          const front = it.t === 'crypt', cc = front ? C.front : C.mid, leaves = [];
          const by = front ? H + 10 * u : this.floorY(x) + (H - this.floorY(x)) * 0.22;
          const len = it.len * H * (this.narrow ? 0.8 : 1);
          for (let i = 0; i < it.n; i++) {
            const a = (i / (it.n - 1) - 0.5) * (front ? 1.7 : 2.1) + (R() - 0.5) * 0.25;
            leaves.push({ a, len: len * (0.62 + R() * 0.38) * (1 - Math.abs(a) * 0.22), w: front ? 0.2 + R() * 0.06 : 0.13 + R() * 0.05, ph: R() * TAU, dark: R() < 0.5, tip: !front && R() < 0.4 });
          }
          P[front ? 'front' : 'mid'].push({ t: 'sword', x, y: by, leaves, g1: vg(cc[0], cc[1], by, by - len), g2: vg(cc[2], cc[3], by, by - len), stem: C.stem, rib: front ? 'rgba(160,220,170,.18)' : C.rib });
        } else if (it.t === 'stems') {
          const stems = [];
          for (let i = 0; i < it.n; i++) { const sx = x + (R() - 0.5) * 2 * it.spread * W; stems.push({ x: sx, y: this.floorY(sx) + 2 * u, h: mix(it.h[0], it.h[1], R()) * H * (this.narrow ? 0.8 : 1), ph: R() * TAU, lean: (R() - 0.5) * 0.18 }); }
          P.back.push({ t: 'stems', stems, cols: C.stems, stem: C.stem });
        } else if (it.t === 'grass') {
          const blades = [];
          const n = Math.round(it.n * (this.narrow ? 0.55 : 1));
          for (let i = 0; i < n; i++) { const bx = mix(it.x0, it.x1, R()) * W, fy = this.floorY(bx); blades.push({ x: bx, y: fy + (H - fy) * (0.04 + R() * 0.5), h: (8 + R() * 18) * u, ph: R() * TAU, lean: (R() - 0.5) * 6 * u }); }
          P.mid.push({ t: 'grass', blades, c1: C.grass[0], c2: C.grass[1] });
        } else if (it.t === 'air') {
          const fy = this.floorY(x);
          this.air = { x, y: fy + (H - fy) * (it.d || 0.3), rate: this.cfg.airRate || 14 };
        }
      }
      this.drawStatic();
    }

    drawStatic() {
      const W = this.W, H = this.H, d = this.dpr, u = this.u, C = this.cfg.colors;
      const cv = this.stat || (this.stat = document.createElement('canvas'));
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      const g = cv.getContext('2d');
      g.setTransform(d, 0, 0, d, 0, 0);
      const R = rnd((this.cfg.seed || 7) * 7 + 3);
      for (let i = 0; i < 170; i++) {
        const x = R() * W, fy = this.floorY(x), y = fy + (H - fy) * (0.08 + R() * 0.88);
        g.fillStyle = C.peb[(R() * C.peb.length) | 0];
        g.beginPath(); g.ellipse(x, y, (1 + R() * 2.4) * u, (0.7 + R() * 1.3) * u, 0, 0, TAU); g.fill();
      }
      const items = this.cfg.scape.filter(i => (i.t === 'stone' || i.t === 'wood') && !(this.narrow && i.wide)).sort((a, b) => (a.d || 0) - (b.d || 0));
      for (const it of items) {
        const x = it.x * W, fy = this.floorY(x), y = fy + (H - fy) * (it.d || 0);
        if (it.t === 'wood') wood(g, x, y + 4 * u, it.s * H * (this.narrow ? 0.8 : 1), u, C, it.flip);
        else stone(g, x, y, it.w * Math.max(W, 700), it.h * H, R, C, u);
      }
      if (this.air) {
        const a = this.air;
        g.fillStyle = C.stone[1]; g.beginPath(); g.ellipse(a.x, a.y + 2 * u, 9 * u, 4 * u, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(a.x - 2 * u, a.y + 0.5 * u, 5 * u, 1.6 * u, 0, 0, TAU); g.fill();
      }
    }

    populate() {
      for (const [sp, n, o = {}] of this.cfg.fish) {
        const count = this.narrow ? Math.max(1, Math.round(n * (o.narrow || 0.6))) : n;
        if (o.school) { this.schools[sp] = { tx: this.W * 0.6, ty: this.H * 0.5, tt: 0 }; this.retarget(this.schools[sp], sp); }
        for (let i = 0; i < count; i++) this.fish.push(this.spawn(sp, i, o));
      }
      this.fish.sort((a, b) => a.z - b.z);
    }

    spawn(sp, i, o) {
      const R = this.rng, k = 0.85 + R() * 0.3;
      const f = {
        sp, v: o.variants ? o.variants[i % o.variants.length] : 0, k, size: SIZE[sp] * this.u * k,
        x: 0, y: 0, vx: 0, vy: 0, face: R() < 0.5 ? -1 : 1, ft: 1, ph: R() * TAU, fph: R() * TAU, pitch: 0,
        tx: 0, ty: 0, tt: 0, mouth: 0, wink: 0, winkT: 3 + R() * 9, winkA: 0, notice: 0,
        school: !!o.school, ox: 0, oy: 0, oT: 0, depth: R(), mode: 'rest', modeT: R() * 2,
        z: sp === 'cory' ? 0 : sp === 'angel' ? 3 : 1 + R()
      };
      f.ft = f.face;
      if (f.school) {
        const s = this.schools[sp];
        f.x = s.tx + (R() - 0.5) * f.size * 8; f.y = s.ty + (R() - 0.5) * f.size * 3;
      } else { this.pick(f, true); f.x = f.tx; f.y = f.ty; }
      if (BEH[sp].bottom) f.y = this.bottomY(f.x, f);
      f.vx = f.face * BEH[sp].sp * f.size * 0.4;
      return f;
    }

    zoneY(x, z, L) { const top = this.surf + L * 0.6, bot = this.floorY(x) - L * 0.7; return mix(top, bot, z); }

    pick(f, init) {
      const b = BEH[f.sp], R = Math.random, W = this.W, L = f.size;
      let x = f.x, y = f.y;
      for (let i = 0; i < 14; i++) {
        x = init ? mix(W * 0.08, W * 0.92, R()) : clamp(f.x + (R() - 0.5) * W * 0.7, W * 0.05, W * 0.95);
        y = this.zoneY(x, mix(b.zone[0], b.zone[1], R()), L);
        if (!this.inAvoid(x, y, L)) break;
        const a = this.inAvoid(x, y, L);
        if (i === 13 && a) y = Math.min(this.floorY(x) - L, a.b + L * 1.2);
      }
      f.tx = x; f.ty = y; f.tt = 3 + R() * 6;
    }

    retarget(s, sp) {
      const R = Math.random, W = this.W, L = SIZE[sp] * this.u;
      let a = null;
      for (let i = 0; i < 14; i++) {
        s.tx = mix(W * 0.15, W * 0.85, R());
        s.ty = this.zoneY(s.tx, mix(BEH[sp].zone[0], BEH[sp].zone[1], R()), L * 3);
        a = this.inAvoid(s.tx, s.ty, L * 4);
        if (!a) break;
      }
      // места не нашлось — стайка уходит под текст, ближе ко дну
      if (a) s.ty = Math.min(this.floorY(s.tx) - L * 3, a.b + L * 4);
      s.tt = 4 + R() * 5;
    }

    feed(x, y) {
      if (reduce) return;
      const u = this.u, n = 11 + ((Math.random() * 5) | 0);
      y = Math.max(y, this.surf + 6);
      for (let i = 0; i < n; i++) {
        this.food.push({ x: x + (Math.random() - 0.5) * 40 * u, y: y + (Math.random() - 0.5) * 14 * u, vx: (Math.random() - 0.5) * 16, vy: 6 + Math.random() * 10,
          r: (1.8 + Math.random() * 1.7) * u, a: Math.random() * TAU, va: (Math.random() - 0.5) * 2.4, c: FOOD[i % FOOD.length], s: Math.random() * TAU,
          gd: 0.12 + Math.random() * 0.5, k: [0.8 + Math.random() * 0.4, 0.6 + Math.random() * 0.4, 0.7 + Math.random() * 0.4, 0.6 + Math.random() * 0.5], rest: false, life: 24, eaten: false });
      }
      this.rings.push({ x, y, t: 0 });
      for (const f of this.fish) f.notice = 0.15 + Math.random() * 0.8;
      if (!this.fed) { this.fed = true; this.el.classList.add('is-fed'); }
      this.kick();
    }

    nearestFood(f) {
      if (!this.food.length || f.notice > 0) return null;
      const bottom = BEH[f.sp].bottom, reach = bottom ? 1e9 : (this.W * 0.65) ** 2;
      let best = null, bd = Infinity;
      for (const p of this.food) {
        if (p.eaten) continue;
        if (bottom ? !(p.rest || p.y > this.floorY(p.x) - 40 * this.u) : p.rest) continue;
        const dd = (p.x - f.x) ** 2 + (p.y - f.y) ** 2;
        if (dd < bd && dd < reach) { bd = dd; best = p; }
      }
      return best;
    }

    move(f, dt) {
      const b = BEH[f.sp], L = f.size, W = this.W, R = Math.random;
      let max = b.sp * L * this.calm, dx = 0, dy = 0, ux, uy;
      if (f.notice > 0) f.notice -= dt;
      const food = this.nearestFood(f);
      const sg = f.face >= 0 ? 1 : -1;
      const mx = f.x + Math.cos(f.pitch) * L * 0.5 * sg, my = f.y + Math.sin(f.pitch) * L * 0.5;

      if (food) {
        dx = food.x - mx; dy = food.y - my; max *= b.bottom ? 1.6 : 2.6;
        const dist = Math.hypot(dx, dy) || 1;
        ux = dx / dist * max; uy = dy / dist * max;
        if (dist < Math.max(4, L * 0.14)) { food.eaten = true; f.mouth = 1; f.notice = 0.25; }
      } else if (b.bottom) {
        f.modeT -= dt;
        const by = this.bottomY(f.x, f);
        if (f.mode === 'rest') {
          ux = 0; uy = (by - f.y) * 3;
          if (f.modeT <= 0) { f.mode = R() < 0.07 ? 'air' : 'move'; f.tx = clamp(f.x + (R() - 0.5) * L * 9, L, W - L); f.modeT = 2.5 + R() * 2; f.up = false; }
        } else if (f.mode === 'move') {
          dx = f.tx - f.x; ux = clamp(dx * 2, -max, max); uy = (by - f.y) * 3;
          if (Math.abs(dx) < L * 0.3 || f.modeT <= 0) { f.mode = 'rest'; f.modeT = 1 + R() * 3.5; }
        } else {
          ux = sg * max * 0.35;
          if (!f.up) { uy = -max * 2.4; if (f.y < this.surf + L * 0.7) { f.up = true; f.mouth = 1; } }
          else { uy = max * 2; if (f.y >= by - 2) { f.mode = 'rest'; f.modeT = 2 + R() * 2; } }
        }
      } else {
        if (f.school) {
          const s = this.schools[f.sp];
          f.oT -= dt;
          if (f.oT <= 0) { f.ox = (R() - 0.5) * L * 7; f.oy = (R() - 0.5) * L * 2.6; f.oT = 1.5 + R() * 3; }
          dx = s.tx + f.ox - f.x; dy = s.ty + f.oy - f.y;
        } else {
          dx = f.tx - f.x; dy = f.ty - f.y; f.tt -= dt;
          if (f.tt <= 0 || dx * dx + dy * dy < (L * 0.7) ** 2) { this.pick(f); dx = f.tx - f.x; dy = f.ty - f.y; }
        }
        if (b.curious && this.ptr && !f.school) {
          const p = this.ptr, idle = (performance.now() - p.at) / 1000, px = p.x - f.x, py = p.y - f.y, d2 = px * px + py * py;
          if (idle > 0.4 && idle < 9 && d2 < (240 * this.u) ** 2 && !this.inAvoid(p.x, p.y, 0)) {
            const k = Math.sqrt(d2) > L * 1.3 ? 1 : -0.4; dx = px * k; dy = py * k; max *= 0.7;
          }
        }
        const dist = Math.hypot(dx, dy) || 1, arrive = Math.max(0.22, Math.min(1, dist / (L * 1.6)));
        ux = dx / dist * max * arrive; uy = dy / dist * max * arrive * 0.6;
      }

      // соседи: не толкаться, стайка держит общий курс
      let ax = 0, ay = 0, cx = 0, cy = 0, n = 0;
      for (const o of this.fish) {
        if (o === f) continue;
        const ex = f.x - o.x, ey = f.y - o.y, d2 = ex * ex + ey * ey, rr = (L + o.size) * 0.42;
        if (d2 < rr * rr && d2 > 0.01) { const dd = Math.sqrt(d2); ux += ex / dd * (rr - dd) * 4; uy += ey / dd * (rr - dd) * 2.5; }
        if (f.school && o.sp === f.sp && d2 < (L * 5) ** 2) { cx += o.vx; cy += o.vy; n++; }
      }
      if (n && !food) { ux = mix(ux, cx / n, 0.35); uy = mix(uy, cy / n, 0.35); }

      // стенки, поверхность, дно
      const m = L * 0.7;
      if (f.x < m) ux += (m - f.x) * 3; else if (f.x > W - m) ux -= (f.x - W + m) * 3;
      const top = this.surf + L * 0.35, bot = this.floorY(f.x) - L * 0.45;
      if (f.y < top) uy += (top - f.y) * 4;
      if (!b.bottom && f.y > bot) uy -= (f.y - bot) * 4;

      // текст: мягко выталкивает
      if (!food) {
        const a = this.inAvoid(f.x, f.y, L * 0.5);
        if (a) {
          // текст во всю ширину (телефон) выталкивает вниз, в открытую воду, а не к стенкам
          const dl = f.x - a.l, dr = a.r - f.x, dt2 = f.y - a.t, db = a.b - f.y, wide = a.r - a.l > this.W * 0.6;
          const mn = wide ? Math.min(dt2, db) : Math.min(dl, dr, dt2, db);
          if (mn === db) uy += max * 1.6; else if (mn === dt2) uy -= max * 1.6; else if (mn === dr) ux += max * 1.6; else ux -= max * 1.6;
        }
      }

      const ag = Math.min(1, dt * b.ag * (food ? 1.8 : 1));
      f.vx += (ux - f.vx) * ag; f.vy += (uy - f.vy) * ag;
      f.x = clamp(f.x + f.vx * dt, -L, W + L); f.y = clamp(f.y + f.vy * dt, this.surf, this.H);

      // разворот: тело «сжимается», пока рыбка поворачивается к нам другим боком
      if (f.vx > max * 0.22) f.ft = 1; else if (f.vx < -max * 0.22) f.ft = -1;
      f.face += clamp(f.ft - f.face, -dt * 4.2, dt * 4.2);
      let tp = clamp(Math.atan2(f.vy, Math.abs(f.vx) + max * 0.35), -0.5, 0.5);
      if (b.bottom && f.mode === 'rest' && !food) tp = 0.15 + 0.05 * Math.sin(this.t * 7 + f.ph);
      f.pitch += (tp - f.pitch) * Math.min(1, dt * 4);

      const spec = F.species[f.sp], rel = Math.min(2.2, Math.hypot(f.vx, f.vy) / (b.sp * L));
      f.ph += dt * TAU * spec.beat * (0.3 + 0.8 * rel);
      f.fph += dt * TAU * spec.beat * 0.28;
      f.mouth = Math.max(0, f.mouth - dt * 4);
      if (f.sp === 'cory') {
        f.winkT -= dt;
        if (f.winkT <= 0) { f.winkA = 0.45; f.winkT = 6 + R() * 10; }
        if (f.winkA > 0) { f.winkA -= dt; f.wink = Math.sin(clamp(1 - f.winkA / 0.45, 0, 1) * Math.PI); } else f.wink = 0;
      }
    }

    step(dt) {
      this.t += dt;
      const u = this.u, R = Math.random;
      for (const k in this.schools) {
        const s = this.schools[k];
        s.tt -= dt;
        if (s.tt <= 0) this.retarget(s, k);
        const p = this.ptr;
        if (p && (performance.now() - p.at) / 1000 > 0.5 && !this.inAvoid(p.x, p.y, 0)) {
          const L = SIZE[k] * u;
          if (Math.hypot(p.x - s.tx, p.y - s.ty) < 320 * u) { s.tx += (p.x + L * 3 - s.tx) * dt * 0.8; s.ty += (p.y - s.ty) * dt * 0.8; }
        }
      }
      for (const f of this.fish) this.move(f, dt);

      for (const p of this.food) {
        if (p.rest) { p.life -= dt; continue; }
        p.vy += (15 * u - p.vy) * dt * 0.9;
        p.vx += Math.sin(this.t * 1.3 + p.s) * dt * 6; p.vx *= 1 - dt * 0.8;
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        const fy = this.floorY(p.x), g = fy + (this.H - fy) * p.gd;
        if (p.y >= g) { p.y = g; p.rest = true; }
      }
      if (this.food.length) this.food = this.food.filter(p => !p.eaten && p.life > 0);

      if (this.air) {
        this.airAcc += dt * this.air.rate * this.calm;
        while (this.airAcc > 1) {
          this.airAcc--;
          this.bub.push({ x: this.air.x + (R() - 0.5) * 5 * u, y: this.air.y, r: (1 + R() * 2.6) * u, vy: -(28 + R() * 26) * u, s: R() * TAU, w: 0.5 + R() * 1.5 });
        }
      }
      this.pearlAcc += dt * (this.cfg.pearl || 0);
      while (this.pearlAcc > 1) {
        this.pearlAcc--;
        if (this.tips.length) { const tp = this.tips[(R() * this.tips.length) | 0]; this.bub.push({ x: tp[0], y: tp[1], r: (0.8 + R() * 1.1) * u, vy: -(10 + R() * 8) * u, s: R() * TAU, w: 0.3 }); }
      }
      for (const p of this.bub) {
        p.vy -= dt * 16 * u; p.y += p.vy * dt;
        p.x += Math.cos(this.t * 4 + p.s) * p.w * dt * 12 * u;
        p.r += dt * 0.12 * u;
        if (p.y < this.surf + p.r) p.dead = true;
      }
      if (this.bub.length) this.bub = this.bub.filter(p => !p.dead);
      for (const r of this.rings) r.t += dt;
      if (this.rings.length) this.rings = this.rings.filter(r => r.t < 1);
    }

    /* ---------- растения ---------- */

    vallis(p, t) {
      const ctx = this.ctx, n = 9, cx = new Array(n + 1), cy = new Array(n + 1);
      for (const L of p.leaves) {
        for (let i = 0; i <= n; i++) {
          const s = i / n, sw = s * s * L.h * 0.08 * Math.sin(t * L.sp + L.ph - s * 2.2);
          cx[i] = L.x + L.lean * s * L.h + sw; cy[i] = L.y - s * L.h;
        }
        ctx.beginPath();
        const side = sgn => {
          for (let k = 0; k <= n; k++) {
            const i = sgn > 0 ? k : n - k, a = Math.max(0, i - 1), bI = Math.min(n, i + 1);
            const ddx = cx[bI] - cx[a], ddy = cy[bI] - cy[a], len = Math.hypot(ddx, ddy) || 1;
            const hw = L.w * 0.5 * (i === n ? 0.2 : 1 - (i / n) * 0.2) * sgn;
            const x = cx[i] - ddy / len * hw, y = cy[i] + ddx / len * hw;
            if (k === 0 && sgn > 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        };
        side(1); side(-1); ctx.closePath();
        ctx.fillStyle = L.dark ? p.g2 : p.g1; ctx.fill();
        if (L.tip) this.tips.push([cx[n], cy[n]]);
      }
    }

    sword(p, t) {
      const ctx = this.ctx, u = this.u;
      for (const L of p.leaves) {
        const a = L.a + 0.06 * Math.sin(t * 0.55 + L.ph), dx = Math.sin(a), dy = -Math.cos(a);
        const bx = p.x + dx * L.len * 0.28, by = p.y + dy * L.len * 0.28;
        const tx = p.x + dx * L.len, ty = p.y + dy * L.len + L.len * 0.12 * Math.abs(dx);
        ctx.strokeStyle = p.stem; ctx.lineWidth = 1.8 * u;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(bx, by); ctx.stroke();
        const w = L.len * L.w, mx = (bx + tx) / 2, my = (by + ty) / 2;
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(mx - dy * w, my + dx * w, tx, ty);
        ctx.quadraticCurveTo(mx + dy * w, my - dx * w, bx, by);
        ctx.fillStyle = L.dark ? p.g2 : p.g1; ctx.fill();
        ctx.strokeStyle = p.rib; ctx.lineWidth = 0.9 * u;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
        if (L.tip) this.tips.push([tx, ty]);
      }
    }

    stems(p, t) {
      const ctx = this.ctx, u = this.u, nc = p.cols.length;
      for (const S of p.stems) {
        const n = Math.max(5, (S.h / (8 * u)) | 0), xs = [], ys = [];
        ctx.beginPath(); ctx.moveTo(S.x, S.y);
        for (let i = 1; i <= n; i++) {
          const s = i / n, sw = s * s * S.h * 0.05 * Math.sin(t * 0.7 + S.ph - s * 1.5);
          xs.push(S.x + S.lean * s * S.h + sw); ys.push(S.y - s * S.h); ctx.lineTo(xs[i - 1], ys[i - 1]);
        }
        ctx.strokeStyle = p.stem; ctx.lineWidth = 1.4 * u; ctx.stroke();
        for (let i = 0; i < n; i++) {
          const s = (i + 1) / n, lw = (4.5 + 3 * (1 - s)) * u, lh = 2.1 * u, x = xs[i], y = ys[i];
          ctx.fillStyle = p.cols[Math.min(nc - 1, (s * nc) | 0)];
          ctx.beginPath(); ctx.ellipse(x - lw * 0.55, y, lw * 0.6, lh, -0.5, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x + lw * 0.55, y, lw * 0.6, lh, 0.5, 0, TAU); ctx.fill();
        }
      }
    }

    grass(p, t) {
      const ctx = this.ctx;
      ctx.lineCap = 'round'; ctx.lineWidth = 1.3 * this.u;
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let i = pass; i < p.blades.length; i += 2) {
          const b = p.blades[i], sw = Math.sin(t * 0.9 + b.ph) * b.h * 0.16;
          ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + sw * 0.3, b.y - b.h * 0.55, b.x + sw + b.lean, b.y - b.h);
        }
        ctx.strokeStyle = pass ? p.c2 : p.c1; ctx.stroke();
      }
    }

    plantsDraw(list, t) {
      for (const p of list) {
        if (p.t === 'vallis') this.vallis(p, t);
        else if (p.t === 'sword') this.sword(p, t);
        else if (p.t === 'stems') this.stems(p, t);
        else this.grass(p, t);
      }
    }

    render() {
      if (!this.W) return;
      const ctx = this.ctx, d = this.dpr, W = this.W, H = this.H, u = this.u, t = this.t * (reduce ? 0 : 1);
      if (this.gl) this.gl.draw(this.t);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      this.tips.length = 0;
      this.plantsDraw(this.plants.back, t);
      ctx.drawImage(this.stat, 0, 0, W, H);
      this.plantsDraw(this.plants.mid, t);
      for (const p of this.bub) ctx.drawImage(this.sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      for (const p of this.food) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.globalAlpha = p.rest ? Math.min(1, p.life / 3) : 1;
        ctx.fillStyle = p.c; ctx.beginPath();
        ctx.moveTo(p.r * p.k[0], 0); ctx.lineTo(0, p.r * p.k[1]); ctx.lineTo(-p.r * p.k[2], 0); ctx.lineTo(0, -p.r * p.k[3]);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      for (const f of this.fish) {
        const s = f.size / 100, sg = f.face >= 0 ? 1 : -1;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(sg * f.pitch);
        ctx.scale(sg * Math.max(Math.abs(f.face), 0.08) * s, s);
        F.draw(ctx, f.sp, f);
        ctx.restore();
      }
      this.plantsDraw(this.plants.front, t);
      for (const r of this.rings) {
        const k = r.t, rr = (6 + k * 46) * u;
        ctx.strokeStyle = 'rgba(225,255,255,' + (0.55 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * 0.34, 0, 0, TAU); ctx.stroke();
      }
    }

    kick() {
      const want = this.seen && !document.hidden && !reduce;
      if (want && !this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
      else if (!want) this.on = false;
    }

    frame(now) {
      if (!this.on) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.step(dt); this.render();
      requestAnimationFrame(this.frame);
    }
  }

  /* ---------- рыбка в карточке каталога ---------- */

  class Showcase {
    constructor(cv, sp, v, seed) {
      this.cv = cv; this.ctx = cv.getContext('2d'); this.sp = sp;
      this.f = { sp, v: v || 0, ph: seed * 3, fph: seed, face: 1, ft: 1, mouth: 0, wink: 0, winkA: 0, winkT: 4 + seed * 3 };
      this.seed = seed; this.tt = seed * 7; this.hover = 0; this.bub = [];
      this.sprite = F.bubble(32);
      this.leaves = [0, 1, 2].map(i => ({ x: 0.06 + i * 0.035 + seed * 0.02, h: 0.45 + ((seed * 13 + i * 7) % 10) / 30, ph: seed * 5 + i }));
      this.resize();
    }
    resize() {
      const r = this.cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      this.W = Math.max(1, r.width); this.H = Math.max(1, r.height); this.d = d;
      this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d);
      const e = F.species[this.sp].ext;
      this.s = Math.min(this.W * 0.72 / (e[1] - e[0]), this.H * 0.66 / (e[3] - e[2]));
      this.g = this.ctx.createLinearGradient(0, this.H, 0, this.H * 0.4);
      this.g.addColorStop(0, '#24603b'); this.g.addColorStop(1, '#7cc46a');
    }
    draw(dt) {
      const ctx = this.ctx, W = this.W, H = this.H, f = this.f, sp = F.species[this.sp], e = sp.ext, bottom = this.sp === 'cory';
      const speed = 0.2 + this.hover * 0.35;
      this.tt += dt * speed;
      const c = Math.cos(this.tt), sn = Math.sin(this.tt);
      f.ft = c >= 0 ? 1 : -1;
      f.face += clamp(f.ft - f.face, -dt * 3.2, dt * 3.2);
      f.ph += dt * TAU * sp.beat * (0.35 + Math.abs(c) * 0.45 + this.hover * 0.6);
      f.fph += dt * TAU * sp.beat * 0.25;
      if (bottom) {
        f.winkT -= dt;
        if (f.winkT <= 0) { f.winkA = 0.45; f.winkT = 5 + Math.random() * 7; }
        if (f.winkA > 0) { f.winkA -= dt; f.wink = Math.sin(clamp(1 - f.winkA / 0.45, 0, 1) * Math.PI); } else f.wink = 0;
      }
      const d = this.d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = this.tt * 2.2;
      for (const L of this.leaves) {
        const x0 = L.x * W, h = L.h * H, sw = Math.sin(t * 0.6 + L.ph) * h * 0.08;
        ctx.beginPath(); ctx.moveTo(x0 - 2.5, H); ctx.quadraticCurveTo(x0 - 2 + sw * 0.4, H - h * 0.55, x0 + sw, H - h);
        ctx.quadraticCurveTo(x0 + 2 + sw * 0.4, H - h * 0.55, x0 + 2.5, H); ctx.fillStyle = this.g; ctx.fill();
      }
      if (Math.random() < dt * 1.4) this.bub.push({ x: W * (0.82 + Math.random() * 0.08), y: H, r: 1 + Math.random() * 2, vy: -20 - Math.random() * 20 });
      for (const b of this.bub) { b.vy -= dt * 10; b.y += b.vy * dt; ctx.drawImage(this.sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
      this.bub = this.bub.filter(b => b.y > -4);
      const s = this.s, sg = f.face >= 0 ? 1 : -1, fc = sg * Math.max(Math.abs(f.face), 0.08);
      const cx = W / 2 + sn * W * (bottom ? 0.12 : 0.07) - (e[0] + e[1]) / 2 * s * f.face;
      const cy = (bottom ? H * 0.64 : H * 0.48) - (e[2] + e[3]) / 2 * s + Math.sin(this.tt * 2.6) * H * 0.015;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(bottom ? 0.08 + 0.04 * Math.sin(this.tt * 9) : Math.sin(this.tt * 1.3) * 0.06 * sg);
      ctx.scale(fc * s, s);
      F.draw(ctx, this.sp, f);
      ctx.restore();
    }
  }

  window.ATANK = { Tank, Showcase, reduce };
})();
