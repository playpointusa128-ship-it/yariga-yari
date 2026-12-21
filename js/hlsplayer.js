/* پلەیەری m3u8 (HLS) — پەخشکردنی ڕاستەوخۆ لە براوزەر، بێ Proxy.
   hls.js: سەرەتا /js/hls.min.js (ئەگەر خۆت دایبنێیت)، ئەگەر نەبوو لە CDN */
var YGHls = (function () {
  var CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js', LOCAL = '/js/hls.min.js';
  var loading = null, cur = null, LIVE_DELAY = 20, MPEGTS_CDN = 'https://cdn.jsdelivr.net/npm/mpegts.js@1.8.0/dist/mpegts.min.js';   /* چرکە */
  /* وایفای/نێتی لاواز (2g/3g، Data Saver، خێرایی < 2Mbps): بافەری گەورەتر + دواکەوتنی زیاتر بۆ پەخشی بێ پچران */
  function netWeak() { try { var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection; if (!c) return false; if (c.saveData) return true; if (/(^|-)(2g|3g)/.test(c.effectiveType || '')) return true; if (c.downlink && c.downlink < 2) return true; } catch (e) {} return false; }
  var IC = {
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5l4.5 3.8V5.7L7.5 9.5H4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5l4.5 3.8V5.7L7.5 9.5H4z"/><path d="M15.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    fs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  };

  /* هەردوو سەرچاوە پێکەوە (local و CDN) — یەکەمیان کە بار بوو براوەیە، بێ چاوەڕوانی تاقیکردنەوەی یەک بە یەک */
  function ensure() {
    if (window.Hls) return Promise.resolve();
    if (!loading) loading = new Promise(function (res) {
      var n = 0, done = false;
      function ok() { if (!done && window.Hls) { done = true; res(); } }
      function bad() { if (++n >= 2 && !done) { loading = null; res(); } }
      [LOCAL, CDN].forEach(function (src) {
        var s = document.createElement('script'); s.src = src; s.async = true;
        s.onload = ok; s.onerror = function () { s.remove(); bad(); };
        document.head.appendChild(s);
      });
    });
    return loading;
  }
  function preconnect(u) {
    try { var o = new URL(u).origin; if (document.querySelector('link[data-pc="' + o + '"]')) return;
      var l = document.createElement('link'); l.rel = 'preconnect'; l.href = o; l.crossOrigin = ''; l.setAttribute('data-pc', o); document.head.appendChild(l); } catch (e) {}
  }
  function isHls(u) { return /\.m3u8(\?|#|$)/i.test(String(u || '')) || /\.m3u8/i.test(String(u || '').split('?url=').pop()); }
  function isTs(u) { var x = String(u || ''); return /\.ts(\?|#|$)/i.test(x) || /(?:^|\/)live\.php(?:\?|$)/i.test(x) || /(?:[?&](?:type|format|output)=ts)(?:&|$)/i.test(x); }
  function ensureTs() { if (window.mpegts) return Promise.resolve(true); return new Promise(function (resolve) { var s = document.createElement('script'); s.src = MPEGTS_CDN; s.onload = function () { resolve(!!window.mpegts); }; s.onerror = function () { s.remove(); resolve(false); }; document.head.appendChild(s); }); }
  function finalUrl(url) { return String(url || ''); }
  function proxiedUrl(url) {
    try { var u = new URL(String(url || ''), location.href); if (!/^https?:$/.test(u.protocol)) return String(url || '');
      var p = new URL('/.netlify/edge-functions/hls-proxy', location.origin); p.searchParams.set('url', u.toString()); return p.toString();
    } catch (e) { return String(url || ''); }
  }

  function stop() {
    if (!cur) return;
    var c = cur; cur = null; c.dead = true;
    try { c.cleanup(); } catch (e) {}
    try { if (c.hls) c.hls.destroy(); } catch (e) {}
    try { c.video.pause(); c.video.removeAttribute('src'); c.video.load(); } catch (e) {}
    try { c.wrap.remove(); } catch (e) {}
    try { c.player.classList.remove('hls', 'ygpfs', 'ygrot'); } catch (e) {}
    try { if (document.fullscreenElement === c.player) document.exitFullscreen(); else if (document.webkitFullscreenElement === c.player) document.webkitExitFullscreen(); } catch (e) {}
  }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

  /* player: توخمی .player ، onState('loading'|'buffering'|'playing'|'error', وردەکاری) */
  function play(player, url, opt) {
    stop(); opt = opt || {};
    var weak = netWeak(), LD = 12;
    var st = opt.onState || function () {};
    var wrap = el('div', 'ui'); wrap.id = 'ygHls';
    var video = document.createElement('video');
    video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', ''); video.setAttribute('x-webkit-airplay', 'allow');
    video.setAttribute('disablepictureinpicture', ''); video.setAttribute('controlslist', 'nodownload noremoteplayback');
    video.autoplay = false; video.controls = false; video.preload = 'auto'; video.muted = false; video.volume = 1; video.removeAttribute('autoplay');
    var spin = el('div', 'ygsp'), big = el('button', 'ygbig', IC.play), un = el('button', 'ygun', IC.vol + '<span>کلیک بکە بۆ دەنگ</span>');
    big.type = un.type = 'button'; big.setAttribute('aria-label', 'Play'); un.id = 'ygUnmute';
    var bar = el('div', 'ygbar');
    var bPlay = el('button', 'ygb', IC.pause), bLive = el('div', 'yglive on', '<i></i><span>LIVE</span>'), sp = el('div', 'ygsp2'), bSet = el('button', 'ygb', IC.gear), bVol = el('button', 'ygb', IC.vol), bFs = el('button', 'ygb', IC.fs);
    var menu = el('div', 'ygmenu'); menu.style.display = 'none'; bSet.style.display = 'none'; bSet.setAttribute('aria-label', 'Quality');
    [bPlay, bSet, bVol, bFs].forEach(function (b) { b.type = 'button'; });
    bPlay.setAttribute('aria-label', 'Play / Pause'); bVol.setAttribute('aria-label', 'Sound'); bFs.setAttribute('aria-label', 'Fullscreen'); 
    [bPlay, bLive, sp, bSet, bVol, bFs].forEach(function (x) { bar.appendChild(x); });
    [video, spin, big, un, bar, menu].forEach(function (x) { wrap.appendChild(x); });
    player.appendChild(wrap); player.classList.add('hls');

    var me = cur = { wrap: wrap, video: video, player: player, hls: null, dead: false, cleanup: function () {} };
    var timers = [], offs = [];
    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); }
    me.cleanup = function () { timers.forEach(clearInterval); timers.forEach(clearTimeout); offs.forEach(function (f) { f(); }); if (me.rbStop) me.rbStop(); };

    /* ---- دۆخ و دوگمەکان ---- */
    var hideT = null, buffering = false, loadingNow = true;   /* loadingNow: لە سەرەتاوە spinnerی ناو پلەیەر دیارە (نەک شاشەی تەواو) */
    function edge() {
      if (me.hls && me.hls.liveSyncPosition != null && isFinite(me.hls.liveSyncPosition)) return me.hls.liveSyncPosition;
      try { var s = video.seekable; if (s && s.length) return Math.max(s.start(0), s.end(s.length - 1) - LD); } catch (e) {}
      return NaN;
    }
    function behind() { var e = edge(); return isNaN(e) ? 0 : e - video.currentTime; }
    function paint() {
      video.style.visibility = started ? 'visible' : 'hidden';
      bPlay.innerHTML = video.paused ? IC.play : IC.pause;
      bVol.innerHTML = (video.muted || video.volume === 0) ? IC.mute : IC.vol;
      big.style.display = video.paused ? 'flex' : 'none';
      un.style.display = (video.muted && !video.paused) ? 'flex' : 'none';
      spin.style.display = (!video.paused && (buffering || loadingNow)) ? 'block' : 'none';
      var isF = isFs(); bFs.innerHTML = isF ? IC.fsx : IC.fs;
    }
    function showUi() {
      wrap.classList.add('ui'); clearTimeout(hideT);
      if (!video.paused) hideT = setTimeout(function () { if (menu.style.display === 'none') wrap.classList.remove('ui'); }, 3200);
    }
    timers.push(setInterval(paint, 1000));
    timers.push(setTimeout(function () { loadingNow = false; paint(); }, 10000));
    /* ٢٠ چرکە لە پاش لایڤ بۆ هەمووان: نابێت نزیکتر بێت؛ ئەگەر دواکەوت (دوای وەستان) بە ١.٠٥x هێواش هێواش دەگەڕێتەوە */
    timers.push(setInterval(function () {
      if (me.dead || video.paused || rebuf || video.seeking) return;
      var d = behind();
      if (d < -3) { try { video.currentTime = edge(); } catch (e) {} video.playbackRate = 1; return; }
      video.playbackRate = (d > 3 && ahead() > 10) ? 1.05 : 1;
    }, 1000));
    ['play', 'pause', 'volumechange'].forEach(function (e) { on(video, e, function () { paint(); showUi(); }); });
    on(video, 'playing', function () { started = true; loadingNow = false; if (rebuf) { clearInterval(rbT); rebuf = false; } buffering = false; paint(); if (!me.dead) st('playing'); });
    var started = false, rebuf = false, rbT = null, stalls = [];
    function ahead() { try { var b = video.buffered, t = video.currentTime; for (var i = 0; i < b.length; i++) if (b.start(i) <= t + 0.4 && b.end(i) >= t) return b.end(i) - t; } catch (e) {} return 0; }
    function endRebuf(resume) { clearInterval(rbT); if (!rebuf) return; rebuf = false; buffering = false; if (resume) video.play().catch(function () {}); paint(); }
    function beginRebuf() {
      var now = Date.now(); stalls = stalls.filter(function (x) { return now - x < 60000; }); stalls.push(now);
      var target = stalls.length > 2 ? 10 : 6, t0 = now;
      rebuf = true; buffering = true; video.pause(); paint(); st('buffering');
      clearInterval(rbT);
      rbT = setInterval(function () { if (me.dead || !rebuf) { clearInterval(rbT); return; } if (ahead() >= target || Date.now() - t0 > 14000) endRebuf(true); }, 250);
    }
    me.rbStop = function () { clearInterval(rbT); };
    var lastGood = 0;
    on(video, 'timeupdate', function () { if (!video.seeking) lastGood = video.currentTime; });
    on(video, 'seeking', function () { var e = edge(); if (!isNaN(e) && video.currentTime > e + 3) { try { video.currentTime = e; } catch (x) {} } });
    on(video, 'waiting', function () { if (me.dead || video.paused || video.seeking || !started || rebuf) { if (!video.paused && !rebuf) { buffering = true; paint(); } return; } beginRebuf(); });
    on(video, 'canplay', function () { buffering = false; paint(); if (!me.dead && !video.paused) st('playing'); });

    function toggle() { if (rebuf) { endRebuf(true); return; } if (video.paused) { video.muted = false; video.volume = 1; video.play().catch(function () { paint(); st('loading', 'tap-to-play'); }); } else video.pause(); }
    function unmute() { try { video.muted = false; video.volume = 1; video.play().catch(function () {}); } catch (e) {} paint(); }
    function toTarget() {
      var e = edge(); if (!isNaN(e)) { try { video.currentTime = e; } catch (x) {} }
      video.play().catch(function () {}); paint();
    }
    on(bPlay, 'click', function (e) { e.stopPropagation(); toggle(); showUi(); });
    on(big, 'click', function (e) { e.stopPropagation(); toggle(); showUi(); });
    on(bVol, 'click', function (e) { e.stopPropagation(); if (video.muted || video.volume === 0) unmute(); else video.muted = true; showUi(); });
    on(un, 'click', function (e) { e.stopPropagation(); unmute(); });

    /* ---- فول سکرین: نیتیڤ -> iPhone -> CSS ---- */
    function isFs() { return document.fullscreenElement === player || document.webkitFullscreenElement === player || player.classList.contains('ygpfs'); }
    function lock() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }
    function unlock() { try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) {} }
    function pseudo() {
      if (video.webkitEnterFullscreen && /iP(hone|ad|od)/.test(navigator.userAgent)) { try { video.webkitEnterFullscreen(); return; } catch (e) {} }
      player.classList.add('ygpfs'); player.classList.toggle('ygrot', innerHeight > innerWidth); paint();
    }
    function toggleFs() {
      if (player.classList.contains('ygpfs')) { player.classList.remove('ygpfs', 'ygrot'); paint(); return; }
      if (document.fullscreenElement || document.webkitFullscreenElement) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} unlock(); return; }
      var rq = player.requestFullscreen || player.webkitRequestFullscreen;
      if (!rq) { pseudo(); return; }
      try { var p = rq.call(player); if (p && p.then) p.then(lock, pseudo); else lock(); } catch (e) { pseudo(); }
    }
    on(bFs, 'click', function (e) { e.stopPropagation(); toggleFs(); showUi(); });
    on(document, 'fullscreenchange', function () { if (!document.fullscreenElement) unlock(); paint(); });
    on(document, 'webkitfullscreenchange', function () { if (!document.webkitFullscreenElement) unlock(); paint(); });
    on(window, 'resize', function () { if (player.classList.contains('ygpfs')) player.classList.toggle('ygrot', innerHeight > innerWidth); });

    /* پەنجە: یەکجار = کۆنتڕۆڵ پیشان بدە/بشارەوە ، دووجار = فول سکرین */
    var lastTap = 0;
    on(wrap, 'click', function (e) {
      if (e.target !== wrap && e.target !== video) return;
      if (menu.style.display !== 'none') { menu.style.display = 'none'; return; }
      var n = Date.now();
      if (n - lastTap < 320) { lastTap = 0; toggleFs(); showUi(); return; }
      lastTap = n;
      if (wrap.classList.contains('ui') && !video.paused) { wrap.classList.remove('ui'); clearTimeout(hideT); } else showUi();
    });
    on(wrap, 'pointermove', function (e) { if (e.pointerType === 'mouse') showUi(); });
    on(document, 'keydown', function (e) {
      if (!player.isConnected || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      if (e.key === 'Escape') menu.style.display = 'none'; else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); } else if (e.key === 'f') toggleFs(); else if (e.key === 'm') video.muted = !video.muted;
    });

    /* دەنگدار دەست پێدەکات؛ ئەگەر وێبگەڕ بەربەستی کرد، بێدەنگ + یەکەم touch/کلیک دەنگ دەکاتەوە */
    function start() {
      if (me.dead) return;
      video.muted = false; video.volume = 1;
      var p = video.play();
      if (p && p.catch) p.catch(function () {
        if (me.dead) return;
        video.muted = true; video.play().catch(function () {}); paint();
        var once = function () { document.removeEventListener('pointerdown', once, true); document.removeEventListener('touchstart', once, true); document.removeEventListener('keydown', once, true); if (!me.dead) unmute(); };
        document.addEventListener('pointerdown', once, true); document.addEventListener('touchstart', once, true); document.addEventListener('keydown', once, true);
        offs.push(function () { document.removeEventListener('pointerdown', once, true); document.removeEventListener('touchstart', once, true); document.removeEventListener('keydown', once, true); });
      });
    }

    /* HLS لە Edge relay ـی allowlistکراوەوە؛ iframe و فۆرماتەکانی تر ڕاستەوخۆ دەمێننەوە. */
    var probeT = null, nativeFallbackUsed = false;
    var originalSrc = finalUrl(url);
    var tsSource = isTs(originalSrc), src = isHls(originalSrc) ? proxiedUrl(originalSrc) : originalSrc;
    preconnect(src); try { localStorage.setItem('yg_hls_used', '1'); } catch (e) {}
    st('loading'); paint();

    function native() {
      video.src = src; video.load();
      var t = setTimeout(function () { if (!me.dead && video.readyState < 2) st('loading', 'slow-source'); }, 20000);
      timers.push(t);
      on(video, 'playing', function () { clearTimeout(t); }, { once: true });
      on(video, 'error', function () {
        clearTimeout(t);
        if (me.dead) return;
        var er = video.error, code = er && er.code ? er.code : 0;
        /* 1=aborted, 2=network, 3=decode, 4=unsupported source */
        st('loading', 'retry-media-' + code);
        if (!me.dead) setTimeout(function () { if (me.dead) return; try { video.src = src; video.load(); video.play().catch(function () {}); } catch (x) {} }, 5000);
      }, { once: true });
    }
    /* Safari/iOS can sometimes play HLS natively even when the Hls.js/XHR path is blocked.
       This is a direct browser fallback: it does not proxy or relay the stream. */
    function tryNativeFallback(reason) {
      if (nativeFallbackUsed || me.dead || !video.canPlayType('application/vnd.apple.mpegurl')) return false;
      nativeFallbackUsed = true;
      try { if (me.hls) me.hls.destroy(); } catch (e) {}
      me.hls = null;
      st('loading', 'native-fallback');
      native();
      return true;
    }

    /* ---- وەستانی پەخش: چاودێری خۆکار ---- */
    function watchdog() {
      var lastT = -1, same = 0;
      timers.push(setInterval(function () {
        if (me.dead || (video.paused && !rebuf) || video.seeking || document.hidden) { same = 0; return; }
        var t = video.currentTime;
        if (Math.abs(t - lastT) < 0.05) same++; else { same = 0; lastT = t; buffering = false; }
        if (same === 3) {                                 /* ٣ چرکە وەستان: بزووتنەوەی بچووک */
          try { var b = video.buffered; for (var i = 0; i < b.length; i++) if (b.start(i) > t && b.start(i) - t < 6) { video.currentTime = b.start(i) + 0.1; return; } } catch (e) {}
          try { if (me.hls) me.hls.startLoad(-1); } catch (e) {}
        } else if (same === 6) {                          /* ٦ چرکە: چاککردنەوەی میدیا */
          try { if (me.hls) { me.hls.recoverMediaError(); me.hls.startLoad(-1); } } catch (e) {}
        } else if (same >= 10) {                          /* ١٠ چرکە: دووبارە بارکردنی سەرچاوە و گەڕانەوە بۆ لایڤ (بێ سنوور) */
          same = 0; st('loading');
          try { if (me.hls) { me.hls.stopLoad(); me.hls.loadSource(src); me.hls.startLoad(-1); } else { video.src = src; video.play().catch(function () {}); } } catch (e) {}
        }
      }, 1000));
      /* وایفای گەڕایەوە: یەکسەر بارکردن دەست پێدەکاتەوە */
      on(window, 'online', function () { try { if (me.hls) { me.hls.startLoad(-1); if (started && video.paused && !rebuf) video.play().catch(function () {}); } } catch (e) {} });
      /* گەڕانەوە بۆ تاب: ئەگەر زۆر دواکەوتبوو بازدەدات بۆ لایڤ */
      on(document, 'visibilitychange', function () { if (!document.hidden && !video.paused && behind() > 40) toTarget(); });
    }

    /* ---- کوالیتی: Auto + ئەو کوالیتیانەی ستریمەکە هەیەتی (180p / 360p / 480p / 720p ...) ---- */
    var qSel = 'auto', curLvl = -1;
    try { qSel = localStorage.getItem('yg_q') || 'auto'; } catch (e) {}
    function qList() {
      var h = me.hls, m = {}; if (!h || !h.levels) return [];
      h.levels.forEach(function (l, i) {
        var hh = l.height || 0, key = hh ? 'h' + hh : 'b' + Math.round((l.bitrate || 0) / 1000);
        if (!m[key] || (l.bitrate || 0) > (m[key].b || 0)) m[key] = { i: i, h: hh, b: l.bitrate || 0, label: hh ? hh + 'p' : Math.round((l.bitrate || 0) / 1000) + 'k' };
      });
      return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return (y.h - x.h) || (y.b - x.b); });
    }
    function lvlLabel(i) { var l = me.hls && me.hls.levels && me.hls.levels[i]; return l ? (l.height ? l.height + 'p' : Math.round((l.bitrate || 0) / 1000) + 'k') : ''; }
    function renderMenu() {
      var L = qList(), h = '<div class="yqt">QUALITY</div>';
      h += '<button type="button" data-q="auto" class="' + (qSel === 'auto' ? 'on' : '') + '"><span>Auto' + (curLvl >= 0 && qSel === 'auto' ? ' <small>' + lvlLabel(curLvl) + '</small>' : '') + '</span><b class="ck">✓</b></button>';
      if (!L.length) h += '<div class="yqn">تەنها یەک کوالیتی هەیە</div>';
      L.forEach(function (o) { h += '<button type="button" data-q="' + o.label + '" class="' + (qSel === o.label ? 'on' : '') + '"><span>' + o.label + '</span><b class="ck">✓</b></button>'; });
      menu.innerHTML = h;
    }
    function applyQ() {
      var h = me.hls; if (!h) return;
      if (qSel === 'auto') { h.currentLevel = -1; return; }
      var L = qList(), pick = null, want = parseInt(qSel, 10);
      L.forEach(function (o) { if (o.label === qSel) pick = o; });
      if (!pick && want) { L.forEach(function (o) { if (o.h && o.h <= want && (!pick || o.h > pick.h)) pick = o; }); if (!pick && L.length) pick = L[L.length - 1]; }
      if (pick) h.currentLevel = pick.i; else h.currentLevel = -1;
    }
    on(bSet, 'click', function (e) { e.stopPropagation(); if (menu.style.display === 'none') { renderMenu(); menu.style.display = 'grid'; } else menu.style.display = 'none'; showUi(); });
    on(menu, 'click', function (e) {
      e.stopPropagation(); var b = e.target.closest('button[data-q]'); if (!b) return;
      qSel = b.getAttribute('data-q'); try { localStorage.setItem('yg_q', qSel); } catch (x) {}
      applyQ(); renderMenu(); setTimeout(function () { menu.style.display = 'none'; }, 180); showUi();
    });

    var cfg = {
      enableWorker: true, lowLatencyMode: false,
      startLevel: 0, liveSyncDurationCount: 3,   /* ٣ پارچە لە پاش لایڤ: هەمیشە لەناو پلەیلیستەکەیە، پارچەی سڕاوە داوا ناکات */
      maxBufferLength: 75, maxMaxBufferLength: 150, maxBufferSize: 120 * 1000 * 1000, maxBufferHole: 0.6, backBufferLength: 20,
      nudgeOffset: 0.2, nudgeMaxRetry: 10, highBufferWatchdogPeriod: 3,
      capLevelToPlayerSize: true, capLevelOnFPSDrop: true, abrBandWidthFactor: 0.7, abrBandWidthUpFactor: 0.45, abrEwmaFastLive: 4, abrEwmaSlowLive: 12, abrMaxWithRealBitrate: true, abrEwmaDefaultEstimate: 1000000,
      startFragPrefetch: true,
      manifestLoadingTimeOut: 8000, manifestLoadingMaxRetry: 6, manifestLoadingRetryDelay: 400, manifestLoadingMaxRetryTimeout: 3000,
      levelLoadingTimeOut: 8000, levelLoadingMaxRetry: 8, levelLoadingRetryDelay: 400, levelLoadingMaxRetryTimeout: 3000,
      fragLoadingTimeOut: 15000, fragLoadingMaxRetry: 10, fragLoadingRetryDelay: 400, fragLoadingMaxRetryTimeout: 4000
    };
    if (weak) { cfg.maxBufferLength = 120; cfg.maxMaxBufferLength = 240; cfg.maxBufferSize = 180 * 1000 * 1000; cfg.abrBandWidthFactor = 0.6; cfg.abrBandWidthUpFactor = 0.3; cfg.abrEwmaDefaultEstimate = 500000; }
    function boot() {
      if (me.dead) return;
      var c = cfg;
      /* URL ـی سەرچاوە دەستکاری مەکە: زیادکردنی cache-buster دەتوانێت token/signature ـی
         لینکەکانی third-party تێکبدات. تازەبوونی playlist بە خودی HLS و cache headers بەڕێوەدەبرێت. */
      c = Object.assign({}, cfg);
      var h = me.hls = new Hls(c), parsed = false, gotFrag = false, tries = 0;
      /* ئەگەر ١٢ چرکە دوای دەستپێک هێشتا نەکرابێتەوە، پلەیەرەکە بە تەواوی دووبارە دروست دەکرێتەوە */
      var bt = setTimeout(function () { if (me.dead || started || parsed || me.hls !== h) return; st('loading'); try { h.destroy(); } catch (x) {} me.hls = null; boot(); }, 12000); timers.push(bt);
      h.loadSource(src); h.attachMedia(video);
      h.on(Hls.Events.MANIFEST_PARSED, function () {
        parsed = true; clearTimeout(probeT);
        bSet.style.display = '';
        applyQ(); paint();
      });
      h.on(Hls.Events.LEVEL_SWITCHED, function (e, d) { curLvl = d.level; if (menu.style.display !== 'none') renderMenu(); });
      h.on(Hls.Events.FRAG_LOADED, function () { tries = 0; if (!gotFrag) { gotFrag = true; clearTimeout(probeT); } });
      h.on(Hls.Events.ERROR, function (e, d) {
        if (me.dead) return;
        if (!d.fatal) return;
        /* هەرگیز واز ناهێنێت: هەڵەی نێت = دووبارە هەوڵ دەدات (دواکەوتنی زیاتر هەتا ٥ چرکە)، هەڵەی میدیا = چاککردنەوە، ئەوانی تر = دروستکردنەوەی پلەیەر */
        var det = String(d.details || '');
        if (d.type === Hls.ErrorTypes.NETWORK_ERROR) {
          var wait = Math.min(800 + tries * 600, 5000); tries++;
          /* Native HLS fallback may work on Safari/iOS when cross-origin Hls.js requests fail. */
          if (tries >= 2 && tryNativeFallback(det)) return;
          st('loading', 'network-retrying');
          setTimeout(function () { if (me.dead || me.hls !== h) return; try { h.loadSource(src); h.startLoad(-1); } catch (x) {} }, wait);
        } else if (d.type === Hls.ErrorTypes.MEDIA_ERROR) {
          /* چاککردنەوەی codec/media؛ ئەگەر بەردەوام بوو هۆکاری ورد بۆ UI بنێرە. */
          try { if (tries++ % 2 === 1) h.swapAudioCodec(); h.recoverMediaError(); }
          catch (x) { st('loading', 'media-retrying'); }
          if (tries >= 5) { tries = 0; setTimeout(function () { if (me.dead || me.hls !== h) return; try { h.destroy(); } catch (x) {} me.hls = null; boot(); }, 3000); }
        } else {
          st('loading');
          setTimeout(function () { if (me.dead || me.hls !== h) return; try { h.destroy(); } catch (x) {} me.hls = null; boot(); }, 1500);
        }
      });
    }

    if (tsSource) {
      ensureTs().then(function (ok) {
        if (me.dead) return;
        if (!ok || !window.mpegts || !mpegts.isSupported()) { st('loading', 'ts-library-retry'); setTimeout(function () { if (!me.dead) play(player, originalSrc, opt); }, 8000); return; }
        try {
          var mt = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: originalSrc }, { enableWorker: true, enableStashBuffer: true, stashInitialSize: weak ? 512 * 1024 : 384 * 1024, liveBufferLatencyChasing: true, liveBufferLatencyMaxLatency: 12, liveBufferLatencyMinRemain: 4, autoCleanupSourceBuffer: true });
          me.hls = { startLoad: function () { try { mt.load(); } catch (e) {} }, stopLoad: function () { try { mt.pause(); } catch (e) {} }, recoverMediaError: function () { try { mt.unload(); mt.load(); } catch (e) {} }, destroy: function () { try { mt.pause(); mt.unload(); mt.detachMediaElement(); mt.destroy(); } catch (e) {} } };
          mt.attachMediaElement(video); mt.load(); watchdog();
          var tsRetry = 0;
          mt.on(mpegts.Events.ERROR, function () {
            if (me.dead) return;
            st('loading', 'ts-retrying');
            var wait = Math.min(2000 + tsRetry * 2000, 15000); tsRetry++;
            setTimeout(function () { if (me.dead) return; try { mt.pause(); mt.unload(); mt.load(); mt.play(); } catch (e) {} }, wait);
          });
          on(video, 'playing', function () { if (!me.dead) st('playing'); });
        } catch (e) { st('loading', 'ts-retrying'); setTimeout(function () { if (!me.dead) play(player, originalSrc, opt); }, 8000); }
      });
    } else {
      ensure().then(function () {
        if (me.dead) return;
        if (window.Hls && Hls.isSupported()) { boot(); watchdog(); }
        else if (video.canPlayType('application/vnd.apple.mpegurl')) { native(); }
        else { st('loading', 'browser-retrying'); setTimeout(function () { if (!me.dead) play(player, originalSrc, opt); }, 10000); }
      });
    }
    return { video: video, unmute: unmute };
  }
  /* پێشوەختە: تەنها کتێبخانەی HLS بار دەکات. */
  function warm() { try { ensure(); } catch (e) {} }
  try { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', warm); else warm(); } catch (e) {}
  return { play: play, stop: stop, isHls: isHls, finalUrl: finalUrl, warm: warm };
})();
