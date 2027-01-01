/* Khung IELTS Listening trong Soạn tài liệu: đầu trang giống Reading, Writing, Speaking (Bảo yêu cầu 01/01/2027).
   Các Part vẫn do khung vẽ ở thanh dưới (#ft .tab, CSS ẩn đi); file này bày lại thành hàng tab #gbnav ở thanh trên, bấm tab trên là bấm hộ nút dưới.
   Nút trên mang class gbp, không mang class tab, vì khung đánh số Part theo .tab. Nạp ở run.js và exam-preview.js, kiểu ở nghe.css. */
(function () {
  var k = 0, t = setInterval(function () {
    var hd = document.querySelector('#hd'), ft = document.querySelector('#ft'), br = hd && hd.querySelector('.brand'); if (!br || !ft || !ft.querySelector('.tab')) { if (++k > 1000) clearInterval(t); return; } clearInterval(t);
    var nav = document.createElement('nav'), src = function () { return [].slice.call(ft.querySelectorAll('.tab')); }; nav.id = 'gbnav'; nav.className = 'tabs'; br.after(nav);
    var was = null, sync = function () {
      var q = ft.querySelector('.seq'); if (q && q !== was) { was = q; q.scrollLeft = 0; } /* khung vẽ lại thì cuộn theo nút Part đã ẩn, che mất số đầu */
      var S = src(), N = [].slice.call(nav.querySelectorAll('.gbp')); if (!S.length) return;
      while (N.length < S.length) { (function (i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gbp'; b.onclick = function () { var x = src()[i]; if (x) x.click(); }; nav.append(b); N.push(b); })(N.length); }
      N.forEach(function (b, i) {
        var s = S[i], on = !!s && s.classList.contains('on'), off = !s || s.style.display === 'none'; if (s && b.innerHTML !== s.innerHTML) b.innerHTML = s.innerHTML;
        if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-current', on); } if (b.hidden !== off) b.hidden = off; if (s && b.disabled !== s.disabled) b.disabled = s.disabled;
      });
    };
    new MutationObserver(sync).observe(ft, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'disabled'] }); sync();
  }, 30);
})();
