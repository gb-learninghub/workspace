/* Câu đang chữa ở In-class Global Success (máy tính, TV từ 1024px). Mặc định mỗi lần chỉ hiện 1 câu, chữ to vừa khung (Bảo chốt 26/12/2026: In-class để chữa bài, không phải để làm bài);
   nút Danh sách để nhìn cả phần: câu đang chữa nổi lên, các câu khác mờ, chỗ trống của câu đó trong bài đọc tô vàng,
   nút ‹ › và phím mũi tên để chuyển câu, chữ to theo màn hình, khung In-class mở ra thì phủ lên cột bài đọc chứ không ép cột câu hỏi.
   Chỉ thêm class và CSS, không thêm chữ nào vào đề (highlight đã lưu tính theo vị trí ký tự). Câu đang chữa (foc) đi theo Room.
   Nạp sau inclass-room.js, trước lúc trang chạy boot(). Đề soạn trong Học liệu: soan/run.js tự nạp khi mã bài là GS. Sửa thì tăng ?v= ở các trang gọi nó. */
(function () {
  'use strict';
  var MQ = matchMedia('(min-width:1024px)'), foc = 0, one = true, nav = null, mode = null, root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var css = document.createElement('style'); css.id = 'icfocus';
  css.textContent = '.icf-nav{display:none}::highlight(icfoc){background-color:#F2CE75;color:#111}@media(min-width:1024px){' +
    /* chữ câu hỏi, đáp án đi theo A+, A− như bài đọc */
    '#qs :is(.qt,.opt,.gap,.gh,.gl,.chip,.hchip,.hslot,.ex,.icx){font-size:calc(var(--fs) - 2px)!important}#qs .qn{font-size:max(15px,calc(var(--fs) - 3px))}' +
    /* câu đang chữa */
    '#qs .qi{border-radius:10px;transition:opacity .15s}body.icf-on #qs .qi:not(.icf){opacity:.4}body.icf-on #qs .qi:not(.icf):has(:is(.icnb,.icnc,.icst,.icc,.icpr):hover){opacity:1}' +
    '#qs .qi.icf{background:#FBF4E1;box-shadow:0 0 0 10px #FBF4E1,-14px 0 0 0 #E5C16B}#qs .qi.icf :is(.qt,.opt,.gap,.chip){font-size:calc(var(--fs) + 3px)!important}#qs .qi.icf .qn{background:#16181D;color:#fff}#qs .qi .qn{cursor:pointer}' +
    'body.icf-on #tiles .tile.icf{background:#16181D!important;color:#fff!important}' +
    /* ô điền ôm theo chữ đã gõ (--icg do grow() tính), chữ quanh ô chảy liền thành câu, thụt đầu dòng sau số câu */
    '#qs .gap:not(.big){width:var(--icg,3.4em)!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important;padding:2px 4px!important;margin:0!important;vertical-align:baseline!important}#qs .gw{margin:0 1px 0 4px;vertical-align:baseline!important;max-width:calc(100% - 8px)}' +
    '#qs .qt:has(.gap:not(.big)){display:block!important;position:relative;padding:0 44px 0 40px!important}#qs .qt:has(.gap:not(.big))>.qn:first-child{position:absolute;left:0;top:0;margin:0!important}#qs .qt:has(.gap:not(.big))>span:not(.qn,.icpr){display:inline!important}#qs .qt:has(.gap:not(.big))>.gw{display:inline-block!important}' +
    'body.icf-one #qs .qi.icf .qt:has(.gap:not(.big)){padding-left:calc(var(--ic1)*1.52 + 10px)!important}' +
    /* 1 câu: chỉ còn câu đang chữa, cỡ chữ --ic1 do fit() tính */
    'body.icf-one #qs :is(.qi:not(.icf),.grp:not(:has(.qi.icf)),.ptag){display:none!important}body.icf-one #qs .grp{display:flow-root;max-width:1160px;margin:0 auto!important}body.icf-one #main #qs{padding-top:var(--ict,24px)!important;padding-bottom:24px!important}' +
    'body.icf-one #qs .qi.icf{background:none;box-shadow:none;margin:18px 0 0!important}body.icf-one #qs .qi.icf :is(.qt,.opt,.gap,.chip){font-size:var(--ic1)!important;line-height:1.45}body.icf-one #qs .qi.icf .qn{font-size:calc(var(--ic1)*.8);min-width:1.9em;height:1.7em}' +
    'body.icf-one #qs .qi.icf .opts:is(.two,.four){grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}body.icf-one .icpop.icf-p{box-sizing:border-box}body.icf-one .icpop.icf-p,body.icf-one .icpop.icf-p :is(p,div,span,li,b){font-size:var(--fs)!important;line-height:1.5}body.icf-one #qs .qi.icf:not(.nostem) .opts{margin-left:calc(var(--ic1)*1.52 + 10px)}body.icf-one #qs .qi.icf .opt{padding:.45em .7em}body.icf-one #qs .qi.icf .opt b{width:1.1em}body.icf-one #qs .qi.icf :is(.ex,.icx){font-size:calc(var(--fs) + 2px)!important}' +
    /* chuyển câu */
    '.icf-nav{display:flex;position:fixed;right:0;padding:0 12px;background:#fff;z-index:41;gap:6px;align-items:center}.icf-nav button{width:36px;height:36px;border:0;border-radius:50%;background:#EEF0F3;color:#111;font:600 20px/1 system-ui,sans-serif;cursor:pointer}.icf-nav .icf-m{width:auto;border-radius:999px;padding:0 14px;font-size:14px;white-space:nowrap}.icf-nav button:hover{background:#16181D;color:#fff}.icf-nav button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}#tiles{padding-right:204px!important;scroll-padding-right:204px}body:not(.many) #tiles{flex-wrap:nowrap!important}body:not(.many) #tiles .tg{flex:0 1 auto!important}body:not(.many) #tiles .tile{flex:0 1 auto!important;width:30px!important;min-width:0!important;padding:0!important}' +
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
  /* 1 câu: chữ gấp rưỡi bài đọc; câu dài thì nhỏ dần cho vừa khung, không nhỏ hơn chữ bài đọc. Nội dung nằm giữa khung theo chiều dọc, dài quá thì bắt đầu từ trên.
     Chỉ tính lại khi đổi câu, đổi cỡ: bấm Check hiện giải thích thì câu hỏi đứng yên. */
  var was = '';
  /* chữ đáp án chạm hoặc tràn mép ô */
  function tight(g) {
    return all('.qi.icf .opt').some(function (o) { var r = document.createRange(); r.selectNodeContents(o); return r.getBoundingClientRect().right > o.getBoundingClientRect().right - parseFloat(getComputedStyle(o).paddingRight) + 1; }) || g.scrollWidth > g.clientWidth + 1;
  }
  function fit() {
    var b = $('#qs'), g = b && b.querySelector('.grp:has(.qi.icf)'); if (!g || !document.body.classList.contains('icf-one')) { was = ''; return; }
    var f = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 18, k = [foc, f, b.clientWidth, b.clientHeight].join(), z = Math.round(f * 1.5), low = f, H = b.clientHeight - 48; if (k === was) return; was = k;
    for (; ; z -= 1) { root.style.setProperty('--ic1', z + 'px'); if (z <= low || g.offsetHeight <= H && !tight(g)) break; }
    root.style.setProperty('--ict', Math.max(24, Math.floor((b.clientHeight - g.offsetHeight) / 2)) + 'px'); b.scrollTop = 0;
  }
  /* 1 câu: hộp kết quả sau Check nằm ngay dưới đáp án, không che đáp án nào; không đủ chỗ thì để như cũ */
  function under(p) {
    var q = item(foc), o = q && (q.querySelector('.opts') || q), f = $('#tiles'); if (!o || !document.body.classList.contains('icf-one')) return;
    var r = o.getBoundingClientRect(), room = (f ? f.getBoundingClientRect().top : innerHeight) - r.bottom - 20; if (room < 130) return;
    p.classList.add('icf-p'); p.style.left = r.left + 'px'; p.style.width = r.width + 'px'; p.style.top = r.bottom + 12 + 'px'; p.style.maxHeight = room + 'px';
  }
  new MutationObserver(function (L) { L.forEach(function (m) { [].forEach.call(m.addedNodes, function (e) { if (e.classList && e.classList.contains('icpop')) under(e); }); }); }).observe(document.documentElement, { childList: true, subtree: true });
  /* ô điền: rộng bằng chữ đã gõ (tính theo em nên đổi cỡ chữ vẫn vừa); ô trống luôn bằng nhau để không lộ độ dài đáp án; dài hơn một dòng thì chữ trong ô nhỏ lại */
  var cx = document.createElement('canvas').getContext('2d');
  function grow(g) {
    if (!MQ.matches) return; g.style.removeProperty('font-size');
    var c = getComputedStyle(g), z = parseFloat(c.fontSize), box = g.closest('.qt,td') || g.parentNode, b = getComputedStyle(box), av = box.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight) - 8; if (!z || av < 40) return;
    var wide = function (k) { cx.font = c.fontWeight + ' ' + k + 'px ' + c.fontFamily; return g.value ? cx.measureText(g.value).width : 0; }, k = z, w = wide(k);
    while (w + 12 > av && k > 14) w = wide(k -= 1); /* đo lại ở từng cỡ vì chữ không co đều */
    if (k < z) g.style.setProperty('font-size', (z = k) + 'px', 'important');
    g.style.setProperty('--icg', Math.max(3.4, Math.ceil((w + 12) / z * 100) / 100) + 'em');
  }
  function growAll() { all('#qs .gap:not(.big)').forEach(grow); }
  document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('#qs .gap:not(.big)')) grow(e.target); });
  function paint() {
    var q = item(foc);
    if (!q && one && MQ.matches) { var a = $('#qs .qi .qn'); if (a) { foc = num(a); q = item(foc); } } /* 1 câu: phần nào cũng mở sẵn câu đầu */
    all('#qs .qi.icf').forEach(function (e) { if (e !== q) e.classList.remove('icf'); }); if (q) q.classList.add('icf');
    document.body.classList.toggle('icf-on', !!q); document.body.classList.toggle('icf-one', !!q && one && MQ.matches); fit(); growAll();
    if (mode) { mode.textContent = one ? 'Danh sách' : '1 câu'; mode.title = one ? 'Hiện cả phần (Esc)' : 'Chỉ hiện câu đang chữa'; }
    tiles().forEach(function (t) { t.classList.toggle('icf', !!q && num(t) === foc); });
    if (window.CSS && CSS.highlights && window.Highlight) { var r = q && MQ.matches && blank(foc); if (r) CSS.highlights.set('icfoc', new Highlight(r)); else CSS.highlights.delete('icfoc'); }
    return q;
  }
  function middle(box, r, far) { /* đưa r vào giữa khung; far: chỉ khi đang khuất */
    if (!box || !r || !r.height) return; var b = box.getBoundingClientRect(); if (far && r.top >= b.top + 8 && r.bottom <= b.bottom - 8) return;
    box.scrollTo({ top: box.scrollTop + r.top - b.top - Math.max(16, (b.height - r.height) / 2), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function show(center) { var q = paint(); if (!MQ.matches || !q) return; if (!one) middle($('#qs'), q.getBoundingClientRect(), !center); var r = blank(foc); if (r) middle($('#passage'), r.getBoundingClientRect(), true); }
  function set(n, center) { foc = n; show(center); }
  function setOne(v) { one = v; try { localStorage.setItem('gb_ic1', v ? '1' : '0'); } catch (e) { /* bị chặn */ } show(true); }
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
    if (n) { var off = k && !one && MQ.matches && n === foc && !!item(n); setTimeout(function () { if (off) { foc = 0; paint(); } else set(n, true); }, 0); return; }
    var q = t.closest('#qs .qi'); if (!q) return; var b = t.closest('.qn') || q.querySelector('.qn'); n = b ? num(b) : 0; if (!n) return;
    if (n === foc) { if (!one && t.closest('.qn')) { foc = 0; setTimeout(paint, 0); } return; }
    /* câu trên thu nhỏ lại thì câu vừa bấm vẫn đứng yên một chỗ */
    var y = q.getBoundingClientRect().top;
    setTimeout(function () { foc = n; var q2 = paint(); if (!q2 || !MQ.matches) return; $('#qs').scrollTop += q2.getBoundingClientRect().top - y; var r = blank(n); if (r) middle($('#passage'), r.getBoundingClientRect(), true); }, 0);
  }, true);
  /* đang bấm chuột thì để click lo: đổi câu ngay lúc nhấn làm chữ xê dịch, nhả chuột trúng chữ khác */
  var down = false; ['pointerdown', 'pointerup', 'pointercancel'].forEach(function (k) { document.addEventListener(k, function () { down = k === 'pointerdown'; }, true); });
  document.addEventListener('focusin', function (e) { if (down) return; var q = e.target.matches && e.target.matches('#qs .gap,#qs textarea') && e.target.closest('.qi'), b = q && q.querySelector('.qn'); if (b && num(b) !== foc && !q.querySelector('.qn ~ .qn')) { foc = num(b); paint(); } });
  document.addEventListener('keydown', function (e) {
    if (!MQ.matches || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('input,textarea,select,audio,video,[contenteditable],[role=slider]') || $('.ov')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'Escape' && foc) { if (one) setOne(false); else { foc = 0; paint(); } }
  });

  /* cỡ chữ theo màn hình khi máy này chưa bấm A+, A−; bấm thì tính tiếp từ cỡ đang thấy */
  var saved = function () { try { return localStorage.getItem('fs'); } catch (e) { return '18'; } }, auto = function () { return innerWidth >= 1800 ? 24 : innerWidth >= 1600 ? 22 : 20; };
  function size() { if (MQ.matches && !saved()) root.style.setProperty('--fs', auto() + 'px'); }
  document.addEventListener('click', function (e) { if (MQ.matches && e.target.closest && e.target.closest('.fsb') && !saved()) try { localStorage.setItem('fs', String(auto())); } catch (x) { /* bị chặn */ } }, true);

  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.fsb')) setTimeout(function () { fit(); growAll(); }, 0); });

  function place() {
    var f = $('#tiles'), p = $('#passage'); if (nav && f) nav.style.bottom = Math.max(4, (f.offsetHeight - 36) / 2) + 'px';
    if (p && p.offsetWidth) root.style.setProperty('--icf-pw', p.offsetWidth + 'px'); fit(); growAll();
  }
  function start() {
    var m = $('#main'), f = $('#tiles'); if (!m || !f) return;
    nav = document.createElement('div'); nav.className = 'icf-nav';
    [[-1, '‹', 'Câu trước'], [1, '›', 'Câu sau']].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.title = x[2] + (x[0] < 0 ? ' (phím ←)' : ' (phím →)'); b.setAttribute('aria-label', x[2]); b.onclick = function () { step(x[0]); }; nav.appendChild(b); });
    mode = document.createElement('button'); mode.type = 'button'; mode.className = 'icf-m'; mode.onclick = function () { setOne(!one); }; nav.insertBefore(mode, nav.firstChild); try { one = localStorage.getItem('gb_ic1') !== '0'; } catch (e) { /* bị chặn */ }
    document.body.appendChild(nav);
    var j = 0, mo = new MutationObserver(function () { cancelAnimationFrame(j); j = requestAnimationFrame(paint); }); [m, f].forEach(function (e) { mo.observe(e, { childList: true, subtree: true }); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(place); ro.observe(f); if ($('#passage')) ro.observe($('#passage')); }
    addEventListener('resize', function () { size(); place(); }); MQ.addEventListener('change', paint);
    size(); place(); paint();
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });

  /* Room: gửi kèm câu đang chữa; máy đang mở bản cũ không gửi foc thì giữ nguyên */
  var R = window.GBRoom; if (R) { var mount = R.mount; R.mount = function (D, a) {
    var get = a.get, apply = a.apply; a.get = function () { var s = get(); s.foc = foc; s.one = one; return s; };
    a.apply = function (s) { apply(s); var m = s.one !== undefined && s.one !== one; if (m) one = s.one; if (s.foc !== undefined && s.foc !== foc) { foc = s.foc; show(m); } else if (m) show(true); else paint(); };
    return mount(D, a);
  }; }
  window.GBFocus = { get: function () { return foc; }, set: set, step: step, one: setOne };
})();
