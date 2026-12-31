/* Trình bày của đề soạn trong Học liệu: Chữ (cỡ, giãn dòng, canh), Bố cục (chia đôi hay toàn trang, lề, khoảng cách câu, số cột đáp án, độ rộng bài đọc), Làm bài (số câu mỗi lần, vuốt...; chạy ở exam-phone.js).
   Riêng từng loại máy (điện thoại, iPad dọc, iPad ngang, máy tính) và riêng từng dạng bài (form): Đọc hiểu ở TN THPT hay Global Success đều theo một mẫu.
   Hai chỗ dùng: trang học sinh (soan/run.js, chỉ Mock, Practice) và khung thiết bị lúc soạn (exam-preview.js), nơi có tay cầm để kéo ngay trên đề,
   kéo chữ A B C D để đổi chỗ đáp án. Mục nào chưa chỉnh thì trang giữ nguyên như khung gốc.
   Lưu: look = { phone | pad | land | pc: {mục: số}, kinds: { 'Đọc hiểu': { phone...: {mục: số} } } } trong app_settings khoá exam_phone_ui (mẫu chung) và draft.ui.set (riêng từng đề). Dạng bài đè lên phần chung cho mọi dạng.
   Tay cầm nằm ở lớp riêng #lk ngoài khung đề, không thêm chữ vào đề nên highlight không lệch. Sửa file thì tăng ?v= ở library.js (SOAN) và soan/run.js. */
