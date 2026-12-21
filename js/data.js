/* =====================================================================
   یارییەکانی ناو کۆد — لێرە یاری زیاد بکە، پاشان لە ماڵپەڕ (کۆنتڕۆڵی تایبەت) دووگمەی
   "📥 هێنانەوەی یارییەکانی کۆد" بدە، هەموو ئەم یارییانە دەچنە ناو ماڵپەڕەوە.
   - هەر یارییەک id ی تایبەتی خۆی هەیە (ئینگلیزی/ژمارە). ئەگەر دووبارە بیهێنیتەوە، هەمان یاری نوێ دەبێتەوە (دووبارە نابێتەوە).
   - date: 'yesterday' (دوێنێ) | 'today' (ئەمڕۆ) | 'tomorrow' (سبەینێ)
   - time: کات بە 24 کاتژمێر و بە کاتی عێراق (نموونە '22:00') — ڕاستەوخۆ ٣٠ خولەک پێش ئەم کاتە دەست پێدەکات
     (ئەگەر start بنووسیت، کاتی تەواو بەکاردێت: '2026-12-11T22:00:00')
   - displayTime: ئارەزوومەندانە، ئەگەر نەنووسرێت لە time دروست دەکرێت
   - homeLogo / awayLogo: ئارەزوومەندانە، ئەگەر نەنووسرێت لۆگۆی خولەکان (leagues.js) بەکاردێت
   - channelLabel: ئارەزوومەندانە، ناوی کەناڵ لەسەر کارت (بنەڕەتی: ئەمڕۆ Bein Sport 1 / سبەینێ دیارنەکراوە)
   - channels: لیستی کەناڵەکان (https تەنها)
   ===================================================================== */
var CODE_MATCHES = [
  {
    id: 'real_barca', date: 'today', home: 'ڕیال مەدرید', away: 'بەرشەلۆنە', time: '22:00',
    channels: [
      { name: 'beIN Sports 1', url: 'https://example.com/embed/stream1' },
      { name: 'SSC Sport 1', url: 'https://example.com/embed/stream2' },
      { name: 'کەناڵی یاری 4K', url: 'https://example.com/embed/stream3' }
    ]
  },
  {
    id: 'city_arsenal', date: 'today', home: 'مانچستەر ستی', away: 'ئارسناڵ', time: '20:30',
    channels: [ { name: 'beIN Sports 2', url: 'https://example.com/embed/stream4' } ]
  },
  {
    id: 'hilal_nasr', date: 'tomorrow', home: 'هیلال', away: 'نەسر', time: '21:00',
    channels: [
      { name: 'SSC Sport 1', url: 'https://example.com/embed/stream10' },
      { name: 'کەناڵی جامەکە', url: 'https://example.com/embed/stream11' }
    ]
  }
];
