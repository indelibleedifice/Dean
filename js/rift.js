(function () {
  var canvas = document.getElementById('rift');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stage = document.getElementById('stage');
  var W = 0, H = 0, dpr = 1, active = false;
  var TAU = Math.PI * 2;
  var SEQ = ['U', 'U', 'D', 'D', 'L', 'R', 'L', 'R', 'B', 'A'];
  var buf = [];

  // Konami

  function token(t) {
    if (active) return;
    buf.push(t);
    var max = Math.min(buf.length, SEQ.length);
    var keep = 0;
    for (var k = max; k > 0; k--) {
      var ok = true;
      for (var i = 0; i < k; i++) {
        if (buf[buf.length - k + i] !== SEQ[i]) { ok = false; break; }
      }
      if (ok) { keep = k; break; }
    }
    buf = buf.slice(buf.length - keep);
    if (keep === SEQ.length) {
      buf = [];
      trigger();
    }
  }

  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    var m = {
      ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R',
      Up: 'U', Down: 'D', Left: 'L', Right: 'R',
      b: 'B', B: 'B', a: 'A', A: 'A'
    };
    if (m[k]) {
      if (k.length > 1) e.preventDefault();
      token(m[k]);
    }
  });

  var ts = { t: 0, max: 0, fired: false, moves: {} };
  function touchMoveDist() {
    var worst = 0;
    for (var id in ts.moves) {
      var m = ts.moves[id];
      var dx = m.x - m.x0, dy = m.y - m.y0;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > worst) worst = d;
    }
    return worst;
  }
  document.addEventListener('touchstart', function (e) {
    if (active) return;
    if (e.touches.length === 1) {
      ts.t = performance.now();
      ts.moves = {};
      ts.fired = false;
    }
    ts.max = Math.max(ts.max, e.touches.length);
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      ts.moves[t.identifier] = { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
    }
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (active) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      var m = ts.moves[t.identifier];
      if (!m) continue;
      m.x = t.clientX;
      m.y = t.clientY;
      if (e.touches.length === 1 && ts.max === 1 && !ts.fired) {
        var dx = m.x - m.x0, dy = m.y - m.y0;
        if (dx * dx + dy * dy > 2500) {
          ts.fired = true;
          if (Math.abs(dx) > Math.abs(dy)) token(dx > 0 ? 'R' : 'L');
          else token(dy > 0 ? 'D' : 'U');
        }
      }
    }
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (e.touches.length) return;
    if (!active && !ts.fired) {
      var dt = performance.now() - ts.t;
      var dist = touchMoveDist();
      if (ts.max >= 2) {
        if (dt < 620 && dist < 54) token('B');
      } else if (ts.max === 1) {
        if (dist < 20 && dt < 380) token('A');
      }
    }
    ts.max = 0;
    ts.moves = {};
  }, { passive: true });
  document.addEventListener('touchcancel', function () { ts.max = 0; ts.moves = {}; }, { passive: true });

  // Buffers

  var off = document.createElement('canvas');
  var octx = off.getContext('2d');
  var rCv = document.createElement('canvas');
  var rctx = rCv.getContext('2d');
  var cCv = document.createElement('canvas');
  var cctx = cCv.getContext('2d');

  var C1 = 1300, C2 = 2650, C3 = 3950, C4 = 4750, C5 = 6850, C6 = 7450, C7 = 8900, C8 = 10900, C9 = 11850;

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(v) { var m = 1 - v; return 1 - m * m * m; }
  function smooth(v) { return v * v * (3 - 2 * v); }
  function easeIn(v) { return v * v; }
  function easeOutBack(v) {
    var c1 = 1.70158, c3 = c1 + 1;
    var m = v - 1;
    return 1 + c3 * m * m * m + c1 * m * m;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    var pw = Math.max(1, Math.round(W * dpr));
    var ph = Math.max(1, Math.round(H * dpr));
    canvas.width = pw; canvas.height = ph;
    off.width = pw; off.height = ph;
    rCv.width = pw; rCv.height = ph;
    cCv.width = pw; cCv.height = ph;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Monster parts

  var veinCache = null;
  function makeEyeVeins() {
    var v = [];
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * TAU + (i % 2 ? 0.4 : -0.2);
      var pts = [[Math.cos(a) * 1.0, Math.sin(a) * 1.0]];
      for (var k = 1; k < 5; k++) {
        var r = 1 - k * 0.17;
        var aa = a + Math.sin(i * 3.1 + k * 1.9) * 0.35;
        pts.push([Math.cos(aa) * r, Math.sin(aa) * r]);
      }
      v.push(pts);
    }
    veinCache = v;
    return v;
  }

  var DISK_RINGS = [
    [2.6, '122,84,24', 0.26, -1.3],
    [2.24, '178,124,38', 0.4, 0.9],
    [1.9, '232,174,66', 0.55, 1.9],
    [1.58, '255,212,116', 0.72, 2.8],
    [1.3, '255,238,190', 0.9, 3.9],
    [1.08, '255,250,228', 0.62, -2.3]
  ];

  function drawDiskHalf(g, cx, cy, R, t, dim, front) {
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.32);
    g.scale(1, 0.3);
    g.globalCompositeOperation = 'lighter';
    var start = front ? 0 : Math.PI;
    for (var r = 0; r < DISK_RINGS.length; r++) {
      var ring = DISK_RINGS[r];
      var rad = R * ring[0];
      var n = 20;
      for (var k = 0; k < n; k++) {
        var a0 = start + k / n * Math.PI + t * 0.0011 * ring[3];
        var a1 = a0 + Math.PI / n * 1.28;
        var al = ring[2] * dim * (front ? 1 : 0.62) * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(a0 * 1.5 + r)), 2));
        g.strokeStyle = 'rgba(' + ring[1] + ',' + al.toFixed(3) + ')';
        g.lineWidth = Math.max(1, R * 0.075 * (ring[0] - 0.85));
        g.beginPath();
        g.arc(0, 0, rad, a0, a1);
        g.stroke();
      }
    }
    g.restore();
  }

  function drawHole(g, cx, cy, R, t, dim) {
    if (R < 0.5) return;
    var glow = g.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 4.2);
    glow.addColorStop(0, 'rgba(255,176,66,' + (0.24 * dim) + ')');
    glow.addColorStop(0.45, 'rgba(214,140,44,' + (0.07 * dim) + ')');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, R * 4.2, 0, TAU);
    g.fill();

    drawDiskHalf(g, cx, cy, R, t, dim, false);

    g.fillStyle = '#000';
    g.beginPath();
    g.arc(cx, cy, R * 0.99, 0, TAU);
    g.fill();

    g.save();
    g.globalCompositeOperation = 'lighter';
    g.shadowColor = '#ffb748';
    g.shadowBlur = 22;
    g.strokeStyle = 'rgba(255,238,196,' + (0.95 * dim) + ')';
    g.lineWidth = Math.max(1, R * 0.032);
    g.beginPath();
    g.arc(cx, cy, R * 1.05, 0, TAU);
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(214,150,56,' + (0.3 * dim) + ')';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(cx, cy, R * 1.3, 0, TAU);
    g.stroke();
    g.restore();

    drawDiskHalf(g, cx, cy, R, t, dim, true);
  }

  function drawHoleEye(g, cx, cy, R, open, gx, gy, t) {
    var er = R * 0.58;
    g.save();
    g.translate(cx, cy);
    g.scale(er, er);

    var disc = g.createRadialGradient(0, 0, 0.2, 0, 0, 1.18);
    disc.addColorStop(0, '#4a1518');
    disc.addColorStop(0.7, '#330d10');
    disc.addColorStop(1, 'rgba(10,2,3,0)');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(0, 0, 1.2, 0, TAU);
    g.fill();

    g.save();
    g.beginPath();
    g.moveTo(-1, 0);
    g.bezierCurveTo(-0.55, -0.88 * open, 0.55, -0.88 * open, 1, 0);
    g.bezierCurveTo(0.55, 0.66 * open, -0.55, 0.66 * open, -1, 0);
    g.closePath();
    g.clip();

    var scl = g.createRadialGradient(-0.24, -0.28, 0.04, 0, 0, 1.12);
    scl.addColorStop(0, '#8d7f72');
    scl.addColorStop(0.5, '#5a4b44');
    scl.addColorStop(1, '#2a1716');
    g.fillStyle = scl;
    g.fillRect(-1.05, -1.05, 2.1, 2.1);

    var red = g.createRadialGradient(0, 0, 0.35, 0, 0, 1.05);
    red.addColorStop(0, 'rgba(150,24,24,0)');
    red.addColorStop(0.66, 'rgba(150,24,24,.24)');
    red.addColorStop(1, 'rgba(170,22,22,.62)');
    g.fillStyle = red;
    g.fillRect(-1.05, -1.05, 2.1, 2.1);

    var veins = veinCache || makeEyeVeins();
    g.strokeStyle = 'rgba(156,20,20,.66)';
    g.lineWidth = 0.024;
    g.lineCap = 'round';
    for (var v = 0; v < veins.length; v++) {
      var pts = veins[v];
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (var k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
      g.stroke();
    }

    var ix = gx * 0.44, iy = gy * 0.4;
    g.save();
    g.translate(ix, iy);
    var iris = g.createRadialGradient(0.06, -0.07, 0.04, 0, 0, 0.5);
    iris.addColorStop(0, '#9aa79f');
    iris.addColorStop(0.45, '#4e625c');
    iris.addColorStop(0.8, '#2c3d39');
    iris.addColorStop(1, '#0d1614');
    g.fillStyle = iris;
    g.beginPath();
    g.arc(0, 0, 0.5, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.28)';
    g.lineWidth = 0.014;
    for (var q = 0; q < 20; q++) {
      var a = q * TAU / 20;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.24, Math.sin(a) * 0.24);
      g.lineTo(Math.cos(a) * 0.45, Math.sin(a) * 0.45);
      g.stroke();
    }
    g.strokeStyle = 'rgba(3,4,5,.9)';
    g.lineWidth = 0.055;
    g.beginPath();
    g.arc(0, 0, 0.485, 0, TAU);
    g.stroke();
    g.fillStyle = '#020203';
    g.beginPath();
    g.arc(0, 0, 0.19, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(240,244,238,.88)';
    g.beginPath();
    g.ellipse(-0.17, -0.2, 0.095, 0.066, -0.5, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(240,244,238,.35)';
    g.beginPath();
    g.arc(0.15, 0.17, 0.037, 0, TAU);
    g.fill();
    g.restore();
    g.restore();

    g.beginPath();
    g.moveTo(-1, 0);
    g.bezierCurveTo(-0.55, -0.88 * open, 0.55, -0.88 * open, 1, 0);
    g.bezierCurveTo(0.55, 0.66 * open, -0.55, 0.66 * open, -1, 0);
    g.closePath();
    g.strokeStyle = 'rgba(0,0,0,.7)';
    g.lineWidth = 0.035;
    g.stroke();
    g.beginPath();
    g.moveTo(-1, 0);
    g.bezierCurveTo(-0.55, -0.88 * open, 0.55, -0.88 * open, 1, 0);
    g.strokeStyle = 'rgba(255,178,158,.22)';
    g.lineWidth = 0.024;
    g.stroke();
    g.restore();
  }

  var tentDefs = null;
  function makeTents() {
    tentDefs = [];
    for (var j = 0; j < 8; j++) {
      tentDefs.push({
        base: j / 8 * TAU + 0.3 + Math.sin(j * 2.3) * 0.2,
        len: 0.5 + (j % 3) * 0.16 + ((j * 37) % 10) / 90,
        seed: j * 1.37 + 0.5,
        w: 0.085 + ((j * 53) % 10) / 130
      });
    }
  }

  function drawTentacles(g, cx, cy, R, t, total) {
    if (!tentDefs) makeTents();
    var span = Math.sqrt(W * W + H * H);
    for (var i = 0; i < tentDefs.length; i++) {
      var tt = tentDefs[i];
      var local = clamp01((total - i * 0.085) / 0.34);
      if (local <= 0) continue;
      var grow = easeOutBack(clamp01(local));
      if (grow > 1) grow = 1 + (grow - 1) * 0.25;
      var maxLen = span * 0.52 * tt.len * grow;
      if (maxLen < 2) continue;
      var seg = 22;
      var L = [], Rr = [];
      for (var s = 0; s <= seg; s++) {
        var u = s / seg;
        var rad = R * 0.95 + maxLen * u;
        var ang = tt.base
          + Math.sin(u * 4.2 + t * 0.0028 + tt.seed) * 0.5 * u
          + Math.sin(u * 11 - t * 0.004 + tt.seed * 2) * 0.16 * u;
        var x = cx + Math.cos(ang) * rad;
        var y = cy + Math.sin(ang) * rad;
        var w = Math.max(0.5, R * tt.w * (1 - u) * (0.85 + 0.15 * Math.sin(u * 18 - t * 0.006 + tt.seed)));
        var nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
        L.push([x + nx * w, y + ny * w]);
        Rr.push([x - nx * w, y - ny * w]);
      }
      g.beginPath();
      g.moveTo(L[0][0], L[0][1]);
      for (var a = 1; a < L.length; a++) g.lineTo(L[a][0], L[a][1]);
      for (var b = Rr.length - 1; b >= 0; b--) g.lineTo(Rr[b][0], Rr[b][1]);
      g.closePath();
      g.fillStyle = 'rgba(64,10,14,.96)';
      g.fill();
      g.strokeStyle = 'rgba(255,90,60,.18)';
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      for (var c = 0; c < L.length; c++) {
        var mx = (L[c][0] + Rr[c][0]) / 2, my = (L[c][1] + Rr[c][1]) / 2;
        if (c === 0) g.moveTo(mx, my); else g.lineTo(mx, my);
      }
      g.strokeStyle = 'rgba(255,140,110,.2)';
      g.lineWidth = 1.4;
      g.stroke();
      for (var d = 3; d < seg; d += 3) {
        var sx = L[d][0] * 0.62 + Rr[d][0] * 0.38;
        var sy = L[d][1] * 0.62 + Rr[d][1] * 0.38;
        g.beginPath();
        g.arc(sx, sy, Math.max(1, R * 0.022 * (1 - d / seg)), 0, TAU);
        g.fillStyle = 'rgba(255,170,146,.3)';
        g.fill();
      }
    }
  }

  function drawMonster(g, cx, cy, R, t, tent, eyeOpen, gx, gy, dim, eyeOn) {
    drawHole(g, cx, cy, R, t, dim);
    if (eyeOn) drawHoleEye(g, cx, cy, R, eyeOpen, gx, gy, t);
    drawTentacles(g, cx, cy, R, t, tent);
  }

  // Run

  function trigger() {
    if (active) return;
    active = true;
    buf = [];
    if (reduce) {
      active = false;
      if (window.portfolioFlyIn) window.portfolioFlyIn();
      return;
    }
    resize();
    document.body.classList.add('rift');
    var cx = W / 2, cy = H / 2;
    stage.style.transformOrigin = (window.scrollX + cx) + 'px ' + (window.scrollY + cy) + 'px';

    var extras = ['flesh', 'smoke', 'progress', 'gate'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    extras.forEach(function (el) {
      el.style.transformOrigin = cx + 'px ' + cy + 'px';
    });
    var holeR = Math.min(W, H) * 0.17;
    var parts = [];
    for (var i = 0; i < 120; i++) {
      parts.push({ a: Math.random() * TAU, d: 0.28 + Math.random(), sp: 0.5 + Math.random(), w: 0.8 + Math.random() * 1.8 });
    }
    var T0 = performance.now();
    var lastG = -1;
    var gx = 0, gy = 0, tgx = 0, tgy = 0, nextGaze = 0;

    function setCollapse(s, r, bright, op) {
      var tr = 'scale(' + s.toFixed(5) + ') rotate(' + r.toFixed(2) + 'deg)';
      stage.style.transform = tr;
      stage.style.filter = 'brightness(' + bright.toFixed(2) + ')';
      stage.style.opacity = op;
      for (var e = 0; e < extras.length; e++) {
        extras[e].style.transform = tr;
        extras[e].style.opacity = op;
      }
    }

    function drawCollapse(e, t) {
      var maxR = Math.sqrt(W * W + H * H) * 0.62;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (var k = 0; k < parts.length; k++) {
        var p = parts[k];
        var d = p.d * (1 - Math.min(1, e * 1.04)) * maxR;
        var ang = p.a + e * 1.5;
        var x = cx + Math.cos(ang) * d;
        var y = cy + Math.sin(ang) * d;
        var tail = 8 + 40 * (0.4 + e);
        var tx = cx + Math.cos(ang) * (d + tail * p.sp);
        var ty = cy + Math.sin(ang) * (d + tail * p.sp);
        ctx.strokeStyle = 'rgba(255,226,198,' + (0.1 + 0.6 * e * p.sp) + ')';
        ctx.lineWidth = p.w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
      drawPoint(4 + e * 13, 0.5 + e * 0.5);
    }

    function drawPoint(r, amp, halo) {
      if (halo === undefined) halo = 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (halo > 0.01) {
        var rr = r * (2.5 + 6.5 * halo);
        var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
        g.addColorStop(0, 'rgba(255,255,252,' + (0.95 * amp * halo) + ')');
        g.addColorStop(0.18, 'rgba(255,238,214,' + (0.55 * amp * halo) + ')');
        g.addColorStop(0.45, 'rgba(255,150,90,' + (0.16 * amp * halo) + ')');
        g.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,230,205,' + (0.4 * amp * halo) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 3.2 * halo, cy);
        ctx.lineTo(cx + r * 3.2 * halo, cy);
        ctx.moveTo(cx, cy - r * 3.2 * halo);
        ctx.lineTo(cx, cy + r * 3.2 * halo);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,' + amp + ')';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      var t = now - T0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);

      if (t < C1) {
        var e = t / C1;
        var ei = easeIn(e);
        setCollapse(1 - ei * 0.9999, ei * 26, 1 + ei * 2.4, String(1 - ei * 0.65));
        drawCollapse(e, t);
      } else if (t < C2) {
        if (t < C1 + 16) { setCollapse(0.0001, 26, 3, '0'); stage.style.visibility = 'hidden'; extras.forEach(function (el) { el.style.visibility = 'hidden'; }); }
        var pb = (t - C1) / (C2 - C1);
        var retract = clamp01(pb / 0.32);
        if (retract < 1) {
          var rr2 = (1 - retract) * Math.sqrt(W * W + H * H) * 0.5;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (var k3 = 0; k3 < parts.length; k3++) {
            var pk = parts[k3];
            var d3 = pk.d * rr2 * 0.5;
            var ang3 = pk.a + pb * 4;
            var x3 = cx + Math.cos(ang3) * d3;
            var y3 = cy + Math.sin(ang3) * d3;
            ctx.strokeStyle = 'rgba(255,232,206,' + (0.35 * (1 - retract) * pk.sp) + ')';
            ctx.lineWidth = pk.w * 0.8;
            ctx.beginPath();
            ctx.moveTo(x3, y3);
            ctx.lineTo(x3 + Math.cos(ang3) * 14 * (1 - retract), y3 + Math.sin(ang3) * 14 * (1 - retract));
            ctx.stroke();
          }
          ctx.restore();
        }
        var settle = smooth(clamp01((pb - 0.25) / 0.15));
        var breathe = 5.4 + settle * (0.7 + Math.sin(pb * Math.PI * 4) * 0.5);
        drawPoint(breathe, 0.95, (1 - settle) * 0.9 + settle * 0.16);
      } else if (t < C3) {
        var pi = (t - C2) / (C3 - C2);
        if (pi < 0.32) {
          var pinch = 1 - pi / 0.32;
          drawPoint(7 * pinch + 0.5, 1 - pi * 0.5);
          var shock = easeOut(pi / 0.32);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,236,214,' + (0.6 * (1 - shock)) + ')';
          ctx.lineWidth = 2 + (1 - shock) * 6;
          ctx.beginPath();
          ctx.arc(cx, cy, holeR * 3.4 * shock + 4, 0, TAU);
          ctx.stroke();
          ctx.restore();
        } else {
          var ph = (pi - 0.32) / 0.68;
          drawHole(ctx, cx, cy, holeR * easeOut(ph), t, 1);
        }
      } else if (t < C4) {
        drawHole(ctx, cx, cy, holeR * (1 + Math.sin((t - C3) / (C4 - C3) * Math.PI) * 0.025), t, 1);
      } else if (t < C5) {
        var pt = (t - C4) / (C5 - C4);
        drawMonster(ctx, cx, cy, holeR, t, pt, 0, 0, 0, 1, false);
      } else if (t < C6) {
        drawMonster(ctx, cx, cy, holeR, t, 1, 0, 0, 0, 1, false);
      } else if (t < C7) {
        var te = t - C6;
        var open = smooth(clamp01(te / 700));
        if (te > 850) {
          if (te > nextGaze) {
            tgx = (Math.random() - 0.5) * 1.6;
            tgy = (Math.random() - 0.5) * 1.2;
            nextGaze = te + 220 + Math.random() * 520;
          }
          var gk = Math.min(1, 0.16);
          gx += (tgx - gx) * gk;
          gy += (tgy - gy) * gk;
        }
        drawMonster(ctx, cx, cy, holeR, t, 1, open, gx, gy, 1, true);
      } else if (t < C8) {
        var pg = (t - C7) / (C8 - C7);
        if (Math.random() < 0.25) {
          if (t > nextGaze) {
            tgx = (Math.random() - 0.5) * 1.8;
            tgy = (Math.random() - 0.5) * 1.3;
            nextGaze = t + 120 + Math.random() * 300;
          }
          gx += (tgx - gx) * 0.32;
          gy += (tgy - gy) * 0.32;
        }
        octx.setTransform(dpr, 0, 0, dpr, 0, 0);
        octx.clearRect(0, 0, W, H);
        var jit = Math.random() < 0.3 ? 1 : 0;
        drawMonster(octx, cx + (Math.random() - 0.5) * 14 * jit, cy + (Math.random() - 0.5) * 10 * jit, holeR, t, 1, 1, gx + (Math.random() - 0.5) * 0.2 * jit, gy, 1, true);
        glitchCompose(pg, t);
      } else if (t < C9) {
        var ps = (t - C7) / (C9 - C7);
        var pa = (t - C8) / (C9 - C8);
        if (pa < 0) pa = 0;
        var al = Math.pow(1 - pa, 2);
        var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.85);
        fg.addColorStop(0, 'rgba(255,252,244,' + (0.95 * al).toFixed(3) + ')');
        fg.addColorStop(0.4, 'rgba(255,176,116,' + (0.5 * al).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
      } else {
        done();
        return;
      }
      requestAnimationFrame(frame);
    }

    function glitchCompose(p, t) {
      var pw = canvas.width, ph = canvas.height;
      var g = Math.floor(t / 48);
      var calm = g % 7 === 3;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, pw, ph);
      if (calm) {
        ctx.drawImage(off, 0, 0);
      } else {
        ctx.drawImage(off, 0, 0);
        rctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        rctx.clearRect(0, 0, pw, ph);
        cctx.clearRect(0, 0, pw, ph);
        rctx.drawImage(off, 0, 0);
        cctx.drawImage(off, 0, 0);
        rctx.globalCompositeOperation = 'multiply';
        rctx.fillStyle = '#ff2a12';
        rctx.fillRect(0, 0, pw, ph);
        rctx.globalCompositeOperation = 'source-over';
        cctx.globalCompositeOperation = 'multiply';
        cctx.fillStyle = '#00dcff';
        cctx.fillRect(0, 0, pw, ph);
        cctx.globalCompositeOperation = 'source-over';
        var dx = (6 + 20 * p) * dpr * (0.6 + Math.random() * 0.8);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(rCv, dx, 0);
        ctx.drawImage(cCv, -dx, 0);
        ctx.globalCompositeOperation = 'source-over';
        var slices = 3 + (Math.random() * 5 | 0);
        for (var s = 0; s < slices; s++) {
          var sy = Math.random() * ph;
          var sh = (0.015 + Math.random() * 0.09) * ph;
          var shift = (Math.random() - 0.5) * pw * 0.22;
          ctx.drawImage(off, 0, sy, pw, sh, shift, sy, pw, sh);
        }
        var bars = 4 + (Math.random() * 6 | 0);
        for (var b = 0; b < bars; b++) {
          var by = Math.random() * ph;
          var bh = (1 + Math.random() * 10) * dpr;
          var r = Math.random();
          ctx.fillStyle = r < 0.35 ? 'rgba(255,255,255,.14)' : (r < 0.65 ? 'rgba(255,40,20,.2)' : (r < 0.85 ? 'rgba(0,220,255,.18)' : 'rgba(0,0,0,.5)'));
          ctx.fillRect(0, by, pw, bh);
        }
        if (Math.random() < 0.35) {
          var bx = Math.random() * pw, by2 = Math.random() * ph;
          ctx.fillStyle = 'rgba(255,255,255,.12)';
          ctx.fillRect(bx, by2, pw * (0.05 + Math.random() * 0.2), (4 + Math.random() * 24) * dpr);
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function done() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stage.style.transform = '';
      stage.style.filter = '';
      stage.style.opacity = '';
      stage.style.transformOrigin = '';
      stage.style.visibility = '';
      extras.forEach(function (el) {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
        el.style.visibility = '';
      });
      document.body.classList.remove('rift');
      active = false;
      if (window.portfolioFlyIn) window.portfolioFlyIn();
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', function () {
    if (active) resize();
  });
})();
