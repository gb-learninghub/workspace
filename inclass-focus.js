/* Câu đang chữa ở In-class Global Success (máy tính, TV từ 1024px): câu đang chữa nổi lên, các câu khác mờ, chỗ trống của câu đó trong bài đọc tô vàng,
   nút ‹ › và phím mũi tên để chuyển câu, chữ to theo màn hình, khung In-class mở ra thì phủ lên cột bài đọc chứ không ép cột câu hỏi.
   Chỉ thêm class và CSS, không thêm chữ nào vào đề (highlight đã lưu tính theo vị trí ký tự). Câu đang chữa (foc) đi theo Room.
   Nạp sau inclass-room.js, trước lúc trang chạy boot(). Đề soạn trong Học liệu: soan/run.js tự nạp khi mã bài là GS. Sửa thì tăng ?v= ở các trang gọi nó. */
(function () {
  'use strict';
  var MQ = matchMedia('(min-width:1024px)'), foc = 0, nav = null, root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var css = document.createElement('style'); css.id = 'icfocus';
  css.textContent = '.icf-nav{display:none}::highlight(icfoc){background-color:#F2CE75;color:#111}@media(min-width:1024px){' +
    /* chữ câu hỏi, đáp án đi theo A+, A− như bài đọc */
    '#qs :is(.qt,.opt,.gap,.gh,.gl,.chip,.hchip,.hslot,.ex,.icx){font-size:calc(var(--fs) - 2px)!important}#qs .qn{font-size:max(15px,calc(var(--fs) - 3px))}' +
    /* câu đang chữa */
    '#qs .qi{border-radius:10px;transition:opacity .15s}body.icf-on #qs .qi:not(.icf){opacity:.4}body.icf-on #qs .qi:not(.icf):has(:is(.icnb,.icnc,.icst,.icc,.icpr):hover){opacity:1}' +
    '#qs .qi.icf{background:#FBF4E1;box-shadow:0 0 0 10px #FBF4E1,-14px 0 0 0 #E5C16B}#qs .qi.icf :is(.qt,.opt,.gap,.chip){font-size:calc(var(--fs) + 2px)!important}#qs .qi.icf .qn{background:#16181D;color:#fff}#qs .qi .qn{cursor:pointer}' +
    'body.icf-on #tiles .tile.icf{background:#16181D!important;color:#fff!important}' +
    /* chuyển câu */
    '.icf-nav{display:flex;position:fixed;right:12px;z-index:41;gap:6px;align-items:center}.icf-nav button{width:36px;height:36px;border:0;border-radius:50%;background:#EEF0F3;color:#111;font:600 20px/1 system-ui,sans-serif;cursor:pointer}.icf-nav button:hover{background:#16181D;color:#fff}.icf-nav button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}#tiles{padding-right:100px!important}' +
    /* khung In-class phủ đúng cột bài đọc; phần không có bài đọc thì vẫn ở bên phải như cũ */
    'body.np-open:not(.nopass) #main{margin-right:0!important}body:not(.nopass) #np{left:0;right:auto;width:var(--icf-pw,50vw);border-left:0;border-right:1.5px solid #111}}' +
    '@media(prefers-reduced-motion:reduce){#qs .qi{transition:none}}';
  document.head.appendChild(css);

  var num = function (e) { return parseInt(e.textContent, 10) || 0; }, tiles = function () { return all('#tiles .tile'); };
  function item(n) { var r = null; if (n) all('#qs .qn').some(function (q) { if (num(q) !== n) return false; r = q.closest('.qi'); return !!r; }); return r; }
  /* chỗ trống "(3) ____" trong bài đọc: tô bằng CSS Highlight nên không đổi gì trong trang */
  function blank(n) {
    var r = null; if (!n) return r;
    all('#passage .pt').some(function (p) {
      var m = new RegExp('\\(' + n + '\\)\\s*[_.…]*').exec(p.textContent); if (!m) return false;
      var w = document.createTreeWalker(p, 4), at = 0, a = m.index, z = a + m[0].length, t; r = document.createRange();
      while ((t = w.nextNode())) { var e = at + t.length; if (a >= at && a < e) r.setStart(t, a - at); if (z > at && z <= e) { r.setEnd(t, z - at); break; } at = e; }
      return true;
    });
    return r;
  }
  function paint() {
    var q = item(foc);
    all('#qs .qi.icf').forEach(function (e) { if (e !== q) e.classList.remove('icf'); }); if (q) q.classList.add('icf');
    document.body.classList.toggle('icf-on', !!q);
    tiles().forEach(function (t) { t.classList.toggle('icf', !!q && num(t) === foc); });
    if (window.CSS && CSS.highlights && window.Highlight) { var r = q && MQ.matches && blank(foc); if (r) CSS.highlights.set('icfoc', new Highlight(r)); else CSS.highlights.delete('icfoc'); }
    return q;
  }
  function middle(box, r, far) { /* đưa r vào giữa khung; far: chỉ khi đang khuất */
    if (!box || !r || !r.height) return; var b = box.getBoundingClientRect(); if (far && r.top >= b.top + 8 && r.bottom <= b.bottom - 8) return;
    box.scrollTo({ top: box.scrollTop + r.top - b.top - Math.max(16, (b.height - r.height) / 2), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function show(center) { var q = paint(); if (!MQ.matches || !q) return; middle($('#qs'), q.getBoundingClientRect(), !center); var r = blank(foc); if (r) middle($('#passage'), r.getBoundingClientRect(), true); }
  function set(n, center) { foc = n; show(center); }
  function step(d) {
    var T = tiles(), i = -1, cur = $('#tiles .tg.cur .tile'); if (!T.length) return;
    if (item(foc)) T.some(function (t, k) { if (num(t) === foc) i = k; return i >= 0; });
    var t = i < 0 ? cur || T[0] : T[i + d]; if (!t) return; var n = num(t);
    if (!item(n)) t.click(); /* sang phần khác: để trang tự đổi phần */
    set(n, true);
  }

  /* nghe ở pha capture vì trang vẽ lại câu, hàng số câu ngay khi bấm; đợi trang vẽ xong mới tô */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!e.isTrusted || !t || !t.closest) return;
    if (t.closest('.tabs .tab')) { foc = 0; setTimeout(paint, 0); return; }
    var k = t.closest('#tiles .tile'), g = !k && t.closest('#passage .bl'), n = k ? num(k) : g ? +g.getAttribute('data-b') : 0;
    if (n) { var off = k && MQ.matches && n === foc && !!item(n); setTimeout(function () { if (off) { foc = 0; paint(); } else set(n, true); }, 0); return; }
    var q = t.closest('#qs .qi'); if (!q) return; var b = t.closest('.qn') || q.querySelector('.qn'); n = b ? num(b) : 0; if (!n) return;
    if (n === foc) { if (t.closest('.qn')) { foc = 0; setTimeout(paint, 0); } return; }
    /* câu trên thu nhỏ lại thì câu vừa bấm vẫn đứng yên một chỗ */
    var y = q.getBoundingClientRect().top;
    setTimeout(function () { foc = n; var q2 = paint(); if (!q2 || !MQ.matches) return; $('#qs').scrollTop += q2.getBoundingClientRect().top - y; var r = blank(n); if (r) middle($('#passage'), r.getBoundingClientRect(), true); }, 0);
  }, true);
  document.addEventListener('focusin', function (e) { var q = e.target.matches && e.target.matches('#qs .gap,#qs textarea') && e.target.closest('.qi'), b = q && q.querySelector('.qn'); if (b && num(b) !== foc && !q.querySelector('.qn ~ .qn')) { foc = num(b); paint(); } });
  document.addEventListener('keydown', function (e) {
    if (!MQ.matches || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('input,textarea,select,audio,video,[contenteditable],[role=slider]') || $('.ov')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'Escape' && foc) { foc = 0; paint(); }
  });

  /* cỡ chữ theo màn hình khi máy này chưa bấm A+, A−; bấm thì tính tiếp từ cỡ đang thấy */
  var saved = function () { try { return localStorage.getItem('fs'); } catch (e) { return '18'; } }, auto = function () { return innerWidth >= 1800 ? 24 : innerWidth >= 1600 ? 21 : 18; };
  function size() { if (MQ.matches && !saved()) root.style.setProperty('--fs', auto() + 'px'); }
  document.addEventListener('click', function (e) { if (MQ.matches && e.target.closest && e.target.closest('.fsb') && !saved()) try { localStorage.setItem('fs', String(auto())); } catch (x) { /* bị chặn */ } }, true);

  function place() {
    var f = $('#tiles'), p = $('#passage'); if (nav && f) nav.style.bottom = Math.max(4, (f.offsetHeight - 36) / 2) + 'px';
    if (p && p.offsetWidth) root.style.setProperty('--icf-pw', p.offsetWidth + 'px');
  }
  function start() {
    var m = $('#main'), f = $('#tiles'); if (!m || !f) return;
    nav = document.createElement('div'); nav.className = 'icf-nav';
    [[-1, '‹', 'Câu trước'], [1, '›', 'Câu sau']].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.title = x[2] + (x[0] < 0 ? ' (phím ←)' : ' (phím →)'); b.setAttribute('aria-label', x[2]); b.onclick = function () { step(x[0]); }; nav.appendChild(b); });
    document.body.appendChild(nav);
    var j = 0, mo = new MutationObserver(function () { cancelAnimationFrame(j); j = requestAnimationFrame(paint); }); [m, f].forEach(function (e) { mo.observe(e, { childList: true, subtree: true }); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(place); ro.observe(f); if ($('#passage')) ro.observe($('#passage')); }
    addEventListener('resize', function () { size(); place(); }); MQ.addEventListener('change', paint);
    size(); place(); paint();
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });

  /* Room: gửi kèm câu đang chữa; máy đang mở bản cũ không gửi foc thì giữ nguyên */
  var R = window.GBRoom; if (R) { var mount = R.mount; R.mount = function (D, a) {
    var get = a.get, apply = a.apply; a.get = function () { var s = get(); s.foc = foc; return s; };
    a.apply = function (s) { apply(s); if (s.foc !== undefined && s.foc !== foc) { foc = s.foc; show(false); } else paint(); };
    return mount(D, a);
  }; }
  window.GBFocus = { get: function () { return foc; }, set: set, step: step };
})();
