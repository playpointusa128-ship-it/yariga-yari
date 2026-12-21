/* داتابەیسی هاوبەش (هەمان Firebase ی ماڵپەڕە سەرەکییەکە) + چوونەژوورەوەی بەڕێوەبەر + کەناڵی جیاواز بۆ هەر یاری */
var YG = (function () {
  var DB = 'https://yarigagame-default-rtdb.firebaseio.com';
  var ADMIN_MAIL = 'h6819691@gmail.com', AUTH_KEY = 'yariga_gmail_admin_auth';
  var DEFAULT_LINK = 'https://new.yallashootstream.com/albaplayer/sports-4/?serv=1';
  var BAD = /(doubleclick|googlesyndication|adservice|popads|popcash|propellerads|exoclick|juicyads|hilltopads|clickadu|revcontent|mgid|taboola|outbrain|adsterra|trafficjunky|1xbet|melbet|mostbet|bet365|casino|betting|onclickads|adcash|popunder)/i;
  function norm(v) { return String(v || '').trim().toLowerCase(); }
  var ADMIN_PASS = 'h1';
  function isAdmin() { try { return localStorage.getItem(AUTH_KEY) === 'ok'; } catch (e) { return false; } }
  function login() {
    var v = window.prompt('جیمێڵی بەڕێوەبەر یان پاسۆرد بنووسە:');
    if (v === null || v === '') return false;
    if (v.trim() === ADMIN_PASS || norm(v) === norm(ADMIN_MAIL)) { try { localStorage.setItem(AUTH_KEY, 'ok'); } catch (e) {} return true; }
    window.alert('پاسۆرد هەڵەیە.'); return false;
  }
  function logout() { try { localStorage.removeItem(AUTH_KEY); } catch (e) {} }
  function enc(k) { return encodeURIComponent(k); }
  /* داواکاری Firebase: GET بێ header (preflight نییە = خێراتر)، کاتی بەسەرچوون ١٥ چرکە، و GET یەک جار دووبارە دەکرێتەوە */
  function req(path, method, body) {
    var url = DB + '/' + path + '.json' + (method === 'GET' ? '?t=' + Date.now() : '');
    function once() {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var to = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 10000) : null;
      var opt = { method: method, cache: 'no-store' };
      if (ctl) opt.signal = ctl.signal;
      if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers = { 'Content-Type': 'application/json' }; }
      return fetch(url, opt).then(function (r) {
        clearTimeout(to);
        if (!r.ok) return r.text().then(function (t) { throw new Error(r.status + ' ' + String(t || '').slice(0, 90)); }, function () { throw new Error(String(r.status)); });
        return r.json();
      },
        function (e) { clearTimeout(to); throw e; });
    }
    if (method !== 'GET') return once();
    return once().catch(function () { return new Promise(function (ok) { setTimeout(ok, 700); }).then(once); });
  }
  function parseTime(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
    var s = String(v).trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) s += ':00';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)) s += '+03:00';
    var d = new Date(s); return isNaN(d.getTime()) ? null : d;
  }
  function iraqString(v) {
    var d = parseTime(v); if (!d) return '';
    return new Date(d.getTime() + 3 * 3600000).toISOString().slice(0, 19);
  }
  /* لینکی یوتیوب (watch / m.youtube / youtu.be / live / shorts / کەناڵ/live) دەگۆڕێت بۆ لینکی embed کە لە iframe کار دەکات.
     (لینکی ئاسایی یوتیوب "refused to connect" دەدات چونکە یوتیوب ڕێگە نادات لە iframe بکرێتەوە) */
  function ytEmbed(u) {
    var url; try { url = new URL(u); } catch (e) { return u; }
    var h = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
    if (h !== 'youtube.com' && h !== 'youtu.be' && h !== 'youtube-nocookie.com') return u;
    var P = '?autoplay=1&playsinline=1&rel=0', seg = url.pathname.split('/').filter(Boolean), id = '', m;
    if (h === 'youtu.be') id = seg[0] || '';
    else if (seg[0] === 'watch') id = url.searchParams.get('v') || '';
    else if (seg[0] === 'live' || seg[0] === 'shorts' || seg[0] === 'v') id = seg[1] || '';
    else if (seg[0] === 'embed' && seg[1] && seg[1] !== 'live_stream') return u;          /* پێشتر embed ـە */
    else if (seg[0] === 'channel' && (m = /^UC[\w-]{20,}$/.exec(seg[1] || ''))) return 'https://www.youtube.com/embed/live_stream?channel=' + seg[1] + '&autoplay=1&playsinline=1&rel=0';
    if (/^[\w-]{11}$/.test(id)) return 'https://www.youtube.com/embed/' + id + P;
    return u;
  }
  function safeUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    /* ئەگەر scheme نەنووسراوە، بە HTTPS هەوڵ بدە؛ تەنها HTTP(S) بۆ براوزەر ڕێگەپێدراوە. */
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u) && !u.startsWith('//')) u = 'https://' + u;
    if (u.startsWith('//')) u = location.protocol + u;
    u = ytEmbed(u);
    if (BAD.test(u)) return '';
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      if (!parsed.hostname || parsed.username || parsed.password) return '';
      return parsed.href;
    } catch (e) { return ''; }
  }
  function isHls(u) { var x = String(u || ''); return /\.m3u8(\?|#|$)/i.test(x) || /\.ts(\?|#|$)/i.test(x) || /(?:^|\/)live\.php(?:\?|$)/i.test(x) || /(?:[?&](?:type|format|output)=ts)(?:&|$)/i.test(x); }
  /* ناوی کەناڵی بنەڕەتی لەسەر کارت: سبەینێ = دیارنەکراوە ، ئەوانی تر = Bein Sport 1 (بەڕێوەبەر دەتوانێت بیگۆڕێت) */
  function defLabel(day) { return day === 'tomorrow' ? 'دیارنەکراوە' : 'Bein Sport 1'; }
  function normMatch(key, m) {
    var st = parseTime(m.start);
    return {
      key: key, day: m.date || 'today', home: m.homeTeam || '', away: m.awayTeam || '',
      homeLogo: m.homeLogo || '', awayLogo: m.awayLogo || '',
      homeLetter: (m.homeTeam || '?').charAt(0), awayLetter: (m.awayTeam || '?').charAt(0),
      homeC1: '#0ea5c6', homeC2: '#0284c7', awayC1: '#0ea5c6', awayC2: '#0284c7',
      time: m.displayTime || '', start: st, score: m.fallbackScore || '0 - 0',
      chLabel: typeof m.channelLabel === 'string' ? m.channelLabel.trim() : defLabel(m.date),
      link: m.link || '', link2: m.link2 || '', streamUrl: safeUrl(m.streamUrl || ''), streamName: m.streamName || 'پەخشی ڕاستەوخۆ', order: typeof m.sortOrder === 'number' ? m.sortOrder : 9999,
      cat: 'football', league: 'تۆپی پێ'
    };
  }
  function status(m, now) {
    if (!m.start) return 'soon';
    var mins = ((now || new Date()) - m.start) / 60000;
    return mins > 123 ? 'done' : (mins >= -30 ? 'live' : 'soon'); /* ڕاستەوخۆ دەبێت ٣٠ خولەک پێش یاری */
  }
  function fromRaw(d) {
    var out = [];
    if (d && typeof d === 'object') for (var k in d) {
      if (k === '_empty' || k === 'test_match_today' || !d[k] || typeof d[k] !== 'object' || !d[k].homeTeam) continue;
      out.push(normMatch(k, d[k]));
    }
    return out;
  }
  /* ===== کاش (localStorage): لاپەڕەی یاری یەکسەر لە کاشەوە دەکرێتەوە، پاشان لە باکگراوند نوێ دەبێتەوە ===== */
  var LS_M = 'yg_c_matches', LS_C = 'yg_c_channels';
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function cacheMatches(d) { lsSet(LS_M, (d && typeof d === 'object') ? d : {}); }

  /* ===== دۆخی تایبەت (تەنها بەڕێوەبەر): هەموو گۆڕانکارییەک لە ئامێری خۆتدا دەمێنێتەوە و بۆ Firebase نانێردرێت ===== */
  var LS_FLAG = 'yg_local_mode', LS_LM = 'yg_L_matches', LS_LC = 'yg_L_channels', LS_LB = 'yg_L_blocks';
  function isLocal() { try { return isAdmin() && localStorage.getItem(LS_FLAG) === '1'; } catch (e) { return false; } }
  function setLocal(on) { try { if (on) localStorage.setItem(LS_FLAG, '1'); else localStorage.removeItem(LS_FLAG); } catch (e) {} }
  function localMatches() { var d = lsGet(LS_LM); return d && typeof d === 'object' ? d : null; }
  function setLocalMatches(o) { lsSet(LS_LM, o && typeof o === 'object' ? o : {}); }
  function localChannels(key) { var a = lsGet(LS_LC); return a && Array.isArray(a[key]) && a[key].length ? a[key] : null; }
  function setLocalChannels(key, list) {
    var a = lsGet(LS_LC) || {};
    if (list && list.length) a[key] = list; else delete a[key];
    lsSet(LS_LC, a);
  }
  function localBlock(room) { var a = lsGet(LS_LB); return a && a[room] && typeof a[room] === 'object' ? a[room] : null; }
  function setLocalBlock(room, d) { var a = lsGet(LS_LB) || {}; a[room] = d; lsSet(LS_LB, a); }
  function localBlockRooms() { var a = lsGet(LS_LB); return a && typeof a === 'object' ? Object.keys(a) : []; }
  function clearLocal() { try { [LS_FLAG, LS_LM, LS_LC, LS_LB, 'yariga_hist_local'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} }
  function cachedMatches() { var d = lsGet(LS_M); return d && typeof d === 'object' ? d : null; }
  function cacheChannel(key, list) { var a = lsGet(LS_C) || {}; a[key] = list; lsSet(LS_C, a); }
  function cachedChannels(key) { var a = lsGet(LS_C); return a && Array.isArray(a[key]) ? a[key] : null; }
  function getRaw(path) { return req(path, 'GET'); }
  function loadRaw() { return req('yarigaMatches', 'GET').then(function (d) { d = (d && typeof d === 'object') ? d : {}; cacheMatches(d); return d; }); }
  /* هەموو کەناڵەکان بە یەک داواکاری دەهێنێت و دەیخاتە کاشەوە */
  function prefetchChannels() {
    return req('yarigaChannels', 'GET').then(function (all) {
      var out = {};
      if (all && typeof all === 'object') for (var k in all) out[k] = toList(all[k]);
      var m = cachedMatches(); var keep = {};
      if (m) { for (var k2 in m) keep[k2] = out[k2] || []; } else keep = out;
      lsSet(LS_C, keep); return keep;
    });
  }
  function putAll(obj) { return Object.keys(obj || {}).length ? req('yarigaMatches', 'PUT', obj) : req('yarigaMatches', 'DELETE'); }
  function loadMatches() { return loadRaw().then(fromRaw); }
  function loadMatch(key) {
    return req('yarigaMatches/' + enc(key), 'GET').then(function (d) { return d && d.homeTeam ? normMatch(key, d) : null; });
  }
  /* ===== نوێبوونەوەی یەکسەر (Firebase streaming) — هەر گۆڕانکارییەک هەمان کات لای هەمووان دەردەکەوێت ===== */
  function applyAt(root, path, data) {
    var parts = String(path || '/').split('/').filter(Boolean);
    if (!parts.length) return data;
    if (!root || typeof root !== 'object') root = {};
    var cur = root;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    var last = parts[parts.length - 1];
    if (data === null || data === undefined) delete cur[last]; else cur[last] = data;
    return root;
  }
  /* listen(path, cb, opts): opts.stream === false => تەنها پۆڵ (هیچ پەیوەندییەکی کراوە نییە) ، opts.every = هەر چەند ms.
     هەر stream یەک پەیوەندی کراوەیە لە Firebase (پلانی بێبەرامبەر ١٠٠ پەیوەندی هاوکاتی ڕێگەپێدەدات)، بۆیە تەنها بۆ
     داتا گرنگەکان بەکاردێت و لە پشتەوە/ڕۆیشتن دادەخرێت بۆ ئەوەی پەیوەندی بەفیڕۆ نەچێت */
  function listen(path, cb, opts) {
    var noStream = !!(opts && opts.stream === false), every = (opts && opts.every) || 8000;
    var tree = null, es = null, dead = false, poll = null, wd = null, hideT = null, evtSeq = 0, lastEvt = Date.now(), retry = 0, retryT = null;
    var lastSig = null, emitted = false;
    function emit() {
      var sig; try { sig = JSON.stringify(tree === undefined ? null : tree); } catch (e) { sig = null; }
      if (emitted && sig !== null && sig === lastSig) return;       /* هیچ گۆڕانکارییەک نییە = نوێکردنەوە ناکرێت (بێ پەڕین) */
      emitted = true; lastSig = sig;
      try {
        if (path === 'yarigaMatches') cacheMatches(tree);
        else if (path.indexOf('yarigaChannels/') === 0) cacheChannel(decodeURIComponent(path.slice(15)), toList(tree));
      } catch (e) {}
      try { cb(tree); } catch (e) {}
    }
    function got() { evtSeq++; lastEvt = Date.now(); retry = 0; }
    /* GET ی دواکەوتوو هەرگیز داتای نوێتری stream ناگۆڕێتەوە بۆ کۆن */
    function resync() {
      var before = evtSeq;
      req(path, 'GET').then(function (d) {
        if (dead || before !== evtSeq) return;
        tree = d; emit();
      }).catch(function () {});
    }
    function closeEs() { if (es) { try { es.close(); } catch (e) {} es = null; } }
    function reopen() {
      if (noStream) return;
      closeEs(); clearTimeout(retryT);
      retry++; retryT = setTimeout(open, Math.min(30000, 1200 * retry));
    }
    function open() {
      if (dead || noStream || document.hidden || typeof EventSource === 'undefined') return;
      closeEs();
      try { es = new EventSource(DB + '/' + path + '.json'); } catch (e) { es = null; return; }
      var me = es;
      es.onopen = function () { lastEvt = Date.now(); };
      es.addEventListener('put', function (ev) {
        if (me !== es) return;
        try { var m = JSON.parse(ev.data); got(); tree = applyAt(tree, m.path, m.data); emit(); } catch (e) {}
      });
      es.addEventListener('patch', function (ev) {
        if (me !== es) return;
        try {
          var m = JSON.parse(ev.data); got();
          for (var k in (m.data || {})) tree = applyAt(tree, (m.path === '/' ? '' : m.path) + '/' + k, m.data[k]);
          emit();
        } catch (e) {}
      });
      es.addEventListener('keep-alive', function () { lastEvt = Date.now(); });
      es.addEventListener('cancel', function () { if (me === es) reopen(); });
      es.addEventListener('auth_revoked', function () { if (me === es) reopen(); });
      es.onerror = function () { if (me === es && es.readyState === 2) reopen(); };
    }
    function onVis() {
      if (dead) return;
      clearTimeout(hideT);
      if (document.hidden) { if (!noStream) hideT = setTimeout(closeEs, 45000); return; }   /* تابی پشتەوە پەیوەندی نابڕێت زیاد لە ٤٥ چرکە */
      resync();
      if (!noStream && (!es || es.readyState === 2)) { retry = 0; open(); }
    }
    function onHide() { clearTimeout(retryT); closeEs(); }                               /* ڕۆیشتن بۆ لاپەڕەی تر: پەیوەندی یەکسەر دادەخرێت */
    function onShow(e) { if (e && e.persisted) { retry = 0; resync(); if (!noStream) open(); } }   /* گەڕانەوە بە دوگمەی Back (bfcache) */
    resync(); open();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', onShow);
    poll = setInterval(function () {
      if (document.hidden) return;
      if (noStream || !es || es.readyState !== 1 || Date.now() - lastEvt > 35000) resync();
    }, noStream ? every : 8000);
    wd = setInterval(function () { if (!noStream && !document.hidden && es && Date.now() - lastEvt > 75000) reopen(); }, 15000);
    return { stop: function () {
      dead = true; clearInterval(poll); clearInterval(wd); clearTimeout(retryT); clearTimeout(hideT); closeEs();
      document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onHide); window.removeEventListener('pageshow', onShow);
    } };
  }
  /* لینکی کورت: کلیلی درێژی یاری دەگۆڕدرێت بۆ کۆدێکی کورت (بەشی ژمارەی کۆتایی کلیلەکە بە base36) */
  function shortId(key) {
    var m = /_(\d{10,})$/.exec(String(key));
    return m ? parseInt(m[1], 10).toString(36) : String(key);
  }
  function findKey(sid) {
    return loadRaw().then(function (d) {
      for (var k in d) if (shortId(k) === sid || k === sid) return k;
      return sid;
    }).catch(function () { return sid; });
  }
  function findKeyIn(d, sid) {
    if (d && typeof d === 'object') for (var k in d) if (shortId(k) === sid || k === sid) return k;
    return '';
  }
  /* ===== لینکی تایبەتی هەر یارییەک: /m/ناوی-یانە-vs-ناوی-یانە/بەروار  (نموونە: /m/زاخۆ-vs-غەڕاف/2026-12-12) ===== */
  /* ناوی یانە بۆ لینک: ئینگلیزی/لاتینی (بێ پیتی کوردی تا لینک نەبێتە %D8%A8...). یانە ناسراوەکان ناوی ئینگلیزی خۆیان هەیە،
     ناوی تر (بەڕێوەبەر خۆی نووسیبێتی) بە شێوەیەکی خۆکار دەگۆڕدرێت بۆ پیتی لاتینی */
  var SLUGS = {"ڕیال مەدرید":"real-madrid","بەرشەلۆنە":"barcelona","مانچستەر ستی":"manchester-city","ئارسناڵ":"arsenal","لیڤەرپوول":"liverpool","بایرن میونشن":"bayern-munich","بۆروسیا دۆرتموند":"borussia-dortmund","بایەر لیڤەرکوزن":"bayer-leverkusen","ئار بی لایپزیگ":"rb-leipzig","شتوتگارت":"stuttgart","ئینتەر میلان":"inter-milan","ئەی سی میلان":"ac-milan","یۆڤێنتۆس":"juventus","ئاتالانتا":"atalanta","بۆلۆنیا":"bologna","پاریس سان جێرمان":"paris-saint-germain","مۆناکۆ":"monaco","لیل":"lille","برێست":"brest","ئەتلەتیکۆ مەدرید":"atletico-madrid","خیرۆنا":"girona","ئەستۆن ڤێلا":"aston-villa","سێڵتیک":"celtic","ئایندهۆڤن":"eindhoven","فەینۆرد":"feyenoord","سپۆرتینگ لیسبۆن":"sporting-lisbon","بێنفیکا":"benfica","کلوب بروج":"club-brugge","رێدبوڵ سالزبۆرگ":"red-bull-salzburg","شاختار دۆنێتسک":"shakhtar-donetsk","دینامۆ زاگرەب":"dinamo-zagreb","ستێرڤەنا زڤێزدا":"red-star-belgrade","سپارتا پراگ":"sparta-prague","سلۆڤان براتیسلاڤا":"slovan-bratislava","یانگ بۆیز":"young-boys","شتورم گراتس":"sturm-graz","مانچستەر یونایتد":"manchester-united","چێڵسی":"chelsea","تۆتنهام":"tottenham","نیوکاسڵ":"newcastle","برایتۆن":"brighton","بۆرنمۆس":"bournemouth","فولهام":"fulham","برێنتفۆرد":"brentford","کریستاڵ پاڵاس":"crystal-palace","ئێڤەرتۆن":"everton","نۆتینگهام فۆرێست":"nottingham-forest","لیدز یونایتد":"leeds-united","ئیپسویچ تاون":"ipswich-town","سەندەرلاند":"sunderland","هال ستی":"hull-city","کۆڤێنتری ستی":"coventry-city","ئەتلەتیک بلباو":"athletic-bilbao","ڕیال سۆسیداد":"real-sociedad","ڕیال بێتیس":"real-betis","ڤیاڕیاڵ":"villarreal","سێلتا فیگۆ":"celta-vigo","سێڤییا":"sevilla","ڤالێنسیا":"valencia","ئیسپانیۆڵ":"espanyol","خیتافی":"getafe","ڕایۆ ڤاییکانۆ":"rayo-vallecano","ئۆساسۆنا":"osasuna","دیپۆرتیڤۆ ئالاڤێس":"alaves","ئێڵچێ":"elche","لیڤانتی":"levante","ڕاسینگ سانتاندەر":"racing-santander","دیپۆرتیڤۆ لا کۆرونیا":"deportivo-la-coruna","مالاگا":"malaga","ئاینتراخت فرانکفورت":"eintracht-frankfurt","فرایبۆرگ":"freiburg","ڤێردەر برێمن":"werder-bremen","هۆفنهایم":"hoffenheim","ئۆگسبۆرگ":"augsburg","ماینز ٠٥":"mainz-05","یونیۆن بەرلین":"union-berlin","بۆروسیا مۆنشنگلادباخ":"borussia-monchengladbach","کۆلن":"koln","هامبۆرگ":"hamburg","شالکە ٠٤":"schalke-04","پادەربۆرن":"paderborn","ئێلڤێرسبێرگ":"elversberg","ناپۆلی":"napoli","ڕۆما":"roma","لاتزیۆ":"lazio","فیۆرێنتینا":"fiorentina","تۆرینۆ":"torino","ئودینێزی":"udinese","جێنوا":"genoa","کالیاری":"cagliari","پارما":"parma","لیچی":"lecce","کۆمۆ":"como","مۆنزا":"monza","فرۆزینۆنی":"frosinone","ڤێنیزیا":"venezia","ساسۆلۆ":"sassuolo","مارسیلیا":"marseille","لیۆن":"lyon","نیس":"nice","رێن":"rennes","لانس":"lens","تۆلۆز":"toulouse","ستراسبۆرگ":"strasbourg","لۆریان":"lorient","ئۆکسێر":"auxerre","ئانژێ":"angers","لو هاڤر":"le-havre","پاریس ئێف سی":"paris-fc","تروا":"troyes","لو مانس":"le-mans","ئامەدسپۆر":"amedspor","چایکور ریزەسپۆر":"rizespor","گاڵاتاسەرای":"galatasaray","فەنەرباخچە":"fenerbahce","بێشیکتاش":"besiktas","ترابزۆنسپۆر":"trabzonspor","باشاکشەهیر":"basaksehir","قۆنیاسپۆر":"konyaspor","ئەلانیاسپۆر":"alanyaspor","قاسم پاشا":"kasimpasa","گازینتەپ":"gaziantep","سامسون سپۆر":"samsunspor","گۆزتەپە":"goztepe","ئییوب سپۆر":"eyupspor","کۆجایەلیسپور":"kocaelispor","گەنچلەربیرلیغی":"genclerbirligi","ئەرزوورومسپۆر":"erzurumspor","چۆروم ئێف کەی":"corum-fk","هیلال":"al-hilal","نەسر":"al-nassr","ئیتیحاد":"al-ittihad","ئەهلی سعوودی":"al-ahli","قادسییە":"al-qadsiah","تەعاوون":"al-taawoun","شەباب":"al-shabab","ئیتیفاق":"al-ettifaq","فەیحا":"al-fayha","خەلیج":"al-khaleej","فەتح":"al-fateh","وێحدە":"al-wehda","ڕائید":"al-raed","خلوود":"al-kholood","عرووبە":"al-orobah","ریاض":"al-riyadh","ضمک":"damac","ئەخدود":"al-okhdood","شورتە":"al-shorta","قوە جەوییە":"al-quwa-al-jawiya","زەوڕا":"al-zawraa","نەورۆز":"nawroz","کەرخ":"al-karkh","دهۆک":"duhok","هەولێر":"erbil","تەڵەبە":"al-talaba","نەجەف":"al-najaf","مینا":"al-mina","نەفت":"al-naft","نەفتی بەسرە":"naft-al-basra","نەفتی میسان":"naft-maysan","کەربەلا":"karbala","قاسم":"al-qasim","حدود":"al-hudood","دیوانیە":"al-diwaniya","ئەمانەی بەغداد":"amana-baghdad","زاخۆ":"zakho","کەهرەبا":"al-kahraba","کەرما":"karma","جۆڵان":"jolan","غەڕاف":"al-gharraf","مووسڵ":"mosul"};
  var KU = { 'ا':'a','آ':'a','ب':'b','پ':'p','ت':'t','ج':'j','چ':'ch','ح':'h','خ':'kh','د':'d','ر':'r','ڕ':'rr','ز':'z','ژ':'zh','س':'s','ش':'sh','ع':'a','غ':'gh','ف':'f','ڤ':'v','ق':'q','ک':'k','ك':'k','گ':'g','ل':'l','ڵ':'ll','م':'m','ن':'n','ه':'h','ھ':'h','ە':'e','ۆ':'o','ێ':'e','ة':'e','ض':'d','ط':'t','ظ':'z','ص':'s','ث':'s','ذ':'z','ء':'','ئ':'',
    '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
  function latinize(s) {
    var out = '', prevV = true, c, i, n;
    s = String(s || '').replace(/[ـ\u200c\u200d]/g, '');
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === 'و') { n = s.charAt(i + 1); if (n === 'و') { out += 'u'; i++; prevV = true; } else if (prevV) { out += 'w'; } else { out += 'u'; prevV = true; } continue; }
      if (c === 'ی' || c === 'ي' || c === 'ى') { if (prevV) { out += 'y'; } else { out += 'i'; prevV = true; } continue; }
      if (KU.hasOwnProperty(c)) { var t = KU[c]; out += t; prevV = /[aeiou]$/.test(t) || (t === '' && prevV); continue; }
      out += c; prevV = /[aeiou]/i.test(c);
    }
    return out;
  }
  function clean(x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function slugName(s) {
    var k = String(s || '').replace(/[ـ\u200c\u200d]/g, '').replace(/\s+/g, ' ').trim();
    return SLUGS[k] || clean(latinize(k)) || 'team';
  }
  function cmpName(s) { return slugName(s); }
  function matchDate(m) {   /* بەرواری عێراق: لە کاتی دەستپێکردنەوە، ئەگەر نەبوو لە ڕۆژی ئەمڕۆ/دوێنێ/سبەینێ */
    var t = (m.start instanceof Date && !isNaN(m.start.getTime())) ? m.start.getTime()
      : Date.now() + (m.day === 'tomorrow' ? 86400000 : m.day === 'yesterday' ? -86400000 : 0);
    return new Date(t + 3 * 3600000).toISOString().slice(0, 10);
  }
  function matchPath(m) { return '/m/' + encodeURIComponent(slugName(m.home) + '-vs-' + slugName(m.away)) + '/' + matchDate(m); }
  /* یاری دەدۆزێتەوە بە ناوی دوو یانەکە (و بەروار ئەگەر هەبوو؛ ئەگەر بەرواری هاوتا نەبوو یەکەمی هەمان دوو یانە) */
  function findKeyByTeams(d, home, away, date) {
    var any = '';
    if (d && typeof d === 'object') for (var k in d) {
      var r = d[k]; if (!r || !r.homeTeam) continue;
      var n = normMatch(k, r);
      if (cmpName(n.home) === cmpName(home) && cmpName(n.away) === cmpName(away)) {
        if (date && matchDate(n) === date) return k;
        if (!any) any = k;
      }
    }
    return any;
  }
  /* ===== بینینی لاپەڕەی «زانیاری»: هەر کەسێک (ئامێر/براوزەرێک) تەنها جارێک دەژمێردرێت ===== */
  function visitorId() {
    try {
      var v = localStorage.getItem('yg_vid');
      if (!v) { v = 'u_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('yg_vid', v); }
      return v;
    } catch (e) { return null; }
  }
  function countInfoView() {
    if (isAdmin()) return Promise.resolve();                 /* خۆی بەڕێوەبەر ناژمێردرێت */
    var v = visitorId(); if (!v) return Promise.resolve();
    try { if (localStorage.getItem('yg_info_seen') === '1') return Promise.resolve(); } catch (e) {}
    return req('yarigaInfoViews/' + enc(v), 'PUT', Date.now())   /* کلیلی کەسەکە = هەمان کەس دووبارە دەنووسێتەوە، نابێتە ٢ */
      .then(function () { try { localStorage.setItem('yg_info_seen', '1'); } catch (e) {} })
      .catch(function () {});
  }
  function infoViews() {                                      /* ژمارەی کەسە جیاوازەکان (shallow = تەنها کلیلەکان، سووک) */
    return fetch(DB + '/yarigaInfoViews.json?shallow=true&t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d && typeof d === 'object' ? Object.keys(d).length : 0; })
      .catch(function () { return null; });
  }
  function patch(updates) { return req('yarigaMatches', 'PATCH', updates); }
  function putMatch(key, obj) { return req('yarigaMatches/' + enc(key), 'PUT', obj); }

  /* کەناڵەکان: هەر یارییەک لیستی تایبەت بەخۆی هەیە (بە کلیلی یارییەکە) */
  function toList(d) {
    var a = Array.isArray(d) ? d : (d && typeof d === 'object' ? Object.keys(d).map(function (k) { return d[k]; }) : []);
    return a.filter(function (c) { return c && c.name && safeUrl(c.url); }).map(function (c) { var o = { name: String(c.name), url: safeUrl(c.url) }; if (c.ns === true) o.ns = true; if (c.hls === true) o.hls = true; return o; });
  }
  function defaultChannels(m) {
    var l = [], a = safeUrl(m.link || DEFAULT_LINK), b = safeUrl(m.link2);
    if (a) l.push({ name: 'سێرڤەری ١', url: a });
    if (b && b !== a) l.push({ name: 'سێرڤەری ٢', url: b });
    return l;
  }
  function loadChannels(m) {
    return req('yarigaChannels/' + enc(m.key), 'GET').then(function (d) {
      var l = toList(d); cacheChannel(m.key, l); return l.length ? l : defaultChannels(m);
    }).catch(function () { return defaultChannels(m); });
  }
  function saveChannels(key, list) {
    return list.length ? req('yarigaChannels/' + enc(key), 'PUT', list) : req('yarigaChannels/' + enc(key), 'DELETE');
  }
  /* ئاگادارکردنەوە ئەگەر هەمان لینک لە یارییەکی تر بەکارهاتبێت */
  function findDuplicates(key, list) {
    return req('yarigaChannels', 'GET').then(function (all) {
      var dups = [];
      if (all && typeof all === 'object') for (var k in all) {
        if (k === key) continue;
        toList(all[k]).forEach(function (c) {
          list.forEach(function (x) { if (x.url === c.url && dups.indexOf(k) < 0) dups.push(k); });
        });
      }
      return dups;
    }).catch(function () { return []; });
  }

  /* ===== بینەرانی ڕاستەقینە (هەمان Firebase ی ماڵپەڕە سەرەکییەکە) ===== */
  function roomId(h, a) {
    var raw = ((h || 'home') + '_' + (a || 'away')).trim().toLowerCase();
    return raw.replace(/[^a-z0-9\u0600-\u06FF]+/g, '_').replace(/^_+|_+$/g, '') || 'match_room';
  }
  var SID = (function () {
    try {
      var v = localStorage.getItem('yg_viewer_id');
      if (!v) { v = 'v_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem('yg_viewer_id', v); }
      return v;
    } catch (e) { return 'v_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  })();
  var clockOff = null, clockAt = 0;
  function syncClock() {
    var t0 = Date.now();
    return req('yarigaViewers/_clock', 'PUT', { t: { '.sv': 'timestamp' } }).then(function (j) {
      var t1 = Date.now();
      if (j && typeof j.t === 'number') { clockOff = j.t - (t0 + t1) / 2; clockAt = t1; }
    }).catch(function () {});
  }
  function beat(room, server) {
    return fetch(DB + '/yarigaViewers/' + enc(room) + '/' + SID + '.json', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ lastSeen: { '.sv': 'timestamp' }, server: server || 1 })
    }).catch(function () {});
  }
  function leave(room) {
    try { fetch(DB + '/yarigaViewers/' + enc(room) + '/' + SID + '.json', { method: 'DELETE', keepalive: true }).catch(function () {}); } catch (e) {}
  }
  /* دەگەڕێنێتەوە: { roomId: { total: N, s: { 1: n, 2: n } } } — تەنها ئەوانەی ٣٠ چرکەی دواییان چالاک بووە.
     ئەگەر room بدرێت تەنها ئەو ژوورە دەهێنێت (زۆر سووکتر لە هێنانی هەموو ژوورەکان) */
  function countRoom(obj, now) {
    var r = { total: 0, s: {} };
    for (var sid in obj) {
      var it = obj[sid], ls = it && typeof it.lastSeen === 'number' ? it.lastSeen : 0, age = now - ls;
      if (ls > 0 && age <= 30000 && age > -10000) { r.total++; var sv = it.server || 1; r.s[sv] = (r.s[sv] || 0) + 1; }
    }
    return r;
  }
  function viewerCounts(onlyRoom) {
    var p = (clockOff === null || Date.now() - clockAt > 600000) ? syncClock() : Promise.resolve();
    return p.then(function () { return req('yarigaViewers' + (onlyRoom ? '/' + enc(onlyRoom) : ''), 'GET'); }).then(function (all) {
      var now = Date.now() + (clockOff || 0), out = {};
      if (onlyRoom) { out[onlyRoom] = countRoom(all && typeof all === 'object' ? all : {}, now); return out; }
      if (all && typeof all === 'object') for (var room in all) {
        if (room === '_clock' || !all[room] || typeof all[room] !== 'object') continue;
        out[room] = countRoom(all[room], now);
      }
      return out;
    }).catch(function () { return {}; });
  }
  /* پاککردنەوەی بینەرە کۆنەکان (>٢ خولەک) — بەبێ ئەمە داتابەیس هەمیشە گەورەتر دەبێت و هەموو شتێک خاو و گلیچ دەبێت */
  function pruneViewers() {
    var p = clockOff === null ? syncClock() : Promise.resolve();
    return p.then(function () { return req('yarigaViewers', 'GET'); }).then(function (all) {
      var now = Date.now() + (clockOff || 0), u = {}, n = 0;
      if (all && typeof all === 'object') for (var room in all) {
        if (room === '_clock' || !all[room] || typeof all[room] !== 'object') continue;
        for (var sid in all[room]) {
          var it = all[room][sid], ls = it && typeof it.lastSeen === 'number' ? it.lastSeen : 0;
          if (!ls || now - ls > 120000) { u[room + '/' + sid] = null; n++; }
        }
      }
      return n ? req('yarigaViewers', 'PATCH', u).then(function () { return n; }) : 0;
    }).catch(function () { return 0; });
  }
  function getViewersPublic() {
    return req('yarigaSettings', 'GET').then(function (d) { return !!(d && d.showViewersPublic === true); }).catch(function () { return false; });
  }
  function setViewersPublic(v) { return req('yarigaSettings', 'PATCH', { showViewersPublic: !!v }); }   /* PATCH: تەنها دۆخی بینەران دەگۆڕێت */
  /* نووسینی ڕاستەوخۆ بۆ هەر ڕێگایەکی Firebase (بۆ ناوچەی کلیک نەمان) */
  function put(path, body) { return req(path, 'PUT', body); }
  return { countInfoView: countInfoView, infoViews: infoViews, matchPath: matchPath, findKeyByTeams: findKeyByTeams, ytEmbed: ytEmbed, defLabel: defLabel, isLocal: isLocal, setLocal: setLocal, localMatches: localMatches, setLocalMatches: setLocalMatches, localChannels: localChannels, setLocalChannels: setLocalChannels,
    localBlock: localBlock, setLocalBlock: setLocalBlock, localBlockRooms: localBlockRooms, clearLocal: clearLocal, pruneViewers: pruneViewers, put: put, cachedMatches: cachedMatches, cachedChannels: cachedChannels, prefetchChannels: prefetchChannels, getRaw: getRaw, findKeyIn: findKeyIn, shortId: shortId, findKey: findKey, listen: listen, norm: normMatch, toList: toList, defaultChannels: defaultChannels, ADMIN_MAIL: ADMIN_MAIL, fromRaw: fromRaw, loadRaw: loadRaw, putAll: putAll, roomId: roomId, beat: beat, leave: leave, viewerCounts: viewerCounts,
    isHls: isHls, getViewersPublic: getViewersPublic, setViewersPublic: setViewersPublic, isAdmin: isAdmin, login: login, logout: logout, parseTime: parseTime, iraqString: iraqString, safeUrl: safeUrl, status: status,
    loadMatches: loadMatches, loadMatch: loadMatch, patch: patch, putMatch: putMatch,
    loadChannels: loadChannels, saveChannels: saveChannels, findDuplicates: findDuplicates, DEFAULT_LINK: DEFAULT_LINK };
})();
