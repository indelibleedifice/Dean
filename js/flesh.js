(function () {
  var canvas = document.getElementById('flesh');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, WV = 0, dpr = 1;
  var bg = document.createElement('canvas');
  var bgx = bg.getContext('2d');
  var eyes = [];
  var time = 0, last = 0, raf = 0;
  var scrollY = 0, curOff = 0;
  var ptr = { x: 0, y: 0, active: 0, target: 0 };
  var rnd = seed(77310);
  var TAU = Math.PI * 2;
  var skins = [
    ['#3a1518', '#1e0a0c'],
    ['#301013', '#170708'],
    ['#44191c', '#220b0d'],
    ['#280c0e', '#120506']
  ];
  var irises = [
    ['#8b968f', '#4d5c58', '#141919'],
    ['#9a8154', '#5e4a2a', '#1d150a'],
    ['#6c9184', '#33544a', '#0f1d19'],
    ['#5f7386', '#2f4050', '#0d151d']
  ];

  // seed(77310) -> same wall on every load
  function seed(s) {
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Wall

  function quadPoint(p0, p1, p2, u) {
    var m = 1 - u;
    return {
      x: m * m * p0.x + 2 * m * u * p1.x + u * u * p2.x,
      y: m * m * p0.y + 2 * m * u * p1.y + u * u * p2.y
    };
  }

  function drawPore(x, y, r) {
    var g = bgx.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, 'rgba(2,0,1,.85)');
    g.addColorStop(0.55, 'rgba(20,4,6,.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    bgx.fillStyle = g;
    bgx.beginPath();
    bgx.ellipse(x, y, r, r * 0.72, 0, 0, TAU);
    bgx.fill();
    bgx.beginPath();
    bgx.ellipse(x, y - r * 0.35, r * 1.05, r * 0.5, 0, Math.PI * 1.05, Math.PI * 1.95);
    bgx.strokeStyle = 'rgba(255,164,142,.22)';
    bgx.lineWidth = 1;
    bgx.stroke();
  }

  function paintWall() {
    var g = bgx.createLinearGradient(0, 0, 0, WV);
    g.addColorStop(0, '#1e0709');
    g.addColorStop(0.4, '#140506');
    g.addColorStop(0.75, '#0d0304');
    g.addColorStop(1, '#060203');
    bgx.fillStyle = g;
    bgx.fillRect(0, 0, W, WV);

    for (var L = 0; L < 22; L++) {
      var lx = rnd() * W, ly = rnd() * WV;
      var lr = 70 + rnd() * 200;
      var lg = bgx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      var light = rnd() < 0.45;
      lg.addColorStop(0, light ? 'rgba(122,30,32,' + (0.1 + rnd() * 0.14) + ')' : 'rgba(0,0,0,' + (0.2 + rnd() * 0.24) + ')');
      lg.addColorStop(0.6, light ? 'rgba(80,18,22,.05)' : 'rgba(0,0,0,.08)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      bgx.fillStyle = lg;
      bgx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    }

    for (var i = 0; i < 34; i++) {
      var sx = rnd() * W, sy = rnd() * WV;
      var ang = (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.55) + (rnd() < 0.5 ? 0 : Math.PI);
      var len = 170 + rnd() * 420;
      var bend = (rnd() - 0.5) * len * 0.55;
      var width = 10 + rnd() * 34;
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var w = function (px, py) { return { x: sx + px * ca - py * sa, y: sy + px * sa + py * ca }; };

      bgx.beginPath();
      var p0 = w(0, 0), p1 = w(len / 2, bend), p2 = w(len, 0);
      bgx.moveTo(p0.x + (p1.x - p0.x) * 0.25, p0.y + (p1.y - p0.y) * 0.25);
      bgx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      bgx.strokeStyle = 'rgba(3,1,2,.55)';
      bgx.lineWidth = width + 6;
      bgx.lineCap = 'round';
      bgx.stroke();

      var n = Math.max(3, Math.round(width / 4.5));
      for (var k = 0; k < n; k++) {
        var off = (k / (n - 1) - 0.5) * width;
        var a0 = w(0, off), a1 = w(len / 2, bend + off), a2 = w(len, off);
        bgx.beginPath();
        bgx.moveTo(a0.x, a0.y);
        bgx.quadraticCurveTo(a1.x, a1.y, a2.x, a2.y);
        if (k % 4 === 1) {
          bgx.strokeStyle = 'rgba(238,128,116,' + (0.05 + rnd() * 0.09) + ')';
          bgx.lineWidth = 1 + rnd() * 2;
        } else {
          bgx.strokeStyle = 'rgba(128,20,26,' + (0.1 + rnd() * 0.2) + ')';
          bgx.lineWidth = 1.5 + rnd() * 3.5;
        }
        bgx.stroke();
      }

      for (var st = 0; st < 5; st++) {
        var u = 0.1 + rnd() * 0.8;
        var oo = (rnd() - 0.5) * width * 0.7;
        var hx = w(len * u, 2 * u * (1 - u) * bend + oo);
        var hx2 = w(len * (u + 0.06), 2 * (u + 0.06) * (1 - u - 0.06) * bend + oo);
        bgx.beginPath();
        bgx.moveTo(hx.x, hx.y);
        bgx.lineTo(hx2.x, hx2.y);
        bgx.strokeStyle = 'rgba(255,170,150,' + (0.06 + rnd() * 0.08) + ')';
        bgx.lineWidth = 1 + rnd() * 1.6;
        bgx.stroke();
      }

      var au = rnd() * 0.8 + 0.1;
      var wp = w(len * au, 2 * au * (1 - au) * bend + width * 0.42);
      drawPore(wp.x, wp.y, 2.6 + rnd() * 3.2);
    }

    for (var c = 0; c < 14; c++) {
      var cx2 = rnd() * W, cy2 = rnd() * WV;
      var cl = 26 + rnd() * 54;
      var cAng = (rnd() - 0.5) * 1.5;
      var cdx = Math.cos(cAng), cdy = Math.sin(cAng);
      var cnx = -cdy, cny = cdx;
      var bulge = cl * (0.16 + rnd() * 0.14);
      bgx.beginPath();
      bgx.moveTo(cx2 - cdx * cl, cy2 - cdy * cl);
      bgx.quadraticCurveTo(cx2 + cnx * bulge, cy2 + cny * bulge, cx2 + cdx * cl, cy2 + cdy * cl);
      bgx.quadraticCurveTo(cx2 - cnx * bulge * 0.85, cy2 - cny * bulge * 0.85, cx2 - cdx * cl, cy2 - cdy * cl);
      bgx.fillStyle = 'rgba(8,2,3,.78)';
      bgx.fill();
      bgx.strokeStyle = 'rgba(190,76,66,.26)';
      bgx.lineWidth = 1.5;
      bgx.stroke();
      drawPore(cx2 + cdx * cl, cy2 + cdy * cl, 2.2 + rnd() * 2.4);
    }

    for (var j = 0; j < 110; j++) {
      var px = rnd() * W, py = rnd() * WV;
      var pr = 20 + rnd() * 120;
      var pg = bgx.createRadialGradient(px, py, 0, px, py, pr);
      if (rnd() < 0.55) {
        pg.addColorStop(0, 'rgba(0,0,0,' + (0.16 + rnd() * 0.28) + ')');
      } else {
        pg.addColorStop(0, 'rgba(150,28,32,' + (0.06 + rnd() * 0.12) + ')');
      }
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      bgx.fillStyle = pg;
      bgx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    for (var p2 = 0; p2 < 420; p2++) {
      var qx = rnd() * W, qy = rnd() * WV;
      bgx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.24)' : 'rgba(196,84,74,.1)';
      bgx.fillRect(qx, qy, 1 + rnd() * 2, 1 + rnd() * 1.4);
    }

    for (var s = 0; s < 60; s++) {
      var wx = rnd() * W, wy = rnd() * WV;
      var wl = 16 + rnd() * 60;
      bgx.beginPath();
      bgx.moveTo(wx, wy);
      bgx.quadraticCurveTo(wx + wl * 0.5, wy - 2 - rnd() * 4, wx + wl, wy + (rnd() - 0.5) * 5);
      bgx.strokeStyle = 'rgba(255,186,170,' + (0.04 + rnd() * 0.07) + ')';
      bgx.lineWidth = 1 + rnd() * 1.6;
      bgx.stroke();
    }

    var vg = bgx.createRadialGradient(W / 2, WV * 0.5, Math.min(W, WV) * 0.18, W / 2, WV * 0.5, Math.max(W, WV) * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.55, 'rgba(0,0,0,.34)');
    vg.addColorStop(1, 'rgba(0,0,0,.84)');
    bgx.fillStyle = vg;
    bgx.fillRect(0, 0, W, WV);
  }

  // Eyes

  function makeVeins() {
    var veins = [];
    for (var v = 0; v < 7; v++) {
      var a = rnd() * TAU;
      var pts = [[Math.cos(a) * 0.98, Math.sin(a) * 0.98]];
      for (var k = 1; k < 6; k++) {
        var d = 0.98 - k * 0.13;
        var aa = a + (rnd() - 0.5) * 0.9;
        pts.push([Math.cos(aa) * d, Math.sin(aa) * d]);
      }
      veins.push(pts);
    }
    return veins;
  }

  function layoutEyes() {
    eyes = [];
    var target = Math.max(8, Math.min(18, Math.round(W * WV / 82000)));
    function addEye(minY, maxY) {
      for (var t2 = 0; t2 < 60; t2++) {
        var t = rnd();
        var r = (15 + t * t * 52) * (W < 700 ? 0.82 : 1);
        var x = r * 1.5 + rnd() * Math.max(1, W - r * 3);
        var yMin = Math.max(r * 1.5, minY === undefined ? r * 1.5 : minY);
        var yMax = Math.min(WV - r * 1.5, maxY === undefined ? WV - r * 1.5 : maxY);
        if (yMax <= yMin) continue;
        var y = yMin + rnd() * (yMax - yMin);
        var ok = true;
        for (var i = 0; i < eyes.length; i++) {
          var dx = eyes[i].x - x, dy = eyes[i].y - y;
          if (dx * dx + dy * dy < Math.pow((eyes[i].r + r) * 1.7, 2)) { ok = false; break; }
        }
        if (!ok) continue;
        eyes.push({
          x: x, y: y, r: r,
          tilt: (rnd() - 0.5) * 0.5,
          sk: skins[Math.floor(rnd() * skins.length)],
          ir: irises[Math.floor(rnd() * irises.length)],
          veins: makeVeins(),
          blink: 0, blinkStart: 0,
          nextBlink: rnd() * 5,
          gx: 0, gy: 0, tgx: 0, tgy: 0,
          nextGaze: rnd() * 2,
          seed: rnd() * 10
        });
        return true;
      }
      return false;
    }
    var guard = 0;
    while (eyes.length < target && guard < target * 40) { guard++; addEye(); }
    var bottomCount = 0;
    for (var e = 0; e < eyes.length; e++) if (eyes[e].y > WV * 0.66) bottomCount++;
    var need = Math.max(0, 3 - bottomCount);
    for (var k2 = 0; k2 < need; k2++) addEye(WV * 0.68, WV * 0.94);
    eyes.sort(function (a, b) { return a.r - b.r; });
  }

  function lidPath(open) {
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-0.55, -0.88 * open, 0.55, -0.88 * open, 1, 0);
    ctx.bezierCurveTo(0.55, 0.66 * open, -0.55, 0.66 * open, -1, 0);
    ctx.closePath();
  }

  function drawEye(e) {
    var open = 1 - e.blink * 0.94;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.tilt);
    ctx.scale(e.r, e.r);

    var mound = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 1.6);
    mound.addColorStop(0, e.sk[0]);
    mound.addColorStop(0.55, e.sk[0]);
    mound.addColorStop(0.8, e.sk[1]);
    mound.addColorStop(1, 'rgba(24,6,8,0)');
    ctx.fillStyle = mound;
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, TAU);
    ctx.fill();

    ctx.lineWidth = 0.085;
    ctx.strokeStyle = 'rgba(4,1,2,.6)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.18, 1.05 * Math.PI, 1.95 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,150,132,.2)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, 1.12, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92,28,32,.55)';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, 1.16, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();

    lidPath(open);
    ctx.save();
    ctx.clip();

    var gscl = ctx.createRadialGradient(-0.24, -0.28, 0.04, 0, 0, 1.12);
    gscl.addColorStop(0, '#87786b');
    gscl.addColorStop(0.5, '#564740');
    gscl.addColorStop(1, '#261513');
    ctx.fillStyle = gscl;
    ctx.fillRect(-1.05, -1.05, 2.1, 2.1);

    var red = ctx.createRadialGradient(0, 0, 0.4, 0, 0, 1.06);
    red.addColorStop(0, 'rgba(150,24,24,0)');
    red.addColorStop(0.68, 'rgba(150,24,24,.2)');
    red.addColorStop(1, 'rgba(164,20,20,.52)');
    ctx.fillStyle = red;
    ctx.fillRect(-1.05, -1.05, 2.1, 2.1);

    var px = 0, py = 0;
    if (ptr.active > 0.02) {
      var ddx = ptr.x - e.x, ddy = (ptr.y + curOff) - e.y;
      var dd = Math.sqrt(ddx * ddx + ddy * ddy) + 1;
      var wt = ptr.active * Math.max(0, 1 - dd / (Math.max(W, H) * 0.55));
      px = (ddx / dd) * 0.5 * wt;
      py = (ddy / dd) * 0.42 * wt;
    }
    var gx = e.gx * 0.46 + px * 0.4;
    var gy = e.gy * 0.4 + py * 0.34;
    var gm = Math.sqrt(gx * gx + gy * gy);
    if (gm > 0.52) { gx *= 0.52 / gm; gy *= 0.52 / gm; }

    ctx.strokeStyle = 'rgba(150,20,20,.62)';
    ctx.lineWidth = 0.021;
    ctx.lineCap = 'round';
    for (var v = 0; v < e.veins.length; v++) {
      var pts = e.veins[v];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(gx, gy);
    var giris = ctx.createRadialGradient(0.06, -0.07, 0.04, 0, 0, 0.47);
    giris.addColorStop(0, e.ir[0]);
    giris.addColorStop(0.42, e.ir[1]);
    giris.addColorStop(0.78, e.ir[1]);
    giris.addColorStop(1, e.ir[2]);
    ctx.fillStyle = giris;
    ctx.beginPath();
    ctx.arc(0, 0, 0.47, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,.26)';
    ctx.lineWidth = 0.012;
    for (var q = 0; q < 18; q++) {
      var a = q * TAU / 18 + e.seed;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 0.22, Math.sin(a) * 0.22);
      ctx.lineTo(Math.cos(a) * 0.43, Math.sin(a) * 0.43);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(3,4,5,.85)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, 0.455, 0, TAU);
    ctx.stroke();

    ctx.fillStyle = '#020203';
    ctx.beginPath();
    ctx.arc(0, 0, 0.17, 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(236,240,234,.86)';
    ctx.beginPath();
    ctx.ellipse(-0.16, -0.19, 0.09, 0.062, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(236,240,234,.34)';
    ctx.beginPath();
    ctx.arc(0.14, 0.16, 0.035, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    lidPath(open);
    ctx.arc(0, 0, 1.3, 0, TAU, true);
    var lid = ctx.createRadialGradient(0, 0, 0.55, 0, 0, 1.3);
    lid.addColorStop(0, e.sk[1]);
    lid.addColorStop(0.5, e.sk[0]);
    lid.addColorStop(0.78, e.sk[1]);
    lid.addColorStop(1, 'rgba(24,6,8,0)');
    ctx.fillStyle = lid;
    ctx.fill('evenodd');

    lidPath(open);
    ctx.strokeStyle = 'rgba(0,0,0,.62)';
    ctx.lineWidth = 0.03;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-0.55, -0.88 * open, 0.55, -0.88 * open, 1, 0);
    ctx.strokeStyle = 'rgba(255,172,152,.2)';
    ctx.lineWidth = 0.022;
    ctx.stroke();

    if (e.blink > 0.82) {
      ctx.beginPath();
      ctx.moveTo(-0.92, -0.02);
      ctx.quadraticCurveTo(0, 0.1, 0.92, -0.02);
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 0.03;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Frame

  function scrollOffset() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    return p * (WV - H) * 0.85;
  }

  function step(dt) {
    time += dt;
    for (var i = 0; i < eyes.length; i++) {
      var e = eyes[i];
      if (e.blinkStart > 0) {
        var el = time - e.blinkStart;
        var b;
        if (el < 0.065) b = el / 0.065;
        else if (el < 0.11) b = 1;
        else if (el < 0.3) b = 1 - (el - 0.11) / 0.19;
        else {
          b = 0;
          e.blinkStart = 0;
          e.nextBlink = time + 1.9 + rnd() * 5.5;
          if (rnd() < 0.22) e.nextBlink = time + 0.3;
        }
        b = Math.max(0, Math.min(1, b));
        e.blink = b * b * (3 - 2 * b);
      } else if (time > e.nextBlink && !reduce) {
        e.blinkStart = time;
      }
      if (time > e.nextGaze) {
        e.tgx = (rnd() - 0.5) * 1.3;
        e.tgy = (rnd() - 0.5) * 1.05;
        e.nextGaze = time + 0.45 + rnd() * 1.15;
      }
      var k = Math.min(1, dt * 15);
      e.gx += (e.tgx - e.gx) * k;
      e.gy += (e.tgy - e.gy) * k;
    }
    if (!reduce) scrollY += (window.scrollY - scrollY) * 0.14;
    else scrollY = window.scrollY;
    ptr.active += (ptr.target - ptr.active) * 0.05;
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var off = scrollOffset();
    curOff = off;
    ctx.save();
    ctx.translate(0, -off);
    ctx.drawImage(bg, 0, 0, W, WV);
    for (var i = 0; i < eyes.length; i++) {
      var e = eyes[i];
      if (e.y + e.r * 1.6 > off && e.y - e.r * 1.6 < off + H) drawEye(e);
    }
    ctx.restore();
  }

  var acc = 0;
  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc >= 1 / 24) {
      step(acc);
      draw();
      acc = 0;
    }
    raf = (!document.hidden) ? requestAnimationFrame(frame) : 0;
  }

  function start() {
    if (reduce || raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    WV = Math.round(H * 1.5);
    var area = W * WV * dpr * dpr;
    if (area > 3.2e6) dpr *= Math.sqrt(3.2e6 / area);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg.width = Math.max(1, Math.round(W * dpr));
    bg.height = Math.max(1, Math.round(WV * dpr));
    bgx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintWall();
    layoutEyes();
  }

  window.addEventListener('pointermove', function (e) {
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.target = 1;
  }, { passive: true });
  document.addEventListener('pointerleave', function () { ptr.target = 0; });
  window.addEventListener('blur', function () { ptr.target = 0; });
  window.addEventListener('pointerdown', function (e) {
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.target = 1;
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
      if (!booted) return;
      build();
      if (reduce) draw();
    }, 160);
  });

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    build();
    last = 0;
    if (reduce) draw(); else start();
  }
  function pastHero() {
    return window.scrollY > window.innerHeight * 0.3;
  }
  window.addEventListener('scroll', function () {
    if (!booted && pastHero()) boot();
  }, { passive: true });
  if (pastHero()) boot();
})();
