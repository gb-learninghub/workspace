/* Trang đọc bài Lý thuyết soạn trong Học liệu: GBDoc.show(live, id, y).
   live: { title, parts: [{ t: tên mục, b: [['p', chữ, hình] | ['t', có hàng tiêu đề, [[[chữ, hình]]]]] }] }, hình là [[link, rộng, cao]] (exam-theory.js, pack).
   Dùng ở soan/doc-lesson.html (run.js nạp) và khung Điện thoại, iPad, Máy tính lúc soạn (exam-preview.js, có id, y là chỗ đang cuộn).
   Sửa file này thì tăng ?v= ở soan/run.js và exam-preview.js. */
window.GBDoc = (function () {
  'use strict';
  var CSS = '*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font:16px/1.6 Be Vietnam Pro,Arial,Helvetica,sans-serif;color:#1B1D22;background:#F3F2EF}'
    + '#dh{position:sticky;top:0;z-index:5;background:#1B1D22;color:#fff}#dh h1{font-size:18px;line-height:1.35;margin:0;padding:14px 20px}'
    + '#dn{display:flex;gap:4px;background:#fff;border-bottom:1px solid #E6E4DF;overflow-x:auto;padding:0 12px;scrollbar-width:none}#dn::-webkit-scrollbar{display:none}#dn a{flex:none;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:12px 10px 9px;border-bottom:3px solid transparent;color:#55524A;font-size:15px;text-decoration:none}#dn a[aria-current]{color:#1B1D22;font-weight:700;border-color:#E0A526}'
    + 'main{max-width:900px;margin:0 auto;padding:16px 12px 48px}section{background:#fff;border-radius:10px;box-shadow:0 1px 3px rgba(27,29,34,.08);padding:18px 20px 20px;margin:0 0 14px;scroll-margin-top:var(--dh,110px)}h2{font-size:20px;line-height:1.35;margin:0 0 12px}p{margin:0 0 8px;overflow-wrap:break-word}'
    + '.tw{overflow-x:auto;margin:10px 0 14px;border:1px solid #E6E4DF;border-radius:6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #E6E4DF;padding:8px 10px;text-align:left;vertical-align:top;overflow-wrap:break-word}tr>:first-child{border-left:0}tr>:last-child{border-right:0}tr:first-child>*{border-top:0}tr:last-child>*{border-bottom:0}th{background:#F7F6F3;font-size:15px}th,td.f{font-weight:700}.w4 td,.w4 th{min-width:130px}'
    + 'img{display:block;max-width:100%;height:auto;margin:6px 0;border-radius:4px}a:focus-visible{outline:3px solid #C9922B;outline-offset:-3px}'
    + '@media(max-width:640px){section{padding:16px 14px}td,th{padding:8px}}'
    + '@media(min-width:1024px){#dh h1{padding:16px 28px;font-size:20px}.wr{display:grid;grid-template-columns:280px minmax(0,1fr);align-items:start}#dn{position:sticky;top:var(--dh,60px);display:block;max-height:calc(100vh - var(--dh,60px));overflow:auto;background:none;border:0;padding:20px 0 20px 16px}#dn a{display:block;max-width:none;white-space:normal;padding:9px 12px;border:0;border-left:3px solid transparent;border-radius:0 6px 6px 0}#dn a[aria-current]{background:#fff;border-color:#E0A526}main{padding:20px 28px 60px;width:100%;margin:0}}'
    + '@media print{#dn{display:none}#dh{position:static;color:#000;background:none}section{box-shadow:none;padding:0;break-inside:auto}tr{break-inside:avoid}}';
  var el = function (t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  function pics(box, L) { (L || []).forEach(function (x) { if (!/^https?:/.test(x[0])) return; var m = el('img'); m.src = x[0]; m.alt = ''; if (x[1]) { m.width = x[1]; if (x[2]) m.height = x[2]; } box.append(m); }); }
  function table(b) {
    var W = Math.max.apply(null, b[2].map(function (r) { return r.length; })), w = el('div', 'tw' + (W > 3 ? ' w4' : '')), t = el('table'); if (W > 3) w.tabIndex = 0;
    b[2].forEach(function (r, i) { var tr = el('tr'); r.forEach(function (c) { var one = r.length === 1 && W > 1, d = el(b[1] && !i ? 'th' : 'td', one ? 'f' : '', c[0]); if (one) d.colSpan = W; pics(d, c[1]); tr.append(d); }); t.append(tr); });
    w.append(t); return w;
  }
  function show(live, id, y) {
    var P = live.parts || [], st = el('style'), h = el('header'), nav = el('nav'), wr = el('div', 'wr'), main = el('main'), t = el('h1'), wide = matchMedia('(min-width:1024px)');
    st.textContent = CSS; document.head.append(st); document.title = live.title; t.textContent = live.title; h.id = 'dh'; nav.id = 'dn'; nav.setAttribute('aria-label', 'Các mục'); h.append(t);
    P.forEach(function (p, i) {
      var s = el('section'), a = el('a'), g = el('h2'); s.id = 'm' + (i + 1); a.href = '#m' + (i + 1); a.textContent = g.textContent = p.t; s.append(g);
      a.onclick = function (e) { e.preventDefault(); go(i); tell(1); };
      p.b.forEach(function (b) { if (b[0] === 't') { s.append(table(b)); return; } var q = el('p', '', b[1]); pics(q, b[2]); s.append(q); }); nav.append(a); main.append(s);
    });
    /* điện thoại, iPad dọc: dải mục nằm trong thanh trên; máy rộng: cột bên trái */
    var place = function () { if (wide.matches) wr.prepend(nav); else h.append(nav); size(); }, size = function () { document.documentElement.style.setProperty('--dh', h.offsetHeight + 12 + 'px'); };
    wr.append(main); document.body.replaceChildren(h, wr); nav.hidden = P.length < 2; if (nav.hidden) nav.style.display = 'none', wr.style.display = 'block';
    var S = [].slice.call(main.children), A = [].slice.call(nav.children), now = -1, timer, hold = 0;
    function mark(i) { if (i === now || !A[i]) return; now = i; A.forEach(function (a, k) { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); var a = A[i], r = nav.getBoundingClientRect(), z = a.getBoundingClientRect(); if (wide.matches) { if (z.top < r.top || z.bottom > r.bottom) nav.scrollTop += z.top - r.top - 60; } else nav.scrollLeft += z.left - r.left - (r.width - z.width) / 2; }
    function go(i) { if (!S[i]) return; hold = Date.now() + 200; S[i].scrollIntoView(); mark(i); }
    function tell(moved) { if (id) parent.postMessage({ gbxem: id, moved: moved, at: { v: 'p', y: [scrollY, 0], part: Math.max(0, now) } }, '*'); }
    function seen() { if (Date.now() > hold) { var top = h.offsetHeight + 40, k = 0; S.forEach(function (s, i) { if (s.getBoundingClientRect().top <= top) k = i; }); if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && scrollY > 0) k = S.length - 1; mark(k); } clearTimeout(timer); timer = setTimeout(function () { tell(0); }, 120); }
    wide.addEventListener('change', place); addEventListener('resize', size); addEventListener('scroll', seen, { passive: true }); place(); mark(0);
    if (!id) return; addEventListener('message', function (e) { if (e.data && Number.isInteger(e.data.go) && e.data.go !== now) go(e.data.go); }); scrollTo(0, y || 0); parent.postMessage({ gbxem: id, ready: 1 }, '*');
  }
  return { show: show };
})();
