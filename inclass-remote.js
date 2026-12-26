/* In-class trên điện thoại là remote của giáo viên (Bảo yêu cầu 26/12/2026): mỗi lần một câu, hiện sẵn đáp án đúng, từng đáp án có em nào chọn kèm tên, em nào chưa làm.
   Chuyển câu, Check, Dẫn chứng ở đây thì laptop, TV đang mở cùng bài đổi theo (qua inclass-room.js), và ngược lại. Đáp án chỉ vẽ trên điện thoại, không gửi vào Room.
   Trang In-class cho dữ liệu qua window.GBIC (khai báo ngay trước GBRoom.mount). Nạp sau inclass-room.js, trước lúc trang chạy boot(). Nút Xem đề về lại trang đầy đủ.
   Không ghi gì vào trang đề. Sửa thì tăng ?v= ở mọi In-class gọi file này. */
(function () {
  'use strict';
  var MQ = matchMedia('(max-width:640px),(max-height:480px) and (pointer:coarse)'), box = null, off = false, sheet = false, sig = '', cur = 0, lock = null, part = {}, held = 0, ht = 0, shown = 0;
  var css = document.createElement('style'); css.id = 'icremote';
  css.textContent = '#gbr{display:none}body.gbr-on{overflow:hidden!important}body.gbr-on>:not(#gbr):not(.ov):not(script):not(style):not(audio){display:none!important}body.gbr-on #gbr{display:flex}' +
    '#gbr{position:fixed;inset:0;z-index:900;flex-direction:column;background:#F3F2EF;color:#111;font:400 16px/1.45 system-ui,-apple-system,sans-serif;text-align:left;-webkit-text-size-adjust:100%}' +
    '#gbr *{box-sizing:border-box}#gbr button{font:inherit;color:inherit;border:0;background:none;margin:0;padding:0;min-height:0;min-width:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#gbr button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}' +
    '#gbr .r-hd{flex:none;display:flex;align-items:center;gap:8px;background:#111;color:#fff;padding:calc(6px + env(safe-area-inset-top)) 12px 6px}#gbr .r-hd b{flex:1;min-width:0;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#gbr .r-hd i{flex:none;width:10px;height:10px;border-radius:50%;background:#8b9099}#gbr .r-hd i.r-ok{background:#5CC489}#gbr .r-hd button{flex:none;height:40px;padding:0 12px;border-radius:999px;background:#2B2D33;color:#fff;font-size:14px;font-weight:600}#gbr .r-hd button[aria-expanded=true]{background:#fff;color:#111}' +
    '#gbr .r-pt{flex:none;display:flex;background:#fff;overflow-x:auto;scrollbar-width:none;padding:0 6px}#gbr .r-pt button{flex:none;height:44px;padding:0 10px;font-size:15px;color:#5F6B7A;white-space:nowrap;border-bottom:3px solid transparent}#gbr .r-pt button[aria-current=true]{color:#111;font-weight:700;border-color:#E0AE3E}' +
    '#gbr .r-ns{flex:none;display:flex;gap:4px;background:#fff;overflow-x:auto;scrollbar-width:none;padding:4px 10px 10px;border-bottom:1px solid #E6E4DF}#gbr .r-ns button{flex:none;min-width:44px;height:44px;border-radius:22px;background:#F1F0EC;font-size:15px;font-weight:600}#gbr .r-ns .r-hot{background:#FBE3D3;color:#97390A}#gbr .r-ns .r-ck{background:#DDF0E4;color:#1D6B3F}#gbr .r-ns button[aria-current=true]{background:#111;color:#fff}' +
    '#gbr .r-bd{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:12px}#gbr .r-st{display:flex;align-items:center;gap:8px;min-height:36px;font-size:14px;color:#4F5A68}#gbr .r-st b{color:#111;font-size:16px}#gbr .r-st span{flex:1}#gbr .r-st button{height:36px;padding:0 14px;border-radius:999px;background:#FBE3D3;color:#97390A;font-weight:700}' +
    '#gbr .r-q{margin:4px 0 12px;font-size:16px;overflow-wrap:anywhere}#gbr .r-key{display:flex;gap:10px;align-items:baseline;background:#DDF0E4;border-radius:10px;padding:10px 14px;margin-bottom:10px}#gbr .r-key span{flex:none;font-size:14px;color:#1D6B3F}#gbr .r-key b{font-size:20px;line-height:1.3;color:#14502E;overflow-wrap:anywhere}' +
    '#gbr .r-o{background:#fff;border-radius:10px;padding:10px 12px;margin-bottom:8px;border:2px solid transparent}#gbr .r-o.r-r{border-color:#2E8B57}#gbr .r-o .r-t{display:flex;gap:10px;align-items:flex-start}#gbr .r-o .r-l{flex:none;min-width:28px;height:28px;padding:0 6px;border-radius:14px;background:#F1F0EC;font-weight:700;font-size:15px;line-height:28px;text-align:center}#gbr .r-o.r-r .r-l{background:#2E8B57;color:#fff}#gbr .r-o .r-x{flex:1;min-width:0;padding-top:2px;overflow-wrap:anywhere}#gbr .r-o .r-c{flex:none;font-size:18px;font-weight:700;line-height:28px}#gbr .r-o .r-c.r-z{color:#767C86;font-weight:400}' +
    '#gbr .r-nm{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#gbr .r-nm span{font-size:14px;line-height:1.3;padding:4px 10px;border-radius:999px;background:#FBE3D3;color:#7E2F08}#gbr .r-o.r-r .r-nm span{background:#DDF0E4;color:#14502E}#gbr .r-no{margin:12px 2px 0;font-size:14px;color:#4F5A68}#gbr .r-no .r-nm span{background:#E6E4DF;color:#3C434D}' +
    '#gbr .r-ex{margin-top:14px;padding:12px 14px;border-radius:10px;background:#fff;font-size:15px;overflow-wrap:anywhere}#gbr .r-ex b{display:block;font-size:14px;margin-bottom:2px}#gbr .r-wr{padding:10px 14px;border-radius:10px;background:#FBE3D3;color:#7E2F08;font-size:14px;margin-bottom:10px}' +
    '#gbr .r-ft{flex:none;display:flex;gap:8px;background:#fff;border-top:1px solid #E6E4DF;padding:10px 12px calc(10px + env(safe-area-inset-bottom))}#gbr .r-ft button{height:56px;border-radius:999px;background:#F1F0EC;font-size:16px;font-weight:600}#gbr .r-ft .r-ar{flex:none;width:72px;font-size:28px!important;line-height:1}#gbr .r-ft .r-ar:disabled{color:#A9ADB4;cursor:default}#gbr .r-ft .r-ck{flex:1;background:#111;color:#fff}#gbr .r-ft .r-ck.r-on{background:#DDF0E4;color:#14502E}#gbr .r-ft .r-ev{flex:1}#gbr .r-ft .r-ev[aria-pressed=true]{background:#F6DFA4}' +
    '#gbr .r-pk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}#gbr .r-pk button{min-height:48px;padding:6px 12px;border-radius:24px;background:#fff;color:#4F5A68;font-size:15px;overflow-wrap:anywhere}#gbr .r-pk button[aria-pressed=true]{background:#111;color:#fff;font-weight:600}' +
    '#gbr-b{display:none}@media(max-width:640px),(max-height:480px) and (pointer:coarse){body.gbr-off #gbr-b{display:block}}#gbr-b{position:fixed;right:10px;bottom:76px;z-index:890;height:44px;padding:0 18px;border:0;border-radius:999px;background:#111;color:#fff;font:600 15px system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25);cursor:pointer}';
  document.head.appendChild(css);

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
  /* chữ đề có thể có thẻ đậm, nghiêng: chỉ giữ các thẻ này, còn lại hiện như chữ thường */
  function rich(e, s) { e.innerHTML = String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/&lt;(\/?(?:b|i|u|em|strong|sub|sup)|br ?\/?)>/gi, '<$1>').replace(/&amp;(#?\w+;)/g, '&$1'); return e; }
  function plain(s) { return String(s || '').replace(/<br ?\/?>/gi, ' ').replace(/<[^>]+>/g, ''); }
  function A() { return window.GBIC; }
  function nums() { return Object.keys(A().q).map(Number).sort(function (a, b) { return a - b; }); }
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
    if (g.kind === 'multi') { r.s = (g.lines || []).join(' '); r.o = g.options || []; r.qs = []; for (var k = 0; k < g.n; k++) r.qs.push(g.firstq + k); return r; }
    r.s = String(i2[1] || '');
    if (g.kind === 'mcq') r.o = i2[2] || [];
    else if (g.kind === 'tfng') r.o = (g.tfng || D.tfng || []).map(function (x) { return [x, '']; });
    else if (g.kind === 'para') r.o = (g.letters || []).map(function (x) { var t = (g.lines || []).filter(function (l) { return new RegExp('^' + x + '\\s*[–-]').test(l); })[0]; return [x, t ? t.replace(/^\w+\s*[–-]\s*/, '') : '']; });
    else if (g.kind === 'head') r.o = g.bank || [];
    else if (g.kind === 'notes') (g.notes || []).forEach(function (x) { if (String(x.text).indexOf('{' + n + '}') > -1) r.s = x.text; });
    else if (g.kind === 'cells' && g.tbl) g.tbl.rows.forEach(function (w) { w.forEach(function (x, j) { if (String(x).indexOf('{' + n + '}') > -1) r.s = [w[0] !== x && w[0], (g.tbl.head || [])[j]].filter(Boolean).join(', ') + ': ' + x; }); });
    else if (g.kind === 'write' && i2[2]) r.s += '<br>→ ' + i2[2] + GAP;
    /* câu không có đề (Blank (3)): lấy đoạn chữ quanh chỗ trống trong bài đọc */
    if (/^(?:Blank)?\s*\(?\d*\)?$/i.test(r.s)) (P.paras || []).some(function (p) {
      var t = plain(p[1]), at = t.search(new RegExp('\\(' + n + '\\)')); if (at < 0) return false;
      var a0 = Math.max(0, at - 110), z = Math.min(t.length, at + 130); if (a0) a0 = t.indexOf(' ', a0) + 1; if (z < t.length) z = t.lastIndexOf(' ', z);
      r.s = (a0 ? '… ' : '') + t.slice(a0, z) + (z < t.length ? ' …' : ''); return true;
    });
    r.s = r.s.replace(/\{(\d*)\}/g, function (x, q) { return q && +q !== n ? ' (' + q + ')______ ' : GAP; });
    return r;
  }
  /* các em đang tính (đậm tên). File cũ chưa có danh sách em: chưa chọn ai thì tính hết */
  function kids() { var L = A().rows(); return L.length || window.GBHere ? L : A().all(); }
  /* em có trong danh sách lớp mà chưa mở bài lần nào */
  function never() { var h = {}; if (!window.GBHere || !window.GBHere.all) return []; A().all().forEach(function (s) { h[(s.student_name || s.name) + '|' + (s.class_code || s.cls || '')] = 1; }); return window.GBHere.all().filter(function (x) { return x.on && !h[x.k]; }).map(function (x) { return x.name; }); }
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
    if (a.q[n] && a.q[n].pi === a.p()) return n; return nums().filter(function (x) { return a.q[x].pi === a.p(); })[0];
  }
  function go(n) { if (!A().q[n]) return; cur = n; A().go(n); if (window.GBFocus) { window.GBFocus.timer(0); window.GBFocus.set(n, true); } sheet = false; draw(true); }
  function step(d) { var L = nums(), n = L[L.indexOf(now()) + d]; if (n) go(n); }
  function names(L) { var w = el('div', 'r-nm'); L.forEach(function (x) { w.appendChild(el('span', '', x)); }); return w; }
  function btn(c, x, f, lb) { var b = el('button', c, x); if (lb) { b.title = lb; b.setAttribute('aria-label', lb); } b.onclick = f; return b; }

  function body(n) {
    var a = A(), w = document.createDocumentFragment(), it = item(n), K = keyOf(n, it), L = kids(), none = never(), all = L.length + none.length, by = {}, order = [], done = 0, H = nums().filter(hot);
    L.forEach(function (s) {
      var v = given(s, n, it); if (!v.length) { none.push(a.name(s)); return; } done++;
      v.forEach(function (x) { var k = a.can(x); if (!by[k]) { by[k] = { t: x, m: [], r: K.some(function (y) { return same(x, y); }) || it.qs.length === 1 && v.length === 1 && right(s, n, it, v, K) }; order.push(k); } by[k].m.push(a.name(s)); });
    });
    var st = el('div', 'r-st'); st.appendChild(el('b', '', 'Câu ' + (it.qs.length > 1 ? it.qs[0] + '–' + it.qs[it.qs.length - 1] : n))); st.appendChild(el('span', '', done + '/' + all + ' em đã làm'));
    if (H.length) st.appendChild(btn('', 'Cần chữa ' + H.length, function () { go(H.filter(function (x) { return x > n; })[0] || H[0]); }, 'Tới câu kế tiếp có từ nửa lớp trở lên làm sai')); w.appendChild(st);
    var e = a.err && a.err(); if (e) w.appendChild(el('div', 'r-wr', e));
    if (it.s) w.appendChild(rich(el('div', 'r-q'), it.s));
    if (!it.o.length || !K.length) { var kb = el('div', 'r-key'); kb.appendChild(el('span', '', 'Đáp án')); kb.appendChild(el('b', '', K.join(' / ') || 'Chưa có')); w.appendChild(kb); }
    var rows = it.o.map(function (o) { var k = a.can(o[0]), g = by[k]; delete by[k]; return { l: o[0], t: o[1], m: g ? g.m : [], r: K.some(function (y) { return same(o[0], y); }) }; });
    order.filter(function (k) { return by[k]; }).sort(function (x, y) { return by[y].r - by[x].r || by[y].m.length - by[x].m.length; }).forEach(function (k) { rows.push({ l: '', t: by[k].t, m: by[k].m, r: by[k].r }); });
    rows.forEach(function (o) {
      var d = el('div', 'r-o' + (o.r ? ' r-r' : '')), t = el('div', 'r-t'); if (o.l) t.appendChild(el('span', 'r-l', o.l)); t.appendChild(rich(el('span', 'r-x'), o.t));
      var c = el('span', 'r-c' + (o.m.length ? '' : ' r-z'), o.m.length); c.setAttribute('aria-label', o.m.length + ' em' + (o.r ? ', đáp án đúng' : '')); t.appendChild(c); d.appendChild(t); if (o.m.length) d.appendChild(names(o.m)); w.appendChild(d);
    });
    if (none.length) { var z = el('div', 'r-no', 'Chưa làm ' + none.length); z.appendChild(names(none)); w.appendChild(z); }
    var y = it.qs.map(function (q) { return why(a.key(q)); }).filter(function (x, i, z2) { return x && z2.indexOf(x) === i; }).join('\n'); if (y) { var ex = el('div', 'r-ex'); ex.appendChild(el('b', '', 'Giải thích')); y.split('\n').forEach(function (x) { ex.appendChild(rich(el('div'), x)); }); w.appendChild(ex); }
    return w;
  }
  function picker() {
    var w = document.createDocumentFragment(), L = window.GBHere.all(), st = el('div', 'r-st'); st.appendChild(el('b', '', 'Trong buổi học ' + L.filter(function (x) { return x.on; }).length + '/' + L.length + ' em')); w.appendChild(st);
    var g = el('div', 'r-pk'); L.forEach(function (x) { var b = btn('', x.name, function () { x.flip(); draw(false, true); }); b.setAttribute('aria-pressed', x.on); g.appendChild(b); }); w.appendChild(g); return w;
  }
  function mid(w, b) { if (w && b) w.scrollLeft = b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2; }
  function draw(top, tap) {
    if (!box || !on()) return; var a = A(), n = now(), D = a.D, G = D.parts || D.passages, it = item(n), L = nums(), my = L.filter(function (x) { return a.q[x].pi === a.p(); });
    var ck = a.chk(n), ev = a.hasEv && a.hasEv(n), eo = ev && a.ev(n), live = !window.GBRoom || !window.GBRoom.ok || window.GBRoom.ok(), ev2 = sheet && window.GBHere && window.GBHere.all;
    var hots = {}, cks = {}; my.forEach(function (x) { hots[x] = hot(x); cks[x] = a.chk(x); });
    var s = JSON.stringify([n, sheet, ck, eo, live, hots, cks, a.err && a.err(), ev2 && window.GBHere.all(), never(), kids().map(function (k) { return [a.name(k), it.qs.map(function (q) { return a.val(k, q); })]; }), a.key(n), nums().filter(hot).length]); if (s === sig || held && !top && !tap) return; sig = s; /* đang chạm thì khoan vẽ lại, kẻo mất cú bấm */
    var f = document.activeElement, fk = f && box.contains(f) && f.getAttribute('data-f'), B = part;
    ['hd', 'pt', 'ns', 'bd', 'ft'].forEach(function (k) { if (!B[k]) box.appendChild(B[k] = el('div', 'r-' + k)); });
    var hd = document.createDocumentFragment(), dot = el('i', live ? 'r-ok' : ''); dot.title = live ? 'Đã nối với laptop, TV' : 'Đang nối lại'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', dot.title); hd.appendChild(dot); hd.appendChild(el('b', '', String(D.title || '').replace(/\s*\(In-class\)\s*$/, '')));
    if (window.GBHere && window.GBHere.all) { var hb = btn('', 'Học sinh', function () { sheet = !sheet; draw(true); }); hb.setAttribute('aria-expanded', sheet); hb.setAttribute('data-f', 'h'); hd.appendChild(hb); } hd.appendChild(btn('', 'Xem đề', function () { off = true; mode(); })); B.hd.replaceChildren(hd);
    var pt = document.createDocumentFragment(), pc = null; if (G.length > 1) G.forEach(function (P, i) { var b = btn('', P.label || P.short || (D.parts ? 'Part ' : 'Passage ') + (i + 1), function () { go(L.filter(function (x) { return a.q[x].pi === i; })[0]); }); if (i === a.p()) { b.setAttribute('aria-current', 'true'); pc = b; } pt.appendChild(b); }); B.pt.replaceChildren(pt);
    var ns = document.createDocumentFragment(), nc = null; my.forEach(function (x) { var b = btn(cks[x] ? 'r-ck' : hots[x] ? 'r-hot' : '', x, function () { go(x); }); if (x === n) { b.setAttribute('aria-current', 'true'); nc = b; } b.setAttribute('aria-label', 'Câu ' + x + (cks[x] ? ', đã Check' : hots[x] ? ', cần chữa' : '')); ns.appendChild(b); }); var ol = B.ns.scrollLeft; B.ns.replaceChildren(ns);
    B.bd.replaceChildren(ev2 ? picker() : body(n));
    var ft = document.createDocumentFragment(), p = btn('r-ar', '‹', function () { step(-1); }, 'Câu trước'), q = btn('r-ar', '›', function () { step(1); }, 'Câu sau'), c = btn('r-ck' + (ck ? ' r-on' : ''), ck ? 'Bỏ Check' : 'Check', function () { if (window.GBFocus) window.GBFocus.timer(0); A().check(n); draw(false, true); }); p.disabled = n === L[0]; q.disabled = n === L[L.length - 1];
    p.setAttribute('data-f', 'p'); q.setAttribute('data-f', 'q'); c.setAttribute('data-f', 'c'); ft.appendChild(p); ft.appendChild(c); if (ev && ck) { var v = btn('r-ev', 'Dẫn chứng', function () { A().evid(n); draw(false, true); }); v.setAttribute('aria-pressed', !!eo); v.setAttribute('data-f', 'v'); ft.appendChild(v); } ft.appendChild(q); B.ft.replaceChildren(ft);
    if (top || n !== shown) { B.bd.scrollTop = 0; mid(B.ns, nc); mid(B.pt, pc); } else B.ns.scrollLeft = ol; shown = n; if (fk) { var k = box.querySelector('[data-f="' + fk + '"]'); if (k) k.focus({ preventScroll: true }); }
  }
  function on() { return MQ.matches && innerWidth > 0 && !off && !!A() && (!A().ready || A().ready()); }
  function mode() {
    if (!A() || !document.body) return; var v = on(), c = document.body.classList, was = c.contains('gbr-on');
    if (!box) {
      box = el('div'); box.id = 'gbr'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Remote In-class'); document.body.appendChild(box);
      /* trang nghe chạm ở document để đóng hộp đáp án, tô chữ: chạm trong remote thì không được tới đó, nếu không hộp trên TV cũng đóng theo */
      ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (k) { box.addEventListener(k, function (e) { e.stopPropagation(); if (k === 'click') wake(); if (/down|start/.test(k)) { held = 1; clearTimeout(ht); } if (/up|end|cancel/.test(k)) { clearTimeout(ht); ht = setTimeout(function () { held = 0; }, 120); } }); });
      var b = btn('', 'Remote', function () { off = false; mode(); }); b.id = 'gbr-b'; document.body.appendChild(b);
    }
    c.toggle('gbr-on', v); c.toggle('gbr-off', off); if (v !== was) { sig = ''; if (!v) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0); } if (v) draw(!was);
  }
  /* giữ màn hình điện thoại sáng khi đang dạy */
  function wake() { if (lock || !navigator.wakeLock || !on()) return; lock = 1; navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () { lock = null; }); }
  setInterval(mode, 400); MQ.addEventListener('change', mode); document.addEventListener('visibilitychange', function () { if (!document.hidden) { sig = ''; mode(); } });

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
