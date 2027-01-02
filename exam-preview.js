/* Chế độ thiết bị của màn hình soạn (Soạn tài liệu, exam-editor.js): lấy đúng trang Mock, Practice, In-class của một đề đã đăng làm khung (KHUNG),
   thay nội dung bằng nháp đang soạn rồi mở trong khung cách ly theo khổ điện thoại, iPad, máy tính.
   Hai thao tác: Sửa (bấm thẳng vào chữ để sửa, bấm A B C D để chọn đáp án, khung gửi chỗ sửa về nháp) và Làm thử (bấm, vuốt như học sinh).
   Khung không gọi server, không vào room của lớp, không đụng bộ nhớ của trang quản lý; làm bài, nộp bài trong đó chỉ là thử. */
window.GBExamPreview = (() => {
  'use strict';
  const X = window.GBExamImport, OP = window.GBExamOps, PS = window.GBExamPos, LK = window.GBExamLook, UI = u => ({ look: LK.norm(u) }), plain = X.plain, KHUNG = 'ac12/tn15/ac12-tn-15-';
  const VERS = [['mock', 'Test Mode'], ['practice', 'Practice Mode'], ['inclass', 'In-class']], MODES = [['ex', 'Bài tập'], ['lesson', 'Lý thuyết']]; /* Bảo chốt 31/12/2026: lúc soạn chỉ chọn Bài tập hay Lý thuyết; Mock, Practice, In-class hiện khi Làm thử. Lý thuyết: exam-lesson.js */
  /* khổ nhìn thấy được của trang (đã trừ thanh trình duyệt); wide: chiếm hết chỗ, không để cạnh phần soạn */
  const DEVS = [['edit', 'Khung soạn', 0, 0], ['phone', 'Điện thoại', 430, 780], ['pad', 'iPad dọc', 820, 1080], ['land', 'iPad ngang', 1180, 740, 1], ['pc', 'Máy tính', 1440, 800, 1]];

  /* nháp -> dữ liệu của trang bài: { passages, key, eloc, at: [vị trí phần trong nháp], text: chữ có định dạng của từng ô, refs: ô nào ứng với chỗ nào trong nháp }. Phần không có câu hỏi thì bỏ qua. */
  const HEAD = /^((?:<[^>]*>|\s|&nbsp;)*)(Questions?\s+\d+\s*[-–]\s*\d+\s*[.:]\s*)/i, leadOf = h => h.replace(HEAD, '$1').replace(/^(?:<(\w[\w-]*)><\/\1>)+/, ''); /* lời dẫn bỏ "Questions 1-6." ở đầu, giữ định dạng */
  const V = window.GBExamPreviewIe; /* khung IELTS */
  function build(S) {
    if (S.format === 'ie') return V.build(S);
    const passages = [], key = {}, eloc = {}, at = [], T = { parts: [], q: {} }, refs = { parts: [], q: {} }, of = [], open = [], text = h => h.replace(/<\/?mark[^>]*>/g, ''), bare = h => plain(h).trim(), after = h => { const t = bare(h).replace(/^(?=[\p{L}\p{N}(])/u, ' '); return /<(?:[bius]>|f-)/.test(h) ? (t[0] === ' ' ? ' ' : '') + text(h).trim() : t; }; /* chữ sau ô điền, giữ định dạng */ let n = S.format === 'va' ? 30 : 0;
    S.parts.forEach((P, pi) => {
      if (!P.qs.length) return;
      const first = n + 1, num = {}, groups = [], step = P.mode === 'cloze' ? 'cloze' : P.mode === 'order' ? 'order' : P.mode === 'read' ? 'read' : /lỗi/i.test(P.label + (P.form || '')) ? 'error' : /đồng nghĩa/i.test(P.label + (P.form || '')) ? 'restate' : 'choose';
      P.qs.forEach(q => {
        n++; num[q.no || q.n] = n; const mc = q.opts.length > 0, op = mc ? '' : X.openOf(P), hide = op === 'voice' && !P.see && !P.au, stem = (hide ? '' : q.stem) || (op ? '' : 'Blank (' + n + ')'), cut = /_{3,}/.exec(q.stem); refs.q[n] = q;
        T.q[n] = { mc, ph: P.mode === 'cloze' || (P.mode === 'order' && !q.stem) ? '' : op === 'voice' ? 'Gõ câu hỏi máy đọc' : op === 'dict' ? 'Gợi ý cho học sinh, để trống được' : /^Dịch /.test(P.form || '') ? 'Gõ đoạn cần dịch' : 'Gõ câu hỏi', a: mc || !cut ? q.stem : q.stem.slice(0, cut.index), b: !mc && cut ? q.stem.slice(cut.index + cut[0].length) : null, opts: q.opts, key: q.key, ans: q.ans, free: !mc && X.free(P), op, hide, any: OP.wide(P) }; if (op) open.push({ n, t: op, ...(P.au || op === 'text' ? {} : { u: X.said(P, q) }) }); let g = groups[groups.length - 1];
        /* chọn nhiều đáp án: câu chiếm bao nhiêu số thì bấy nhiêu đáp án, mỗi đáp án một điểm */
        if (OP.wide(P)) { const w = OP.width(P, q), a = n, K = q.key ? q.key.split(' ') : []; groups.push({ kind: 'multi', step, title: '', lines: [''], items: [], stem, firstq: a, n: w, options: q.opts.map((o, i) => ['ABCDEFGH'[i], o]), answer: [], expl: {}, from: a, to: a + w - 1 }); for (let i = 0; i < w; i++) { refs.q[a + i] = q; if (K.length > 1) key['q' + (a + i)] = { a: K, e: i ? '' : q.exp }; } n = a + w - 1; return; }
        if (!g || g.kind === 'multi' || (g.kind === 'mcq') !== mc) groups.push(g = { kind: mc ? 'mcq' : 'fill', step, title: '', lines: [''], items: [], from: n });
        g.to = n;
        if (mc) { g.items.push([n, stem, q.opts.map((o, i) => ['ABCD'[i], o])]); if (q.key) key['q' + n] = { a: q.key, e: q.exp }; }
        else { const m = !op && /_{3,}/.exec(stem); g.items.push([n, m ? stem.slice(0, m.index) + '{}' + after(stem.slice(m.index + m[0].length).replace(/_{3,}/g, '…')) : stem + ' {}', []]); if (q.ans.trim() && !X.free(P)) key['q' + n] = { a: q.ans.split(/\s+\/\s+/), e: q.exp }; }
        P.paras.forEach((p, i) => { const re = new RegExp('<mark data-q="' + q.n + '">([\\s\\S]*?)</mark>', 'g'); let m; while ((m = re.exec(p.h))) (eloc[n] = eloc[n] || []).push([i, bare(m[1])]); });
      });
      groups.forEach((g, i) => { g.title = 'Questions ' + (g.from === g.to ? g.from : g.from + '-' + g.to); if (!i) g.lines = [bare(leadOf(P.lead)) ? text(leadOf(P.lead)).trim() : '']; if (g.kind === 'fill' && OP.rooted(P)) g.root = Object.fromEntries(P.qs.map(q => [num[q.no || q.n], q.root || ''])); if (g.kind === 'fill' && S.format !== 'ie' && OP.formOf(P) === 'Viết câu') g.line = 1; });
      const nop = P.mode === 'order' || P.mode === 'list' || !P.paras.length, paras = P.paras.map(p => { const h = text(p.h); return [p.src ? 's' : '', P.mode === 'cloze' ? h.replace(/\((\d+)\)/g, (a, d) => num[d] ? '(' + num[d] + ')' : a) : h]; });
      const num2 = {}; Object.keys(num).forEach(d => { num2[num[d]] = d; }); refs.parts.push({ P, back: P.mode === 'cloze' ? h => h.replace(/\((\d+)\)/g, (a, d) => num2[d] ? '(' + num2[d] + ')' : a) : h => h });
      const pre = HEAD.exec(P.lead), form = LK.form(S, P); T.parts.push({ title: P.title, lead: leadOf(P.lead), paras: P.paras.map(p => P.mode === 'cloze' ? p.h.replace(/\((\d+)\)/g, (a, d) => num[d] ? '(' + num[d] + ')' : a) : p.h) }); refs.parts[refs.parts.length - 1].pre = pre ? pre[2] : '';
      of[pi] = at.length; at.push(pi); passages.push({ id: String(at.length), label: OP.nameOf(P), short: S.format === 'gs' ? OP.nameOf(P) : 'P' + at.length, ...(form ? { form } : {}), ...(nop ? { nop: true } : { title: bare(P.title), paras }), range: [first, n], groups, ...(P.words && OP.canWords(S, P) ? { words: P.words.map(w => [w[0], w[1]]) } : {}) });
    });
    const pics = window.GBExamPic.map(S, refs.q);
    window.GBExamAudio.cut(S, at).forEach((x, i) => { if (x) passages[i].snd = x; });
    return { passages, key, eloc, at, of, text: T, refs, pics, open, say: window.GBExamSay.of(S, passages, at) };
  }

  /* chạy trong khung, trước mọi script của trang bài: bộ nhớ giả, server giả, tự qua màn hình nhập mã */
  function shim(cfg) {
    const mem = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; }, clear: () => {}, key: () => null, length: 0 });
    Object.defineProperty(window, 'localStorage', { value: mem({ sc: '0000' }) }); Object.defineProperty(window, 'sessionStorage', { value: mem({ ic_code: '0000' }) });
    const RE = { student_assignment: { student_name: 'Xem thử', class_code: '' }, get_progress: { answers: {}, parts: [] }, teacher_review: { students: [], key: cfg.key }, teacher_roster: { students: [], live: [] }, student_notes: [], student_checks: [], student_vocab_lookup: [], teacher_notes_get: [] };
    window.fetch = u => { const f = /rpc\/(\w+)/.exec(String(u)); return Promise.resolve(new Response(JSON.stringify(f && RE[f[1]] || {}), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
    window.WebSocket = function () { this.readyState = 3; this.send = this.close = this.addEventListener = this.removeEventListener = () => {}; }; window.WebSocket.OPEN = 1;
    const tell = m => parent.postMessage({ gbxem: cfg.id, ...m }, '*'), $ = s => document.querySelector(s), tab = () => [...document.querySelectorAll('.tabs .tab')], cur = () => Math.max(0, tab().findIndex(b => b.classList.contains('on')));
    const go = i => { const b = tab()[i]; if (b && i !== cur()) b.click(); };
    /* tới một câu; chỉ cuộn khung câu hỏi, không cuộn trang quản lý ở ngoài */
    const toQ = n => { const c = $('#q' + n), box = $('#qs'), z = c && c.closest('.qi'), t = [...document.querySelectorAll('#tiles .tile')].find(x => +x.textContent === n); if (innerWidth <= 700 || !z) { if (t) t.click(); return; } const a = z.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top - 24; };
    addEventListener('error', e => { if (e.message) tell({ bad: e.message }); });
    addEventListener('message', e => { if (e.source !== parent || !e.data) return; if (e.data.go != null) go(e.data.go); if (e.data.q) toQ(e.data.q); if (e.data.pos && window.GBExamPos) window.GBExamPos.set(e.data.pos); if (e.data.pe != null && window.GBExamPos) window.GBExamPos.edit(e.data.pe); });
    /* ---- chữ trong khung lấy từ nháp (giữ đậm, nghiêng, gạch chân); lúc Sửa thì ô nào cũng gõ được ---- */
    const T = cfg.text, E = !!cfg.edit, num = q => { const t = q && q.querySelector('.qn[id]'); return t ? +t.id.slice(1) : 0; }, tag = /<(?:[bius]>|br|f-)|&/;
    function field(e, h, ref, ph) {
      if (!e || e._ed || !E && !tag.test(h)) return; e._ed = ref; e.innerHTML = E ? h.replace(/\((\d+)\) ______/g, ref.k === 'para' ? '<span class="bl" data-b="$1">$&</span>' : '$&') : h.replace(/<\/?mark[^>]*>/g, ''); if (!E) return;
      e.contentEditable = 'true'; e.spellcheck = false; e.dataset.ed = ''; e.dataset.ph = ph; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', ph);
    }
    function dress() {
      const p = cur(), P = T.parts[p]; if (!P) return;
      field($('#passage h2'), P.title, { k: 'title', p }, 'Gõ tiêu đề'); document.querySelectorAll('#passage .para .pt').forEach((e, i) => { if (P.paras[i] != null && E) field(e, P.paras[i], { k: 'para', p, i }, 'Đoạn trống'); });
      if (P.lead != null && E) field($('#qs .grp .gh i'), P.lead, { k: 'lead', p }, 'Gõ lời dẫn');
      document.querySelectorAll('#qs .qi').forEach(q => {
        const n = num(q), Q = T.q[n], line = q.querySelector('.qt'); if (!Q || !line) return; const sp = [...line.querySelectorAll('span')].filter(z => !z.className || z._ed);
        if (Q.ph && (E || !Q.hide)) field(sp[0], Q.a, { k: 'a', n }, Q.ph); if (Q.b != null) field(sp[1], Q.b, { k: 'b', n }, '…');
        q.querySelectorAll('.opt').forEach((o, i) => { field(o.querySelector(':scope>span'), Q.opts[i] || '', { k: 'opt', n, i }, 'Đáp án ' + 'ABCDEFGH'[i]); });
        const g = E && q.querySelector('.gap'); if (g && !g._ed) { const no = Q.free && Q.ph === 'Gõ câu hỏi'; g._ed = { k: 'ans', n }; g.value = Q.ans; g.disabled = no; g.placeholder = no ? '' : Q.op === 'dict' ? 'Gõ script: câu máy đọc, cũng là đáp án' : Q.op === 'voice' ? 'Gợi ý trả lời, để trống được' : Q.op ? 'Bản dịch mẫu để đối chiếu, để trống được' : 'Đáp án'; if (g.scrollHeight && g.tagName === 'TEXTAREA') g.style.height = g.scrollHeight + 2 + 'px'; g.setAttribute('aria-label', 'Đáp án câu ' + n); }
        if (E) marks(q, Q);
      });
    }
    const marks = (q, Q) => { q.classList.toggle('ed-nk', !Q.free && !(Q.any ? Q.key.length > 2 : Q.mc ? Q.key : Q.ans.trim())); q.querySelectorAll('.opt').forEach((o, i) => { o.classList.toggle('ed-key', Q.key.split(' ').includes('ABCDEFGH'[i])); const b = o.querySelector('b'); if (b) b.title = 'Chọn ' + 'ABCDEFGH'[i] + ' làm đáp án đúng'; }); };
    if (E) {
      const t0 = Date.now(); Date.now = () => t0; /* đồng hồ của bài đứng yên lúc sửa, không tự nộp bài */
      const LOOK = e => window.GBExamLook && window.GBExamLook.hit(e, o => num(o.closest('.qi'))), inside = e => e.target.closest && e.target.closest('#passage,#qs') && !e.target.closest('.ph-bar,.popbar,.sbar,.edt'), send = (r, h, f) => tell({ ed: { ...r, h, f } }); let was = 0;
      const at = n => { if (n && (n !== was || cfg.tools)) { was = n; tell({ q: n, hit: cfg.tools }); } };
      const type = e => {
        const f = e.target.closest('[data-ed],.gap,.gbroot'), r = f && f._ed; if (!r) return; if (r.k === 'root') return send(r, f.value.replace(/[&<>]/g, ''));
        if (f.value != null) { T.q[r.n].ans = f.value; marks(f.closest('.qi'), T.q[r.n]); return send(r, f.value); }
        if (!f.textContent.trim() && !f.querySelector('br + *')) f.innerHTML = ''; const h = f.innerHTML;
        if (r.k === 'title' || r.k === 'lead') T.parts[r.p][r.k] = h; else if (r.k === 'para') T.parts[r.p].paras[r.i] = h; else if (r.k === 'opt') T.q[r.n].opts[r.i] = h; else T.q[r.n][r.k] = h; send(r, h, e.inputType === 'formatSet');
      };
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'keydown', 'keyup', 'input', 'paste', 'drop', 'contextmenu'].forEach(t => addEventListener(t, e => {
        if (!inside(e)) { const z = t === 'click' && e.target.closest && e.target.closest('#tiles .tile'); if (z) at(+z.textContent); return; } if (LOOK(e)) return; e.stopImmediatePropagation(); const f = e.target.closest('[data-ed]'), o = e.target.closest('.opt');
        if (t === 'pointerdown') at(num(e.target.closest('.qi'))); else if (t === 'input') type(e); else if (t === 'drop') e.preventDefault();
        else if (t === 'paste' && f) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); }
        else if (t === 'keydown' && e.key === 'Enter' && f) { e.preventDefault(); if (f._ed.k === 'para') document.execCommand('insertLineBreak'); }
        else if ((t === 'click' && o && !f) || (t === 'keydown' && o && !f && /^(Enter| )$/.test(e.key))) { e.preventDefault(); const q = o.closest('.qi'), n = num(q), Q = T.q[n]; if (!Q) return; const i = [...q.querySelectorAll('.opt')].indexOf(o); const l = 'ABCDEFGH'[i]; if (Q.any) { const K = Q.key ? Q.key.split(' ') : [], z = K.indexOf(l); if (z < 0) K.push(l); else K.splice(z, 1); Q.key = K.sort().join(' '); } else Q.key = l; marks(q, Q); send({ k: 'key', n }, l); }
        else if (t === 'click' && !o && !f) { const b = e.target.closest('button,a'); if (b) e.preventDefault(); }
      }, true));
      addEventListener('focusin', e => { if (inside(e)) at(num(e.target.closest('.qi'))); }, true); addEventListener('selectionchange', e => e.stopImmediatePropagation(), true);
    }
    document.addEventListener('DOMContentLoaded', () => {
      if (E) document.body.classList.add('ed-on'); if (cfg.tools) window.GBExamTools.start(tell); const mo = new MutationObserver(dress); let hung = 0; const hang = setInterval(() => { const a = $('#passage'), b = $('#qs'); if (!a || !b || ++hung > 200) { if (hung > 200) clearInterval(hang); return; } clearInterval(hang); [a, b].forEach(z => mo.observe(z, { childList: true, subtree: true })); dress(); }, 20);
      if (window.DATA.passages.at(-1).range[1] > 60) document.body.classList.add('many');
      let k = 0; const t = setInterval(() => { /* bấm qua ô nhập mã và bảng hướng dẫn */
        const b = $('.ov .brow .pill:not(.ghost)'); if (b) b.click();
        if ((b || !$('.tabs .tab')) && ++k < 60) return; if (!b && ++k < 4) return;
        clearInterval(t); document.documentElement.style.setProperty('--fs', (cfg.look ? cfg.look.o.dev === 'phone' : innerWidth <= 700) ? '16px' : '18px'); /* trang bài có khi chọn cỡ chữ lúc khung chưa đủ rộng */ if (cfg.look) window.GBExamLook.set(cfg.look.set, { ...cfg.look.o, tell }); if (window.GBExamPos) window.GBExamPos.set(cfg.pos, { ver: cfg.ver, edit: cfg.pe, tell }); go(cfg.part); if (cfg.lt && $('.tabs')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'gbt'; b.textContent = 'Lý thuyết'; b.onclick = () => tell({ lygo: 1 }); $('.tabs').prepend(b); } const v = $('.mvb[data-v="' + cfg.v + '"]'); if (v && !v.classList.contains('on')) v.click();
        ['#passage', '#qs'].forEach((s, i) => { const e = $(s); if (e) e.scrollTop = cfg.y[i]; });
        let was = cur(), last = ''; setInterval(() => { const c = cur(), s = { v: ($('.mvb.on') || { dataset: { v: 'p' } }).dataset.v, y: ['#passage', '#qs'].map(q => ($(q) || {}).scrollTop || 0), part: c }, j = JSON.stringify(s); if (j !== last) { last = j; tell({ at: s, moved: c !== was }); was = c; } }, 200);
        tell({ ready: true });
      }, 40);
    });
  }
  /* lúc Sửa: ô gõ được, đáp án đúng nền xanh, câu chưa có đáp án số cam */
  const EDIT = '.ed-on :is(#tm,#clock){display:none!important}[data-ed]{cursor:text;outline:0;border-radius:4px;-webkit-user-select:text!important;user-select:text!important}[data-ed]:hover{background:#F6F1E3}[data-ed]:focus{background:#fff;box-shadow:0 0 0 2px #1B1D22}[data-ed]:empty:before{content:attr(data-ph);color:#6F6A5E}#passage mark[data-q]{background:none;color:inherit}'
    + '.ed-on .opt{cursor:pointer}.ed-on .opt>span[data-ed]{flex:1;min-width:0}.ed-on .opt.ed-key{background:#E6F4EC!important;border-color:#1F7A4D!important}.ed-on .opt.ed-key>b{color:#1F7A4D!important}.ed-on .opt:not(.ed-key):hover>b{text-decoration:underline}.ed-on .qi.ed-nk .qn{background:#FFF1DE!important;color:#8A4B08!important}.ed-on .gap{color:#1F7A4D;font-weight:600}';
  /* Practice của bài luyện đề học trong giờ, không nộp: giống gb-code.js (Bảo yêu cầu 01/01/2027); Writing vẫn nộp để chấm */
  const NOSUB = ':is(html#a#a#a,html) :is(.sbar:not(:has(.sdone,.ghost)),.sbar .pill:not(.ghost),#hd button[title^="Submit"],#ft .fr>.pill){display:none!important}';
  const safe = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' '), cache = {};
  const frame = (v, base = KHUNG) => cache[base + v] || (cache[base + v] = fetch(base + v + '.html').then(r => { if (!r.ok) throw new Error('khung'); return r.text(); }).catch(e => { delete cache[base + v]; throw e; }));
  const baseOf = S => S.format === 'ie' ? V.base(S) : KHUNG;
  function page(tpl, ver, B, title, cfg, S) {
    const PIC = B.pics && B.pics.length;
    const a = tpl.indexOf('window.DATA='), b = tpl.indexOf('</script>', a); if (a < 0 || b < 0) throw new Error('khung');
    const ie = S.format === 'ie', D = ie ? V.data(S, ver, B, title) : { mode: ver === 'mock' ? 'mock' : 'practice', title: title + ' (' + { mock: 'Test Mode', practice: 'Practice Mode', inclass: 'In-class' }[ver] + ')', code: 'xem-thu', tfng: [], legend: [], sb: { url: 'https://xem-thu.invalid', key: '' }, passages: B.passages, ...(ver === 'inclass' ? { eloc: B.eloc } : {}) };
    const SND = (B.passages || []).some(P => P.snd), scr = f => '<script src="' + document.querySelector('script[src*="' + f + '"]').src + '"></script>';
    const top = '<base href="' + new URL(baseOf(S), location.href).href.replace(/"/g, '%22') + '"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'">' + (cfg.tools ? scr('exam-fmt.js') + scr('exam-tools.js') : '') + (B.passages && B.passages.some(p => p.groups && p.groups.some(g => g.root && (cfg.edit || Object.values(g.root).some(Boolean)))) ? '<script>addEventListener("DOMContentLoaded",function(){GBExamRoot.start({edit:' + !!cfg.edit + '})})</script>' + scr('exam-root.js') : '') + (!ie && !cfg.edit && ver !== 'inclass' && B.passages ? scr('exam-line.js') + '<script>addEventListener("DOMContentLoaded",function(){if(GBExamLine.on(window.DATA&&DATA.passages))GBExamLine.start()})</script>' : '') + ((B.passages || []).some(p => p.words || p.sets) ? '<script>addEventListener("DOMContentLoaded",function(){GBExamWords.start({edit:' + !!cfg.edit + ',tell:function(i,v,r){parent.postMessage({gbxem:' + cfg.id + ',act:"words",p:' + (ie ? 'i' : safe(B.at) + '[i]') + ',v:v,r:r},"*")}})})</script>' + scr('exam-words.js') : '') + (B.say && B.say.length ? scr('exam-say.js') + '<script>GBExamSay.start(' + safe(B.say) + ',function(w){parent.postMessage({gbxem:' + cfg.id + ',act:"say",v:w},"*")})</script>' : '') + (B.open && B.open.length ? scr('exam-open.js') + '<script>GBExamOpen.start(' + safe(B.open) + ',{edit:' + !!cfg.edit + ',ic:' + (ver === 'inclass') + ',mock:' + (ver === 'mock') + ',tell:function(n,r){parent.postMessage({gbxem:' + cfg.id + ',act:"line",n:n,v:r},"*")}})</script>' : '') + (PIC && B.pics.some(x => x[6] && (cfg.edit || x[6].length)) ? scr('exam-spot.js') + '<script>GBExamSpot.start(' + safe(B.pics) + ',{edit:' + !!cfg.edit + ',ic:' + (ver === 'inclass') + ',tell:function(m){m.gbxem=' + cfg.id + ';parent.postMessage(m,"*")}})</script>' : '') + '<script>(' + (ie ? V.shim : shim) + ')(' + safe({ ...cfg, snd: !!SND, key: B.key, ...(ie ? { keys: B.keys, group: B.group, tf: B.tf, refs: B.refs.list.map(z => ({ h: z.h, ph: z.ph })) } : { text: B.text }) }) + ')</script>' + scr('exam-pos.js') + (ver === 'mock' ? scr('exam-notes.js') : '') + (ie && S.skill === 'Reading' ? scr('exam-drag.js') : '') + scr('exam-look.js') + (ver === 'inclass' || ie ? '' : scr('exam-phone.js'));
    if (!ie && B.open.length) tpl = tpl.split('h("input", { cls: "gap", type: "text"').join('h(window.GBExamOpen && GBExamOpen.is(n) ? "textarea" : "input", { cls: "gap", type: "text"'); /* giống soan/run.js */
    tpl = tpl.slice(0, b) + tpl.slice(b).replace(/(cls: "bsub", text: )"Mock [Tt]est"/g, '$1"Test Mode"'); /* giống soan/run.js */
    return (tpl.slice(0, a) + 'window.DATA=' + safe(D) + ';</script><script type="application/json" id="gb-key">' + safe(B.key) + tpl.slice(b))
      .replace(/<script[^>]+src="[^"]*(inclass-room|inclass-focus|inclass-remote|back-to-portal)\.js[^"]*"[^>]*><\/script>/g, (m, f) => f === 'inclass-focus' && cfg.focus ? m : '').replace(/"Test \d+ - (?:Reading|Listening|Writing)"/g, () => safe(title)).replace(/<head[^>]*>/i, m => m + top).replace('</head>', () => '<link rel="stylesheet" href="' + document.querySelector('link[href*="exam-fmt.css"]').href + '">' + '<link rel="stylesheet" href="' + new URL('soan/ly.css?v=2', location.href).href + '">' + (S.skill === 'Listening' && ie ? '<link rel="stylesheet" href="' + new URL('soan/nghe.css?v=1', location.href).href + '"><script src="' + new URL('soan/nghe.js?v=1', location.href).href + '"></'+'script>' : '') + (ie ? '<style>' : '<link rel="stylesheet" href="' + new URL('soan/khung.css?v=6', location.href).href + '">' + (ver === 'inclass' ? '<script>document.documentElement.classList.add("is-ic")</script>' : '') + '<style>') + (ie ? V.CSS : '') + EDIT + (ver === 'practice' && /^(?:ie|to|tn|va)$/.test(S.format) && S.skill !== 'Writing' ? NOSUB : '') + '</style>' + (ver === 'inclass' ? '' : '<link rel="stylesheet" href="' + new URL('soan/phang.css?v=7', location.href).href + '">' + (ie ? '<script>document.documentElement.classList.add("is-ie")</script>' : '')) + '</head>')
      .replace(/LIMIT = (?:3600|2400)\b|"(?:60|40):00"/g, m => { const n = ie && ver === 'mock' && S.skill !== 'Listening' && window.GBExamPublish ? window.GBExamPublish.mins(S) : 0; return !n ? m : m[0] === 'L' ? 'LIMIT = ' + n * 60 : '"' + String(n).padStart(2, '0') + ':00"'; }) /* đồng hồ IELTS theo số phút của nháp */
      .replace('LIMIT = 3000', () => 'LIMIT = ' + (window.GBExamPublish ? window.GBExamPublish.mins(S) : 50) * 60).replace(/<\/body>|$/i, m => (PIC ? scr('exam-pic.js') + '<script>GBExamPic.start(' + safe(B.pics) + ')</script>' : '') + (SND ? scr('exam-audio.js') + '<script>GBExamAudio.start(window.DATA)</script>' : '') + m);
  }

  /* ---- mẫu chung của giao diện: app_settings khoá exam_phone_ui, một khối look (exam-look.js) ---- */
  function shared(client) { const s = store(client, 'exam_phone_ui', UI); s.pos = store(client, 'exam_btn_pos', PS.norm); return s; } /* pos: vị trí các nút, xem exam-pos.js */
  function store(client, K, norm) {
    let val = null, chain = Promise.resolve(), got = null;
    return {
      load() { return got || (got = (async () => { const r = await client.from('app_settings').select('value').eq('key', K).maybeSingle(); if (r.error) throw r.error; val = norm(r.data && r.data.value); return val; })().catch(e => { got = null; throw e; })); },
      get: () => val, save(u) { val = norm(u); const body = val; return chain = chain.catch(() => {}).then(async () => { const r = await client.from('app_settings').upsert({ key: K, value: body }); if (r.error) throw r.error; }); }
    };
  }

  /* o: { shared, init: { dev, ver }, doc() -> nháp, title() -> tên đề, onPart(vị trí phần trong nháp), onEdit(phần, câu, ô) khi sửa chữ trong khung, onAsk(câu) khi bấm vào câu, onSwap(câu, a, b) khi kéo đổi chỗ hai đáp án, onUi() khi giao diện riêng của đề đổi, onPanel(đang mở bảng chỉnh), onMode(khổ), col() đang ở bố cục cột phần }
     trả về bar (thanh chọn chế độ), panel (bảng chỉnh), node (khung) */
  /* trang Lý thuyết của đề (exam-lesson.js) trong một khung riêng */
  const lessonHtml = (title, parts, part, id, edit) => '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet"><link rel="stylesheet" href="' + document.querySelector('link[href*="exam-fmt.css"]').href + '"><script src="' + document.querySelector('script[src*="exam-fmt.js"]').src + '"></script><script src="' + document.querySelector('script[src*="exam-lesson.js"]').src + '"></script></head><body><script>GBLesson.show(' + safe({ title: title, parts: parts }) + ',{id:' + id + ',part:' + part + ',edit:' + !!edit + ',go:function(){return "#"}})</script></body></html>';
  function create(o) {
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const node = mk('section', 'sd-view'), bar = mk('div', 'sd-vbar'), ini = o.init || {}, stage = mk('div', 'sd-stage'), box = mk('div', 'sd-dev'), msg = mk('p', 'sd-none'); node.setAttribute('aria-label', 'Giao diện trên thiết bị'); msg.setAttribute('role', 'status'); stage.append(box, msg); node.append(stage); node.hidden = true;
    let fmt = { node: mk('div'), show() {} }, ver = ini.ver || 'mock', lastV = ver === 'lesson' ? 'mock' : ver, dev = 'edit', act = ini.act || 'fix', base = 'fix', lastD = ini.lastD || 'pc', on = false, stale = false, live = null, next = null, seq = 0, open = false, timer, kill, at = [], of = [], pos = { v: 'p', y: [0, 0], part: 0 }, want = 0;
    const seg = (name, list, get, set) => { const s = mk('div', 'kho-sub'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', name); list.forEach(([k, t]) => { const b = mk('button', '', t); b.type = 'button'; b.dataset.k = k; b.onclick = () => { set(k); [...s.children].forEach(z => { const y = z.dataset.k === get(); z.setAttribute('aria-pressed', y); }); }; b.setAttribute('aria-pressed', k === get()); s.append(b); }); return s; };
    /* máy tính, bố cục cột phần (Bảo yêu cầu 31/12/2026): lúc Sửa chỉ có một màn hình là Máy tính; Điện thoại, iPad chỉ có lúc Làm thử. Khung soạn mở ở nút Khác */
    const wide = () => !!(o.col && o.col()), small = k => k !== 'pc' && k !== 'edit', canPos = () => act === 'fix' || open === 'bo';
    const size = () => DEVS.find(d => d[0] === dev);
    function fit() {
      place(); if (!on) return; let [, , w, h] = size(); const W = stage.clientWidth - 4, H = stage.clientHeight - 4, one = !!(o.tools && o.tools()); let k = Math.min(1, W / w, innerWidth >= 1024 ? H / h : 9); if (W < 1) { [live, next].forEach(f => { if (f) { f.style.width = w + 'px'; f.style.height = h + 'px'; } }); return; } /* chưa bày ra màn hình vẫn cho khung đúng bề rộng, vì trang bài chọn cỡ chữ, bố cục lúc mở */
      /* một vùng: trang đề chiếm hết chỗ, chữ gần cỡ thật; iPad dọc cao hơn màn hình thì cuộn */
      if (one) { if (dev === 'pc') { w = 1366; k = W / w; h = Math.max(480, H / k); } else if (dev === 'land') { k = Math.min(1, W / w); h = Math.max(480, Math.min(h, H / k)); } else if (dev === 'phone') { k = Math.min(1, H / 620); h = Math.min(780, H / k); } else k = Math.min(1, W / w, Math.max(H / h, 0.8)); }
      box.style.width = w * k + 'px'; box.style.height = h * k + 'px'; [live, next].forEach(f => { if (f) { f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = 'scale(' + k + ')'; } }); if (live && !next) live.contentWindow.postMessage({ look: lookOf() }, '*');
    }
    /* chỗ đặt khung phải hiện sẵn: khung nằm trong chỗ đang ẩn thì trang bài tưởng màn hình rộng 0 và xếp nút theo kiểu điện thoại */
    const seat = f => { box.hidden = false; box.append(f); };
    async function load() {
      if (!on) return; clearTimeout(timer); timer = 0; const my = ++seq, S = o.doc(); clearTimeout(kill); if (S.format === 'ly') { loadLy(S, my); return; } if (S.format === 'ie' && ver === 'lesson' && !V.can(S)) { ver = 'mock'; mark(); mode(); } if (les()) { loadLesson(S, my); return; } if (S.format === 'ie' && !V.can(S)) { drop(); say('Phần Speaking chưa có trang cho học sinh, soạn ở Khung soạn.'); return; }
      const B = build(S); at = B.at; of = B.of; let i = of[want] == null ? -1 : of[want];
      if (!at.length) { say('Đề chưa có câu hỏi nào.'); return; } if (i < 0) i = Math.max(0, at.findIndex(x => x > want)); if (i !== pos.part) pos = { v: pos.v, y: [0, 0], part: i };
      let html; try { html = page(await frame(ver, baseOf(S)), ver, B, o.title().replace(/ \(/g, '\u00a0('), /* khung cắt tên ở dấu ngoặc đầu tiên */ { id: my, part: i, v: pos.v, y: pos.y, look: lookOf(), ver, pos: sh.pos.get() || {}, edit: act === 'fix', pe: canPos(), lt: !S.noly && !(act === 'try' && ver === 'mock') && window.GBLesson.packDoc(S).length > 0, /* tab Lý thuyết trước bài tập 1 */ focus: act === 'try' && ver === 'inclass' && /^(?:tn|va|gs)$/.test(S.format), /* Làm thử In-class: đúng kiểu 1 câu, Danh sách như lúc dạy */ tools: act === 'fix' && !!(o.tools && o.tools()) }, S); } catch (e) { if (my === seq) say('Không mở được bản xem thử, kiểm tra mạng rồi thử lại.'); return; }
      if (my !== seq || !on) return; if (next) next.remove(); if (!live) say('Đang mở…');
      const f = mk('iframe'); f.title = 'Giao diện trên thiết bị'; f._refs = B.refs; f._b = B; f.setAttribute('sandbox', 'allow-scripts'); f.dataset.id = my; f.style.visibility = 'hidden'; f.srcdoc = html; next = f; seat(f); fit(); kill = setTimeout(() => swap(f), 8000);
    }
    /* Lý thuyết: đúng trang học sinh (soan/doc.js), chỉ xem, sửa ở Khung soạn */
    const ly = () => (o.doc() || {}).format === 'ly';
    function loadLy(S, my) {
      at = of = S.parts.map((_, i) => i); if (!at.length) { drop(); say('Bài chưa có mục nào.'); return; } if (next) next.remove(); if (!live) say('Đang mở…');
      const f = mk('iframe'), base = new URL('./', location.href).href; f.title = 'Giao diện trên thiết bị'; f._refs = { q: {}, parts: {} }; f._b = {}; f.setAttribute('sandbox', 'allow-scripts'); f.dataset.id = my; f.style.visibility = 'hidden';
      f.srcdoc = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="' + base.replace(/"/g, '%22') + '"><script src="soan/doc.js?v=2"></script></head><body><script>GBDoc.show(' + JSON.stringify({ title: o.title(), parts: window.GBExamTheory.pack(S) }).replace(/</g, '\\u003c') + ',' + my + ',' + (+pos.y[0] || 0) + ')</script></body></html>'; next = f; seat(f); fit(); kill = setTimeout(() => swap(f), 8000);
    }
    /* chế độ Lý thuyết: trang do exam-lesson.js vẽ; đang mở sẵn thì chỉ gửi nháp mới, không mở lại khung */
    const les = () => ver === 'lesson', lesson = at => { if (live && live._les) live.contentWindow.postMessage({ lesson: { ...lesOf(), at } }, '*'); };
    const lesOf = () => { const S = o.doc(); const LS = window.GBLesson; return { part: LS.home(S, want), parts: act === 'fix' ? S.parts.map((P, i) => ({ i, t: LS.nameAt(S, i), nd: window.GBExamOps.contOf(P), ly: P.ly || [] })).filter(z => LS.home(S, z.i) === z.i) : LS.packDoc(S) }; };
    function loadLesson(S, my) {
      at = S.parts.map((_, i) => i); of = at.map(i => window.GBLesson.home(S, i)); if (!at.length) { drop(); say('Đề chưa có phần nào.'); return; } if (live && live._les === act && !next) { stale = false; lesson(); return; } if (next) next.remove(); if (!live) say('Đang mở…');
      const f = mk('iframe'), D = lesOf(); f.title = 'Lý thuyết'; f._refs = { q: {}, parts: {} }; f._b = {}; f._les = act; f.setAttribute('sandbox', 'allow-scripts'); f.dataset.id = my; f.style.visibility = 'hidden';
      f.srcdoc = lessonHtml(o.title(), D.parts, D.part, my, act === 'fix'); next = f; seat(f); fit(); kill = setTimeout(() => swap(f), 8000);
    }
    /* cột phần: thanh định dạng nổi sát chữ đang bôi đen, đề không bị đẩy xuống */
    function float(f, r) {
      const b = fmt.node; if (!(o.col && o.col())) { b.classList.remove('is-at'); b.style.left = b.style.top = ''; return; } b.classList.toggle('is-at', !!r); if (!r) return;
      const k = scale(), N = node.getBoundingClientRect(), F = f.getBoundingClientRect(), S0 = stage.getBoundingClientRect(), x = F.left - N.left + r[0] * k, y = F.top - N.top + r[1] * k, e = F.top - N.top + r[3] * k, h = b.offsetHeight, lo = S0.top - N.top, up = y - h - 8; if (e < lo || y > N.height) { b.classList.remove('is-at'); return; }
      b.style.left = Math.max(4, Math.min(x, N.width - b.offsetWidth - 4)) + 'px'; b.style.top = Math.max(lo, up >= lo ? up : Math.min(e + 8, N.height - h - 4)) + 'px';
    }
    const say = t => { msg.textContent = t; msg.hidden = !t; box.hidden = !!t && !live && !next; };
    function swap(f) { if (f !== next) return; fmt.node.classList.remove('is-at'); clearTimeout(kill); if (live) live.remove(); live = f; next = null; fmt.show(null); stale = false; f.style.visibility = ''; say(''); paintWho(); live.contentWindow.postMessage({ look: lookOf() }, '*'); }
    addEventListener('message', e => {
      const m = e.data; if (!m || !m.gbxem || !on) return; const f = [live, next].find(z => z && z.contentWindow === e.source); if (!f || +f.dataset.id !== m.gbxem) return;
      if (m.ready) { swap(f); part(want); if (pend) { const p = pend; pend = null; ask(...p); } else tools(); } if (m.bad) node.dataset.bad = m.bad;
      if (m.act && f === live && !stale) { if (m.act === 'exp') settle(); o.onAct(m.act, f._refs.q[m.n] || null, m); }
      if (m.q && (m.hit || Date.now() - led > 700) && f === live && !stale && f._refs.q[m.q]) { const i = o.onAsk(f._refs.q[m.q]); if (i != null) want = i; }
      if (m.sel !== undefined && f === live) { fmt.show(m.sel); float(f, m.at2); }
      if (m.pos && f === live) moved(m.pos); if (m.look && (f === live || m.look.now)) looked(m.look);
      if (m.swap && f === live && !stale && f._refs.q[m.swap.n]) o.onSwap(f._refs.q[m.swap.n], m.swap.a, m.swap.b);
      if (m.ed && f === live && !stale) { if (f._b.ie) takeIe(f, m.ed); else take(f._refs, m.ed); }
      if (m.lygo && f === live && !next) { const L = window.GBLesson.packDoc(o.doc()).map(z => z.i); if (L.length && !L.includes(window.GBLesson.home(o.doc(), want))) { want = L[0]; o.onPart(want); } setVer('lesson'); return; } if (m.lyback && f === live) { setVer(lastV); return; }
      if (m.at && f === live && !next) { pos = m.at; if (m.moved && Date.now() - led > 700 && at[pos.part] != null && of[want] !== pos.part) { want = at[pos.part]; o.onPart(want); paint(); } }
    });
    /* chỗ vừa sửa trong khung -> nháp; khung đang giữ đúng chữ đó rồi nên không mở lại */
    const bareText = h => plain(h).replace(/\s+/g, ' ').trim().slice(0, 40);
    function take(R, e) {
      const h = X.cleanHtml(String(e.h || '')).replace(/&nbsp;/g, ' '), z = e.p != null && R.parts[e.p], q = R.q[e.n], P = z ? z.P : q && o.doc().parts.find(p => p.qs.includes(q)); if (!P || !o.doc().parts.includes(P)) return;
      if (z) { if (e.k === 'title') P.title = h; else if (e.k === 'lead') P.lead = z.pre + h; else if (e.k === 'para' && P.paras[e.i]) P.paras[e.i].h = z.back(h); else return; }
      else if (e.k === 'key') { if (!/^[A-H]$/.test(e.h)) return; if (OP.wide(P)) { if (OP.toggle(o.doc(), P, q, e.h)) { o.onSeat(q); return; } } else q.key = e.h; q.clash = ''; q.note = ''; }
      else if (e.k === 'root') { q.root = bareText(h); if (!q.root) delete q.root; }
      else if (e.k === 'ans') { q.ans = String(e.h).trim(); q.note = ''; }
      else if (e.k === 'opt') { if (!(e.i in q.opts)) return; q.opts[e.i] = h; }
      else { const c = /_{3,}/.exec(q.stem), mc = q.opts.length > 0; if (e.k === 'b') { if (!c) return; q.stem = q.stem.slice(0, c.index) + c[0] + h; } else if (e.k === 'a') q.stem = mc || !c ? h : h + q.stem.slice(c.index); else return; }
      settle(); o.onEdit(P, q, e.k, e.f);
    }
    function takeIe(f, e) { const r = V.take(o.doc(), f._b, e); if (!r) return; if (r.keys) f.contentWindow.postMessage({ keys: r.keys }, '*'); settle(); o.onEdit(r.P, r.q, r.k, e.f); }
    /* đang có bản mở dở thì hoãn lại, chờ gõ xong */
    function settle() {
      if (next || timer) { if (next) { seq++; clearTimeout(kill); next.remove(); next = null; } clearTimeout(timer); timer = setTimeout(load, 1500); }
    }
    let led = 0; /* vừa đổi phần ở khung soạn: tin cũ từ khung xem tới trễ thì bỏ */
    function part(i) { led = Date.now(); want = i; paint(); const k = of[i], P = o.doc().parts[i]; if (live && k != null && !next) live.contentWindow.postMessage({ go: k, q: P && live._b.ie && P.qs[0] ? P.qs[0].n : 0 }, '*'); }
    /* tools: phần của giáo viên cho câu đang chọn (exam-tools.js); ask lúc khung đang mở lại thì chờ mở xong */
    let pend = null; const tools = focus => { const d = act === 'fix' && o.tools && o.tools(); if (!d || !live || next || stale) return; const { q, mv, ...z } = d, R = live._refs.q, num = x => +Object.keys(R).find(k => R[k] === x) || 0; if (focus) live.contentWindow.focus(); /* khung vừa mở lại chưa ai bấm vào thì trình duyệt không cho tự đặt con trỏ */ live.contentWindow.postMessage({ tools: { ...z, mv: (mv || []).map(L => L.map(num).filter(Boolean)).filter(L => L.length > 1), n: q ? +Object.keys(live._refs.q).find(k => live._refs.q[k] === q) || 0 : 0, focus } }, '*'); };
    function ask(q, focus) { if (stale || next || !live) { pend = [q, focus]; return; } if (o.tools && o.tools()) setTimeout(() => tools(focus)); if (!q) return; const f = live, n = f && !next && +Object.keys(f._refs.q).find(k => f._refs.q[k] === q), i = o.doc().parts.findIndex(P => P.qs.includes(q)); if (n) { led = Date.now(); want = i; f.contentWindow.postMessage({ go: of[i], q: n }, '*'); } }
    const mode = () => { node.dataset.dev = dev; node.hidden = dev === 'edit'; segMode.hidden = tune.hidden = dev === 'edit' || ly(); segAct.hidden = ly() || dev === 'edit' && !(wide() && (o.doc().format !== 'ie' || V.can(o.doc()))); mark(); paintVer(); paintPos(); paintWho(); o.onMode(dev, !!size()[4], hand); hand = false; place(); };
    let hand = false; /* tự tay chọn thiết bị thì nhớ cho lần sau */
    async function set(k) {
      if (k === dev) return; if (k === 'edit') act = 'fix'; else if (wide() && small(k)) act = base = 'try'; dev = k; pos.y = [0, 0]; seenNow = {}; if (open && k === 'edit') toggle(false); mark(); drop(); if (open) paint();
      if (k === 'edit') { on = false; seq++; clearTimeout(timer); timer = 0; clearTimeout(kill); mode(); return; }
      const first = !on; on = true; mode(); fit(); if (first) { want = o.part(); if (!sh.get()) { say('Đang mở…'); await Promise.all([sh.load(), sh.pos.load()].map(p => p.catch(() => {}))); /* chưa có mẫu chung thì theo mặc định */ if (dev !== k) return; } } load();
    }
    /* ---- vị trí các nút: kéo trong khung lúc Sửa, lưu chung cho mọi đề, riêng từng bản và riêng điện thoại ---- */
    const sh = o.shared, undo = mk('button', 'btn-soft sd-mini', 'Đặt lại nút'), told = mk('span', 'sd-ps'); undo.type = 'button'; undo.title = 'Đưa các nút về vị trí cũ'; told.setAttribute('role', 'status'); let sent = 0;
    const kind = () => size()[2] <= 700 ? 'phone' : 'pc', paintPos = () => { const p = sh.pos.get(); undo.hidden = dev === 'edit' || ly() || !canPos() || !(p && p[kind()] && p[kind()][ver]); if (dev === 'edit') told.textContent = ''; };
    async function savePos(fn) {
      const my = ++sent; told.textContent = 'Đang lưu'; told.classList.remove('is-bad');
      try { const p = JSON.parse(JSON.stringify(sh.pos.get() || await sh.pos.load())); fn(p); const w = sh.pos.save(p); paintPos(); await w; if (my === sent) told.textContent = 'Đã lưu vị trí nút'; } catch (e) { if (my === sent) { told.textContent = 'Chưa lưu được vị trí nút, thử lại khi có mạng'; told.classList.add('is-bad'); } }
    }
    const moved = m => { if (m.d !== kind() || m.v !== ver) return; savePos(p => { const d = p[m.d] = p[m.d] || {}; (d[m.v] = d[m.v] || {})[m.row] = m.val; }); };
    undo.onclick = () => { const d = kind(), v = ver; savePos(p => { if (p[d]) delete p[d][v]; }).then(() => { if (live) live.contentWindow.postMessage({ pos: sh.pos.get() || {} }, '*'); }); };
    /* ---- cỡ chữ, khoảng cách, cột, độ rộng bài đọc: kéo tay cầm ngay trên đề (exam-look.js) hoặc bấm + − trong bảng; điện thoại có thêm các mục của exam-phone.js ---- */
    const panel = mk('section', 'sd-card sd-ui'), tune = mk('button', 'btn-soft sd-mini', 'Chỉnh giao diện'), back = mk('button', 'btn-soft sd-mini', 'Hoàn tác giao diện'); tune.type = back.type = 'button'; panel.hidden = true; panel.setAttribute('aria-label', 'Chỉnh giao diện'); let seenNow = {}, past = [], saves = 0;
    /* chỉnh cho dạng bài của phần đang xem (mặc định) hay mọi dạng bài; dạng nào cũng riêng từng loại máy */
    let every = false; const formNow = () => LK.form(o.doc(), o.doc().parts[o.part()]), kindOf = () => every ? '' : formNow();
    const own = () => { const u = (o.doc() || {}).ui; /* đóng đề rồi mà khung còn báo về thì không có nháp */ return !!(u && u.own); }, uiNow = () => UI(own() ? o.doc().ui.set : sh.get()), stu = () => ver !== 'inclass' && ver !== 'lesson', scale = () => { const z = live || next, m = z && /scale\(([\d.]+)/.exec(z.style.transform); return m ? +m[1] : 1; };
    const lookOf = () => ({ set: stu() ? uiNow().look : {}, o: { dev, kind: !every, forms: o.doc().format === 'ie' ? null : at.map(i => LK.form(o.doc(), o.doc().parts[i])), k: scale(), swap: act === 'fix', grab: stu() && open !== 'lam' && (act === 'fix' || open), scope: (every || !formNow() ? '' : formNow() + ', ') + (own() ? 'đề này' : 'mọi đề') } });
    const push = () => { if (live) live.contentWindow.postMessage({ look: lookOf() }, '*'); if (next) load(); };
    async function put(u, undoing) {
      if (own()) { o.doc().ui.set = UI(u); note.textContent = ''; o.onUi(); push(); paint(); return; }
      const my = ++saves, say1 = (t, bad) => { if (my !== saves) return; note.textContent = told.textContent = t; told.classList.toggle('is-bad', !!bad); }; say1('Đang lưu');
      try { if (!sh.get()) await sh.load(); if (!undoing) { past.push(sh.get()); if (past.length > 40) past.shift(); } const w = sh.save(u); push(); paint(); await w; say1('Đã lưu mẫu chung'); } catch (e) { say1('Chưa lưu được giao diện, thử lại khi có mạng', true); push(); }
    }
    const tweak = (d, k, v) => put({ look: LK.put(JSON.parse(JSON.stringify(uiNow().look)), d, kindOf(), k, v) });
    back.onclick = () => { const u = past.pop(); if (u) put(u, true); };
    const who = seg('Áp dụng cho', [['all', 'Mọi đề'], ['own', 'Riêng đề này']], () => own() ? 'own' : 'all', k => { const d = o.doc(); if ((k === 'own') === own()) return; if (k === 'own') d.ui = { own: true, set: UI(d.ui && d.ui.set || sh.get()) }; else if (d.ui) d.ui.own = false; note.textContent = ''; o.onUi(); push(); paint(); }); who.dataset.r = 'who';
    const note = mk('span', 'sd-un'); note.setAttribute('role', 'status');
    /* một vùng: ba nhóm Chữ, Bố cục, Làm bài nằm ngay trên đề (.sd-fbar), bấm nhóm nào thì hàng chỉnh của nhóm đó xổ ở dưới; màn hình hẹp hơn thì vẫn là bảng Chỉnh giao diện */
    const strip = () => !!(o.one && o.one()), fbar = mk('div', 'sd-fbar'), info = mk('span', 'sd-fi'), forDev = () => 'Chỉ trên ' + (size() ? size()[1] : ''), kinds = mk('div', 'kho-sub'); kinds.setAttribute('role', 'group'); kinds.setAttribute('aria-label', 'Dạng bài'); kinds.dataset.r = 'kind';
    ['one', 'all'].forEach(k => { const b = mk('button', ''); b.type = 'button'; b.dataset.k = k; b.onclick = () => { every = k === 'all'; push(); paint(); }; kinds.append(b); });
    const groups = mk('div', 'kho-sub'); groups.setAttribute('role', 'group'); groups.setAttribute('aria-label', 'Chỉnh giao diện'); LK.GROUPS.forEach(([k, t]) => { const b = mk('button', '', t); b.type = 'button'; b.dataset.k = k; b.onclick = () => toggle(open === k ? false : k); groups.append(b); });
    fbar.append(info); let ddFor = null; /* một hàng: các mục chỉnh là ô xổ, bên phải là ô Áp dụng (dạng bài nào, đề nào, Hoàn tác giao diện, Về mặc định) */
    /* ba nhóm nằm chung hàng với Dạng bài, đầu thanh thiết bị; hàng đó chật quá thì về hàng riêng trên đề */
    function home() {
      if (!strip() || groups.hidden || !bar.offsetParent) return; if (o.col && o.col()) { if (groups.parentNode !== bar) bar.prepend(groups); return; } const w = bar.parentNode, over = () => { const x = bar.getBoundingClientRect().left; return x < w.getBoundingClientRect().left || [...w.querySelectorAll('.sd-ptl .sd-ka>*')].some(e => e.offsetParent && e.getBoundingClientRect().right > x - 8); }, was = groups.parentNode, f = document.activeElement;
      const tb = w.querySelector('.sd-edit>.kho-sub'), kd = w.querySelector('.sd-ptl .sd-kind'); if (tb && tb.offsetParent && kd) { if (was !== kd) kd.append(groups); } /* IELTS: hàng trên là tab các phần nên nằm cuối hàng Dạng bài */ else { if (was !== bar) bar.prepend(groups); if (over()) fbar.prepend(groups); } if (groups.parentNode !== was && groups.contains(f)) f.focus();
    }
    function place() {
      const s = strip(), was = fbar.parentNode === node; if (s !== was || s && (!ddFor || who.parentNode !== ddFor.lastChild)) {
        if (open) toggle(false); if (s) { node.prepend(fbar, panel, fmt.node); bar.prepend(groups); fbar.append(undo, told); ddFor = ddFor || dd('', kinds, who, info); ddFor.classList.add('sd-for'); ddFor.lastChild.append(kinds, who, info); } else { if (node.parentNode && panel.parentNode === node) node.before(panel); fbar.remove(); groups.remove(); fmt.node.remove(); const p = ddUi.querySelector('.sd-ddp'); p.append(who, tune, back, undo, told); }
        node.classList.toggle('is-f', s); label(); paintWho();
      }
    }
    const paintWho = () => {
      if (!o.doc()) return;
      const s = strip(), off = dev === 'edit' || !stu() || ly(); tune.hidden = off; who.hidden = off || s && !open; back.hidden = off || own() || !past.length || s && !open; groups.hidden = off; info.hidden = off || !open; info.textContent = forDev(); fmt.node.hidden = !s || dev === 'edit' || ly() || les() || act !== 'fix' || !!open; /* thanh định dạng kiểu Word: chỉ lúc Sửa, nhường chỗ khi mở Chữ, Bố cục, Làm bài */
      groups.children[2].hidden = o.doc().format === 'ie'; [...groups.children].forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === open); b.setAttribute('aria-expanded', b.dataset.k === open); }); [...who.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (own() ? 'own' : 'all')));
      const f = off ? '' : formNow(); kinds.hidden = !f || !open; kinds.children[0].textContent = f; kinds.children[1].textContent = 'Mọi dạng'; [...kinds.children].forEach(b => b.setAttribute('aria-pressed', (b.dataset.k === 'all') === every)); if (ddFor) { const t = [f && (every ? 'Mọi dạng' : f), own() ? 'riêng đề này' : 'mọi đề'].filter(Boolean).join(', '); ddFor.firstChild.textContent = t[0].toUpperCase() + t.slice(1); ddFor.firstChild.setAttribute('aria-label', 'Áp dụng cho: ' + t); }
    };
    function paint() {
      paintWho(); if (!open || !size()) return; for (let i = DD.length; i--;) if (DD[i].dataset.n === 'ur') DD.splice(i, 1); /* ô xổ của lần vẽ trước */ const u = uiNow(), d = dev, f = kindOf(), all = strip() ? '' : 'all', row = (t, s) => { const r = mk('div', 'sd-ur'); r.append(mk('b', '', t), s); return r; }, focus = document.activeElement && panel.contains(document.activeElement) ? [document.activeElement.closest('[data-r]') && document.activeElement.closest('[data-r]').dataset.r, document.activeElement.dataset.k] : null;
      const val = k => { const v = (every ? u.look[d] || {} : LK.pick(u.look, d, f))[k]; return v == null ? seenNow[k] : v; };
      const one = k => {
        const v = val(k), G = LK.SEG[k]; if (!LK.fits(k, d) || seenNow[k] == null) return []; if (G) { const s = seg(G[0], G[1].map(([x, t]) => [String(x), t]), () => String(val(k)), x => tweak(d, k, G[1].find(z => String(z[0]) === x)[0])); s.dataset.r = k; let c = s; if (!all) { const now = s.querySelector('[aria-pressed=true]'); c = dd(now ? now.textContent : '', s); c.dataset.n = 'ur'; c.firstChild.setAttribute('aria-label', G[0] + ': ' + c.firstChild.textContent); } const r = row(G[0], c); if (k === 'opt') { r.append(mk('small', 'sd-cut')); r.cut = () => { const m = val(k), c = seenNow.real; r.lastChild.textContent = c < Math.min(m, 4) ? 'câu dài giữ ' + c : ''; }; r.cut(); } return [r]; }
        const [, t, show] = LK.ITEMS.find(x => x[0] === k), s = mk('div', 'sd-st2'), out = mk('output', '', show(v)); s.dataset.r = k;
        const go = (n, c, l) => { const b = mk('button', 'btn-soft', c), to = LK.next(k, v, k === 'lw' ? n * 5 : n, d); b.type = 'button'; b.dataset.k = n; b.setAttribute('aria-label', t + ': ' + l); b.disabled = to === v; b.onclick = () => tweak(d, k, to); return b; }; s.append(go(-1, '−', 'giảm'), out, go(1, '+', 'tăng')); return [row(t, s)];
      };
      const reset = mk('button', 'btn-soft sd-mini', 'Về mặc định'), done = mk('button', 'btn-primary sd-mini', 'Xong'), end = mk('div', 'sd-ue'), L = u.look, K = L.kinds || {}; reset.type = done.type = 'button'; done.onclick = () => toggle(false);
      reset.onclick = () => { const z = JSON.parse(JSON.stringify(L)); if (f) delete z.kinds[f][d]; else { delete z[d]; Object.values(z.kinds || {}).forEach(x => { delete x[d]; }); } put({ look: z }); }; reset.disabled = f ? !(K[f] && K[f][d]) : !L[d] && !Object.values(K).some(x => x[d]); if (!all && ddFor) { const r = row('Áp dụng', ddFor); r.classList.add('sd-fr'); ddFor.lastChild.replaceChildren(kinds, who, back, reset, info); end.append(r, note); } else end.append(reset, note, done);
      const rows = LK.GROUPS.filter(g => all ? g[0] !== 'lam' || o.doc().format !== 'ie' : g[0] === open).flatMap(g => { const R = g[2].flatMap(one); return all && R.length ? [mk('h4', '', g[1]), ...R] : R; });
      panel.replaceChildren(...(all ? [mk('h3', '', 'Giao diện ' + size()[1]), kinds, mk('p', 'sd-uh', own() ? 'Chỉ đề này đổi.' : 'Đổi cho mọi đề đang dùng mẫu chung.')] : []), ...rows, end);
      if (focus && focus[0]) { const b = panel.querySelector('[data-r="' + focus[0] + '"] [data-k="' + focus[1] + '"]'); const z = b && b.closest('.sd-dd'); if (z && !b.offsetParent) z.firstChild.focus(); else if (b) (b.disabled ? b.parentElement.querySelector('button:not(:disabled)') || b : b).focus(); }
    }
    /* v: nhóm đang mở (chu, bo, lam), all là cả bảng, false là đóng. Làm bài thì chuyển sang Làm thử để thấy đúng cách học sinh làm; Chữ, Bố cục thì vẫn sửa đề được */
    async function toggle(v) {
      if (v === true) v = 'all'; if (v && !open) base = act; /* đóng thì về đúng thao tác lúc mở, đang Làm thử vẫn chỉnh được Kiểu chữ, Bố cục */ open = v; const a = v === 'lam' || v === 'all' ? 'try' : base, turn = act !== a; act = a; mark(); paintVer(); paintPos(); if (!turn && live) live.contentWindow.postMessage({ pe: canPos() }, '*'); tune.setAttribute('aria-pressed', !!v); panel.hidden = !v; o.onPanel(!!v && !strip()); paintWho(); requestAnimationFrame(fit); if (!v) { if (turn && on) load(); else push(); return; } note.textContent = '';
      if (turn) load(); else push();
      if (!sh.get()) { panel.replaceChildren(mk('p', 'sd-none', 'Đang tải…')); try { await sh.load(); } catch (e) { if (open) panel.replaceChildren(mk('p', 'sd-none', 'Không tải được mẫu chung, kiểm tra mạng rồi mở lại.')); return; } } paint(); fit();
    }
    /* khung báo: now = số đang thấy trên đề, d k v = vừa kéo */
    function looked(m) { if (m.now) { seenNow = m.now; [...panel.querySelectorAll('.sd-ur')].forEach(r => r.cut && r.cut()); if (open && !panel.contains(document.activeElement)) paint(); return; } if (m.d === dev && stu()) tweak(m.d, m.k, m.v); }
    tune.onclick = () => toggle(open ? false : 'all'); const segDev = seg('Chế độ', DEVS, () => dev, k => { hand = true; if (k !== 'edit') lastD = k; if (act === 'try') base = 'try'; set(k); }), setVer = k => { if (k !== 'lesson') lastV = k; ver = k; if (open && !stu()) toggle(false); told.textContent = ''; mark(); drop(); mode(); if (on) o.onVer(); load(); }, segMode = seg('Soạn', MODES, () => les() ? 'lesson' : 'ex', k => { if ((k === 'lesson') !== les()) setVer(k === 'lesson' ? k : lastV); }), segVer = seg('Bản', VERS, () => ver, setVer), segAct = seg('Thao tác', [['fix', 'Sửa'], ['try', 'Làm thử']], () => act, k => { if (open) toggle(false); if (k === act && live) return; act = base = k; if (wide()) { const d = k === 'try' ? lastD : 'pc'; if (d !== dev) { hand = true; set(d); return; } } paintVer(); paintPos(); paintWho(); load(); });
    /* đang Sửa bản Mock thì không cần chọn bản; Sửa bản khác (qua từ Làm thử, để kéo nút riêng của bản đó) thì vẫn hiện cho biết đang ở bản nào */
    const paintVer = () => { segDev.hidden = wide() && (dev === 'edit' || act === 'fix'); segDev.children[0].hidden = wide(); segVer.hidden = dev === 'edit' || ly() || les() || act === 'fix' && ver === 'mock'; };
    const mark = () => [[segDev, dev], [segMode, les() ? 'lesson' : 'ex'], [segVer, ver], [segAct, dev === 'edit' ? '' : act]].forEach(([s, v]) => [...s.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === v)));
    /* máy tính: thiết bị, bản và giao diện là ba ô xổ (.sd-dd); điện thoại vẫn trải ra như cũ */
    const DD = [], ac = new AbortController(), shut = () => DD.forEach(d => { d.classList.remove('is-on'); d.firstChild.setAttribute('aria-expanded', 'false'); });
    const dd = (name, ...L) => { const d = mk('div', 'sd-dd'), b = mk('button', 'sd-ddb', name), p = mk('div', 'sd-ddp'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); p.append(...L); d.append(b, p); DD.push(d);
      b.onclick = () => { const v = !d.classList.contains('is-on'); shut(); d.classList.toggle('is-on', v); b.setAttribute('aria-expanded', v); if (v) { const f = p.querySelector('[aria-pressed=true]') || p.querySelector('button'); if (f && f.offsetParent) f.focus(); } };
      p.addEventListener('click', e => { if (e.target.closest('button')) { shut(); if (b.offsetParent) b.focus(); } }); d.addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('is-on')) { shut(); b.focus(); } }); return d; };
    const ddDev = dd('', segDev), ddMode = dd('', segMode), ddVer = dd('', segVer), ddUi = dd('Giao diện', who, tune, back, undo, told), label = () => { [[ddDev, segDev], [ddMode, segMode], [ddVer, segVer]].forEach(([d, s]) => { const on1 = s.querySelector('[aria-pressed=true]'); d.firstChild.textContent = on1 ? on1.textContent : ''; d.firstChild.setAttribute('aria-label', s.getAttribute('aria-label') + ': ' + d.firstChild.textContent); }); [[ddDev, segDev.hidden], [ddVer, segVer.hidden], [ddMode, segMode.hidden || (o.doc() || {}).format === 'ie' && !V.can(o.doc())], [ddUi, strip() || who.hidden && undo.hidden && back.hidden]].forEach(([d, h]) => { if (d.hidden !== h) d.hidden = h; }); ddUi.classList.toggle('is-ed', !!open); }; /* chỉ ghi khi đổi, không thì tự gọi lại mãi */
    fmt = window.GBExamFmt.bar((k, v) => { if (!live || next) return; const f = live; setTimeout(() => { f.contentWindow.focus(); f.contentWindow.postMessage({ fmt: [k, v] }, '*'); }); }, dd); fmt.node.hidden = true;
    new MutationObserver(label).observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
    new MutationObserver(() => { if (told.classList.contains('is-bad') && told.textContent && !told.offsetParent && window.LMS) LMS.toast(told.textContent); }).observe(told, { childList: true });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.sd-dd')) shut(); }, { signal: ac.signal }); addEventListener('blur', shut, { signal: ac.signal });
    bar.append(ddDev, ddMode, ddVer, segAct, ddUi);
    const drop = () => { [live, next].forEach(f => f && f.remove()); live = next = null; }; /* đổi khổ hay đổi bản thì mở lại từ đầu, vì trang bài tính bố cục lúc mở */
    new ResizeObserver(() => requestAnimationFrame(() => { home(); fit(); })).observe(stage);
    mode(); label();
    return { line(n, u) { if (live) live.contentWindow.postMessage({ line: { n, u } }, '*'); }, bar, node, panel, part, ask, tools, fit, home, qAt: n => live && live._refs.q[n] || null, pick(k) { hand = true; set(k); }, dd: (n, ...L) => { for (let i = DD.length; i--;) if (DD[i].dataset.n === n && !DD[i].isConnected) DD.splice(i, 1); const d = dd(n, ...L); d.dataset.n = n; return d; }, set, look() { push(); paint(); }, close() { ac.abort(); if (open) toggle(false); on = false; seq++; clearTimeout(timer); clearTimeout(kill); drop(); node.hidden = true; },
      /* nháp đổi ở ngoài khung: now = đổi thứ tự phần, câu, đổi cả nháp thì mở lại ngay và bỏ qua chỗ sửa từ khung cũ */
      touch(now) { if (!on) return; clearTimeout(timer); if (now) { stale = true; load(); } else timer = setTimeout(load, 700); }, get on() { return on; }, get open() { return !!open; }, get state() { return { dev, ver, act: open ? base : act, lastD }; },
      /* vừa nới cửa sổ qua cột phần: đang Sửa trên máy nhỏ thì thành Làm thử */
      widen() { if (wide() && small(dev) && act === 'fix') { act = base = 'try'; lastD = dev; drop(); load(); } mode(); }, lesson, show: v => setVer(v) };
  }
  /* html(nháp, bản, tên, cfg): nguyên trang của khung, để thử trong tools/check-exam-editor.mjs */
  return { create, build, shared, lessonHtml, normUi: UI, html: async (S, ver, title, cfg) => { const B = build(S); return page(await frame(ver, baseOf(S)), ver, B, title, { id: 1, part: 0, v: 'p', y: [0, 0], ...cfg }, S); } };
})();
