/* هاوبەش: دروستکردنی بادجی تیم (لۆگۆ ئەگەر هەبوو، ئەگەرنا پیت) */
function setTeamBadge(el, letter, c1, c2, logo) {
  el.style.setProperty('--c1', c1);
  el.style.setProperty('--c2', c2);
  el.textContent = letter;
  el.classList.remove('has-logo');
  if (!logo) return;
  var img = new Image();
  img.alt = '';
  img.onload = function () {
    el.textContent = '';
    el.classList.add('has-logo');
    el.appendChild(img);
  };
  img.src = logo; // ئەگەر وێنەکە نەبێت، پیتەکە دەمێنێت
}
