/* لاپەڕەی بینین: زانیاری یاری + کەناڵەکانی تایبەت بەم یارییە + گۆڕینی پەخش + کۆنتڕۆڵی بەڕێوەبەر */
document.addEventListener('DOMContentLoaded', function () {
  /* لینکی کورت: /m/کۆد — لینکە کۆنەکانی ?id= یش هەر کار دەکەن */
  function dec(x) { try { return decodeURIComponent(x); } catch (e) { return x; } }
  var parts = location.pathname.split('/').filter(Boolean);
  var seg1 = parts[0] === 'm' && parts[1] ? dec(parts[1]) : '', seg2 = parts[2] ? dec(parts[2]) : '';
  /* /m/ناوی-یانە-vs-ناوی-یانە/بەروار  (یان /m/ناوی یانە vs ناوی یانە/بەروار) — لینکە کۆنەکانی /m/کۆد یش هەر کار دەکەن */
  var vsm = /^(.+?)[\s_-]+vs[\s_-]+(.+)$/i.exec(seg1);
  var teamsReq = vsm ? { home: vsm[1], away: vsm[2], date: /^\d{4}-\d{2}-\d{2}$/.test(seg2) ? seg2 : '' } : null;
  var sid = teamsReq ? '' : seg1;
  function findKey(d) { return teamsReq ? YG.findKeyByTeams(d, teamsReq.home, teamsReq.away, teamsReq.date) : YG.findKeyIn(d, sid); }
  var id = new URLSearchParams(location.search).get('id') || '';
  var $ = function (i) { return document.getElementById(i); };
  var bar = $('channelsBar'), frame = $('streamFrame'), admin = YG.isAdmin();
  var LOCAL = YG.isLocal();   /* دۆخی تایبەتی بەڕێوەبەر: گۆڕانکاری تەنها لای خۆی */
  var m = null, channels = [], activeIdx = 0, curUrl = '', loads = 0, resets = 0, room = '', viewersPublic = false, lastBlock = null;
  var blk = null;

  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
  frame.setAttribute('referrerpolicy', 'origin');

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function note(txt, spin) {
    var p = frame.parentNode;
    var o = p.querySelector('.pnote'); if (o) o.remove();
    if (!txt) return;
    var n = el('div', 'pnote');
    if (spin) n.appendChild(el('i', 'spin'));
    n.appendChild(el('span', '', txt)); p.appendChild(n);
  }
  var LOADING = 'بارکردنی پەخش...';

  /* دژە ڕیکلامی پلەیەر: ئەگەر iframe خۆی بە خۆی چەند جار گۆڕدرا (ڕیدایرێکتی ڕیکلام)، دەگەڕێتەوە بۆ لینکە ڕاستەکە.
     "بارکردنی پەخش..." دەمێنێت تا iframe بار دەبێت (یان دوای ١٢ چرکە) */
  var streamTimer = null, loadGuard = null, noteT = null;
  /* sandbox: بنەڕەت پارێزراوە (بێ popup). ئەگەر کەناڵێک بڵێت "sandboxed iframe" — بەڕێوەبەر چێکبۆکسی «بێ sandbox» بۆ ئەو کەناڵە دەکات */
  var SB = 'allow-scripts allow-same-origin allow-presentation';
  function noSandbox(url) {
    for (var i = 0; i < channels.length; i++) if (channels[i].url === url && channels[i].ns) return true;
    return false;
  }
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

  function scopeSync() { if (typeof blk !== 'undefined' && blk) blk.setScope('c' + activeIdx); }
  function select(i) {
    activeIdx = i;
    try { if (m && m.key) localStorage.setItem('yg_active_channel_' + m.key, String(i)); } catch (e) {} scopeSync(); if (room) YG.beat(room, i + 1);
    bar.querySelectorAll('.ch').forEach(function (x, k) { x.classList.toggle('active', k === i); });
    var block = canPlay(); lastBlock = block; resets = 0;
    if (block) { setStream(''); note(block); return; }
    var url = channels[i] ? channels[i].url : '';
    if (url) setStream(url); else { setStream(''); note(''); }
  }

  function renderBar() {
    bar.innerHTML = '';
    channels.forEach(function (ch, i) {
      var b = el('button', 'ch' + (i === activeIdx ? ' active' : ''), '📺 ' + ch.name);
      b.addEventListener('click', function () { select(i); });
      bar.appendChild(b);
    });
    if (!channels.length) bar.appendChild(el('div', 'hint', 'هیچ کەناڵێک دانەنراوە'));
  }

  /* ===== پانێڵی بەڕێوەبەر ===== */
  function buildAdmin() {
    if (!admin) return;
    var box = $('chAdmin'); box.style.display = 'block'; box.innerHTML = '';
    box.appendChild(el('div', 'admt', 'کۆنتڕۆڵی کەناڵەکانی ئەم یارییە' + (LOCAL ? ' 🔒 (تەنها لای تۆ)' : '')));
    var msg = el('div', 'admmsg'); box.appendChild(msg);
    var rows = el('div', ''); box.appendChild(rows);
    function addRow(name, url, ns, hls) {
      var r = el('div', 'chrow');
      var n = document.createElement('input'); n.type = 'text'; n.placeholder = 'ناوی کەناڵ (beIN Sports 1)'; n.value = name || '';
      var u = document.createElement('input'); u.type = 'text'; u.placeholder = 'https:// یان http://... لینکی پەخش (iframe یان .m3u8)'; u.dir = 'ltr'; u.value = url || '';
      var d = el('button', 'admb', '✕'); d.type = 'button'; d.addEventListener('click', function () { r.remove(); });
      var lb = el('label', 'nsb'); var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!ns;
      lb.appendChild(cb); lb.appendChild(document.createTextNode(' بێ sandbox — ئەگەر کەناڵەکە دەڵێت sandboxed iframe (لاپەڕەکە هەر پارێزراوە و ناتوانێت بگۆڕدرێت بۆ ڕیکلام)'));
      var lh = el('label', 'nsb'); var ch = document.createElement('input'); ch.type = 'checkbox'; ch.checked = !!hls; ch.setAttribute('data-hls', '1');
      lh.appendChild(ch); lh.appendChild(document.createTextNode(' پلەیەری HLS (m3u8) — تەنها ئەگەر لینکەکە m3u8 ی تێدا نییە و بەڵام ستریمی HLS ـە'));
      r.appendChild(n); r.appendChild(u); r.appendChild(d); r.appendChild(lb); r.appendChild(lh); rows.appendChild(r);
    }
    channels.forEach(function (c) { addRow(c.name, c.url, c.ns, c.hls); });
    var act = el('div', 'admrow');
    var a1 = el('button', 'admb', '+ beIN Sports 1'), a2 = el('button', 'admb', '+ کەناڵی نوێ'), sv = el('button', 'admb wide', '💾 پاشەکەوت');
    a1.type = a2.type = sv.type = 'button';
    a1.addEventListener('click', function () { addRow('beIN Sports 1', ''); });
    a2.addEventListener('click', function () { addRow('', ''); });
    sv.addEventListener('click', function () {
      var list = [], bad = 0;
      rows.querySelectorAll('.chrow').forEach(function (r) {
        var i = r.querySelectorAll('input'), name = i[0].value.trim(), url = YG.safeUrl(i[1].value), ns = !!(i[2] && i[2].checked);
        if (!name && !i[1].value.trim()) return;
        if (!name || !url) { bad++; return; }
        var hl = r.querySelector('input[data-hls]'); var o = { name: name, url: url }; if (ns) o.ns = true; if (hl && hl.checked) o.hls = true; list.push(o);
      });
      if (bad) { msg.style.color = '#dc2626'; msg.textContent = bad + ' کەناڵ ناوی یان لینکی HTTP/HTTPS دروستی نییە یان لینکی ڕیکلامە'; return; }
      msg.style.color = '#16a34a'; msg.textContent = '...';
      if (LOCAL) {
        YG.setLocalChannels(m.key, list); channels = list.length ? list : YG.defaultChannels(m); activeIdx = 0; renderBar(); select(0);
        msg.textContent = 'پاشەکەوت کرا ✓ — تەنها لای تۆ 🔒'; return;
      }
      /* یەکسەر لای خۆت دەگۆڕێت (بێ چاوەڕوانی)، پاشان بۆ Firebase دەنێردرێت و لای هەموو بینەران نوێ دەبێتەوە */
      channels = list.length ? list : YG.defaultChannels(m); activeIdx = 0; renderBar(); select(0);
      YG.saveChannels(m.key, list).then(function () {
        msg.style.color = '#16a34a'; msg.textContent = 'پاشەکەوت کرا بۆ هەموو کەس ✓';
        YG.findDuplicates(m.key, list).then(function (dups) {
          if (dups.length) { msg.style.color = '#d97706'; msg.textContent += ' — ئاگاداری: هەندێک لینک لە یارییەکی تریشدا هەمان لینکن'; }
        });
      }).catch(function (e) {
        var why = String(e && e.message || '');
        msg.style.color = '#dc2626';
        msg.textContent = 'نەنێردرا بۆ هەموو کەس ✗ (' + why + ')' + (/^40[13]/.test(why) ? ' — Rules ی Firebase نووسین لە yarigaChannels ڕێگەپێنەدات' : ' — ئینتەرنێت بپشکنە');
      });
    });
    act.appendChild(a1); act.appendChild(a2); act.appendChild(sv); box.appendChild(act);
  }

  /* ===== بینەرانی ڕاستەقینە: هەر ئامێرێک = یەک بینەر ===== */
  function canSee() { return admin || viewersPublic; }
  function showViewers() { $('viewersBox').style.display = canSee() ? 'block' : 'none'; }
  function refreshViewers() {
    if (!room) return;
    YG.beat(room, activeIdx + 1);
    showViewers();
    if (!canSee()) return;
    YG.viewerCounts(room).then(function (c) {
      var r = c[room] || { total: 1, s: {} };
      $('vTotal').textContent = String(Math.max(1, r.total));
      var sv = $('vSrv'); sv.innerHTML = '';
      channels.forEach(function (ch, i) {
        var chip = el('span', 'vchip', ch.name + ': ' + (r.s[i + 1] || 0)); sv.appendChild(chip);
      });
    });
  }
  function startViewers() {
    room = YG.roomId(m.home, m.away);
    /* ناوچەی کلیک نەمان (Block) + بڕینی سەرەوەی پەخش */
    blk = YGBlocks.init({ player: frame.parentNode, scope: 'c' + activeIdx, room: room, admin: admin, panel: $('cbAdmin'), onFirst: function () { window.ygPageReady && window.ygPageReady('blocks'); } });
    /* ئایا ژمارەی بینەر بۆ هەمووان دیار بێت؟ (یەکسەر نوێ دەبێتەوە، بێ داواکاری دووبارە) */
    YG.listen('yarigaSettings', function (d) {
      var v = !!(d && d.showViewersPublic === true);
      if (v === viewersPublic) return;
      viewersPublic = v; refreshViewers();
    }, { stream: false, every: 20000 });
    refreshViewers();
    setInterval(refreshViewers, 5000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshViewers(); });
    window.addEventListener('pagehide', function () { YG.leave(room); });
  }

  function paintMatch() {
    $('homeName').textContent = m.home; $('awayName').textContent = m.away;
    setTeamBadge($('homeBadge'), m.homeLetter, m.homeC1, m.homeC2, m.homeLogo);
    setTeamBadge($('awayBadge'), m.awayLetter, m.awayC1, m.awayC2, m.awayLogo);
    $('time').textContent = m.time;
    var sb = $('shareBtn'); if (sb) { sb.style.display = ''; sb.onclick = function () { YGShare.open(YGShare.playerUrl(m)); }; }
    document.title = m.home + ' دژی ' + m.away + ' | یاریگا یاری';
    paintStatus();
  }
  function paintStatus() {
    var st = $('status'), s = YG.status(m);
    if (s === 'live') { st.style.display = ''; st.className = 'badge b-live'; st.innerHTML = '<i class="dot"></i> ڕاستەوخۆ'; }
    else if (s === 'done') { st.style.display = ''; st.className = 'badge b-soon'; st.textContent = 'کۆتایی هاتووە'; }
    else { st.style.display = 'none'; }
  }

  /* ===== دەستپێکردن: یەکسەر لە کاشەوە، ئەگەر کاش نەبوو بە یەک داواکاری (یاری + کەناڵ پێکەوە) ===== */
  var started = false, channelsReady = false, gone = false;
  function withMatchStream(list) {
    var out = (list || []).slice();
    var stream = m && YG.safeUrl(m.streamUrl || '');
    if (stream) {
      out = out.filter(function (c) { return c.url !== stream; });
      out.unshift({ name: m.streamName || 'پەخشی تایبەتی ئەم یارییە', url: stream, hls: true });
    }
    return out;
  }
  function setChannelsFirst(l) {
    l = withMatchStream(l);
    if (window.YGHls && l.some(function (c) { return c.hls || YG.isHls(c.url); })) YGHls.warm();
    channelsReady = true; channels = l; activeIdx = 0;
    try { var saved = parseInt(localStorage.getItem('yg_active_channel_' + m.key), 10); if (isFinite(saved) && saved >= 0 && saved < l.length) activeIdx = saved; } catch (e) {}
    renderBar(); select(activeIdx); buildAdmin();
    window.ygPageReady && window.ygPageReady('data');
  }
  function begin(k, md, cachedList) {
    if (started) return; started = true;
    id = k; m = YG.norm(k, md); paintMatch();
    /* لینکە کۆنەکان (/m/کۆد یان ?id=) بۆ لینکی جوانی نوێ دەگۆڕدرێن بێ ڕیفرێش */
    try { var cp = YG.matchPath(m); if (dec(location.pathname) !== dec(cp) && history.replaceState) history.replaceState(null, '', cp); } catch (e) {}
    var lc = LOCAL ? YG.localChannels(k) : null; if (lc) cachedList = YG.toList(lc);
    if (cachedList && cachedList.length) setChannelsFirst(cachedList);
    else if (cachedList) setChannelsFirst(YG.defaultChannels(m));
    else note(LOADING, true);
    startViewers();

    /* نوێبوونەوەی یەکسەر: کەناڵ و زانیاری یاری هەر کاتێک بگۆڕدرێن لای هەمووان دەگۆڕدرێن */
    YG.listen('yarigaChannels/' + encodeURIComponent(m.key), function (d) {
      if (LOCAL && YG.localChannels(m.key)) return;   /* لە دۆخی تایبەتدا کەناڵەکانی خۆت دەمێنن */
      var l = YG.toList(d); if (!l.length) l = YG.defaultChannels(m);
      if (!channelsReady) { setChannelsFirst(l); return; }
      if (JSON.stringify(l) === JSON.stringify(channels)) return;
      var oldUrl = channels[activeIdx] ? channels[activeIdx].url : '';
      channels = l;
      var kk = -1; l.forEach(function (c, i) { if (kk < 0 && c.url === oldUrl) kk = i; });
      if (kk >= 0) { activeIdx = kk; renderBar(); scopeSync(); }
      else { activeIdx = 0; renderBar(); select(0); }
    });
    if (!LOCAL) YG.listen('yarigaMatches/' + encodeURIComponent(m.key), function (d) {
      if (!d || !d.homeTeam) { gone = true; setStream(''); note('ئەم یارییە سڕاوەتەوە'); return; }
      gone = false;
      var oldMatchStream = m.streamUrl || '';
      m = YG.norm(m.key, d); paintMatch();
      if ((m.streamUrl || '') !== oldMatchStream) {
        channels = withMatchStream(channels); activeIdx = 0; renderBar(); select(0);
      } else if (canPlay() !== lastBlock || !curUrl) select(activeIdx);
    }, { stream: false, every: 8000 });
    setInterval(function () { if (gone) return; paintStatus(); if (canPlay() !== lastBlock) select(activeIdx); }, 15000);
  }
  function notFound() { $('homeName').textContent = 'یارییەکە نەدۆزرایەوە'; note(''); bar.innerHTML = ''; window.ygPageReady && window.ygPageReady(); }
  function fail() { if (!started) { $('homeName').textContent = 'هەڵە لە پەیوەندی'; note(''); window.ygPageReady && window.ygPageReady(); } }

  var cm = YG.cachedMatches();
  if (LOCAL) { var lmx = YG.localMatches(); if (lmx) cm = lmx; }
  var key = id || (cm ? findKey(cm) : '');
  if (key && cm && cm[key] && cm[key].homeTeam) {
    begin(key, cm[key], YG.cachedChannels(key));          /* یەکسەر لە کاشەوە */
  } else if (id) {
    var pc0 = YG.prefetchChannels().catch(function () { return null; });
    YG.getRaw('yarigaMatches/' + encodeURIComponent(id)).then(function (d) {
      if (!d || !d.homeTeam) { notFound(); return; }
      return pc0.then(function () { begin(id, d, YG.cachedChannels(id)); });
    }).catch(fail);
  } else {
    var pc = YG.prefetchChannels().catch(function () { return null; });   /* هەردوو داواکاری پێکەوە */
    YG.loadRaw().then(function (raw) {
      var k = findKey(raw);
      if (!k || !raw[k] || !raw[k].homeTeam) { notFound(); return; }
      return pc.then(function () { begin(k, raw[k], YG.cachedChannels(k)); });
    }).catch(fail);
  }
});
