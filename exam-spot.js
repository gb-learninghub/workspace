/* Ô điền đặt ngay trên hình (Bảo chọn Bộ 1, 01/01/2027): bài điền từ của đề soạn trong Học liệu có hình ở khung câu hỏi.
   Trong nháp là q.spot (exam-ops.js: canSpot, normSpot, spotAdd...), bản đăng là phần tử thứ bảy của mục g trong live.pics: [[câu, hình thứ mấy, x, y, rộng, cao, che chữ gốc]], số đo là phần trăm của hình.
   Không tạo ô nhập mới: lấy chính ô điền của khung bài đặt lên hình, nên gõ, kéo từ (exam-words.js), lưu, chấm, tô đúng sai đều chạy như cũ. Câu chỉ có ô thì hàng dưới hình ẩn đi, câu có chữ thì chữ vẫn nằm dưới hình.
   Hình hẹp (điện thoại): trên hình chỉ có số câu, ô gõ nằm ở danh sách dưới hình, bấm số là tới ô đó. In-class: danh sách giữ nguyên để Check, trên hình hiện chữ đang có trong ô.
   Chữ trên hình vẽ bằng CSS (data-w, data-v) để vị trí highlight không lệch.
   Lúc soạn (edit: true): kéo trên hình để tạo ô, kéo ô để dời, kéo góc để đổi cỡ; gửi { act: 'spot' } cho exam-editor.js. Phải chạy trước shim của bản xem vì shim giữ hết thao tác trong khung câu hỏi.
   Sửa thì tăng ?v= ở SOAN trong library.js và soan/run.js. */
