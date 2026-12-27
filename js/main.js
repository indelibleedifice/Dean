(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Clock

  var clock = document.getElementById('clock');
  if (clock) {
    var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false });
    function tickClock() { clock.textContent = fmt.format(new Date()); }
    tickClock();
    setInterval(tickClock, 10000);
  }

  // Scroll state

  var bar = document.getElementById('progress');
  var pct = document.getElementById('pct');
  var top = document.getElementById('topbar');
  var queued = false;
  var lastY = window.scrollY;
  var vel = 0;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      vel += (y - lastY) * 0.5;
      lastY = y;
      queued = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
      kickTicker();
      if (pct) pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
      if (top) top.classList.toggle('scrolled', y > 30);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // Ticker speed

  var track = document.querySelector('.ticker-track');
  var tickAnim = (track && track.getAnimations && !reduce) ? track.getAnimations()[0] : null;
  var tickRaf = 0;
  function tickRate() {
    vel += (0 - vel) * 0.08;
    var rate = 1 + Math.min(6, Math.abs(vel) * 0.12);
    if (tickAnim) {
      if (tickAnim.updatePlaybackRate) tickAnim.updatePlaybackRate(rate); else tickAnim.playbackRate = rate;
    }
    if (Math.abs(vel) > 0.08 || Math.abs(rate - 1) > 0.02) {
      tickRaf = requestAnimationFrame(tickRate);
    } else {
      tickRaf = 0;
      if (tickAnim) {
        if (tickAnim.updatePlaybackRate) tickAnim.updatePlaybackRate(1); else tickAnim.playbackRate = 1;
      }
    }
  }
  function kickTicker() {
    if (!tickAnim || tickRaf) return;
    tickRaf = requestAnimationFrame(tickRate);
  }

  // Rotating line

  var rot = document.getElementById('rot');
  if (rot) {
    var phrases = ['Android developer.', 'backend developer.', 'security work.'];
    var idx = 0;
    setInterval(function () {
      if (document.hidden) return;
      idx = (idx + 1) % phrases.length;
      if (reduce) { rot.textContent = phrases[idx]; return; }
      rot.classList.remove('settle', 'in');
      rot.classList.add('out');
      setTimeout(function () {
        rot.textContent = phrases[idx];
        rot.classList.remove('out');
        rot.classList.add('in');
        void rot.offsetWidth;
        rot.classList.add('settle');
      }, 330);
    }, 2900);
  }

  // Project rows

  var heads = Array.prototype.slice.call(document.querySelectorAll('.proj-head'));
  function closeAll(except) {
    heads.forEach(function (h) {
      if (h === except) return;
      h.setAttribute('aria-expanded', 'false');
      h.closest('.proj').classList.remove('open');
    });
  }
  heads.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.proj');
      var open = item.classList.contains('open');
      closeAll(btn);
      item.classList.toggle('open', !open);
      btn.setAttribute('aria-expanded', String(!open));
      if (!open) {
        setTimeout(function () {
          var r = item.getBoundingClientRect();
          var over = r.bottom - (window.innerHeight - 16);
          if (over > 0) {
            var by = Math.min(over, Math.max(0, r.top - 16));
            if (by > 0) window.scrollBy({ top: by, behavior: reduce ? 'auto' : 'smooth' });
          }
        }, 180);
      }
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll(null);
  });

  // Email copy

  var mails = Array.prototype.slice.call(document.querySelectorAll('a[href^="mailto:"]'));
  mails.forEach(function (a) {
    a.addEventListener('click', function () {
      var addr = a.getAttribute('href').replace(/^mailto:/, '');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(addr).catch(function () {});
      }
      a.classList.remove('copied');
      void a.offsetWidth;
      a.classList.add('copied');
      setTimeout(function () { a.classList.remove('copied'); }, 850);
    });
  });

  // Fly in

  var launched = [];
  var nameEl = document.querySelector('.name');
  function inkName() {
    if (!nameEl || reduce) return;
    nameEl.classList.remove('ink-run');
    void nameEl.offsetWidth;
    nameEl.classList.add('ink-run');
  }
  function flyIn() {
    inkName();
    if (reduce || typeof Element.prototype.animate !== 'function') return;
    launched.forEach(function (a) { a.cancel(); });
    launched = [];
    var sels = '.top, .eyebrow, .lede, .rot, .ticker, .sec-head, .proj, .about-body p:not(:empty), .foot > *';
    var els = Array.prototype.slice.call(document.querySelectorAll(sels));
    var span = Math.max(window.innerWidth, window.innerHeight);
    els.forEach(function (el, i) {
      var ang = Math.random() * Math.PI * 2;
      var dist = span * (0.45 + Math.random() * 0.65);
      var dx = Math.cos(ang) * dist;
      var dy = Math.sin(ang) * dist;
      var rot = (Math.random() - 0.5) * 46;
      var sc = 0.5 + Math.random() * 0.6;
      try {
        var a = el.animate([
          { transform: 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) rotate(' + rot.toFixed(1) + 'deg) scale(' + sc.toFixed(2) + ')', opacity: 0 },
          { transform: 'none', opacity: 1 }
        ], {
          duration: 780 + Math.random() * 620,
          delay: Math.random() * 420 + i * 14,
          easing: 'cubic-bezier(.16,.84,.24,1)',
          fill: 'backwards'
        });
        launched.push(a);
      } catch (err) {}
    });
  }
  window.portfolioFlyIn = flyIn;

  var gate = document.getElementById('gate');
  var triedFly = false;
  window.addEventListener('load', function () {
    if (triedFly || document.body.classList.contains('rift')) return;
    triedFly = true;
    if (window.__boot) {
      window.__boot.onDone = flyIn;
      return;
    }
    setTimeout(flyIn, 80);
  });

  // Gate

  var attempts = 0;
  var breached = false;
  var lastTry = 0;
  var resetTimer = 0;
  function atBottom() {
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
  }
  function armed(on) {
    if (!gate || breached) return;
    gate.classList.toggle('armed', on);
  }
  function tryPast() {
    if (breached || !gate) return;
    var now = performance.now();
    if (now - lastTry < 380) return;
    lastTry = now;
    attempts++;
    gate.classList.add('armed');
    gate.dataset.n = String(Math.min(3, attempts));
    clearTimeout(resetTimer);
    if (attempts >= 3) {
      breach();
      return;
    }
    resetTimer = setTimeout(function () {
      attempts = 0;
      gate.dataset.n = '0';
      if (!atBottom()) gate.classList.remove('armed');
    }, 950);
  }
  function breach() {
    breached = true;
    attempts = 3;
    gate.dataset.n = '3';
    gate.classList.add('broken');
    setTimeout(function () {
      gate.classList.remove('broken', 'armed');
      gate.dataset.n = '0';
    }, 540);
    document.body.classList.add('breached');
    var b = document.getElementById('breach');
    if (b) setTimeout(function () {
      b.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 70);
  }
  window.addEventListener('wheel', function (e) {
    if (e.deltaY > 0 && atBottom()) tryPast();
  }, { passive: true });
  var tStartY = null;
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length === 1) tStartY = e.touches[0].clientY; else tStartY = null;
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (tStartY === null || e.touches.length !== 1) return;
    if (tStartY - e.touches[0].clientY > 14 && atBottom()) {
      tStartY = null;
      tryPast();
    }
  }, { passive: true });
  window.addEventListener('touchcancel', function () { tStartY = null; }, { passive: true });
  window.addEventListener('keydown', function (e) {
    if ((e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') && atBottom()) tryPast();
  });
  function gateArmOnScroll() {
    if (breached) return;
    if (atBottom()) armed(true);
    else if (attempts === 0) armed(false);
  }
  window.addEventListener('scroll', gateArmOnScroll, { passive: true });
  gateArmOnScroll();

  // Vault

  var vaultForm = document.getElementById('vaultForm');
  var vaultInput = document.getElementById('vaultInput');
  var vaultDoc = document.getElementById('vaultDoc');
  var vaultFrame = document.getElementById('vaultFrame');
  var VAULT_PASS = 'dean';
  if (vaultForm) {
    vaultForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (vaultInput.value === VAULT_PASS) {
        vaultForm.classList.remove('deny');
        vaultForm.classList.add('granted');
        vaultDoc.classList.add('open');
        if (vaultFrame && !vaultFrame.getAttribute('src')) {
          vaultFrame.setAttribute('src', vaultFrame.getAttribute('data-src'));
        }
        vaultInput.blur();
      } else {
        vaultForm.classList.remove('deny');
        void vaultForm.offsetWidth;
        vaultForm.classList.add('deny');
        vaultInput.value = '';
      }
    });
  }
})();
