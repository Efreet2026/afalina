/* «Афалина» · рыбки: виды и их отрисовка на canvas.
   Рыбка рисуется сбоку, головой вправо. Длина тела от носа до хвостового стебля — 100 единиц,
   центр тела в (0, 0), ось y смотрит вниз. Точка контура: [x, y, гибкость 0…1, острый угол]. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;

  /* ---------- геометрия ---------- */

  // Сглаженный замкнутый контур (Catmull-Rom → кривые Безье)
  function shape(ctx, p) {
    const n = p.length, tx = new Array(n), ty = new Array(n);
    for (let i = 0; i < n; i++) {
      if (p[i][3]) { tx[i] = 0; ty[i] = 0; continue; }
      const a = p[(i - 1 + n) % n], b = p[(i + 1) % n];
      tx[i] = (b[0] - a[0]) / 6; ty[i] = (b[1] - a[1]) / 6;
    }
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      ctx.bezierCurveTo(p[i][0] + tx[i], p[i][1] + ty[i], p[j][0] - tx[j], p[j][1] - ty[j], p[j][0], p[j][1]);
    }
    ctx.closePath();
  }

  // Волна по плавнику: чем гибче точка, тем сильнее её качает
  function wave(p, ph, ay, ax, k) {
    return p.map(q => {
      const f = q[2] || 0;
      if (!f) return q;
      const w = ph - f * k;
      return [q[0] + f * ax * Math.cos(w), q[1] + f * ay * Math.sin(w), f, q[3]];
    });
  }

  // Взмах хвоста: при боковом движении хвост сбоку то укорачивается, то раскрывается
  function tailMove(p, ph, piv, amp) {
    const s = 0.84 + 0.16 * Math.cos(ph), sk = 0.05 * Math.sin(ph);
    return p.map(q => {
      const f = q[2] || 0, dx = q[0] - piv[0];
      return [piv[0] + dx * s, q[1] + dx * sk + f * amp * Math.sin(ph - f * 1.7), f, q[3]];
    });
  }

  // Поворот плавника вокруг основания (грудные плавники «гребут»)
  function flap(p, a) {
    const px = p[0][0], py = p[0][1];
    return p.map(q => {
      const f = q[2] || 0, an = a * f, c = Math.cos(an), s = Math.sin(an), dx = q[0] - px, dy = q[1] - py;
      return [px + dx * c - dy * s, py + dx * s + dy * c, f, q[3]];
    });
  }

  function fill(ctx, p, style, edge, lw) {
    ctx.beginPath(); shape(ctx, p);
    ctx.fillStyle = style; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw || 0.8; ctx.stroke(); }
  }

  // Лучи плавника: из середины основания к гибким точкам края
  function rays(ctx, p, style, lw) {
    let cx = 0, cy = 0, n = 0;
    for (const q of p) if (!(q[2] || 0)) { cx += q[0]; cy += q[1]; n++; }
    if (!n) return;
    cx /= n; cy /= n;
    ctx.beginPath();
    for (const q of p) {
      if ((q[2] || 0) < 0.45) continue;
      ctx.moveTo(cx, cy); ctx.lineTo(cx + (q[0] - cx) * 0.96, cy + (q[1] - cy) * 0.96);
    }
    ctx.strokeStyle = style; ctx.lineWidth = lw || 0.7; ctx.stroke();
  }

  const lin = (ctx, x0, y0, x1, y1, st) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); st.forEach(s => g.addColorStop(s[0], s[1])); return g; };
  const rad = (ctx, x, y, r, st) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); st.forEach(s => g.addColorStop(s[0], s[1])); return g; };

  // Детерминированный «случай» для пятнышек
  function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  /* ---------- виды ---------- */

  const R = seeded(424242);
  const coryDots = Array.from({ length: 22 }, () => [44 - R() * 92, -24 + R() * 30, 1.4 + R() * 2.6, 1 + R() * 1.6, R() * 3]);
  const tailDots = Array.from({ length: 14 }, () => { const x = -62 - R() * 74, s = (x + 50) / -92; return [x, (R() - 0.5) * 70 * s, Math.min(1, s * 1.1), 1.6 + R() * 2.4]; });

  const S = {
    neon: {
      h: 13.5, eye: [35, -2.5, 6.2], mouth: 0.5, piv: [-50, 0], beat: 4.2, tailAmp: 2, ext: [-72, 52, -24, 21],
      body: [[50, 0], [46, -5], [36, -10], [20, -13], [4, -13.5], [-14, -12], [-30, -9], [-44, -6.5], [-50, -5.5, 0, 1],
        [-50, 5.5, 0, 1], [-42, 7], [-28, 9.5], [-10, 12.5], [8, 13], [24, 11.5], [37, 8], [46, 4]],
      tail: [[-49, -5.5, 0], [-58, -9, 0.5], [-70, -15, 1, 1], [-66, -7, 0.8], [-61, 0, 0.6, 1], [-66, 7, 0.8], [-70, 15, 1, 1], [-58, 9, 0.5], [-49, 5.5, 0]],
      back: [
        ['dorsal', [[0, -12.6, 0], [-6, -21.5, 0.9, 1], [-14, -20, 1], [-20, -11.2, 0]], 1.2],
        ['adip', [[-35, -8, 0], [-39, -12.5, 0.7, 1], [-43, -7, 0]], 0.6],
        ['anal', [[4, 10, 0], [-2, 19.5, 0.8, 1], [-33, 14.5, 1], [-38, 6, 0]], 1.2]
      ],
      pect: [[30, 4, 0], [22, 9.5, 0.8], [16, 7, 1], [24, 2, 0.2]],
      front: [['ventral', [[10, 11, 0], [4, 17.5, 1, 1], [0, 12, 0]], 0.8]],
      look(ctx) {
        return {
          body: lin(ctx, 0, -13, 0, 13, [[0, '#53604a'], [0.36, '#7d8d73'], [0.6, '#cdd9d2'], [1, '#eef3ef']]),
          red: lin(ctx, 16, 0, -50, 0, [[0, 'rgba(230,40,60,0)'], [0.2, 'rgba(234,46,64,.94)'], [1, '#c3173a']]),
          stripe: lin(ctx, 36, 0, -40, 0, [[0, '#8afcff'], [0.35, '#33d8ff'], [0.75, '#1f9dff'], [1, '#3d6cff']]),
          fin: 'rgba(225,245,250,.2)', finEdge: 'rgba(255,255,255,.3)', iris: '#a8c6d3'
        };
      },
      paint(ctx, c) {
        ctx.fillStyle = c.red; ctx.fillRect(-55, 1.4, 72, 16);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(35, -3.2); ctx.quadraticCurveTo(0, -5.8, -40, -3.6);
        ctx.strokeStyle = 'rgba(70,205,255,.38)'; ctx.lineWidth = 9; ctx.stroke(); // свечение полосы, чтобы она читалась и у маленькой рыбки
        ctx.strokeStyle = c.stripe; ctx.lineWidth = 5.8; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(29, -4.7); ctx.quadraticCurveTo(0, -7.2, -35, -5.1);
        ctx.strokeStyle = 'rgba(225,255,255,.7)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
    },

    angel: {
      h: 42, eye: [33, -6, 6.6], mouth: 4, piv: [-50, 0], beat: 1.25, tailAmp: 3, finAmp: 3.2, ext: [-84, 52, -116, 114],
      body: [[50, 4], [47, -3], [41, -12], [32, -20], [20, -31], [5, -40], [-12, -42], [-28, -35], [-41, -22], [-48, -11], [-50, -8, 0, 1],
        [-50, 8, 0, 1], [-47, 13], [-40, 24], [-27, 36], [-10, 42], [6, 40], [20, 32], [32, 22], [41, 14], [47, 9]],
      tail: [[-49, -8, 0], [-60, -18, 0.5], [-80, -31, 1, 1], [-74, -14, 0.8], [-77, 0, 0.85], [-74, 14, 0.8], [-80, 31, 1, 1], [-60, 18, 0.5], [-49, 8, 0]],
      back: [
        ['dorsal', [[22, -29, 0], [12, -55, 0.45], [-2, -82, 0.75], [-22, -112, 1, 1], [-34, -100, 0.95], [-40, -74, 0.7], [-44, -46, 0.4], [-44, -20, 0]], 3.2],
        ['anal', [[20, 30, 0], [10, 54, 0.45], [-4, 80, 0.75], [-22, 108, 1, 1], [-34, 96, 0.95], [-40, 70, 0.7], [-44, 44, 0.4], [-44, 18, 0]], 3.2]
      ],
      pect: [[24, 6, 0], [12, 12, 0.9], [6, 8, 1], [14, 2, 0.3]],
      look(ctx) {
        const L = 'rgba(222,230,226,.5)', D = 'rgba(28,32,31,.8)';
        return {
          body: lin(ctx, 0, -42, 0, 42, [[0, '#97a39e'], [0.3, '#dde6e2'], [0.65, '#eef3f0'], [1, '#c1cbc6']]),
          gold: rad(ctx, 24, -26, 32, [[0, 'rgba(232,196,110,.5)'], [1, 'rgba(232,196,110,0)']]),
          dorsal: lin(ctx, 26, 0, -50, 0, [[0, L], [0.236, L], [0.24, D], [0.39, D], [0.395, L], [0.705, L], [0.71, D], [0.835, D], [0.84, L], [1, 'rgba(222,230,226,.4)']]),
          tail: lin(ctx, -50, 0, -84, 0, [[0, 'rgba(40,46,44,.75)'], [0.16, 'rgba(40,46,44,.75)'], [0.22, 'rgba(225,232,228,.42)'], [1, 'rgba(225,232,228,.2)']]),
          fin: 'rgba(225,232,228,.45)', finEdge: 'rgba(30,38,36,.45)', iris: '#c4473a'
        };
      },
      paint(ctx, c) {
        ctx.fillStyle = c.gold; ctx.fillRect(-10, -45, 70, 50);
        ctx.fillStyle = 'rgba(28,32,31,.86)';
        const bar = (a, b, d, e) => { ctx.beginPath(); ctx.moveTo(a, -48); ctx.lineTo(b, -48); ctx.lineTo(d, 48); ctx.lineTo(e, 48); ctx.closePath(); ctx.fill(); };
        bar(37, 30.5, 29, 35.5); bar(9, -3, -5, 7); bar(-28, -37, -38, -29);
        ctx.fillStyle = 'rgba(28,32,31,.35)'; bar(-45, -49, -50, -46);
      },
      extra(ctx, c, st) {
        const s = Math.sin((st.fph || 0) * 0.8), s2 = Math.sin((st.fph || 0) * 0.8 + 0.9);
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(232,238,234,.78)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(24, 27); ctx.quadraticCurveTo(14 + s * 3, 70, 2 + s * 8, 112); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(21, 28); ctx.quadraticCurveTo(10 + s2 * 3, 68, -4 + s2 * 8, 104); ctx.stroke();
      }
    },

    guppy: {
      h: 14, eye: [36, -3, 6], mouth: -1, piv: [-50, 0], beat: 3.2, tailAmp: 6, finAmp: 2, ext: [-144, 52, -58, 58],
      body: [[50, -1], [46, -6], [34, -11.5], [16, -14], [-4, -13.5], [-22, -11], [-38, -8], [-50, -6, 0, 1],
        [-50, 6, 0, 1], [-38, 8], [-22, 11], [-4, 13.5], [14, 14], [30, 12], [42, 8], [49, 3]],
      tail: [[-49, -6, 0], [-70, -24, 0.35], [-100, -46, 0.7], [-128, -56, 1, 1], [-138, -30, 1], [-142, 0, 1], [-138, 30, 1], [-128, 56, 1, 1], [-100, 46, 0.7], [-70, 24, 0.35], [-49, 6, 0]],
      back: [['dorsal', [[2, -13, 0], [-8, -26, 0.6], [-30, -34, 0.9, 1], [-44, -30, 1, 1], [-30, -14, 0.3], [-20, -11, 0]], 2]],
      pect: [[28, 3, 0], [18, 9, 0.9], [12, 6, 1], [20, 0, 0.2]],
      front: [['ventral', [[6, 12.5, 0], [-2, 22, 1, 1], [-6, 12.5, 0]], 0.8]],
      tailRays: true,
      variants: [
        { b: ['#6d7b62', '#aab99c', '#e9eedf'], t: ['rgba(255,154,60,.92)', 'rgba(240,71,58,.9)', 'rgba(176,18,58,.85)'], d: ['#ffb24a', '#ff6a3a'], p: ['#ff7b29', '#3fd0ff'], s: 'rgba(30,10,10,.5)' },
        { b: ['#5f7286', '#9fb6c4', '#e6eef0'], t: ['rgba(95,225,255,.92)', 'rgba(44,140,255,.9)', 'rgba(59,63,216,.85)'], d: ['#5fe1ff', '#2c6bff'], p: ['#4fd8ff', '#ff9a3c'], s: 'rgba(10,15,40,.45)' },
        { b: ['#6f7458', '#b8bb93', '#f0efd8'], t: ['rgba(255,225,74,.95)', 'rgba(255,178,31,.92)', 'rgba(255,122,26,.88)'], d: ['#ffe680', '#ffb21f'], p: ['#1d1d1d', '#ffd23f'], s: 'rgba(20,20,10,.55)' }
      ],
      look(ctx, v) {
        const V = this.variants[v % this.variants.length];
        return {
          V,
          body: lin(ctx, 0, -14, 0, 14, [[0, V.b[0]], [0.5, V.b[1]], [1, V.b[2]]]),
          tail: lin(ctx, -50, 0, -142, 0, [[0, V.t[0]], [0.5, V.t[1]], [1, V.t[2]]]),
          dorsal: lin(ctx, 0, -12, -40, -32, [[0, V.d[0]], [1, V.d[1]]]),
          fin: 'rgba(230,240,240,.25)', finEdge: 'rgba(255,255,255,.22)', rays: 'rgba(60,10,10,.18)', iris: '#d7b76a'
        };
      },
      paint(ctx, c) {
        ctx.fillStyle = c.V.p[0]; ctx.beginPath(); ctx.ellipse(-14, 3, 11, 6.5, -0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = c.V.p[1]; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(6, -4, 7, 4.5, 0.1, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(20,20,20,.7)'; ctx.beginPath(); ctx.arc(-33, 1, 3.6, 0, TAU); ctx.fill();
      },
      tailPaint(ctx, c, st) {
        const pts = tailMove(tailDots, st.ph || 0, [-50, 0], this.tailAmp);
        ctx.fillStyle = c.V.s;
        for (let i = 0; i < pts.length; i++) { ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], tailDots[i][3], 0, TAU); ctx.fill(); }
      }
    },

    betta: {
      h: 15.5, eye: [35, -4, 5.8], mouth: -2, piv: [-50, 0], beat: 1.1, tailAmp: 7, finAmp: 6, ext: [-166, 52, -76, 76],
      body: [[50, -2], [46, -8], [34, -13.5], [16, -15.5], [-6, -15], [-26, -12.5], [-42, -10], [-50, -9, 0, 1],
        [-50, 9, 0, 1], [-40, 11], [-20, 14], [2, 15.5], [22, 14.5], [38, 10], [47, 4]],
      tail: [[-49, -9, 0], [-62, -34, 0.35], [-86, -62, 0.65], [-118, -74, 0.9], [-146, -58, 1], [-160, -24, 1], [-163, 0, 1], [-160, 24, 1], [-146, 58, 1], [-118, 74, 0.9], [-86, 62, 0.65], [-62, 34, 0.35], [-49, 9, 0]],
      back: [
        ['dorsal', [[-2, -14.5, 0], [-8, -36, 0.5], [-26, -56, 0.8], [-52, -64, 1], [-74, -52, 1], [-66, -30, 0.7], [-48, -9, 0]], 6],
        ['anal', [[30, 12, 0], [24, 36, 0.45], [6, 58, 0.75], [-22, 70, 0.95], [-54, 70, 1], [-74, 54, 1], [-66, 30, 0.6], [-48, 9, 0]], 6]
      ],
      pect: [[30, 4, 0], [20, 11, 0.9], [13, 8, 1], [21, 1, 0.2]],
      front: [['ventral', [[26, 12.5, 0], [22, 40, 0.8], [16, 62, 1, 1], [12, 40, 0.8], [16, 13, 0]], 4]],
      tailRays: true, finRays: true,
      look(ctx) {
        return {
          body: lin(ctx, 0, -15.5, 0, 15.5, [[0, '#5e0b1d'], [0.35, '#a3122f'], [0.7, '#c21a3a'], [1, '#7d0f26']]),
          sheen: rad(ctx, 6, -5, 28, [[0, 'rgba(110,140,255,.4)'], [1, 'rgba(110,140,255,0)']]),
          tail: lin(ctx, -48, 0, -163, 0, [[0, 'rgba(150,12,38,.96)'], [0.55, 'rgba(205,28,58,.86)'], [1, 'rgba(255,96,116,.55)']]),
          dorsal: lin(ctx, 0, -12, 0, -66, [[0, 'rgba(140,12,36,.96)'], [0.6, 'rgba(205,28,58,.86)'], [1, 'rgba(255,110,130,.5)']]),
          anal: lin(ctx, 0, 10, 0, 72, [[0, 'rgba(140,12,36,.96)'], [0.6, 'rgba(205,28,58,.86)'], [1, 'rgba(255,110,130,.5)']]),
          ventral: 'rgba(205,28,58,.9)',
          fin: 'rgba(255,170,180,.3)', finEdge: 'rgba(255,150,165,.35)', rays: 'rgba(70,0,16,.3)', iris: '#33141b'
        };
      },
      paint(ctx, c) {
        ctx.fillStyle = c.sheen; ctx.fillRect(-30, -20, 70, 40);
        ctx.strokeStyle = 'rgba(255,190,205,.14)'; ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let r = 0, y = -12; y <= 13; y += 5, r++) for (let x = 28 - (r % 2) * 3; x > -50; x -= 6) { ctx.moveTo(x - 2.6, y - 2.2); ctx.arc(x, y, 3.4, Math.PI + 0.7, Math.PI - 0.7, true); }
        ctx.stroke();
      }
    },

    cory: {
      h: 25, eye: [30, -10, 6.4], mouth: 13, piv: [-50, 0], beat: 3.6, tailAmp: 2, ext: [-76, 58, -60, 32],
      body: [[50, 9], [49, 0], [42, -14], [28, -27], [10, -32], [-8, -29], [-26, -22], [-42, -14], [-50, -11, 0, 1],
        [-50, 10, 0, 1], [-38, 13], [-18, 17.5], [6, 19], [30, 18.5], [44, 15]],
      tail: [[-49, -11, 0], [-60, -20, 0.5], [-74, -30, 1, 1], [-68, -12, 0.8], [-64, 0, 0.6, 1], [-68, 12, 0.8], [-74, 30, 1, 1], [-60, 20, 0.5], [-49, 10, 0]],
      back: [
        ['dorsal', [[16, -29, 0], [8, -58, 0.9, 1], [-4, -52, 1], [-14, -30, 0.2], [-10, -28, 0]], 1.4],
        ['adip', [[-30, -19, 0], [-36, -27, 0.8, 1], [-42, -15, 0]], 0.6],
        ['anal', [[-24, 15, 0], [-30, 26, 1, 1], [-38, 13, 0]], 0.8]
      ],
      pect: [[34, 15, 0], [24, 30, 0.8, 1], [14, 26, 1], [26, 15, 0.2]],
      front: [['ventral', [[0, 17, 0], [-8, 28, 1, 1], [-14, 17, 0]], 0.8]],
      look(ctx) {
        return {
          body: lin(ctx, 0, -32, 0, 19, [[0, '#7a7e65'], [0.4, '#a8a789'], [0.75, '#d6d0b4'], [1, '#ece6cf']]),
          fin: 'rgba(228,224,204,.38)', finEdge: 'rgba(80,80,60,.35)', iris: '#d7dccf'
        };
      },
      paint(ctx) {
        ctx.fillStyle = 'rgba(52,60,46,.75)';
        for (const d of coryDots) { ctx.beginPath(); ctx.ellipse(d[0], d[1], d[2], d[3], d[4], 0, TAU); ctx.fill(); }
        ctx.strokeStyle = 'rgba(70,70,55,.28)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(40, -3); ctx.quadraticCurveTo(0, -6, -50, -1);
        for (let x = 18; x > -48; x -= 7) { ctx.moveTo(x, -26); ctx.lineTo(x - 3, 16); }
        ctx.stroke();
      },
      extra(ctx, c, st) {
        const w = Math.sin((st.ph || 0) * 0.5) * 1.5;
        ctx.strokeStyle = '#d9cfb2'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(47, 13); ctx.quadraticCurveTo(54, 15, 57 + w, 21);
        ctx.moveTo(45, 15); ctx.quadraticCurveTo(49, 20, 50 + w * 0.6, 26); ctx.stroke();
        ctx.fillStyle = 'rgba(60,60,45,.5)';
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-58 - i * 3, -12 + i * 6, 1.3, 0, TAU); ctx.fill(); }
      }
    },

    barb: {
      h: 28, eye: [34, -5, 6], mouth: 3, piv: [-50, 0], beat: 4, tailAmp: 2.5, ext: [-78, 52, -48, 38],
      body: [[50, 2], [46, -8], [36, -18], [20, -26], [0, -28.5], [-20, -24], [-36, -16], [-50, -8, 0, 1],
        [-50, 8, 0, 1], [-36, 14], [-18, 22], [2, 26], [22, 24], [36, 16], [46, 8]],
      tail: [[-49, -8, 0], [-60, -16, 0.5], [-76, -30, 1, 1], [-70, -12, 0.8], [-64, 0, 0.6, 1], [-70, 12, 0.8], [-76, 30, 1, 1], [-60, 16, 0.5], [-49, 8, 0]],
      back: [
        ['dorsal', [[6, -27, 0], [-2, -47, 0.9, 1], [-16, -42, 1], [-22, -25, 0.3]], 1.4],
        ['anal', [[-14, 21, 0], [-20, 36, 1, 1], [-32, 30, 0.9], [-34, 15, 0]], 1.2]
      ],
      pect: [[30, 6, 0], [20, 12, 0.9], [14, 8, 1], [22, 2, 0.2]],
      front: [['ventral', [[12, 24, 0], [6, 36, 1, 1], [0, 25, 0]], 0.8]],
      look(ctx) {
        return {
          body: lin(ctx, 0, -28, 0, 26, [[0, '#a87a22'], [0.3, '#e9bf52'], [0.7, '#f5d98a'], [1, '#f6ead0']]),
          dorsal: lin(ctx, 0, -27, 0, -47, [[0, '#151515'], [0.6, '#2a1210'], [0.8, '#d8392a'], [1, '#ff5a3a']]),
          tail: lin(ctx, -50, 0, -78, 0, [[0, 'rgba(240,220,190,.3)'], [0.55, 'rgba(240,200,170,.35)'], [1, 'rgba(232,62,42,.85)']]),
          anal: lin(ctx, 0, 16, 0, 38, [[0, 'rgba(240,220,190,.35)'], [1, 'rgba(228,58,40,.85)']]),
          ventral: 'rgba(228,58,40,.88)',
          fin: 'rgba(240,220,190,.35)', finEdge: 'rgba(120,40,20,.3)', iris: '#e1c46a'
        };
      },
      paint(ctx) {
        ctx.fillStyle = '#161515';
        const band = (x, w, sl) => { ctx.beginPath(); ctx.moveTo(x + w / 2 + sl, -32); ctx.lineTo(x - w / 2 + sl, -32); ctx.lineTo(x - w / 2 - sl, 32); ctx.lineTo(x + w / 2 - sl, 32); ctx.closePath(); ctx.fill(); };
        band(34, 6.5, 1); band(12, 8, 1.5); band(-15, 9, 2); band(-45, 6, 0);
        ctx.fillStyle = 'rgba(228,62,40,.85)'; ctx.beginPath(); ctx.ellipse(49, 1, 5, 4, 0, 0, TAU); ctx.fill();
      }
    },

    gold: {
      h: 41, eye: [32, -8, 6.6], mouth: 5, piv: [-50, 0], beat: 1.4, tailAmp: 8, finAmp: 4, ext: [-178, 52, -84, 72],
      body: [[50, 6], [47, -14], [38, -28], [20, -38], [-2, -41], [-22, -36], [-38, -24], [-47, -14], [-50, -11, 0, 1],
        [-50, 11, 0, 1], [-44, 20], [-30, 33], [-8, 41], [16, 40], [34, 30], [45, 18]],
      tail: [[-49, -11, 0], [-66, -36, 0.3], [-96, -62, 0.6], [-132, -70, 0.85], [-164, -50, 1], [-176, -14, 1], [-168, 0, 0.95], [-176, 14, 1], [-164, 50, 1], [-132, 70, 0.85], [-96, 62, 0.6], [-66, 36, 0.3], [-49, 11, 0]],
      back: [
        ['dorsal', [[14, -38, 0], [6, -66, 0.6], [-14, -82, 0.9], [-38, -72, 1], [-46, -50, 0.7], [-40, -28, 0]], 4],
        ['anal', [[-18, 34, 0], [-26, 58, 0.8], [-44, 62, 1], [-46, 40, 0.5], [-38, 26, 0]], 3]
      ],
      pect: [[30, 10, 0], [18, 20, 0.9], [10, 16, 1], [20, 6, 0.2]],
      front: [['ventral', [[14, 36, 0], [4, 60, 1, 1], [-6, 38, 0.2]], 2.5]],
      tailRays: true, finRays: true,
      look(ctx) {
        return {
          body: lin(ctx, 0, -41, 0, 41, [[0, '#d9520b'], [0.35, '#ff7e14'], [0.7, '#ffa43a'], [1, '#ffd796']]),
          tail: lin(ctx, -50, 0, -178, 0, [[0, 'rgba(255,126,30,.85)'], [0.6, 'rgba(255,150,60,.55)'], [1, 'rgba(255,205,150,.28)']]),
          dorsal: lin(ctx, 0, -38, 0, -84, [[0, 'rgba(255,120,24,.92)'], [1, 'rgba(255,190,120,.35)']]),
          anal: 'rgba(255,140,50,.62)', ventral: 'rgba(255,140,50,.66)',
          fin: 'rgba(255,170,90,.55)', finEdge: 'rgba(255,220,170,.3)', rays: 'rgba(190,70,10,.25)', iris: '#e7a43c'
        };
      },
      paint(ctx) {
        ctx.strokeStyle = 'rgba(255,236,190,.22)'; ctx.lineWidth = 0.8; ctx.beginPath();
        for (let r = 0, y = -30; y <= 32; y += 7, r++) for (let x = 26 - (r % 2) * 4; x > -50; x -= 8) { ctx.moveTo(x - 3.4, y - 2.8); ctx.arc(x, y, 4.4, Math.PI + 0.7, Math.PI - 0.7, true); }
        ctx.stroke();
      }
    },

    clown: {
      h: 26, eye: [36, -6, 6.8], mouth: 4, piv: [-50, 0], beat: 3, tailAmp: 2.5, ext: [-86, 52, -44, 40],
      body: [[50, 4], [47, -6], [38, -16], [22, -24], [2, -26.5], [-20, -23], [-38, -15], [-50, -9, 0, 1],
        [-50, 9, 0, 1], [-38, 14], [-18, 21], [2, 24], [22, 22], [38, 15], [47, 9]],
      tail: [[-49, -9, 0], [-60, -18, 0.5], [-74, -21, 0.9], [-82, -10, 1], [-84, 0, 1], [-82, 10, 1], [-74, 21, 0.9], [-60, 18, 0.5], [-49, 9, 0]],
      back: [
        ['dorsal', [[24, -23, 0], [18, -33, 0.6], [8, -37, 0.7], [-2, -34, 0.8], [-8, -31, 0.7, 1], [-14, -40, 0.9], [-28, -42, 1], [-40, -30, 0.8], [-44, -14, 0]], 1.5],
        ['anal', [[-8, 22, 0], [-14, 36, 0.9], [-28, 38, 1], [-40, 26, 0.8], [-44, 13, 0]], 1.5]
      ],
      pect: [[28, 6, 0], [18, 16, 0.8], [8, 16, 1], [10, 6, 0.6], [20, 2, 0.2]],
      front: [['ventral', [[16, 21, 0], [8, 36, 1], [0, 32, 0.9], [4, 22, 0]], 1]],
      edgeW: 1.6,
      look(ctx) {
        return {
          body: lin(ctx, 0, -26, 0, 24, [[0, '#e85a00'], [0.35, '#ff7f14'], [0.75, '#ff9a33'], [1, '#ffb35a']]),
          fin: 'rgba(255,126,24,.96)', finEdge: '#151515', pect: 'rgba(255,150,60,.8)', iris: '#f07d1c'
        };
      },
      paint(ctx) {
        const band = pts => {
          ctx.beginPath(); shape(ctx, pts);
          ctx.fillStyle = '#fbfbf7'; ctx.fill();
          ctx.strokeStyle = '#151515'; ctx.lineWidth = 2.6; ctx.stroke();
        };
        band([[23, -30], [17, 0], [23, 30], [33, 28], [27, 0], [33, -30]]);
        band([[-12, -32], [-14, -2], [-12, 30], [-2, 30], [7, -3, 0, 1], [-2, -32]]);
        band([[-41, -18], [-39.5, 0], [-41, 16], [-52, 16], [-52, -18]]);
      }
    }
  };

  /* ---------- отрисовка ---------- */

  const caches = new WeakMap();
  function look(ctx, key, v) {
    let m = caches.get(ctx);
    if (!m) { m = new Map(); caches.set(ctx, m); }
    const id = key + ':' + v;
    let c = m.get(id);
    if (!c) {
      const sp = S[key];
      c = sp.look(ctx, v);
      c.shade = lin(ctx, 0, -sp.h, 0, sp.h, [[0, 'rgba(0,18,16,.3)'], [0.42, 'rgba(0,0,0,0)'], [0.78, 'rgba(255,255,255,.06)'], [1, 'rgba(0,10,10,.24)']]);
      m.set(id, c);
    }
    return c;
  }

  function eye(ctx, e, c, wink) {
    const x = e[0], y = e[1], r = e[2];
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c.iris; ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.1, y + r * 0.06 + wink * r * 0.42, r * 0.56, 0, TAU); ctx.fillStyle = '#0a0d0e'; ctx.fill();
    if (wink < 0.6) { ctx.beginPath(); ctx.arc(x - r * 0.26, y - r * 0.32, r * 0.22, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.8; ctx.stroke();
  }

  /* st: { ph — фаза хвоста, fph — фаза плавников, v — вариант окраса, mouth 0…1, wink 0…1 } */
  function draw(ctx, key, st) {
    const sp = S[key], c = look(ctx, key, st.v || 0);
    const ph = st.ph || 0, fph = st.fph != null ? st.fph : ph * 0.5;
    const ew = sp.edgeW || 0.8;

    // хвост
    const tail = tailMove(sp.tail, ph, sp.piv, sp.tailAmp);
    fill(ctx, tail, c.tail || c.fin, c.finEdge, ew);
    if (sp.tailRays) rays(ctx, tail, c.rays || 'rgba(0,0,0,.15)', 0.7);
    if (sp.tailPaint) { ctx.save(); ctx.beginPath(); shape(ctx, tail); ctx.clip(); sp.tailPaint(ctx, c, st); ctx.restore(); }

    // спинной, жировой и анальный плавники — за телом
    for (let i = 0; i < sp.back.length; i++) {
      const b = sp.back[i], pts = wave(b[1], fph + i * 1.3, b[2], b[2] * 0.4, 1.5);
      fill(ctx, pts, c[b[0]] || c.fin, c.finEdge, ew);
      if (sp.finRays) rays(ctx, pts, c.rays, 0.6);
    }

    // тело
    ctx.save();
    ctx.beginPath(); shape(ctx, sp.body);
    ctx.fillStyle = c.body; ctx.fill();
    ctx.clip();
    if (sp.paint) sp.paint(ctx, c, st);
    ctx.fillStyle = c.shade; ctx.fillRect(-60, -sp.h - 4, 120, sp.h * 2 + 8);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.beginPath(); ctx.ellipse(4, -sp.h * 0.42, 34, sp.h * 0.2, -0.04, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); shape(ctx, sp.body);
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 0.8; ctx.stroke();

    // жаберная крышка, глаз, рот
    const e = sp.eye, gx = e[0] - e[2] - 5;
    ctx.beginPath(); ctx.moveTo(gx + 2, -sp.h * 0.5); ctx.quadraticCurveTo(gx - 5, 0, gx + 1, sp.h * 0.45);
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1; ctx.stroke();
    eye(ctx, e, c, st.wink || 0);
    const m = st.mouth || 0;
    ctx.fillStyle = 'rgba(20,10,10,.55)';
    ctx.beginPath(); ctx.ellipse(49.5, sp.mouth, 1 + m * 1.8, 0.7 + m * 2, 0, 0, TAU); ctx.fill();

    // грудной и брюшные плавники — поверх тела
    fill(ctx, flap(sp.pect, 0.45 * Math.sin(ph * 1.6)), c.pect || 'rgba(235,245,245,.3)', 'rgba(255,255,255,.25)', 0.6);
    if (sp.front) for (const f of sp.front) fill(ctx, wave(f[1], fph + 2, f[2], f[2] * 0.3, 1.2), c[f[0]] || c.fin, c.finEdge, ew);
    if (sp.extra) sp.extra(ctx, c, st);
  }

  /* Спрайт пузырька — рисуется один раз, потом только масштабируется */
  function bubble(size) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d'), r = size / 2;
    const fillG = g.createRadialGradient(r * 0.8, r * 0.75, r * 0.1, r, r, r);
    fillG.addColorStop(0, 'rgba(220,255,255,.05)');
    fillG.addColorStop(0.78, 'rgba(200,250,255,.12)');
    fillG.addColorStop(0.94, 'rgba(235,255,255,.65)');
    fillG.addColorStop(1, 'rgba(235,255,255,0)');
    g.fillStyle = fillG; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.ellipse(r * 0.66, r * 0.6, r * 0.2, r * 0.12, -0.7, 0, TAU); g.fill();
    return cv;
  }

  window.AFISH = { species: S, draw, bubble, TAU };
})();
