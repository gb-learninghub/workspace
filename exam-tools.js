/* Màn hình soạn một vùng (Bảo chốt 28/12/2026): phần của giáo viên nằm ngay trên trang đề lúc Sửa.
   File này chạy trong khung thiết bị (exam-preview.js nạp trước shim để nhận thao tác trước), chỉ trên máy tính:
   dưới câu đang chọn có Giải thích, Dẫn chứng, Hình, thêm, xóa, dời câu; cuối bài đọc có Thêm đoạn, Hình; bôi đen chữ thì thanh định dạng ở màn hình soạn (exam-fmt.js) áp lên vùng đó.
   Khung không giữ dữ liệu: màn hình soạn gửi { tools } cho câu đang chọn, khung gửi lại { act } (exam-editor.js, onAct). Chữ trong bài đọc vẫn đi đường cũ (sự kiện input).
   Học sinh không thấy gì ở đây. Sửa file thì tăng ?v= ở library.js (SOAN). */
window.GBExamTools = (() => {
  'use strict';
  const CSS = '.edt{box-sizing:border-box;margin:12px 0 0;padding:10px 0 2px;border-top:1px solid #6B6F78;font:400 14px/1.6 "Be Vietnam Pro",-apple-system,"Segoe UI",sans-serif;color:#16181D;text-align:left;cursor:default}.edt.fl{position:sticky;bottom:0;z-index:30;margin:16px 0 0;padding:12px 16px;background:#ECEAE4}'
    + '.edt .r{display:grid;grid-template-columns:84px minmax(0,1fr) auto;gap:4px 12px;align-items:baseline;padding:2px 0}.edt b{font-weight:600;color:#5F6B7A}.edt .x{min-height:22px;padding:1px 4px;margin:0 -4px;white-space:pre-wrap;outline:0;cursor:text;-webkit-user-select:text;user-select:text}.edt .x:hover{background:#F6F1E3}.edt .x:focus{background:#fff;box-shadow:0 0 0 2px #16181D}.edt .x:empty:before{content:"Chưa có";color:#5F6B7A}'
    + '.edt .a{display:flex;flex-wrap:wrap;gap:2px 20px;padding-top:4px}.edt button{all:unset;box-sizing:border-box;min-height:32px;display:inline-flex;align-items:center;font-size:14px;font-weight:700;color:#16181D;text-decoration:underline;text-underline-offset:4px;cursor:pointer;white-space:nowrap}.edt button.q{font-weight:400;white-space:normal;min-height:0;line-height:1.6}.edt button:hover{color:#8A6100}.edt button:focus-visible,.edt-bn button:focus-visible{outline:2px solid #C9922B;outline-offset:2px}'
    + ':is(#a#a#a,html) .ed-now{background:#ECEAE4!important;box-shadow:0 0 0 8px #ECEAE4!important;border-radius:0!important}:is(#a#a#a,html) .ed-now .qn:not(.x){background:#16181D!important;color:#fff!important}'
    + '.edt-bn{position:fixed;z-index:90;left:50%;top:12px;transform:translateX(-50%);display:flex;gap:16px;align-items:center;max-width:94vw;box-sizing:border-box;padding:8px 16px;background:#16181D;color:#fff;font:600 14px/1.4 "Be Vietnam Pro",-apple-system,sans-serif;white-space:nowrap}.edt-bn button{all:unset;cursor:pointer;color:#E5C16B;text-decoration:underline;text-underline-offset:4px}'
    + '.edt-nn :is(#qnp,#np){display:none!important}.edt-nn :is(#main,#pg){margin-right:32px!important}.edt-nt{all:unset;box-sizing:border-box;position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:41;width:28px;padding:14px 0;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;background:#16181D;color:#fff;font:600 13px/1 "Be Vietnam Pro",-apple-system,sans-serif;cursor:pointer}.edt-nt:hover{color:#E5C16B}.edt-nt:focus-visible{outline:2px solid #C9922B;outline-offset:2px}.edt-nt.on{right:12px;transform:none;width:auto;padding:6px 0;writing-mode:horizontal-tb;background:none;color:#16181D;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:4px}.edt-nt[hidden]{display:none}'
    + '.edt-bn[hidden]{display:none!important}.ed-pick #passage [data-ed]{cursor:text;background:#FBF6E6}'
    + 'body:not(.edt-g) #lk button:not([data-k=lw]){display:none!important}' /* tay cầm cỡ chữ, khoảng cách, số cột đè lên chữ: chỉ hiện khi mở bảng Chỉnh giao diện */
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
  /* Mock: khung Student's notes cố định, lúc Sửa thì ẩn cho đề rộng ra; bật, tắt bằng thẻ ở mép phải (Bảo yêu cầu 28/12/2026), màn hình soạn nhớ lần chọn. Mở Chữ cả phần, Bố cục thì luôn hiện để canh đúng bề ngang học sinh thấy */
  let had = false, nt = null;
  function notes() {
    if (!T || !window.DATA || window.DATA.mode !== 'mock') return; const on = !!(T.grip || T.notes), p = $('#np'), q = $('#qnp'), fx = !!p && p.classList.contains('fx'), B = document.body.classList; if (!q && !fx && !had) { if (nt) nt.hidden = true; return; }
    B.toggle('edt-nn', !on); if (fx !== on && (fx || had)) { had = true; p.classList.toggle('fx', on); B.toggle('np-open', on); dispatchEvent(new Event('resize')); }
    if (!nt) { nt = mk('button', 'edt-nt'); nt.type = 'button'; ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(t => nt.addEventListener(t, e => e.stopPropagation())); nt.onclick = e => { e.stopPropagation(); T.notes = !T.notes; notes(); tell({ act: 'notes', v: T.notes }); }; document.body.append(nt); }
    const r = on ? (q || p).getBoundingClientRect() : null, t = on ? 'Ẩn' : "Student's notes", top = r ? r.top + 8 + 'px' : ''; nt.hidden = !!T.grip; nt.classList.toggle('on', on); if (nt.textContent !== t) nt.textContent = t; nt.setAttribute('aria-label', on ? "Ẩn Student's notes" : "Hiện Student's notes"); if (nt.style.top !== top) nt.style.top = top;
  }
  function paint() {
     document.body.classList.toggle('edt-g', !!T.grip); notes(); hot.textContent = T.m ? '#passage#passage mark[data-q="' + T.m + '"]{background:#F7E3A6!important}' : '';
    if (box && box.contains(document.activeElement) && +box.dataset.m === T.m && box.dataset.no === T.no) { box.dataset.late = '1'; return; } /* đang gõ giải thích thì không vẽ lại */
    const keep = box; box = null; if (keep) keep.remove();
    if (T.n) {
      box = mk('div', 'edt'); box.dataset.m = T.m; box.dataset.no = T.no; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Phần của giáo viên, câu ' + T.no);
      ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'touchstart', 'touchend', 'keydown', 'keyup', 'input', 'paste'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
      const row = (t, ...x) => { const r = mk('div', 'r'); r.append(mk('b', '', t), ...x); box.append(r); }, x = mk('div', 'x'); x.contentEditable = 'plaintext-only'; if (x.contentEditable !== 'plaintext-only') x.contentEditable = 'true'; x.spellcheck = false; x.textContent = T.exp; x.setAttribute('role', 'textbox'); x.setAttribute('aria-multiline', 'true'); x.setAttribute('aria-label', 'Giải thích câu ' + T.no);
      x.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
      x.addEventListener('input', () => { if (!x.textContent.trim()) x.textContent = ''; T.exp = x.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); tell({ act: 'exp', n: T.n, v: T.exp }); }); x.addEventListener('blur', () => { if (box && box.dataset.late) { delete box.dataset.late; setTimeout(draw); } }); row('Giải thích', x);
      if (T.read) { if (T.ev) row('Dẫn chứng', b1('“' + T.ev + '”', show, 'Xem dẫn chứng trong bài đọc', 'q'), b1('Bỏ', off, 'Bỏ dẫn chứng câu ' + T.no)); else row('Dẫn chứng', b1('Gắn câu trong bài đọc', () => picking(true))); }
      const a = mk('div', 'a'); a.append(b1(T.pics ? 'Hình (' + T.pics + ')' : 'Hình', 'pic', 'Hình của câu ' + T.no)); if (T.edit) a.append(b1('Thêm câu', 'add', 'Thêm câu sau câu ' + T.no), b1('Xóa câu', 'del', 'Xóa câu ' + T.no)); if (T.up) a.append(b1('Lên', 'up', 'Dời câu ' + T.no + ' lên')); if (T.down) a.append(b1('Xuống', 'down', 'Dời câu ' + T.no + ' xuống')); if (T.optAdd) a.append(b1('Thêm lựa chọn', 'optadd')); if (T.optDel) a.append(b1('Bỏ ' + T.optDel, 'optdel')); box.append(a);
    }
    if (tail) { tail.remove(); tail = null; }
    if (T.para) { tail = mk('div', 'edt'); tail.style.marginTop = '20px'; ['click', 'pointerdown', 'mousedown', 'mouseup', 'pointerup', 'keydown'].forEach(t => tail.addEventListener(t, e => e.stopPropagation())); const a = mk('div', 'a'); a.append(b1('Thêm đoạn', 'addpara'), b1(T.picp ? 'Hình (' + T.picp + ')' : 'Hình', 'picp', 'Hình trong bài đọc')); tail.append(a); }
    place();
  }
  /* chỗ của phần giáo viên: ngay dưới câu; câu nằm trong bảng, trong dòng chữ thì ghim ở đáy khung câu hỏi */
  function hostOf(n) { const t = document.getElementById('q' + n) || all('#qs .qn,#pw .qn').find(z => parseInt(z.textContent, 10) === n); return t && t.closest('.mq,.qi'); }
  function place() { if (down) return; /* đang kéo thì đừng dời */
    if (!T) return; notes(); const P = paneOf(), h = T.n ? hostOf(T.n) : null, flat = h && !h.closest('table,.sentr,.mrow,.flowstep') && all('.qn', h).length === 1 && (h.matches('.mq') || getComputedStyle(h).display === 'block'), to = flat ? h : P;
    all('.ed-now').forEach(z => { if (z !== h || !flat) z.classList.remove('ed-now'); }); if (flat && !h.classList.contains('ed-now')) h.classList.add('ed-now');
    if (box && to && (box.parentNode !== to || to.lastElementChild !== box)) { box.classList.toggle('fl', !flat); to.append(box); }
    const p = text(); if (tail && p && (tail.parentNode !== p || p.lastElementChild !== tail)) p.append(tail);
  }
  const show = () => { const m = marksOf()[0]; if (!m) return; look(); m.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, look = () => { const p = $('#passage'), v = $('.mvb[data-v="p"]'); if (p && !p.offsetParent && v) v.click(); };
  function off() { const F = new Set(); marksOf().forEach(m => { const f = m.closest('[data-ed]'); m.replaceWith(...m.childNodes); if (f) F.add(f); }); F.forEach(say); }
  function picking(v) { pick = v; document.body.classList.toggle('ed-pick', v); bn.hidden = !v; if (v) { bn.firstChild.textContent = 'Bôi đen câu làm dẫn chứng cho câu ' + T.no; getSelection().removeAllRanges(); look(); } }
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
  let due = 0; const F = window.GBExamFmt, report = () => { due = 0; if (!tell) return; const v = F.state(), j = JSON.stringify(v); if (j !== seen) { seen = j; tell({ sel: v }); } }, format = (k, v) => { if (!F.act(k, v)) return; typed = false; /* Cmd Z ngay sau đó là hoàn tác của màn hình soạn */ report(); };
  const paraOf = e => { const p = e.target.closest && e.target.closest('#passage .para'); return p ? all('#passage .para').indexOf(p) : -1; }, numAt = e => { const q = e.target.closest && e.target.closest('.qi,.mq'), t = q && q.querySelector('.qn'); return t ? parseInt(t.id ? t.id.slice(1) : t.textContent, 10) || 0 : 0; };
  const files = (e, D) => { const f = D ? [...D.files] : []; if (!f.length) return false; e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'files', n: numAt(e), i: paraOf(e), files: f }); return true; };

  function start(t) {
    tell = t; const st = mk('style', '', CSS); hot = mk('style'); document.head.append(st, hot);
    bn = mk('div', 'edt-bn'); bn.setAttribute('role', 'status'); bn.append(mk('span'), b1('Thôi', () => picking(false))); bn.hidden = true;
document.body.append(bn);
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); draw();
  }
  if (window.parent !== window) {
    addEventListener('selectionchange', () => { if (tell && !due) due = setTimeout(report, 60); }, true);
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
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^[biu]$/i.test(e.key) && e.target.closest && e.target.closest('[data-ed]')) { e.preventDefault(); e.stopImmediatePropagation(); format(e.key.toLowerCase()); return; }
      const f = e.key === 'Backspace' && e.target.closest && e.target.closest('[data-ed]'), i = f ? paraOf(e) : -1; if (i >= 0 && !f.textContent.trim() && all('#passage .para').length > 1) { e.preventDefault(); e.stopImmediatePropagation(); tell({ act: 'delpara', i }); }
    }, true);
  }
  /* nghe ngay lúc nạp, trước khung bài: khung giữ hết sự kiện chuột trong đề */
  const up = e => { if (!down || e.type === 'pointermove' && e.buttons) return; down = false; /* thả ngoài khung thì biết nhờ lần rê kế tiếp không còn nhấn nút */ if (wait) { wait = false; setTimeout(draw, 30); } }; addEventListener('pointerdown', e => { down = !(e.target.closest && e.target.closest('.edt')); }, true); ['pointerup', 'pointercancel', 'pointermove'].forEach(t => addEventListener(t, up, true));
  return { start };
})();
