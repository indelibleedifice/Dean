(function () {
  var canvas = document.getElementById('smoke');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cols = 0, rows = 0, n = 0;
  var dA = null, dB = null, tmp = null;
  var img = null, out = null;
  var scA = null, ccA = null;
  var SIN = new Float32Array(1024);
  for (var si = 0; si < 1024; si++) SIN[si] = Math.sin(si / 1024 * Math.PI * 2);
  // sn(Math.PI / 2) -> 1
  function sn(x) { return SIN[((x * 162.97466) | 0) & 1023]; }
  function cn(x) { return SIN[(((x * 162.97466) | 0) + 256) & 1023]; }

  var time = 0, last = 0, acc = 0, raf = 0;
  var ptr = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, down: 0 };
  var wind = 0, lastSY = 0;
  var vents = [
    { x: 0.1, y: 1.0, r: 0.028, k: 0.24, ph: 0.2 },
    { x: 0.29, y: 1.03, r: 0.03, k: 0.26, ph: 1.1 },
    { x: 0.5, y: 1.0, r: 0.026, k: 0.22, ph: 1.9 },
    { x: 0.7, y: 1.03, r: 0.03, k: 0.25, ph: 2.8 },
    { x: 0.9, y: 1.0, r: 0.028, k: 0.23, ph: 3.6 },
    { x: 0.2, y: 0.5, r: 0.02, k: 0.14, ph: 4.4 },
    { x: 0.43, y: 0.42, r: 0.02, k: 0.13, ph: 5.1 },
    { x: 0.72, y: 0.46, r: 0.02, k: 0.14, ph: 5.8 },
    { x: 0.88, y: 0.58, r: 0.019, k: 0.12, ph: 6.5 }
  ];

  function build() {
    var w = canvas.clientWidth || window.innerWidth;
    var h = canvas.clientHeight || window.innerHeight;
    cols = Math.max(60, Math.min(190, Math.round(w / 6)));
    rows = Math.max(60, Math.min(190, Math.round(cols * h / w)));
    n = cols * rows;
    canvas.width = cols;
    canvas.height = rows;
    dA = new Float32Array(n);
    dB = new Float32Array(n);
    tmp = new Float32Array(n);
    scA = new Float32Array(cols);
    ccA = new Float32Array(cols);
    img = ctx.createImageData(cols, rows);
    out = img.data;
    for (var i = 3; i < out.length; i += 4) out[i] = 255;
  }

  function addBlob(cx, cy, rad, amount) {
    var r2 = rad * rad;
    var x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(cols - 1, Math.ceil(cx + rad));
    var y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(rows - 1, Math.ceil(cy + rad));
    for (var y = y0; y <= y1; y++) {
      var dy = y - cy;
      for (var x = x0; x <= x1; x++) {
        var dx = x - cx;
        var d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        dA[y * cols + x] += amount * Math.exp(-d2 / (r2 * 0.42));
      }
    }
  }

  function step(dt) {
    time += dt;
    var t = time;
    var pcx = ptr.x * cols, pcy = ptr.y * rows;
    var mcx = ptr.px * cols, mcy = ptr.py * rows;
    var travel = Math.sqrt((pcx - mcx) * (pcx - mcx) + (pcy - mcy) * (pcy - mcy));
    if (travel > 0.5) {
      var steps = Math.min(4, Math.ceil(travel / 2.5));
      var amt = Math.min(0.03, 0.004 + travel * 0.0025) * (1 + ptr.down * 0.5);
      for (var s = 0; s < steps; s++) {
        var f = (s + 1) / steps;
        addBlob(mcx + (pcx - mcx) * f, mcy + (pcy - mcy) * f, 1.4, amt);
      }
    }
    ptr.px += (ptr.x - ptr.px) * 0.35;
    ptr.py += (ptr.y - ptr.py) * 0.35;

    for (var v = 0; v < vents.length; v++) {
      var vn = vents[v];
      var wob = Math.sin(t * 0.5 + vn.ph) * 0.03;
      var rad = vn.r * Math.min(cols, rows);
      var height = rows * 0.2;
      var vx2 = (vn.x + wob) * cols, vy2 = vn.y * rows;
      for (var p = 0; p < 2; p++) {
        var py2 = vy2 - (p / 2) * height;
        addBlob(vx2 + Math.sin(t * 1.1 + p * 1.7 + vn.ph) * 1.5, py2, rad, vn.k * (0.55 + 0.45 * Math.sin(t * 0.9 + p * 1.3 + vn.ph)));
      }
    }

    var decay = Math.pow(0.955, dt * 30);
    var rad2 = Math.min(cols, rows) * 0.2;
    var R2 = rad2 * rad2;
    var swirl = 0.55 + ptr.down * 0.4;
    var K = 0.026;

    for (var i = 0; i < cols; i++) {
      var u = i / cols;
      var aa = u * 6.3 + t * 0.17;
      scA[i] = sn(aa);
      ccA[i] = cn(aa);
    }

    var dst = dB;
    for (var y = 0; y < rows; y++) {
      var vv = y / rows;
      var bb = vv * 5.1 - t * 0.14;
      var sb = sn(bb);
      var cb = cn(bb);
      var dyP = y - pcy;
      var rowOff = y * cols;
      for (var x = 0; x < cols; x++) {
        var u2 = x / cols;
        var C = (u2 + vv) * 9.4 + t * 0.24;
        var D = (u2 - vv) * 13.7 - t * 0.31;
        var E = (u2 * 25.3 + vv * 18.7) + t * 0.42;
        var F = (u2 * 31.1 - vv * 27.3) - t * 0.5;
        var cC = cn(C), sC = sn(C);
        var cD = cn(D), sD = sn(D);
        var cE = cn(E), sE = sn(E);

        var dv = -5.1 * scA[x] * sb + 4.7 * cC - 4.795 * sD + 0.26 * cE * 18.7;
        var du = 6.3 * ccA[x] * cb + 4.7 * cC + 4.795 * cD + 0.26 * cE * 25.3;
        var vx = dv * K * cols;
        var vy = -du * K * rows + wind - 2.1;

        var dxP = x - pcx;
        var d2 = dxP * dxP + dyP * dyP;
        if (d2 < R2) {
          var fall = Math.exp(-d2 / (R2 * 0.4));
          vx += -dyP * swirl * fall;
          vy += dxP * swirl * fall;
        }

        var fx = x - vx * dt;
        var fy = y - vy * dt;
        if (fx < 0) fx = 0; else if (fx > cols - 1.001) fx = cols - 1.001;
        if (fy < 0) fy = 0; else if (fy > rows - 1.001) fy = rows - 1.001;
        var ix = fx | 0, iy = fy | 0;
        var tx = fx - ix, ty = fy - iy;
        var i00 = iy * cols + ix;
        var w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;

        var val = (dA[i00] * w00 + dA[i00 + 1] * w10 + dA[i00 + cols] * w01 + dA[i00 + cols + 1] * w11) * decay;
        dst[rowOff + x] = val < 0.0015 ? 0 : val;
      }
    }

    var swap = dA; dA = dB; dB = swap;
    var fog = 0.0052;
    for (var fi = 0; fi < n; fi++) dA[fi] += fog;

    wind *= 0.92;
    ptr.down += (0 - ptr.down) * 0.1;
  }

  function render() {
    for (var i = 0, p = 0; i < n; i++, p += 4) {
      var d = dA[i];
      var a = 1 - Math.exp(-d * 2.0);
      if (a > 1) a = 1;
      var c = 196 + (a > 0.75 ? (a - 0.75) * 110 : 0);
      if (c > 228) c = 228;
      out[p] = c;
      out[p + 1] = c + 2;
      out[p + 2] = c + 1;
      out[p + 3] = a * 205;
    }
    ctx.putImageData(img, 0, 0);
  }

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc >= 1 / 30) {
      step(1 / 30);
      render();
      acc = 0;
    }
    raf = (!reduce && !document.hidden) ? requestAnimationFrame(frame) : 0;
  }

  function start() {
    if (reduce || raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('pointermove', function (e) {
    ptr.x = e.clientX / window.innerWidth;
    ptr.y = e.clientY / window.innerHeight;
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    ptr.x = e.clientX / window.innerWidth;
    ptr.y = e.clientY / window.innerHeight;
    ptr.down = 1;
    addBlob(ptr.x * cols, ptr.y * rows, Math.min(cols, rows) * 0.05, 0.35);
  }, { passive: true });

  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    var dy = y - lastSY;
    lastSY = y;
    wind += Math.max(-8, Math.min(8, -dy * 0.3));
    if (wind > 12) wind = 12;
    if (wind < -12) wind = -12;
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else {
      start();
    }
  });

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      build();
      if (reduce) { for (var i = 0; i < 70; i++) step(1 / 30); render(); }
    }, 150);
  });

  build();
  if (reduce) {
    for (var i = 0; i < 70; i++) step(1 / 30);
    render();
  } else {
    start();
  }
})();
