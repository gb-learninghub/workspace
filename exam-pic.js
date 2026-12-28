/* Hình trong đề soạn ở Học liệu, dùng chung cho mọi chương trình: trang học sinh (soan/run.js), bản xem lúc soạn (exam-preview.js) và lúc đăng (exam-publish.js).
   Trong nháp: câu, phần, bài đọc hay đoạn văn có hình thì có pic = [{src, w, h}] (w: bề rộng hiện ra, h: chiều cao ứng với w).
   Trong đề: pics = [[từ câu, đến câu, chỗ đặt, đoạn thứ mấy, [[src, w, h]], ghi A B C dưới hình]]. Chỗ đặt: q trong câu, g đầu nhóm câu, p trong bài đọc (0 là đầu bài), t đề Writing.
   Khung bài không có chỗ cho hình nên start() đặt vào sau khi khung vẽ; không thêm chữ nào để vị trí highlight không lệch.
   Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js. */
window.GBExamPic = (function () {
  'use strict';
  var bare = function (h) { return String(h || '').replace(/<[^>]*>/g, '').trim(); };
  var ok = function (o) { return ((o && o.pic) || []).filter(function (x) { return x.src; }).map(function (x) { return [x.src, x.w, x.h]; }); };
  /* nos: câu ở số nào trong đề -> câu trong nháp (khung de đánh số lại); null thì theo số trong nháp */
  function map(S, nos) {
    var L = [], add = function (a, b, k, i, A, lab) { if (A.length) L.push([a, b, k, i, A].concat(lab ? [1] : [])); }, no = new Map(), done = {};
    if (nos) Object.keys(nos).forEach(function (n) { if (!no.has(nos[n])) no.set(nos[n], +n); });
    var at = function (q) { return nos ? no.get(q) : q.n; }, span = function (qs) { var n = qs.map(at); return [Math.min.apply(null, n), Math.max.apply(null, n)]; };
    var text = function (T, r) { add(r[0], r[1], 'p', 0, ok(T)); T.paras.forEach(function (p, i) { add(r[0], r[1], 'p', i + 1, ok(p)); }); };
    S.parts.forEach(function (P) {
      if (S.skill === 'Writing') { add(P.label, 0, 't', 0, ok(P)); return; }
      if (!P.qs.length) return; var r = span(P.qs), T = S.texts && S.texts[P.t];
      if (T && !done[P.t]) { done[P.t] = 1; text(T, span(S.parts.reduce(function (a, z) { return z.t === P.t ? a.concat(z.qs) : a; }, []))); }
      if (!S.texts && P.paras.length && P.mode !== 'order' && P.mode !== 'list') text(P, r); else add(r[0], r[1], 'g', 0, P.paras.reduce(function (a, p) { return a.concat(ok(p)); }, ok(P)));
      P.qs.forEach(function (q) { var A = ok(q); add(at(q), at(q), 'q', 0, A, A.length > 1 && A.length === q.opts.length && q.opts.every(function (o, i) { return bare(o) === 'ABCDEFGH'[i]; })); });
    });
    return L;
  }
  /* Writing: khung có sẵn chỗ cho một hình (fig), điện thoại phóng to được; hình thứ hai trở đi thì đặt ngay dưới */
  function fig(P) { var A = ok(P); return A.length ? { fig: A[0][0] } : {}; }

  var CSS = '.gbpic{display:flex;flex-wrap:wrap;align-items:flex-start;gap:10px;margin:8px 0 14px;-webkit-user-select:none;user-select:none}@media(min-width:641px){.gbpic{margin-left:var(--il,0)}}.gbpic figure{margin:0;max-width:100%;text-align:center}.gbpic.l figure{flex:1 1 90px;width:auto!important}.gbpic.l figure::after{content:attr(data-l);font:700 14px Be Vietnam Pro,Arial,Helvetica,sans-serif;color:#1B1D22}.gbpic img{display:block;width:100%;height:auto;border-radius:6px;background:#fff;cursor:zoom-in}.gbpic img:focus-visible{outline:3px solid #C9922B;outline-offset:2px}#gbpz{position:fixed;inset:0;z-index:2147483000;background:#fff;display:flex;flex-direction:column}#gbpz>button{align-self:flex-end;flex:none;min-height:44px;margin:calc(8px + env(safe-area-inset-top)) 12px 8px;padding:0 20px;border:0;border-radius:999px;background:#1B1D22;color:#fff;font:600 15px Be Vietnam Pro,Arial,Helvetica,sans-serif;cursor:pointer}#gbpz>div{flex:1;min-height:0;overflow:auto;display:flex;padding:0 12px 12px}#gbpz img{margin:auto;width:100%;height:100%;object-fit:contain;cursor:zoom-in;flex:none}#gbpz.big img{width:220%;height:auto;object-fit:fill;cursor:zoom-out}';
  function zoom(src, back) {
    var z = document.createElement('div'), b = document.createElement('button'), s = document.createElement('div'), i = document.createElement('img'), shut = function () { z.remove(); removeEventListener('keydown', key, true); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }; z.id = 'gbpz'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Picture'); b.textContent = 'Close'; b.onclick = shut; i.src = src; i.alt = 'Picture'; i.onclick = function () { z.classList.toggle('big'); };
    s.append(i); z.append(b, s); document.body.append(z); b.focus(); addEventListener('keydown', key, true);
  }
  function start(L) {
    var st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function make(k) {
      var x = L[k], w = document.createElement('div'); w.className = 'gbpic' + (x[5] ? ' l' : ''); w.dataset.k = k; w.contentEditable = 'false';
      x[4].forEach(function (p, i) { if (x[2] === 't' && !i) return; /* hình đầu là #fig của khung */ var f = document.createElement('figure'), m = document.createElement('img'); m.src = p[0]; m.alt = 'Picture' + (x[4].length > 1 ? ' ' + 'ABCDEFGH'[i] : ''); m.draggable = false; m.tabIndex = 0; if (p[1] && p[2]) { m.width = p[1]; m.height = p[2]; } if (p[1]) f.style.cssText = 'width:' + p[1] + 'px;max-width:min(100%,' + p[1] + 'px)'; f.dataset.l = 'ABCDEFGH'[i]; f.append(m); w.append(f); });
      return w;
    }
    function go() {
      var pas = document.querySelector('#passage'), Q = {}, want = {}; all('#qs .qn,#pw .qn').forEach(function (e) { var n = parseInt(e.textContent, 10); if (n && !Q[n]) Q[n] = e; });
      var first = function (a, b) { for (var n = a; n <= b; n++) if (Q[n]) return Q[n]; return null; }, has = function (r, k) { return !!r.querySelector('.gbpic[data-k="' + k + '"]'); };
      L.forEach(function (x, k) {
        if (x[2] === 't') { var h = document.querySelector('#task h2'), f = document.querySelector('#fig'); if (!h || !f || h.textContent !== x[0] || has(f.closest('#task'), k)) return; f.style.maxWidth = x[4][0][1] + 'px'; f.after(make(k)); return; }
        var e = first(x[0], x[1]), c; if (!e) return;
        if (x[2] === 'p') {
          var P = pas ? all('.para', pas) : []; if (!P.length) return; want[k] = 1; if (has(pas, k)) return;
          c = P[Math.min(x[3], P.length) - 1]; if (c) c.after(make(k)); else P[0].before(make(k)); return;
        }
        if (x[2] === 'g') { c = e.closest('.grp,.gc'); if (!c || has(c, k)) return; var i = 0; while (c.children[i] && c.children[i].matches('.gh,.gl')) i++; c.insertBefore(make(k), c.children[i] || null); return; }
        if ((c = e.closest('.mq'))) { if (!has(c, k)) c.querySelector('.stem').after(make(k)); return; }
        c = e.closest('#pw') ? e.closest('.mrow,.sentr,.tb,.frm') : null; if (c) { if (!has(c.parentNode, k)) c.before(make(k)); return; }
        c = e.closest('.qi') || e.closest('.grp,.gc'); if (!c || has(c, k)) return; while (e.parentNode !== c) e = e.parentNode; var w = make(k), o = c.querySelector('.opt'), l = o ? Math.round(o.getBoundingClientRect().left - c.getBoundingClientRect().left) : 0; if (l > 0 && l < 90) w.style.setProperty('--il', l + 'px'); e.after(w); /* thẳng mép với các lựa chọn */
      });
      /* đổi sang bài đọc khác mà khung không vẽ lại: bỏ hình của bài cũ */
      if (pas) all('.gbpic', pas).forEach(function (w) { if (!want[w.dataset.k]) w.remove(); });
    }
    addEventListener('click', function (e) { var m = e.target.closest && e.target.closest('.gbpic img'); if (m && !document.body.classList.contains('ed-on')) { e.stopPropagation(); e.preventDefault(); zoom(m.src, m); } }, true);
    addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.gbpic img')) { e.stopPropagation(); e.preventDefault(); zoom(e.target.src, e.target); } }, true);
    new MutationObserver(go).observe(document.body, { childList: true, subtree: true }); go();
  }

  /* ---- lúc soạn: cắt đúng phần Bảo đã cắt trong Word, thu nhỏ hình quá lớn, đổi loại hình web không mở được. Trả về {blob, w, h, ext} hoặc báo lỗi khi không mở được hình ---- */
  async function shrink(f) {
    var src = f.b ? new Blob([f.b], { type: f.type }) : f, m = await createImageBitmap(src), c = f.cut || [0, 0, 0, 0], x = m.width * c[0], y = m.height * c[1], w = m.width * (1 - c[0] - c[2]), h = m.height * (1 - c[1] - c[3]); if (!(w >= 1 && h >= 1)) throw new Error('pic');
    var z = Math.min(1, 1600 / w, 2200 / h), EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }, W = Math.max(1, Math.round(w * z)), H = Math.max(1, Math.round(h * z));
    if (z === 1 && !f.cut && EXT[src.type] && src.size < 1.2e6) return { blob: src, w: W, h: H, ext: EXT[src.type] };
    var draw = function (t) { var k = document.createElement('canvas'), g = k.getContext('2d'); k.width = W; k.height = H; if (t === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } g.imageSmoothingQuality = 'high'; g.drawImage(m, x, y, w, h, 0, 0, W, H); return new Promise(function (r, no) { k.toBlob(function (b) { if (b) r(b); else no(new Error('pic')); }, t, 0.88); }); };
    var jpg = src.type === 'image/jpeg', b = await draw(jpg ? 'image/jpeg' : 'image/png'); if (!jpg && b.size > 9e5) { b = await draw('image/jpeg'); jpg = true; }
    return { blob: b, w: W, h: H, ext: jpg ? 'jpg' : 'png' };
  }
  return { map: map, fig: fig, start: start, shrink: shrink };
})();
