/* Nút Ẩn, hiện khung Student's notes ở trang làm bài Mock của đề soạn trong Học liệu (Bảo yêu cầu 28/12/2026).
   Khung gốc của Mock cố định bên phải, không tắt được; ẩn thì đề rộng ra, ghi chú đã viết vẫn giữ. Nhớ theo máy ở localStorage.gb_mock_notes.
   Điện thoại (đến 700px) không có khung này nên không có nút. Lúc soạn, thao tác Sửa thì exam-tools.js điều khiển qua GBExamNotes.edit. Nạp ở soan/run.js và exam-preview.js. */
(function () {
  'use strict';
  const K = 'gb_mock_notes', WIDE = matchMedia('(min-width:701px)'), $ = s => document.querySelector(s);
  let on = true, ed = null, had = false, nt = null, css = null; try { on = localStorage[K] !== 'off'; } catch (e) { /* bị chặn: chỉ nhớ trong lúc mở trang */ }
  const CSS = '@media(min-width:701px){.edt-nn :is(#qnp,#np){display:none!important}.edt-nn :is(#main,#pg){margin-right:32px!important}}.edt-nt{all:unset;box-sizing:border-box;position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:41;width:28px;padding:14px 0;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;background:#16181D;color:#fff;font:600 13px/1 "Be Vietnam Pro",-apple-system,sans-serif;cursor:pointer}.edt-nt:hover{color:#E5C16B}.edt-nt:focus-visible{outline:2px solid #C9922B;outline-offset:2px}.edt-nt.on{right:4px;transform:none;width:auto;min-height:36px;padding:0 12px;writing-mode:horizontal-tb;background:none;color:#16181D;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:4px}.edt-nt.on:hover{color:#8A6100}.edt-nt[hidden]{display:none}@media print{.edt-nt{display:none}}';
  function sync() {
    if (!document.body || !window.DATA || window.DATA.mode !== 'mock') return;
    const p = $('#np'), q = $('#qnp'), fx = !!p && p.classList.contains('fx'), B = document.body.classList, v = ed ? ed.on : on;
    if (!WIDE.matches || !q && !fx && !had) { if (nt) nt.hidden = true; return; }
    if (!css) { css = document.createElement('style'); css.textContent = CSS; document.head.append(css); }
    B.toggle('edt-nn', !v); if (fx !== v && (fx || had)) { had = true; p.classList.toggle('fx', v); B.toggle('np-open', v); dispatchEvent(new Event('resize')); }
    if (!nt) {
      nt = document.createElement('button'); nt.className = 'edt-nt'; nt.type = 'button'; ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(t => nt.addEventListener(t, e => e.stopPropagation()));
      nt.onclick = e => { e.stopPropagation(); if (ed) { ed.on = !ed.on; ed.tap(ed.on); } else { on = !on; try { localStorage[K] = on ? 'on' : 'off'; } catch (x) { /* bị chặn */ } } sync(); }; document.body.append(nt);
    }
    const r = v ? (q || p).getBoundingClientRect() : null, t = v ? 'Ẩn' : "Student's notes", top = r ? r.top + 4 + 'px' : '', hide = !!(ed && ed.lock);
    if (nt.hidden !== hide) nt.hidden = hide; if (nt.classList.contains('on') !== v) nt.classList.toggle('on', v); if (nt.textContent !== t) { nt.textContent = t; nt.setAttribute('aria-label', v ? "Ẩn Student's notes" : "Hiện Student's notes"); } if (nt.style.top !== top) nt.style.top = top;
  }
  /* o: { on, lock (ẩn nút), tap(bật hay tắt) } */
  window.GBExamNotes = { edit(o) { ed = o; sync(); },
    /* đề khóa Student's notes ở Mock (live.lockn, Bảo yêu cầu 28/12/2026): không khung, không nút, không dòng hướng dẫn; áp cho mọi khung kể cả IELTS */
    off() {
      const st = document.createElement('style'); st.textContent = "html body :is(#np#np,#npt#npt,#qnp#qnp,#qnx#qnx,.edt-nt,.ib[title=\"Student's notes\"],#sp#sp>.nt,ul.intro li:has(.nthi),.xn-no):not(#_){display:none!important}@media(min-width:701px){html body :is(#main#main,#pg#pg):not(#_){margin-right:0!important}}"; (document.head || document.documentElement).append(st);
      const hide = () => { document.querySelectorAll('#np,#npt,#qnp,#sp>.nt').forEach(x => { if (x.style.getPropertyPriority('display') !== 'important') x.style.setProperty('display', 'none', 'important'); }); if (WIDE.matches) document.querySelectorAll('#main,#pg').forEach(x => { if (parseFloat(getComputedStyle(x).marginRight) > 0) x.style.setProperty('margin-right', '0', 'important'); }); /* CSS của từng khung có chỗ mạnh hơn nên đặt thẳng vào thẻ */ document.querySelectorAll('.ov li:not(.xn-no)').forEach(x => { if (/Student.s notes/.test(x.textContent)) x.classList.add('xn-no'); }); }, run = () => { hide(); new MutationObserver(hide).observe(document.body, { childList: true, subtree: true }); }; if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
    } };
  const go = () => { new MutationObserver(sync).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', sync); sync(); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
