/* Khung từ kéo thả (Bảo yêu cầu 31/12/2026): bài điền từ, bài nối của đề soạn trong Học liệu ; IELTS là dạng Completion, chọn từ cho sẵn (Bảo yêu cầu 01/01/2027).
   Trong nháp là P.words, bản đăng là passages[].words = [[nhãn, chữ]]: có nhãn (bài nối) thì ô trống nhận nhãn, không có thì nhận chữ. Vẫn chấm như gõ tay, em vẫn gõ được.
   Kéo từ vào ô trống, hoặc bấm từ (vào ô đang chọn, không thì ô trống đầu tiên); bấm lại từ đã dùng là lấy ra. Chữ vẽ bằng CSS (data-w) nên vị trí highlight không lệch.
   IELTS: một Passage, Part có nhiều nhóm câu nên mỗi nhóm một khung riêng, nằm ở passages[].sets = [{n: các số câu, w: [[nhãn, chữ]], p: phần trong nháp}], khung đặt ngay dưới lời dẫn của nhóm.
   Chạy trong trang bài (soan/run.js) và bản xem lúc soạn (exam-preview.js, edit: true thì sửa chữ, sửa nhãn ngay trên nút). Sửa thì tăng ?v= ở hai chỗ đó và SOAN trong library.js. */
