(function () {
  var boot = document.getElementById('boot');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.__boot = { onDone: null };
  if (!boot) { window.__boot = null; return; }
  if (reduce) {
    boot.remove();
    window.__boot = null;
    return;
  }

  // Edit the strings below to change the boot log

  var LINES = [
    { t: 'PHOENIX BIOS 4.0 Release 6.0', c: 'big', d: 120 },
    { t: 'Copyright (C) 1994-1996 Phoenix Technologies Ltd.', d: 70 },
    { t: '', d: 40 },
    { t: 'CPU : 486DX2 66MHz   Math Coprocessor : Present', d: 90 },
    { t: 'Memory Test : 65536K OK', d: 160 },
    { t: 'Detecting IDE Primary Master  ...  DEAN-HDD', d: 140 },
    { t: 'Detecting IDE Primary Slave   ...  None', d: 100 },
    { t: 'Verifying DMI Pool Data ......', d: 160 },
    { t: 'Booting from hard disk...', d: 220 },
    { t: '', d: 50 },
    { t: '[    0.000000] Linux version 6.6.0-dean (ttyS0)', d: 110 },
    { t: '[    0.184420] systemd[1]: Reached target Basic System.', d: 100 },
    { t: '[    0.421190] mounting /wall/flesh .................. ok', d: 120 },
    { t: '[    0.582774] loading vapor modules ................. ok', d: 120 },
    { t: '[    0.713330] starting terminus-wall.service ........ ok', c: 'warn', d: 170 },
    { t: '[    0.940115] starting rift.socket .................. ok', c: 'warn', d: 150 },
    { t: '***  BASIC V2  ***', c: 'big', d: 300 },
    { t: 'SYSTEM  38911 BYTES FREE', d: 150 },
    { t: 'READY.', d: 260 },
    { t: 'LOAD "PORTFOLIO",8,1', d: 180 },
    { t: 'SEARCHING FOR PORTFOLIO', d: 200 },
    { t: 'LOADING', d: 220 },
    { t: 'READY.', d: 200 },
    { t: 'RUN', d: 260 }
  ];

  var GLYPHS = '01#%&*+=<>/\\|_!?xZ';
  var log = document.getElementById('bootLog');
  document.body.classList.add('booting');

  function scramble(el, text, done) {
    if (!text.length) { el.textContent = ''; done(); return; }
    var total = Math.min(9, Math.max(3, Math.ceil(text.length / 7)));
    var step = 0;
    var timer = setInterval(function () {
      step++;
      var reveal = Math.floor(text.length * (step / total));
      var out = text.slice(0, reveal);
      for (var i = reveal; i < text.length; i++) {
        out += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (step >= total) {
        clearInterval(timer);
        el.textContent = text;
        done();
      }
    }, 26);
  }

  function glitchBurst() {
    if (!boot.classList.contains('out')) {
      boot.classList.add('glitch');
      setTimeout(function () { boot.classList.remove('glitch'); }, 70 + Math.random() * 70);
    }
    setTimeout(glitchBurst, 500 + Math.random() * 1100);
  }

  setTimeout(function () { boot.classList.add('open'); }, 60);
  setTimeout(glitchBurst, 700);

  var idx = 0;
  function nextLine() {
    if (idx >= LINES.length) { finishLines(); return; }
    var line = LINES[idx++];
    setTimeout(function () {
      var el = document.createElement('div');
      el.className = 'boot-line' + (line.c ? ' ' + line.c : '');
      log.appendChild(el);
      scramble(el, line.t, nextLine);
    }, line.d || 80);
  }

  function finishLines() {
    setTimeout(function () {
      boot.classList.add('glitch');
      setTimeout(function () {
        boot.classList.remove('glitch');
        boot.classList.add('out');
        setTimeout(function () {
          var cb = window.__boot && window.__boot.onDone;
          boot.remove();
          document.body.classList.remove('booting');
          window.__boot = null;
          if (cb) cb();
          else if (window.portfolioFlyIn) window.portfolioFlyIn();
        }, 500);
      }, 620);
    }, 520);
  }

  setTimeout(nextLine, 720);
})();
