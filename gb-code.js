/* gb-code.js: giữ đúng mã học viên trong link. Nạp TRƯỚC mọi script khác ở trang học viên, phụ huynh và mọi trang bài học sinh mở (không nạp ở In-class).
   1. Mã trong ?s= dính ký tự thừa (dấu chấm, khoảng trắng, đuôi do app chat gắn thêm) thì lấy đúng 8 số rồi sửa lại địa chỉ.
   2. Trang bài xóa phần sau dấu ? khi vào bài: giữ lại ?s=mã, để tải lại trang vẫn đúng em đó, không rơi về mã của người dùng máy trước.
   3. Ô nhập mã: dán cả link hay gõ có khoảng trắng thì cũng lấy đúng mã.
   4. Link có &p=1.2 (thứ tự phần, từ 0; trang học viên gắn khi đang giờ học): vào bài xong thì mở đúng phần đầu tiên trong đó, tải lại trang vẫn đúng. Bài ở soan/ do soan/run.js lo.
   5. Trong giờ học, bài Practice chỉ mở các phần giáo viên chọn cho buổi (RPC student_buoi), phần khác ẩn, lỡ sang thì tự về; hết giờ thì mở lại đủ phần.
   Mã 0000 (giáo viên) không giữ trên địa chỉ. */
