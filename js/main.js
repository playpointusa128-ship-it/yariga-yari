/* لاپەڕەی سەرەکی: یارییەکانی دوێنێ / ئەمڕۆ / سبەینێ لە هەمان داتابەیس + کۆنتڕۆڵی بەڕێوەبەر */
document.addEventListener('DOMContentLoaded', function () {
  var $ = function (i) { return document.getElementById(i); };
  var grid = $('matchesGrid'), empty = $('emptyState'), heading = $('dayTitle'), box = $('adminBox');
  var NAMES = { yesterday: 'دوێنێ', today: 'ئەمڕۆ', tomorrow: 'سبەینێ' };
  var all = [], raw = {}, day = 'today', admin = YG.isAdmin(), viewersPublic = false, counts = {};
  var gotData = false, minWait = false, ready = false, lastSig = '', histInit = false;
  var failed = false;                               /* ئەگەر ٩ چرکە هیچ داتایەک نەهات: "هیچ یارییەک نییە" نیشان نادرێت، پەیامی ئینتەرنێت نیشان دەدرێت */
  var LOCAL = YG.isLocal();                         /* دۆخی تایبەت: گۆڕانکاری تەنها لای خۆت */
  var writing = 0, pendingRemote, remoteT = null;   /* نوێبوونەوەی stream لەکاتی نووسیندا دوا دەخرێت بۆ ئەوەی داتای کۆن نەگەڕێتەوە */
  var loadEl = $('loadingState');

  function team(name, letter, c1, c2, logo) {
    var t = document.createElement('div'); t.className = 'team';
    var b = document.createElement('div'); b.className = 'team-badge';
    setTeamBadge(b, letter, c1, c2, logo);
    t.appendChild(b); t.appendChild(document.createTextNode(name));
    return t;
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function dayList(d) {
    var now = new Date();
    return all.filter(function (m) { return m.day === d; }).sort(function (a, b) {
      var fa = YG.status(a, now) === 'done' ? 1 : 0, fb = YG.status(b, now) === 'done' ? 1 : 0;
      return fa !== fb ? fa - fb : a.order - b.order;
    });
  }
  function msg(t, bad) { var s = $('admMsg'); if (s) { s.textContent = t; s.style.color = bad ? '#dc2626' : '#16a34a'; } }
  /* گۆڕانکاری یەکسەر لای خۆت دەردەکەوێت (بێ چاوەڕوانی)، ئینجا دەنێردرێت بۆ هەموو کەس */
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function withUpdates(u) {
    var r = clone(raw);
    Object.keys(u).forEach(function (p) {
      var parts = p.split('/'), v = u[p];
      if (parts.length === 1) { if (v === null) delete r[p]; else r[p] = v; }
      else { r[parts[0]] = r[parts[0]] || {}; if (v === null) delete r[parts[0]][parts[1]]; else r[parts[0]][parts[1]] = v; }
    });
    return r;
  }
  function onRemote(d) {
    pendingRemote = d;
    if (writing > 0) return;
    clearTimeout(remoteT); remoteT = setTimeout(flushRemote, 100);   /* چەند ئیڤێنتی پەیدرپەی Firebase دەبنە یەک نوێکردنەوە */
  }
  function flushRemote() {
    if (writing > 0 || pendingRemote === undefined) return;
    var d = pendingRemote; pendingRemote = undefined; setRaw(d);
  }
  function commit(newRaw, send, ok) {
    setRaw(newRaw); msg('...');
    if (LOCAL) {                                     /* تەنها لای خۆت: هیچ شتێک بۆ Firebase نانێردرێت */
      YG.setLocalMatches(raw); msg((ok || 'پاشەکەوت کرا ✓') + ' — تەنها لای تۆ 🔒'); pushSnap(raw); return;
    }
    writing++;
    send().then(function () { msg(ok || 'پاشەکەوت کرا ✓'); pushSnap(raw); })
      .catch(function () {
        msg('هەڵە: Rules ی Firebase بپشکنە', true);
        YG.loadRaw().then(function (r) { pendingRemote = r; }).catch(function () {});
      })
      .then(function () { setTimeout(function () { writing--; flushRemote(); }, 700); });
  }
  function patchRun(u, ok) { commit(withUpdates(u), function () { return YG.patch(u); }, ok); }
  function putRun(key, obj, ok) { var r = clone(raw); r[key] = obj; commit(r, function () { return YG.putMatch(key, obj); }, ok); }

  function reorder(list) { var u = {}; list.forEach(function (m, i) { u[m.key + '/sortOrder'] = i; }); patchRun(u, 'ڕیزبەندی گۆڕدرا ✓'); }
  function moveTo(list, m, pos) {
    var l = list.filter(function (x) { return x.key !== m.key; });
    l.splice(Math.max(0, Math.min(pos, l.length)), 0, m); reorder(l);
  }

  function render() {
    document.querySelectorAll('#dayTabs .dtab').forEach(function (b) { b.classList.toggle('active', b.dataset.day === day); });
    heading.textContent = 'یارییەکانی ' + NAMES[day];
    if (!ready) { loadEl.classList.add('show'); empty.classList.remove('show'); grid.innerHTML = ''; lastSig = ''; return; }
    if (failed && !gotData) {
      if (window.ygPageReady) window.ygPageReady();
      loadEl.innerHTML = '<i class="spin"></i><p>ناتوانرێت یارییەکان بهێنرێت — ئینتەرنێت بپشکنە، خۆکارانە دووبارە هەوڵ دەدرێتەوە...</p>';
      loadEl.classList.add('show'); empty.classList.remove('show'); grid.innerHTML = ''; lastSig = ''; return;
    }
    loadEl.classList.remove('show');
    if (window.ygPageReady) window.ygPageReady();
    var list = dayList(day), now = new Date();
    var sig = day + '#' + list.map(function (m) {
      return [m.key, m.home, m.away, m.homeLogo, m.awayLogo, m.time, m.score, m.chLabel, m.order, m.start ? m.start.getTime() : 0, YG.status(m, now)].join('~');
    }).join('||');
    if (sig === lastSig) return;
    lastSig = sig;
    grid.innerHTML = '';
    list.forEach(function (m, idx) {
      var st = YG.status(m, now);
      var wrap = el('div', 'cardwrap');
      var clickable = day === 'today' && st !== 'done';
      var a = document.createElement(clickable ? 'a' : 'div');
      if (clickable) a.href = YG.matchPath(m);
      a.className = 'card' + (st === 'live' ? ' live' : '');
      a.dataset.cat = m.cat;

      var top = el('div', 'top');
      top.innerHTML = (st === 'live' ? '<span class="badge b-live"><i class="dot"></i> ڕاستەوخۆ</span>'
        : st === 'done' ? '<span class="badge b-soon">کۆتایی هاتووە</span>'
        : '');

      var teams = el('div', 'teams');
      teams.appendChild(team(m.home, m.homeLetter, m.homeC1, m.homeC2, m.homeLogo));
      teams.appendChild(el('div', 'vs', 'VS'));
      teams.appendChild(team(m.away, m.awayLetter, m.awayC1, m.awayC2, m.awayLogo));

      var meta = el('div', 'meta');
      meta.appendChild(el('span', '', st === 'done' || day === 'yesterday' ? '⚽ ' + m.score : '🕙 ' + m.time));
      if (m.chLabel) { var chl = el('span', 'chlabel', '📺 ' + m.chLabel); chl.dir = 'auto'; meta.appendChild(chl); }

      a.appendChild(top); a.appendChild(teams); a.appendChild(meta);
      if (clickable) a.appendChild(el('div', 'cta', '▶ بینینی کەناڵەکان'));
      if (clickable) {
        var rid = YG.roomId(m.home, m.away), vb = el('div', 'vbox');
        vb.dataset.room = rid; vb.style.display = canSee() ? 'block' : 'none';
        vb.innerHTML = '<span>👁️ بینەرانی یاری:</span> <b class="vc">' + ((counts[rid] && counts[rid].total) || 0) + '</b>';
        a.appendChild(vb);
      }
      wrap.appendChild(a);

      if (admin) {
        var bar = el('div', 'admbar');
        [['⏫', 'سەرەوە', function () { moveTo(list, m, 0); }],
         ['🔼', 'سەرتر', function () { moveTo(list, m, idx - 1); }],
         ['🔽', 'خوارتر', function () { moveTo(list, m, idx + 1); }],
         ['⏬', 'خوارەوە', function () { moveTo(list, m, list.length); }],
         ['⚙️', 'دەستکاری', function () { openEditor(m); }],
         ['🗑️', 'سڕینەوە', function () { if (confirm('ئەم یارییە بسڕدرێتەوە؟')) { var du = {}; du[m.key] = null; patchRun(du, 'سڕایەوە ✓'); } }]
        ].forEach(function (b) {
          var x = el('button', 'admb', b[0]); x.type = 'button'; x.title = b[1]; x.addEventListener('click', b[2]); bar.appendChild(x);
        });
        wrap.appendChild(bar);
      }
      grid.appendChild(wrap);
    });
    empty.classList.toggle('show', list.length === 0);
    empty.querySelector('p').textContent = 'هیچ یارییەک نییە بۆ ' + NAMES[day];
  }

  function setRaw(r) {
    raw = (r && typeof r === 'object') ? clone(r) : {};
    all = YG.fromRaw(raw); gotData = true; failed = false;
    if (!ready && minWait) ready = true;
    if (admin && !histInit) { histInit = true; pushSnap(raw); }
    render(); updBoxes();
  }

  function canSee() { return admin || viewersPublic; }
  function updBoxes() {
    document.querySelectorAll('.vbox').forEach(function (b) {
      b.style.display = canSee() ? 'block' : 'none';
      var c = counts[b.dataset.room]; b.querySelector('.vc').textContent = String(c ? c.total : 0);
    });
  }
  function pollViewers() {
    if (!canSee()) { updBoxes(); return; }
    YG.viewerCounts().then(function (c) { counts = c; updBoxes(); });
  }

  /* ===== مێژووی Undo / Redo (لە ئامێری بەڕێوەبەردا) ===== */
  var HK = LOCAL ? 'yariga_hist_local' : 'yariga_hist_v2', hist = { stack: [], idx: -1 };
  try { var hs = JSON.parse(localStorage.getItem(HK) || 'null'); if (hs && Array.isArray(hs.stack)) hist = hs; } catch (e) {}
  function saveHist() { try { localStorage.setItem(HK, JSON.stringify(hist)); } catch (e) {} updHist(); }
  function pushSnap(raw) {
    var s = JSON.stringify(raw || {});
    if (hist.stack[hist.idx] === s) { updHist(); return; }
    hist.stack = hist.stack.slice(0, hist.idx + 1); hist.stack.push(s);
    if (hist.stack.length > 40) hist.stack.shift();
    hist.idx = hist.stack.length - 1; saveHist();
  }
  function updHist() {
    var u = $('btnUndo'), r = $('btnRedo'); if (!u || !r) return;
    var cu = hist.idx > 0, cr = hist.idx >= 0 && hist.idx < hist.stack.length - 1;
    u.disabled = !cu; r.disabled = !cr; u.style.opacity = cu ? 1 : .45; r.style.opacity = cr ? 1 : .45;
  }
  function goHist(i, txt) {
    if (i < 0 || i >= hist.stack.length) return;
    hist.idx = i; saveHist(); msg('...');
    var snap = JSON.parse(hist.stack[i]); setRaw(snap);
    if (LOCAL) { YG.setLocalMatches(snap); msg(txt + ' — تەنها لای تۆ 🔒'); return; }
    writing++;
    YG.putAll(snap).then(function () { msg(txt); })
      .catch(function () { msg('هەڵە: Rules ی Firebase بپشکنە', true); })
      .then(function () { setTimeout(function () { writing--; flushRemote(); }, 700); });
  }

  document.querySelectorAll('#dayTabs .dtab').forEach(function (b) {
    b.addEventListener('click', function () { day = b.dataset.day; render(); });
  });

  /* ===== ئەدمین ===== */
  function field(form, id, label, val, ltr) {
    var w = el('label', 'admf'); w.appendChild(el('span', '', label));
    var i = document.createElement('input'); i.type = 'text'; i.id = id; i.value = val || ''; if (ltr) i.dir = 'ltr';
    w.appendChild(i); form.appendChild(w); return i;
  }
  function openEditor(m) {
    var isNew = !m; m = m || { day: day, chLabel: YG.defLabel(day), home: '', away: '', homeLogo: '', awayLogo: '', time: '', score: '0 - 0', start: null, link: '', link2: '' };
    var back = el('div', 'admmodal'), form = el('div', 'admform');
    form.appendChild(el('h3', '', isNew ? '➕ زیادکردنی یاری' : '⚙️ دەستکاری یاری'));
    field(form, 'f_home', 'یانەی یەکەم', m.home); field(form, 'f_away', 'یانەی دووەم', m.away);
    field(form, 'f_hl', 'لینکی لۆگۆی یانەی یەکەم', m.homeLogo, 1); field(form, 'f_al', 'لینکی لۆگۆی یانەی دووەم', m.awayLogo, 1);
    field(form, 'f_time', 'کاتی پیشاندان (نموونە: 10:00 شەو)', m.time); field(form, 'f_score', 'ئەنجام', m.score);
    field(form, 'f_ch', 'نووسینی سەر کارت (کەناڵ) — بەتاڵ = نەیبینرێت', m.chLabel, 1);
    field(form, 'f_start', 'کاتی دەستپێک بە کاتی عێراق (2026-11-25T20:00:00)', m.start ? YG.iraqString(m.start) : '', 1);
    var dl = el('label', 'admf'); dl.appendChild(el('span', '', 'ڕۆژ'));
    var sel = document.createElement('select'); sel.id = 'f_day';
    Object.keys(NAMES).forEach(function (k) { var o = el('option', '', NAMES[k]); o.value = k; if (k === m.day) o.selected = true; sel.appendChild(o); });
    dl.appendChild(sel); form.appendChild(dl);
    field(form, 'f_l1', 'لینکی پەخشی سێرڤەری ١', m.link, 1); field(form, 'f_l2', 'لینکی پەخشی سێرڤەری ٢', m.link2, 1);
    field(form, 'f_streamName', 'ناوی پەخشی تایبەت بەم یارییە', m.streamName || 'پەخشی ڕاستەوخۆ');
    field(form, 'f_streamUrl', 'لینکی پەخش (M3U8 یان TS) تایبەت بەم یارییە', m.streamUrl, 1);
    var streamHint = el('div', 'admmsg', 'ئەم لینکە تەنها بۆ ئەم یارییە پاشەکەوت دەکرێت؛ لینکەکانی یارییەکانی تر ناگۆڕێت.'); form.appendChild(streamHint);
    var row = el('div', 'admrow');
    var save = el('button', 'admb wide', '💾 پاشەکەوتکردن بۆ هەموو کەس'), cancel = el('button', 'admb', '✕');
    cancel.type = save.type = 'button';
    cancel.addEventListener('click', function () { back.remove(); });
    save.addEventListener('click', function () {
      var v = function (i) { return $(i).value.trim(); };
      if (!v('f_home') || !v('f_away')) { alert('ناوی هەردوو یانە بنووسە'); return; }
      var st = YG.parseTime(v('f_start'));
      var d = $('f_day').value;
      var streamInput = v('f_streamUrl'), streamUrl = streamInput ? YG.safeUrl(streamInput) : '';
      if (streamInput && !streamUrl) { alert('لینکەکە دروست نییە؛ تکایە URL ـێکی HTTP یان HTTPS بنووسە.'); return; }
      var obj = { date: d, homeTeam: v('f_home'), awayTeam: v('f_away'), homeLogo: v('f_hl'), awayLogo: v('f_al'),
        displayTime: v('f_time'), fallbackScore: v('f_score') || '0 - 0', link: v('f_l1') || YG.DEFAULT_LINK, link2: v('f_l2') || v('f_l1') || YG.DEFAULT_LINK,
        streamUrl: streamUrl, streamName: v('f_streamName') || 'پەخشی ڕاستەوخۆ', sortOrder: isNew ? dayList(d).length : m.order };
      var chv = v('f_ch');   /* هەمان ناوی بنەڕەتی = دانانێت، تا لەگەڵ ڕۆژەکە بگۆڕێت (ئەمڕۆ/سبەینێ) */
      if (chv !== YG.defLabel(d) && chv !== YG.defLabel(m.day)) obj.channelLabel = chv;
      if (st) obj.start = st.toISOString();
      var key = m.key;
      if (isNew) {
        var slug = (obj.homeTeam + '_' + obj.awayTeam).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '_').replace(/^_+|_+$/g, '');
        key = 'eu_' + d + '_' + (slug || 'match') + '_' + Date.now();
      }
      back.remove(); putRun(key, obj);
    });
    row.appendChild(save); row.appendChild(cancel); form.appendChild(row);
    back.appendChild(form); document.body.appendChild(back);
  }

  var toggleBtn = null;
  function updToggle() {
    if (!toggleBtn) return;
    toggleBtn.textContent = viewersPublic ? '👁️ ڤیو: لای هەمووان دیارە' : '🔒 ڤیو: تەنها لای من';
    toggleBtn.className = 'admx wide ' + (viewersPublic ? 'g' : 'gray');
  }
  function iraqToday() { return new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); }

  /* ===== یارییەکانی js/data.js (CODE_MATCHES) دەگۆڕدرێن بۆ شێوازی داتابەیس ===== */
  function pad2(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2] : ''; }
  function fmtTime(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t || '';
    var h = +m[1], p = h < 5 ? 'شەو' : h < 12 ? 'بەیانی' : h < 18 ? 'ئێوارە' : 'شەو';
    return (h % 12 || 12) + ':' + m[2] + ' ' + p;
  }
  function iraqDate(off) { return new Date(Date.now() + 3 * 3600000 + off * 86400000).toISOString().slice(0, 10); }
  function codeEntries() {
    var src = (typeof CODE_MATCHES !== 'undefined' && Array.isArray(CODE_MATCHES)) ? CODE_MATCHES : [];
    var offs = { yesterday: -1, today: 0, tomorrow: 1 }, out = [];
    src.forEach(function (c, i) {
      if (!c || !c.home || !c.away) return;
      var d = offs.hasOwnProperty(c.date) ? c.date : 'today';
      var key = 'code_' + String(c.id || (d + '_' + i)).replace(/[^a-zA-Z0-9_-]+/g, '_');
      var l1 = YG.safeUrl(c.link), l2 = YG.safeUrl(c.link2);
      var obj = { date: d, homeTeam: c.home, awayTeam: c.away,
        homeLogo: c.homeLogo || LEAGUES.logoOf(c.home), awayLogo: c.awayLogo || LEAGUES.logoOf(c.away),
        displayTime: c.displayTime || fmtTime(c.time), fallbackScore: c.score || '0 - 0',
        link: l1 || YG.DEFAULT_LINK, link2: l2 || l1 || YG.DEFAULT_LINK, sortOrder: 0 };
      var st = c.start ? YG.parseTime(c.start) : (pad2(c.time) ? YG.parseTime(iraqDate(offs[d]) + 'T' + pad2(c.time) + ':00') : null);
      if (typeof c.channelLabel === 'string') obj.channelLabel = c.channelLabel;
      if (st) obj.start = st.toISOString();
      out.push({ key: key, obj: obj, channels: YG.toList(c.channels || []) });
    });
    return out;
  }

  function buildAdmin() {
    if (!admin) return;
    box.style.display = 'block'; box.className = 'admbox admdark';
    var leagueOpts = Object.keys(LEAGUES).filter(function (k) { return k !== 'logoOf'; })
      .map(function (k) { return '<option value="' + k + '">' + LEAGUES[k].label + '</option>'; }).join('');
    box.innerHTML =
      '<div class="admt">کۆنتڕۆڵی تایبەت (' + YG.ADMIN_MAIL + ')</div>' +
      (LOCAL ? '<div class="localbar">🔒 دۆخی تایبەت چالاکە — هەموو گۆڕانکارییەکان تەنها لای تۆ دەردەکەون و بینەران هەر وەک خۆی دەبینن</div>' : '') +
      '<div class="admmsg" id="admMsg"></div>' +
      '<div class="admsec">' +
        '<div class="admsec-t">🧰 ئامرازەکانی تایبەت</div>' +
        '<div class="admwrap" id="privRow"></div>' +
      '</div>' +
      '<div class="admsec">' +
        '<div class="admsec-t">⚽ زیادکردنی یاری لە خولەکان</div>' +
        '<label class="admf"><span>١. خول هەڵبژێرە</span><select id="lgSel">' + leagueOpts + '</select></label>' +
        '<div class="admgrid"><label class="admf"><span>یانەی یەکەم</span><select id="hSel"></select></label>' +
        '<label class="admf"><span>یانەی دووەم</span><select id="aSel"></select></label></div>' +
        '<div class="admprev"><div><img id="hImg" alt=""><div id="hName"></div></div><b>VS</b><div><img id="aImg" alt=""><div id="aName"></div></div></div>' +
        '<label class="admf"><span>نووسینی سەر کارت (کەناڵ) — بەتاڵ = بنەڕەتی</span><input type="text" id="addCh" dir="auto"></label>' +
        '<label class="admf"><span>ناوی کەناڵی پەخش (ئارەزوومەندانە)</span><input type="text" id="addStreamName" dir="auto" placeholder="نموونە: beIN Sports 1"></label>' +
        '<label class="admf"><span>لینکی پەخش M3U8 / TS (ئارەزوومەندانە — ڕاستەوخۆ لە پلەیەری وێبسایت پەخش دەکرێت)</span><input type="url" id="addStreamUrl" dir="ltr" placeholder="https://example.com/live.m3u8 یان https://example.com/live.ts"></label>' +
        '<div class="admgrid"><input type="text" id="addTime" placeholder="کاتی پیشاندان (نموونە: 10:00 شەو)">' +
        '<select id="addDay"><option value="today">ئەمڕۆ (today)</option><option value="tomorrow">سبەینێ (tomorrow)</option><option value="yesterday">دوێنێ (yesterday)</option></select></div>' +
        '<label class="admf"><span>Date Time (بە کاتی عێراق)</span><input type="text" id="addDt" dir="ltr" value="' + iraqToday() + 'T20:00:00"></label>' +
        '<button type="button" class="admx wide blue" id="addBtn">➕ زیادکردنی یاری بە لۆگۆ و کات</button>' +
      '</div>' +
      '<div class="admgrid2"><button type="button" class="admx wide amber" id="btnUndo">↩️ Undo</button><button type="button" class="admx wide indigo" id="btnRedo">↪️ Redo</button></div>' +
      '<div class="admgrid2" id="tgRow"></div>' +
      '<div class="admwrap" id="mvRow"></div>';

    /* ===== دووگمەکانی دۆخی تایبەت + هێنانەوەی یارییەکانی کۆد ===== */
    (function () {
      var row = $('privRow');
      function mk(label, cls, fn) { var b = el('button', 'admx ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); row.appendChild(b); return b; }

      /* دۆخی تایبەت: چالاک بکە = لە ئێستاوە هەموو گۆڕانکارییەک تەنها لای خۆت */
      mk(LOCAL ? '🔓 کوژاندنەوەی دۆخی تایبەت (سڕینەوەی گۆڕانکارییە تایبەتەکان)' : '🔒 دۆخی تایبەت: گۆڕانکاری تەنها لای من', LOCAL ? 'gray' : 'indigo', function () {
        if (LOCAL) {
          if (!confirm('دۆخی تایبەت دەکوژێتەوە و ئەو گۆڕانکارییانەی بڵاو نەکراونەتەوە دەسڕدرێنەوە. بەردەوام بم؟')) return;
          YG.clearLocal(); location.reload();
        } else {
          YG.setLocalMatches(clone(raw)); YG.setLocal(true); location.reload();
        }
      }).style.flexBasis = '100%';

      if (LOCAL) mk('📤 بڵاوکردنەوەی گۆڕانکارییەکان بۆ هەموو کەس', 'g', function () {
        if (!confirm('هەموو گۆڕانکارییە تایبەتەکانت (یاری، کەناڵ، بلۆکەکان) بۆ هەموو بینەران بڵاو دەکرێتەوە. بەردەوام بم؟')) return;
        msg('...');
        var snap = clone(raw), jobs = [YG.putAll(snap)];
        Object.keys(snap).forEach(function (k) { var c = YG.localChannels(k); if (c) jobs.push(YG.saveChannels(k, YG.toList(c))); });
        YG.localBlockRooms().forEach(function (room) {
          var b = YG.localBlock(room); if (b) { var rp = room.split('#'); jobs.push(YG.put('yarigaClickBlocks/' + encodeURIComponent(rp[0] + '__site2' + (rp[1] ? '__' + rp[1] : '')), b)); }
        });
        Promise.all(jobs).then(function () { YG.clearLocal(); msg('بڵاوکرایەوە بۆ هەموو کەس ✓'); setTimeout(function () { location.reload(); }, 700); })
          .catch(function () { msg('هەڵە: Rules ی Firebase یان ئینتەرنێت بپشکنە — هیچ شتێک نەسڕایەوە', true); });
      }).style.flexBasis = '100%';

      /* هێنانەوەی یارییەکانی js/data.js بۆ ناو ماڵپەڕ */
      mk('📥 هێنانەوەی یارییەکانی کۆد (data.js)', 'blue', function () {
        var es = codeEntries();
        if (!es.length) { msg('هیچ یارییەک لە js/data.js نییە', true); return; }
        if (!confirm(es.length + ' یاری لە کۆدەوە دەهێنرێت' + (LOCAL ? ' (تەنها لای تۆ)' : ' بۆ هەموو کەس') + '. هەمان یاری دووبارە نابێتەوە، نوێ دەبێتەوە. بەردەوام بم؟')) return;
        var r = clone(raw), upd = {}, mxs = {};
        es.forEach(function (e) {
          var d = e.obj.date;
          if (mxs[d] === undefined) { mxs[d] = -1; Object.keys(r).forEach(function (k) { if (r[k] && r[k].date === d && typeof r[k].sortOrder === 'number') mxs[d] = Math.max(mxs[d], r[k].sortOrder); }); }
          e.obj.sortOrder = (r[e.key] && typeof r[e.key].sortOrder === 'number') ? r[e.key].sortOrder : ++mxs[d];
          r[e.key] = e.obj; upd[e.key] = e.obj;
          if (LOCAL) YG.setLocalChannels(e.key, e.channels);
        });
        commit(r, function () {
          return YG.patch(upd).then(function () { return Promise.all(es.map(function (e) { return e.channels.length ? YG.saveChannels(e.key, e.channels) : Promise.resolve(); })); });
        }, es.length + ' یاری هێنرانە ناو ماڵپەڕ ✓');
      }).style.flexBasis = '100%';
    })();

    var lg = $('lgSel'), hs = $('hSel'), as = $('aSel');
    function previews() {
      $('hImg').src = LEAGUES.logoOf(hs.value); $('aImg').src = LEAGUES.logoOf(as.value);
      $('hName').textContent = hs.value; $('aName').textContent = as.value;
    }
    function fillTeams() {
      var t = LEAGUES[lg.value].teams; hs.innerHTML = as.innerHTML = '';
      t.forEach(function (x, i) {
        var o1 = el('option', '', x.name); o1.value = x.name; if (i === 0) o1.selected = true; hs.appendChild(o1);
        var o2 = el('option', '', x.name); o2.value = x.name; if (i === 1) o2.selected = true; as.appendChild(o2);
      });
      previews();
    }
    lg.addEventListener('change', fillTeams); hs.addEventListener('change', previews); as.addEventListener('change', previews);
    fillTeams();

    $('addBtn').addEventListener('click', function () {
      var h = hs.value, a = as.value;
      if (!h || !a) return;
      if (h === a) { msg('تکایە دوو یانەی جیاواز هەڵبژێرە.', true); return; }
      var d = $('addDay').value, st = YG.parseTime($('addDt').value.trim());
      var streamInput = $('addStreamUrl').value.trim();
      var streamUrl = streamInput ? YG.safeUrl(streamInput) : '';
      if (streamInput && !streamUrl) { msg('لینکەکە دروست نییە؛ تکایە URL ـێکی HTTP یان HTTPS بنووسە.', true); return; }
      var obj = { date: d, homeTeam: h, awayTeam: a, homeLogo: LEAGUES.logoOf(h), awayLogo: LEAGUES.logoOf(a),
        displayTime: $('addTime').value.trim() || '08:00 شەو', fallbackScore: '0 - 0',
        link: YG.DEFAULT_LINK, link2: YG.DEFAULT_LINK, streamUrl: streamUrl, streamName: $('addStreamName').value.trim() || 'کەناڵی ڕاستەوخۆ', sortOrder: dayList(d).length };
      var chv = $('addCh').value.trim(); if (chv) obj.channelLabel = chv;
      if (st) obj.start = st.toISOString();
      var slug = (h + '_' + a).toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '_').replace(/^_+|_+$/g, '');
      var matchKey = 'eu_' + d + '_' + (slug || 'match') + '_' + Date.now();
      var streamName = $('addStreamName').value.trim() || 'کەناڵی ڕاستەوخۆ';
      $('addTime').value = ''; $('addCh').value = ''; $('addStreamName').value = ''; $('addStreamUrl').value = '';
      day = d; putRun(matchKey, obj, 'یارییەکە زیاد کرا ✓');
      if (streamUrl) {
        var initialChannels = [{ name: streamName, url: streamUrl }];
        if (LOCAL) YG.setLocalChannels(matchKey, initialChannels);
        else YG.saveChannels(matchKey, initialChannels).then(function () { msg('یاری و لینکی پەخش پاشەکەوت کرا بۆ هەموو کەس ✓'); })
          .catch(function () { msg('یاری زیاد کرا، بەڵام لینکی M3U8 پاشەکەوت نەکرا؛ Rules ی Firebase بپشکنە.', true); });
      }
    });
    $('btnUndo').addEventListener('click', function () {
      if (hist.idx <= 0) { msg('هیچ گۆڕانکارییەکی پێشتر نییە بۆ Undo.', true); return; }
      goHist(hist.idx - 1, 'Undo جێبەجێ کرا ✓');
    });
    $('btnRedo').addEventListener('click', function () {
      if (hist.idx < 0 || hist.idx >= hist.stack.length - 1) { msg('هیچ گۆڕانکارییەکی دواتر نییە بۆ Redo.', true); return; }
      goHist(hist.idx + 1, 'Redo جێبەجێ کرا ✓');
    });
    updHist();

    /* ڤیو: لای هەمووان دیار بێت یان تەنها لای بەڕێوەبەر */
    toggleBtn = el('button', 'admx wide gray'); toggleBtn.type = 'button'; toggleBtn.style.flex = '1 1 100%';
    toggleBtn.addEventListener('click', function () {
      viewersPublic = !viewersPublic; updToggle(); updBoxes(); msg('...');
      YG.setViewersPublic(viewersPublic).then(function () {
        msg(viewersPublic ? 'ئێستا ڤیو لای هەموو کەس دەردەکەوێت!' : 'ئێستا ڤیو تەنها لای خۆت دەردەکەوێت!'); pollViewers();
      }).catch(function () { viewersPublic = !viewersPublic; updToggle(); updBoxes(); msg('هەڵە: Rules ی Firebase بپشکنە', true); });
    });
    $('tgRow').appendChild(toggleBtn); $('tgRow').style.display = 'flex'; updToggle();

    /* گواستنەوە و سڕینەوە */
    function move(from, to, label) {
      return [label, function () {
        var u = {}, n = 0; all.forEach(function (m) { if (m.day === from) { u[m.key + '/date'] = to; n++; } });
        if (!n) { msg('هیچ یارییەک نییە بۆ گواستنەوە.', true); return; }
        patchRun(u, 'گوازرایەوە ✓');
      }];
    }
    [['🗑️ سڕینەوەی دوێنێ', 'red', function () {
        var u = {}, n = 0; all.forEach(function (m) { if (m.day === 'yesterday') { u[m.key] = null; n++; } });
        if (!n) { msg('هیچ یارییەک لە بەشی دوێنێدا نەبوو.', true); return; }
        patchRun(u, 'یارییەکانی دوێنێ سڕدرانەوە (' + n + ') ✓');
      }],
     ['⬇️ دوێنێ بۆ ئەمڕۆ', 'cyan', move('yesterday', 'today')[1]],
     ['⬆️ سبەینێ بۆ ئەمڕۆ', 'green', move('tomorrow', 'today')[1]],
     ['⬆️ ئەمڕۆ بۆ سبەینێ', 'violet', move('today', 'tomorrow')[1]],
     ['⬇️ ئەمڕۆ بۆ دوێنێ', 'orange', move('today', 'yesterday')[1]]
    ].forEach(function (x) {
      var b = el('button', 'admx ' + x[1], x[0]); b.type = 'button'; b.addEventListener('click', x[2]); $('mvRow').appendChild(b);
    });
  }

  /* دووگمەی بەڕێوەبەر بنەڕەتی شاراوەیە (display:none) و تەنها بۆ بەڕێوەبەر دەردەکەوێت (display:block):
     - ئەگەر پێشتر چووبیتە ژوورەوە (بۆ چوونەدەرەوە)
     - یان ئەگەر لینکەکە بکەیتەوە بە  ...?admin  یان  ...#admin */
  var lgWrap = $('adminLoginWrap');
  if (lgWrap && (admin || /(^|[?&#])admin(=|&|$)/.test(location.search + location.hash))) lgWrap.style.display = 'block';
  var lg = $('adminLogin');
  if (lg) {
    if (admin) lg.textContent = '🚪 چوونەدەرەوە';
    lg.addEventListener('click', function () {
      if (admin) { YG.logout(); location.reload(); }
      else if (YG.login()) location.reload();
    });
  }
  buildAdmin();

  /* ٣ چرکە "بارکردنی یاری" نیشان دەدرێت بۆ ئەوەی یارییەکان گلیچ نەکەن، ئینجا یارییەکان دەردەکەون */
  setTimeout(function () { minWait = true; if (gotData) ready = true; render(); }, 3000);
  setTimeout(function () { if (!gotData) { failed = true; ready = true; render(); } }, 9000);
  setInterval(function () { if (failed && !gotData && !LOCAL && !document.hidden) YG.loadRaw().then(setRaw).catch(function () {}); }, 6000);
  /* یەکسەر لە کاشەوە (دوا داتای ڕاستەقینە) نیشانی دەدات تا ئینتەرنێتی خاو "هیچ یارییەک نییە" نەکات */
  if (!LOCAL) { var c0 = YG.cachedMatches(); if (c0 && Object.keys(c0).length) { raw = clone(c0); all = YG.fromRaw(raw); gotData = true; } }
  render();

  /* نوێبوونەوەی یەکسەر: هەر گۆڕانکارییەک لە داتابەیس هەمان کات لای هەمووان (و لای خۆشت) دەردەکەوێت */
  if (LOCAL) {
    var lm = YG.localMatches();
    if (lm) setRaw(lm); else YG.loadRaw().then(function (r) { YG.setLocalMatches(r); setRaw(r); }).catch(function () {});
  } else YG.listen('yarigaMatches', onRemote);
  /* کەناڵەکان لە پێشەوە دەهێنرێن بۆ ئەوەی لاپەڕەی یاری یەکسەر بکرێتەوە */
  setTimeout(function () { YG.prefetchChannels().catch(function () {}); }, 800);
  setInterval(function () { if (!document.hidden) YG.prefetchChannels().catch(function () {}); }, 180000);
  YG.listen('yarigaSettings', function (d) {
    var v = !!(d && d.showViewersPublic === true);
    if (v === viewersPublic) return;
    viewersPublic = v; updToggle(); pollViewers();
  }, { stream: false, every: 20000 });
  pollViewers();
  setInterval(function () { if (!document.hidden) pollViewers(); }, 10000);
  /* ژمارەی بینەرانی لاپەڕەی زانیاری — تەنها بۆ بەڕێوەبەر لەسەر دووگمەی «زانیاری» دەردەکەوێت */
  if (admin && $('infoBtn')) {
    var ibLbl = $('infoBtn').querySelector('span');
    var updInfo = function () { if (document.hidden) return; YG.infoViews().then(function (n) { if (n !== null && ibLbl) ibLbl.textContent = 'زانیاری · 👁 ' + n; }); };
    updInfo(); setInterval(updInfo, 20000);
    document.addEventListener('visibilitychange', updInfo);
  }
  if (admin) { setTimeout(YG.pruneViewers, 5000); setInterval(YG.pruneViewers, 300000); }   /* پاککردنەوەی بینەرە کۆنەکان */
  setInterval(render, 20000); /* بۆ نوێکردنەوەی نیشانەی ڕاستەوخۆ کاتێک ٣٠ خولەک پێش یاری دەبێت */
});
