(function () {
  var canvas = document.getElementById('street');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, dpr = 1, groundY = 0;
  var bg = document.createElement('canvas');
  var bgx = bg.getContext('2d');
  var signs = [], walkers = [], rain = [], splashes = [], cars = [], ripples = [];
  var flare = 0;
  var time = 0, last = 0, raf = 0, visible = true;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, active: 0, target: 0 };
  var rnd = seed(40417);

  // seed(40417) -> identical skyline on every load
  function seed(s) {
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Signs

  function rgba(rgb, a) {
    return 'rgba(' + rgb + ',' + a + ')';
  }

  function makeSign(x, y, w, h, color, vertical) {
    return {
      x: x, y: y, w: w, h: h, color: color[0], rgb: color[1], vertical: vertical,
      phase: rnd() * 100, rate: 0.4 + rnd() * 0.7,
      off: rnd() < 0.35 ? 0.15 : 0
    };
  }

  // flicker(2.0, 0.7) -> 1
  function flicker(t, rate, off) {
    var n = Math.sin(t * rate + off * 11.3) * Math.sin(t * rate * 2.7 + 1.9);
    var drop = Math.sin(t * 23.1 + off * 4.2) > 0.985 ? 0.25 : 1;
    if (n > 0.72) return 0.45 * drop;
    return (0.9 + n * 0.1) * drop;
  }

  function drawSign(s, t, alpha) {
    var lum = flicker(t, s.rate, s.phase) * alpha * (1 + flare * 0.2);
    if (lum > 1.05) lum = 1.05;
    if (lum <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(s.rgb, 0.9 * lum);
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.shadowBlur = 8;
    ctx.strokeStyle = rgba(s.rgb, 0.55 * lum);
    ctx.lineWidth = 1;
    if (s.vertical) {
      var n = Math.floor(s.h / (s.w * 0.9));
      for (var i = 0; i < n; i++) {
        var gy = s.y + s.w * 0.55 + i * s.w * 0.9;
        var gx = s.x + s.w * 0.28;
        var gw = s.w * 0.44;
        ctx.strokeRect(gx, gy, gw, gw * 0.82);
        ctx.beginPath();
        ctx.moveTo(gx, gy + gw * 0.3);
        ctx.lineTo(gx + gw * 0.5, gy + gw * 0.55);
        ctx.lineTo(gx, gy + gw * 0.8);
        ctx.stroke();
      }
    } else {
      drawEye(s, t, lum);
    }
    ctx.restore();
  }

  // beat near 1 -> lid closes to 8%
  function drawEye(s, t, lum) {
    var cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    var ew = s.w * 0.84, eh = s.h * 0.52;
    var beat = Math.sin(t * 1.3 + s.phase * 3.7);
    var open = 1 - 0.92 * Math.pow(Math.max(0, beat), 42);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, open);
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(-ew / 2, 0);
    ctx.quadraticCurveTo(0, -eh * 1.6, ew / 2, 0);
    ctx.quadraticCurveTo(0, eh * 1.6, -ew / 2, 0);
    ctx.fillStyle = rgba(s.rgb, 0.14 * lum);
    ctx.fill();
    ctx.strokeStyle = rgba(s.rgb, 0.95 * lum);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.shadowBlur = 6;
    ctx.strokeStyle = rgba(s.rgb, 0.8 * lum);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-ew * 0.07, 0, eh * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rgba(s.rgb, 0.95 * lum);
    ctx.beginPath();
    ctx.arc(-ew * 0.07, 0, eh * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Reflections

  function drawSignReflection(s, t) {
    var len = s.h + 26 + s.h * 0.8;
    var g = ctx.createLinearGradient(0, groundY, 0, groundY + len);
    g.addColorStop(0, rgba(s.rgb, 0.26 * flicker(t, s.rate, s.phase)));
    g.addColorStop(0.55, rgba(s.rgb, 0.07));
    g.addColorStop(1, rgba(s.rgb, 0));
    ctx.fillStyle = g;
    var slices = 5;
    for (var i = 0; i < slices; i++) {
      var yy = groundY + (len / slices) * i;
      var sway = Math.sin(t * 1.3 + i * 0.9 + s.x * 0.01) * (3 + i * 2.2);
      ctx.fillRect(s.x + s.w * 0.08 + sway, yy, s.w * 0.84, len / slices + 1);
    }
  }

  // Figures

  function drawWalker(w, t, reflection) {
    var S = w.size;
    var stride = Math.sin(w.phase);
    var bob = Math.abs(Math.cos(w.phase)) * 0.012;
    ctx.save();
    ctx.translate(w.x + (reflection ? Math.sin(t * 1.7 + w.seed) * 5 : 0), w.baseY);
    ctx.scale(w.dir * S, reflection ? -S * 0.52 : S);
    ctx.translate(0, reflection ? 0 : bob);

    var sway = Math.sin(w.phase * 2) * 0.028;
    ctx.fillStyle = reflection ? '#020507' : w.ink;

    // Duster coat: crisp shoulders, popped collar points, flared hem
    ctx.beginPath();
    ctx.moveTo(-0.145, -0.795);
    ctx.lineTo(-0.095, -0.865);
    ctx.lineTo(-0.045, -0.800);
    ctx.quadraticCurveTo(0, -0.782, 0.045, -0.800);
    ctx.lineTo(0.095, -0.865);
    ctx.lineTo(0.145, -0.795);
    ctx.quadraticCurveTo(0.180, -0.600, 0.225 - sway, -0.210);
    ctx.lineTo(0.180, -0.165);
    ctx.lineTo(0.020, -0.150);
    ctx.lineTo(-0.160, -0.170);
    ctx.lineTo(-0.225 - sway, -0.205);
    ctx.quadraticCurveTo(-0.180, -0.600, -0.145, -0.795);
    ctx.closePath();
    ctx.fill();

    // Lapels and front seam
    ctx.strokeStyle = rgba(w.rim, 0.42);
    ctx.lineWidth = 0.012;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.095, -0.865);
    ctx.lineTo(-0.024, -0.625);
    ctx.lineTo(0.0, -0.555);
    ctx.lineTo(0.024, -0.625);
    ctx.lineTo(0.095, -0.865);
    ctx.stroke();
    ctx.strokeStyle = rgba(w.rim, 0.28);
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(0.0, -0.555);
    ctx.lineTo(0.020 - sway * 0.5, -0.170);
    ctx.stroke();

    // Head
    ctx.fillStyle = reflection ? '#020507' : w.ink;
    ctx.beginPath();
    ctx.arc(0.005, -0.915, 0.072, 0, Math.PI * 2);
    ctx.fill();

    // Brim: flatter with crisp upturned tips
    ctx.beginPath();
    ctx.moveTo(-0.160, -0.952);
    ctx.quadraticCurveTo(-0.085, -0.970, 0.005, -0.962);
    ctx.quadraticCurveTo(0.095, -0.970, 0.170, -0.952);
    ctx.quadraticCurveTo(0.105, -0.922, 0.005, -0.925);
    ctx.quadraticCurveTo(-0.095, -0.922, -0.160, -0.952);
    ctx.closePath();
    ctx.fill();

    // Crown: tapered trapezoid with flat top and sharp sides
    ctx.beginPath();
    ctx.moveTo(-0.078, -0.950);
    ctx.lineTo(-0.058, -1.015);
    ctx.quadraticCurveTo(0.0, -1.032, 0.058, -1.015);
    ctx.lineTo(0.078, -0.950);
    ctx.closePath();
    ctx.fill();

    if (!reflection) {
      // Eyes
      ctx.strokeStyle = 'rgba(255,246,232,.86)';
      ctx.lineWidth = 0.009;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.050, -0.912);
      ctx.lineTo(-0.014, -0.900);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.014, -0.900);
      ctx.lineTo(0.050, -0.912);
      ctx.stroke();

      // Hat band
      ctx.strokeStyle = rgba(w.rim, 0.38);
      ctx.lineWidth = 0.008;
      ctx.beginPath();
      ctx.moveTo(-0.076, -0.952);
      ctx.lineTo(0.076, -0.952);
      ctx.stroke();

      // Legs
      var swing = stride * 0.3;
      ctx.strokeStyle = w.ink;
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.055;
      for (var i = 0; i < 2; i++) {
        var a = (i === 0 ? swing : -swing) * 1.3;
        ctx.beginPath();
        ctx.moveTo(i === 0 ? -0.07 : 0.07, -0.25);
        ctx.lineTo((i === 0 ? -0.07 : 0.07) + Math.sin(a) * 0.24, -0.25 + Math.cos(a) * 0.25);
        ctx.stroke();
      }

      // Right coat edge highlight
      ctx.strokeStyle = rgba(w.rim, 0.42);
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(0.145, -0.795);
      ctx.quadraticCurveTo(0.180, -0.600, 0.225 - sway, -0.210);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Skyline cache

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = Math.round(H * 0.73);
    bg.width = canvas.width;
    bg.height = canvas.height;
    bgx.setTransform(dpr, 0, 0, dpr, 0, 0);
    signs = [];
    drawSkyline();
    makeWeather();
  }

  function drawSkyline() {
    var g = bgx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, '#04070a');
    g.addColorStop(0.55, '#081019');
    g.addColorStop(1, '#101b24');
    bgx.fillStyle = g;
    bgx.fillRect(0, 0, W, H);

    var glow = bgx.createRadialGradient(W * 0.7, groundY, 0, W * 0.7, groundY, W * 0.45);
    glow.addColorStop(0, 'rgba(255,74,28,.14)');
    glow.addColorStop(0.5, 'rgba(75,214,196,.05)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    bgx.fillStyle = glow;
    bgx.fillRect(0, 0, W, H);

    var layers = [
      { hMin: 0.16, hMax: 0.38, wMin: 34, wMax: 96, ink: '#060c12', winA: 0.5 },
      { hMin: 0.24, hMax: 0.56, wMin: 52, wMax: 140, ink: '#03070b', winA: 0.62 }
    ];
    var signDone = false;
    for (var L = 0; L < layers.length; L++) {
      var ly = layers[L];
      var x = -rnd() * 60;
      while (x < W + 20) {
        var bw = ly.wMin + rnd() * (ly.wMax - ly.wMin);
        var bh = (ly.hMin + rnd() * (ly.hMax - ly.hMin)) * H;
        var top = groundY - bh;
        bgx.fillStyle = ly.ink;
        bgx.fillRect(x, top, bw, bh + 2);

        if (rnd() < 0.35) {
          bgx.fillRect(x + bw * 0.45, top - H * 0.03, 2, H * 0.03);
        }
        var cols = Math.max(1, Math.floor(bw / 15));
        var rows = Math.max(1, Math.floor(bh / 19));
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            if (rnd() < 0.72) continue;
            var lit = rnd();
            var col = lit < 0.72 ? '255,176,92' : (lit < 0.9 ? '82,214,200' : '236,229,214');
            bgx.fillStyle = rgba(col, ly.winA * (0.4 + rnd() * 0.6));
            bgx.fillRect(x + 5 + c * 15, top + 8 + r * 19, 5, 8);
          }
        }
        if (L === 1 && !signDone && bw > 60 && x > W * 0.2 && x < W * 0.78) {
          var ew = Math.min(Math.max(64, bw * 0.78), 120);
          var eh = Math.round(ew * 0.36);
          signs.push(makeSign(x + (bw - ew) / 2, top + bh * 0.14, ew, eh, ['#ff4a1c', '255,74,28'], false));
          signDone = true;
        }
        x += bw + 2 + rnd() * 14;
      }
    }
    if (!signDone) {
      signs.push(makeSign(W * 0.5, H * 0.16, 86, 31, ['#ff4a1c', '255,74,28'], false));
    }

    var wet = bgx.createLinearGradient(0, groundY, 0, H);
    wet.addColorStop(0, '#0a1218');
    wet.addColorStop(0.16, '#060b10');
    wet.addColorStop(1, '#020405');
    bgx.fillStyle = wet;
    bgx.fillRect(0, groundY, W, H - groundY);

    var curb = bgx.createLinearGradient(0, groundY - 2, 0, groundY + 26);
    curb.addColorStop(0, 'rgba(120,150,170,.28)');
    curb.addColorStop(1, 'rgba(120,150,170,0)');
    bgx.fillStyle = curb;
    bgx.fillRect(0, groundY - 2, W, 28);

    for (var i = 0; i < 14; i++) {
      var rx = rnd() * W;
      var rw = 30 + rnd() * 110;
      bgx.fillStyle = rgba(rnd() < 0.5 ? '255,74,28' : '75,214,196', 0.05 + rnd() * 0.05);
      bgx.fillRect(rx, groundY + 6 + rnd() * (H - groundY - 10), rw, 1.5);
    }
  }

  // Weather

  function makeWeather() {
    var n = Math.round(W * (H / 700) / 12);
    rain = [];
    for (var i = 0; i < n; i++) {
      var depth = rnd();
      rain.push({
        x: rnd() * (W + 200) - 100,
        y: rnd() * H,
        len: 6 + depth * 24,
        sp: 520 + depth * 900,
        drift: 110 + depth * 190,
        a: 0.08 + depth * 0.24,
        w: 0.5 + depth * 1.1
      });
    }
    var count = 3 + Math.floor(rnd() * 3);
    walkers = [];
    for (var k = 0; k < count; k++) {
      var d = 0.2 + rnd() * 0.8;
      walkers.push({
        x: rnd() * (W + 300) - 150,
        dir: rnd() < 0.5 ? 1 : -1,
        speed: 16 + rnd() * 26,
        depth: d,
        baseY: groundY + 8 + d * (H - groundY) * 0.42,
        size: (H * (0.17 + d * 0.16)),
        phase: rnd() * Math.PI * 2,
        step: 3.2 + rnd() * 1.4,
        ink: rnd() < 0.5 ? '#03070a' : '#050b10',
        rim: rnd() < 0.5 ? '75,214,196' : '255,74,28',
        seed: rnd() * 10
      });
    }
    walkers.sort(function (a, b) { return a.baseY - b.baseY; });
    splashes = [];
    cars = [];
  }

  function stepRain(dt) {
    for (var i = 0; i < rain.length; i++) {
      var r = rain[i];
      r.y += r.sp * dt;
      r.x += r.drift * dt;
      if (r.y > H) {
        r.y = -r.len - rnd() * 60;
        r.x = rnd() * (W + 200) - 100;
      }
      if (r.x > W + 120) r.x -= W + 240;
    }
    if (Math.random() < dt * 26) {
      splashes.push({
        x: rnd() * W,
        y: groundY + 10 + rnd() * (H - groundY - 8) * 0.7,
        life: 0,
        dur: 0.35 + rnd() * 0.35,
        w: 3 + rnd() * 7
      });
    }
    for (var j = splashes.length - 1; j >= 0; j--) {
      splashes[j].life += dt;
      if (splashes[j].life > splashes[j].dur) splashes.splice(j, 1);
    }
    for (var k = ripples.length - 1; k >= 0; k--) {
      ripples[k].age += dt;
      if (ripples[k].age > ripples[k].dur) ripples.splice(k, 1);
    }
    flare *= Math.pow(0.02, dt);
    if (flare < 0.01) flare = 0;
  }

  function drawRain(layer) {
    ctx.lineCap = 'butt';
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (var i = 0; i < rain.length; i++) {
        var r = rain[i];
        if ((r.len > 16) !== !!pass) continue;
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.drift * (r.len / r.sp), r.y - r.len);
      }
      ctx.strokeStyle = pass ? 'rgba(200,228,235,.2)' : 'rgba(160,196,210,.13)';
      ctx.lineWidth = pass ? 1.15 : 0.7;
      ctx.stroke();
    }
  }

  function drawSplashes(t) {
    for (var i = 0; i < splashes.length; i++) {
      var s = splashes[i];
      var p = s.life / s.dur;
      ctx.strokeStyle = 'rgba(190,220,230,' + (0.28 * (1 - p)) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x - s.w * p, s.y);
      ctx.lineTo(s.x, s.y - 1.5);
      ctx.lineTo(s.x + s.w * p, s.y);
      ctx.stroke();
    }
  }

  // Ripples

  function drawRipples() {
    for (var i = 0; i < ripples.length; i++) {
      var r = ripples[i];
      var p = r.age / r.dur;
      ctx.strokeStyle = rgba(r.rgb, (1 - p) * 0.24);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 8 + p * 70, 2.5 + p * 20, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Vehicles

  function stepCars(dt, t) {
    if (Math.random() < dt * 0.055) {
      var dir = Math.random() < 0.6 ? 1 : -1;
      cars.push({
        x: dir > 0 ? -140 : W + 140,
        y: groundY - H * (0.1 + Math.random() * 0.18),
        dir: dir,
        sp: 320 + Math.random() * 260,
        color: Math.random() < 0.5 ? '255,74,28' : '150,225,235',
        life: 0
      });
    }
    for (var i = cars.length - 1; i >= 0; i--) {
      var c = cars[i];
      c.x += c.dir * c.sp * dt;
      c.life += dt;
      if (c.x < -260 || c.x > W + 260) cars.splice(i, 1);
    }
  }

  function drawCars() {
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      var trail = c.dir * 150;
      var g = ctx.createLinearGradient(c.x, 0, c.x - trail, 0);
      g.addColorStop(0, 'rgba(' + c.color + ',.55)');
      g.addColorStop(1, 'rgba(' + c.color + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(c.x, c.x - trail), c.y, Math.abs(trail), 2);
      ctx.beginPath();
      ctx.fillStyle = 'rgba(235,250,255,.9)';
      ctx.arc(c.x, c.y + 1, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.ellipse(c.x - c.dir * 26, c.y - 2, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Frame

  function draw(t, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0, W, H);
    for (var s = 0; s < signs.length; s++) drawSignReflection(signs[s], t);
    for (var q = 0; q < signs.length; q++) drawSign(signs[q], t, 1);

    ctx.save();
    ctx.globalAlpha = 0.5;
    for (var w = 0; w < walkers.length; w++) {
      if (walkers[w].baseY - walkers[w].size * 1.0 < groundY) drawWalker(walkers[w], t, true);
    }
    ctx.restore();

    for (var w2 = 0; w2 < walkers.length; w2++) drawWalker(walkers[w2], t, false);

    drawCars();
    drawRain();
    drawSplashes(t);
    drawRipples();

    if (ptr.active > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var R = Math.min(W, H) * 0.42;
      var g = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, R);
      g.addColorStop(0, 'rgba(120,200,210,' + (0.024 * ptr.active) + ')');
      g.addColorStop(0.5, 'rgba(255,74,28,' + (0.012 * ptr.active) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ptr.x - R, ptr.y - R, R * 2, R * 2);
      ctx.restore();
    }

    var fog = ctx.createLinearGradient(0, groundY - H * 0.16, 0, groundY + 10);
    fog.addColorStop(0, 'rgba(120,160,175,0)');
    fog.addColorStop(1, 'rgba(120,160,175,' + (0.07 + Math.sin(t * 0.5) * 0.02) + ')');
    ctx.fillStyle = fog;
    ctx.fillRect(0, groundY - H * 0.16, W, H * 0.16 + 10);
  }

  function step(dt) {
    time += dt;
    for (var i = 0; i < walkers.length; i++) {
      var w = walkers[i];
      w.x += w.dir * w.speed * dt;
      w.phase += dt * w.step;
      if (w.dir > 0 && w.x - w.size * 0.4 > W + 20) w.x = -w.size * 0.4 - 20;
      if (w.dir < 0 && w.x + w.size * 0.4 < -20) w.x = W + w.size * 0.4 + 20;
    }
    stepRain(dt);
    stepCars(dt, time);
    ptr.x += (ptr.tx - ptr.x) * 0.08;
    ptr.y += (ptr.ty - ptr.y) * 0.08;
    ptr.active += (ptr.target - ptr.active) * 0.05;
  }

  var acc = 0;
  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc >= 1 / 30) {
      step(acc);
      draw(time, dt);
      acc = 0;
    }
    raf = (visible && !reduce) ? requestAnimationFrame(frame) : 0;
  }

  function start() {
    if (reduce || raf || !visible) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  // still() -> walkers caught mid-stride
  function still() {
    time = 7.3;
    for (var i = 0; i < walkers.length; i++) walkers[i].phase = i * 1.7 + 1.1;
    draw(time, 0);
  }

  window.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    ptr.tx = e.clientX - r.left;
    ptr.ty = e.clientY - r.top;
    ptr.target = 1;
  }, { passive: true });
  document.addEventListener('pointerleave', function () { ptr.target = 0; });
  window.addEventListener('blur', function () { ptr.target = 0; });
  window.addEventListener('pointerdown', function (e) {
    var r = canvas.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < groundY - 6) return;
    flare = 1;
    var cols = ['255,74,28', '75,214,196'];
    for (var i = 0; i < 2; i++) {
      ripples.push({ x: x, y: y, age: i * 0.12, dur: 0.9 + i * 0.25, rgb: cols[i] });
    }
  }, { passive: true });

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      build();
      if (reduce) still();
    }, 140);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }, { rootMargin: '60px' }).observe(canvas);
  }

  build();
  if (reduce) still(); else start();

  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      if (canvas.clientWidth === W && canvas.clientHeight === H) return;
      clearTimeout(rt);
      rt = setTimeout(function () { build(); if (reduce) still(); else start(); }, 120);
    }).observe(canvas);
  }
  window.addEventListener('load', function () { build(); if (!reduce) start(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { build(); if (reduce) still(); });
})();
