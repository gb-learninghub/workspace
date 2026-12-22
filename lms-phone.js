/* Điện thoại cầm đứng: mọi máy dùng chung khổ 430px (iPhone Pro Max), máy nhỏ hơn thì trình duyệt tự thu nhỏ cho vừa màn hình nên bố cục không đổi giữa các máy.
   Cầm ngang, iPad, máy tính giữ như cũ. Ô nhập trên máy nhỏ được bù cỡ để hiện đúng 16px, không thì Safari tự phóng to khi gõ. */
(function () {
  var BASE = 430, meta = document.querySelector('meta[name=viewport]'), st = document.createElement('style'), last = '';
  document.head.appendChild(st);
  function fit() {
    var o = screen.orientation && screen.orientation.type, up = o ? o.indexOf('portrait') === 0 : Math.abs(window.orientation || 0) !== 90;
    var w = Math.min(screen.width, screen.height), phone = w <= 500 && navigator.maxTouchPoints > 0;
    var c = phone && up ? 'width=' + BASE + ', viewport-fit=cover' : 'width=device-width, initial-scale=1, viewport-fit=cover';
    if (c === last) return; last = c; meta.setAttribute('content', c);
    st.textContent = phone && up && w < BASE ? 'input,textarea,select{font-size:' + (16 * BASE / w).toFixed(2) + 'px!important}' : '';
  }
  fit(); addEventListener('orientationchange', function () { setTimeout(fit, 60); });
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', fit);
})();
