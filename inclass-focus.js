/* Câu đang chữa ở In-class Global Success (máy tính, TV từ 1024px). Mặc định mỗi lần chỉ hiện 1 câu, chữ to vừa khung (Bảo chốt 26/12/2026: In-class để chữa bài, không phải để làm bài);
   nút Danh sách để nhìn cả phần: câu đang chữa nổi lên, các câu khác mờ, chỗ trống của câu đó trong bài đọc tô vàng,
   nút ‹ › và phím mũi tên để chuyển câu, chữ to theo màn hình, khung In-class mở ra thì phủ lên cột bài đọc chứ không ép cột câu hỏi.
   Từ gợi ý trong ngoặc, chữ mở đầu câu viết lại nằm ngay trong ô viết; khung từ cho sẵn nằm ngang trên câu hỏi, chỉ bài đọc thật mới chia đôi màn hình (26/12/2026).
   Bấm từ trong khung từ là điền vào ô đang chữa; không báo câu nào nhiều em sai trước khi Check vì màn hình này cả lớp thấy (chỉ remote trên điện thoại có); đồng hồ đếm ngược 30 giây, 1 phút.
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
    '#qs .qt:has(.gap:not(.big)){display:block!important;position:relative;padding:0 44px 0 var(--icl)!important}#qs .qt:has(.gap:not(.big))>.qn:first-child{position:absolute;left:0;top:0;margin:0!important}#qs .qt:has(.gap:not(.big))>span:not(.qn,.icpr){display:inline!important;vertical-align:baseline!important}#qs .qt:has(.gap:not(.big))>.gw{display:inline-block!important}' +
    '#qs{--icl:calc(var(--fs)*2);--ic1l:calc(var(--ic1)*1.52 + 10px)}#qs.icf-3{--icl:calc(var(--fs)*2.6);--ic1l:calc(var(--ic1)*1.95 + 10px)}body.icf-one #qs .qi.icf .qt:has(.gap:not(.big)){padding-left:var(--ic1l)!important}' +
    /* câu viết lại: chữ mở đầu và ô viết chung một dòng kẻ; từ gợi ý mờ trong ô, gõ rồi thì về lại chỗ cũ */
    '#qs :is(.icf-w,.wline){display:flex;align-items:baseline;gap:.35em;margin-top:.3em;border-bottom:1.5px solid #999}#qs :is(.icf-w,.wline):focus-within{border-bottom-color:#111}#qs :is(.icf-w,.wline) .gw{display:block!important;flex:1;min-width:0;max-width:none;margin:0}#qs :is(.icf-w,.wline) .gap:not(.big){width:100%!important;border-bottom:0!important;padding:2px 0!important}#qs .icf-s,#qs .wpre{flex:none;font-weight:600}#qs .icf-l{flex-wrap:wrap}#qs .icf-l .gw{flex:1 0 100%}' +
    '#qs .icf-h{color:#5F6B7A;font-size:.8em}#qs .icf-e .icf-h,#qs .qi .qt.qt.qt>span.icf-x{display:none!important}#qs .gap::placeholder{color:#7A7466;opacity:1;font-style:italic}' +
    /* câu chỉ có số, không có đề (ngữ âm, điền từ): đáp án nằm ngang số câu */
    '#qs .qi.icf-b{position:relative}#qs .qi.icf-b>.qt{position:absolute!important;inset:0 0 auto 0}#qs .qi.icf-b>.qt>span:not(.qn,.icpr){display:none!important}#qs .qi.icf-b>.opts{position:relative;z-index:1;margin:0 48px 0 var(--icl)!important}body.icf-one #qs .qi.icf.icf-b>.opts{margin-left:var(--ic1l)!important}' +
    /* khung từ cho sẵn */
    '#passage .para.icf-k{display:inline-flex!important;margin:4px!important;padding:3px 14px!important;border:1px solid #D9D6CF;border-radius:6px;background:#F7F6F3;width:auto!important}#passage .icf-k .pl{display:none}#passage .icf-k .pt{font-size:calc(var(--fs) + 2px)}#passage .icf-k.icf-u .pt{opacity:.45;text-decoration:line-through}' +
    'body.icf-bank #main{flex-direction:column!important}body.icf-bank #split,body.icf-bank #passage .ptag{display:none!important}body.icf-bank #passage{flex:none!important;width:auto!important;max-width:none!important;max-height:40%;padding:12px 24px!important;text-align:center;border-bottom:1px solid #E6E4DF}body.icf-bank #qs{flex:1!important;width:100%!important;max-width:none!important}' +
    /* nhiều phần quá một hàng: tên bài và nút chung một hàng, các phần xuống hàng dưới, chừa chỗ cho đề */
    '#hd.icf-hd .brand{flex:1}#hd.icf-hd .tabs{order:3;flex:1 0 100%;justify-content:safe center}' +
    /* 1 câu: chỉ còn câu đang chữa, cỡ chữ --ic1 do fit() tính */
    'body.icf-one #qs :is(.qi:not(.icf),.grp:not(:has(.qi.icf)),.ptag){display:none!important}body.icf-one #qs .grp{display:flow-root;margin:0!important}body.icf-one:is(.nopass,.icf-bank) #qs .grp{margin:0 min(28px,2vw)!important}' +
    'body.icf-one #qs .qi.icf{background:none;box-shadow:none;margin:18px 0 0!important}body.icf-one #qs .qi.icf :is(.qt,.opt,.gap,.chip){font-size:var(--ic1)!important;line-height:1.45}body.icf-one #qs .qi.icf .qn{font-size:calc(var(--ic1)*.8);min-width:1.9em;height:1.7em}' +
    'body.icf-one #qs .qi.icf .opts:is(.two,.four){grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}body.icf-one .icpop.icf-p{box-sizing:border-box}body.icf-one .icpop.icf-p,body.icf-one .icpop.icf-p :is(p,div,span,li,b){font-size:var(--fs)!important;line-height:1.5}body.icf-one #qs .qi.icf:not(.nostem) .opts{margin-left:var(--ic1l)}body.icf-one #qs .qi.icf .opt{padding:.45em .7em}body.icf-one #qs .qi.icf .opt b{width:1.1em}body.icf-one #qs .qi.icf :is(.ex,.icx){font-size:calc(var(--fs) + 2px)!important}' +
    /* 1 câu (Bảo chốt 26/12/2026): số câu gạch dưới vàng ở góc trên, dưới là lời dẫn nhỏ xám, đề đậm, đáp án ngay dưới đề; lề dưới (--icb) chừa cho giải thích.
       icf-p1: câu chỉ có một số câu; nút Check, Students lên cùng hàng với số câu */
    'body.icf-one #main #qs{padding-top:16px!important;padding-bottom:0!important}body.icf-one #qs .grp{position:relative;display:flex!important;flex-direction:column;box-sizing:border-box;min-height:var(--ich,0);padding-bottom:var(--icb,0px)!important}body.icf-one #qs .grp>:not(.items){flex:none}body.icf-one #qs .grp:has(.icf-p1){padding-top:48px!important}' +
    'body.icf-one #qs .grp>.gh{margin:0 0 8px!important;padding:0!important;border:0!important}body.icf-one #qs .grp>:is(.gh,.gl),body.icf-one #qs .grp>:is(.gh,.gl) *{font-size:max(14px,calc(var(--fs)*.72))!important;line-height:1.45;color:#6B7280!important}body.icf-one #qs .grp>.gl{margin:0 0 8px!important}' +
    'body.icf-one #qs .items{flex:1;display:flex;flex-direction:column}body.icf-one #qs .items>.qi.icf{flex:1;display:flex;flex-direction:column;margin:0!important}body.icf-one #qs .qi.icf>.qt{flex:none}body.icf-one #qs .qi.icf.icf>.opts{flex:none;margin:0!important}body.icf-one #qs .qi.icf.icf>.qt+.opts{border-top:16px solid transparent}' +
    'body.icf-one #qs .qi.icf.icf-p1,body.icf-one #qs .qi.icf.icf-p1>.qt.qt{position:static!important}body.icf-one #qs .qi.icf.icf-p1>.qt.qt.qt{padding:0!important}body.icf-one #qs .qi.icf.icf-p1 .qn.qn{position:absolute!important;left:0;top:0;width:auto;min-width:0;height:34px;padding:0;margin:0!important;border-radius:0;background:none;color:#16181D;border-bottom:3px solid #E0AE3E;font-size:18px;font-weight:700;display:inline-flex!important;align-items:center}body.icf-one #qs .qi.icf.icf-p1 .qn::before{content:"Question";margin-right:.35em}body.icf-one #qs .qi.icf.icf-p1 .icpr{position:absolute!important;top:4px!important;right:0!important;left:auto!important;margin:0!important}' +
    'body.icf-one #qs .qi.icf>.qt,body.icf-one #qs .qi.icf>.qt>span:not(.qn,.icpr,.gw){font-weight:700;font-size:calc(var(--ic1)*1.08)!important;line-height:1.4}body.icf-one #qs .qi.icf>.qt :is(b,strong){color:#97390A}body.icf-one #qs .qi.icf>.qt .gap{font-weight:600}' +
    'body.icf-one #qs .gh .rng{display:none}body.icf-one #qs .qi.icf.icf-p1 :not(.icpr)>.icc{position:absolute!important;top:0!important;right:0!important;left:auto!important;margin:0!important;transform:none!important}body.icf-one .icpop.icf-p>.icn{display:none}' +
    /* 1 câu có bài đọc: bài ngắn tự to lên (--icp do fit() tính), câu hỏi đi theo cỡ bài đọc */
    'body.icf-one:not(.nopass,.icf-bank) #passage{--fs:var(--icp)}' +
    /* chuyển câu */
    '.icf-nav{display:flex;position:fixed;right:0;padding:0 12px;background:#fff;z-index:41;gap:6px;align-items:center}.icf-nav button{width:36px;height:36px;border:0;border-radius:50%;background:#EEF0F3;color:#111;font:600 20px/1 Be Vietnam Pro,system-ui,sans-serif;cursor:pointer}.icf-nav .icf-m{width:auto;border-radius:999px;padding:0 14px;font-size:14px;white-space:nowrap}.icf-nav button:hover{background:#16181D;color:#fff}.icf-nav button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}#tiles{padding-right:var(--icf-nw,204px)!important;scroll-padding-right:var(--icf-nw,204px)}body:not(.many) #tiles{flex-wrap:nowrap!important}body:not(.many) #tiles .tg{flex:0 1 auto!important}body.icf-1c .qi.icf .opts{grid-template-columns:minmax(0,1fr)!important}body.icf-sm #tiles .tg{gap:2px!important;margin:0 2px!important;padding:4px 3px!important}body #tiles#tiles{justify-content:flex-start!important}body #tiles#tiles::before,body #tiles#tiles::after{display:none}body #tiles#tiles .tg{flex:var(--icn,1) 1 auto!important;justify-content:space-around!important}body.many #tiles#tiles .tg.cur,body.icf-cr #tiles#tiles .tg.cur{flex:1 0 auto!important}body.icf-cr #tiles .tg:not(.cur){display:none!important}body:not(.many) #tiles .tile{flex:0 1 auto!important;width:30px!important;min-width:0!important;padding:0!important}' +
    /* từ bấm được, câu cần chữa, đồng hồ */
    '#passage .icf-k{cursor:pointer;user-select:none}#passage .icf-k:hover{border-color:#16181D;background:#fff}#passage .icf-k:focus-visible{outline:2px solid #C9922B;outline-offset:2px}' +
    '.icf-nav [hidden]{display:none!important}' +
    '.icf-nav .icf-t{display:grid;place-items:center}.icf-tn{position:absolute;right:12px;bottom:44px;display:flex;flex-direction:column;background:#fff;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:6px}.icf-nav .icf-tn button{width:auto;height:40px;border-radius:6px;background:none;padding:0 18px;font-size:15px;text-align:left;white-space:nowrap}.icf-nav .icf-tn button:hover{background:#EEF0F3;color:#111}' +
    '.icf-tm{position:fixed;z-index:42;display:flex;align-items:center;gap:14px;background:#fff;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:10px 12px 10px 22px;font-family:Be Vietnam Pro,system-ui,sans-serif;color:#111;overflow:hidden}.icf-tm b{font-size:44px;line-height:1.1;font-variant-numeric:tabular-nums}.icf-tm.end b{font-size:28px}.icf-tm.low b,.icf-tm.end b{color:#A8430A}.icf-tm button{height:36px;min-width:36px;border:0;border-radius:999px;background:#EEF0F3;color:#111;font:600 16px/1 Be Vietnam Pro,system-ui,sans-serif;cursor:pointer}.icf-tm .ck{background:#16181D;color:#fff;padding:0 18px}.icf-tm button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}.icf-tm i{position:absolute;left:0;bottom:0;height:4px;width:100%;background:#E5C16B;transform-origin:left}' +
    /* khung In-class phủ đúng cột bài đọc; phần không có bài đọc thì vẫn ở bên phải như cũ */
    'body.np-open:not(.nopass,.icf-bank) #main{margin-right:0!important}body:not(.nopass,.icf-bank) #np{left:0;right:auto;width:var(--icf-pw,50vw);border-left:0;border-right:1.5px solid #111}}' +
    '@media(max-width:1023px){.icf-tm{display:none!important}}@media(prefers-reduced-motion:reduce){#qs .qi{transition:none}}';
  document.head.appendChild(css);

  var num = function (e) { return parseInt(e.textContent, 10) || 0; }, tiles = function () { return all('#tiles .tile'); };
  function item(n) { var r = null; if (n) all('#qs .qn').some(function (q) { var z = q.classList.contains('wide') && parseInt(q.textContent.split('–')[1], 10); if (num(q) !== n && !(z && n > num(q) && n <= z)) return false; r = q.closest('.qi'); return !!r; }); return r; }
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
  /* 1 câu có bài đọc (Bảo chốt 26/12/2026): bài ngắn to lên cho vừa khung, tối đa 1,25 lần; câu hỏi, đáp án to hơn bài đọc 15%, nhỏ lại một chút (không dưới chữ bài đọc) nếu nhờ vậy bớt đáp án rớt hàng.
     Không có bài đọc: chữ gấp rưỡi cỡ chung; câu dài thì nhỏ dần cho vừa khung, không nhỏ hơn chữ bài đọc. Nội dung nằm giữa khung theo chiều dọc, dài quá thì bắt đầu từ trên.
     Chỉ tính lại khi đổi câu, đổi cỡ: bấm Check hiện giải thích thì câu hỏi đứng yên. */
  var was = '';
  /* chữ đáp án chạm hoặc tràn mép ô */
  function tight(g) {
    return all('.qi.icf .opt').some(function (o) { var r = document.createRange(); r.selectNodeContents(o); return r.getBoundingClientRect().right > o.getBoundingClientRect().right - parseFloat(getComputedStyle(o).paddingRight) + 1; }) || g.scrollWidth > g.clientWidth + 1;
  }
  /* số đáp án phải xuống hàng */
  function wraps() {
    return all('.qi.icf .opt').filter(function (o) { var r = document.createRange(), s = getComputedStyle(o); r.selectNodeContents(o); return r.getBoundingClientRect().height > parseFloat(s.lineHeight) * 1.6; }).length;
  }
  function fit() {
    var b = $('#qs'), g = b && b.querySelector('.grp:has(.qi.icf)'); if (!g || !document.body.classList.contains('icf-one')) { was = ''; return; }
    var f = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 18, k = [foc, f, b.clientWidth, b.clientHeight].join(), z = Math.round(f * 1.5), S = $('#passage'), C = document.body.classList, ps = S && S.offsetWidth && !C.contains('nopass') && !C.contains('icf-bank'), p = f, n, w, H = b.clientHeight - 16, R = 0; if (k === was) return; was = k; document.body.classList.remove('icf-1c');
    var set = function (n, v) { root.style.setProperty(n, v + 'px'); }, free = function () { return H - g.offsetHeight; }; set('--ich', 0); set('--icb', 0);
    if (ps) {
      var c = p = auto(); for (set('--icp', p); p + 1 <= c * 1.25; p++) { set('--icp', p + 1); if (S.scrollHeight > S.clientHeight + 1) break; }
      p += f - c; set('--icp', p); /* A+, A− luôn đổi đúng số bậc đã bấm, kể cả khi bài đã tự to lên */
      z = Math.round(p * 1.15); set('--ic1', z); w = wraps(); for (n = z - 1; w && n >= p; n--) { set('--ic1', n); if (wraps() < w) { w = wraps(); z = n; } }
    }
    /* chỗ cho giải thích: chữ còn to thì chừa 30% khung, chữ đã nhỏ thì ít nhất 150px; câu quá dài mới bỏ phần chừa */
    for (; ; z -= 1) { set('--ic1', z); R = Math.max(150, z > f * 1.2 ? Math.round(H * 0.3) : 0); if (free() >= R && !tight(g) || z <= f) break; }
    if (tight(g)) document.body.classList.add('icf-1c'); /* nhỏ hết cỡ mà chữ vẫn chạm mép ô: đáp án xếp một cột */
    set('--icb', Math.max(12, Math.min(R, free()))); set('--ich', H); b.scrollTop = 0;
  }
  /* 1 câu: hộp kết quả sau Check nằm sát lề dưới, rộng bằng cột câu hỏi, không che đáp án nào. Thiếu chỗ thì đặt ở cuối cột bài đọc;
     phần không có bài đọc thì chừa thêm chỗ ở dưới rồi cuộn câu lên */
  var hush = 0; window.addEventListener('scroll', function (e) { if (Date.now() < hush && e.target === $('#qs')) e.stopImmediatePropagation(); }, true); /* trang đóng hộp kết quả khi cuộn: lần cuộn do chính under() thì bỏ qua */
  function under(p) {
    var q = item(foc), o = q && (q.querySelector('.opts') || q.querySelector('.qt') || q), f = $('#tiles'), b = $('#qs'); if (!o || !document.body.classList.contains('icf-one')) { if (p.classList.contains('icf-p')) { p.classList.remove('icf-p'); p.style.bottom = p.style.width = p.style.maxHeight = ''; } return; }
    var bot = f ? f.getBoundingClientRect().top : innerHeight, g = q.closest('.grp').getBoundingClientRect(), room = function () { return bot - o.getBoundingClientRect().bottom - 24; };
    function at(l, w, h) { p.classList.add('icf-p'); p.style.left = l + 'px'; p.style.width = w + 'px'; p.style.top = 'auto'; p.style.bottom = innerHeight - bot + 12 + 'px'; p.style.maxHeight = h + 'px'; }
    if (room() < 130) {
      var s = $('#passage'), w = s && s.getBoundingClientRect(); if (w && w.width >= 240 && !document.body.classList.contains('icf-bank')) { at(w.left + 16, w.width - 32, w.height / 2); return; }
      root.style.setProperty('--icb', '220px'); hush = Date.now() + 200; b.scrollTop = b.scrollHeight;
    }
    at(g.left, g.width, Math.max(70, room()));
  }
  new MutationObserver(function (L) { L.forEach(function (m) { [].forEach.call(m.addedNodes, function (e) { if (e.classList && e.classList.contains('icpop')) under(e); }); }); }).observe(document.documentElement, { childList: true, subtree: true });
  /* từ gợi ý ngay cạnh chỗ trống: "(protection)"; bỏ qua "(n)", năm, lời dặn "(Use ...)" */
  var HINT = /^[A-Za-z][A-Za-z'’ ,\/-]{1,40}$/, NOT = /^(use|using|n|v|adj|adv|noun|verb|es)\b/i;
  function hint(box, end) {
    if (!box || box.querySelector('.icf-h')) return ''; var m = (end ? /(?:^|\s)\(([^()]+)\)\s*$/ : /^\s*\(([^()]+)\)/).exec(box.textContent), h = m && m[1].trim(); if (!h || !HINT.test(h) || NOT.test(h) || h.split(/\s+/).length > 4) return '';
    var w = document.createTreeWalker(box, 4), t, k = '(' + m[1] + ')', hit = null; while ((t = w.nextNode())) if (t.data.indexOf(k) >= 0) { hit = t; if (!end) break; } if (!hit) return '';
    t = hit.splitText(end ? hit.data.lastIndexOf(k) : hit.data.indexOf(k)); t.splitText(k.length); var s = document.createElement('span'); s.className = 'icf-h'; t.replaceWith(s); s.appendChild(t); return h;
  }
  /* câu viết lại: chữ mở đầu ("→ She") vào chung dòng với ô viết. Chỉ dời thẻ, thứ tự chữ giữ nguyên */
  function line(gw, a, z) {
    var br = [].slice.call(a.querySelectorAll('br')).pop(), s = a.textContent, r = document.createRange(), t, i; if (!/^[\s.…?!]*$/.test(z ? z.textContent : '')) return;
    r.selectNodeContents(a); if (br) r.setStartAfter(br); else if ((i = s.lastIndexOf('→')) >= 0) { t = document.createTreeWalker(a, 4); while (t.nextNode()) if (t.currentNode.data.lastIndexOf('→') >= 0) r.setStart(t.currentNode, t.currentNode.data.lastIndexOf('→')); } else if (s.trim().length > 25 && /[.?!:)”"]\s*$/.test(s)) r.collapse(false); else return;
    if (r.toString().length > 60) return; var w = document.createElement('div'), b = document.createElement('span'); w.className = 'icf-w'; b.className = 'icf-s'; b.appendChild(r.extractContents()); w.appendChild(b); a.after(w); w.appendChild(gw); if (z) w.appendChild(z);
  }
  function dress() {
    var big = false; all('#qs .qn').forEach(function (q) { if (num(q) > 99) big = true; }); $('#qs').classList.toggle('icf-3', big);
    all('#qs .qi').forEach(function (q) { var o = q.querySelector(':scope>.opts'), s = o && q.querySelector(':scope>.qt>span:not(.qn,.icpr)'); q.classList.toggle('icf-p1', q.querySelectorAll('.qn').length === 1); q.classList.toggle('icf-b', !!s && /^(Blank \(\d+\))?$/.test(s.textContent.trim())); });
    all('#qs .gw:not(.icf-d)').forEach(function (gw) {
      var g = gw.querySelector('.gap:not(.big)'), qt = gw.closest('.qt'); if (!g || !qt || qt.querySelectorAll('.gap').length > 1) return; gw.classList.add('icf-d');
      var old = qt.querySelector('.wstem'), a = old || gw.previousElementSibling, z = old ? null : gw.nextElementSibling; if (!a || a.matches('.qn')) return; if (/^Blank \(\d+\)\s*$/.test(a.textContent)) { a.classList.add('icf-x'); return; } if (z && z.matches('.icpr')) z = null;
      var h = !old && hint(z, false) || (old && qt.querySelector('.wpre') ? '' : hint(a, true)); if (h) g.placeholder = h; if (!old) line(gw, a, z);
    });
  }
  /* khung từ cho sẵn: mọi dòng của "bài đọc" chỉ là một từ, cụm ngắn. Từ đứng đầu một bài đọc thật thì gom thành hàng, vẫn chia đôi */
  function bank() {
    var P = all('#passage .para'), n = 0, few = function (p) { var s = ((p.querySelector('.pt') || p).textContent || '').trim(); return s.length > 0 && s.length <= 32 && s.split(/\s+/).length <= 4 && !/[.?!,:_]|\(\d+\)/.test(s); };
    while (n < P.length && few(P[n])) n++; var on = n >= 3 && !!$('#qs .gap') && (n === P.length || /\(\d+\)\s*[_.…]/.test($('#passage').textContent));
    P.forEach(function (p, i) { var y = on && i < n; p.classList.toggle('icf-k', y); if (y && MQ.matches) { p.tabIndex = 0; p.setAttribute('role', 'button'); } }); document.body.classList.toggle('icf-bank', on && n === P.length && MQ.matches);
  }
  /* bấm từ trong khung: điền vào ô của câu đang chữa, bấm lại từ đó thì gỡ ra; chưa chọn câu nào thì vào ô trống đầu tiên */
  var word = function (k) { return k.querySelector('.pt').textContent.trim().replace(/\s*[x×]\s*\d+$/i, ''); }, same = function (a, b) { return a.trim().toLowerCase() === b.trim().toLowerCase(); };
  function pick(k) {
    var w = word(k), G = all('#qs .gap'), q = item(foc), g = q && q.querySelector('.gap') || G.filter(function (x) { return same(x.value, w); })[0] || G.filter(function (x) { return !x.value; })[0]; if (!g || g.disabled) return;
    g.value = same(g.value, w) ? '' : w; g.dispatchEvent(new Event('input', { bubbles: true })); if (!q) { var b = g.closest('.qi').querySelector('.qn'); if (b) set(num(b)); }
  }
  /* chặn cả chuỗi bấm chuột để trang không tô highlight, không tra từ ở khung từ */
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchstart', 'touchend', 'dblclick', 'click'].forEach(function (t) { document.addEventListener(t, function (e) {
    var k = MQ.matches && e.target.closest && e.target.closest('#passage .icf-k'); if (!k) return; e.stopImmediatePropagation(); if (t === 'mousedown') e.preventDefault(); if (t === 'click') pick(k);
  }, true); });
  /* từ đã điền thì gạch mờ trong khung từ */
  function used() {
    var K = all('#passage .icf-k'); if (!K.length) return; var V = all('#qs .gap').map(function (g) { return g.value.trim().toLowerCase(); });
    K.forEach(function (k) { k.classList.toggle('icf-u', V.indexOf(word(k).toLowerCase()) >= 0); });
  }
  /* ô điền: rộng bằng chữ đã gõ (tính theo em nên đổi cỡ chữ vẫn vừa); ô trống luôn bằng nhau để không lộ độ dài đáp án; dài hơn một dòng thì chữ trong ô nhỏ lại */
  var cx = document.createElement('canvas').getContext('2d');
  function grow(g) {
    if (!MQ.matches) return; g.style.removeProperty('font-size');
    var line = g.closest('.icf-w,.wline'), qt = g.closest('.qt'); if (qt) qt.classList.toggle('icf-e', !g.value); used();
    var c = getComputedStyle(g), z = parseFloat(c.fontSize), box = line ? g : g.closest('.qt,td') || g.parentNode, b = getComputedStyle(box), av = box.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight) - 8; if (!z || av < 40) return;
    var wide = function (k) { cx.font = c.fontWeight + ' ' + k + 'px ' + c.fontFamily; return cx.measureText(g.value || g.placeholder).width; }, k = z, w = wide(k);
    if (line) { line.classList.remove('icf-l'); av = g.clientWidth - 4; if (w + 12 > av * 1.3) { line.classList.add('icf-l'); av = g.clientWidth - 4; } } /* câu trả lời dài: ô xuống nguyên một dòng riêng dưới chữ mở đầu */
    while (w + 12 > av && k > (line ? 13 : 14)) w = wide(k -= 1); /* đo lại ở từng cỡ vì chữ không co đều */
    if (k < z) g.style.setProperty('font-size', (z = k) + 'px', 'important');
    g.style.setProperty('--icg', Math.max(3.4, Math.ceil((w + 12) / z * 100) / 100) + 'em');
  }
  function growAll() { all('#qs .gap:not(.big)').forEach(grow); }
  document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('#qs .gap:not(.big)')) grow(e.target); });
  function paint() {
    dress(); bank();
    var q = item(foc);
    if (!q && one && MQ.matches) { var a = $('#qs .qi .qn'); if (a) { foc = num(a); q = item(foc); } } /* 1 câu: phần nào cũng mở sẵn câu đầu */
    all('#qs .qi.icf').forEach(function (e) { if (e !== q) e.classList.remove('icf'); }); if (q) q.classList.add('icf');
    document.body.classList.toggle('icf-on', !!q); document.body.classList.toggle('icf-one', !!q && one && MQ.matches); fit(); growAll();
    if (mode) { mode.textContent = one ? 'Danh sách' : '1 câu'; mode.title = one ? 'Hiện cả phần (Esc)' : 'Chỉ hiện câu đang chữa'; }
    tiles().forEach(function (t) { t.classList.toggle('icf', !!q && num(t) === foc); });
    all('#tiles .tg').forEach(function (g) { g.style.setProperty('--icn', g.querySelectorAll('.tile').length || 1); }); /* dãy số câu trải đều hết bề ngang, phần nhiều câu thì rộng hơn (Bảo chốt 26/12/2026) */
    if (window.CSS && CSS.highlights && window.Highlight) { var r = q && MQ.matches && blank(foc); if (r) CSS.highlights.set('icfoc', new Highlight(r)); else CSS.highlights.delete('icfoc'); }
    if (tm) clock(); var p = $('.icpop'); if (p && q && MQ.matches) under(p); /* inclass-here.js vừa dời hộp về cạnh nút Check */ return q;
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
    var here = i < 0 ? null : item(foc); while (here && T[i + d] && item(num(T[i + d])) === here) i += d; /* câu chọn nhiều đáp án chiếm nhiều số */
    var t = i < 0 ? cur || T[0] : T[i + d]; if (!t) return; var n = num(t);
    if (!item(n)) t.click(); /* sang phần khác: để trang tự đổi phần */
    set(n, true);
  }

  function go(n) { var t = tiles().filter(function (x) { return num(x) === n; })[0]; if (!t) return; if (!item(n)) t.click(); set(n, true); }
  /* đồng hồ: tm = {e: lúc hết giờ, d: số giây, q: câu}. Đi theo Room; ở 1 câu thì đổi câu là tắt, bấm Check là tắt */
  var tm = null, tb = null, tt = 0;
  function timer(d) { tm = d ? { e: Date.now() + d * 1000, d: d, q: foc } : null; clock(); }
  function clock() {
    if (tm && (one && MQ.matches && tm.q !== foc || Date.now() - tm.e > 300000)) tm = null;
    if (!tm) { clearInterval(tt); tt = 0; if (tb) tb.remove(); tb = null; return; }
    if (!tb) {
      tb = document.createElement('div'); tb.className = 'icf-tm'; tb.setAttribute('role', 'timer'); tb.innerHTML = '<b></b><button type="button" class="ck" hidden>Check</button><button type="button" class="x" title="Tắt đồng hồ" aria-label="Tắt đồng hồ">×</button><i></i>';
      tb.querySelector('.x').onclick = function () { timer(0); }; tb.querySelector('.ck').onclick = function () { var q = item(foc), c = q && q.querySelector('.icc'); timer(0); if (c) c.click(); }; document.body.appendChild(tb);
    }
    if (!tt) tt = setInterval(clock, 200);
    var ms = Math.min(tm.d * 1000, tm.e - Date.now()), s = Math.max(0, Math.ceil(ms / 1000)), t = s ? Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) : 'Hết giờ', b = tb.firstChild, q = $('#qs').getBoundingClientRect(), f = $('#tiles').getBoundingClientRect();
    if (b.textContent !== t) b.textContent = t; tb.classList.toggle('low', s > 0 && s <= 10); tb.classList.toggle('end', !s); tb.querySelector('.ck').hidden = !!s || !item(foc); tb.lastChild.style.transform = 'scaleX(' + Math.max(0, ms / tm.d / 1000) + ')';
    tb.style.right = Math.max(16, innerWidth - q.right + 56) + 'px'; tb.style.bottom = innerHeight - f.top + 16 + 'px';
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
  document.addEventListener('click', function (e) { if (e.isTrusted && e.target.closest && e.target.closest('.icc')) { if (tm) timer(0); } var o = $('.icf-tn'); if (o && !(e.target.closest && e.target.closest('.icf-tn,.icf-t'))) o.hidden = true; }, true);
  document.addEventListener('keydown', function (e) {
    var k = MQ.matches && e.target.closest && e.target.closest('#passage .icf-k'), o = $('.icf-tn'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(k); return; }
    if (e.key === 'Escape' && o && !o.hidden) { o.hidden = true; $('.icf-t').focus(); return; }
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
    var f = $('#tiles'), p = $('#passage'), hd = $('#hd'), tl = hd && hd.querySelector('.tools'), bd = hd && hd.querySelector('.brand');
    if (tl && bd) { hd.classList.remove('icf-hd'); if (tl.getBoundingClientRect().top > bd.getBoundingClientRect().bottom - 4) hd.classList.add('icf-hd'); }
    if (nav && f) { nav.style.bottom = Math.max(4, (f.offsetHeight - 36) / 2) + 'px'; 
      /* đề nhiều câu mà chật chỗ: thu khoảng cách và chữ trên nút trước, vẫn chật thì chỉ hiện số câu của phần đang mở */
      var C = document.body.classList, w = function () { root.style.setProperty('--icf-nw', nav.offsetWidth + 6 + 'px'); return tiles().some(function (t) { return t.offsetWidth && t.offsetWidth < 24; }); }; C.remove('icf-sm', 'icf-cr');
      if (nav.offsetWidth && w()) { C.add('icf-sm'); if (w()) C.add('icf-cr'); } }
    if (p && p.offsetWidth) root.style.setProperty('--icf-pw', p.offsetWidth + 'px'); fit(); growAll();
  }
  function start() {
    var m = $('#main'), f = $('#tiles'); if (!m || !f) return;
    nav = document.createElement('div'); nav.className = 'icf-nav';
    [[-1, '‹', 'Câu trước'], [1, '›', 'Câu sau']].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.title = x[2] + (x[0] < 0 ? ' (phím ←)' : ' (phím →)'); b.setAttribute('aria-label', x[2]); b.onclick = function () { step(x[0]); }; nav.appendChild(b); });
    mode = document.createElement('button'); mode.type = 'button'; mode.className = 'icf-m'; mode.onclick = function () { setOne(!one); }; nav.insertBefore(mode, nav.firstChild); try { one = localStorage.getItem('gb_ic1') !== '0'; } catch (e) { /* bị chặn */ }
    var tg = document.createElement('button'), tn = document.createElement('div'); tg.type = 'button'; tg.className = 'icf-t'; tg.title = 'Đồng hồ đếm ngược'; tg.setAttribute('aria-label', tg.title); tg.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/></svg>'; tg.onclick = function () { tn.hidden = !tn.hidden; };
    tn.className = 'icf-tn'; tn.hidden = true; [[30, '30 giây'], [60, '1 phút']].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.onclick = function () { tn.hidden = true; timer(x[0]); }; tn.appendChild(b); });
    nav.insertBefore(tg, nav.firstChild); nav.appendChild(tn);
    document.body.appendChild(nav);
    var j = 0, mo = new MutationObserver(function () { cancelAnimationFrame(j); j = requestAnimationFrame(paint); }); [m, f].forEach(function (e) { mo.observe(e, { childList: true, subtree: true }); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { requestAnimationFrame(place); }); ro.observe(f); if ($('#passage')) ro.observe($('#passage')); }
    addEventListener('resize', function () { size(); place(); }); MQ.addEventListener('change', paint);
    size(); place(); paint();
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });

  /* Room: gửi kèm câu đang chữa; máy đang mở bản cũ không gửi foc thì giữ nguyên */
  var R = window.GBRoom; if (R) { var mount = R.mount; R.mount = function (D, a) {
    var get = a.get, apply = a.apply; a.get = function () { var s = get(); s.foc = foc; s.one = one; s.tm = tm || 0; return s; };
    a.apply = function (s) { apply(s); var m = s.one !== undefined && s.one !== one; if (m) one = s.one; if (s.tm !== undefined && JSON.stringify(s.tm || 0) !== JSON.stringify(tm || 0)) { tm = s.tm || null; if (!tm) clock(); } if (s.foc !== undefined && s.foc !== foc) { foc = s.foc; show(m); } else if (m) show(true); else paint(); };
    return mount(D, a);
  }; }
  window.GBFocus = { get: function () { return foc; }, set: set, step: step, one: setOne, timer: timer };
})();