window.GBExamSpot = (function () {
  'use strict';
  var H = ':is(#a#a#a,html) ', MINW = 112, MINH = 30;
  var CSS = ('#W .gbog{position:relative}#W .gbpic.gbop figure{position:relative}#W .gbpic.gbop:not(.gboc) img{cursor:default}#W .gbol{position:absolute;inset:0;pointer-events:none}'
    + '#W .gbox{position:absolute;box-sizing:border-box;border:1px solid #16181D;pointer-events:auto}#W .gbox.cv{background:#fff}#W .gbox.cur{box-shadow:0 0 0 2px #C98A1B}'
    + '#W .gbox>button{all:unset;box-sizing:border-box;position:absolute;left:0;top:0;bottom:0;width:30px;display:flex;align-items:center;justify-content:center;background:#16181D;color:#fff;font:700 14px/1 "Be Vietnam Pro",Arial,sans-serif;cursor:pointer}#W .gbox>button::before{content:attr(data-w)}#W .gbox>button:focus-visible{outline:2px solid #C98A1B;outline-offset:2px}'
    + '#W .gbox[data-v]::after{content:attr(data-v);position:absolute;inset:0 4px 0 34px;display:flex;align-items:center;font:600 15px/1.2 "Be Vietnam Pro",Arial,sans-serif;color:#16181D;white-space:nowrap;overflow:hidden}#W .gbox.ok::after{color:#1f6b3f}#W .gbox.no::after{color:#a32626}'
    /* hình hẹp: chỉ còn số câu, ô che vẫn đúng chỗ */
    + '#W .gboc .gbox{display:flex;align-items:center;justify-content:center;border-color:#6B6F78}#W .gboc .gbox>button{position:relative;width:auto;min-width:26px;height:26px;padding:0 4px;flex:none;border:1px solid #fff}#W .gboc .gbox>button::after{content:"";position:absolute;inset:-9px}#W .gboc .gbox.has>button{background:#fff;color:#16181D;border-color:#16181D}#W .gboc .gbox.cur>button{background:#C98A1B;color:#16181D}'
    + '#W .gbpic.gbot{position:sticky;top:0;z-index:5;background:#fff;padding:6px 0;margin-top:0}'
    + '#W .gbor{position:absolute!important;display:block!important;left:0;top:0;width:0!important;height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;visibility:hidden}'
    + '#W .gboi{visibility:visible;z-index:3;border-radius:0!important;border:0!important;box-shadow:none!important;outline:0!important;padding:0 6px!important;text-align:left;font-size:16px!important;line-height:1.2!important;font-weight:600}#W .gboi:not(.right,.wrong,.ok,.bad,.icok,.icbad){background:transparent!important}#W .gboi.gbwo{outline:2px solid #C98A1B!important}'
    + '#W .gbox.gbwo{box-shadow:0 0 0 3px #C98A1B}'
    /* soạn */
    + '#W .gboe figure{cursor:crosshair;touch-action:none}#W .gboe .gbox{cursor:grab}#W .gboe .gbox.nk>button{background:#FFF1DE;color:#8A4B08}#W .gbox i{display:none}#W .gboe .gbox.sel i{display:block;position:absolute;z-index:5;width:12px;height:12px;background:#fff;border:2px solid #16181D;box-sizing:border-box}#W .gbox i[data-h=nw]{left:-7px;top:-7px;cursor:nwse-resize}#W .gbox i[data-h=se]{right:-7px;bottom:-7px;cursor:nwse-resize}#W .gbox i[data-h=ne]{right:-7px;top:-7px;cursor:nesw-resize}#W .gbox i[data-h=sw]{left:-7px;bottom:-7px;cursor:nesw-resize}#W .gbon{position:absolute;border:2px dashed #C98A1B;background:rgba(201,138,27,.14)}'
    + '#W .gbob{position:absolute;z-index:8;margin:0;padding:0 14px;border:0;height:40px;display:flex;align-items:center;gap:16px;background:#16181D;color:#fff;white-space:nowrap;pointer-events:auto;font:600 14px/1 "Be Vietnam Pro",Arial,sans-serif;cursor:default}#W .gbob button{color:#fff;min-height:40px}#W .gbob button:hover{color:#E5C16B}#W .gbob select{height:28px;margin-left:6px;border:0;border-radius:0;background:#fff;color:#16181D;font:600 14px "Be Vietnam Pro",Arial,sans-serif;padding:0 4px}'
    + '#W .gboh{flex:1 0 100%;margin:0;padding:0;border:0;display:flex;align-items:center;gap:20px;min-height:36px;font-size:14px;color:#5F6B7A;white-space:nowrap}#W .gboh .on{color:#16181D;text-decoration-color:#E5C16B;text-decoration-thickness:2px}#W .gboh button:not(.on){font-weight:400}#W .gboh button.add{font-weight:700}#W .gboh .sp{flex:1}'
    + '#gbpz .gbof{position:absolute;display:flex;align-items:center;justify-content:center;box-sizing:border-box;border:1px solid #16181D;font:700 14px/1 "Be Vietnam Pro",Arial,sans-serif;color:#16181D}#gbpz .gbof::before{content:attr(data-w)}#gbpz .gbof.cv{background:#fff}').replace(/#W /g, H);
  var all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var no = function (g) { return +(g.dataset.q || (/\d+/.exec(g.getAttribute('aria-label') || '') || [0])[0]); };
  var r1 = function (v) { return Math.round(v * 10) / 10; }, clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var L = [], o = {}, E = false, sel = 0, D = null, busy = false, gaps = {}, seen = null, drop = 0, hot = null;

  var gapOf = function (n) { var g = gaps[n]; if (g && g.isConnected && no(g) === n) return g; return all(':is(#qs,#pw) input.gap').filter(function (x) { return no(x) === n; })[0] || null; };
  /* hàng của câu; câu nằm trong bảng, trong dòng có chữ thì không ẩn */
  function rowOf(g) { if (g.closest('td,th,.qcell,.flowblank')) return null; return g.closest('.sentr') || g.closest('.qi'); }
  function bare(row, n) { var c = row.cloneNode(true); all('.qn,.rn,.edt,button', c).forEach(function (x) { x.remove(); }); return !/[\p{L}\p{N}]/u.test(c.textContent.replace('Blank (' + n + ')', '')); }
  /* ô nhỏ quá thì nới ra cho đủ chỗ gõ, không tràn khỏi hình */
  function place(b, s, tiny) {
    var w = tiny ? s[4] + '%' : 'max(' + s[4] + '%,' + MINW + 'px)', h = tiny ? s[5] + '%' : 'max(' + s[5] + '%,' + MINH + 'px)', z = b.style, v = [w, h, 'min(' + s[2] + '%,100% - ' + w + ')', 'min(' + s[3] + '%,100% - ' + h + ')'].join('|'); if (b._at === v) return; b._at = v; v = v.split('|');
    z.width = v[0]; z.height = v[1]; z.left = 'max(0px,' + v[2] + ')'; z.top = 'max(0px,' + v[3] + ')';
  }
  var flag = function (e, c, v) { if (e.classList.contains(c) !== !!v) e.classList.toggle(c, !!v); }, set = function (e, k, v) { if (e.style.getPropertyValue(k) !== v || e.style.getPropertyPriority(k) !== 'important') e.style.setProperty(k, v, 'important'); };
  var PUT = ['position', 'left', 'top', 'width', 'height', 'min-width', 'max-width', 'margin', 'display'];
  function free(g) { if (!g || !g.classList.contains('gboi')) return; g.classList.remove('gboi'); PUT.forEach(function (k) { g.style.removeProperty(k); }); all('.gbor').forEach(function (r) { if (r.contains(g)) r.classList.remove('gbor'); }); }
  function over(g, b) {
    flag(g, 'gboi', true); set(g, 'position', 'absolute'); set(g, 'display', 'block'); set(g, 'margin', '0px'); set(g, 'min-width', '0px'); set(g, 'max-width', 'none'); if (!g.style.left) { set(g, 'left', '0px'); set(g, 'top', '0px'); }
    var t = b.getBoundingClientRect(); set(g, 'width', r1(t.width - 32) + 'px'); set(g, 'height', r1(t.height - 2) + 'px'); var c = g.getBoundingClientRect(), x = t.left + 31 - c.left, y = t.top + 1 - c.top;
    if (Math.abs(x) > .4) set(g, 'left', r1(parseFloat(g.style.left) + x) + 'px'); if (Math.abs(y) > .4) set(g, 'top', r1(parseFloat(g.style.top) + y) + 'px');
  }
  function box(s) {
    var b = el('div', 'gbox'), t = el('button'); b.dataset.n = s[0]; t.type = 'button'; t.dataset.w = s[0]; t.setAttribute('aria-label', E ? 'Ô câu ' + s[0] + ', phím mũi tên để dời' : 'Question ' + s[0]); b.append(t);
    if (E) ['nw', 'ne', 'sw', 'se'].forEach(function (h) { var i = el('i'); i.dataset.h = h; b.append(i); }); else t.onclick = function () { aim(s[0]); }; return b;
  }
  /* bấm số câu trên hình: có khung từ thì chọn ô đó cho từ kế tiếp, không thì vào ô gõ */
  function aim(n) {
    var g = gapOf(n); if (!g || g.disabled) return; var G = g.closest('.grp,.gc') || document, tiny = !!document.querySelector('.gboc'); cur(n);
    if (tiny && G.querySelector('.gbwb')) { document.dispatchEvent(new CustomEvent('gbaim', { detail: g })); return; } g.focus({ preventScroll: !tiny }); if (tiny) g.scrollIntoView({ block: 'nearest' });
  }
  var cur = function (n) { all('.gbox').forEach(function (b) { flag(b, 'cur', !E && +b.dataset.n === n); }); };
  function sync() {
    if (busy || !document.body) return; busy = true; gaps = {}; all(':is(#qs,#pw) input.gap').forEach(function (g) { var n = no(g); if (n && !gaps[n]) gaps[n] = g; }); var used = {};
    L.forEach(function (x, k) {
      var S = x[6], w = S && (S.length || E) && document.querySelector('.gbpic[data-k="' + k + '"]'); if (!w) return; var G = w.parentNode, F = all('figure', w), W = F.length ? Math.max.apply(null, F.map(function (f) { return f.clientWidth; })) : 0, tiny = innerWidth <= 700 || W < 420;
      flag(w, 'gbop', true); flag(w, 'gboe', E); flag(w, 'gboc', tiny); flag(G, 'gbog', true);
      var bank = [].filter.call(G.children, function (z) { return z.matches('.gbwb'); })[0]; if (bank && bank.compareDocumentPosition(w) & 2) G.insertBefore(bank, w); /* khung từ đứng trên hình */
      flag(w, 'gbot', tiny && !E && !bank && !document.body.classList.contains('ph-one') && w.offsetHeight < innerHeight * .48);
      F.forEach(function (f, i) {
        var l = f.querySelector('.gbol'), B = {}; if (!l) { l = el('div', 'gbol'); f.append(l); } all('.gbox', l).forEach(function (b) { B[b.dataset.n] = b; });
        S.forEach(function (s) {
          if (s[1] !== i) return; var n = s[0], b = B[n], g = gaps[n]; delete B[n]; if (!b) { b = box(s); l.append(b); } place(b, s, tiny); flag(b, 'cv', s[6]); if (!g) return;
          var v = g.value.trim(), row = rowOf(g); flag(b, 'has', v); if (E) { flag(b, 'nk', !v); flag(b, 'sel', sel === n); }
          if (tiny || o.ic) { free(g); if (o.ic && !tiny) { if (v) { if (b.dataset.v !== v) b.dataset.v = v; } else if (b.dataset.v != null) delete b.dataset.v; flag(b, 'ok', g.matches('.right,.ok,.icok')); flag(b, 'no', g.matches('.wrong,.bad,.icbad')); } return; }
          if (b.dataset.v != null) delete b.dataset.v; used[n] = 1; if (row) flag(row, 'gbor', bare(row, n)); over(g, b);
        });
        Object.keys(B).forEach(function (n) { B[n].remove(); });
      });
      if (E) { hint(w, S, x); pop(w, k); }
    });
    all('.gboi').forEach(function (g) { if (!used[no(g)]) free(g); });
    /* khung Listening vẽ lại cả trang khi đổi cỡ: đang gõ dở ô nào thì đặt con trỏ lại ô đó */
    if (hot && !hot.isConnected) { var z = find(no(hot)) && gaps[no(hot)]; hot = null; if (z && !z.disabled && (!document.activeElement || document.activeElement === document.body)) { z.focus({ preventScroll: true }); z.setSelectionRange(z.value.length, z.value.length); } }
    if (seen) all('.gbpic.gbop figure').forEach(function (f) { if (!f._ro) { f._ro = 1; seen.observe(f); } }); busy = false;
  }

  /* ---------- soạn ---------- */
  var DT = function () { return (window.DATA || {}).passages || (window.DATA || {}).parts || []; };
  function words(n) { return DT().some(function (p) { return p.words && n >= p.range[0] && n <= p.range[1] || (p.sets || []).some(function (z) { return z.n.indexOf(n) >= 0; }); }); }
  var send = function (m) { m.act = 'spot'; o.tell(m); };
  var find = function (n) { for (var k = 0; k < L.length; k++) { var s = (L[k][6] || []).filter(function (z) { return z[0] === n; })[0]; if (s) return { k: k, s: s }; } return null; };
  function commit(s) { send({ op: 'set', n: s[0], s: s.slice(1) }); sync(); }
  /* hàng nhắc dưới hình */
  function hint(w, S, x) {
    var h = w.querySelector('.gboh'), on = words(x[0]), k = S.length + '|' + on; if (h && h.dataset.k === k) return; if (h) h.remove(); h = el('div', 'edt gboh'); h.dataset.k = k;
    var b = function (t, f, c) { var z = el('button', c, t); z.type = 'button'; z.onclick = f; return z; }, mode = function (v) { return function () { if (v !== on) send({ op: 'mode', n: x[0], v: v }); }; };
    var a = b('Gõ từ', mode(false), on ? '' : 'on'), c = b('Kéo thả', mode(true), on ? 'on' : ''); a.setAttribute('aria-pressed', !on); c.setAttribute('aria-pressed', on);
    h.append(el('span', '', 'Kéo trên hình để tạo ô'), b('Thêm ô', function () { var f = w.querySelector('figure'), W = f.clientWidth, Y = f.clientHeight, p = Math.min(100, 15000 / W), q = Math.min(100, 3400 / Y); send({ op: 'add', n: x[0], s: [0, r1(50 - p / 2), r1(clamp(8 + S.length * 9 % 80, 0, 100 - q)), r1(p), r1(q), 1] }); }, 'add'), el('span', 'sp'), a, c); w.append(h);
  }
  /* bảng đen của ô đang chọn */
  function pop(w, k) {
    var z = find(sel), h = document.querySelector('.gbob'); if (!z || z.k !== k) { if (h && w.contains(h)) h.remove(); return; } var s = z.s, b = w.querySelector('.gbox[data-n="' + sel + '"]'); if (!b) return; var f = b.closest('figure'), key = [sel, s[6], L[k][0], L[k][1]].join();
    if (!h || h.dataset.k !== key || !f.contains(h)) {
      if (h) h.remove(); h = el('div', 'edt gbob'); h.dataset.k = key; h.setAttribute('role', 'toolbar'); h.setAttribute('aria-label', 'Ô câu ' + sel); var l = el('label', '', 'Câu'), q = el('select'), c = el('button', '', s[6] ? 'Hiện chữ gốc' : 'Che chữ gốc'), d = el('button', '', 'Bỏ ô'); c.type = d.type = 'button';
      for (var n = L[k][0]; n <= L[k][1]; n++) if (gaps[n]) q.append(new Option(n, n, false, n === sel)); q.setAttribute('aria-label', 'Số câu của ô'); q.onchange = function () { var to = +q.value, was = sel; sel = to; send({ op: 'turn', n: was, to: to }); }; c.onclick = function () { s[6] = s[6] ? 0 : 1; commit(s); }; d.onclick = function () { var n = sel; sel = 0; send({ op: 'del', n: n }); }; l.append(q); h.append(l, c, d); b.parentNode.append(h);
    }
    var t = b.offsetTop - 50; h.style.left = Math.max(0, Math.min(b.offsetLeft, f.clientWidth - h.offsetWidth)) + 'px'; h.style.top = (t < -44 ? b.offsetTop + b.offsetHeight + 10 : t) + 'px';
  }
  function pick(n) { if (sel === n) return; sel = n; sync(); if (n) o.tell({ q: n, hit: true }); }
  var eat = function (e) { e.preventDefault(); e.stopImmediatePropagation(); };
  function down(e) {
    if (e.button || !e.target.closest) return; var t = e.target; if (t.closest('.gbob,.gboh')) return; var g = t.closest('.gboi'), f = t.closest('.gboe figure'), b = g ? document.querySelector('.gbox[data-n="' + no(g) + '"]') : t.closest('.gboe .gbox');
    if (!f && !b) { if (sel && !t.closest('.edt')) { sel = 0; sync(); } return; } if (!g) eat(e); f = f || b.closest('figure'); var R = f.getBoundingClientRect(), z = b && find(+b.dataset.n);
    if (b && !z) return; if (!g && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    D = { x: e.clientX, y: e.clientY, R: R, f: f, g: g, h: t.dataset.h || '', s: z && z.s, was: z && z.s.slice(), k: +f.parentNode.dataset.k, i: all('figure', f.parentNode).indexOf(f), id: e.pointerId }; if (z) { if (!g) { pick(z.s[0]); var tag = b.querySelector('button'); if (tag) tag.focus({ preventScroll: true }); } else if (sel !== z.s[0]) { sel = z.s[0]; sync(); } } else if (sel) { sel = 0; sync(); }
  }
  function move(e) {
    if (!D || e.pointerId !== D.id) return; var dx = (e.clientX - D.x) * 100 / D.R.width, dy = (e.clientY - D.y) * 100 / D.R.height; if (!D.on) { if (Math.hypot(e.clientX - D.x, e.clientY - D.y) < 5) return; D.on = true; document.documentElement.style.userSelect = 'none'; if (D.g) D.g.blur(); }
    eat(e); var s = D.s, a = D.was;
    if (!s) { if (!D.n) { D.n = el('div', 'gbon'); D.f.querySelector('.gbol').append(D.n); } var px = (D.x - D.R.left) * 100 / D.R.width, py = (D.y - D.R.top) * 100 / D.R.height, qx = clamp(px + dx, 0, 100), qy = clamp(py + dy, 0, 100); D.r = [Math.min(px, qx), Math.min(py, qy), Math.abs(qx - px), Math.abs(qy - py)]; ['left', 'top', 'width', 'height'].forEach(function (k, i) { D.n.style[k] = D.r[i] + '%'; }); return; }
    if (!D.h) { s[2] = r1(clamp(a[2] + dx, 0, 100 - a[4])); s[3] = r1(clamp(a[3] + dy, 0, 100 - a[5])); }
    else {
      if (/w/.test(D.h)) { var x = clamp(a[2] + dx, 0, a[2] + a[4] - 3); s[4] = r1(a[2] + a[4] - x); s[2] = r1(x); } else s[4] = r1(clamp(a[4] + dx, 3, 100 - a[2]));
      if (/n/.test(D.h)) { var y = clamp(a[3] + dy, 0, a[3] + a[5] - 2); s[5] = r1(a[3] + a[5] - y); s[3] = r1(y); } else s[5] = r1(clamp(a[5] + dy, 2, 100 - a[3]));
    }
    sync();
  }
  function up(e) {
    if (!D || e.pointerId !== D.id) return; var d = D; D = null; document.documentElement.style.userSelect = ''; if (d.n) d.n.remove(); if (!d.g || d.on) eat(e); if (!d.on) { if (d.s && !d.g && !d.h) { var g = gapOf(d.s[0]); if (g && g.matches('.gboi') && !e.target.closest('button')) g.focus({ preventScroll: true }); } return; } drop = Date.now();
    if (e.type === 'pointercancel') { if (d.s) d.was.forEach(function (v, i) { d.s[i] = v; }); sync(); return; } if (d.s) { commit(d.s); return; }
    if (d.r[2] * d.R.width < 1200 || d.r[3] * d.R.height < 800) return; send({ op: 'add', n: L[d.k][0], s: [d.i].concat(d.r.map(r1), 1) });
  }
  function keys(e) {
    var t = e.target.closest && e.target.closest('.gboe .gbox>button'), z = t && find(+t.dataset.w), m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!z) return;
    if (m) { eat(e); var s = z.s; if (e.shiftKey) { s[4] = r1(clamp(s[4] + m[0], 3, 100 - s[2])); s[5] = r1(clamp(s[5] + m[1], 2, 100 - s[3])); } else { s[2] = r1(clamp(s[2] + m[0], 0, 100 - s[4])); s[3] = r1(clamp(s[3] + m[1], 0, 100 - s[5])); } pick(s[0]); commit(s); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { eat(e); sel = 0; send({ op: 'del', n: z.s[0] }); } else if (e.key === 'Enter') { eat(e); var g = gapOf(z.s[0]); if (g) g.focus(); }
  }

  function start(pics, opt) {
    L = pics; o = opt || {}; E = !!o.edit; sel = o.sel || 0; var st = el('style', '', CSS); document.head.append(st);
    /* màn hình soạn báo câu đang chọn (exam-tools.js): câu đó có ô thì chọn luôn ô */
    if (E) { addEventListener('message', function (e) { var T = e.source === parent && e.data && e.data.tools; if (T && T.n !== sel && !D && find(T.n)) { sel = T.n; sync(); } }); addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('keydown', keys, true); addEventListener('click', function (e) { if (Date.now() - drop < 80 && !(e.target.closest && e.target.closest('.edt'))) eat(e); }, true); addEventListener('input', function () { setTimeout(sync); }, true); }
    var go = function () {
      if (window.ResizeObserver) seen = new ResizeObserver(sync); new MutationObserver(sync).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', sync); addEventListener('load', sync, true); sync(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
      document.addEventListener('focusin', function (e) { var g = e.target; if (g.matches && g.matches('input.gap')) { hot = g; if (!E) cur(no(g)); else if (g.matches('.gboi')) { if (sel !== no(g)) { sel = no(g); sync(); } } } });
      document.addEventListener('pointerdown', function (e) { if (e.target !== hot) hot = null; }, true); if (!E) document.addEventListener('input', sync); setInterval(sync, o.ic ? 400 : 1000); /* chữ do máy điền (khung từ, đồng bộ máy khác, Check ở In-class), đổi cỡ chữ */
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
  /* các ô để vẽ lên hình đang phóng to */
  function flat(m) {
    var w = m.closest('.gbpic'), x = w && L[w.dataset.k], i = w ? all('figure', w).indexOf(m.closest('figure')) : -1; return x && x[6] ? x[6].filter(function (s) { return s[1] === i; }).map(function (s) { var b = el('span', 'gbof' + (s[6] ? ' cv' : '')); b.dataset.w = s[0]; ['left', 'top', 'width', 'height'].forEach(function (k, j) { b.style[k] = s[j + 2] + '%'; }); return b; }) : [];
  }
  return { start: start, flat: flat, gap: function (b) { return gapOf(+b.dataset.n); }, on: function (L) { return (L || []).some(function (x) { return x[6] && x[6].length; }); } };
})();
