/* Giao diện điện thoại của đề soạn trong Học liệu: danh sách mục chỉnh được (bảng Chỉnh giao diện trong exam-preview.js dùng)
   và phần áp lên trang làm bài (chạy trong khung Mock, Practice; chỉ khi màn hình từ 700px trở xuống).
   Mặc định là giá trị ghi ở cuối mục, không ghi thì là lựa chọn đầu tiên; để mặc định thì trang giữ nguyên như khung gốc. In-class không áp dụng.
   Lưu: mẫu chung ở app_settings khoá exam_phone_ui, riêng từng đề ở draft.ui = { own, set }. */
window.GBExamPhone = (() => {
  'use strict';
  const ITEMS = [
    ['fs', 'Cỡ chữ', [['s', 'Nhỏ'], ['m', 'Vừa'], ['l', 'Lớn']], 'm'],
    ['gap', 'Khoảng cách', [['s', 'Gọn'], ['m', 'Vừa'], ['l', 'Thoáng']], 'm'],
    ['opt', 'Đáp án', [['auto', 'Tự động'], ['1', '1 cột'], ['2', '2 cột']]],
    ['view', 'Bài đọc và câu hỏi', [['tab', 'Hai nút'], ['split', 'Chia đôi']]],
    ['list', 'Câu hỏi', [['all', 'Cả danh sách'], ['one', 'Từng câu']]],
    ['swipe', 'Vuốt ngang', [['off', 'Tắt'], ['q', 'Qua câu'], ['part', 'Qua phần']]],
    ['next', 'Chọn xong đáp án', [['stay', 'Đứng yên'], ['go', 'Tự qua câu kế']]],
    ['nums', 'Hàng số câu', [['show', 'Hiện'], ['hide', 'Ẩn']]]
  ];
  const norm = u => { const r = {}; ITEMS.forEach(([k, , L, def]) => { const v = u && u[k]; r[k] = L.some(x => x[0] === v) ? v : def || L[0][0]; }); return r; };

  const CSS = '@media(max-width:700px){'
    + 'body:is([data-ph-fs=s],[data-ph-fs=l]) :is(.qt,.opt){font-size:var(--fs)!important}'
    + 'body[data-ph-gap=s] #qs .qi{margin-bottom:8px!important;padding-top:2px!important;padding-bottom:2px!important}body[data-ph-gap=s] .opt{padding:4px 10px!important}body[data-ph-gap=s] .opts{gap:4px!important}body[data-ph-gap=s] .pt{line-height:1.45!important}body[data-ph-gap=s] .para{margin-bottom:8px!important}'
    + 'body[data-ph-gap=l] #qs .qi{margin-bottom:30px!important}body[data-ph-gap=l] .opt{padding:13px 14px!important}body[data-ph-gap=l] .opts{gap:12px!important}body[data-ph-gap=l] .pt{line-height:1.85!important}body[data-ph-gap=l] .para{margin-bottom:20px!important}'
    + 'body[data-ph-opt="1"] #qs .opts{grid-template-columns:minmax(0,1fr)!important}body[data-ph-opt="2"] #qs .opts{grid-template-columns:repeat(2,minmax(0,1fr))!important}'
    + 'body[data-ph-view=split]:not(.nopass) .mv{display:none!important}body[data-ph-view=split] #main:not(.nop){display:flex!important;flex-direction:column!important}'
    + 'body[data-ph-view=split] #main:not(.nop) #passage{display:block!important;flex:0 0 45%!important;height:45%!important;padding-bottom:16px!important}body[data-ph-view=split] #main:not(.nop) #qs{display:block!important;flex:1 1 0!important;min-height:0!important;border-top:2px solid #111;padding-bottom:24px!important}'
    + 'body[data-ph-nums=hide] #tiles{display:none!important}'
    + 'body.ph-one #qs:not(.single) .qi:not(.ph-cur),body.ph-one #qs:not(.single) .grp:not(:has(.ph-cur)){display:none!important}'
    + '.ph-bar{position:sticky;top:-14px;z-index:3;background:#fff;display:flex;align-items:center;justify-content:space-between;height:48px;margin:-14px 0 6px;font-size:16px;font-weight:600}.ph-bar button{width:48px;height:44px;border:0;background:none;color:#111;font-size:24px}.ph-bar button:disabled{opacity:.25}#qs.single .ph-bar{display:none}'
    + 'body[data-ph-swipe=q] #main,body[data-ph-swipe=part] #main{touch-action:pan-y pinch-zoom}}@media(min-width:701px){.ph-bar{display:none}}';

  let U = norm(), cur = 0, ready = false, mouse = false, lock = 0;
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], mob = () => innerWidth <= 700, main = () => $('#main');
  const nums = () => all('#qs .qi .qn[id]').map(e => +e.id.slice(1)), slot = n => { const e = document.getElementById('q' + n); return e && e.closest('.qi'); };
  const tabs = () => all('.tabs .tab'), part = () => tabs().findIndex(b => b.classList.contains('on'));
  const popped = () => $('#qs').classList.contains('single'), nop = () => main().classList.contains('nop'), split = () => U.view === 'split', reading = () => !nop() && !split() && main().dataset.v === 'p';
  const tile = n => all('#tiles .tg.cur .tile').find(b => b.textContent === String(n));

  /* vẽ lại sau mỗi lần trang bài dựng khung câu hỏi */
  function sync() {
    const qs = $('#qs'); if (!qs) return; const L = nums(), one = U.list === 'one' && mob(); if (!L.includes(cur)) cur = L[0] || 0;
    document.body.classList.toggle('ph-one', one); const old = qs.querySelector('.ph-bar'); if (old) old.remove();
    all('#qs .qi').forEach(q => q.classList.toggle('ph-cur', one && q === slot(cur))); if (!one || !cur) return;
    const p = part(), bar = document.createElement('div'), mk = (t, l, d, off) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l); b.disabled = off; b.onclick = () => step(d); return b; }, s = document.createElement('span');
    bar.className = 'ph-bar'; s.textContent = 'Question ' + cur; bar.append(mk('‹', 'Previous question', -1, p === 0 && cur === L[0]), s, mk('›', 'Next question', 1, p === tabs().length - 1 && cur === L[L.length - 1])); qs.prepend(bar); if (watch) watch.takeRecords();
  }
  function show(n) {
    cur = n; const q = slot(n); if (!q) return; if (U.list === 'one') { sync(); $('#qs').scrollTop = 0; return; }
    const box = $('#qs'), y = box.scrollTop + q.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; box.scrollTo({ top: y, behavior: 'smooth' });
  }
  function turn(d, edge) { const T = tabs(), i = part() + d; if (!T[i]) return false; T[i].click(); const L = nums(); cur = edge && d < 0 ? L[L.length - 1] : L[0]; if (edge && !reading()) show(cur); else sync(); return true; }
  /* qua câu trước, câu sau; hết phần thì sang phần kế nếu cross */
  function step(d, cross = true) {
    if (popped()) { const b = all('#qs .popbar button'); if (!cross) { const L = nums(), n = L.find(x => slot(x).classList.contains('pn')); if (n === L[L.length - 1]) return; } if (b.length > 2) b[d < 0 ? 1 : 2].click(); return; }
    const L = nums(); if (reading()) { const t = tile(L.includes(cur) ? cur : L[0]); if (t) t.click(); return; }
    if (U.list !== 'one') { const q = slot(cur), r = q && q.getBoundingClientRect(), b = $('#qs').getBoundingClientRect(); if (!r || r.bottom < b.top || r.top > b.bottom) cur = L.find(n => slot(n).getBoundingClientRect().bottom > b.top + 40) || L[0]; }
    const i = L.indexOf(cur) + d; if (L[i] != null) show(L[i]); else if (cross) turn(d, true);
  }

  let watch = null;
  function start() {
    ready = true; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    watch = new MutationObserver(sync); watch.observe($('#qs'), { childList: true }); addEventListener('resize', sync);
    /* bấm số câu hoặc chỗ trống: chia đôi thì cuộn khung dưới; từng câu mà đang ở Questions thì đổi câu tại chỗ */
    document.addEventListener('click', e => {
      if (!mob() || !e.target.closest) return; const t = e.target.closest('#tiles .tile'), b = e.target.closest('#passage .bl'); if (!t && !b) return;
      if (popped() || !(split() || (t && U.list === 'one' && !reading()))) return; const n = t ? +t.textContent : +b.dataset.b; if (!slot(n)) return; e.stopPropagation(); e.preventDefault(); show(n);
    }, true);
    /* chọn xong đáp án */
    document.addEventListener('click', e => {
      const o = mob() && U.next === 'go' && e.target.closest && e.target.closest('#qs .opt'), q = o && o.closest('.qi'), t = q && q.querySelector('.qn'); if (!t || o.classList.contains('sel')) return;
      const n = +t.id.slice(1), my = ++lock; setTimeout(() => { const now = slot(n); if (my !== lock || !now || !now.querySelector('.opt.sel')) return; cur = n; step(1, false); }, 350);
    }, true);
    /* vuốt ngang; trong Xem thử thì kéo chuột cũng tính là vuốt */
    let s = null; const box = main(), from = (x, y, el) => { s = U.swipe !== 'off' && mob() && x > 24 && x < innerWidth - 24 && !(el.closest && el.closest('input,textarea,select')) ? { x, y, t: Date.now() } : null; };
    const to = (x, y, m) => { const z = s; s = null; if (!z) return; const dx = x - z.x, dy = y - z.y; if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || Date.now() - z.t > 800) return; const g = getSelection(); if (!g.isCollapsed) { if (!m) return; g.removeAllRanges(); } lock++; if (U.swipe === 'part') turn(dx < 0 ? 1 : -1, false); else step(dx < 0 ? 1 : -1); };
    box.addEventListener('touchstart', e => { if (e.touches.length > 1) s = null; else from(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true }); box.addEventListener('touchend', e => { const t = e.changedTouches[0]; to(t.clientX, t.clientY); }, { passive: true }); box.addEventListener('touchcancel', () => { s = null; });
    box.addEventListener('pointerdown', e => { if (mouse && e.pointerType === 'mouse') from(e.clientX, e.clientY, e.target); }); addEventListener('pointerup', e => { if (mouse && e.pointerType === 'mouse') to(e.clientX, e.clientY, 1); });
  }
  /* o.mouse: cho kéo chuột thay vuốt (Xem thử) */
  function set(u, o) {
    const was = U; U = norm(u); if (o && o.mouse) mouse = true; if (!ready) start(); const b = document.body.dataset;
    ['fs', 'gap', 'opt', 'view', 'swipe', 'nums'].forEach(k => { b['ph' + k[0].toUpperCase() + k.slice(1)] = U[k]; });
    let own = null; try { own = localStorage.getItem('fs'); } catch (e) { /* bị chặn */ } if (mob() && (U.fs !== was.fs || U.fs !== 'm') && !own) document.documentElement.style.setProperty('--fs', { s: 14, m: 16, l: 18 }[U.fs] + 'px');
    if (split() && popped()) { const x = $('#qs .popbar .x'); if (x) x.click(); } sync();
  }
  return { ITEMS, norm, set };
})();
