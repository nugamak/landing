/* OTCHive — one scroll clock for the film and its camera.
   The original clips contain an almost stationary wall. Move their crop too,
   including while the decoder is busy or only a poster can be displayed. */
(function (global, doc) {
  'use strict';

  var reduce = global.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = global.matchMedia('(max-width: 900px)');

  function saveData() {
    var c = navigator.connection;
    return !!(c && (c.saveData || /(^|[^0-9])2g/.test(c.effectiveType || '')));
  }

  var layer = doc.getElementById('hiveEnv');
  var vid = layer && layer.querySelector('video');
  var plane = layer && layer.querySelector('.hive-film');
  if (!vid || !plane) return;

  var requested = false;
  var ready = false, failed = false, rt = 0;
  var target = 0, current = 0, raf = 0;
  var pending = null, seekTimer = 0;

  function docProgress() {
    var max = global.hiveFlight?.endY || doc.documentElement.scrollHeight - global.innerHeight;
    if (max <= 0) return 0;
    var y = global.scrollY || doc.documentElement.scrollTop || 0;
    return Math.min(1, Math.max(0, y / max));
  }

  /* Scrubbable means more than "loaded": without a seekable range covering the
     clip, currentTime silently clamps to 0 and the layer would sit frozen on
     frame one while hiding a perfectly good fallback. */
  function scrubbable() {
    return vid.duration > 0 && vid.seekable && vid.seekable.length &&
           vid.seekable.end(vid.seekable.length - 1) >= vid.duration * 0.9;
  }

  // One decode at a time. Discard intermediate targets, never the final one.
  function flush() {
    clearTimeout(seekTimer);
    if (!ready || reduce.matches || pending == null || doc.hidden) return;
    if (vid.seeking) {
      seekTimer = setTimeout(flush, 150);
      return;
    }
    var t = pending;
    pending = null;
    if (Math.abs(vid.currentTime - t) < 0.001) return;
    try { vid.currentTime = t; } catch (_) { pending = t; }
  }

  vid.addEventListener('seeked', flush);
  vid.addEventListener('error', function () {
    if (!vid.hasAttribute('src')) return;
    failed = true;
    teardown();
    ensureRunning();
  });

  // The range can become seekable later than loadeddata, especially in iframes.
  ['loadeddata', 'progress', 'canplay', 'durationchange'].forEach(function (name) {
    vid.addEventListener(name, activate);
  });
  function activate() {
    if (ready || failed || reduce.matches || vid.readyState < 2 || !scrubbable()) return;
    vid.pause();
    ready = true;
    layer.dataset.state = 'live';
    ensureRunning();
  }

  function teardown() {
    ready = false;
    layer.dataset.state = 'off';
    clearTimeout(seekTimer);
    pending = null;
    cancelAnimationFrame(raf);
    raf = 0;
    if (glow) glow.style.opacity = '0';
  }

  // Pan continuously upwards as the reader moves down. A smooth lateral
  // curve reframes the cells between landings. Overscan covers every corner.
  var lastCameraTime = 0, lastPosition = -1;
  var path = [0, 0.095, 0.15, 0.027, -0.082, 0.03, 0.143, 0.064, -0.042, 0.085];
  function camera(p) {
    var u = p * (path.length - 1);
    var i = Math.min(path.length - 2, Math.floor(u)), t = u - i;
    var a = path[i], b = path[i + 1];
    var m = (b - path[Math.max(0, i - 1)]) / 2;
    var n = (path[Math.min(path.length - 1, i + 2)] - a) / 2;
    var x = a + t * (m + t * (3*(b-a) - 2*m - n + t * (2*(a-b) + m + n)));
    var y = 0.225 - 0.47 * p;
    var zoom = 1.48 + 0.05 * p - 0.147 * Math.sin(Math.PI * p);
    plane.style.transform = 'translate3d(' + (100*x).toFixed(3) + '%,'
      + (100*y).toFixed(3) + '%,0) scale(' + zoom.toFixed(5) + ')';
  }
  function videoStep(now) {
    target = docProgress();
    var dt = now - lastCameraTime;
    lastCameraTime = now;
    // Do not simulate extra ticks when a slow renderer skips a frame.
    if (dt >= 100 || Math.abs(target - current) > 0.2) current = target;
    else current += (target - current) * (1 - Math.exp(-dt / 43));
    if (Math.abs(target - current) < 0.0002) current = target;
    if (lastPosition !== current) {
      camera(current);
      lastPosition = current;
    }
    if (!ready) return;
    if (!vid.paused) vid.pause();
    // Decode the actual scroll position immediately. Both local cuts are
    // 24 fps. One seek per source frame is enough, even on a 120 Hz screen.
    var frameIndex = Math.floor(target * vid.duration * 24);
    pending = frameIndex ? Math.min(vid.duration - 0.02, (frameIndex + 0.5) / 24) : 0;
    flush();
  }

  var glowStep = null;
  function frame(now) {
    raf = 0;
    if (doc.hidden || reduce.matches) return;
    videoStep(now);
    var moving = glowStep && glowStep(now);
    if (current !== target || moving) ensureRunning();
  }
  function ensureRunning() {
    if (!raf && !doc.hidden && !reduce.matches) raf = requestAnimationFrame(frame);
  }

  doc.addEventListener('visibilitychange', function () {
    if (!doc.hidden) ensureRunning();
  });
  // Use the existing poster until movement needs a decoded frame. A restored
  // position or a deep link must also work without user input.
  function requestFilm() {
    if (requested || reduce.matches || saveData()) return;
    requested = true;
    start();
  }
  global.addEventListener('scroll', function () {
    if (global.scrollY > 0) requestFilm();
    ensureRunning();
  }, { passive: true });
  global.addEventListener('wheel', function (event) {
    if (!event.ctrlKey && event.deltaY > 0) requestFilm();
  }, { passive: true });
  global.addEventListener('touchmove', requestFilm, { passive: true });
  global.addEventListener('pageshow', function () {
    if (global.scrollY > 0) requestFilm();
  });
  global.addEventListener('hashchange', ensureRunning);
  if (global.ResizeObserver) new ResizeObserver(ensureRunning).observe(doc.body);

  var applied = '';
  function pick() {
    var k = narrow.matches ? 'narrow' : 'wide';
    if (applied === k) return false;
    applied = k;
    vid.poster = vid.dataset[k + 'Poster'] || '';
    vid.src = vid.dataset[k];
    return true;
  }

  function start() {
    if (reduce.matches) return;
    ensureRunning();
    if (saveData()) return;
    if (global.scrollY > 0) requested = true;
    if (!requested) return;
    if (!pick()) { activate(); return; }
    teardown();
    failed = false;
    vid.preload = 'auto';
    vid.load();
    ensureRunning();
  }

  // The animation loop reads reduce.matches on each frame. Keep the event
  // source separate and track the CSS visibility change too, for switches
  // during a resize or an in-flight seek. Notify each consumer just once.
  var lastMotion = reduce.matches;
  var motionHandlers = [];
  function syncMotion() {
    var disabled = reduce.matches;
    if (disabled === lastMotion) return;
    lastMotion = disabled;
    motionHandlers.forEach(function (handler) { handler(disabled); });
  }
  global.matchMedia(reduce.media).addEventListener('change', syncMotion);
  var pilot = doc.getElementById('pilot');
  if (global.ResizeObserver && pilot) new ResizeObserver(syncMotion).observe(pilot);
  motionHandlers.push(function (disabled) {
    clearTimeout(rt);
    if (!disabled) { start(); return; }
    requested = false;
    teardown();
    plane.style.transform = '';
    lastPosition = -1;
    current = target = 0;
    if (glowStep) { gOn = gTarget = 0; }
    if (!vid.hasAttribute('src')) return;
    applied = '';
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
  });

  start();

  /* The hive answers the pointer with a soft light. No cell geometry: the
     honeycomb lives in the footage, and any grid drawn on top of it lines up
     with nothing. */
  var glow = layer.querySelector('.hive-glow');
  if (glow && !global.matchMedia('(pointer: coarse)').matches) {
    var gx = -9999, gy = -9999, cx = -9999, cy = -9999, gOn = 0, gTarget = 0;
    var CONTENT = 'nav,.hero-left,.section-title,footer,dialog,.fcard,.ticket,.people,.phone-frame,.book,.invitation,.bubbles,.explain';
    var tick = 0;
    doc.addEventListener('mousemove', function (ev) {
      if (reduce.matches) return;
      gx = ev.clientX; gy = ev.clientY; gTarget = 1;
      ensureRunning();
    }, { passive: true });
    doc.addEventListener('mouseout', function () { gTarget = 0; ensureRunning(); }, { passive: true });
    glowStep = function (now) {
      if (gTarget && now - tick > 100) {
        tick = now;
        var el = doc.elementFromPoint(gx, gy);
        /* dimmed over anything the visitor is reading */
        gTarget = (el && el.closest && el.closest(CONTENT)) ? 0.22 : 1;
      }
      cx += (gx - cx) * 0.12;
      cy += (gy - cy) * 0.12;
      gOn += (gTarget - gOn) * 0.07;
      if (gOn < 0.004) { glow.style.opacity = '0'; return false; }
      glow.style.opacity = gOn.toFixed(3);
      glow.style.transform = 'translate3d(' + (cx - 260) + 'px,' + (cy - 260) + 'px,0)';
      return Math.abs(gOn - gTarget) > 0.002 || Math.abs(gx - cx) + Math.abs(gy - cy) > 0.25;
    };
    ensureRunning();
  }

  global.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(start, 200);
  }, { passive: true });

  global.HiveEnv = {
    requestFilm: requestFilm,
    onMotionChange: function (handler) { motionHandlers.push(handler); },
    state: function () { return layer.dataset.state; },
    time: function () { return ready ? vid.currentTime : 0; },
    duration: function () { return vid.duration || 0; }
  };
})(window, document);
