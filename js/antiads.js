/* =====================================================
   دژە ڕیکلام — بارکردن لە <head> بەر لە هەموو سکریپتەکانی تر
   1) window.open قوفڵ دەکات (هیچ پۆپئەپێک)
   2) لینکی دەرەکی / javascript: / target=_blank ڕادەگرێت
   3) هەر iframe و ins و script و object و overlayـێکی ڕیکلام بە MutationObserver دەسڕێتەوە
   4) iframeی پەخش sandbox دەکات (بێ popup، بێ گۆڕینی لاپەڕەی سەرەکی)
===================================================== */
(function () {
  'use strict';

  var PLAYER_ID = 'streamFrame';
  var SANDBOX = 'allow-scripts allow-same-origin allow-presentation';
  var KEEP_LAYER = 'ygCbLayer'; /* چینی ناوچەی کلیک نەمان (Block) — نابێت بسڕدرێتەوە */

  /* 0) ئایا لاپەڕەکە بە header ی CSP sandbox پارێزراوە؟ (netlify.toml)
     ئەگەر بەڵێ، هەموو iframe یەک (تەنانەت بێ sandbox attribute) ناتوانێت لاپەڕەکە بگۆڕێت بۆ ڕیکلام.
     ئەگەر نەخێر، هەرگیز sandbox لە پلەیەر لانابەین (fail-safe) */
  var secure = false;
  window.ygSecure = function () { return secure; };
  window.ygSecureReady = new Promise(function (res) {
    var to = setTimeout(function () { res(secure); }, 2500);
    try {
      fetch(location.pathname + location.search, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
        var c = r.headers.get('content-security-policy') || '';
        secure = /(^|[;,]\s*)sandbox(\s|;|,|$)/i.test(c); clearTimeout(to); res(secure);
      }).catch(function () { clearTimeout(to); res(false); });
    } catch (e) { clearTimeout(to); res(false); }
  });

  /* 1) پۆپئەپ */
  var noop = function () { return null; };
  try { Object.defineProperty(window, 'open', { value: noop, writable: false, configurable: false }); }
  catch (e) { window.open = noop; }

  /* 2) کلیک لەسەر لینکی دەرەکی یان مەترسیدار */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^https:\/\/t\.me\/\+0Uih-VaAEWBlODRi$/.test(h)) return; /* لینکی کەناڵی تیلیگرام ڕێگەپێدراوە */
    var bad = /^\s*(javascript|data|vbscript):/i.test(h) ||
              a.target === '_blank' ||
              (/^(https?:)?\/\//i.test(h) && a.hostname !== location.hostname);
    if (bad) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* 3) سڕینەوەی ڕیکلام */
  var AD_NAME = /(^|[-_\s])(ads?|adv|advert|advertisement|adsbygoogle|banner-ad|popunder|popup|sponsor|promo|overlay)([-_\s]|$)/i;
  var HOST_OK = /(^|\.)fonts\.(googleapis|gstatic)\.com$/i;

  var HLS_CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/hls\.js@[\d.]+\/dist\/hls\.min\.js$/;   /* تەنها hls.js ی ڕێگەپێدراو */
  function sameSite(url) {
    if (HLS_CDN.test(url)) return true;
    try { var u = new URL(url, location.href); return u.origin === location.origin || HOST_OK.test(u.hostname); }
    catch (e) { return false; }
  }

  function isAd(n) {
    if (!n || n.nodeType !== 1) return false;
    var t = n.tagName;
    if (t === 'IFRAME') return n.id !== PLAYER_ID;
    if (t === 'INS' || t === 'OBJECT' || t === 'EMBED') return true;
    if (t === 'SCRIPT') return !!n.src && !sameSite(n.src);
    if (t === 'LINK' || t === 'STYLE' || t === 'META' || t === 'HTML' || t === 'BODY' || t === 'HEAD') return false;
    if (n.id === PLAYER_ID || n.id === 'ygLoader' || n.id === KEEP_LAYER || n.closest && n.closest('.player,#ygLoader')) return false;
    if (AD_NAME.test((n.id || '') + ' ' + (typeof n.className === 'string' ? n.className : ''))) return true;
    /* getComputedStyle گران — تەنها بۆ توخمە ڕاستەوخۆکانی body (شوێنی ڕیکلامی داپۆشەر) */
    if (n.parentNode !== document.body) return false;
    var cs = window.getComputedStyle(n);
    if ((cs.position === 'fixed' || cs.position === 'absolute') && parseInt(cs.zIndex, 10) >= 999 && !n.closest('.admmodal')) return true;
    return false;
  }

  function sweep(root) {
    if (!root || root.nodeType !== 1) return;
    if (isAd(root)) { root.remove(); return; }
    var list = root.querySelectorAll('iframe,ins,object,embed,script[src],[id],[class]');
    for (var i = 0; i < list.length; i++) { if (isAd(list[i])) list[i].remove(); }
  }

  /* 4) sandbox بۆ پلەیەر */
  function lockPlayer() {
    var f = document.getElementById(PLAYER_ID);
    if (!f) return;
    /* هەندێک کەناڵ دەڵێن "cannot be played inside a sandboxed iframe": بەڕێوەبەر بۆ ئەو کەناڵە sandbox دەکوژێنێتەوە (data-nosb) */
    var open = f.getAttribute('data-nosb') === '1' && secure;   /* بێ attribute تەنها ئەگەر header ی CSP sandbox کار دەکات */
    if (!open && f.getAttribute('sandbox') !== SANDBOX) f.setAttribute('sandbox', SANDBOX);
    f.setAttribute('referrerpolicy', 'origin');
  }

  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'attributes') { lockPlayer(); continue; }
      for (var j = 0; j < m.addedNodes.length; j++) sweep(m.addedNodes[j]);
    }
  }).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['sandbox']
  });

  /* دژە ڕیکلامی بەهێزتر: سوێپی خولەکی + سڕینەوەی هەر توخمێکی داپۆشەری پلەیەر + ڕێگری لە گۆڕینی لاپەڕە */
  function coverSweep() {
    var p = document.querySelector('.player');
    if (!p) return;
    var kids = p.children;
    for (var i = kids.length - 1; i >= 0; i--) {
      var k = kids[i];
      if (k.id === PLAYER_ID || k.id === KEEP_LAYER || k.id === 'ygHls' || k.classList.contains('pnote') || k.classList.contains('pwm')) continue;
      k.remove();
    }
    lockPlayer();
  }
  window.addEventListener('beforeunload', function (e) {
    if (window.__ygLeaving) return;
  });
  document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
  /* سوێپی خولەکی تەنها لە لاپەڕەی پەخش (پلەیەر هەیە)؛ لە لاپەڕەی سەرەکی MutationObserver بەسە و خاوی ناکات */
  setInterval(function () {
    if (document.hidden) return;
    if (document.querySelector('.player')) { coverSweep(); sweep(document.body); }
  }, 1000);

  document.addEventListener('DOMContentLoaded', function () {
    lockPlayer();
    sweep(document.body);
  });
})();
