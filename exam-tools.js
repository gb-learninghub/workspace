/* Màn hình soạn một vùng (Bảo chốt 28/12/2026): phần của giáo viên nằm ngay trên trang đề lúc Sửa.
   File này chạy trong khung thiết bị (exam-preview.js nạp trước shim để nhận thao tác trước), chỉ trên máy tính:
   dưới câu đang chọn có Giải thích, Dẫn chứng, Hình, thêm, xóa, dời câu; cuối bài đọc có Thêm đoạn, Hình; bôi đen chữ thì thanh định dạng ở màn hình soạn (exam-fmt.js) áp lên vùng đó.
   Khung không giữ dữ liệu: màn hình soạn gửi { tools } cho câu đang chọn, khung gửi lại { act } (exam-editor.js, onAct). Chữ trong bài đọc vẫn đi đường cũ (sự kiện input).
   Học sinh không thấy gì ở đây. Sửa file thì tăng ?v= ở library.js (SOAN). */
window.GBExamTools = (() => {
  'use strict';
  const CSS = '.edt{box-sizing:border-box;margin:12px 0 0;padding:10px 0 2px;border-top:1px solid #6B6F78;font:400 14px/1.6 "Be Vietnam Pro",-apple-system,"Segoe UI",sans-serif;color:#16181D;text-align:left;cursor:default}.edt.fl{position:sticky;bottom:0;z-index:30;margin:16px 0 0;padding:12px 16px;background:#ECEAE4}'
    + '.edt .r{display:grid;grid-template-columns:84px minmax(0,1fr) auto;gap:4px 12px;align-items:baseline;padding:2px 0}.edt b{font-weight:600;color:#5F6B7A}.edt .x{min-height:22px;padding:1px 4px;margin:0 -4px;white-space:pre-wrap;outline:0;cursor:text;-webkit-user-select:text;user-select:text}.edt .x:hover{background:#F6F1E3}.edt .x:focus{background:#fff;box-shadow:0 0 0 2px #16181D}.edt .x:empty:before{content:"Chưa có";color:#5F6B7A}'
    + '.edt .a{display:flex;gap:0 20px;padding-top:4px}.edt .mw{position:relative}.edt .mb:after{content:"";width:6px;height:6px;margin:-3px 0 0 7px;border:solid;border-width:0 2px 2px 0;transform:rotate(45deg)}.edt .m{position:absolute;z-index:31;bottom:100%;left:-14px;min-width:132px;background:#16181D;padding:6px 14px;box-shadow:0 8px 24px rgba(0,0,0,.25)}.edt .m[hidden]{display:none}.edt .m button{display:flex;width:100%;min-height:36px;color:#fff;text-decoration:none}.edt .m button:hover{color:#E5C16B}.edt button{all:unset;box-sizing:border-box;min-height:32px;display:inline-flex;align-items:center;font-size:14px;font-weight:700;color:#16181D;text-decoration:underline;text-underline-offset:4px;cursor:pointer;white-space:nowrap}.edt button.q{font-weight:400;white-space:normal;min-height:0;line-height:1.6}.edt button:hover{color:#8A6100}.edt button:focus-visible,.edt-bn button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}'
    + ':is(#a#a#a,html) .ed-now{background:#ECEAE4!important;box-shadow:0 0 0 8px #ECEAE4!important;border-radius:0!important}:is(#a#a#a,html) .ed-now .qn:not(.x){background:#16181D!important;color:#fff!important}'
    + '.edt-bn{position:fixed;z-index:90;left:50%;top:12px;transform:translateX(-50%);display:flex;gap:16px;align-items:center;max-width:94vw;box-sizing:border-box;padding:8px 16px;background:#16181D;color:#fff;font:600 14px/1.4 "Be Vietnam Pro",-apple-system,sans-serif;white-space:nowrap}.edt-bn button{all:unset;cursor:pointer;color:#E5C16B;text-decoration:underline;text-underline-offset:4px}'
    + '.edt-bn[hidden]{display:none!important}.ed-pick #passage [data-ed]{cursor:text;background:#FBF6E6}'
    + 'body:not(.edt-g) #lk button:not([data-k=lw]){display:none!important}' /* tay cầm cỡ chữ, khoảng cách, số cột đè lên chữ: chỉ hiện khi mở bảng Chỉnh giao diện */
    + ':is(#a#a#a,html) #qs .sbar{position:static!important}' /* lúc Sửa: thanh Submit của IELTS không ghim đáy, khỏi che hàng nút dưới câu */
    + ':is(#a#a#a,html) .lk-ed #split,:is(#a#a#a,html).lk-ed #split{background:#E6E4DF!important}:is(#a#a#a,html) .lk-ed #split:hover,:is(#a#a#a,html).lk-ed #split:hover{background:#C9922B!important}' /* vạch chia nhạt, rê chuột mới vàng */
    + '.edt-gp,.edt-ln{position:fixed;z-index:40;box-sizing:border-box}.edt-gp{width:18px;height:28px;cursor:grab;touch-action:none;padding:5px;background:radial-gradient(circle,#8A8F98 1.2px,transparent 1.7px) 0 0/4px 6px content-box content-box}.edt-gp:hover,.edt-dg .edt-gp{background-image:radial-gradient(circle,#8A6100 1.4px,transparent 1.9px)}.edt-gp[hidden],.edt-ln[hidden]{display:none}.edt-rn{position:fixed;z-index:60;box-sizing:border-box;height:36px;padding:0 8px;border:0;border-radius:0;outline:0;background:#fff;box-shadow:0 0 0 2px #16181D;font:600 15px "Be Vietnam Pro",sans-serif;color:#16181D}.edt-tb .tabs .tab{cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}.tab.ed-mv{opacity:.45}.edt-un{position:fixed;z-index:61;height:36px;line-height:36px;font:400 14px/36px "Be Vietnam Pro",sans-serif;color:#5F6B7A;pointer-events:none}:is(#a#a#a,html) .edt-hd .edt-he{cursor:text!important}:is(#a#a#a,html) .edt-hd .edt-he:is(:hover,:focus-visible){box-shadow:0 2px 0 #E0AE3E;outline:0}.edt-ln{height:3px;background:#C9922B;pointer-events:none}.ed-gr .qn{cursor:grab}.edt-dg,.edt-dg *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}.edt-dg .ed-mv{opacity:.45}'
    + '@media(max-width:700px){.edt .r{grid-template-columns:minmax(0,1fr) auto}.edt .r>b{grid-column:1/-1}}@media print{.edt{display:none}}';
  const $ = s => document.querySelector(s), all = (s, r) => [...(r || document).querySelectorAll(s)], mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let tell = null, T = null, box = null, tail = null, pick = false, bn = null, seen = '', hot = null, typed = false, down = false, wait = false;
  const paneOf = () => $('#qs') || $('#pw'), text = () => $('#passage') || $('#task'), b1 = (t, act, lab, c) => { const b = mk('button', c, t); b.type = 'button'; if (lab) b.setAttribute('aria-label', lab); b.onclick = typeof act === 'function' ? act : () => tell({ act, n: T.n }); return b; };
  const say = f => f.dispatchEvent(new Event('input', { bubbles: true })), marksOf = () => all('#passage mark[data-q="' + (T && T.m) + '"]');

  /* đang nhấn chuột (bấm hay kéo đáp án) thì đợi thả ra mới vẽ, để chữ dưới tay không nhảy; vẽ xong thì giữ câu đang bấm ở nguyên chỗ */
  function draw() {
    if (!T) return; if (down) { wait = true; return; } const h = T.n ? hostOf(T.n) : null, P = paneOf(), y = h && P && P.contains(h) ? h.getBoundingClientRect().top : null; paint();
    if (y != null && h.isConnected) { const d = h.getBoundingClientRect().top - y; if (d) P.scrollTop += d; }
  }
  /* Mock: khung Student's notes (exam-notes.js), lúc Sửa thì ẩn cho đề rộng ra; bật, tắt bằng thẻ ở mép phải, màn hình soạn nhớ lần chọn. Mở Kiểu chữ, Bố cục thì luôn hiện để canh đúng bề ngang học sinh thấy */
  const notes = () => { if (T && window.GBExamNotes) window.GBExamNotes.edit({ on: !!(T.grip || T.notes), lock: !!T.grip, tap: v => { T.notes = v; tell({ act: 'notes', v }); } }); };
  function paint() {
     document.body.classList.toggle('edt-g', !!T.grip); document.body.classList.toggle('edt-tb', !!T.tabs); if (T.tabs) tabsOf().forEach(t => { t.title = 'Bấm đúp để đổi tên' + (T.tabs.length > 1 ? '. Kéo để đổi vị trí' : ''); }); notes(); hot.textContent = T.m ? '#passage#passage mark[data-q="' + T.m + '"]{background:#F7E3A6!important}' : '';
    if (box && box.contains(document.activeElement) && +box.dataset.m === T.m && box.dataset.no === T.no) { box.dataset.late = '1'; return; } /* đang gõ giải thích thì không vẽ lại */
    const keep = box; box = null; if (keep) keep.remove();
    if (T.n) {
      box = mk('div', 'edt'); box.dataset.m = T.m; box.dataset.no = T.no; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Phần của giáo viên, câu ' + T.no);
      ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'touchstart', 'touchend', 'keydown', 'keyup', 'input', 'paste'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
      const row = (t, ...x) => { const r = mk('div', 'r'); r.append(mk('b', '', t), ...x); box.append(r); }, x = mk('div', 'x'); x.contentEditable = 'plaintext-only'; if (x.contentEditable !== 'plaintext-only') x.contentEditable = 'true'; x.spellcheck = false; x.textContent = T.exp; x.setAttribute('role', 'textbox'); x.setAttribute('aria-multiline', 'true'); x.setAttribute('aria-label', 'Giải thích câu ' + T.no);
      x.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
      x.addEventListener('input', () => { if (!x.textContent.trim()) x.textContent = ''; T.exp = x.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); tell({ act: 'exp', n: T.n, v: T.exp }); }); x.addEventListener('blur', () => { if (box && box.dataset.late) { delete box.dataset.late; setTimeout(draw); } }); row('Giải thích', x);
      if (T.read) { if (T.ev) row('Dẫn chứng', b1('“' + T.ev + '”', show, 'Xem dẫn chứng trong bài đọc', 'q'), b1('Bỏ', off, 'Bỏ dẫn chứng câu ' + T.no)); else if (pick) row('Dẫn chứng', mk('span', '', 'Bôi đen câu trong bài đọc'), b1('Thôi', () => picking(false), 'Thôi gắn dẫn chứng')); else row('Dẫn chứng', b1('Gắn câu', () => picking(true), 'Gắn câu trong bài đọc làm dẫn chứng câu ' + T.no)); }
      /* một hàng: Thêm câu, Xóa câu, Hình, việc ít dùng nằm trong Khác */
      const a = mk('div', 'a'), a2 = mk('div', 'm'), more = mk('div', 'mw'), mb = b1('Khác', () => { a2.hidden = !a2.hidden; mb.setAttribute('aria-expanded', !a2.hidden); }, '', 'mb'); a2.hidden = true; mb.setAttribute('aria-expanded', 'false'); more.append(mb, a2); more.addEventListener('keydown', e => { if (e.key === 'Escape' && !a2.hidden) { a2.hidden = true; mb.setAttribute('aria-expanded', 'false'); mb.focus(); } });
      if (T.edit) a.append(b1('Thêm câu', 'add', 'Thêm câu sau câu ' + T.no), b1('Xóa câu', 'del', 'Xóa câu ' + T.no)); a.append(b1(T.pics ? 'Hình (' + T.pics + ')' : 'Hình', 'pic', 'Hình của câu ' + T.no)); if (T.move) a2.append(b1('Chuyển câu', 'move', 'Chuyển câu ' + T.no + ' sang phần khác')); if (T.up) a2.append(b1('Lên', 'up', 'Dời câu ' + T.no + ' lên')); if (T.down) a2.append(b1('Xuống', 'down', 'Dời câu ' + T.no + ' xuống')); if (T.optAdd) a2.append(b1('Thêm lựa chọn', 'optadd')); if (T.optDel) a2.append(b1('Bỏ ' + T.optDel, 'optdel')); if (a2.children.length) a.append(more); box.append(a);
    }
    if (tail) { tail.remove(); tail = null; }
    if (T.para) { tail = mk('div', 'edt'); tail.style.marginTop = '20px'; ['click', 'pointerdown', 'mousedown', 'mouseup', 'pointerup', 'keydown'].forEach(t => tail.addEventListener(t, e => e.stopPropagation())); const a = mk('div', 'a'); a.append(b1('Thêm đoạn', 'addpara'), b1(T.picp ? 'Hình (' + T.picp + ')' : 'Hình', 'picp', 'Hình trong bài đọc')); tail.append(a); }
    place();
  }
  /* chỗ của phần giáo viên: ngay dưới câu; câu nằm trong bảng, trong dòng chữ thì ghim ở đáy khung câu hỏi */
  function hostOf(n) { const t = document.getElementById('q' + n) || all('#qs .qn,#pw .qn').find(z => parseInt(z.textContent, 10) === n); return t && t.closest('.mq,.qi'); }
  function place() { if (down) return; /* đang kéo thì đừng dời */
    if (!T) return; notes(); headMark(); const P = paneOf(), h = T.n ? hostOf(T.n) : null, flat = h && !h.closest('table,.sentr,.mrow,.flowstep') && all('.qn', h).length === 1 && (h.matches('.mq') || getComputedStyle(h).display === 'block'), to = flat ? h : P;
    all('.ed-now').forEach(z => { if (z !== h || !flat) z.classList.remove('ed-now'); }); if (flat && !h.classList.contains('ed-now')) h.classList.add('ed-now');
    if (box && to && (box.parentNode !== to || to.lastElementChild !== box)) { box.classList.toggle('fl', !flat); to.append(box); }
    const p = text(); if (tail && p && (tail.parentNode !== p || p.lastElementChild !== tail)) p.append(tail); seat();
  }
  /* ---- kéo câu đổi vị trí: tay cầm chấm ở lề trái câu đang rê hoặc đang chọn, hoặc nắm ngay số câu. T.mv: các dãy câu đổi chỗ được cho nhau (cùng một phần) ---- */
  let gp = null, ln = null, hv = null, dg = null, mute = false; const HOST = '.mq,.qi', nIn = h => { const t = h && h.querySelector('.qn'); return t ? parseInt(/^q\d/.test(t.id) ? t.id.slice(1) : t.textContent, 10) || 0 : 0; }, rowOf = n => n && T && (T.mv || []).find(L => L.includes(n)), seen1 = L => { const H = L.map(n => ({ n, h: hostOf(n) })).filter(x => x.h && x.h.offsetParent); return new Set(H.map(x => x.h)).size === H.length ? H : []; };
  const canMv = h => { const n = nIn(h), L = rowOf(n); return L && seen1(L).some(x => x.h === h) ? n : 0; };
  function seat() {
    if (!gp) return; const h = dg && dg.on ? dg.h : hv && hv.isConnected ? hv : T && T.n ? hostOf(T.n) : null, P = paneOf(), ok = !!h && !!P && canMv(h); gp.hidden = !ok; all('.ed-gr').forEach(z => { if (z !== h || !ok) z.classList.remove('ed-gr'); }); if (!ok) return; if (!h.classList.contains('ed-gr')) h.classList.add('ed-gr');
    const q = h.querySelector('.qn').getBoundingClientRect(), p = P.getBoundingClientRect(), y = q.top + q.height / 2 - 14; gp.style.left = Math.max(p.left, q.left - 25) + 'px'; gp.style.top = y + 'px'; if (y < p.top - 6 || y > p.bottom - 22) gp.hidden = true;
  }
  function aim() { const O = dg.H.filter(x => x.h !== dg.h), k = O.findIndex(x => { const r = x.h.getBoundingClientRect(); return dg.y < r.top + r.height / 2; }), at = k < 0 ? O.length : k, z = O[Math.min(at, O.length - 1)].h.getBoundingClientRect(); dg.to = k < 0 ? dg.L.filter(n => n !== dg.n).indexOf(O[O.length - 1].n) + 1 : dg.L.filter(n => n !== dg.n).indexOf(O[k].n); ln.hidden = dg.to === dg.L.indexOf(dg.n); ln.style.left = z.left + 'px'; ln.style.width = z.width + 'px'; ln.style.height = ''; ln.style.top = (k < 0 ? z.bottom : z.top) - 2 + 'px'; seat(); }
  function lift() { dg.on = true; hv = null; dg.h.classList.add('ed-mv'); document.body.classList.add('edt-dg'); getSelection().removeAllRanges(); const P = paneOf(); dg.roll = setInterval(() => { const r = P.getBoundingClientRect(), v = dg.y < r.top + 50 ? -12 : dg.y > r.bottom - 50 ? 12 : 0; if (v) { P.scrollTop += v; aim(); } }, 16); aim(); }
  function land(ok) { const g = dg; dg = null; if (!g) return; clearInterval(g.roll); if (!g.on) return; g.h.classList.remove('ed-mv'); document.body.classList.remove('edt-dg'); ln.hidden = true; mute = true; setTimeout(() => { mute = false; }, 60); seat(); if (ok && g.to !== g.L.indexOf(g.n)) tell({ act: 'sort', n: g.n, to: g.to }); }
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  /* ---- hàng tab các phần ở đầu trang đề: bấm đúp để đổi tên, kéo để đổi vị trí. T.tabs: [tên, tên tự đặt] theo thứ tự tab; IELTS không có ---- */
  let tg = null, tabHit = null, ren = false; const tabsOf = () => all('#hd .tabs .tab'), tabAt = e => T && T.tabs && e.target.closest ? tabsOf().indexOf(e.target.closest('#hd .tabs .tab')) : -1;
  /* ô gõ đè lên đúng chỗ đang bấm: Enter hoặc bấm ra ngoài là xong, Esc là thôi. o: { v, auto, max, name, w, unit } */
  function typeAt(at, o, done) {
    if (!at || ren) return; const n = mk('input', 'edt-rn'), r = at.getBoundingClientRect(), w = Math.max(o.w || 180, o.unit ? 0 : r.width + 40), x0 = o.left ? r.left - 8 : r.left + r.width / 2 - w / 2; n.value = o.v; n.placeholder = o.auto; n.maxLength = o.max; n.spellcheck = false; n.setAttribute('aria-label', o.name); n.style.width = w + 'px'; n.style.left = Math.max(8, Math.min(innerWidth - w - 8, x0)) + 'px'; const hh = o.left ? Math.max(36, r.height + 4) : 36; n.style.height = hh + 'px'; n.style.top = r.top + r.height / 2 - hh / 2 + 'px'; ren = true;
    const u = o.unit ? mk('span', 'edt-un', o.unit) : null; if (u) { n.inputMode = 'numeric'; n.style.paddingRight = '48px'; u.style.left = parseFloat(n.style.left) + w - 44 + 'px'; u.style.top = n.style.top; }
    const end = ok => { if (!ren) return; ren = false; const x = n.value.trim(); n.remove(); if (u) u.remove(); if (ok && x !== o.v) done(x); };
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'input', 'paste', 'keyup'].forEach(k => n.addEventListener(k, e => e.stopPropagation())); n.addEventListener('keydown', e => { e.stopPropagation(); if (!e.isComposing && /^(?:Enter|Escape)$/.test(e.key)) { e.preventDefault(); end(e.key === 'Enter'); } }); n.addEventListener('blur', () => end(true)); document.body.append(n, ...(u ? [u] : [])); n.focus(); n.select();
  }
  function tabName(i) { const t = tabsOf()[i], [v, auto] = (T.tabs || [])[i] || []; if (!t || v == null) return; t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); typeAt(t, { v, auto, max: 40, name: 'Tên phần' }, x => tell({ act: 'tabname', i, v: x })); }
  /* đầu trang đề: bấm vào tên đề, đồng hồ để sửa. T.head: { nm, auto, min, amin }, min trống là đề chạy theo audio */
  const HEAD = '#hd .brand', CLK = '#tm,#clock', headAt = e => { const t = T && T.head && e.target.closest ? e.target.closest(HEAD + ',' + CLK) : null; return t && (t.matches(HEAD) || T.head.min) ? t : null; };
  function headEdit(t) {
    const H = T.head; if (t.matches(HEAD)) typeAt(t, { v: H.nm || H.auto, auto: H.auto, max: 80, name: 'Tên đề', w: 300, left: true }, v => tell({ act: 'headname', v }));
    else typeAt(t, { v: String(H.min), auto: String(H.amin), max: 3, name: 'Số phút làm bài', w: 112, unit: 'phút' }, v => tell({ act: 'headmins', v }));
  }
  const headMark = () => { document.body.classList.toggle('edt-hd', !!(T && T.head)); if (T && T.head) all(HEAD + ',' + CLK).forEach(t => { if (!t.matches(HEAD) && !T.head.min) return; t.classList.add('edt-he'); t.tabIndex = 0; t.title = t.matches(HEAD) ? 'Bấm để đổi tên đề' : 'Bấm để đổi số phút'; }); };
  function tabAim(x, y) { const g = tg, O = g.H.filter(t => t !== g.el), R = O.map(t => t.getBoundingClientRect()); let k = R.findIndex(r => y < r.top || (y < r.bottom && x < r.left + r.width / 2)); if (k < 0) k = O.length; g.to = k; const r = R[Math.min(k, O.length - 1)]; ln.hidden = k === g.i; ln.style.width = '3px'; ln.style.height = r.height + 'px'; ln.style.top = r.top + 'px'; ln.style.left = (k < O.length ? r.left - 3 : r.right) + 'px'; }
  function tabEnd(ok) { const g = tg; tg = null; if (!g || !g.on) return; g.el.classList.remove('ed-mv'); document.body.classList.remove('edt-dg'); ln.hidden = true; ln.style.height = ''; mute = true; setTimeout(() => { mute = false; }, 60); if (ok && g.to !== g.i) tell({ act: 'tabsort', i: g.i, to: g.to }); }
  function drags() {
    gp = mk('div', 'edt-gp'); gp.title = 'Kéo để đổi vị trí câu'; gp.setAttribute('aria-hidden', 'true'); gp.hidden = true; ln = mk('div', 'edt-ln'); ln.hidden = true; document.body.append(gp, ln); let raf = 0; const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; seat(); }); }; addEventListener('scroll', soon, true); addEventListener('resize', soon);
  }
  const show = () => { const m = marksOf()[0]; if (!m) return; look(); m.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, look = () => { const p = $('#passage'), v = $('.mvb[data-v="p"]'); if (p && !p.offsetParent && v) v.click(); };
  function off() { const F = new Set(); marksOf().forEach(m => { const f = m.closest('[data-ed]'); m.replaceWith(...m.childNodes); if (f) F.add(f); }); F.forEach(say); }
  function picking(v) { pick = v; document.body.classList.toggle('ed-pick', v); bn.hidden = true; if (v) { bn.firstChild.textContent = 'Bôi đen câu làm dẫn chứng cho câu ' + T.no; getSelection().removeAllRanges(); look(); } draw(); /* câu và bài đọc cùng thấy thì nhắc ngay ở hàng Dẫn chứng; điện thoại, iPad dọc đang ở khung bài đọc thì mới hiện dải nhắc */ if (v) bn.hidden = !!(box && box.offsetParent); }
  /* vùng đang bôi đen, nằm trọn trong một ô chữ */
  const area = () => { const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0), up = n => (n.nodeType === 1 ? n : n.parentNode).closest('[data-ed]'), f = up(r.startContainer); return f && f === up(r.endContainer) ? { f, r } : null; };
  /* nới ra cho trọn chữ, bỏ khoảng trắng hai đầu */
  function wrap(z) {
    const { f, r } = z, w = /[\p{L}\p{N}'’-]/u, c = r.startContainer, e = r.endContainer; let i = r.startOffset, j = r.endOffset;
    if (c.nodeType === 3) { while (i < c.data.length && /\s/.test(c.data[i])) i++; while (i > 0 && w.test(c.data[i - 1]) && w.test(c.data[i] || '')) i--; r.setStart(c, i); }
    if (e.nodeType === 3) { while (j > 0 && /\s/.test(e.data[j - 1])) j--; while (j < e.data.length && w.test(e.data[j]) && w.test(e.data[j - 1] || '')) j++; r.setEnd(e, j); }
    if (r.toString().trim().length < 3) return; const m = mk('mark'); m.dataset.q = T.m; m.append(r.extractContents()); r.insertNode(m); getSelection().removeAllRanges(); picking(false); say(f);
  }
  function after() {
    const z = area(); if (pick) { if (z && z.f.closest('#passage .para')) wrap(z); return; }
  }
  /* báo cho thanh định dạng: chữ đang đứng, đang bôi đen có kiểu gì */
  let due = 0; const F = window.GBExamFmt, report = () => { due = 0; if (!tell) return; const v = F.state(), g = getSelection(), c = v && g.rangeCount && !g.isCollapsed ? g.getRangeAt(0).getBoundingClientRect() : null, at2 = c && c.width ? [c.left, c.top, c.right, c.bottom].map(Math.round) : null, j = JSON.stringify([v, at2]); if (j !== seen) { seen = j; tell({ sel: v, at2 }); } }, format = (k, v) => { if (!F.act(k, v)) return; typed = false; /* Cmd Z ngay sau đó là hoàn tác của màn hình soạn */ report(); };
  const paraOf = e => { const p = e.target.closest && e.target.closest('#passage .para'); return p ? all('#passage .para').indexOf(p) : -1; }, numAt = e => { const q = e.target.closest && e.target.closest('.qi,.mq'), t = q && q.querySelector('.qn'); return t ? parseInt(t.id ? t.id.slice(1) : t.textContent, 10) || 0 : 0; };
  const files = (e, D) => { const f = D ? [...D.files] : []; if (!f.length) return false; e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'files', n: numAt(e), i: paraOf(e), files: f }); return true; };

  function start(t) {
    tell = t; const st = mk('style', '', CSS); hot = mk('style'); document.head.append(st, hot);
    bn = mk('div', 'edt-bn'); bn.setAttribute('role', 'status'); bn.append(mk('span'), b1('Thôi', () => picking(false))); bn.hidden = true;
document.body.append(bn);
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); drags(); draw();
  }
  if (window.parent !== window) {
    addEventListener('selectionchange', () => { if (tell && !due) due = setTimeout(report, 60); }, true); addEventListener('scroll', () => { if (tell && !due && !getSelection().isCollapsed) due = setTimeout(report, 60); }, true);
    addEventListener('message', e => {
      if (e.source === parent && e.data && e.data.fmt && tell) { format(e.data.fmt[0], e.data.fmt[1]); return; } if (e.source !== parent || !e.data || !e.data.tools) return; const was = T; T = e.data.tools; if (pick && (!was || was.m !== T.m)) picking(false); if (!tell) return; draw();
      if (T.focus) setTimeout(() => { const h = T.focus === 'para' ? all('#passage .para [data-ed],#task [data-ed]').pop() : T.focus === 'title' ? $('#passage h2[data-ed],#passage h2 [data-ed]') : T.n && (h1 => h1 && (h1.querySelector('.qt [data-ed],.stem[data-ed],.stem [data-ed],[data-ed]') || h1.querySelector('input.gap')))(hostOf(T.n)); if (h) { h.focus(); h.scrollIntoView({ block: 'nearest' }); } }, 80);
    });
    
    addEventListener('pointerup', e => { if (tell && !(e.target.closest && e.target.closest('.edt-bn'))) setTimeout(after); }, true);
    addEventListener('dragover', e => { if (tell && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); }, true);
    addEventListener('drop', e => { if (tell) files(e, e.dataTransfer); }, true);
    addEventListener('focusin', () => { typed = false; }, true); addEventListener('input', () => { typed = true; }, true);
    addEventListener('paste', e => {
      if (!tell || !e.target.closest || e.target.closest('.edt')) return; const D = e.clipboardData, t = D.getData('text/plain'); if (!t.trim() && files(e, D)) return;
      const f = e.target.closest('[data-ed]'), i = paraOf(e); if (f && i >= 0 && !f.textContent.trim() && /\S\s*\n\s*\S/.test(t)) { e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'paste', i, v: t }); }
    }, true);
    addEventListener('keydown', e => {
      if (!tell) return; if (e.key === 'Escape' && pick) { picking(false); return; }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && /^[zy]$/i.test(e.key) && !typed) { e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'undo', v: e.shiftKey || /y/i.test(e.key) ? 1 : -1 }); return; } /* đang gõ dở thì để trình duyệt tự lùi */
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^s$/i.test(e.key)) { e.preventDefault(); return; } /* đã tự lưu, không để trình duyệt hỏi lưu trang */
      { const f = e.target.closest && e.target.closest('[data-ed]'), k = f && !e.isComposing && F.keyOf(e); if (k) { if (e.key === 'Tab' && ((F.state() || {}).blk || 0) < 2) return; e.preventDefault(); e.stopImmediatePropagation(); format(k[0], k[1]); return; } if (f && e.key === 'Escape') { f.blur(); return; } }
      const f = e.key === 'Backspace' && e.target.closest && e.target.closest('[data-ed]'), i = f ? paraOf(e) : -1; if (i >= 0 && !f.textContent.trim() && all('#passage .para').length > 1) { e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'delpara', i }); }
    }, true);
  }
  /* nghe ngay lúc nạp, trước khung bài: khung giữ hết sự kiện chuột trong đề */
  const up = e => { if (!down || e.type === 'pointermove' && e.buttons) return; down = false; /* thả ngoài khung thì biết nhờ lần rê kế tiếp không còn nhấn nút */ if (wait) { wait = false; setTimeout(draw, 30); } }; addEventListener('pointerdown', e => { down = !(e.target.closest && e.target.closest('.edt')); }, true); ['pointerup', 'pointercancel', 'pointermove'].forEach(t => addEventListener(t, up, true));
  let hp = null; addEventListener('pointerdown', e => { hp = [e.clientX, e.clientY]; if (!tell || !gp || e.button || !e.target.closest) return; { const i = tabAt(e), H = tabsOf(); if (i >= 0 && H.length > 1) { tg = { i, to: i, H, el: H[i], x: e.clientX, y: e.clientY, id: e.pointerId }; e.stopImmediatePropagation(); /* không để exam-pos.js kéo cả cụm */ return; } } const g = e.target === gp, h = g ? (hv && hv.isConnected ? hv : hostOf(T.n)) : e.target.closest('.qn') && e.target.closest(HOST), n = h && canMv(h); if (!n) return; const L = rowOf(n); dg = { n, h, L, H: seen1(L), x0: e.clientX, y0: e.clientY, y: e.clientY, id: e.pointerId, el: e.target }; if (g) stop(e); }, true);
  addEventListener('pointermove', e => {
    if (tg) { if (e.pointerId !== tg.id) return; if (!e.buttons) { tabEnd(false); return; } if (!tg.on) { if (Math.hypot(e.clientX - tg.x, e.clientY - tg.y) < 6) return; tg.on = true; tg.el.classList.add('ed-mv'); document.body.classList.add('edt-dg'); try { tg.el.setPointerCapture(tg.id); } catch (x) { /* con trỏ đã thả */ } } tabAim(e.clientX, e.clientY); stop(e); return; }
    if (dg) { if (e.pointerId !== dg.id) return; if (!e.buttons) { land(false); return; } dg.y = e.clientY; if (!dg.on) { if (Math.hypot(e.clientX - dg.x0, e.clientY - dg.y0) < 5) return; try { dg.el.setPointerCapture(dg.id); } catch (x) { /* con trỏ đã thả */ } lift(); } else aim(); stop(e); return; }
    if (!gp || e.buttons || e.target === gp || !e.target.closest) return; const h = e.target.closest(HOST); if (h && h !== hv && canMv(h)) { hv = h; seat(); }
  }, true);
  addEventListener('pointerup', e => { if (dg && dg.on || tg && tg.on) stop(e); land(true); tabEnd(true); }, true); addEventListener('pointercancel', () => { land(false); tabEnd(false); }, true);
  addEventListener('click', e => { if (mute) { stop(e); return; } { const t = tell && headAt(e); if (t) { if (hp && Math.hypot(e.clientX - hp[0], e.clientY - hp[1]) >= 6) return; /* vừa kéo nút sang chỗ khác */ stop(e); headEdit(t); return; } } const i = tell ? tabAt(e) : -1, z = tabHit; tabHit = null; if (e.detail === 2 && z && e.timeStamp - z.t < 600) { stop(e); tabName(z.i); } else if (i >= 0) { if (e.detail === 1) tabHit = { i, t: e.timeStamp }; tell({ act: 'tabgo', i }); /* cột trái theo ngay, kể cả khi vừa đổi phần xong */ } }, true);
  addEventListener('keydown', e => { if (tell && e.key === 'Enter') { const t = headAt(e); if (t) { stop(e); headEdit(t); return; } } if (tg && tg.on && e.key === 'Escape') { stop(e); tabEnd(false); return; } if (tell && e.altKey && /^Arrow(?:Left|Right)$/.test(e.key)) { const i = tabAt(e), to = i + (e.key === 'ArrowLeft' ? -1 : 1); if (i >= 0 && tabsOf()[to]) { stop(e); tell({ act: 'tabsort', i, to }); return; } } if (dg && dg.on && e.key === 'Escape') { stop(e); land(false); } }, true);
  return { start };
})();
