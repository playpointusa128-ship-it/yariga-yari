/* Dark / Light mode — بە شێوەی بنەڕەتی Dark، دووگمەی مانگ دەیگۆڕێت (لە هەمان دانیشتندا لە هەموو لاپەڕەکان دەمێنێتەوە) */
(function () {
  var KEY = 'yg_theme', root = document.documentElement;
  function get() { try { return sessionStorage.getItem(KEY) || 'dark'; } catch (e) { return 'dark'; } }
  function set(t) {
    root.setAttribute('data-theme', t);
    try { sessionStorage.setItem(KEY, t); } catch (e) {}
    var b = document.getElementById('themeBtn');
    if (b) { b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false'); b.title = t === 'dark' ? 'Light mode' : 'Dark mode'; }
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#07111a' : '#f4f8fb');
  }
  set(get());
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('themeBtn');
    if (!b) return;
    set(get());
    b.addEventListener('click', function () { set(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });
  });
})();

/* فۆنت: display=block (فۆنتی کۆن/سیستەم هیچکات نیشان نادرێت) + ygFonts کاتێک ڕاست دەبێت کە فۆنتە ڕاستەقینەکان بارکران.
   شاشەی بارکردن (loader.js) چاوەڕێی ئەمە دەکات، بۆیە بەکارهێنەر هەرگیز فۆنتی کۆنە نابینێت */
(function () {
  var l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@600;800&family=Noto+Sans+Arabic:wght@400;500;700;800&display=block';
  window.ygFonts = new Promise(function (res) {
    var done = false;
    function fin() { if (!done) { done = true; res(); } }
    setTimeout(fin, 7000);
    l.onerror = fin;
    l.onload = function () {
      if (!document.fonts || !document.fonts.load) { fin(); return; }
      var t = 'یاریگا ڕێۆ ئەمڕۆ';
      Promise.all([
        document.fonts.load('600 20px "Noto Kufi Arabic"', t), document.fonts.load('800 20px "Noto Kufi Arabic"', t),
        document.fonts.load('400 16px "Noto Sans Arabic"', t), document.fonts.load('500 16px "Noto Sans Arabic"', t),
        document.fonts.load('700 16px "Noto Sans Arabic"', t), document.fonts.load('800 16px "Noto Sans Arabic"', t)
      ]).then(fin, fin);
    };
  });
  var pc = document.createElement('link'); pc.rel = 'preconnect'; pc.href = 'https://fonts.gstatic.com'; pc.crossOrigin = '';
  var h = document.head || document.documentElement;
  h.appendChild(pc); h.appendChild(l);
})();
