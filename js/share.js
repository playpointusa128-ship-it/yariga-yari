/* Share & Embed: کۆدی iframe + لینکی ڕاستەوخۆی پلەیەر (تەنها پەخشەکە، نەک هەموو لاپەڕەکە) */
var YGShare = (function () {
  var root = null, tIframe, tLink;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function copy(text, btn) {
    var old = btn.textContent;
    function ok() { btn.textContent = '✓ Copied!'; btn.classList.add('done'); setTimeout(function () { btn.textContent = old; btn.classList.remove('done'); }, 1800); }
    function fb() {
      var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); ok(); } catch (e) {}
      t.remove();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fb); else fb();
  }
  function field(title, area) {
    var box = el('div', 'shf'), head = el('div', 'shh'), b = el('button', 'shc', 'Copy');
    b.type = 'button'; head.appendChild(el('span', '', title)); head.appendChild(b); box.appendChild(head);
    area.readOnly = true; area.dir = 'ltr'; area.spellcheck = false;
    area.addEventListener('focus', function () { area.select(); });
    box.appendChild(area);
    b.addEventListener('click', function () { copy(area.value, b); });
    return box;
  }
  function build() {
    if (root) return;
    root = el('div', 'shm'); root.hidden = true;
    var card = el('div', 'shbox');
    var top = el('div', 'shtop'), x = el('button', 'shx', '✕'); x.type = 'button';
    top.appendChild(el('b', '', 'Share & Embed Player')); top.appendChild(x);
    tIframe = document.createElement('textarea'); tIframe.rows = 6;
    tLink = document.createElement('textarea'); tLink.rows = 2;
    card.appendChild(top);
    card.appendChild(el('p', 'shp', 'ئەم کۆد و لینکە تایبەتە بەم یارییە — تەنها چوارچێوەی پەخش و سێرڤەرەکان نیشان دەدات.'));
    card.appendChild(field('Iframe Embed Code', tIframe));
    card.appendChild(field('Direct Player Link', tLink));
    root.appendChild(card); document.body.appendChild(root);
    function close() { root.hidden = true; }
    x.addEventListener('click', close);
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function open(url) {
    build();
    tLink.value = url;
    tIframe.value = '<div style="position:relative;width:100%;max-width:560px;margin:0 auto;aspect-ratio:4/5"><iframe allowfullscreen="true" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" frameborder="0" scrolling="no" loading="eager" src="' + url + '" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0"></iframe></div>';
    root.hidden = false;
  }
  function playerUrl(m) { return location.origin + YG.matchPath(m).replace(/^\/m\//, '/p/'); }
  return { open: open, playerUrl: playerUrl };
})();
