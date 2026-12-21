/* ناوچەی کلیک نەمان (Block) + بڕینی سەرەوەی پەخش (بۆ ئەوەی Server 1 / Server 2 ی ناو پلەیەرەکە دیار نەبن)
   - بەڕێوەبەر: ناوچە زیاد دەکات، ڕایدەکێشێت، درێژتر / کورتتر / بەرزتر / نزمتر / گەورە / بچووک دەکات، یان دەیسڕێتەوە
   - بینەر: ناوچەکان نادیارن، بەڵام کلیک لەسەریان کار ناکات
   - هەموو شتێک لە Firebase پاشەکەوت دەکرێت و یەکسەر لای هەمووان نوێ دەبێتەوە (بێ ڕیفرێش)
   ئەگەر هێشتا هێڵێکی کەمی Server دیار بوو، لە پانێڵەکەدا ⬆ بکە؛ ئەگەر سەری ڤیدیۆکە بڕدرا ⬇ بکە. */
var YGBlocks = (function () {
  var EDGE = 20, DEFAULT_CROP = 59, CROP_STEP = 4, CROP_MAX = 260, STEP = 3, ZOOM = 1.15;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  var WM_TEXT = 'website: www.yarigagame.cyou';
  function num(v, def, a, b) { return typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : def; }
  function normWm(w) {
    w = w || {};
    return { t: typeof w.t === 'string' ? w.t.slice(0, 80) : WM_TEXT, x: num(w.x, 50, 0, 100), y: num(w.y, 78, 0, 100), sx: num(w.sx, 100, 30, 400), sy: num(w.sy, 100, 30, 400) };
  }
  function norm(list) {
    var out = [];
    for (var k in (list || {})) {
      var b = list[k];
      if (b && typeof b.x === 'number' && typeof b.y === 'number' && typeof b.w === 'number' && typeof b.h === 'number') {
        out.push({ id: String(b.id || k), x: b.x, y: b.y, w: b.w, h: b.h, t: b.t === 'e' ? 'e' : '', bl: num(b.bl, 18, 4, 40) });
      }
    }
    return out;
  }
  function place(d, b) {
    d.style.left = b.x + '%'; d.style.top = b.y + '%';
    d.style.width = b.w + '%'; d.style.height = b.h + '%';
  }

  function init(o) {
    var player = o.player, panel = o.panel, ADMIN = !!o.admin;
    /* "__site2" = ناوی جیا بۆ ئەم ماڵپەڕە، بۆ ئەوەی لەگەڵ ماڵپەڕە کۆنەکە تێکەڵ نەبێت */
    var scope = o.scope || '', listener = null, scopeEl = null;
    function curPath() { return 'yarigaClickBlocks/' + encodeURIComponent(o.room + '__site2' + (scope ? '__' + scope : '')); }
    function lroom() { return o.room + (scope ? '#' + scope : ''); }
    var path = curPath();
    var data = { ts: 0, crop: DEFAULT_CROP, fw: 100, fh: 100, tp: 0, bt: 0, n: [], wm: normWm() };
    var wmInput = null;
    var sel = null, dragging = false, saveTimer = null, layer = null, testMode = false;
    var statusEl = null, cropEl = null, frameEl = null, firstDone = false;
    var LOCAL = ADMIN && YG.isLocal();
    if (LOCAL) { var lb = YG.localBlock(lroom()); if (lb) { data = { ts: lb.ts || 0, crop: lb.crop, fw: lb.fw, fh: lb.fh, tp: lb.tp, bt: lb.bt, n: norm(lb.n), wm: normWm(lb.wm) }; } }

    function pack() { return { ts: data.ts, crop: data.crop, fw: data.fw, fh: data.fh, tp: data.tp, bt: data.bt, n: data.n, wm: data.wm }; }
    function applyWm() {
      var e = player.querySelector('.pwm'), w = data.wm;
      if (e) {
        e.textContent = w.t; e.style.left = w.x + '%'; e.style.top = w.y + '%';
        e.style.transform = 'translate(-50%,-50%) scale(' + (w.sx / 100) + ',' + (w.sy / 100) + ')';
      }
      if (wmInput && document.activeElement !== wmInput) wmInput.value = w.t;
    }
    function first() { if (firstDone) return; firstDone = true; if (o.onFirst) o.onFirst(); }
    function say(t, bad) { if (statusEl) { statusEl.textContent = t; statusEl.style.color = bad ? '#f87171' : '#4ade80'; } }

    function ensureLayer() {
      if (!layer) { layer = el('div'); layer.id = 'ygCbLayer'; }
      if (layer.parentNode !== player) player.appendChild(layer);   /* z-index ی بەرز = لەسەرووی iframe و پەیامەکان */
    }

    function render() {
      player.style.setProperty('--yg-crop', data.crop + 'px');
      /* قەبارەی چوارچێوەی پەخش: پانی % و بەرزی % (١٠٠ = بنەڕەتی) */
      player.style.width = data.fw + '%';
      player.style.setProperty('--yg-fh', data.fh / 100);
      player.style.setProperty('--yg-tp', data.tp + 'px');   /* سەرەوە: + = بچووک دەبێتەوە، − = گەورە دەبێت */
      player.style.setProperty('--yg-bt', data.bt + 'px');   /* خوارەوە: + = گەورە دەبێت، − = بچووک دەبێتەوە */
      if (frameEl) frameEl.textContent = '↔ ' + data.fw + '%  ↕ ' + data.fh + '%  ⬆' + data.tp + ' ⬇' + data.bt;
      if (cropEl) cropEl.textContent = '✂️ ' + data.crop + 'px';
      applyWm();
      if (scopeEl) scopeEl.textContent = '📺 ئەم ڕێکخستنانە تەنها بۆ کەناڵی ' + (scope ? (parseInt(scope.slice(1), 10) + 1) : '١') + 'ە — کەناڵەکانی تر جیاوازن';
      ensureLayer();
      layer.innerHTML = '';
      var editable = ADMIN && !testMode;
      data.n.forEach(function (b) {
        var isE = b.t === 'e';
        var d = el('div', 'ygcb' + (isE ? ' yger' : '') + (editable ? ' adm' : '') + (editable && sel === b.id ? ' sel' : ''));
        d.setAttribute('data-id', b.id);
        place(d, b);
        if (isE) { var bf = 'blur(' + b.bl + 'px)'; d.style.webkitBackdropFilter = bf; d.style.backdropFilter = bf; }
        if (editable) {
          var h = el('div', 'ygh'); d.appendChild(h);
          d.addEventListener('pointerdown', function (e) { startDrag(e, d, b, e.target === h); });
          d.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        }
        layer.appendChild(d);
      });
    }

    function startDrag(e, d, b, resize) {
      e.preventDefault(); e.stopPropagation();
      sel = b.id; dragging = true;
      var all = layer.querySelectorAll('.ygcb');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('sel', all[i].getAttribute('data-id') === sel);
      var r = layer.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = b.x, oy = b.y, ow = b.w, oh = b.h;
      var pid = e.pointerId;
      try { d.setPointerCapture(pid); } catch (x) {}
      function mv(ev) {
        if (ev.pointerId !== pid) return;
        var dx = (ev.clientX - sx) / r.width * 100, dy = (ev.clientY - sy) / r.height * 100;
        if (resize) { b.w = clamp(ow + dx, 2, 100 - b.x); b.h = clamp(oh + dy, 2, 100 - b.y); }
        else { b.x = clamp(ox + dx, 0, 100 - b.w); b.y = clamp(oy + dy, 0, 100 - b.h); }
        place(d, b);
      }
      function up(ev) {
        if (ev && ev.pointerId !== pid) return;
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        dragging = false; save();
      }
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }

    function save() {
      if (!ADMIN) return;
      data.ts = Math.max(Date.now(), data.ts + 1);   /* هەمیشە گەورەتر لە پێشوو، تەنانەت ئەگەر کاتژمێری ئامێرەکان جیاواز بن */
      clearTimeout(saveTimer);
      say('...');
      saveTimer = setTimeout(flush, 400);
    }
    function flush() {
      if (!saveTimer) return;
      clearTimeout(saveTimer); saveTimer = null;
      if (LOCAL) { YG.setLocalBlock(lroom(), pack()); say('✓ پاشەکەوت کرا — تەنها لای تۆ 🔒'); return; }
      YG.put(path, pack())
        .then(function () { say('✓ بۆ هەموو بینەران نێردرا'); })
        .catch(function () { say('✗ نەنێردرا — ئینتەرنێت یان Rules ی Firebase بپشکنە', true); });
    }

    /* نوێبوونەوەی یەکسەر لە Firebase */
    function onRemote(d) {
      first();
      if (ADMIN && (dragging || saveTimer)) return;          /* لەکاتی دەستکاریدا شتێک مەگۆڕە */
      if (LOCAL && YG.localBlock(lroom())) return;            /* دۆخی تایبەت: ڕێکخستنە تایبەتەکانی خۆت دەمێنن */
      var ts = d && typeof d.ts === 'number' ? d.ts : 0;
      if (ts ? ts <= data.ts : data.ts) return;               /* هەمان داتا، کۆنتر، یان نەماوە */
      var crop = d && typeof d.crop === 'number' ? clamp(d.crop, 0, CROP_MAX) : DEFAULT_CROP;
      var fw = d && typeof d.fw === 'number' ? clamp(d.fw, 30, 100) : 100;
      var fh = d && typeof d.fh === 'number' ? clamp(d.fh, 40, 300) : 100;
      var tp = d && typeof d.tp === 'number' ? clamp(d.tp, -80, 600) : 0;
      var bt = d && typeof d.bt === 'number' ? clamp(d.bt, -600, 600) : 0;
      data = { ts: ts, crop: crop, fw: fw, fh: fh, tp: tp, bt: bt, n: norm(d && d.n), wm: normWm(d && d.wm) };
      if (sel && !data.n.some(function (b) { return b.id === sel; })) sel = null;
      render();
    }

    function cur() {
      for (var i = 0; i < data.n.length; i++) if (data.n[i].id === sel) return data.n[i];
      return null;
    }

    function buildPanel() {
      panel.style.display = 'block'; panel.className = 'admbox admdark'; panel.innerHTML = '';
      panel.appendChild(el('div', 'admt', '🚫 ناوچەی کلیک نەمان (Block) — بۆ بینەر نادیارە'));
      scopeEl = el('div', 'admmsg'); scopeEl.style.color = '#fbbf24'; panel.appendChild(scopeEl);
      statusEl = el('div', 'admmsg'); panel.appendChild(statusEl);

      function btn(label, cls, fn) {
        var b = el('button', 'admx ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b;
      }
      function row(kids) { var r = el('div', 'admwrap'); kids.forEach(function (k) { r.appendChild(k); }); r.style.marginBottom = '8px'; panel.appendChild(r); return r; }

      row([
        btn('+ بلۆکی کلیک نەمان', 'g', function () {
          var b = { id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x: 35, y: 40, w: 30, h: 15 };
          data.n.push(b); sel = b.id; testMode = false; syncTest(); render(); save();
        }),
        btn('✕ سڕینەوە', 'red', function () { act('del'); })
      ]);
      row([
        btn('+ سڕینەوەی شوێن (نادیار)', 'amber', function () {
          var b = { id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x: 30, y: 45, w: 40, h: 10, t: 'e', bl: 18 };
          data.n.push(b); sel = b.id; testMode = false; syncTest(); render(); save();
        }),
        btn('🌫 بەهێزتر', 'gray', function () { act('b+'); }),
        btn('🌫 لاوازتر', 'gray', function () { act('b-'); })
      ]);
      row([
        btn('⬅ بۆ چەپ', 'blue', function () { act('l'); }),
        btn('➡ بۆ ڕاست', 'blue', function () { act('r'); }),
        btn('⬆ بۆ سەرەوە', 'blue', function () { act('u'); }),
        btn('⬇ بۆ خوارەوە', 'blue', function () { act('d'); })
      ]);
      row([
        btn('↔ درێژتر', 'gray', function () { act('w+'); }),
        btn('↔ کورتتر', 'gray', function () { act('w-'); }),
        btn('↕ بەرزتر', 'gray', function () { act('h+'); }),
        btn('↕ نزمتر', 'gray', function () { act('h-'); }),
        btn('＋ گەورەکردن', 'gray', function () { act('s+'); }),
        btn('－ بچووککردن', 'gray', function () { act('s-'); })
      ]);

      var tb = btn('', 'blue', function () { testMode = !testMode; sel = null; syncTest(); render(); });
      function syncTest() { tb.textContent = testMode ? '✏️ گەڕانەوە بۆ دەستکاری' : '🧪 تاقیکردنەوە (وەک بینەر)'; }
      syncTest();
      row([tb]);

      panel.appendChild(el('div', 'admsec-t', '🔤 نوسینی ماڵپەڕ (لەسەر پەخش)'));
      wmInput = document.createElement('input'); wmInput.type = 'text'; wmInput.maxLength = 80; wmInput.dir = 'ltr'; wmInput.value = data.wm.t;
      wmInput.style.cssText = 'width:100%;box-sizing:border-box;padding:9px 10px;margin-bottom:8px;border-radius:10px;border:1px solid #334155;background:#0b1622;color:#fff;font-size:14px';
      wmInput.addEventListener('input', function () { data.wm.t = wmInput.value; applyWm(); save(); });
      panel.appendChild(wmInput);
      function wmDo(fn) { fn(data.wm); var w = data.wm; w.x = clamp(w.x, 0, 100); w.y = clamp(w.y, 0, 100); w.sx = clamp(Math.round(w.sx), 30, 400); w.sy = clamp(Math.round(w.sy), 30, 400); applyWm(); save(); }
      row([
        btn('⬅', 'blue', function () { wmDo(function (w) { w.x -= 2; }); }),
        btn('➡', 'blue', function () { wmDo(function (w) { w.x += 2; }); }),
        btn('⬆', 'blue', function () { wmDo(function (w) { w.y -= 2; }); }),
        btn('⬇', 'blue', function () { wmDo(function (w) { w.y += 2; }); })
      ]);
      row([
        btn('↔ درێژتر', 'gray', function () { wmDo(function (w) { w.sx += 10; }); }),
        btn('↔ کورتتر', 'gray', function () { wmDo(function (w) { w.sx -= 10; }); }),
        btn('↕ بەرزتر', 'gray', function () { wmDo(function (w) { w.sy += 10; }); }),
        btn('↕ نزمتر', 'gray', function () { wmDo(function (w) { w.sy -= 10; }); }),
        btn('＋ گەورە', 'gray', function () { wmDo(function (w) { w.sx += 10; w.sy += 10; }); }),
        btn('－ بچووک', 'gray', function () { wmDo(function (w) { w.sx -= 10; w.sy -= 10; }); }),
        btn('↺ بنەڕەتی', 'gray', function () { data.wm = normWm(); if (wmInput) wmInput.value = data.wm.t; applyWm(); save(); })
      ]);
      panel.appendChild(el('div', 'admsec-t', '🖼️ قەبارەی چوارچێوەی پەخش'));
      frameEl = el('b'); frameEl.style.cssText = 'display:inline-block;min-width:110px;text-align:center;color:#a3e635';
      row([
        btn('－ بچووک (پان)', 'gray', function () { setFrame(data.fw - 5, data.fh); }),
        btn('＋ مەزن (پان)', 'gray', function () { setFrame(data.fw + 5, data.fh); }),
        btn('↕ کورت', 'gray', function () { setFrame(data.fw, data.fh - 10); }),
        btn('↕ درێژ', 'gray', function () { setFrame(data.fw, data.fh + 10); })
      ]);
      row([
        btn('⬆ سەرەوە: بچووک', 'gray', function () { setEdge('tp', data.tp + EDGE); }),
        btn('⬆ سەرەوە: گەورە', 'gray', function () { setEdge('tp', data.tp - EDGE); }),
        btn('⬇ خوارەوە: بچووک', 'gray', function () { setEdge('bt', data.bt - EDGE); }),
        btn('⬇ خوارەوە: گەورە', 'gray', function () { setEdge('bt', data.bt + EDGE); })
      ]);
      row([frameEl, btn('↺ بنەڕەتی', 'gray', function () { data.tp = 0; data.bt = 0; setFrame(100, 100); })]).style.alignItems = 'center';
      panel.appendChild(el('div', 'admsec-t', '✂️ بڕینی سەرەوەی پەخش (شاردنەوەی Server 1 / Server 2)'));
      cropEl = el('b'); cropEl.style.cssText = 'display:inline-block;min-width:70px;text-align:center;color:#a3e635';
      var cr = row([
        btn('⬆ لینکی پەخش بەرزتر', 'amber', function () { setCrop(data.crop + CROP_STEP); }),
        cropEl,
        btn('⬇ نزمتر', 'amber', function () { setCrop(data.crop - CROP_STEP); }),
        btn('↺ بنەڕەتی', 'gray', function () { setCrop(DEFAULT_CROP); })
      ]);
      cr.style.alignItems = 'center';
      panel.appendChild(el('div', 'admmsg', 'بلۆکەکە ڕابکێشە بۆ جێگۆڕکێ، و گۆشەی شینی خوارەوە-ڕاستی بۆ قەبارە ڕابکێشە. یەکەم بلۆکەکە هەڵبژێرە ئینجا دووگمەکان بەکاربهێنە.'));
      panel.lastChild.style.color = '#94a3b8';

      document.addEventListener('pointerdown', function (e) {
        if (!sel) return;
        var t = e.target;
        if (t && t.closest && (t.closest('.ygcb') || t.closest('#cbAdmin'))) return;
        sel = null; render();
      });
    }

    function setEdge(k, v) { data[k] = clamp(Math.round(v), k === 'tp' ? -80 : -600, 600); render(); save(); }
    function setFrame(w, h) { data.fw = clamp(Math.round(w), 30, 100); data.fh = clamp(Math.round(h), 40, 300); render(); save(); }
    function setCrop(v) { data.crop = clamp(Math.round(v), 0, CROP_MAX); render(); save(); }

    function act(a) {
      var b = cur();
      if (!b) { say('سەرەتا یەکێک لە بلۆکەکان هەڵبژێرە (کرتەی لێ بکە)', true); return; }
      if (a === 'del') { data.n = data.n.filter(function (z) { return z.id !== b.id; }); sel = null; }
      else {
        var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        if (a === 'l') b.x -= STEP; else if (a === 'r') b.x += STEP; else if (a === 'u') b.y -= STEP; else if (a === 'd') b.y += STEP;
        else if (a === 'w+') b.w += STEP; else if (a === 'w-') b.w -= STEP;
        else if (a === 'h+') b.h += STEP; else if (a === 'h-') b.h -= STEP;
        else if (a === 'b+') { if (b.t === 'e') b.bl = clamp(b.bl + 3, 4, 40); }
        else if (a === 'b-') { if (b.t === 'e') b.bl = clamp(b.bl - 3, 4, 40); }
        else if (a === 's+') { b.w *= ZOOM; b.h *= ZOOM; b.x = cx - b.w / 2; b.y = cy - b.h / 2; }
        else if (a === 's-') { b.w /= ZOOM; b.h /= ZOOM; b.x = cx - b.w / 2; b.y = cy - b.h / 2; }
        b.w = clamp(b.w, 2, 100); b.h = clamp(b.h, 2, 100);
        b.x = clamp(b.x, 0, 100 - b.w); b.y = clamp(b.y, 0, 100 - b.h);
      }
      render(); save();
    }

    if (ADMIN && panel) buildPanel();
    render();
    function listenNow() {
      var p0 = path, isLegacyCandidate = scope === 'c0';
      listener = YG.listen(p0, function (d) {
        onRemote(d);
        /* کەناڵی یەکەم: ئەگەر هێشتا داتای نوێی نییە، ڕێکخستنە کۆنەکانی ئەم یارییە بەکاربێنە (تەنها خوێندنەوە) */
        if (isLegacyCandidate && !d && p0 === path) {
          YG.getRaw('yarigaClickBlocks/' + encodeURIComponent(o.room + '__site2')).then(function (ld) {
            if (p0 === path && ld && !data.ts) onRemote(ld);
          }).catch(function () {});
        }
      });
    }
    listenNow();
    function setScope(sc) {
      sc = sc || '';
      if (sc === scope) return;
      flush();
      if (listener && listener.stop) listener.stop();
      scope = sc; path = curPath(); sel = null; dragging = false; testMode = false;
      data = { ts: 0, crop: DEFAULT_CROP, fw: 100, fh: 100, tp: 0, bt: 0, n: [], wm: normWm() };
      if (LOCAL) { var lb2 = YG.localBlock(lroom()); if (lb2) data = { ts: lb2.ts || 0, crop: lb2.crop, fw: lb2.fw, fh: lb2.fh, tp: lb2.tp, bt: lb2.bt, n: norm(lb2.n), wm: normWm(lb2.wm) }; }
      render(); listenNow();
    }
    setTimeout(first, 5000);   /* ئەگەر Firebase درەنگ بوو، لاپەڕە بۆ هەمیشە چاوەڕێ نەکات */
    return { setScope: setScope };
  }

  return { init: init };
})();
