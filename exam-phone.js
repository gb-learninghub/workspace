/* Cách làm bài của đề soạn trong Học liệu, chạy trong khung Mock, Practice, mọi loại máy: số câu mỗi lần, chọn xong tự qua câu, vuốt, hàng số câu; riêng điện thoại có bài đọc và câu hỏi chia đôi.
   Mục nào đang bật là do exam-look.js đưa vào (theo loại máy và dạng bài), mặc định thì trang giữ nguyên như khung gốc. In-class, IELTS không áp dụng.
   Chữ trên thanh ‹ Question 3 › vẽ bằng CSS để không tính vào vị trí ký tự của highlight. */
window.GBExamPhone = (() => {
  'use strict';
  const norm = u => ({ view: u && u.view === 'split' ? 'split' : 'tab', per: u && [1, 2, 5].includes(u.per) ? u.per : 0, swipe: u && /^(?:q|part)$/.test(u.swipe) ? u.swipe : 'off', next: u && u.next === 'go' ? 'go' : 'stay', nums: u && u.nums === 'hide' ? 'hide' : 'show' });

  const CSS = '@media(max-width:700px){'
    + 'body[data-ph-view=split]:not(.nopass) .mv{display:none!important}body[data-ph-view=split] #main:not(.nop){display:flex!important;flex-direction:column!important}'
    + 'body[data-ph-view=split] #main:not(.nop) #passage{display:block!important;flex:0 0 45%!important;height:45%!important;padding-bottom:16px!important}body[data-ph-view=split] #main:not(.nop) #qs{display:block!important;flex:1 1 0!important;min-height:0!important;border-top:2px solid #111;padding-bottom:24px!important}}'
    + 'body[data-ph-nums=hide] #tiles{visibility:hidden}@media(max-width:700px){body[data-ph-nums=hide] #tiles{display:none!important}}'
    + 'body.ph-one #qs:not(.single) .qi:not(.ph-cur),body.ph-one #qs:not(.single) .grp:not(:has(.ph-cur)){display:none!important}'
    + '.ph-bar{position:sticky;z-index:3;background:#fff;display:flex;align-items:center;justify-content:space-between;height:48px;font-size:16px;font-weight:600}.ph-bar span:before{content:attr(data-t)}.ph-bar button{width:48px;height:44px;border:0;background:none;color:#111;font-size:24px;cursor:pointer}.ph-bar button:disabled{opacity:.25;cursor:default}#qs.single .ph-bar{display:none}'
    + 'body[data-ph-swipe=q] #main,body[data-ph-swipe=part] #main{touch-action:pan-y pinch-zoom}';

  let U = norm(), cur = 0, ready = false, mouse = false, lock = 0;
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], mob = () => innerWidth <= 700, main = () => $('#main');
  const nums = () => all('#qs .qi .qn[id]').map(e => +e.id.slice(1)), /* câu chọn nhiều đáp án chiếm nhiều số (2–3): số nào cũng về đúng câu đó */ head = n => { if (document.getElementById('q' + n)) return n; const e = all('#qs .qn.wide').find(z => { const r = z.textContent.split('–').map(Number); return n >= r[0] && n <= r[1]; }); return e ? +e.id.slice(1) : n; }, slot = n => { const e = document.getElementById('q' + head(n)); return e && e.closest('.qi'); };
  const tabs = () => all('.tabs .tab'), part = () => tabs().findIndex(b => b.classList.contains('on'));
  const popped = () => $('#qs').classList.contains('single'), nop = () => main().classList.contains('nop'), split = () => U.view === 'split' && mob(), reading = () => mob() && !nop() && !split() && main().dataset.v === 'p';
  const tile = n => all('#tiles .tg.cur .tile').find(b => b.textContent === String(n));

  /* các câu đang bày: mỗi lần U.per câu, tính từ đầu phần */
  const page = (L, n) => { const i = Math.max(0, L.indexOf(n)), a = i - i % U.per; return L.slice(a, a + U.per); };
  /* câu điền từ không có đề: khung.css ẩn chữ Blank (1), chữ vẫn nằm trong trang để highlight không lệch. Chọn đáp án thì trang dựng lại riêng câu đó nên phải nhìn cả bên trong */
  const blank = () => all('#qs .qi>.qt>span:not(.qn)').forEach(s => { if (/^Blank \(\d+\)$/.test(s.textContent.trim())) s.parentNode.classList.add('no-st'); });
  /* vẽ lại sau mỗi lần trang bài dựng khung câu hỏi */
  function sync() {
    const qs = $('#qs'); if (!qs) return; const L = nums(), one = U.per > 0; if (!L.includes(cur)) cur = L[0] || 0; const G = one && cur ? page(L, cur) : [];
    document.body.classList.toggle('ph-one', one); const old = qs.querySelector('.ph-bar'); if (old) old.remove();
    const now = G.map(slot); all('#qs .qi').forEach(q => q.classList.toggle('ph-cur', now.includes(q))); if (!one || !cur) return;
    const p = part(), bar = document.createElement('div'), mk = (t, l, d, off) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l); b.disabled = off; b.onclick = () => step(d); return b; }, s = document.createElement('span'), t = G.length > 1 ? 'Questions ' + G[0] + '–' + G[G.length - 1] : 'Question ' + G[0], pad = getComputedStyle(qs).paddingTop;
    bar.className = 'ph-bar'; bar.style.cssText = 'top:-' + pad + ';margin:-' + pad + ' 0 6px'; s.dataset.t = t; s.setAttribute('role', 'text'); s.setAttribute('aria-label', t); bar.append(mk('‹', 'Previous question', -1, p === 0 && G[0] === L[0]), s, mk('›', 'Next question', 1, p === tabs().length - 1 && G[G.length - 1] === L[L.length - 1])); qs.prepend(bar); if (watch) watch.takeRecords();
  }
  function show(n) {
    n = head(n);
    const same = U.per > 0 && page(nums(), cur).includes(n); cur = n; const q = slot(n); if (!q) return; const box = $('#qs'); if (U.per > 0 && !same) { sync(); const f = document.body.dataset.lkLay === 'full' && !mob() && !nop() && box.querySelector('.ph-bar'); if (f) f.scrollIntoView(); else box.scrollTop = 0; return; }
    const r = q.getBoundingClientRect(), b = box.getBoundingClientRect(); if (U.per > 0 && r.top >= b.top + 48 && r.bottom <= b.bottom) return;
    box.scrollTo({ top: box.scrollTop + r.top - b.top - (U.per > 0 ? 60 : 12), behavior: 'smooth' });
  }
  function turn(d, edge) { const T = tabs(), i = part() + d; if (!T[i]) return false; T[i].click(); const L = nums(); cur = edge && d < 0 ? L[L.length - 1] : L[0]; if (edge && !reading()) show(cur); else sync(); return true; }
  /* qua câu trước, câu sau; hết phần thì sang phần kế nếu cross */
  function step(d, cross = true, each = false) {
    if (popped()) { const b = all('#qs .popbar button'); if (!cross) { const L = nums(), n = L.find(x => slot(x).classList.contains('pn')); if (n === L[L.length - 1]) return; } if (b.length > 2) b[d < 0 ? 1 : 2].click(); return; }
    const L = nums(); if (reading()) { const t = tile(L.includes(cur) ? cur : L[0]); if (t) t.click(); return; }
    if (!U.per) { const q = slot(cur), r = q && q.getBoundingClientRect(), b = $('#qs').getBoundingClientRect(); if (!r || r.bottom < b.top || r.top > b.bottom) cur = L.find(n => slot(n).getBoundingClientRect().bottom > b.top + 40) || L[0]; }
    const at = L.indexOf(cur), i = U.per && !each ? at - at % U.per + d * U.per : at + d; if (L[i] != null) show(L[i]); else if (cross) turn(d, true);
  }

  let watch = null;
  function start() {
    ready = true; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    watch = new MutationObserver(sync); watch.observe($('#qs'), { childList: true }); blank(); new MutationObserver(blank).observe($('#qs'), { childList: true, subtree: true }); addEventListener('resize', sync);
    /* bấm số câu hoặc chỗ trống: chia đôi thì cuộn khung dưới; từng câu mà đang ở Questions thì đổi câu tại chỗ */
    document.addEventListener('click', e => {
      if (!e.target.closest) return; const t = e.target.closest('#tiles .tile'), b = e.target.closest('#passage .bl'); if (!t && !b) return;
      if (popped() || !(split() || (U.per && !reading()))) return; const n = t ? +t.textContent : +b.dataset.b; if (!slot(n)) return; e.stopPropagation(); e.preventDefault(); show(n);
    }, true);
    /* chọn xong đáp án */
    document.addEventListener('click', e => {
      const o = U.next === 'go' && e.target.closest && e.target.closest('#qs .opt'), q = o && o.closest('.qi'), t = q && q.querySelector('.qn'); if (!t || o.classList.contains('sel')) return;
      const n = +t.id.slice(1), my = ++lock; setTimeout(() => { const now = slot(n); if (my !== lock || !now || !now.querySelector('.opt.sel')) return; const w = now.querySelector('.qn.wide'), r = w && w.textContent.split('–').map(Number); if (r && now.querySelectorAll('.opt.sel').length <= r[1] - r[0]) return; /* chọn nhiều: đủ số đáp án mới qua câu */ cur = n; step(1, false, true); }, 350);
    }, true);
    /* vuốt ngang; trong Xem thử thì kéo chuột cũng tính là vuốt */
    let s = null; const box = main(), from = (x, y, el) => { s = U.swipe !== 'off' && x > 24 && x < innerWidth - 24 && !(el.closest && el.closest('input,textarea,select')) ? { x, y, t: Date.now() } : null; };
    const to = (x, y, m) => { const z = s; s = null; if (!z) return; const dx = x - z.x, dy = y - z.y; if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || Date.now() - z.t > 800) return; const g = getSelection(); if (!g.isCollapsed) { if (!m) return; g.removeAllRanges(); } lock++; if (U.swipe === 'part') turn(dx < 0 ? 1 : -1, false); else step(dx < 0 ? 1 : -1); };
    box.addEventListener('touchstart', e => { if (e.touches.length > 1) s = null; else from(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true }); box.addEventListener('touchend', e => { const t = e.changedTouches[0]; to(t.clientX, t.clientY); }, { passive: true }); box.addEventListener('touchcancel', () => { s = null; });
    box.addEventListener('pointerdown', e => { if (mouse && e.pointerType === 'mouse') from(e.clientX, e.clientY, e.target); }); addEventListener('pointerup', e => { if (mouse && e.pointerType === 'mouse') to(e.clientX, e.clientY, 1); });
  }
  /* o.mouse: cho kéo chuột thay vuốt (Xem thử) */
  function set(u, o) {
    U = norm(u); if (o && o.mouse) mouse = true; if (!ready) start(); const b = document.body.dataset;
    ['view', 'swipe', 'nums'].forEach(k => { b['ph' + k[0].toUpperCase() + k.slice(1)] = U[k]; });
    if ((split() || U.per && !mob()) && popped()) { const x = $('#qs .popbar .x'); if (x) x.click(); } sync();
  }
  return { norm, set };
})();