window.GBExamLook = (() => {
  'use strict';
  const DEVS = ['phone', 'pad', 'land', 'pc'], FS = [14, 15, 16, 18, 20, 22], COLS = [1, 2, 3, 4], clamp = (a, b, v) => Math.max(a, Math.min(b, v));
  /* mục chọn bằng nút: lựa chọn đầu tiên không phải lúc nào cũng là mặc định, xem DEF */
  const SEG = {
    lh: ['Giãn dòng', [[1.4, '1,4'], [1.6, '1,6'], [1.8, '1,8'], [2, '2']]], al: ['Canh chữ', [['left', 'Trái'], ['full', 'Đều hai lề']]], lay: ['Màn hình', [['half', 'Chia đôi'], ['full', 'Toàn trang']]], mar: ['Lề', [['s', 'Hẹp'], ['m', 'Vừa'], ['l', 'Rộng']]], opt: ['Cột đáp án', COLS.map(x => [x, String(x)])],
    per: ['Mỗi lần', [['all', 'Cả phần'], [1, '1 câu'], [2, '2 câu'], [5, '5 câu']]], next: ['Chọn xong', [['stay', 'Đứng yên'], ['go', 'Tự qua']]], nums: ['Hàng số', [['show', 'Hiện'], ['hide', 'Ẩn']]],
    swipe: ['Vuốt', [['off', 'Tắt'], ['q', 'Câu'], ['part', 'Phần']]], view: ['Bài đọc', [['tab', 'Hai nút'], ['split', 'Chia đôi']]]
  }, DEF = { lh: 1.6, al: 'full', mar: 'm', lay: 'half', per: 'all', next: 'stay', nums: 'show', swipe: 'off', view: 'tab' };
  const inSeg = k => v => SEG[k][1].some(x => x[0] === v), only = { swipe: d => d !== 'pc', view: d => d === 'phone', lw: d => d !== 'phone', lay: d => d !== 'phone' };
  const OK = { fs: v => FS.includes(v), gap: v => Number.isInteger(v) && v >= 8 && v <= 48 && v % 4 === 0, opt: v => COLS.includes(v), lw: v => Number.isInteger(v) && v >= 30 && v <= 70 };
  Object.keys(SEG).forEach(k => { OK[k] = OK[k] || inSeg(k); }); const fits = (k, d) => !only[k] || only[k](d);
  const ITEMS = [['fs', 'Cỡ chữ', v => String(v)], ['gap', 'Khoảng cách câu', v => String(v)], ['opt', 'Cột đáp án', v => v + ' cột'], ['lw', 'Rộng bài đọc', v => v + '%']];
  const GROUPS = [['chu', 'Kiểu chữ', ['fs', 'lh', 'al']], ['bo', 'Bố cục', ['lay', 'mar', 'gap', 'opt', 'lw']], ['lam', 'Làm bài', ['view', 'per', 'next', 'swipe', 'nums']]];
  /* dạng bài của một phần: đề Global Success theo ô Dạng bài, đề khác thì tự nhận, Bảo chọn lại được (P.fmt); IELTS theo kỹ năng */
  const FORMS = ['Điền từ', 'Điền câu', 'Đọc hiểu', 'Sắp xếp', 'Trắc nghiệm', 'Tìm lỗi sai', 'Câu đồng nghĩa', 'Dạng của từ', 'Viết câu', 'Viết đoạn', 'Kiến thức'];
  const byName = t => { t = String(t || '').replace(/\s+\d+$/, ''); return t === 'Đọc điền từ' ? 'Điền từ' : FORMS.includes(t) ? t : ''; };
  const auto = (S, P) => S.format === 'gs' ? window.GBExamOps.look(P) : byName(P.kind) || byName(P.label) || ({ cloze: 'Điền từ', order: 'Sắp xếp', read: 'Đọc hiểu' }[P.mode] || 'Trắc nghiệm');
  const formOf = (S, P) => !S || !P || S.format === 'ly' ? '' : S.format === 'ie' ? S.skill : S.format !== 'gs' && FORMS.includes(P.fmt) ? P.fmt : auto(S, P);
  /* u: cả gói giao diện. Bản cũ chỉ có điện thoại, ghi nhỏ, vừa, lớn; các mục làm bài của bản cũ nằm ngoài look: đổi hết sang look */
  function norm(u) {
    const L = u && u.look && typeof u.look === 'object' ? u.look : u ? { phone: { fs: { s: 14, l: 18 }[u.fs], gap: { s: 8, l: 32 }[u.gap], opt: { 1: 1, 2: 2 }[u.opt] } } : {};
    const by = X => { const r = {}; DEVS.forEach(d => Object.keys(OK).forEach(k => { const v = X && X[d] && X[d][k]; if (v != null && fits(k, d) && OK[k](v, d)) (r[d] = r[d] || {})[k] = v; })); return r; }, r = by(L), K = {};
    const old = u ? { view: u.view === 'split' && 'split', per: u.list === 'one' && 1, swipe: /^(?:q|part)$/.test(u.swipe) && u.swipe, next: u.next === 'go' && 'go', nums: u.nums === 'hide' && 'hide' } : {};
    Object.keys(old).forEach(k => { if (old[k] && !(r.phone && r.phone[k] != null)) (r.phone = r.phone || {})[k] = old[k]; });
    Object.keys(L.kinds && typeof L.kinds === 'object' ? L.kinds : {}).slice(0, 40).forEach(f => { const x = by(L.kinds[f]); if (Object.keys(x).length) K[f] = x; }); if (Object.keys(K).length) r.kinds = K; return r;
  }
  /* mục đang có hiệu lực: phần chung, dạng bài đè lên */
  const pick = (L, d, f) => ({ ...L[d], ...(f && L.kinds && L.kinds[f] || {})[d] });
  /* đổi một mục: có f thì chỉ dạng đó, không có f thì mọi dạng (bỏ chỗ chỉnh riêng của mục đó ở từng dạng) */
  function put1(L, d, f, k, v) { const X = f ? (L.kinds = L.kinds || {})[f] = L.kinds[f] || {} : L; (X[d] = X[d] || {})[k] = v; if (!f) Object.values(L.kinds || {}).forEach(z => { if (z[d]) delete z[d][k]; }); return L; }
  /* giá trị sau n nấc, tính từ v đang thấy */
  function next(k, v, n, d) {
    if (k === 'gap') return clamp(8, 48, Math.round(v / 4) * 4 + n * 4); if (k === 'lw') return clamp(30, 70, Math.round(v) + n);
    const L = k === 'fs' ? FS : COLS.filter(x => OK.opt(x, d)), i = L.reduce((b, x, j) => Math.abs(x - v) < Math.abs(L[b] - v) ? j : b, 0); return L[clamp(0, L.length - 1, i + n)];
  }

  const R = ':root:root:root:root:root:root body', CSS = R + '[data-lk-fs] #qs :is(.qt,.opt,.gh>i,.gh>.rng,.gl,.chip,.hchip,.hchip>*,.htx,.hl,.hnote,.notecontent,.qcell,.legend,td,th,input.gap){font-size:var(--lk-fq)!important}'
    + R + '[data-lk-fs] #pw :is(.opt,.opt>*,.stem,.stem>span:not(.qn),.qi>span:not(.qn),.pre,.post,.txl,.gi,.gn,.lst>span,.ex,.exa>*,.rn,td,th,.cb,input.gap){font-size:var(--lk-fq)!important}' + R + '[data-lk-fs] #pw .opts .opt span{line-height:1.5!important}'
    + '@media(pointer:coarse){' + R + '[data-lk-fs] :is(input.gap,#ta){font-size:max(16px,var(--lk-fq))!important}}' /* dưới 16px thì Safari tự phóng to trang */
    + R + '[data-lk-gap] #qs:not(.single) .qi:not(:has(.rn)){margin-bottom:var(--lk-gap)!important}' + R + '[data-lk-gap] #qs:not(.single) .qi:has(.rn){padding-top:var(--lk-gr)!important;padding-bottom:var(--lk-gr)!important}' + R + '[data-lk-gap] #pw :is(.gc,.mq):not(:last-child){margin-bottom:var(--lk-gap)!important}' + R + '[data-lk-gap] #pw .cg:has(>.mq){row-gap:0!important}'
    + R + '[data-lk-gap] :is(#qs,#pw) .opts:not(.pics){row-gap:var(--lk-go)!important}' + R + '[data-lk-gap] #qs .opt{padding-top:var(--lk-gp)!important;padding-bottom:var(--lk-gp)!important}'
    + '@media(max-width:700px){' + R + '[data-lk-gap] .pt{line-height:var(--lk-gl)!important}' + R + '[data-lk-gap] .para{margin-bottom:var(--lk-gr)!important}}'
    + R + '[data-lk-lh] #passage .para .pt,' + R + '[data-lk-lh] :is(#task,#qs) :is(p,.qt,.qt>span,.opt>span,.tp),' + R + '[data-lk-lh] #pw :is(.opt,.opt span,.stem,.stem>span:not(.qn),.txl,.pre,.post,.lst>span){line-height:var(--lk-lh)!important}'
    + R + '[data-lk-al=left] #passage .pt{text-align:left!important}' + R + '[data-lk-al=full] #passage .para:not(.src) .pt{text-align:justify!important}'
    + R + '[data-lk-mar] :is(#passage,#qs,#pw,#task){padding-left:var(--lk-m)!important;padding-right:var(--lk-m)!important}' + R + '[data-lk-mar] :is(#passage,#qs,#task)>.ptag{margin-left:calc(-1*var(--lk-m))!important;margin-right:calc(-1*var(--lk-m))!important;padding-left:var(--lk-m)!important;padding-right:var(--lk-m)!important}'
    + '@media(min-width:701px){' + R + '[data-lk-mar]:not(.np-open):has(#npt) :is(#qs,#pw){padding-right:max(48px,var(--lk-m))!important}}' /* chừa chỗ cho thẻ Student's notes ở mép phải */
    /* Toàn trang: bài đọc nằm trên, câu hỏi nối ngay dưới, cả khung #main cuộn chung */
    + '@media(min-width:701px){' + R + '[data-lk-lay=full] #main:not(.nop){display:block!important;overflow:auto!important}' + R + '[data-lk-lay=full] #main:not(.nop) :is(#passage,#qs){display:block!important;width:auto!important;height:auto!important;max-height:none!important;overflow:visible!important}' + R + '[data-lk-lay=full] #main:not(.nop) #passage{padding-bottom:20px!important}' + R + '[data-lk-lay=full] #main:not(.nop) #qs{border-top:1px solid #6B6F78}' + R + '[data-lk-lay=full] #main:not(.nop) #split{display:none!important}' + R + '[data-lk-lay=full] #main:not(.nop) .ph-bar{top:0!important}}'
    + [1, 2, 3, 4].map(n => R + '[data-lk-opt] .opts.lk-c' + n + '{display:grid!important;grid-template-columns:repeat(' + n + ',minmax(0,1fr))!important;column-gap:' + (n > 2 ? 8 : 12) + 'px!important}').join('') + R + '[data-lk-opt] .opts:is(.lk-c3,.lk-c4) .opt{min-width:0;gap:6px;padding-left:8px;padding-right:4px}'
    + '#lk{position:fixed;inset:0;z-index:60;pointer-events:none}#lk button{position:absolute;left:0;top:0;pointer-events:auto;display:flex;align-items:center;gap:6px;height:30px;padding:0 11px;border:0;border-radius:99px;background:#16181D;color:#fff;font:600 13px/1 "Be Vietnam Pro",-apple-system,"Segoe UI",sans-serif;white-space:nowrap;box-shadow:0 0 0 2px #fff;touch-action:none;-webkit-user-select:none;user-select:none;cursor:ew-resize;transform-origin:0 0}#lk button[data-k=gap]{cursor:ns-resize}#lk button.on{background:#C9922B;color:#16181D}#lk button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}#lk [hidden]{display:none!important}#lk i{position:absolute;background:rgba(201,146,43,.28)}'
    + '.lk-ed #split{background:#C9922B!important;cursor:col-resize}.lk-ed .opt>b{cursor:grab;touch-action:none}.lk-mv{position:relative;z-index:9;opacity:.92;box-shadow:0 6px 18px rgba(0,0,0,.25)!important;transition:none!important}.lk-to{outline:3px solid #C98A1B!important;outline-offset:1px}';

  let L = {}, O = {}, ready = false, base = {}, layer = null, drag = null, opt = null, mute = false, last = '', shown = null, work = '', wrote = {};
  const $ = s => document.querySelector(s), all = (s, r) => [...(r || document).querySelectorAll(s)], root = document.documentElement, seen = e => { const r = e && e.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0; };
  /* máy của học sinh; lúc soạn thì khung báo loại máy */
  const dev = () => O.dev || (innerWidth <= 700 ? 'phone' : matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 1 ? innerWidth < innerHeight ? 'pad' : 'land' : 'pc');
  /* dạng bài của phần đang mở: lúc soạn thì khung báo, trang học sinh thì đọc trong đề */
  const form = () => {
    if ($('#task')) return 'Writing'; if ($('#pw')) return 'Listening'; const D = window.DATA || {}, i = Math.max(0, all('.tabs .tab').findIndex(b => b.classList.contains('on'))), P = (D.passages || [])[i];
    if (O.forms) return O.forms[i] || ''; return P && P.form || ((D.tfng || []).length ? 'Reading' : byName(P && P.label));
  };
  const mine = () => pick(L, dev(), form()), pane = () => $('#qs') || $('#pw');

  /* số cột là mức tối đa: đáp án dài quá hai dòng (ở 3, 4 cột) hay ba dòng (ở 2 cột), hoặc có chữ dài hơn cột, thì riêng câu đó lùi xuống ít cột hơn; 4 lùi thẳng về 2 cho đều hàng */
  function columns() {
    const n = mine().opt, fs = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 16;
    all('#qs .opts:not(.pics),#pw .opts:not(.pics)').forEach(b => {
      let c = 0; if (n) { const K = [...b.children].filter(e => e.matches('.opt')), w = b.clientWidth || pane().clientWidth - 40 || innerWidth - 80, T = K.map(e => e.textContent.trim()), long = Math.max(0, ...T.map(t => t.length)) * fs * .52 + 56, word = Math.max(0, ...T.join(' ').split(/\s+/).map(t => t.length)) * fs * .56 + 38; c = Math.min(n, K.length); while (c > 1 && (long > (w - 12 * (c - 1)) / c * (c > 2 ? 2 : 3) || c > 2 && word > (w - 12 * (c - 1)) / c)) c = c === 4 ? 2 : c - 1; }
      for (let i = 1; i < 5; i++) if (b.classList.contains('lk-c' + i) !== (i === c)) b.classList.toggle('lk-c' + i);
    });
  }
  /* Toàn trang thì chỗ cuộn là #main: ai hỏi vị trí cuộn, chỗ đứng của #passage, #qs đều được trả theo #main, nên bấm số câu, đổi phần, kéo câu chạy y như lúc chia đôi */
  const whole = () => document.body.dataset.lkLay === 'full' && innerWidth > 700 && !$('#main.nop') && $('#main');
  function share() {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'); ['#passage', '#qs'].map($).filter(Boolean).forEach(e => {
      Object.defineProperty(e, 'scrollTop', { configurable: true, get: () => d.get.call(whole() || e), set: v => d.set.call(whole() || e, v) });
      ['scrollTo', 'getBoundingClientRect'].forEach(k => { e[k] = (...a) => Element.prototype[k].apply(whole() || e, a); });
    });
  }
  const MAR = { phone: [10, 16, 24], pad: [20, 32, 56], land: [20, 32, 56], pc: [20, 32, 64] };
  function apply() {
    shown = form(); const u = mine(), b = document.body.dataset, st = root.style, d = dev(), m = $('#main');
    ['fs', 'gap', 'opt', 'lh', 'al', 'mar', 'lay'].forEach(k => { const n = 'lk' + k[0].toUpperCase() + k.slice(1); if (u[k]) b[n] = u[k]; else delete b[n]; });
    if (!O.tell && wrote.fs != null && st.getPropertyValue('--fs') !== wrote.fs) base.own = true; /* em vừa tự bấm A+, A− thì từ đó theo em */
    if (!base.own) { if (u.fs) st.setProperty('--fs', u.fs + 'px'); else if (base.fs) st.setProperty('--fs', base.fs); else st.removeProperty('--fs'); wrote.fs = st.getPropertyValue('--fs'); }
    st.setProperty('--lk-fq', d === 'phone' || $('#pw') ? 'var(--fs)' : 'calc(var(--fs) - 2px)'); if (u.lh) st.setProperty('--lk-lh', u.lh); if (u.mar) st.setProperty('--lk-m', MAR[d]['sml'.indexOf(u.mar)] + 'px');
    if (u.gap) { const g = u.gap, v = { gap: g, go: clamp(4, 14, Math.round(g * .35)), gp: clamp(4, 13, Math.round(g * .45)), gr: clamp(4, 24, Math.round(g * .7)) }; Object.keys(v).forEach(k => st.setProperty('--lk-' + k, v[k] + 'px')); st.setProperty('--lk-gl', g <= 12 ? 1.45 : g >= 28 ? 1.85 : 1.6); }
    if (m) { const z = m.style.getPropertyValue('--lw'); if (!O.tell && wrote.lw != null && z !== wrote.lw) base.ownLw = true; if (!base.ownLw && u.lw !== base.lw) { if (u.lw) m.style.setProperty('--lw', u.lw + '%'); else m.style.removeProperty('--lw'); base.lw = u.lw; } if (!base.ownLw) wrote.lw = m.style.getPropertyValue('--lw'); }
    /* cách làm bài: lúc Sửa thì vẫn bày đủ câu để sửa */
    if (window.GBExamPhone) { const w = { view: u.view, nums: u.nums, ...(O.swap ? {} : { per: u.per, next: u.next, swipe: u.swipe }) }, j = JSON.stringify(w); if (j !== work) { work = j; window.GBExamPhone.set(w, { mouse: !!O.tell }); } }
    columns();
  }
  let later = 0; const redo = () => { if (form() !== shown) apply(); else columns(); if (O.tell) { clearTimeout(later); later = setTimeout(report, 80); } };
  function set(u, o) {
    L = norm({ look: u || {} }); if (o) O = { ...O, ...o };
    if (!ready) {
      ready = true; share(); const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); let own = null; try { own = localStorage.getItem('fs'); } catch (e) { /* bị chặn */ }
      base = { fs: root.style.getPropertyValue('--fs'), own: !!own && !!root.style.getPropertyValue('--fs') }; /* em đã tự chỉnh cỡ chữ thì theo em; Listening không có nút đó */
      new MutationObserver(redo).observe(pane() || document.body, { childList: true, subtree: true }); addEventListener('resize', apply); if (O.tell) edit();
    }
    apply(); if (O.tell) { document.body.classList.toggle('lk-ed', !!O.swap); report(); clearTimeout(later); later = setTimeout(() => { columns(); report(); }, 80); /* đo lại khi trang đã đứng yên */ }
  }

  /* ---- lúc soạn: đo cái đang thấy, đặt tay cầm, kéo ---- */
  const css = (e, p) => parseFloat(getComputedStyle(e)[p]) || 0, inView = (e, box) => { const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(); return r.width > 0 && r.bottom > b.top + 4 && r.top < b.bottom - 4; };
  const blocks = () => { const q = $('#qs'); return q ? q.classList.contains('single') ? [] : all('.qi', q).filter(seen) : (z => z.length > 1 ? z : all('#pw .gc').filter(seen))(all('#pw .mq').filter(seen)); };
  const optsBox = () => { const p = pane(), A = p ? all('.opts:not(.pics)', p).filter(b => b.querySelectorAll(':scope>.opt').length > 1 && inView(b, p)) : []; return A[1] || A[0]; };
  const cols = b => { const s = getComputedStyle(b); return s.display === 'grid' ? s.gridTemplateColumns.split(' ').length : 1; };
  function now(k) {
    const u = mine(); if (u[k]) return u[k]; if (k === 'al') { const e = $('#passage .para:not(.src) .pt') || $('#passage .pt'); return e && getComputedStyle(e).textAlign === 'justify' ? 'full' : 'left'; }
    if (k === 'lh') { const e = $('#passage .pt') || $('#qs .qt') || $('#pw .opt') || $('#task p'), z = e ? css(e, 'lineHeight') / css(e, 'fontSize') : 1.6; return SEG.lh[1].map(x => x[0]).reduce((a, x) => Math.abs(x - z) < Math.abs(a - z) ? x : a, 1.6); } if (SEG[k] && k !== 'opt') return DEF[k]; if (k === 'fs') return parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 16;
    if (k === 'gap') { const A = blocks(), q = A[0], r = A[1]; if (!q) return 20; if (q.querySelector('.rn') && q.closest('#qs')) return Math.round(css(q, 'paddingTop') / .7); const y = r ? r.getBoundingClientRect().top - q.getBoundingClientRect().bottom : -1; return Math.round(y >= 0 ? y : css(q, 'marginBottom')); } if (k === 'opt') { const b = optsBox(); return b ? cols(b) : 1; }
    const a = $('#passage') || $('#task'), m = $('#main'); return a && m && seen(a) ? Math.round(a.getBoundingClientRect().width / m.getBoundingClientRect().width * 100) : 50;
  }
  const can = k => k === 'fs' || k === 'lh' || k === 'mar' || (k === 'lay' ? dev() !== 'phone' && !!$('#passage') && !$('#main.nop') : k === 'al' ? !!$('#passage .pt') && !$('#main.nop') : SEG[k] && k !== 'opt' ? !!window.GBExamPhone && fits(k, dev()) : (k === 'lw' ? dev() !== 'phone' && seen($('#split')) : !$('#task')));
  function report() { const v = {}; Object.keys(OK).forEach(k => { if (can(k)) v[k] = now(k); }); const b = optsBox(); if (b) v.real = Math.min(...all('.opts:not(.pics)', pane()).filter(e => e.querySelectorAll(':scope>.opt').length > 1 && e.getClientRects().length).map(e => { const c = cols(e); return c >= e.querySelectorAll(':scope>.opt').length ? 4 : c; })); /* số cột thật, có thể ít hơn số đã chọn; câu chỉ có 3 đáp án thì không tính là thiếu cột */ const j = JSON.stringify([dev(), form(), v]); if (j !== last) { last = j; O.tell({ look: { now: v } }); } }
  const FACE = { fs: 'Aa ⇔', gap: '⇕', opt: '⇔', lw: '⇔' }, NAME = { fs: 'Cỡ chữ', gap: 'Khoảng cách câu', opt: 'Số cột đáp án', lw: 'Độ rộng bài đọc' };
  const said = (k, v) => { let t = { fs: 'Cỡ ' + v, gap: 'Cách ' + v, opt: v + ' cột', lw: v + '%' }[k]; if (k === 'opt') { const b = optsBox(), c = b ? cols(b) : v; if (c < Math.min(v, b ? b.children.length : v)) t += ', câu dài giữ ' + c; } return t + (O.scope ? ' · ' + O.scope : ''); };
  const put = (k, v) => { put1(L, dev(), O.kind ? form() : '', k, v); apply(); }, send = k => { O.tell({ look: { d: dev(), k, v: mine()[k] } }); report(); };
  function place() {
    const z = O.k ? clamp(1, 2.4, 1 / O.k) : 1, seat = (b, x, y, show) => { if (b.hidden !== !show) b.hidden = !show; if (!show) return; const t = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + z + ')'; if (b.style.transform !== t) b.style.transform = t; }, B = k => layer.querySelector('[data-k=' + k + ']'), size = b => [b.offsetWidth * z, 30 * z], on = O.grab;
    /* cỡ chữ: cạnh tiêu đề bài đọc, không thấy bài đọc thì cạnh lời dẫn */
    { const b = B('fs'), h = [...all('#passage h2,#task h2'), ...all('#qs .gh,#pw .gh,#task .tp')].find(seen), box = h && h.closest('#passage,#task,#qs,#pw'), go = on && h && inView(h, box); let x = 0, y = 0; if (go) { const r = document.createRange(); r.selectNodeContents(h); const c = [...r.getClientRects()].filter(q => q.width).pop() || h.getBoundingClientRect(), p = box.getBoundingClientRect(), [w] = size(b); x = h.matches('.gh') ? p.right - w - 14 : Math.min(c.right + 10, p.right - w - 14); y = Math.max(p.top + 2, c.top + c.height / 2 - 15 * z); } seat(b, x, y, go); }
    const Q = on && can('gap') ? blocks() : [], P = pane(), i = Q.findIndex((q, j) => Q[j + 1] && inView(q, P) && Q[j + 1].getBoundingClientRect().top >= q.getBoundingClientRect().bottom - 2 && q.getBoundingClientRect().bottom < P.getBoundingClientRect().bottom - 20), band = layer.querySelector('i');
    { const b = B('gap'), go = i >= 0 || !!(drag && drag.k === 'gap' && drag.pair); let y = 0, x = 0; if (go) { const [q1, q2] = drag && drag.k === 'gap' && drag.pair || [Q[i], Q[i + 1]], a = q1.getBoundingClientRect(), c = q2.getBoundingClientRect(), p = P.getBoundingClientRect(); y = (a.bottom + c.top) / 2 - 15 * z; x = p.right - size(b)[0] - 20; /* mép phải, khỏi đè số câu */ if (drag && drag.k === 'gap') { drag.pair = [q1, q2]; Object.assign(band.style, { left: a.left + 'px', width: a.width + 'px', top: a.bottom + 'px', height: Math.max(0, c.top - a.bottom) + 'px' }); } } band.hidden = !(drag && drag.k === 'gap'); seat(b, x, y, go); }
    { const b = B('opt'), o = on && can('opt') && !(P && P.classList.contains('single')) && (drag && drag.k === 'opt' && drag.box && drag.box.isConnected ? drag.box : optsBox()); let x = 0, y = 0; if (o) { if (drag && drag.k === 'opt') drag.box = o; const r = o.getBoundingClientRect(), p = P.getBoundingClientRect(), [w, h] = size(b); x = Math.min(r.right - w / 2, p.right - w - 6); y = clamp(p.top, p.bottom - h, r.top + r.height / 2 - h / 2); } seat(b, x, y, !!o); }
    { const b = B('lw'), s = $('#split'), go = on && can('lw') && seen(s); let x = 0, y = 0; if (go) { const r = s.getBoundingClientRect(), [w, h] = size(b); x = r.left + r.width / 2 - w / 2; y = r.top + r.height * .8 - h / 2; } seat(b, x, y, go); } /* thấp hơn giữa, khỏi đè tay cầm khoảng cách */
  }
  /* bấm trong khung đề: exam-preview giữ hết sự kiện ở đó nên hỏi hàm này trước; trả về true là đã dùng. no(ô đáp án) = số câu */
  function hit(e, no) {
    if (!O.swap) return false; const t = e.type;
    if (t === 'click' && mute) { mute = false; e.preventDefault(); e.stopImmediatePropagation(); return true; }
    if (t === 'pointerdown') { mute = false; const b = !e.button && e.target.closest('.opt>b'), o = b && b.parentElement, K = o ? [...o.parentElement.children].filter(z => z.matches('.opt')) : []; if (K.length > 1) opt = { o, K, n: no(o), id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; }
    if (t === 'pointerup') drop(e, true); if (t === 'keydown' && e.altKey && /^Arrow/.test(e.key)) { const o = e.target.closest('.opt'), K = o && !e.target.isContentEditable ? [...o.parentElement.children].filter(z => z.matches('.opt')) : [], a = K.indexOf(o), c = a + (/Left|Up/.test(e.key) ? -1 : 1); if (K.length > 1) { e.preventDefault(); e.stopImmediatePropagation(); if (K[c]) O.tell({ swap: { n: no(o), a, b: c } }); return true; } }
    return false;
  }
  function drop(e, keep) { const g = opt; if (!g || e && e.pointerId !== g.id) return; opt = null; if (!g.on) return; g.o.classList.remove('lk-mv'); g.o.style.transform = ''; g.K.forEach(z => z.classList.remove('lk-to')); mute = true; setTimeout(() => { mute = false; }, 80); if (keep && g.to) O.tell({ swap: { n: g.n, a: g.K.indexOf(g.o), b: g.K.indexOf(g.to) } }); }
  function edit() {
    layer = document.createElement('div'); layer.id = 'lk'; layer.append(Object.assign(document.createElement('i'), { hidden: true })); ITEMS.forEach(([k]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = FACE[k]; b.hidden = true; b.setAttribute('aria-label', NAME[k] + ', kéo hoặc bấm phím mũi tên'); layer.append(b); }); document.body.append(layer);
    const loop = () => { place(); requestAnimationFrame(loop); }; loop(); setInterval(report, 400);
    addEventListener('message', e => { if (e.source === parent && e.data && e.data.look) set(e.data.look.set, e.data.look.o); });
    addEventListener('pointerdown', e => {
      const b = e.target.closest && (e.target.closest('#lk button') || (O.grab && e.target.closest('#split') && layer.querySelector('[data-k=lw]'))); if (!b || e.button || drag) return; e.preventDefault(); e.stopImmediatePropagation();
      const k = b.dataset.k; drag = { k, b, id: e.pointerId, x: e.clientX, y: e.clientY, v0: now(k), was: JSON.stringify(L) }; try { b.setPointerCapture(e.pointerId); } catch (x) { /* con trỏ đã nhả */ } b.classList.add('on'); b.focus({ preventScroll: true });
    }, true);
    addEventListener('pointermove', e => {
      const g = drag; if (g && e.pointerId === g.id) {
        e.preventDefault(); const dx = (e.clientX - g.x) * (O.k || 1), dy = (e.clientY - g.y) * (O.k || 1), k = g.k; let v;
        if (k === 'lw') { v = clamp(30, 70, Math.round(g.v0 + (e.clientX - g.x) / $('#main').getBoundingClientRect().width * 100)); if (Math.abs(v - 50) < 2) v = 50; } else { const n = Math.round(k === 'gap' ? dy / 6 : dx / (k === 'fs' ? 30 : 60)); if (!n && !g.go) return; v = next(k, g.v0, n, dev()); }
        if (v !== mine()[k] && (g.go || v !== g.v0)) { g.go = true; put(k, v); } if (g.go) g.b.textContent = said(k, mine()[k]); return;
      }
      const o = opt; if (!o || e.pointerId !== o.id) return; if (!o.on) { if (Math.hypot(e.clientX - o.x, e.clientY - o.y) < 6) return; o.on = true; o.o.classList.add('lk-mv'); getSelection().removeAllRanges(); }
      e.preventDefault(); o.o.style.transform = 'translate(' + (e.clientX - o.x) + 'px,' + (e.clientY - o.y) + 'px)'; o.to = o.K.find(z => { const r = z.getBoundingClientRect(); return z !== o.o && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4; }); o.K.forEach(z => z.classList.toggle('lk-to', z === o.to));
    }, true);
    const end = keep => { const g = drag; if (!g) return; drag = null; g.b.classList.remove('on'); g.b.textContent = FACE[g.k]; if (!g.go) return; if (keep) send(g.k); else { L = JSON.parse(g.was); apply(); } };
    addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) end(true); drop(e, true); }, true); addEventListener('pointercancel', () => { end(false); drop(null, false); }, true);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && (drag || opt)) { end(false); drop(null, false); return; } const b = e.target.closest && e.target.closest('#lk button'), n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!b || !n || e.altKey) return;
      e.preventDefault(); e.stopImmediatePropagation(); const k = b.dataset.k, a = now(k), v = next(k, a, n, dev()); if (v === a) return; put(k, v); send(k); b.textContent = said(k, v); clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = FACE[k]; }, 1200);
    }, true);
  }
  return { DEVS, ITEMS, GROUPS, SEG, DEF, FORMS, fits, form: formOf, pick, put: put1, norm, next, set, hit };
})();
