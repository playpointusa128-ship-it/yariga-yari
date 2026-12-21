/* لاپەڕەی تەنها-پلەیەر (/p/ناوی-یانە-vs-ناوی-یانە/بەروار): دوگمەی Share + سێرڤەرەکان + چوارچێوەی پەخش + نووسینی ماڵپەڕ */
document.addEventListener('DOMContentLoaded', function () {
  function dec(x) { try { return decodeURIComponent(x); } catch (e) { return x; } }
  var parts = location.pathname.split('/').filter(Boolean);
  var seg1 = parts[0] === 'p' && parts[1] ? dec(parts[1]) : '', seg2 = parts[2] ? dec(parts[2]) : '';
  var vsm = /^(.+?)[\s_-]+vs[\s_-]+(.+)$/i.exec(seg1);
  var teamsReq = vsm ? { home: vsm[1], away: vsm[2], date: /^\d{4}-\d{2}-\d{2}$/.test(seg2) ? seg2 : '' } : null;
  var sid = teamsReq ? '' : seg1;
  function findKey(d) { return teamsReq ? YG.findKeyByTeams(d, teamsReq.home, teamsReq.away, teamsReq.date) : YG.findKeyIn(d, sid); }
  var id = new URLSearchParams(location.search).get('id') || '';
  var $ = function (i) { return document.getElementById(i); };
  var bar = $('channelsBar'), frame = $('streamFrame'), admin = YG.isAdmin();
  var m = null, channels = [], activeIdx = 0, curUrl = '', loads = 0, resets = 0, room = '', lastBlock = null, started = false, channelsReady = false;
  var SB = 'allow-scripts allow-same-origin allow-presentation', LOADING = 'Loading Live Stream...';
  var streamTimer = null, loadGuard = null, noteT = null;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function note(txt, spin) {
    var p = frame.parentNode, o = p.querySelector('.pnote'); if (o) o.remove();
    if (!txt) return;
    var n = el('div', 'pnote'); if (spin) n.appendChild(el('i', 'spin')); n.appendChild(el('span', '', txt)); p.appendChild(n);
  }
  function noSandbox(url) { for (var i = 0; i < channels.length; i++) if (channels[i].url === url && channels[i].ns) return true; return false; }
  function applySandbox(url) {
    if (noSandbox(url) && window.ygSecure && window.ygSecure()) { frame.setAttribute('data-nosb', '1'); frame.removeAttribute('sandbox'); }
    else { frame.removeAttribute('data-nosb'); frame.setAttribute('sandbox', SB); }
  }

  /* ===== m3u8 (HLS): پلەیەری ڕاستەوخۆی براوزەر، بێ Proxy ===== */
  function stopHls() { if (window.YGHls) YGHls.stop(); }
  function isH(url) { if (YG.isHls(url)) return true; for (var i = 0; i < channels.length; i++) if (channels[i].url === url && channels[i].hls) return true; return false; }
  function startHls(url) {
    frame.src = 'about:blank'; note(LOADING, true);
    /* شاشەی \"Loading\" زیاتر لە ٢ چرکە نامێنێت؛ دواتر تەنها spinnerی بچووکی ناو پلەیەرەکە دەمێنێت */
    clearTimeout(noteT); noteT = setTimeout(function () { if (curUrl === url) note(''); }, 1800);
    var errShown = false;
    if (!window.YGHls) { note('کتێبخانەی HLS بارنەکرا؛ تکایە دووبارە هەوڵ بدەوە'); return; }
    YGHls.play(frame.parentNode, url, { onState: function (s, why) {
      if (curUrl !== url) return;
      if (s === 'playing') { clearTimeout(noteT); errShown = false; note(''); }
      else if (s === 'error') {
        clearTimeout(noteT); errShown = true;
        note('پەخشەکە هێشتا بار دەکرێت، تکایە چاوەڕێ بکە...', true);
      }
      else if (errShown) { errShown = false; note(''); }
    } });
  }
  function setStream(url, quiet) {
    url = YG.safeUrl(url); curUrl = url; loads = 0;
    clearTimeout(streamTimer); clearTimeout(loadGuard); clearTimeout(noteT); stopHls();
    if (!url) { frame.src = 'about:blank'; return; }
    if (isH(url)) { window.ygPageReady && window.ygPageReady('blocks'); startHls(url); return; }
    if (!quiet) { note(LOADING, true); loadGuard = setTimeout(function () { if (!lastBlock) note(''); }, 12000); }
    frame.src = 'about:blank';
    streamTimer = setTimeout(function () {
      (window.ygSecureReady || Promise.resolve(false)).then(function () {
        if (curUrl !== url) return;
        applySandbox(url); frame.src = url;
      });
    }, 30);
  }
  frame.addEventListener('load', function () {
    if (!curUrl || frame.getAttribute('src') === 'about:blank') return;
    loads++;
    if (loads === 1 && !lastBlock) { clearTimeout(loadGuard); note(''); }
    if (loads > 2 && resets < 4) { resets++; setStream(curUrl, true); }
  });
  function canPlay() {
    if (admin || !m || !m.start) return '';
    var mins = (m.start - new Date()) / 60000;
    if (mins > 30) return 'پەخشەکە ٣٠ خولەک پێش دەستپێکی یاری دەکرێتەوە';
    if (mins < -123) return 'یاری کۆتایی هاتووە';
    return '';
  }
  var blk = null;
  function scopeSync() { if (blk) blk.setScope('c' + activeIdx); }
  function select(i) {
    activeIdx = i;
    try { if (m && m.key) localStorage.setItem('yg_active_channel_' + m.key, String(i)); } catch (e) {} scopeSync(); if (room) YG.beat(room, i + 1);
    bar.querySelectorAll('.ch.srv').forEach(function (x, k) { x.classList.toggle('active', k === i); });
    var block = canPlay(); lastBlock = block; resets = 0;
    if (block) { setStream(''); note(block); return; }
    var url = channels[i] ? channels[i].url : '';
    if (url) setStream(url); else { setStream(''); note(''); }
  }
  function renderBar() {
    bar.innerHTML = '';
    var sh = el('button', 'ch sh', '⤴ Share'); sh.type = 'button';
    sh.addEventListener('click', function () { if (m) YGShare.open(YGShare.playerUrl(m)); });
    bar.appendChild(sh);
    channels.forEach(function (ch, i) {
      var b = el('button', 'ch srv' + (i === activeIdx ? ' active' : ''), ch.name); b.type = 'button';
      b.addEventListener('click', function () { select(i); });
      bar.appendChild(b);
    });
  }
  function setChannelsFirst(l) { if (window.YGHls && l.some(function (c) { return c.hls || YG.isHls(c.url); })) YGHls.warm(); channelsReady = true; channels = l; activeIdx = 0; try { var saved = parseInt(localStorage.getItem('yg_active_channel_' + m.key), 10); if (isFinite(saved) && saved >= 0 && saved < l.length) activeIdx = saved; } catch (e) {} renderBar(); select(activeIdx); }
  function begin(k, md, cachedList) {
    if (started) return; started = true;
    id = k; m = YG.norm(k, md);
    document.title = m.home + ' vs ' + m.away + ' | Yariga Game';
    if (cachedList && cachedList.length) setChannelsFirst(cachedList);
    else if (cachedList) setChannelsFirst(YG.defaultChannels(m));
    else note(LOADING, true);
    room = YG.roomId(m.home, m.away);
    blk = YGBlocks.init({ player: frame.parentNode, scope: 'c' + activeIdx, room: room, admin: false, panel: document.createElement('div') });
    YG.beat(room, activeIdx + 1);
    setInterval(function () { YG.beat(room, activeIdx + 1); }, 5000);
    window.addEventListener('pagehide', function () { YG.leave(room); });
    YG.listen('yarigaChannels/' + encodeURIComponent(m.key), function (d) {
      var l = YG.toList(d); if (!l.length) l = YG.defaultChannels(m);
      if (!channelsReady) { setChannelsFirst(l); return; }
      if (JSON.stringify(l) === JSON.stringify(channels)) return;
      var oldUrl = channels[activeIdx] ? channels[activeIdx].url : '';
      channels = l;
      var kk = -1; l.forEach(function (c, i) { if (kk < 0 && c.url === oldUrl) kk = i; });
      if (kk >= 0) { activeIdx = kk; renderBar(); scopeSync(); } else { activeIdx = 0; renderBar(); select(0); }
    });
    YG.listen('yarigaMatches/' + encodeURIComponent(m.key), function (d) {
      if (!d || !d.homeTeam) { setStream(''); note('ئەم یارییە سڕاوەتەوە'); return; }
      m = YG.norm(m.key, d);
      if (canPlay() !== lastBlock || !curUrl) select(activeIdx);
    }, { stream: false, every: 8000 });
    setInterval(function () { if (canPlay() !== lastBlock) select(activeIdx); }, 15000);
  }
  function notFound() { note('یارییەکە نەدۆزرایەوە'); }
  function fail() { if (!started) note('هەڵە لە پەیوەندی'); }

  note(LOADING, true);
  var cm = YG.cachedMatches(), key = id || (cm ? findKey(cm) : '');
  if (key && cm && cm[key] && cm[key].homeTeam) begin(key, cm[key], YG.cachedChannels(key));
  else if (id) {
    var pc0 = YG.prefetchChannels().catch(function () { return null; });
    YG.getRaw('yarigaMatches/' + encodeURIComponent(id)).then(function (d) {
      if (!d || !d.homeTeam) { notFound(); return; }
      return pc0.then(function () { begin(id, d, YG.cachedChannels(id)); });
    }).catch(fail);
  } else {
    var pc = YG.prefetchChannels().catch(function () { return null; });
    YG.loadRaw().then(function (raw) {
      var k = findKey(raw);
      if (!k || !raw[k] || !raw[k].homeTeam) { notFound(); return; }
      return pc.then(function () { begin(k, raw[k], YG.cachedChannels(k)); });
    }).catch(fail);
  }
});
