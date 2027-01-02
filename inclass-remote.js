/* In-class trên điện thoại là remote của giáo viên (Bảo yêu cầu 26/12/2026): mỗi lần một câu, hiện sẵn đáp án đúng, từng đáp án có em nào chọn kèm tên, em nào chưa làm.
   Chuyển câu, Check, Dẫn chứng ở đây thì laptop, TV đang mở cùng bài đổi theo (qua inclass-room.js), và ngược lại. Đáp án chỉ vẽ trên điện thoại, không gửi vào Room.
   Trang In-class cho dữ liệu qua window.GBIC (khai báo ngay trước GBRoom.mount). Nạp sau inclass-room.js, trước lúc trang chạy boot(). Nút ⋯ có danh sách học sinh và lối về lại trang đầy đủ.
   Không ghi gì vào trang đề. Sửa thì tăng ?v= ở mọi In-class gọi file này. */
(function () {
  'use strict';
  var MQ = matchMedia('(max-width:640px),(max-height:480px) and (pointer:coarse)'), box = null, off = false, sheet = false, sig = '', cur = 0, lock = null, part = {}, held = 0, ht = 0, shown = 0, rd = '', card = false, sayT = 0, ta = null, tn = 0, tk = 0, rt = 0;
  var css = document.createElement('style'); css.id = 'icremote';
  css.textContent = '.gbw[data-w] .gbu{font-size:0}.gbw[data-w]:after{content:attr(data-w);font-weight:700;color:#1B1D22;background:#FBF0CF;border-bottom:2px solid #C9922B;border-radius:3px;padding:0 4px;-webkit-box-decoration-break:clone;box-decoration-break:clone}.gbw[data-c=ok]:after{color:#1F6B3F;background:#e3f3e6;border-color:#2e7d4f}.gbw[data-c=no]:after{color:#b42b2b;background:#fbe6e6;border-color:#b42b2b}#gbr{display:none}body.gbr-on{overflow:hidden!important}body.gbr-on:not(.gbr-rd)>:not(#gbr):not(.ov):not(script):not(style):not(audio){display:none!important}body.gbr-on #gbr{display:flex}' +
    '#gbr{position:fixed;inset:0;z-index:900;flex-direction:column;background:#F3F2EF;color:#111;font:400 16px/1.45 Be Vietnam Pro,system-ui,-apple-system,sans-serif;text-align:left;-webkit-text-size-adjust:100%}' +
    '#gbr *{box-sizing:border-box}#gbr button{font:inherit;color:inherit;border:0;background:none;margin:0;padding:0;min-height:0;min-width:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#gbr button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}' +
    '#gbr .r-hd{flex:none;display:flex;align-items:center;gap:8px;background:#111;color:#fff;padding:calc(6px + env(safe-area-inset-top)) 12px 6px}#gbr .r-hd b{flex:1;min-width:0;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#gbr .r-hd i{flex:none;width:10px;height:10px;border-radius:50%;background:#8b9099}#gbr .r-hd i.r-ok{background:#5CC489}#gbr .r-hd button{flex:none;height:40px;padding:0 12px;border-radius:999px;background:#2B2D33;color:#fff;font-size:14px;font-weight:600}#gbr .r-hd button[aria-expanded=true]{background:#fff;color:#111}' +
    /* dưới cùng: các phần, lưới số câu của phần đang chữa, rồi tới ‹ Check › */
    '#gbr .r-pt{flex:none;display:flex;background:#fff;border-top:1px solid #E6E4DF;overflow-x:auto;scrollbar-width:none;padding:0 6px}#gbr .r-pt button{flex:none;height:44px;padding:0 10px;font-size:15px;color:#5F6B7A;white-space:nowrap;border-bottom:3px solid transparent}#gbr .r-pt button[aria-current=true]{color:#111;font-weight:700;border-color:#E0AE3E}#gbr .r-pt:empty{display:none}' +
    '#gbr .r-ns{display:flex;flex-direction:column;gap:4px;background:#fff;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;padding:6px}#gbr .r-ns button{flex:none;width:100%;height:44px;border-radius:10px;background:#F1F0EC;font-size:15px;font-weight:600}#gbr .r-ns .r-hot{background:#FBE3D3;color:#97390A}#gbr .r-ns .r-ck{background:#DDF0E4;color:#1D6B3F}#gbr .r-ns button[aria-current=true]{background:#111;color:#fff}' +
    '#gbr.r-ly.r-ly.r-ly.r-ly{display:flex}#gbr.r-ly.r-ly.r-ly .r-ft,#gbr.r-ly.r-ly.r-ly .r-ns{display:none}#gbr.r-ly.r-ly.r-ly .r-pt{display:flex;padding-bottom:env(safe-area-inset-bottom)}#gbr.r-see :is(.r-qh,.r-pt,.r-ns),#gbr.r-pick :is(.r-qh,.r-pt,.r-ns,.r-ft),#gbr:has(textarea:focus) .r-pt{display:none}' +
    /* số câu là một cột ở lề phải, cạnh câu hỏi và đáp án; ‹ Check › giữ ở cạnh dưới cho vừa tầm ngón cái (Bảo yêu cầu 01/01/2027) */
    'body.gbr-on #gbr:not(.r-see):not(.r-pick){display:grid;grid-template:"hd hd" auto "au au" auto "qh ns" auto "in ns" auto "bd ns" minmax(0,1fr) "pt pt" auto "ft ft" auto/minmax(0,1fr) 56px}#gbr .r-hd{grid-area:hd}#gbr .r-qh{grid-area:qh}#gbr .r-in{grid-area:in}#gbr .r-bd{grid-area:bd}#gbr .r-pt{grid-area:pt}#gbr .r-ft{grid-area:ft;border-top:1px solid #E6E4DF}#gbr .r-pt:not(:empty)+.r-ns+.r-ft{border-top:0}#gbr .r-ns{grid-area:ns;min-height:0;border-left:1px solid #E6E4DF}' +
    '#gbr .r-qh{flex:none;max-height:36vh;overflow-y:auto;overscroll-behavior:contain;background:#fff;padding:6px 14px 10px;border-bottom:1px solid #E6E4DF}' +
    '#gbr .r-bd{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:12px}#gbr .r-st{display:flex;align-items:center;gap:8px;min-height:36px;font-size:14px;color:#4F5A68}#gbr .r-st b{color:#111;font-size:16px}#gbr .r-st span{flex:1}#gbr .r-st button{height:36px;padding:0 14px;border-radius:999px;background:#FBE3D3;color:#97390A;font-weight:700}' +
    '#gbr .r-q{margin:2px 0 0;font-size:18px;overflow-wrap:anywhere}#gbr .r-key{display:flex;gap:10px;align-items:baseline;background:#DDF0E4;border-radius:10px;padding:10px 14px;margin-bottom:10px}#gbr .r-key span{flex:none;font-size:14px;color:#1D6B3F}#gbr .r-key b{font-size:20px;line-height:1.3;color:#14502E;overflow-wrap:anywhere}' +
    '#gbr .r-o{background:#fff;border-radius:10px;padding:10px 12px;margin-bottom:8px;border:2px solid transparent}#gbr .r-o.r-r{border-color:#2E8B57}#gbr .r-o .r-t{display:flex;gap:10px;align-items:flex-start}#gbr .r-o .r-l{flex:none;min-width:28px;height:28px;padding:0 6px;border-radius:14px;background:#F1F0EC;font-weight:700;font-size:15px;line-height:28px;text-align:center}#gbr .r-o.r-r .r-l{background:#2E8B57;color:#fff}#gbr .r-o .r-x{flex:1;min-width:0;padding-top:2px;overflow-wrap:anywhere}#gbr .r-o .r-c{flex:none;font-size:18px;font-weight:700;line-height:28px}#gbr .r-o .r-c.r-z{color:#767C86;font-weight:400}' +
    '#gbr .r-nm{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#gbr .r-nm span{font-size:14px;line-height:1.3;padding:4px 10px;border-radius:999px;background:#FBE3D3;color:#7E2F08}#gbr .r-o.r-r .r-nm span{background:#DDF0E4;color:#14502E}#gbr .r-nm small{font-size:14px;font-weight:400}#gbr .r-nm .r-off,#gbr .r-o.r-r .r-nm .r-off{background:none;color:#5F6B7A;box-shadow:inset 0 0 0 1px #CFCBC2}#gbr .r-no{margin:12px 2px 0;font-size:14px;color:#4F5A68}#gbr .r-lb{font-size:14px;color:#1D6B3F}#gbr .r-o .r-lb+.r-t .r-x{font-size:18px;font-weight:700}' +
    '#gbr .r-ex{margin-top:14px;padding:12px 14px;border-radius:10px;background:#fff;font-size:15px;overflow-wrap:anywhere}#gbr .r-ex b{display:block;font-size:14px;margin-bottom:2px}#gbr .r-wr{padding:10px 14px;border-radius:10px;background:#FBE3D3;color:#7E2F08;font-size:14px;margin-bottom:10px}' +
    '#gbr .r-ft{flex:none;display:flex;gap:8px;background:#fff;padding:8px 12px calc(8px + env(safe-area-inset-bottom))}#gbr .r-ft button{height:52px;border-radius:999px;background:#F1F0EC;font-size:16px;font-weight:600}#gbr .r-ft .r-ar{flex:none;width:72px;font-size:28px!important;line-height:1}#gbr .r-ft .r-ar:disabled{color:#A9ADB4;cursor:default}#gbr .r-ft .r-ck{flex:1;background:#111;color:#fff}#gbr .r-ft .r-ck.r-on{background:#DDF0E4;color:#14502E}#gbr .r-ft .r-ev{flex:1}#gbr .r-ft .r-ev[aria-pressed=true]{background:#F6DFA4}' +
    /* loa đọc từ ở phần Ngữ âm */
    '#gbr .r-sw{display:flex;gap:8px;align-items:stretch}#gbr .r-sw .r-o{flex:1;min-width:0}#gbr .r-sy{flex:none;width:52px;margin-bottom:8px;border-radius:10px;background:#F1F0EC}#gbr .r-sy::before{content:"";display:block;height:28px;background:#111;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23000\' stroke-width=\'1.8\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M3 9.5v5h3.5L12 19V5L6.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11\'/%3E%3C/svg%3E") center/24px no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23000\' stroke-width=\'1.8\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M3 9.5v5h3.5L12 19V5L6.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11\'/%3E%3C/svg%3E") center/24px no-repeat}#gbr .r-sy:active{background:#F6DFA4}' +
    /* thanh nghe: bấm ở điện thoại, máy tính phát (Bảo yêu cầu 02/01/2027) */
    '#gbr .r-au{grid-area:au;flex:none;display:none;align-items:center;gap:10px;height:56px;padding:0 12px;background:#fff;border-bottom:1px solid #E6E4DF}#gbr .r-au.r-on{display:flex}#gbr.r-pick .r-au{display:none}#gbr .r-au button{flex:none;height:44px;border-radius:999px;background:#F1F0EC;font-size:15px;font-weight:600}#gbr .r-au .r-pl{width:84px;background:#111;color:#fff}#gbr .r-au .r-bk{width:52px}#gbr .r-au input{flex:1;min-width:0;height:44px;margin:0;accent-color:#C9922B}#gbr .r-au span{flex:none;min-width:92px;text-align:right;font-size:14px;color:#4F5A68;white-space:nowrap;font-variant-numeric:tabular-nums}#gbr .r-au.r-w input{display:none}#gbr .r-au.r-w span{flex:1;text-align:left}' +
    '#gbr .r-pk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}#gbr .r-pk button{min-height:48px;padding:6px 12px;border-radius:24px;background:#fff;color:#4F5A68;font-size:15px;overflow-wrap:anywhere}#gbr .r-pk button[aria-pressed=true]{background:#111;color:#fff;font-weight:600}' +
    /* chọn, nhập đáp án */
    '#gbr .r-o{display:block;width:100%;text-align:left}#gbr .r-o .r-t,#gbr .r-o .r-nm{pointer-events:none}#gbr .r-o[aria-pressed=true]{background:#FBF0D9;border-color:#C9922B}#gbr .r-o.r-r[aria-pressed=true]{border-color:#2E8B57}#gbr .r-o .r-me{flex:none;font-size:13px;line-height:28px;color:#6B4A0A;font-weight:600}' +
    '#gbr :is(.r-q,.r-o){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#gbr mark.r-hl{background:#ffe14d;color:inherit;border-radius:3px}' +
    '#gbr .r-in{flex:none;display:none;background:#fff;padding:10px 12px;border-bottom:1px solid #E6E4DF}#gbr .r-in.r-on{display:flex;gap:8px;align-items:flex-start}#gbr .r-in textarea{flex:1;min-width:0;height:48px;max-height:120px;margin:0;padding:11px 14px;border:0;border-radius:10px;background:#F3F2EF;color:#111;font:400 16px/1.6 Be Vietnam Pro,system-ui,-apple-system,sans-serif;resize:none}#gbr .r-in textarea:focus{outline:3px solid #C9922B}#gbr .r-in button{flex:none;height:48px;padding:0 14px;border-radius:999px;background:#F1F0EC;font-size:15px;font-weight:600}' +
    /* bài đọc: chính khung bài đọc (hoặc khung câu hỏi) của trang, đặt vào giữa remote, nên tô, tra từ, cuộn chạy như ở trang đầy đủ và đi qua Room */
    'body.gbr-rd #app #main #qs{display:none!important}body.gbr-rd #app #main #passage{display:block!important;position:fixed!important;left:0!important;right:0!important;top:var(--r-t)!important;bottom:var(--r-b)!important;width:auto!important;height:auto!important;max-height:none!important;margin:0!important;padding:12px 16px 24px!important;overflow-y:auto!important;background:#fff;z-index:901!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}body.gbr-rd #fcard,body.gbr-rd #selb{z-index:905!important}body.gbr-rd #selb button{height:44px}body.gbr-rd #fcard .ib{min-width:44px;min-height:44px}' +
    '#gbr .r-sg{flex:none;display:none;align-items:center;gap:8px;min-height:52px;padding:4px 12px;background:#fff;border-bottom:1px solid #E6E4DF}#gbr.r-see .r-sg{display:flex}#gbr .r-sg span{flex:1;font-size:14px;line-height:1.3;color:#4F5A68}#gbr .r-sg button{flex:none;height:44px;padding:0 14px;border-radius:999px;background:#F1F0EC;font-size:15px;font-weight:600}#gbr .r-ft .r-mv{flex:1;display:flex;align-items:center;justify-content:center;gap:8px}#gbr .r-ft .r-mv+.r-ck{flex:1.2}#gbr .r-ft .r-mv[hidden]{display:none}#gbr .r-full{display:block;width:100%;height:52px;margin-top:20px;border-radius:999px;background:#fff;border:1px solid #D9D6CF;font-size:16px;font-weight:600}#gbr .r-hd .r-more{width:44px;padding:0;font-size:20px;line-height:1}' +
    '#gbr-b{display:none}@media(max-width:640px),(max-height:480px) and (pointer:coarse){body.gbr-off #gbr-b{display:block}}#gbr-b{position:fixed;right:10px;bottom:76px;z-index:890;height:44px;padding:0 18px;border:0;border-radius:999px;background:#111;color:#fff;font:600 15px Be Vietnam Pro,system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25);cursor:pointer}';
  document.head.appendChild(css);

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  /* chữ đề có thể có thẻ đậm, nghiêng: chỉ giữ các thẻ này, còn lại hiện như chữ thường */
  function rich(e, s) { e.innerHTML = String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/&lt;(\/?(?:b|i|u|em|strong|sub|sup)|br ?\/?)>/gi, '<$1>').replace(/&amp;(#?\w+;)/g, '&$1'); return e; }
  function plain(s) { return String(s || '').replace(/<br ?\/?>/gi, ' ').replace(/<[^>]+>/g, ''); }
  function A() { return window.GBIC; }
  /* trong giờ học chỉ có các phần đã chọn cho buổi (inclass.html gắn GBPhan), nên ‹ ›, Cần chữa, cột số câu không sang phần khác */
  function sel() { var P = window.GBPhan; return Array.isArray(P) && P.length ? P : null; }
  function nums() { var P = sel(), L = Object.keys(A().q).map(Number).sort(function (a, b) { return a - b; }), M = P ? L.filter(function (n) { return P.indexOf(A().q[n].pi) >= 0; }) : L; return M.length ? M : L; }
  function arr(k) { if (k && typeof k === 'object' && !Array.isArray(k)) k = k.a !== undefined ? k.a : k.answer; return (Array.isArray(k) ? k : k == null ? [] : [k]).map(String); }
  function why(k) { return k && typeof k === 'object' && !Array.isArray(k) ? k.e || k.explanation || '' : ''; }
  var GAP = ' ______ ';

  /* một câu, gộp hai kiểu dữ liệu (passages: Reading, TN, V-ACT, Global Success, TOEIC; parts: Listening) về cùng dạng:
     {s: chữ câu hỏi, o: [[chữ cái, nội dung]], qs: các số câu cùng nhóm chọn nhiều đáp án} */
  function item(n) {
    var a = A(), m = a.q[n], D = a.D, r = { s: '', o: [], qs: [n] };
    if (D.parts) {
      var b = D.parts[m.pi].blocks[m.bi], L = 'ABCDEFGH';
      if (b.kind === 'mcq') { r.s = b.stem; r.o = (b.opts || []).map(function (x, i) { return [L.charAt(i), x]; }); }
      else if (b.kind === 'match') { var it = b.items.filter(function (x) { return x[0] === n; })[0] || []; r.o = b.list || []; r.s = it[1] || b.gi; if (b.items.length > 1 && b.items.every(function (x) { return !x[1] || /\banswer$/i.test(x[1]); })) { r.qs = b.items.map(function (x) { return x[0]; }); r.s = b.gn && /\?/.test(b.gn) ? b.gn : b.gi; } }
      else {
        var c = null, head = ''; (b.items || []).forEach(function (x) { if (x.h) head = x.pre; if (x.q === n) c = x; });
        (b.rows || []).forEach(function (w) { w.forEach(function (x, i) { if (x && x.q === n) { c = x; head = (typeof w[0] === 'string' && i ? w[0] : (b.head || [])[i]) || ''; } }); });
        c = c || {}; r.s = (head ? head.replace(/:?\s*$/, ': ') : '') + (c.pre || '') + GAP + (c.post || '');
      }
      return r;
    }
    var g = m.g, i2 = m.it || [], P = D.passages[m.pi];
    if (g.kind === 'multi') { r.s = g.stem != null ? g.stem : (g.lines || []).join(' '); r.o = g.options || []; r.qs = []; for (var k = 0; k < g.n; k++) r.qs.push(g.firstq + k); return r; }
    r.s = String(i2[1] || ''); if (g.root && g.root[n]) r.s += ' <b>(' + String(g.root[n]).replace(/[&<>]/g, '') + ')</b>'; /* từ gốc ở bài Dạng của từ */
    if (g.kind === 'mcq') r.o = i2[2] || [];
    else if (g.kind === 'tfng') r.o = (g.tfng || D.tfng || []).map(function (x) { return [x, '']; });
    else if (g.kind === 'para') r.o = (g.letters || []).map(function (x) { var t = (g.lines || []).filter(function (l) { return new RegExp('^' + x + '\\s*[–-]').test(l); })[0]; return [x, t ? t.replace(/^\w+\s*[–-]\s*/, '') : '']; });
    else if (g.kind === 'head') r.o = g.bank || [];
    else if (g.kind === 'notes') (g.notes || []).forEach(function (x) { if (String(x.text).indexOf('{' + n + '}') > -1) r.s = x.text; });
    else if (g.kind === 'cells' && g.tbl) g.tbl.rows.forEach(function (w) { w.forEach(function (x, j) { if (String(x).indexOf('{' + n + '}') > -1) r.s = [w[0] !== x && w[0], (g.tbl.head || [])[j]].filter(Boolean).join(', ') + ': ' + x; }); });
    else if (g.kind === 'write' && i2[2]) r.s += '<br>→ ' + i2[2] + GAP;
    /* câu không có đề (Blank (3)): lấy đoạn chữ quanh chỗ trống trong bài đọc */
    if (/^(?:Blank)?\s*\(?\d*\)?$/i.test(r.s)) (P.paras || []).some(function (p, pk) {
      var t = plain(p[1]), at = t.search(new RegExp('\\(' + n + '\\)')); if (at < 0) return false;
      var a0 = Math.max(0, at - 110), z = Math.min(t.length, at + 130); if (a0) a0 = t.indexOf(' ', a0) + 1; if (z < t.length) z = t.lastIndexOf(' ', z);
      r.s = (a0 ? '… ' : '') + t.slice(a0, z) + (z < t.length ? ' …' : ''); r.pk = pk; return true;
    });
    r.s = r.s.replace(/\{(\d*)\}/g, function (x, q) { return q && +q !== n ? ' (' + q + ')______ ' : GAP; });
    return r;
  }
  /* các em đang tính (đậm tên). File cũ chưa có danh sách em: chưa chọn ai thì tính hết */
  function kids() { var L = A().rows(); return L.length || window.GBHere ? L : A().all(); }
  /* em có trong danh sách lớp mà chưa mở bài lần nào */
  function never(off) { var h = {}; if (!window.GBHere || !window.GBHere.all) return []; A().all().forEach(function (s) { h[(s.student_name || s.name) + '|' + (s.class_code || s.cls || '')] = 1; }); return window.GBHere.all().filter(function (x) { return (off ? !x.on && !x.far : x.on) && !h[x.k]; }).map(function (x) { return x.name; }); }
  /* em đã làm bài nhưng đang mờ tên (không mở máy): vẫn ghi tên, chữ mờ, không tính vào số đếm */
  function dim() {
    if (!window.GBHere || !window.GBHere.all) return []; var h = {}; window.GBHere.all().forEach(function (x) { if (!x.on && !x.far) h[x.k] = 1; });
    return A().all().filter(function (s) { return h[(s.student_name || s.name) + '|' + (s.class_code || s.cls || '')]; });
  }
  function given(s, n, it) {
    if (it.qs.length === 1) { var v = A().val(s, n); return v === '' || v == null ? [] : Array.isArray(v) ? v : A().q[n].g && A().q[n].g.any ? String(v).split(' ').filter(Boolean) : [String(v)]; }
    var o = []; it.qs.forEach(function (q) { var x = A().val(s, q); (Array.isArray(x) ? x : [x]).forEach(function (y) { if (y && o.indexOf(y) < 0) o.push(y); }); }); return o;
  }
  function keyOf(n, it) { var o = []; (it.qs.length > 1 ? it.qs : [n]).forEach(function (q) { arr(A().key(q)).forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); }); return A().q[n].g && A().q[n].g.any && o.length === 1 ? o[0].split(' ') : o; }
  function same(a, b) { return A().can(a) === A().can(b); }
  function right(s, n, it, v, K) {
    if (it.qs.length > 1 || v.length > 1) return v.length === K.length && v.every(function (x) { return K.some(function (y) { return same(x, y); }); });
    return A().ok(n, A().val(s, n)) === true;
  }
  /* cần chữa: cùng cách tính với inclass-focus.js (từ nửa số em đã làm trở lên sai, từ 3 em làm thì ít nhất 2 em sai, chưa Check) */
  function hot(n) {
    var it = item(n), K = keyOf(n, it), a = 0, b = 0; if (!K.length || it.qs[0] !== n || it.qs.some(function (q) { return A().chk(q); })) return false;
    kids().forEach(function (s) { var v = given(s, n, it); if (v.length) { if (right(s, n, it, v, K)) a++; else b++; } }); return !!b && b >= a && (b > 1 || a + b < 3);
  }

  function now() {
    var a = A(), n = a.cur ? a.cur() : window.GBFocus ? window.GBFocus.get() : cur;
    if (a.q[n] && a.q[n].pi === a.p()) return n; return nums().filter(function (x) { return a.q[x].pi === a.p(); })[0] || nums()[0];
  }
  function go(n) { if (!A().q[n]) return; cur = n; A().go(n); if (window.GBFocus) { window.GBFocus.timer(0); window.GBFocus.set(n, true); } sheet = false; draw(true); }
  function step(d) { var L = nums(), n = L[L.indexOf(now()) + d]; if (n) go(n); }
  /* chọn, nhập đáp án: ghi vào đúng chỗ trang đề đang ghi (GBIC.ans), Room đưa sang laptop, TV. Cách ghi từng dạng phải khớp với lúc bấm thẳng trên trang */
  function mine(n, it) {
    var a = A(), S = a.ans ? a.ans() : {}, g = a.q[n].g; if (g && g.kind === 'multi') return (S['m' + g.firstq] || []).slice();
    if (it.qs.length > 1) return it.qs.map(function (q) { return S[q]; }).filter(Boolean);
    var v = S[n]; return v == null || v === '' ? [] : g && g.any ? String(v).split(' ').filter(Boolean) : [String(v)];
  }
  function put(n, it, v) {
    var a = A(), S = a.ans(), g = a.q[n].g, many = it.qs.length > 1, M = mine(n, it), k = M.indexOf(v);
    if (!it.o.length) { if (v) S[n] = v; else delete S[n]; }
    else if (many || g && g.any) {
      if (k > -1) M.splice(k, 1); else { if (many && M.length >= it.qs.length) M.shift(); M.push(v); }
      if (g && g.kind === 'multi') S['m' + g.firstq] = M; else if (many) { M.sort(); it.qs.forEach(function (q, i) { S[q] = M[i] || ''; }); } else if (M.length) S[n] = M.sort().join(' '); else delete S[n];
    } else if (k > -1) delete S[n];
    else { if (g && g.kind === 'head' && !g.reuse) g.items.forEach(function (x) { if (S[x[0]] === v) delete S[x[0]]; }); S[n] = v; }
    a.redo();
  }
  /* câu viết có sẵn chữ mở đầu: ô chỉ chứa phần sau chữ đó */
  function rest(n, t) { var m = A().q[n], pre = m.g && m.g.kind === 'write' && m.it[2] ? plain(m.it[2]).trim() : ''; return pre && t.toLowerCase().indexOf(pre.toLowerCase()) === 0 ? t.slice(pre.length).trim() : t; }
  function tall() { ta.style.height = '48px'; ta.style.height = Math.min(120, Math.max(48, ta.scrollHeight)) + 'px'; }
  function field(w, n, it, show) {
    if (!ta) {
      ta = el('textarea'); ta.rows = 1; ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(function (k) { ta.setAttribute(k, 'off'); }); ta.spellcheck = false; ta.placeholder = 'Nhập đáp án'; ta.enterKeyHint = 'done';
      ta.addEventListener('input', function () { tk = Date.now(); var m = tn, v = ta.value.replace(/\s*\n\s*/g, ' '); if (v !== ta.value) ta.value = v; tall(); var S = A().ans(); if (v) S[m] = v; else delete S[m]; clearTimeout(rt); rt = setTimeout(function () { A().redo(); }, 120); });
      ta.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ta.blur(); } });
      w.appendChild(ta); w.appendChild(btn('', 'Xóa', function () { tk = 0; put(tn, item(tn), ''); ta.value = ''; tall(); }));
    }
    w.classList.toggle('r-on', show); if (!show) { if (document.activeElement === ta) ta.blur(); return; }
    var v = mine(n, it)[0] || ''; ta.setAttribute('aria-label', 'Đáp án câu ' + n); if (n !== tn || ta.value !== v && Date.now() - tk > 1500) { tn = n; ta.value = v; tall(); }
  }
  /* bài đọc trong remote: 'p' là đang mở bài đọc, '' là màn hình từng câu. Câu hỏi chỉ hiện từng câu một, không chép cả trang đề (Bảo chốt 26/12/2026) */
  function panes() { var a = A(), D = a.D; if (D.parts || !document.getElementById('passage')) return []; return D.passages[a.p()].nop ? [] : ['p']; }
  /* nút cuộn: mỗi lần khoảng ba phần tư khung, chừa vài dòng đã đọc; laptop, TV theo qua Room */
  function roll(d) { var c = document.getElementById('passage'); if (c) c.scrollBy({ top: d * c.clientHeight * 0.75, behavior: 'smooth' }); }
  function read(v) { rd = v; sheet = false; draw(true); }
  function speak(w, f) { try { var u = new SpeechSynthesisUtterance(w); u.lang = 'en-US'; u.rate = 0.9; if (f) u.onstart = f; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } }
  /* laptop, TV đọc; sau 1,2 giây không máy nào báo đã đọc thì điện thoại tự đọc */
  function out(w, f) { var X = window.GBExamSay, u = X && X.link ? X.link(w) : ''; if (u) X.play(w, u, document.querySelector('#qs .gbsay[data-w="' + w + '"]'), f); else speak(w, f); } /* từ ở phần Ngữ âm có giọng tạo sẵn thì phát giọng đó */
  function say(w) {
    var R = window.GBRoom; if (!R || !R.send) { out(w); return; }
    try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (x) { } /* iPhone chỉ cho phát tiếng ngay lúc chạm: phát tiếng câm trước để lát nữa đọc thay được */
    clearTimeout(sayT); sayT = setTimeout(function () { sayT = 0; out(w); }, 1200); R.send({ t: 'say', w: w });
  }
  function word() { var c = document.getElementById('fcard'), v = c && !c.hasAttribute('hidden') && c.querySelector('.vw'); return v ? v.textContent : ''; }
  /* tô chữ ngay ở màn hình từng câu: chạm chữ trong câu hỏi (chạm chữ thứ hai trong 5 giây thì tô cả đoạn, chạm chữ đã tô thì bỏ), giữ 0,35 giây ở chữ trong đáp án (chạm vẫn là chọn).
     Chữ trên remote được dò sang đúng chữ đó trong trang đề rồi tô bằng hàm của trang (GBIC.tint), nên laptop, TV và Practice thấy như tô ở trang đầy đủ. Listening không có tô chữ */
  var txt = [], ank = null, hold = 0, hx = 0, hy = 0, ate = false;
  function walk(e) { var w = document.createTreeWalker(e, 4), o = [], t; while ((t = w.nextNode())) o.push(t); return o; }
  /* các chữ kèm vị trí ký tự; chữ bị thẻ mark cắt đôi vẫn là một chữ */
  function toks(N) {
    var G = [], o = [], at = 0, up = null;
    N.forEach(function (t) { var p = t.parentNode; while (p && p.tagName === 'MARK') p = p.parentNode; if (p === up && G.length) G[G.length - 1].t += t.data; else G.push({ s: at, t: t.data, e: p }); up = p; at += t.length; });
    G.forEach(function (g) { var re = /[\p{L}\p{N}'\u2019-]+/gu, m; while ((m = re.exec(g.t))) o.push({ w: m[0].toLowerCase(), s: g.s + m.index, e: g.s + m.index + m[0].length, p: g.e }); });
    return o;
  }
  /* mỗi chữ trên remote ứng với chữ nào trong trang đề: lấy chỗ có nhiều chữ liền nhau trùng nhất, ưu tiên trong chính câu đó */
  function twin(x) {
    var pt = x.pk == null ? null : document.querySelectorAll('#passage .pt')[x.pk], T = x.pk == null ? toks(A().qw()) : pt ? toks(walk(pt)) : [], own = toks(walk(x.e)), S = x.l ? [{ w: x.l.toLowerCase() }].concat(own) : own, q = document.getElementById('q' + x.n), root = q && q.closest('.qi,.hrow,.qcell'), at = -1;
    var IN = T.map(function (t, j) { var y = !!root && root.contains(t.p); if (y && at < 0) at = j; return y; });
    var M = S.map(function (t, i) {
      var best = null, sc = 0; T.forEach(function (u, j) {
        if (u.w !== t.w) return; var a = 1, b = 1; while (i - a >= 0 && j - a >= 0 && S[i - a].w === T[j - a].w) a++; while (i + b < S.length && j + b < T.length && S[i + b].w === T[j + b].w) b++;
        var run = a + b - 1; if (run < 2 && S.length > 1 && !IN[j] && !pt && Math.abs(j - at) > 60 && T.some(function (y) { return y !== u && y.w === u.w; })) return; /* chữ đứng lẻ (tên hàng, tên cột, chữ sau ô trống): chỉ nhận khi ở gần câu hoặc cả phần chỉ có một chữ như vậy */ var v = run + (IN[j] ? 3 : 0) - Math.abs(j - Math.max(0, at)) / 1e5; if (!best || v > sc) { best = u; sc = v; }
      }); return best;
    });
    return { own: own, to: x.l ? M.slice(1) : M };
  }
  function lit(x) { var H = A().hls(), p = A().p(); return (x.pk == null ? H['q' + p] : (H[p] || {})[x.pk]) || []; }
  function hitIn(L, t) { return t && L.filter(function (r) { return r[0] < t.e && r[1] > t.s; })[0]; }
  function range(e, s, z) { var r = document.createRange(), at = 0, on1 = false; walk(e).some(function (t) { var b = at + t.length; if (!on1 && s < b) { r.setStart(t, s - at); on1 = true; } if (on1 && z <= b) { r.setEnd(t, z - at); return true; } at = b; return false; }); return r; }
  function paint(x) {
    [].forEach.call(x.e.querySelectorAll('mark.r-hl'), function (m) { m.replaceWith.apply(m, m.childNodes); }); x.e.normalize();
    var L = lit(x); if (!L.length) return; var W = twin(x), R = [], old = null;
    W.own.forEach(function (t, i) { var h = hitIn(L, W.to[i]); if (h && h === old) R[R.length - 1][1] = t.e; else if (h) R.push([t.s, t.e]); old = h; });
    R.forEach(function (r) { var at = 0; walk(x.e).forEach(function (t) { var n = t.length, a = Math.max(r[0], at), b = Math.min(r[1], at + n), g; if (a < b) { g = document.createRange(); g.setStart(t, a - at); g.setEnd(t, b - at); g.surroundContents(el('mark', 'r-hl')); } at += n; }); });
  }
  function tint(x, X, Y) {
    var W = twin(x), k = -1; W.own.some(function (t, i) { return [].some.call(range(x.e, t.s, t.e).getClientRects(), function (q) { if (X >= q.left - 4 && X <= q.right + 4 && Y >= q.top - 5 && Y <= q.bottom + 5) k = i; return k === i; }); });
    if (k < 0 || !W.to[k]) return false; var f = function (t) { return x.pk == null ? { q: 1, s: t.s, e: t.e } : { i: x.pk, s: t.s, e: t.e }; }, key = x.n + '|' + (x.l || ''), a = ank && ank.key === key && Date.now() - ank.t < 5000 && ank.k !== k ? ank.k : -1, h = hitIn(lit(x), W.to[k]); ank = null;
    if (a < 0 && h) A().tint(f({ s: h[0], e: h[1] }), false);
    else {
      var G = [], i = a < 0 ? k : Math.min(a, k), z = a < 0 ? k : Math.max(a, k); for (; i <= z; i++) { var t = W.to[i], g = G[G.length - 1]; if (!t) continue; if (g && t.s >= g.e && t.s - g.e < 40) g.e = t.e; else G.push({ s: t.s, e: t.e }); }
      G.forEach(function (y, j) { var o = f(y); o.nu = j > 0; A().tint(o, true); }); if (a < 0) ank = { key: key, k: k, t: Date.now() };
    }
    txt.forEach(paint); return true;
  }
  function reg(e, n, l, pk) { if (A().tint) txt.push({ e: e, n: n, l: l, pk: pk }); return e; }
  /* câu đã Check: em trả lời lại thì tự chấm, ghi sau tên đúng ở lần mấy hoặc đã sai mấy lần; lần 1 chỉ ghi tên */
  function lan(s, it, ok) { if (!window.GBLan || !it.qs.some(function (q) { return A().chk(q); })) return ''; var k = (s.student_name || s.name) + '|' + (s.class_code || s.cls || ''), n = Math.max.apply(null, it.qs.map(function (q) { return window.GBLan.n(q, k); })); return n < 2 ? '' : ok ? 'lần ' + n : 'sai ' + n + ' lần'; }
  function names(L, F) { var w = el('div', 'r-nm'); L.forEach(function (x) { var e = el('span', '', x.n || x); if (x.x) { var t = el('small', '', ' ' + x.x); e.appendChild(t); } w.appendChild(e); }); (F || []).forEach(function (x) { var e = el('span', 'r-off', x); e.title = 'Không mở máy, không tính'; w.appendChild(e); }); return w; }
  function btn(c, x, f, lb) { var b = el('button', c, x); if (lb) { b.title = lb; b.setAttribute('aria-label', lb); } b.onclick = f; return b; }

  function body(n) {
    var a = A(), w = document.createDocumentFragment(), h = document.createDocumentFragment(), it = item(n), K = keyOf(n, it), L = kids(), none = never(), all = L.length + none.length, by = {}, order = [], done = 0, qe, can = !!a.ans, M = can ? mine(n, it) : [], H = nums().filter(hot);
    txt = []; L.forEach(function (s) {
      var v = given(s, n, it); if (!v.length) { none.push(a.name(s)); return; } done++;
      v.forEach(function (x) { var k = a.can(x); if (!by[k]) { by[k] = { t: x, m: [], r: K.some(function (y) { return same(x, y); }) || it.qs.length === 1 && v.length === 1 && right(s, n, it, v, K) }; order.push(k); } by[k].m.push({ n: a.name(s), x: lan(s, it, right(s, n, it, v, K)) }); });
    });
    var off2 = never(true); dim().forEach(function (s) {
      var v = given(s, n, it); if (!v.length) { off2.push(a.name(s)); return; }
      v.forEach(function (x) { var k = a.can(x); if (!by[k]) { by[k] = { t: x, m: [], r: K.some(function (y) { return same(x, y); }) || it.qs.length === 1 && v.length === 1 && right(s, n, it, v, K) }; order.push(k); } (by[k].f = by[k].f || []).push(a.name(s)); });
    });
    var st = el('div', 'r-st'); st.appendChild(el('b', '', 'Câu ' + (it.qs.length > 1 ? it.qs[0] + '–' + it.qs[it.qs.length - 1] : n))); st.appendChild(el('span', '', done + '/' + all + ' em đã làm'));
    if (H.length) st.appendChild(btn('', 'Cần chữa ' + H.length, function () { go(H.filter(function (x) { return x > n; })[0] || H[0]); }, 'Tới câu kế tiếp có từ nửa lớp trở lên làm sai')); h.appendChild(st);
    var e = a.err && a.err(); if (e) w.appendChild(el('div', 'r-wr', e));
    if (it.s) { qe = reg(rich(el('div', 'r-q'), it.s), it.qs[0], '', it.pk); qe.onclick = function (e) { if (a.tint && tint(txt[0], e.clientX, e.clientY)) draw(false, true); }; h.appendChild(qe); }
    if (!K.length) { var kb = el('div', 'r-key'); kb.appendChild(el('span', '', 'Đáp án')); kb.appendChild(el('b', '', 'Chưa có')); w.appendChild(kb); }
    var rows = it.o.map(function (o) { var k = a.can(o[0]), g = by[k]; delete by[k]; return { l: o[0], t: o[1], m: g ? g.m : [], f: g && g.f, r: K.some(function (y) { return same(o[0], y); }) }; });
    /* câu điền, viết câu: một ô Đáp án gồm luôn tên các em đúng, dưới là từng câu trả lời sai */
    if (!it.o.length && K.length) { var R = { l: '', t: K.join(' / '), m: [], f: [], r: true, k: 1, v: '' }; order.forEach(function (k) { if (by[k] && by[k].r) { R.v = R.v || by[k].t; R.m = R.m.concat(by[k].m); R.f = R.f.concat(by[k].f || []); delete by[k]; } }); R.v = R.v || K[0]; rows.push(R); }
    order.filter(function (k) { return by[k]; }).sort(function (x, y) { return by[y].r - by[x].r || by[y].m.length - by[x].m.length; }).forEach(function (k) { rows.push({ l: '', t: by[k].t, m: by[k].m, f: by[k].f, r: by[k].r }); });
    rows.forEach(function (o) {
      var v = o.l || rest(n, String(o.k ? o.v : o.t)), me = M.some(function (x) { return x === v; }), d = el(can && (o.l || !it.o.length) ? 'button' : 'div', 'r-o' + (o.r ? ' r-r' : '')), t = el('div', 'r-t');
      if (d.tagName === 'BUTTON') { d.setAttribute('aria-pressed', me); d.onclick = function () { tk = 0; put(n, it, v); draw(false, true); }; } if (o.k) d.appendChild(el('div', 'r-lb', 'Đáp án')); if (o.l) t.appendChild(el('span', 'r-l', o.l)); var xe = rich(el('span', 'r-x'), o.t); if (o.l && o.t) reg(xe, it.qs[0], o.l); t.appendChild(xe);
      if (me) t.appendChild(el('span', 'r-me', 'Đang chọn')); var c = el('span', 'r-c' + (o.m.length ? '' : ' r-z'), o.m.length); c.setAttribute('aria-label', o.m.length + ' em' + (o.r ? ', đáp án đúng' : '')); t.appendChild(c); d.appendChild(t); if (o.m.length || o.f && o.f.length) d.appendChild(names(o.m, o.f)); var hw = o.l && window.GBExamSay && window.GBExamSay.hear && window.GBExamSay.hear(n, o.t); if (!hw) { w.appendChild(d); return; }
      var sw = el('div', 'r-sw'); sw.append(d, btn('r-sy', '', function () { say(hw[0]); }, 'Đọc từ ' + hw[0])); w.appendChild(sw);
    });
    if (none.length) w.appendChild(el('div', 'r-no', 'Chưa làm: ' + none.join(', ')));
    if (off2.length) w.appendChild(el('div', 'r-no r-offl', 'Không mở máy: ' + off2.join(', ')));
    var y = it.qs.map(function (q) { return why(a.key(q)); }).filter(function (x, i, z2) { return x && z2.indexOf(x) === i; }).join('\n'); if (y) { var ex = el('div', 'r-ex'); ex.appendChild(el('b', '', 'Giải thích')); y.split('\n').forEach(function (x) { ex.appendChild(rich(el('div'), x)); }); w.appendChild(ex); }
    return [h, w];
  }
  function picker() {
    var w = document.createDocumentFragment(), full = btn('r-full', 'Mở trang đề đầy đủ', function () { sheet = false; off = true; mode(); }); if (!window.GBHere || !window.GBHere.all) { w.appendChild(full); return w; }
    var L = window.GBHere.all(), st = el('div', 'r-st'); st.appendChild(el('b', '', 'Trong buổi học ' + L.filter(function (x) { return x.on; }).length + '/' + L.length + ' em')); w.appendChild(st);
    var g = el('div', 'r-pk'); L.forEach(function (x) { var b = btn('', x.name, function () { x.flip(); draw(false, true); }); b.setAttribute('aria-pressed', x.on); g.appendChild(b); }); w.appendChild(g); w.appendChild(full); return w;
  }
  function mid(w, b) { if (w && b) w.scrollLeft = b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2; }
  var lyw = false; window.addEventListener('gbly', function () { draw(false, true); });
  function draw(top, tap) {
    if (!box || !on()) return; var a = A(), n = now(), D = a.D, G = D.parts || D.passages, it = item(n), L = nums(), my = L.filter(function (x) { return a.q[x].pi === a.p(); });
    var ck = a.chk(n), ev = a.hasEv && a.hasEv(n), eo = ev && a.ev(n), live = !window.GBRoom || !window.GBRoom.ok || window.GBRoom.ok(), ev2 = sheet, PN = panes();
    if (rd && !PN.length) rd = ''; else if (rd && PN.indexOf(rd) < 0) rd = PN[0]; var see = rd && !ev2 ? rd : '';
    var hots = {}, cks = {}; my.forEach(function (x) { hots[x] = hot(x); cks[x] = a.chk(x); });
    var s = JSON.stringify([n, !!window.GBLyT, !!window.GBLyT && window.GBLyT.on(), window.GBLan && window.GBLan.ver(), sel(), sheet, rd, rd && word(), a.p(), ck, eo, live, hots, cks, a.err && a.err(), ev2 && window.GBHere && window.GBHere.all && window.GBHere.all(), never(), never(true), dim().map(function (k) { return [a.name(k), it.qs.map(function (q) { return a.val(k, q); })]; }), kids().map(function (k) { return [a.name(k), it.qs.map(function (q) { return a.val(k, q); })]; }), a.key(n), a.ans && mine(n, it), a.hls && [a.hls()['q' + a.p()], a.hls()[a.p()]], nums().filter(hot).length]); if (s === sig || held && !top && !tap) return; sig = s; /* đang chạm thì khoan vẽ lại, kẻo mất cú bấm */
    var f = document.activeElement, fk = f && box.contains(f) && f.getAttribute('data-f'), B = part;
    ['hd', 'au', 'sg', 'qh', 'in', 'bd', 'pt', 'ns', 'ft'].forEach(function (k) { if (!B[k]) box.appendChild(B[k] = el('div', 'r-' + k)); });
    var hd = document.createDocumentFragment(), dot = el('i', live ? 'r-ok' : ''); dot.title = live ? 'Đã nối với laptop, TV' : 'Đang nối lại'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', dot.title); hd.appendChild(dot); hd.appendChild(el('b', '', String(D.title || '').replace(/\s*\(In-class\)\s*$/, '')));
    if (PN.length && !see && !ev2) hd.appendChild(btn('', 'Bài đọc', function () { read('p'); })); var hb = btn(ev2 ? '' : 'r-more', ev2 ? 'Xong' : '⋯', function () { sheet = !sheet; draw(true); }, ev2 ? '' : 'Học sinh trong buổi, trang đề đầy đủ'); hb.setAttribute('aria-expanded', !!ev2); hb.setAttribute('data-f', 'h'); hd.appendChild(hb); B.hd.replaceChildren(hd);
    box.classList.toggle('r-see', !!see); box.classList.toggle('r-pick', !!ev2);
    /* Lý thuyết của đề soạn đứng đầu thanh phần (theory trong soan/run.js, GBLyT); đang mở thì thanh này vẫn nằm dưới cùng, bấm phần là về câu hỏi */
    var LT = window.GBLyT, lo = !!LT && LT.on(), lch = lo !== lyw; lyw = lo; box.classList.toggle('r-ly', lo);
    var pt = document.createDocumentFragment(), pc = null; if (LT) { pc = btn('', 'Lý thuyết', function () { LT.open(); }); if (lo) pc.setAttribute('aria-current', 'true'); pt.appendChild(pc); if (!lo) pc = null; } if (G.length > 1 || LT) G.forEach(function (P, i) { if (sel() && (sel().length < 2 && !LT || sel().indexOf(i) < 0)) return; var b = btn('', P.label || P.short || (D.parts ? 'Part ' : 'Passage ') + (i + 1), function () { if (LT && LT.on()) { LT.shut(); if (i === a.p()) { draw(); return; } } go(L.filter(function (x) { return a.q[x].pi === i; })[0]); }); if (i === a.p() && !lo) { b.setAttribute('aria-current', 'true'); pc = b; } pt.appendChild(b); }); B.pt.replaceChildren(pt);
    var ns = document.createDocumentFragment(), nc = null; my.forEach(function (x) { var b = btn(cks[x] ? 'r-ck' : hots[x] ? 'r-hot' : '', x, function () { go(x); }); if (x === n) { b.setAttribute('aria-current', 'true'); nc = b; } b.setAttribute('aria-label', 'Câu ' + x + (cks[x] ? ', đã Check' : hots[x] ? ', cần chữa' : '')); ns.appendChild(b); }); var ot = B.ns.scrollTop, ol = B.ns.scrollLeft;
    var sg = document.createDocumentFragment(), un = document.querySelector('button[title="Undo highlight"]'), wd = see && word();
    if (see) { sg.appendChild(el('span', '', wd ? wd : 'Chạm chữ để tô, chạm đúp để tra từ')); if (wd) sg.appendChild(btn('', 'Đọc từ', function () { say(word()); })); if (un) sg.appendChild(btn('', 'Hoàn tác', function () { un.click(); }, 'Bỏ lần tô vừa rồi')); } B.sg.replaceChildren(sg);
    B.ns.replaceChildren(ns);
    field(B['in'], n, it, !!a.ans && !it.o.length && !see && !ev2);
    var bo = ev2 ? [document.createDocumentFragment(), picker()] : body(n); B.qh.replaceChildren(bo[0]); B.bd.replaceChildren(bo[1]); if (!ev2) txt.forEach(paint);
    var ft = document.createDocumentFragment(), p = btn('r-ar', '‹', function () { step(-1); }, 'Câu trước'), q = btn('r-ar', '›', function () { step(1); }, 'Câu sau'), c = btn('r-ck' + (ck ? ' r-on' : ''), ck ? 'Bỏ Check' : 'Check', function () { if (window.GBFocus) window.GBFocus.timer(0); tk = 0; A().check(n); draw(false, true); }); p.disabled = n === L[0]; q.disabled = n === L[L.length - 1];
    if (see) {
      [[-1, 'Lên', 'M6 15l6-6 6 6', 'Đẩy bài đọc lên'], [1, 'Xuống', 'M6 9l6 6 6-6', 'Đẩy bài đọc xuống']].forEach(function (x) { var b = btn('r-mv', '', function () { roll(x[0]); }, x[3]); b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + x[2] + '"/></svg>' + x[1]; ft.appendChild(b); });
      ft.appendChild(btn('r-ck', 'Về câu ' + n, function () { read(''); }));
    } else { p.setAttribute('data-f', 'p'); q.setAttribute('data-f', 'q'); c.setAttribute('data-f', 'c'); ft.appendChild(p); ft.appendChild(c); if (ev && ck) { var v = btn('r-ev', 'Dẫn chứng', function () { A().evid(n); draw(false, true); }); v.setAttribute('aria-pressed', !!eo); v.setAttribute('data-f', 'v'); ft.appendChild(v); } ft.appendChild(q); } B.ft.replaceChildren(ft); pane(see); if (see) { var pg = document.getElementById('passage'); if (pg.scrollHeight - pg.clientHeight < 60) B.ft.querySelectorAll('.r-mv').forEach(function (x) { x.hidden = true; }); } /* bài vừa một màn hình thì không cần nút cuộn */
    if (lch && pc) mid(B.pt, pc);
    if (top || n !== shown) { B.bd.scrollTop = B.qh.scrollTop = 0; mid(B.ns, nc); if (nc) B.ns.scrollTop = nc.offsetTop - B.ns.offsetTop - (B.ns.clientHeight - nc.offsetHeight) / 2; mid(B.pt, pc); } else { B.ns.scrollLeft = ol; B.ns.scrollTop = ot; } shown = n; if (fk) { var k = box.querySelector('[data-f="' + fk + '"]'); if (k) k.focus({ preventScroll: true }); }
  }
  function pane(v) {
    var b = document.body, was = b.classList.contains('gbr-rd') ? b.getAttribute('data-rd') : ''; b.classList.toggle('gbr-rd', !!v); if (!v) { b.removeAttribute('data-rd'); return; }
    b.setAttribute('data-rd', v); var q = part.bd.getBoundingClientRect(); b.style.setProperty('--r-t', q.top + 'px'); b.style.setProperty('--r-b', innerHeight - q.bottom + 'px');
    if (v !== was && window.GBRoom && window.GBRoom.resc) window.GBRoom.resc();
  }
  function on() { return MQ.matches && innerWidth > 0 && !off && !!A() && (!A().ready || A().ready()); }
  function mode() {
    if (!A() || !document.body) return; var v = on(), c = document.body.classList, was = c.contains('gbr-on');
    if (!box) {
      box = el('div'); box.id = 'gbr'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Remote In-class'); document.body.appendChild(box);
      /* trang nghe chạm ở document để đóng hộp đáp án, tô chữ: cuộn hay giữ trong remote thì không được tới đó; riêng cú bấm ngoài nút Check thì đóng hộp đáp án, TV đóng theo (Bảo yêu cầu 02/01/2027) */
      ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (k) { box.addEventListener(k, function (e) { e.stopPropagation(); if (k === 'click') wake(); if (/down|start/.test(k)) { held = 1; clearTimeout(ht); } if (/up|end|cancel/.test(k)) { clearTimeout(ht); ht = setTimeout(function () { held = 0; }, 120); } }); });
      /* giữ ở chữ trong đáp án: tô chữ đó, lần thả tay ngay sau không tính là chọn đáp án */
      box.addEventListener('pointerdown', function (e) {
        clearTimeout(hold); ate = false; var b = e.target.closest('.r-o'), x = b && txt.filter(function (y) { return b.contains(y.e); })[0]; if (!x) return; hx = e.clientX; hy = e.clientY;
        hold = setTimeout(function () { if (tint(x, hx, hy)) { ate = true; if (navigator.vibrate) navigator.vibrate(15); } }, 350);
      }, true);
      box.addEventListener('pointermove', function (e) { if (Math.abs(e.clientX - hx) + Math.abs(e.clientY - hy) > 10) clearTimeout(hold); }, true);
      ['pointerup', 'pointercancel'].forEach(function (k) { box.addEventListener(k, function () { clearTimeout(hold); }, true); });
      box.addEventListener('click', function (e) {
        if (ate) { ate = false; e.stopPropagation(); e.preventDefault(); return; }
        if (!e.target.closest('.r-ft .r-ck') && document.querySelector('.icpop')) { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); card = false; }
      }, true);
      box.addEventListener('contextmenu', function (e) { if (e.target.closest('.r-o,.r-q')) e.preventDefault(); });
      var b = btn('', 'Remote', function () { off = false; mode(); }); b.id = 'gbr-b'; document.body.appendChild(b);
    }
    c.toggle('gbr-on', v); c.toggle('gbr-off', off); if (v !== was) { sig = ''; if (!v) { pane(''); rd = ''; } if (!v) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0); } if (v) { draw(!was); auDraw(); }
  }
  /* đang đọc bài trong remote: chạm ra ngoài thẻ từ chỉ để đóng thẻ, không tô luôn chữ đó; chạm số chỗ trống trong bài thì về đúng câu; nút loa thì laptop, TV đọc */
  function open(id) { var e = document.getElementById(id); return !!e && !e.hasAttribute('hidden'); }
  function reading() { return document.body && document.body.classList.contains('gbr-rd'); }
  document.addEventListener('pointerdown', function (e) { card = reading() && (open('fcard') || open('selb')) && !!e.target.closest && !e.target.closest('#fcard,#selb'); }, true);
  document.addEventListener('click', function (e) {
    if (!reading() || !e.target.closest) return; var t = e.target, b = t.closest('#passage .bl'), l = t.closest('#fcard button[title="Listen"]');
    if (card && t.closest('#passage,#qs')) { card = false; e.stopPropagation(); return; }
    if (b && A().q[+b.getAttribute('data-b')]) { e.stopPropagation(); rd = ''; go(+b.getAttribute('data-b')); return; }
    if (l && l.parentNode.querySelector('.vw')) { e.stopPropagation(); e.preventDefault(); say(l.parentNode.querySelector('.vw').textContent); }
  }, true);
  /* Nghe: điện thoại chỉ là nút bấm, máy tính mở cùng bài phát tiếng. Điện thoại gửi 'au' (c: '?' hỏi, play, pause, seek), máy tính trả 'aus' (đang phát không, giây thứ mấy, dài bao nhiêu).
     Nhiều máy tính cùng mở thì chỉ một máy phát: máy đang phát, không thì máy trả lời trước. Trang không có phần nghe thì không hiện thanh. */
  function sound() { var X = window.GBExamAudio, a = document.getElementById('aud'); return a || X && X.now && X.now() || null; }
  function pc() { return !on() && innerWidth > 0 && matchMedia('(pointer:fine)').matches; } /* khung đang ẩn (phần khác của buổi) rộng 0 thì không trả lời */
  var aud = {}, to = '', ask = 0, asked = 0, drag = false, jam = false, hook = null;
  function tell() {
    var a = sound(); if (!a || !window.GBRoom.send || !(pc() || !a.paused && !on())) return;
    var d = a.duration; window.GBRoom.send({ t: 'aus', on: !a.paused, at: a.currentTime || 0, d: isFinite(d) ? d : 0, r: a.playbackRate || 1, jam: jam });
  }
  function watch() {
    var a = sound(); if (!a || on() || a === hook) return; hook = a; ['play', 'pause', 'ended', 'seeked', 'loadedmetadata', 'ratechange'].forEach(function (k) { a.addEventListener(k, function () { if (k === 'play') jam = false; if (sound() === a) tell(); }); });
  }
  function obey(m) {
    var a = sound(), v = +m.v; if (m.c === '?') { if (pc()) { watch(); tell(); } return; } if (!a || m.to !== window.GBRoom.me || on()) return; watch();
    if (m.c === 'pause') a.pause(); else if (m.c === 'seek' && isFinite(v)) a.currentTime = Math.max(0, Math.min(a.duration || 0, v));
    else if (m.c === 'play') { var p = a.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') jam = true; tell(); }); }
    tell();
  }
  /* trình duyệt chặn tiếng tới khi trang được bấm một lần: bấm vào máy tính là phát luôn */
  document.addEventListener('click', function (e) { if (!jam || !e.isTrusted || on()) return; jam = false; var a = sound(); if (a) { var p = a.play(); if (p && p.catch) p.catch(function () { /* bấm lại từ điện thoại */ }); } }, true);
  function who() {
    var t = Date.now(), K = Object.keys(aud).filter(function (k) { return t - aud[k].got < 11000; }), P = K.filter(function (k) { return aud[k].on; }); if (P.length && P.indexOf(to) < 0) to = P[0]; else if (K.indexOf(to) < 0) to = K[0] || ''; return to ? aud[to] : null;
  }
  function spot(s) { var t = s.at + (s.on ? (Date.now() - s.got) / 1000 * s.r : 0); return s.d ? Math.min(s.d, t) : t; }
  function mmss(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function order(c, v) { if (to && window.GBRoom) window.GBRoom.send({ t: 'au', c: c, v: v, to: to }); }
  function auDraw() {
    var w = part.au, has = !!sound(), was = w && w.classList.contains('r-on'); if (!w) return; if (has !== was) { w.classList.toggle('r-on', has); if (rd) pane(rd); } if (!has) return;
    if (!w.firstChild) {
      var pl = btn('r-pl', 'Nghe', function () { var s = who(); if (!s) { ask = 0; auDraw(); return; } order(s.on ? 'pause' : 'play'); }), bk = btn('r-bk', '−5s', function () { var s = who(); if (!s) return; s.at = Math.max(0, spot(s) - 5); s.got = Date.now(); order('seek', s.at); auDraw(); }, 'Lùi 5 giây'), sl = el('input'), tm = el('span');
      sl.type = 'range'; sl.min = 0; sl.step = 1; sl.setAttribute('aria-label', 'Chỗ đang nghe'); tm.setAttribute('role', 'status'); tm.setAttribute('aria-live', 'off');
      sl.oninput = function () { drag = true; auDraw(); }; sl.onchange = function () { drag = false; var s = who(); if (!s) return; s.at = +sl.value; s.got = Date.now(); order('seek', s.at); auDraw(); };
      w.append(pl, bk, sl, tm);
    }
    var t = Date.now(); if (t - ask > 4000 && window.GBRoom && window.GBRoom.send) { ask = t; asked = asked || t; window.GBRoom.send({ t: 'au', c: '?' }); }
    var s = who(), N = w.children, msg = !s ? (t - asked > 3000 ? 'Chưa thấy máy tính mở bài này' : 'Đang tìm máy tính') : s.jam ? 'Bấm vào máy tính một lần để bật tiếng' : '';
    w.classList.toggle('r-w', !!msg); N[1].hidden = !!msg; var L = s && s.on ? 'Dừng' : 'Nghe'; if (N[0].textContent !== L) N[0].textContent = L; N[0].disabled = !s; N[0].style.opacity = s ? '' : '.45';
    if (msg) { if (N[3].textContent !== msg) N[3].textContent = msg; return; }
    N[2].max = Math.max(1, Math.round(s.d)); if (!drag) N[2].value = Math.round(spot(s)); N[2].setAttribute('aria-valuetext', mmss(+N[2].value)); N[3].textContent = mmss(drag ? +N[2].value : spot(s)) + ' / ' + mmss(s.d);
  }
  setInterval(function () { if (!A() || !window.GBRoom || on()) return; watch(); var a = sound(); if (a && !a.paused) tell(); }, 1000);
  if (window.GBRoom) window.GBRoom.on = function (m) {
    if (m.t === 'au') { obey(m); return; }
    if (m.t === 'aus') { if (on() && isFinite(m.at) && isFinite(m.d)) { aud[m.src] = { on: m.on === true, at: +m.at, d: +m.d, r: +m.r || 1, jam: m.jam === true, got: Date.now() }; auDraw(); } return; }
    if (m.t === 'said') { clearTimeout(sayT); sayT = 0; return; }
    if (m.t === 'say' && !on() && matchMedia('(pointer:fine)').matches && /^[a-z][a-z' \u2019-]{0,60}$/i.test(m.w || '')) out(m.w, function () { window.GBRoom.send({ t: 'said' }); });
  };
  /* giữ màn hình điện thoại sáng khi đang dạy */
  function wake() { if (lock || !navigator.wakeLock || !on()) return; lock = 1; navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () { lock = null; }); }
  setInterval(mode, 400); window.addEventListener('resize', function () { sig = ''; }); MQ.addEventListener('change', mode); document.addEventListener('visibilitychange', function () { if (!document.hidden) { sig = ''; mode(); } });

  /* từ đã điền hoặc đã chọn hiện ngay vào chỗ trống "(3) ____" trong bài đọc, ở mọi máy (Bảo yêu cầu 27/12/2026). Từ nằm ở CSS (::after), dãy gạch chỉ bị thu nhỏ,
     nên chữ trong bài không đổi và vị trí highlight không lệch */
  var fmo = null, fbox = null;
  function word1(n) {
    var a = A(), m = a.q[n], v = m && m.pi === a.p() && a.ans ? a.ans()[n] : ''; if (!v || typeof v !== 'string') return '';
    var o = item(n).o, h = o.filter(function (x) { return x[0] === v; })[0]; return plain(o.length ? h && h[1] : v).trim();
  }
  /* màu của từ trong bài đi theo đáp án ở khung câu hỏi: đúng xanh, sai đỏ, câu gõ chữ chưa Check thì vàng (Bảo yêu cầu 27/12/2026) */
  function hue(n) {
    var t = document.getElementById('q' + n), h = t && t.closest('.qt,.hrow,.qcell'); if (!h) return '';
    var g = h.querySelector('input.gap'); if (g) return g.classList.contains('icok') ? 'ok' : g.classList.contains('icbad') ? 'no' : '';
    if (!h.classList.contains('hrow')) h = h.parentNode;
    return h.querySelector('.sel.icw,.hslot.icw') ? 'no' : h.querySelector('.sel.icr,.hslot.icr') ? 'ok' : '';
  }
  function fill() {
    var P = document.getElementById('passage'); if (!P || !A() || A().D.parts) return;
    if (fbox !== P) { if (fmo) fmo.disconnect(); fbox = P; fmo = new MutationObserver(fill); }
    fmo.disconnect();
    [].forEach.call(P.querySelectorAll('.pt'), function (p) {
      var pre = ''; walk(p).forEach(function (t) {
        var x = t.data, re = /[_.…]{3,}/g, m, hits = []; if (!t.parentNode.closest('.gbw')) while ((m = re.exec(x))) { var q = /\((\d+)\)\s*$/.exec(pre + x.slice(0, m.index)); if (q && word1(+q[1])) hits.push([m.index, m[0].length, q[1]]); }
        pre += x; hits.reverse().forEach(function (y) { var g = t.splitText(y[0]), w = el('span', 'gbw'), u = el('span', 'gbu'); g.splitText(y[1]); w.setAttribute('data-n', y[2]); g.replaceWith(w); u.appendChild(g); w.appendChild(u); });
      });
    });
    [].forEach.call(P.querySelectorAll('.gbw'), function (w) { var n = +w.getAttribute('data-n'), v = word1(n), c = v && hue(n); if (c) { if (w.getAttribute('data-c') !== c) w.setAttribute('data-c', c); } else w.removeAttribute('data-c'); if (v) { if (w.getAttribute('data-w') !== v) w.setAttribute('data-w', v); } else w.removeAttribute('data-w'); });
    fmo.observe(P, { childList: true, subtree: true });
  }
  ['input', 'click', 'keyup'].forEach(function (k) { document.addEventListener(k, function () { setTimeout(fill, 0); }, true); }); setInterval(fill, 400);

  /* laptop, TV: trang không có câu đang chữa riêng (IELTS Reading, TOEIC) thì cuộn tới câu remote đang mở; bấm câu trên laptop thì remote theo. Bật Dẫn chứng thì cuộn tới chỗ đó trong bài đọc */
  function near(e) { if (e && e.offsetWidth) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }
  document.addEventListener('click', function (e) { if (!e.isTrusted || !A() || A().cur || window.GBFocus || !e.target.closest) return; var q = e.target.closest('#qs .qi,#qs .hrow,#qs .qt'), b = e.target.closest('#tiles .tile') || q && q.querySelector('.qn'), n = b ? parseInt(b.textContent, 10) : 0; if (n && A().q[n]) cur = n; }, true);
  var R = window.GBRoom; if (R) { var mount = R.mount; R.mount = function (D, a) {
    var get = a.get, apply = a.apply, own = !!(A() && A().cur); function evs(s) { return Object.keys(s.ev || {}).filter(function (k) { return s.ev[k]; }).join(); }
    a.get = function () { var s = get(); if (!own && !window.GBFocus) s.rq = cur; return s; };
    a.apply = function (s) {
      var b4 = evs(get()), e = evs(s); apply(s); if (s.rq && s.rq !== cur && !window.GBFocus) { cur = s.rq; if (!on()) setTimeout(function () { near(document.getElementById('q' + (A().q[cur] && A().q[cur].g && A().q[cur].g.kind === 'multi' && !document.getElementById('q' + cur) ? A().q[cur].g.firstq : cur))); if (s.pop) setTimeout(function () { apply(s); }, 60); /* cuộn làm trang đóng hộp đáp án: mở lại */ }, 30); }
      if (e && e !== b4 && !on()) setTimeout(function () { near(document.querySelector('#passage mark.evd')); }, 120); if (on()) draw();
    };
    return mount(D, a);
  }; }
})();
