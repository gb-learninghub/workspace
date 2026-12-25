/* Danh sách mục menu dùng chung cho các trang quản lý.
   Thêm, đổi tên mục menu: chỉ sửa mảng ITEMS dưới đây (đây cũng là thứ tự mặc định).
   Bảo kéo thả để đổi vị trí mục (25/12/2026): thứ tự lưu ở app_settings khoá nav_order, chép ở localStorage gb_nav để menu hiện đúng ngay lúc mở trang.
   Mỗi trang giữ <nav id="lms-nav" data-page="..."> (có logo) và gọi file này ngay sau thẻ </nav>.
   data-page: classes, library, class, student-list, teacher, parent-list, tuition; riêng index.html ghi "index"
   (index.js tự tô sáng mục đang xem nên không đánh dấu ở đây). */
(function () {
  'use strict';
  /* [đường dẫn, nhãn, icon lucide, trang đang xem, id (chỉ index.html dùng)] */
  var ITEMS = [
    ['index.html#overview', 'Tổng quan', 'layout-dashboard', '', 'nav-overview'],
    ['index.html#schedule', 'Lịch tuần', 'calendar-days', '', 'nav-home'],
    ['classes.html', 'Lớp học', 'book-open-check', 'classes', 'nav-classes'],
    ['student-list.html', 'Học viên', 'users', 'student-list', ''],
    ['teacher.html', 'Trang giáo viên', 'presentation', 'teacher', ''],
    ['parent-list.html', 'Phụ huynh', 'users-round', 'parent-list', ''],
    ['library.html', 'Học liệu', 'library', 'library', 'nav-lib'],
    ['tuition.html', 'Tài chính', 'wallet', 'tuition', 'nav-tuition']
  ];
  /* Mục Giáo viên hiện nhãn ngắn, nhưng aria-label vẫn là "Trang giáo viên" như cũ */
  var SHORT = { 'Trang giáo viên': 'Giáo viên' };
  /* Trang giáo viên (teacher.js) tự vẽ menu bằng nút trong thanh bên, đọc danh sách từ đây: [đường dẫn, nhãn hiện, icon, trang] */
  var DEF = ITEMS.slice(), KEY = 'gb_nav', LIST = window.LMS_NAV_ITEMS = [];
  function order() { return ITEMS.map(function (it) { return it[0]; }); }
  /* xếp ITEMS theo thứ tự đã lưu; mục mới chưa có trong đó thì đứng ở chỗ mặc định */
  function arrange(keys) {
    var out = [];
    (Array.isArray(keys) ? keys : []).forEach(function (k) { var it = DEF.filter(function (x) { return x[0] === k; })[0]; if (it && out.indexOf(it) < 0) out.push(it); });
    DEF.forEach(function (it, i) { if (out.indexOf(it) < 0) out.splice(i, 0, it); });
    ITEMS = out; LIST.length = 0;
    ITEMS.forEach(function (it) { LIST.push([it[0], SHORT[it[1]] || it[1], it[2], it[3]]); });
  }
  function remember() { try { localStorage.setItem(KEY, JSON.stringify(order())); } catch (e) {} }
  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  arrange(saved);

  /* ---------- Kéo thả mục menu: chuột kéo ngay, cảm ứng giữ 0,35 giây, bàn phím Alt + mũi tên lên, xuống ---------- */
  var box = null, touched = 0, live = null;
  addEventListener('pointermove', function (e) { if (live) live.move(e); });
  addEventListener('pointerup', function (e) { if (live) live.end(true, e); });
  addEventListener('pointercancel', function (e) { if (live) live.end(false, e); });
  addEventListener('blur', function () { if (live) live.end(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && live && document.querySelector('.nd-on')) { e.preventDefault(); live.end(false); } });
  function keyOf(el) { return el.getAttribute('data-href') || el.getAttribute('href'); }
  function rows(L) { return [].filter.call(L.children, function (e) { var k = keyOf(e); return k && DEF.some(function (x) { return x[0] === k; }); }); }
  /* đặt lại các mục trên menu theo ITEMS, không vẽ lại nên giữ mục đang mở và các nút đã gắn */
  function place(L) { var els = rows(L); order().forEach(function (k) { els.forEach(function (e) { if (keyOf(e) === k) L.appendChild(e); }); }); }
  /* đang lưu dở thì có gb_nav_p: kéo xong bấm sang trang khác ngay thì trang đó lưu tiếp, không lấy lại thứ tự cũ trên mạng */
  var leaving = false; addEventListener('pagehide', function () { leaving = true; });
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function pend(on) { try { if (on) localStorage.setItem(KEY + '_p', '1'); else localStorage.removeItem(KEY + '_p'); } catch (e) {} }
  function push(c, bad) {
    var t = touched, no = function () { if (!leaving && t === touched) { pend(false); bad(); } };
    c.from('app_settings').upsert({ key: 'nav_order', value: order() }).then(function (r) { if (r.error) no(); else if (t === touched) pend(false); }, no);
  }
  function save(L, old) {
    touched++; arrange(rows(L).map(keyOf)); remember(); pend(true);
    var bad = function () { arrange(old); remember(); if (box) place(box); if (window.LMS && LMS.toast) LMS.toast('Không lưu được thứ tự menu.'); };
    var c = window.LMS && LMS.client && LMS.client(); if (!c) { pend(false); return bad(); }
    push(c, bad);
  }
  /* trang mở lại bằng nút Back, hoặc tab khác vừa đổi thứ tự: xếp theo bản đang nhớ trên máy */
  function local() {
    var v = null; try { v = JSON.parse(read(KEY)); } catch (e) {} if (!v || document.querySelector('.nd-on')) return;
    var was = order().join(); arrange(v); if (order().join() !== was && box && box.isConnected) place(box);
  }
  addEventListener('pageshow', function () { leaving = false; local(); });
  addEventListener('storage', function (e) { if (e.key === KEY) local(); });
  function bind(L) {
    if (!L || L._nd) return; L._nd = true; box = L;
    var d = null, skip = false;
    var side = function (e) { var r = e.getBoundingClientRect(); return d.v ? [r.top, r.height] : [r.left, r.width]; };
    function start() {
      clearTimeout(d.timer);
      var els = rows(L), a = els[0].getBoundingClientRect(), b = els[1].getBoundingClientRect();
      d.v = Math.abs(b.top - a.top) > 4; d.on = true; d.shift = 0; d.old = order(); d.off = (d.v ? d.y0 : d.x0) - side(d.el)[0];
      d.el.classList.add('nd-on'); document.documentElement.classList.add('nd-ing');
      if (d.touch && navigator.vibrate) navigator.vibrate(10);
      move(); if (!d.v) edge();
    }
    function move() {
      var p = (d.v ? d.y : d.x) - d.off, me, els, i, n;
      for (;;) { /* dời mục bên cạnh, không dời mục đang nắm để khỏi mất tay kéo */
        els = rows(L); i = els.indexOf(d.el); me = side(d.el); var mid = p + me[1] / 2, nx = els[i + 1], pv = els[i - 1];
        if (nx && (n = side(nx), mid > n[0] + n[1] / 2)) L.insertBefore(nx, d.el);
        else if (pv && (n = side(pv), mid < n[0] + n[1] / 2)) L.insertBefore(pv, d.el.nextSibling);
        else break;
      }
      var base = side(d.el)[0] - d.shift, f = els[0] === d.el ? base : side(els[0])[0], l = els[els.length - 1], z = l === d.el ? base : side(l)[0] + side(l)[1] - me[1];
      d.shift = Math.max(f, Math.min(z, p)) - base;
      d.el.style.setProperty('transform', d.v ? 'translateY(' + d.shift + 'px)' : 'translateX(' + d.shift + 'px)', 'important');
    }
    /* menu ngang trên điện thoại: kéo tới sát mép thì menu tự trượt theo */
    function edge() {
      if (!d || !d.on) return;
      var r = L.getBoundingClientRect(), s = d.x > r.right - 48 ? 6 : d.x < r.left + 48 ? -6 : 0, was = L.scrollLeft;
      if (s) { L.scrollLeft = was + s; if (L.scrollLeft !== was) move(); }
      requestAnimationFrame(edge);
    }
    function end(keep) {
      if (!d) return; var x = d; clearTimeout(x.timer); d = live = null; if (!x.on) return;
      var slip = keep && !x.touch && Date.now() - x.t0 < 220; /* bấm nhanh mà tay trượt: vẫn là bấm, không đổi chỗ */
      x.el.classList.remove('nd-on'); x.el.style.removeProperty('transform'); document.documentElement.classList.remove('nd-ing');
      if (!slip) { skip = true; setTimeout(function () { skip = false; }, 60); }
      if (!L.isConnected) return;
      if (!keep || slip) return place(L);
      if (rows(L).map(keyOf).join() !== x.old.join()) save(L, x.old);
    }
    function track(e) {
      if (e.pointerId !== d.id) return; if (!L.isConnected) return end(false);
      d.x = e.clientX; d.y = e.clientY; if (d.on) return move();
      if (Math.hypot(d.x - d.x0, d.y - d.y0) < (d.touch ? 10 : 6)) return;
      if (d.touch) end(false); else start();
    }
    L.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('a,button'); if (!el || d || e.button || e.ctrlKey || e.metaKey || rows(L).indexOf(el) < 0) return;
      d = { el: el, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, shift: 0, t0: Date.now(), touch: e.pointerType === 'touch' };
      live = { move: track, end: function (keep, ev) { if (d && (!ev || ev.pointerId === d.id)) end(keep); } };
      if (d.touch) d.timer = setTimeout(start, 350);
    });
    L.addEventListener('touchmove', function (e) { if (d && d.on) e.preventDefault(); }, { passive: false });
    L.addEventListener('contextmenu', function (e) { if (d && d.touch) e.preventDefault(); });
    L.addEventListener('dragstart', function (e) { e.preventDefault(); });
    L.addEventListener('click', function (e) { if (skip) { skip = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    L.addEventListener('keydown', function (e) {
      var up = e.key === 'ArrowUp', el = e.target.closest('a,button'), els = rows(L), i = els.indexOf(el), o = els[i + (up ? -1 : 1)];
      if (!e.altKey || !up && e.key !== 'ArrowDown' || i < 0) return; e.preventDefault(); if (!o) return;
      var old = order(); L.insertBefore(o, up ? el.nextSibling : el); save(L, old);
    });
  }
  window.LMS_NAV_BIND = bind; /* teacher.js gọi lại mỗi lần vẽ menu */
  var css = document.createElement('style');
  css.textContent = '#lms-nav a,.t-gnav button{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.nd-ing,.nd-ing *{cursor:grabbing!important}' +
    'html .nd-on.nd-on.nd-on{position:relative;z-index:5;transition:none!important;opacity:.92;background:rgba(128,128,128,.22)!important;border-radius:6px!important}';
  document.head.appendChild(css);
  /* thứ tự đổi ở máy khác: mở trang xong mới hỏi, khác thì xếp lại */
  addEventListener('load', function () { setTimeout(function () {
    var c = window.LMS && LMS.client && LMS.client(), t = touched, had = read(KEY), ok = null; try { ok = sessionStorage.getItem('lms_teacher_ok'); } catch (e) {}
    if (!c || !ok) return;
    if (read(KEY + '_p')) return push(c, function () {});
    c.from('app_settings').select('value').eq('key', 'nav_order').maybeSingle().then(function (r) {
      if (r.error || !r.data || !Array.isArray(r.data.value) || t !== touched || read(KEY) !== had || document.querySelector('.nd-on')) return;
      var was = order().join(); arrange(r.data.value); remember();
      if (order().join() !== was && box && box.isConnected) place(box);
    }, function () {});
  }, 1200); });
  var nav = document.getElementById('lms-nav');
  if (!nav || nav.querySelector('a')) return;
  var page = nav.getAttribute('data-page') || '';
  var isIndex = page === 'index';
  var html = '';
  /* Trang của từng lớp có menu riêng: bốn mục của lớp và lối về danh sách lớp; class.html tự đổi mục theo # */
  if (page === 'class') {
    nav.insertAdjacentHTML('beforeend', '<a href="classes.html" class="nav-back"><i data-lucide="chevron-left"></i><span>Lớp học</span></a>' +
      [['tong-quan', 'Tổng quan', 'layout-dashboard'], ['bai-tap', 'Bài tập', 'library'], ['hoc-sinh', 'Học sinh', 'users'], ['lich-su', 'Lịch sử', 'history']].map(function (it, i) {
        return '<a href="#' + it[0] + '"' + (i ? '' : ' aria-current="page"') + '><i data-lucide="' + it[2] + '"></i><span>' + it[1] + '</span></a>';
      }).join(''));
    return;
  }
  ITEMS.forEach(function (it) {
    var cur = it[3] && it[3] === page ? ' aria-current="page"' : '';
    var id = isIndex && it[4] ? ' id="' + it[4] + '"' : '';
    html += '<a href="' + it[0] + '"' + id + cur + ' aria-label="' + it[1] + '"><i data-lucide="' + it[2] + '"></i><span>' + (SHORT[it[1]] || it[1]) + '</span></a>';
  });
  nav.insertAdjacentHTML('beforeend', html); bind(nav);
})();
