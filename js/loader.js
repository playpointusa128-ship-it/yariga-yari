/* شاشەی "بارکردنی یاری" بۆ لاپەڕەی بینین.
   - لە سەرەتاوە هەموو ماڵپەڕەکە شاراوەیە (class="yg-loading" لەسەر <html>) بۆ ئەوەی هیچ گلیچ و پەڕینێک دەرنەکەوێت
   - زوو دەشاردرێتەوە (ئەگەر زانیاری یاری ئامادە بوو)، و لە هیچ دۆخێکدا زیاتر لە ٢ چرکە نامێنێت
   دواتر لە ناو پلەیەرەکە "بارکردنی پەخش..." دەردەکەوێت */
(function () {
  var MIN = 120, MAX = 2000, t0 = Date.now();   /* ٢ چرکە سنووری ڕەهایە */
  var need = { data: false, blocks: false, fonts: false }, done = false;

  function finish() {
    if (done) return; done = true;
    document.documentElement.classList.remove('yg-loading');
    var l = document.getElementById('ygLoader');
    if (l) { l.classList.add('out'); setTimeout(function () { if (l.parentNode) l.parentNode.removeChild(l); }, 450); }
  }
  function tick() {
    if (done) return;
    var age = Date.now() - t0;
    if (age >= MAX || (age >= MIN && need.data && need.fonts)) finish();   /* Block چاوەڕێ ناکرێت */ else setTimeout(tick, 100);
  }
  /* ygPageReady('data') / ygPageReady('blocks') — بێ ئارگومێنت = هەردووکیان ئامادەن */
  window.ygPageReady = function (k) {
    if (k && need.hasOwnProperty(k)) need[k] = true; else { need.data = true; need.blocks = true; }
  };
  /* تا فۆنتە ڕاستەقینەکان بار نەبن ماڵپەڕ نیشان نادرێت (کۆتا سنوور: MAX) */
  if (window.ygFonts && window.ygFonts.then) { window.ygFonts.then(function () { need.fonts = true; }); setTimeout(function () { need.fonts = true; }, 600); } else need.fonts = true;
  tick();
})();