(function () {
  'use strict';
  if (window.GBCode) return;
  function pick(t) { var m = /(?:^|\D)(\d{8})(?!\d)/.exec(t) || /^\D*(000[01])(?!\d)/.exec(t); return m ? m[1] : ''; }
  /* trả mã sạch, không nhận ra thì trả rỗng */
  function clean(v) {
    v = String(v == null ? '' : v); try { v = v.normalize('NFKC'); } catch (e) { /* máy cũ */ }
    var k = /[?&;]s=([^&#]*)/.exec(v); if (k) v = k[1];
    try { v = decodeURIComponent(v); } catch (e) { /* giữ nguyên */ }
    return pick(v.trim()) || pick(v.replace(/[\s\u200B-\u200F\u2060\uFEFF.\-]+/g, ''));
  }
  var part = /[?&]p=(\d+)/.exec(location.search), soan = /\/soan\//.test(location.pathname);
  var raw = /[?&;]s=([^&#]*)/.exec(location.search), cur = raw ? clean(raw[1]) : '', old = history.replaceState;
  function put(u, c) { u.searchParams.delete('amp;s'); u.searchParams.set('s', c); return u.pathname + u.search + u.hash; }
  history.replaceState = function (a, b, u) {
    if (u != null && cur && cur !== '0000') try {
      var x = new URL(u, document.baseURI);
      if (x.origin === location.origin && x.pathname === location.pathname && !x.searchParams.get('s')) { if (part && !soan) x.searchParams.set('p', part[1]); u = put(x, cur); }
    } catch (e) { /* giữ nguyên */ }
    return old.call(history, a, b, u);
  };
  function fix(c) { try { old.call(history, history.state, '', put(new URL(location.href), c)); } catch (e) { /* bị chặn */ } }
  if (cur && new URLSearchParams(location.search).get('s') !== cur) fix(cur);

  /* mở đúng phần: chờ qua ô nhập mã, hộp hướng dẫn (.ov) rồi bấm tab một lần */
  if (part && !soan) {
    var n = 0, calm = 0, timer = setInterval(function () {
      if (++n > 6000) { clearInterval(timer); return; }
      var T = document.querySelectorAll('.tabs .tab'); if (!T.length) T = document.querySelectorAll('#ft .tab');
      calm = T.length && !document.querySelector('.ov') ? calm + 1 : 0; if (calm < 3) return;
      clearInterval(timer); var b = T[+part[1]]; if (b && !b.classList.contains('on')) b.click();
    }, 100);
  }

  /* ô nhập mã: làm sạch ngay trước khi trang đọc, và nhớ mã vừa nhập lên địa chỉ */
  var BOX = /mã học (viên|sinh)|mã phụ huynh|mã 8 số|student code/i;
  function read() {
    [].forEach.call(document.querySelectorAll('input'), function (i) {
      if (!BOX.test((i.getAttribute('aria-label') || '') + ' ' + (i.placeholder || '')) || !i.offsetParent) return;
      var c = clean(i.value); if (!c) return;
      if (i.value !== c) i.value = c;
      if (c !== cur) { cur = c; if (c !== '0000') fix(c); }
    });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) read(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') read(); }, true);
  /* khóa theo phần của buổi: chỉ ở Practice, hỏi lại mỗi phút nên giáo viên đổi bài giữa giờ thì trang em đổi theo; mất mạng thì giữ như đang có */
  if (/-practice\.html$/.test(location.pathname)) (function () {
    var W = null, asked = 0, who = '', doc = (/[?&]d=(\d+)/.exec(location.search) || [])[1];
    function mine(p) { p = String(p || ''); return soan ? /^soan\/de-practice\.html/.test(p) && (/[?&]d=(\d+)/.exec(p) || [])[1] === doc : !!p && decodeURIComponent(location.pathname).slice(-p.length - 1) === '/' + p.split('?')[0]; }
    /* đề chưa giao cho lớp thì server không trả đường dẫn: nhận theo số đề, kỹ năng trong tên file IELTS */
    function same(x) { var m = /\/ielts(\d+)-(reading|listening|writing)-practice\.html$/.exec(location.pathname); return x.path ? mine(x.path) : !!m && +m[1] === +(/\d+/.exec(x.g || '') || [0])[0] && m[2] === String(x.sk || '').toLowerCase(); }
    function ask() {
      var sb = (window.DATA || {}).sb; if (!sb || !cur || cur === '0000' || (who === cur && Date.now() - asked < 60000)) return; asked = Date.now(); if (who !== cur) W = null; who = cur;
      fetch(sb.url + '/rest/v1/rpc/student_buoi', { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_student_code: cur }) })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (L) {
          if (!Array.isArray(L)) return; var M = L.filter(function (x) { return same(x); }), P = [];
          /* có mục chọn cả đề thì không khóa */
          if (M.length && M.every(function (x) { return (x.p || []).length; })) M.forEach(function (x) { x.p.forEach(function (i) { i = soan && window.GBPart ? window.GBPart(+i) : +i; if (i >= 0 && P.indexOf(i) < 0) P.push(i); }); });
          W = P.length ? P : null; hold();
        }).catch(function () { /* mất mạng */ });
    }
    function show(b, on) { var o = on ? '' : 'none'; if (b.style.display === o) return; if (o) b.style.setProperty('display', o, 'important'); else b.style.removeProperty('display'); }
    /* phần không có ở trang này thì coi như không khóa, kẻo ẩn hết */
    function hold() {
      var A = W;      var B = [].slice.call(document.querySelectorAll('.tabs, #ft .seq')).filter(function (b) { return b.querySelector('.tab'); }); if (!B.length) return;
      if (A && !A.some(function (i) { return i < B[0].querySelectorAll('.tab').length; })) A = null;
      B.forEach(function (b) { [].forEach.call(b.querySelectorAll('.tab'), function (t, i) { show(t, !A || A.indexOf(i) >= 0); }); });
      var T = [].slice.call(B[0].querySelectorAll('.tab')), G = document.querySelectorAll('#tiles .tg'); if (G.length === T.length) [].forEach.call(G, function (g, i) { show(g, !A || A.indexOf(i) >= 0); });
      if (!A) return; if (A.length === 1) [].forEach.call(document.querySelectorAll('.ov button'), function (b) { if (/^(Passage tiếp theo|Next part|Phần tiếp theo)$/.test(b.textContent.trim())) show(b, false); });
      if (document.querySelector('.ov')) return;
      var ok = A.filter(function (i) { return i < T.length; }), at = T.findIndex(function (b) { return b.classList.contains('on'); }); if (at < 0) at = T.findIndex(function (b) { return b.closest('.pcap'); });
      if (at >= 0 && ok.length && ok.indexOf(at) < 0) T[ok.reduce(function (a, i) { return Math.abs(i - at) < Math.abs(a - at) ? i : a; })].click();
    }
    setInterval(function () { ask(); hold(); }, 250);
  })();
  window.GBCode = { clean: clean };
})();