window.GBExamWords = (function () {
  'use strict';
  var CSS = ('#W .gbwb{position:sticky;top:0;z-index:6;display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px;padding:10px 0;background:#fff;border-bottom:1px solid #6B6F78}'
    + '#W .gbw1{box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;min-height:40px;max-width:100%;margin:0;padding:6px 12px;border:1px solid #6B6F78;border-radius:0;background:#fff;color:#16181D;font:600 15px/1.4 "Be Vietnam Pro",Arial,sans-serif;text-align:left;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none}'
    + '#W .gbw1 b::before,#W .gbw1 i::before{content:attr(data-w)}#W .gbw1 b{font-weight:700;color:#8A6100}#W .gbw1 i{font-style:normal;min-width:0;overflow-wrap:anywhere}#W .gbw1.used{background:#F3F2EF;color:#5F6B7A;border-color:#DDD9D0}#W .gbw1.used i{text-decoration:line-through}#W .gbw1:focus-visible{outline:2px solid #16181D;outline-offset:2px}'
    + '.gbwg{position:fixed;z-index:99999;pointer-events:none;box-shadow:0 6px 18px rgba(27,29,34,.28)}#W .gap.gbwo,.gap.gbwo{outline:2px solid #C98A1B!important;outline-offset:1px}'
    + '#W .gbwb.ed .gbw1{cursor:default;touch-action:auto;padding-right:0}#W .gbwb.ed :is(b,i){outline:0;min-width:14px;cursor:text;-webkit-user-select:text;user-select:text}#W .gbwb.ed :is(b,i)::before{content:none}#W .gbwb.ed :is(b,i):empty::before{content:attr(data-ph);color:#5F6B7A;font-weight:400}#W .gbwb.ed :is(b,i):focus{box-shadow:0 2px 0 #C98A1B}#W .gbwb.ed button{border:0;background:none;color:#16181D;font:600 14px/1 "Be Vietnam Pro",Arial,sans-serif;min-width:32px;min-height:36px;padding:0 8px;cursor:pointer}#W .gbwb.ed .add{text-decoration:underline;text-underline-offset:4px}'
    + 'html.is-ic #W .gbw1{font-size:inherit}@media(max-width:700px){#W .gbwb{gap:6px;padding:8px 0;max-height:34vh;overflow-y:auto}#W .gbw1{padding:6px 10px}}'
    /* Kiểu 2 (Bảo chọn 02/01/2027): mọi từ trong một khung, cột đều nhau; số cột do fit() tính */
    + '#W .gbwb.fr{display:grid;grid-template-columns:repeat(var(--c,3),minmax(0,1fr));gap:0;padding:0;border:1px solid #6B6F78}#W .fr .gbw1{width:100%;min-height:44px;justify-content:center;text-align:center;border:0;background:none}#W .fr.lb .gbw1{justify-content:flex-start;text-align:left}#W .fr .gbw1.used{background:none}#W .fr .gbw1:focus-visible{outline-offset:-3px}#W .fr.ms{display:flex}#W .fr.ms .gbw1{flex:none;width:max-content;max-width:none;white-space:nowrap}').replace(/#W /g, ':is(#qs,#pw) ');
  var val = function (w) { return w[0] || w[1]; }, low = function (s) { return String(s).trim().toLowerCase(); };
  function start(o) {
    o = o || {}; var E = !!o.edit, all = window.DATA.passages || window.DATA.parts || [], P = all.filter(function (p) { return p.words; }), last = null, B = [];
    all.forEach(function (p) { (p.sets || []).forEach(function (z) { B.push({ n: z.n, words: z.w, p: z.p, re: z.r }); }); }); if (!P.length && !B.length) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    var no = function (g) { return +(g.dataset.q || (/\d+/.exec(g.getAttribute('aria-label') || '') || [0])[0]); };
    var mine = function (S) { return [].slice.call(document.querySelectorAll(':is(#qs,#pw) .gap')).filter(function (g) { return !S.n || S.n.indexOf(no(g)) >= 0; }); }, gaps = function (S) { return mine(S).filter(function (g) { return !g.disabled; }); };
    var put = function (g, v) { if (!g || g.disabled) return; g.value = v; g.dispatchEvent(new Event('input', { bubbles: true })); paint(); };
    function give(w, g, S) {
      if (g && gaps(S).indexOf(g) < 0) return; var has = gaps(S).filter(function (x) { return low(x.value) === low(val(w)); })[0];
      if (!g) { if (has) return put(has, ''); g = last && last.isConnected && !last.value.trim() && gaps(S).indexOf(last) >= 0 ? last : gaps(S).filter(function (x) { return !x.value.trim() && x.offsetParent; })[0]; }
      if (g && S.n && !S.re && has && has !== g) put(has, ''); /* mỗi từ dùng một lần: kéo sang ô khác là dời đi */
      if (g) { put(g, val(w)); last = null; }
    }
    function paint() { document.querySelectorAll('.gbwb').forEach(function (x) { if (x._p) paint1(x); }); }
    function paint1(x) { var all = mine(x._p).map(function (g) { return low(g.value); }); x.querySelectorAll('.gbw1').forEach(function (c) { if (c._w) { var u = all.indexOf(low(val(c._w))) >= 0; if (c.classList.contains('used') !== u) c.classList.toggle('used', u); c.setAttribute('aria-pressed', u); } }); }
    /* IELTS: thả lên dòng, ô bảng có chỗ trống thì nhận ô gần ngón tay nhất */
    function near(t, e) { var r = t.closest('.notesline,.sentr,.qi,td'), L = r ? [].slice.call(r.querySelectorAll('.gap')) : [], d = function (g) { var b = g.getBoundingClientRect(); return Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2); }; return L.sort(function (a, b) { return d(a) - d(b); })[0] || null; }
    function chip(w, S) {
      var c = document.createElement('button'), i = document.createElement('i'), b; c.type = 'button'; c.className = 'gbw1'; c._w = w; if (w[0]) { b = document.createElement('b'); b.dataset.w = w[0]; c.append(b); } i.dataset.w = w[1]; c.append(i); c.setAttribute('aria-label', (w[0] ? w[0] + ', ' : '') + w[1]);
      var d = null, off = function () { if (d && d.g) d.g.remove(); if (d && d.on) d.on.classList.remove('gbwo'); d = null; };
      c.addEventListener('pointerdown', function (e) { if (e.button) return; off(); d = { x: e.clientX, y: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch (x) { /* trình duyệt cũ */ } });
      c.addEventListener('pointermove', function (e) {
        if (!d) return; if (!d.g) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; var r = c.getBoundingClientRect(); d.g = document.createElement('span'); d.g.className = 'gbwg'; d.g.textContent = (w[0] ? w[0] + '  ' : '') + w[1]; d.g.style.cssText = 'padding:8px 12px;background:#16181D;color:#fff;font:600 15px/1.4 "Be Vietnam Pro",Arial,sans-serif;max-width:' + Math.max(120, r.width) + 'px'; document.body.append(d.g); }
        e.preventDefault(); d.g.style.left = e.clientX + 10 + 'px'; d.g.style.top = e.clientY - 44 + 'px'; var t = document.elementFromPoint(e.clientX, e.clientY), z = t && t.closest('.gbox'), g = z && window.GBExamSpot ? window.GBExamSpot.gap(z) : t && (t.closest('.gap') || (S.n ? near(t, e) : (t.closest('.qi') || t).querySelector('.gap'))); if (g && (g.disabled || gaps(S).indexOf(g) < 0)) g = null; if (g !== d.on) { if (d.on) d.on.classList.remove('gbwo'); if (g) g.classList.add('gbwo'); d.on = g; }
      });
      c.addEventListener('pointerup', function () { var g = d && d.g, t = d && d.on; off(); if (g) { c._skip = true; setTimeout(function () { c._skip = false; }, 60); if (t) give(w, t, S); } }); c.addEventListener('pointercancel', off);
      c.addEventListener('click', function () { if (!c._skip) give(w, null, S); }); return c;
    }
    /* lúc soạn: gõ thẳng lên nút, × bỏ, Thêm từ; nhãn trống là bài điền từ, có nhãn là bài nối */
    function editor(box, p) {
      var tell = function (turn) { o.tell(p.n ? p.p : all.indexOf(p), p.words.map(function (w) { return w.slice(); }), turn || null); }, label = p.words.some(function (w) { return w[0]; });
      var draw = function (at) {
        box.replaceChildren(); p.words.forEach(function (w, k) {
          var c = document.createElement('span'), x = document.createElement('button'); c.className = 'gbw1';
          (label ? [0, 1] : [1]).forEach(function (j) { var f = document.createElement(j ? 'i' : 'b'); f.contentEditable = 'true'; f.spellcheck = false; f.textContent = w[j]; f.dataset.ph = j ? 'từ' : '?'; f.setAttribute('role', 'textbox'); f.setAttribute('aria-label', (j ? 'Từ ' : 'Nhãn ') + (k + 1)); f.addEventListener('input', function () { w[j] = f.textContent.replace(/\s+/g, ' ').trim().slice(0, j ? 200 : 5); tell(); }); f.addEventListener('focus', function () { f._was = val(w); }); f.addEventListener('blur', function () { if (f._was && val(w) && f._was !== val(w)) tell([[f._was, val(w)]]); f._was = ''; }); /* đáp án đang là chữ cũ thì đổi theo */ f.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (j) add(k + 1); } }); f.addEventListener('paste', function (e) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); }); c.append(f); });
          x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Bỏ từ ' + (k + 1)); x.onclick = function () { p.words.splice(k, 1); draw(); tell(); }; c.append(x); box.append(c);
        });
        var a = document.createElement('button'), l = document.createElement('button'); a.type = l.type = 'button'; a.className = l.className = 'add'; a.textContent = 'Thêm từ'; a.onclick = function () { add(p.words.length); }; l.textContent = label ? 'Bỏ nhãn' : 'Có nhãn'; l.onclick = function () { var was = p.words.map(val); label = !label; p.words.forEach(function (w, k) { w[0] = label ? 'abcdefghijklmnopqrstuvwxyz'.charAt(k) : ''; }); draw(); tell(p.words.map(function (w, k) { return [was[k], val(w)]; })); }; box.append(a, l);
        if (at != null) { var f = box.querySelectorAll('.gbw1')[at]; if (f) f.lastElementChild.previousElementSibling.focus(); }
      };
      var add = function (k) { p.words.splice(k, 0, [label ? 'abcdefghijklmnopqrstuvwxyz'.split('').filter(function (z) { return !p.words.some(function (w) { return low(w[0]) === z; }); })[0] || '' : '', '']); draw(k); tell(); }; draw();
    }
    /* số cột: từ dài nhất phải vừa một hàng, tối đa 8 cột, chia sao cho các hàng đều nhau */
    function fit(w) {
      var L = w.querySelectorAll('.gbw1'), n = L.length, W = w.clientWidth; if (!n || !W) return; var k = W + '/' + getComputedStyle(L[0]).fontSize; if (w._k === k) return; w._k = k; w.classList.add('ms');
      var m = Math.max.apply(null, [].map.call(L, function (c) { return c.getBoundingClientRect().width; })); w.classList.remove('ms'); var cap = Math.max(1, Math.min(8, Math.floor(W / Math.ceil(m)))); w.style.setProperty('--c', Math.ceil(n / Math.ceil(n / cap)));
    }
    var RO = !E && window.ResizeObserver ? new ResizeObserver(function (L) { L.forEach(function (x) { fit(x.target); }); }) : null; if (!E && document.fonts) document.fonts.ready.then(function () { document.querySelectorAll('.gbwb.fr').forEach(function (w) { w._k = ''; fit(w); }); });
    function bar(S) { var w = document.createElement('div'); w.className = 'gbwb' + (E ? ' ed edt' : ''); w._p = S; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Khung từ'); if (E) editor(w, S); else S.words.forEach(function (x) { if (x[1] || x[0]) w.append(chip(x, S)); }); if (!E) { w.classList.add('fr'); w.classList.toggle('lb', S.words.some(function (x) { return x[0]; })); if (RO) RO.observe(w); } return w; }
    /* IELTS: dưới lời dẫn của nhóm câu */
    function goB() {
      var add = false; B.forEach(function (S) {
        var g = mine(S)[0], G = g && g.closest('.grp,.gc'); if (!G || [].some.call(G.children, function (x) { return x._p === S; })) return; var w = bar(S), at = null;
        if (G.matches('.gc')) at = G.firstElementChild; else [].forEach.call(G.children, function (x) { if (x.matches('.gh,.gl,.legend')) at = x; }); if (at) at.after(w); else G.prepend(w); add = true;
      }); if (add && !E) paint();
    }
    function go() {
      if (B.length) { goB(); return; }
      var no = document.querySelector('#qs .qn[id]'), n = no && +no.id.slice(1), p = n && P.filter(function (z) { return n >= z.range[0] && n <= z.range[1]; })[0], old = document.querySelector('#qs .gbwb'); if (old && old._p === p) { if (!E) paint(); return; } if (old) old.remove(); if (!p) return;
      var it = document.querySelector('#qs .qi'), at = it.closest('.items') || it, w = bar(p); at.before(w); if (!E) paint();
    }
    if (!E) { document.addEventListener('gbaim', function (e) { last = e.detail; }); /* bấm số trên hình (exam-spot.js) là chọn ô đó cho từ bấm kế tiếp */ document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches(':is(#qs,#pw) .gap')) last = e.target; }); document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('.gap')) paint(); }); }
    var k = 0, t = setInterval(function () { var q = document.querySelector(B.length ? '#qs,#pw' : '#qs'); if (!q) { if (++k > 6000) clearInterval(t); return; } clearInterval(t); new MutationObserver(go).observe(B.length ? document.body : q, { childList: true, subtree: true }); go(); }, 40);
  }
  return { start: start };
})();
