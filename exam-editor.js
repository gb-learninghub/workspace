/* Soạn tài liệu trong Học liệu: cửa sổ thả file đề và key; màn hình sửa chữ, đáp án, giải thích, dẫn chứng; tự lưu nháp.
   library.js nạp file này khi mở #soan. Đọc Word: exam-import.js; lưu: exam-store.js.
   Mọi chữ có định dạng đều qua cleanHtml trước khi hiện và trước khi lưu. */
window.GBExamEditor = (() => {
  'use strict';
  const CK = window.GBExamCheck, OC = window.GBExamOcr, MISREAD = {}; /* MISREAD: tên file → chữ máy đọc không chắc (exam-ocr.js) */
  /* w: { step(chữ), off() }; PDF chỉ có hình, ảnh chụp thì nhận chữ */
  const readFile = async (f, w) => {
    const scan = async () => { const ps = await OC.read(f, w); MISREAD[f.name] = ps.doubt; return ps; }; if (f.pics) return scan(); const b = await f.arrayBuffer(); if (!/\.pdf$/i.test(f.name)) return X.readDocx(b);
    try { return await GBExamPdf.read(b); } catch (e) { if (e.message !== 'pdf_scan' && !(e.message === 'pdf_long' && await OC.isScan(b))) throw e; return scan(); }
  };
  const readBad = (f, e) => e.message === 'ocr_off' ? '' : f.name + (OC.SAY[e.message] || GBExamPdf.SAY[e.message] || (/\.pdf$/i.test(f.name) ? GBExamPdf.SAY.not_pdf : ' không phải file Word (.docx), PDF hay ảnh.'));
  const X = window.GBExamImport, clean = X.cleanHtml, plain = X.plain, KEYS = ['A', 'B', 'C', 'D'], PB = window.GBExamPublish, IE = window.GBExamIelts, SP = window.GBExamSplit, TACH = 'Tách theo phần', L8 = [...'ABCDEFGH'], OP = window.GBExamOps, TH = window.GBExamTheory, LY = TH.LY;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, x, f) => { const b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; };
  const str = x => typeof x === 'string' ? x : '';
  const TYPES = ['Đề thi', 'Bài tập'], DC = 'Đề cương', /* Đề cương: chỉ còn ở bài cũ, ô Nội dung thay bằng Lý thuyết (Bảo yêu cầu 28/12/2026) */ pad = n => String(n).padStart(2, '0'), numOf = q => q.no || q.n;
  /* phần riêng của nháp IELTS: bài đọc dùng chung, danh sách nối, ghi chú và bảng có chỗ trống (xem đầu exam-ielts.js) */
  const list = x => Array.isArray(x) ? x : [], cell = c => Array.isArray(c) && c.length === 3 && c.every(n => Number.isInteger(n) && n >= 0 && n < 200) ? { c: c.slice() } : {};
  const extra = P => ({ ...(Number.isInteger(P.t) && P.t >= 0 ? { t: P.t } : {}), ...(Array.isArray(P.bank) ? { bank: P.bank.map(b => [str(list(b)[0]).slice(0, 5), clean(str(list(b)[1]))]) } : {}), ...(P.bankTitle ? { bankTitle: clean(str(P.bankTitle)) } : {}), ...(P.multi && Array.isArray(P.bank) ? { multi: true } : {}), ...(P.any ? { any: true } : {}), ...(Array.isArray(P.sheet) ? { sheet: P.sheet.map(r => ({ h: clean(str(r && r.h)), ...cell(r && r.c) })) } : {}), ...(Array.isArray(P.miss) ? { miss: P.miss.map(Number).filter(Boolean) } : {}) });
  const keyFor = (d, P, q) => { const k = str(q.key); if (d.format !== 'ie') return P.any ? [...new Set(k.split(' '))].filter(x => L8.slice(0, list(q.opts).length).includes(x)).sort().join(' ') : KEYS.includes(k) ? k : ''; if (Array.isArray(P.bank)) return P.bank.some(b => list(b)[0] === k) ? k : ''; const L = L8.slice(0, list(q.opts).length); return P.any ? k.split(' ').filter(x => L.includes(x)).join(' ') : L.includes(k) ? k : ''; };
  const optsFor = (d, q, P) => d.format === 'ie' ? list(q.opts).slice(0, 8) : d.format === 'gs' ? list(q.opts).slice(0, P.any ? 8 : 4) : P.free && !list(q.opts).length ? [] : KEYS.map((_, i) => list(q.opts)[i]);
  /* hình: xem exam-pic.js; img: true là trong Word có hình mà trang không lấy được */
  const URLS = /^https?:\/\/[^"'<>\s]+$/, pics = h => ({ ...(list(h && h.pic).length ? { pic: h.pic.filter(Boolean).slice(0, 12).map(x => ({ src: URLS.test(str(x.src)) ? x.src : '', w: Math.min(2000, Math.max(0, Math.round(+x.w) || 0)), h: Math.min(4000, Math.max(0, Math.round(+x.h) || 0)) })) } : {}), ...(h && h.img ? { img: true } : {}) });
  /* đưa nháp về đúng khuôn, bỏ mọi thẻ lạ */
  const scrub = d => window.GBLesson.unite({ v: 1, format: str(d && d.format), ...(d && d.format === 'ie' ? { skill: IE.SKILLS.includes(d.skill) ? d.skill : 'Reading', texts: list(d.texts).map(T => ({ title: clean(str(T.title)), paras: list(T.paras).map(p => ({ h: clean(str(p.h)), src: !!p.src, ...pics(p) })), ...pics(T) })), ...(d.skill === 'Listening' && list(d.scr).some(Boolean) ? { scr: d.scr.slice(0, 6).map(t => str(t).slice(0, 12000)) } : {}) /* lời thoại từng Part, chỉ để lấy từ khó, không có trong bản đăng */ } : {}), type: str(d && d.type).slice(0, 40) || TYPES[0], ...(d && str(d.nm).trim() ? { nm: str(d.nm).trim().slice(0, 80) } : {}), /* tên đề Bảo tự đặt, hiện ở đầu trang bài làm */ ...(d && d.mins > 0 ? { mins: Math.min(300, Math.round(+d.mins)) } : {}), ...(list(d && d.audio).length ? { audio: d.audio.map(f => ({ src: URLS.test(str(f && f.src)) ? f.src : '', name: str(f && f.name), dur: +(f && f.dur) || 0 })) } : {}), ...(d && d.mix ? { mix: true } : {}), ...(d && /^(?:now|due)$/.test(d.show) ? { show: d.show } : {}), ...(d && (d.showp || d.show) ? { showp: /^(?:now|due)$/.test(d.showp || d.show) ? d.showp || d.show : '0' } : {}), /* xem đáp án ở Luyện tập; bản cũ chỉ có một mục chung thì chép sang */ ...(d && d.noly ? { noly: true } : {}), ...(d && /^[0-3]$/.test(d.tries) ? { tries: String(d.tries) } : {}), ...(d && d.lockn ? { lockn: true } : {}), ...(d && /^[pm]$/.test(d.way) ? { way: d.way } : {}), ...(d && d.noic ? { noic: true } : {}), ...(d && d.nokey ? { nokey: true } : {}), ...(d && d.keep ? { keep: true } : {}), ...(list(d && d.ocr).length ? { ocr: d.ocr.slice(0, 2000).map(x => [...[0, 1, 2].map(i => str(list(x)[i]).slice(0, 80)), ...(list(x)[3] ? [1] : [])]).filter(x => x[0]) } : {}), /* ocr: chữ nhận từ hình chưa chắc [chữ, hai chữ trước, hai chữ sau, 1 nếu phải khớp cả hai bên] */ /* keep: audio, hình của nháp này còn dùng ở nháp khác, xóa nháp thì giữ file */ ...(d && d.ui && typeof d.ui === 'object' ? { ui: { own: !!d.ui.own, set: window.GBExamPreview.normUi(d.ui.set) } } : {}), notes: (Array.isArray(d && d.notes) ? d.notes : []).map(str).filter(Boolean), files: { de: str(d && d.files && d.files.de), key: str(d && d.files && d.files.key) }, parts: (Array.isArray(d && d.parts) ? d.parts : []).map(P => ({
    label: str(P.label), ...(str(P.nm).trim() ? { nm: str(P.nm).trim().slice(0, 40) } : {}), kind: str(P.kind), lead: clean(str(P.lead)), title: clean(str(P.title)), mode: /^(cloze|order|read|list)$/.test(P.mode) ? P.mode : 'cloze', ...(P.fmt ? { fmt: str(P.fmt).slice(0, 40) } : {}), ...(P.nd ? { nd: str(P.nd).slice(0, 40) } : {}), ...(P.form ? { form: str(P.form).slice(0, 60) } : {}), ...(P.any && d.format !== 'ie' ? { any: true } : {}), ...(P.chk ? { chk: true } : {}), ...(P.mute ? { mute: true } : {}), ...(/^[pmi]{1,3}$/.test(P.skip || '') ? { skip: P.skip } : {}), ...(list(P.ly).length && d.format !== 'ly' ? { ly: window.GBLesson.clean(P.ly, clean, pics) } : {}), ...(P.say && typeof P.say === 'object' && Object.keys(P.say).length ? { say: Object.fromEntries(Object.entries(P.say).slice(0, 200).map(([w, p]) => [str(w).slice(0, 40), str(p).slice(0, 60)])) } : {}), ...(P.free ? { free: true } : {}), ...(Array.isArray(P.words) ? { words: P.words.slice(0, 80).map(w => [str(list(w)[0]).slice(0, 5), str(list(w)[1]).slice(0, 200)]) } : {}), ...pics(P), ...(d.format === 'ie' ? extra(P) : {}), ...(Array.isArray(P.au) && list(d.audio)[P.au[0]] ? { au: [P.au[0], Number.isFinite(P.au[1]) ? Math.max(0, P.au[1]) : null] } : {}),
    paras: (P.paras || []).map(p => ({ h: clean(str(p.h)), src: !!p.src, ...pics(p), ...(d.format === 'ly' && Array.isArray(p.tb) ? { tb: p.tb.slice(0, 500).map(r => list(r).slice(0, 12).map(c => ({ h: clean(str(c && c.h)), ...pics(c) }))), ...(p.th ? { th: true } : {}) } : {}) })),
    qs: (P.qs || []).map(q => ({ n: +q.n || 0, ...(+q.no ? { no: +q.no } : {}), stem: clean(str(q.stem)), opts: optsFor(d, q, P).map(x => clean(str(x))), key: keyFor(d, P, q), ans: str(q.ans), exp: str(q.exp), ev: str(q.ev), clash: KEYS.includes(q.clash) ? q.clash : '', note: str(q.note), ...(q.root ? { root: str(q.root).trim().slice(0, 40) } : {}), ...(q.spot && OP.normSpot(q.spot) ? { spot: OP.normSpot(q.spot) } : {}), ...pics(q) })) })) });
  /* mọi ô chữ của phần P trong nháp d (IELTS thì kèm bài đọc dùng chung) */
  const wordsOf = (d, P) => { const T = d.texts && d.texts[P.t], L = [P.lead, P.title, ...(P.paras || []).flatMap(p => p.tb ? p.tb.flat().map(c => c.h) : [p.h]), ...(T ? [T.title, ...T.paras.map(p => p.h)] : []), ...(P.bank || []).map(b => b[1]), ...(P.words || []).map(w => w[1]), ...(P.sheet || []).map(r => r.h), ...P.qs.flatMap(q => [q.stem, ...q.opts])].map(h => plain(str(h).replace(/<br>/g, ' '))); P.qs.forEach(q => L.push(q.ans, q.exp)); return L.filter(Boolean).map(t => t.replace(/\s/g, ' ')); };
  /* nháp vừa đọc từ hình: chép các chữ không chắc còn nằm trong nháp; đáp án A, B, C, D đọc không chắc thì ghi chú ở câu đó */
  function sign(d) {
    const F = d.files || {}, D = [F.de, F.key !== F.de && F.key].flatMap(n => n && MISREAD[n] || []); if (!D.length) return d; const T = d.parts.flatMap(P => wordsOf(d, P)), Q = d.parts.flatMap(P => P.qs);
    D.forEach(x => { const m = /^\W*(\d{1,3})?\s*[.):-]*\s*([A-D])\W*$/.exec(x.w), n = m && +(m[1] || (/(?:^|\s)\W*(\d{1,3})\W*$/.exec(x.a) || [])[1]), q = n && F.key && Q.filter(z => numOf(z) === n && z.key === m[2]); if (q && q.length === 1 && !q[0].note) q[0].note = 'Đáp án ' + m[2] + ' đọc từ hình chưa chắc, bấm lại để nhận'; });
    const at = (x, both) => T.reduce((n, t) => n + OC.find(t, [x.w, x.a, x.b, both]).length, 0), L = D.filter(x => { const n = at(x); x.both = n > 1 && at(x, 1) > 0; return n; }), seen = new Set(); if (L.length) d.ocr = L.map(x => [x.w, x.a, x.b, ...(x.both ? [1] : [])]).filter(x => !seen.has(x.join('|')) && seen.add(x.join('|'))); shots(L); return d;
  }
  /* hình cắt quanh chữ, chỉ giữ trong lần mở này của trình duyệt */
  const SHOT = 'gb_ocr'; let cuts = null; const cutOf = x => { if (!cuts) try { cuts = JSON.parse(sessionStorage.getItem(SHOT)) || {}; } catch (e) { cuts = {}; } return cuts[x.slice(0, 3).join('|')] || ''; };
  const shots = L => { cutOf(['']); L.forEach(x => { cuts[[x.w, x.a, x.b].join('|')] = x.pic; }); try { sessionStorage.setItem(SHOT, JSON.stringify(cuts)); } catch (e) { /* đầy bộ nhớ: chỉ mất hình đối chiếu khi tải lại trang */ } };
  const ERR = { de_empty: () => 'Không thấy câu hỏi nào trong file đề.', key_empty: () => 'Không thấy đáp án nào trong file key.', ly_empty: () => 'Không thấy lý thuyết nào trong file.', many: () => 'File này có nhiều đề, tách từng đề ra rồi thả.' };
  const STATE = { saving: 'Đang lưu', saved: 'Đã lưu', offline: 'Chưa lưu, chờ mạng', conflict: 'Đã sửa ở máy khác', gone: 'Đã xóa ở máy khác' };

  /* o: { client, programs, defaultProgram(), groups(program) -> [[nhãn, thứ tự]] hoặc null (xếp theo Đề NN), topics(program) -> [[tên chủ đề, thứ tự]] hoặc null, word(program) -> 'Đề', nameOf(slot), nextNo(program, group, type), taken(slot), go(id | null | 'new'), published(row) -> tải lại kho sau khi đăng, assign(row) -> mở hộp Giao bài }
     slot: chỗ của bài trong kho { program, group_label, group_order, part } */
  function mount(root, o) {
    let storage = null; try { storage = window.localStorage; } catch (e) { /* bị chặn: chỉ lưu trên server */ }
    const store = window.GBExamStore.create(o.client, storage);
    let S = null, row = null, now = 'saved', cur = 0, ask = null, askT = 0, pick = null, last = null, seq = 0, pas, qbox, bar, stateEl;
    const err = e => ERR[e.message] ? ERR[e.message]('') : e.message === 'not_found' ? 'Không tìm thấy nháp này.' : LMS.friendlyError(e);
    /* đề mới chưa có gì (row.id trống): gõ chữ đầu tiên hay thêm hình, audio mới tạo nháp, nên mở ra xem rồi về thì không để lại nháp trống */
    const HD = window.GBExamHard, hardOn = new Map(); let hardQ = Promise.resolve(), typed = 0;
    let birth = null, strip = null, idBtn = () => {};
    const saveRow = () => { window.GBLesson.unite(S); if (row.id) store.save(row.id, S); else born(); };
    function born() {
      if (birth) return birth; const R = row, Z = strip, P = Z.pl; let D = S; Z.node.inert = true; state('saving');
      const go = async () => {
        for (let i = 0; ; i++) {
          let s = P.slot(); if (!s || o.taken(s) || i && i < 9) { P.bump(i); s = P.slot(); } if (row === R) D = S;
          try { const r = await store.add({ ...s, format: D.format, doc: JSON.parse(JSON.stringify(D)) }); Object.assign(R, s, { id: r.id }); break; }
          catch (e) { if (e.message === 'slot_taken' && i < 9) continue; if (row === R) state('offline'); if (e.message === 'slot_taken' || Z.off || i > 60) throw e; await new Promise(f => setTimeout(f, 4000)); if (e.message !== 'slot_taken') i = -1; }
        }
        if (row !== R) return true; o.born(R.id); strip = placeBar(); Z.node.replaceWith(strip.node); idBtn(); nameEl.textContent = o.nameOf(R); store.save(R.id, S); head(); pubState(); return true;
      };
      return birth = go().catch(e => { birth = null; Z.node.inert = false; if (row === R) LMS.toast(err(e)); return false; });
    }
    /* việc cần có nháp trên server trước: tải hình, audio, đăng, đổi chỗ */
    const needId = async () => { const R = row; if (R.id) return true; await born(); return !!R.id && row === R; };
    const changed = what => { dupSoon(); saveRow(); hist.note(S, what); head(); steps(); if (view) view.touch(); };
    /* ---- Hoàn tác, Làm lại: what là ô đang gõ, gõ liền một ô gom thành một bước (exam-ops.js) ---- */
    const hist = OP.history(); let undoB = null, redoB = null;
    const steps = () => { if (!undoB) return; const [a, b] = hist.can; undoB.disabled = !a; redoB.hidden = !b; };
    function step(d) {
      const was = S.parts.map(P => JSON.stringify(P)), keep = S.keep, k0 = skillNow(), z = d < 0 ? hist.undo() : hist.redo(); if (!z) return; S = z; if (keep) S.keep = true; ask = null; pick = null; last = null; if (X.fmtOf(row.program) === 'ie' && skillNow() !== k0) { cur = 0; reseat(); return; }
      const i = S.parts.findIndex((P, k) => JSON.stringify(P) !== was[k]); cur = Math.max(0, Math.min(i < 0 ? cur : i, S.parts.length - 1)); draw(i < 0 || i === cur ? 1 : 0); saveRow(); steps(); if (view) { view.part(cur); view.touch(true); }
      sendPics(X.holders(S).flatMap(h => list(h.pic)).filter(x => !x.src && from.has(x) && !going.has(x)));
    }
    window.GBExamFmt.keys(root);
    document.addEventListener('keydown', e => {
      if (S && row && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^s$/i.test(e.key)) { e.preventDefault(); return; } /* đã tự lưu */
      if (!S || !row || !(e.metaKey || e.ctrlKey) || e.altKey || !/^[zy]$/i.test(e.key) || document.getElementById('sd-dlg') || document.querySelector('.dlg:not([hidden])')) return; const t = e.target; if (t !== document.body && !root.contains(t) || /^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== 'file') return;
      e.preventDefault(); step(e.shiftKey || /y/i.test(e.key) ? 1 : -1);
    });
    /* đề đã có em nộp: không đổi thứ tự, số câu */
    const locked = () => { if (!row.used) return false; LMS.toast('Đã có em nộp bài, không đổi thứ tự hay số câu được.'); return true; };
    let view = null; const sharedUi = window.GBExamPreview.shared(o.client);
    /* lms-fit.js thu nhỏ trang khi cửa sổ hẹp: số đo trên màn hình phải chia lại theo tỉ lệ đó */
    const zoom = () => parseFloat(document.documentElement.style.zoom) || 1;
    const fit = () => { if (!root.hidden) document.documentElement.style.setProperty('--sd-top', Math.ceil((root.getBoundingClientRect().top + window.scrollY) / zoom() + 20) + 'px'); };
    let ft; addEventListener('resize', () => { fit(); clearTimeout(ft); ft = setTimeout(fit, 160); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
    addEventListener('pagehide', () => { store.flush(); });

    /* ---- cửa sổ; gone: việc cần làm khi người dùng tự đóng (nút, X, Esc, bấm ra ngoài) ---- */
    const saveAs = (b, name) => { const a = el('a'), h = URL.createObjectURL(new Blob([b], { type: /\.zip$/.test(name) ? 'application/zip' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); a.href = h; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(h), 5000); };
    /* file Word mẫu theo chương trình, kỹ năng, dạng bài (template ở exam-word.js): chép đè câu của mình vào rồi thả lên. Mở ra chọn sẵn theo bài đang soạn */
    const tpl = () => {
      /* trỏ chuột vào là xổ danh sách chương trình, máy cảm ứng và bàn phím thì bấm (Bảo yêu cầu 01/01/2027) */
      const WD = window.GBExamWord, w = el('span', 'sd-tp'), L = el('span', 'sd-tl'), down = r => saveAs(r.b, r.name); let how = '', late = 0;
      const set = v => { clearTimeout(late); w.classList.toggle('is-open', v); t.setAttribute('aria-expanded', v); }, t = btn('btn-soft', 'Template', e => { e.stopPropagation(); set(how === 'mouse' && e.detail ? true : !w.classList.contains('is-open')); how = ''; });
      t.insertAdjacentHTML('beforeend', GBIcon('chevron-down', 16)); t.setAttribute('aria-expanded', 'false'); t.addEventListener('pointerdown', e => { how = e.pointerType; });
      w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(true); }); w.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(late); late = setTimeout(() => set(false), 250); } });
      L.append(...WD.WHOLE.map(([s, n]) => btn('btn-soft', n, () => down(WD.whole(s)))), btn('btn-soft is-all', 'Tải toàn bộ', () => down(WD.templates())), btn('btn-soft', 'Chọn dạng bài', tplWin)); w.append(t, L); w.shut = () => set(false); return w;
    };
    function tplWin() {
      const WD = window.GBExamWord, ALL = 'Tất cả', b = el('div', 'sd-pub sd-tpl'), grid = el('div', 'sd-tg'), pr = el('select'), sk = el('select'), nd = el('select'), cell = (t, s, L) => { const l = el('label', 'sd-opt'); L.forEach(x => s.append(new Option(x[1], x[0]))); l.append(el('b', '', t), s); b.append(l); return l; };
      cell('Chương trình', pr, [['gs', 'Global Success'], ['ie', 'IELTS'], ['to', 'TOEIC'], ['tn', 'TN THPT'], ['va', 'V-ACT'], ['ly', LY]]); const skL = cell('Kỹ năng', sk, IE.SKILLS.map(x => [x, x])), ndL = cell('Nội dung', nd, [['', ALL], ...['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết'].map(x => [x, x])]);
      const f = X.fmtOf(row.program), k = S.format === 'ie' ? S.skill : S.type; pr.value = ['ie', 'to', 'tn', 'va'].includes(f) ? f : 'gs'; if (IE.SKILLS.includes(k)) sk.value = k; b.append(grid);
      const set = () => pr.value === 'ie' ? sk.value : pr.value, ticks = () => [...grid.querySelectorAll('.sd-tk')], on = () => ticks().filter(z => z.getAttribute('aria-checked') === 'true').map(z => z.dataset.f);
      const go = btn('btn-primary', 'Tải file', () => { const all = ticks().length, L = on(), r = WD.template(set(), { nd: pr.value === 'gs' ? nd.value : '', ...(all && L.length < all ? { forms: L } : {}) }); saveAs(r.b, r.name); }), flip = btn('sd-lk', '', () => { const v = !on().length; ticks().forEach(z => z.setAttribute('aria-checked', v)); count(); }), count = () => { const n = on().length; go.disabled = ticks().length > 0 && !n; flip.textContent = n ? 'Bỏ chọn hết' : 'Chọn hết'; };
      const paint = () => {
        const g = pr.value === 'gs', pick = g || pr.value === 'to' || pr.value === 'ly', s = set(), F = WD.formsOf(s, nd.value); skL.hidden = pr.value !== 'ie'; ndL.hidden = !g; grid.classList.toggle('is-1', pr.value === 'to');
        grid.replaceChildren(...F.map(x => { if (!pick) return el('span', '', x); /* file luôn đủ các phần này, chỉ ghi ra cho biết */ const z = btn('sd-tk', WD.titleOf(s, x), () => { z.setAttribute('aria-checked', z.getAttribute('aria-checked') !== 'true'); count(); }); z.dataset.f = x; z.setAttribute('role', 'checkbox'); z.setAttribute('aria-checked', 'true'); return z; })); if (pick) grid.prepend(flip); count();
      };
      pr.onchange = sk.onchange = nd.onchange = paint; paint(); win('Template', b, [closer('Hủy'), go]);
    }
    function win(title, body, acts, gone) {
      closeWin(); const d = el('div', 'dlg'), w = el('div', 'card'), a = el('div', 'acts'); d.id = 'sd-dlg'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', title);
      a.append(...acts); w.append(el('h2', '', title), body, a); d.append(w); let down = false;
      d.addEventListener('pointerdown', e => { down = e.target === d; }); d.addEventListener('click', e => { if ((down && e.target === d) || e.target.closest('[data-close]')) shut(); });
      const shut = () => { if (!d.isConnected) return; closeWin(); if (gone) gone(); };
      new MutationObserver(() => { if (d.hidden) shut(); }).observe(d, { attributes: true, attributeFilter: ['hidden'] }); /* library.js: Esc ẩn mọi .dlg */
      ['dragover', 'drop'].forEach(t => d.addEventListener(t, e => e.preventDefault())); /* thả trượt ra ngoài ô thì trình duyệt không mở file */
      if (bar) bar.hidden = true; w.tabIndex = -1; w.style.outline = 'none'; document.body.append(d); (w.querySelector('.sd-it,.btn-primary:not(:disabled)') || w).focus(); return d;
    }
    const closeWin = () => { const d = document.getElementById('sd-dlg'); if (d) d.remove(); };
    const short = (b, t) => { b.append(el('span', 'sd-lgt', t)); return b; }; /* điện thoại chỉ hiện chữ đầu cho vừa một hàng */
    const shutBy = b => { b.dataset.close = ''; return b; }; /* nút này cũng là nút đóng: X, Esc làm y như nó */
    const closer = t => { const b = btn('btn-soft', t, null); b.dataset.close = ''; return b; };

    /* ---- trạng thái lưu ---- */
    store.onState(s => {
      now = s; if (!stateEl) return;
      state(s); if (row) pubState();
      if (s === 'conflict' && !document.getElementById('sd-dlg')) askConflict();
    });
    function askConflict() {
      const id = row.id, p = el('p', '', 'Lấy bản máy kia thì mất phần vừa sửa ở máy này. Giữ bản máy này thì mất phần máy kia đã lưu.'); p.style.margin = '0';
      const run = f => async () => { try { await f(); closeWin(); } catch (e) { LMS.toast(err(e)); } };
      win('Đề đã sửa ở máy khác', p, [closer('Để sau'), btn('btn-soft', 'Lấy bản máy kia', run(async () => { S = scrub(await store.takeTheirs(id)); pick = null; cur = Math.min(cur, S.parts.length - 1); hist.reset(S); steps(); draw(); if (view) view.touch(true); })), btn('btn-primary', 'Giữ bản máy này', run(() => store.keepMine(id)))]);
    }

    /* ---- chương trình, loại, chỗ trong kho; only: kiểu của nháp đang mở (S.format). Chương trình chỉ là chỗ cất, nháp nào cũng đổi qua lại được; riêng IELTS theo kỹ năng ở lại IELTS, Lý thuyết cần chương trình chia theo Unit ---- */
    const secsOf = p => X.fmtOf(p) === 'gs' ? o.parts(p) : []; /* các phần của cây ở chương trình chia theo Unit: Từ vựng, Ngữ pháp... */
    const noOf = r => { const m = /(\d+)$/.exec(/^Part \d$/.test(r.part) ? '' : r.part || ''); return m ? +m[1] : r.part === LY || secsOf(r.program).includes(r.part) ? 1 : +(/(\d+)$/.exec(r.group_label || '') || [0, 0])[1]; };
    const partOf = (p, t, n) => t === LY || secsOf(p).includes(t) ? t + (n > 1 ? ' ' + pad(n) : '') : t + ' ' + pad(n);
    /* init.many: đang thả nhiều đề một lần, không có cách tách; init.used(chỗ): chỗ mà đề khác trong lần thả này đã lấy */
    let topicN = 0;
    const TOE = Object.keys(OP.TOEIC).flatMap(k => [k, ...OP.TOEIC[k]]), toeic = () => S.format === 'gs' && X.fmtOf(row.program) === 'to';
    /* đề còn trống: phần đầu theo Nội dung vừa chọn (Từ vựng, Đọc..., TOEIC: Part 5...) */
    /* họ của chương trình quyết định bày dạng nào: tn, va là đề thi, to là TOEIC, còn lại (Global Success, Giao tiếp, IELTS Luyện tập, tự thêm) chọn Nội dung rồi Dạng bài */
    const LT = 'Luyện tập', SK = [...IE.SKILLS, LT], famAt = p => { const f = X.fmtOf(p); return /^(?:tn|va|to)$/.test(f) ? f : 'gs'; }, skillNow = () => S.format === 'ie' ? S.skill : S.type === 'Speaking' ? 'Speaking' : LT, ieDoc = d => d.format === 'ie' || d.type === 'Speaking';
    /* was: chương trình trước đó; cùng họ thì giữ dạng đang chọn */
    function suit(D, prog, t, was) {
      if (D.format !== 'gs' || D.parts.length !== 1 || !OP.bare(D.parts[0])) return; const P = D.parts[0], f = famAt(prog), fresh = !was || famAt(was) !== f;
      if (f === 'to') { const v = OP.TOEIC[t] ? OP.TOEIC[t][0] : TOE.includes(t) ? t : fresh ? 'Part 5' : ''; if (v && v !== OP.formOf(P)) OP.setForm(D, P, v); return; }
      if (OP.EXAM[f]) { if (fresh) { const v = OP.formOf(P); OP.setExam(D, P, was && OP.EXAM[f].some(x => x[0] === v) ? v : OP.EXAM[f][0][0]); } return; }
      /* Giao tiếp: đề trống mở sẵn Nói, Nghe và thu âm; đổi sang chương trình khác thì về trắc nghiệm */
      if (prog === 'GT' && was !== 'GT' && !OP.CONT.includes(t)) { OP.setCont(D, P, 'Nói'); OP.setForm(D, P, 'Nghe và thu âm'); return; } if (was === 'GT' && prog !== 'GT' && OP.formOf(P) === 'Nghe và thu âm') { OP.setForm(D, P, OP.ONE); OP.setCont(D, P, 'Từ vựng'); }
      /* rời đề thi, TOEIC: dạng đã tự chọn thì giữ, dạng mặc định thì về trắc nghiệm */
      if (fresh && was) { const v = OP.formOf(P), E = OP.EXAM[famAt(was)]; if (!OP.FORMS.includes(v) || E && E[0][0] === v) { OP.setForm(D, P, OP.ONE); OP.setCont(D, P, 'Từ vựng'); } } if (OP.CONT.includes(t) && OP.contOf(P) !== t) { OP.setCont(D, P, t); if (/^(?:Đọc|Viết)$/.test(t)) OP.setForm(D, P, t === 'Đọc' ? 'Đọc hiểu' : 'Viết câu'); }
    }
    /* chương trình bày theo họ: Global Success, Extra Exercises chọn xong mới hiện ô Khối; mã lưu trong kho vẫn là GS8, GS8X... */
    const famOf = p => { const m = /^GS(\d+)(X?)$/.exec(p); return m ? ['GS' + m[2], +m[1]] : [p, 0]; }, RANK = ['GS', 'IE', 'TO', 'GT', 'TN', 'DGNL'];
    function progPick(L) {
      const fam = el('select'), kh = el('select'), F = [...new Set(L.map(p => famOf(p.code)[0]))].sort((a, b) => { const r = x => x === 'GSX' ? 99 : RANK.includes(x) ? RANK.indexOf(x) : 50; return r(a) - r(b); });
      F.forEach(f => fam.append(new Option(f === 'GS' ? 'Global Success' : f === 'GSX' ? 'Extra Exercises' : L.find(p => p.code === f).name, f)));
      const fill = g => { const G = L.map(p => famOf(p.code)).filter(x => x[0] === fam.value && x[1]).map(x => x[1]).sort((a, b) => a - b), was = g || +kh.value; if (!G.length) return; kh.replaceChildren(...G.map(n => new Option(pad(n), n))); if (G.includes(was)) kh.value = was; }, two = () => /^GSX?$/.test(fam.value);
      return { fam, kh, two, fill, has: p => L.some(z => z.code === p), get value() { return two() ? 'GS' + kh.value + fam.value.slice(2) : fam.value; }, set value(p) { const [f, g] = famOf(p); if (F.includes(f)) { fam.value = f; fill(g); } } };
    }
    function placer(init, only) {
      const f = el('div', 'sd-f'), sel = progPick(o.programs.filter(p => !only || (only === 'ie' ? X.fmtOf(p.code) === 'ie' : only !== 'ly' || secsOf(p.code).length))), type = el('select'), grp = el('select'), top = el('input'), no = el('input'), cell = (t, x, c) => { const l = el('label', 'sd-fc' + (c || '')); l.append(el('b', '', t), x); return l; };
      const opt = (s, v, t) => { const z = el('option', '', t); z.value = v; s.append(z); }, ie = () => X.fmtOf(sel.value) === 'ie', hand = {}, own = only && only !== 'ie' && X.fmtOf(init.program) === 'ie' && !SK.includes(init.type) ? [init.type] : []; /* nháp IELTS cũ có loại ngoài danh sách thì giữ */
     
      no.inputMode = 'numeric'; no.maxLength = 3; const hc = cell('Khối:', sel.kh, ' is-no'), kc = cell('Nội dung:', type), gc = cell('Thuộc:', grp, ' is-grp'), tc = cell('Chủ đề:', top, ' is-grp'), nc = cell('Số:', no, ' is-no'), dl = el('datalist'), busyAt = x => o.taken(x) || !!(init.used && init.used(x)); dl.id = 'sd-topics' + (++topicN); top.setAttribute('list', dl.id); top.maxLength = 60; top.placeholder = 'Travel'; tc.append(dl);
      const groups = () => {
        const L = o.groups(sel.value), T = o.topics(sel.value), was = grp.value, k = ie() ? [...SK, ...own] : only && init.type === LY ? [LY] : [TYPES[0], ...(!only && secsOf(sel.value).length ? [LY] : []), TYPES[1], ...(only && init.type === DC ? [DC] : []), ...(X.fmtOf(sel.value) === 'to' ? TOE : []), ...secsOf(sel.value), ...(!only && !init.many && secsOf(sel.value).length ? [TACH] : [])], t0 = type.value; if ([...type.options].map(z => z.value).join() !== k.join()) { type.replaceChildren(); k.forEach(t => opt(type, t, t)); type.value = k.includes(t0) ? t0 : ie() && only && only !== 'ie' ? LT : t0 === LT ? 'Bài tập' : k[0]; }
        hc.hidden = !sel.two(); kc.firstChild.textContent = ie() ? 'Kỹ năng:' : 'Nội dung:'; gc.hidden = !L; tc.hidden = !T; nc.firstChild.textContent = L || T ? 'Số:' : o.word(sel.value) + ':'; grp.replaceChildren(); (L || []).forEach(g => opt(grp, g[0], o.titled(sel.value, g[0]))); if (L && L.some(g => g[0] === was)) grp.value = was; cut(); dl.replaceChildren(...(T || []).map(g => { const z = el('option'); z.value = g[0]; return z; }));
      };
      const cut = () => { nc.hidden = type.value === TACH; };
      const place = () => gc.hidden ? tc.hidden ? '' : top.value.trim().replace(/\s+/g, ' ') : grp.value, next = () => { if (hand.no) return; no.value = o.nextNo(sel.value, place(), type.value); for (let k = 0; init.used && k < 200 && slot() && init.used(slot()); k++) no.value = pad(+no.value + 1); };
      const at = g => {
        if (g.program && !hand.program && sel.has(g.program)) sel.value = g.program; groups(); const t0 = ie() ? g.skill || g.type : g.type, t = t0 === DC && ![...type.options].some(z => z.value === DC) ? 'Bài tập' : t0; if (t && !hand.type && [...type.options].some(z => z.value === t)) type.value = t; if (g.group && !hand.grp) { if ([...grp.options].some(z => z.value === g.group)) grp.value = g.group; else if (!tc.hidden && g.keep) top.value = g.group; }
        next(); if (g.no && !hand.no) { const was = no.value; no.value = pad(g.no); if (!g.keep && slot() && busyAt(slot())) no.value = was; }
      };
      const bump = i => { hand.no = 0; next(); if (i) no.value = pad(+no.value + i); hand.no = 1; };
      const slot = () => {
        const n = /^\d+$/.test(no.value.trim()) ? parseInt(no.value, 10) : 0, L = o.groups(sel.value), T = o.topics(sel.value), w = place(); if (!n) return null; if (ie()) return { program: sel.value, group_label: 'Đề ' + pad(n), group_order: n * 10, part: type.value };
        if (T) { const g = T.find(x => x[0].toLowerCase() === w.toLowerCase()); return w ? { program: sel.value, group_label: g ? g[0] : w, group_order: g ? g[1] : Math.max(0, ...T.map(x => x[1])) + 10, part: type.value + ' ' + pad(n) } : null; }
        return L ? { program: sel.value, group_label: w, group_order: L.find(x => x[0] === w)[1], part: partOf(sel.value, type.value, n) } : { program: sel.value, group_label: o.word(sel.value) + ' ' + pad(n), group_order: n * 10, part: type.value === TYPES[0] ? '' : type.value };
      };
      f.append(cell('Chương trình:', sel.fam, ' is-prog'), hc, kc, gc, tc, nc); sel.value = init.program; at(init);
      const api = { hold: v => { hand.program = 1; if (v.type) hand.type = 1; if (v.group) hand.grp = 1; }, node: f, slot, place, bump, picked: () => !!hand.type, pick: t => { type.value = t; cut(); next(); }, type: () => type.value, program: () => sel.value, guess: at, grouped: () => !!hand.grp, chosen: () => !!(hand.program || hand.grp), byHand: () => !!hand.program, onProgram: null, onPlace: null, lack: () => !tc.hidden && !place() ? 'Nhập tên chủ đề.' : 'Nhập số ' + (ie() ? 'đề' : nc.firstChild.textContent === 'Số:' ? 'bài' : o.word(sel.value).toLowerCase()) + '.' };
      sel.fam.onchange = sel.kh.onchange = () => { hand.program = 1; sel.fill(); groups(); next(); if (api.onProgram) api.onProgram(); }; type.onchange = () => { hand.type = 1; cut(); next(); if (api.onProgram) api.onProgram(); }; grp.onchange = top.onchange = () => { hand.grp = 1; next(); if (api.onPlace) api.onPlace(); }; no.oninput = () => { hand.no = 1; if (api.onNo) api.onNo(); };
      return api;
    }
    /* đổi loại, chỗ của nháp đang soạn */
    function relocate() {
      if (!row.id) { strip.node.querySelector('select').focus(); return; }
      if (row.published_at) { LMS.toast('Đề đã đăng, không đổi chỗ được.'); return; }
      const er = el('p', 'sd-err'), b = el('div', 'sd-new'), pl = placer({ program: row.program, type: S.type, skill: S.skill, group: row.group_label, no: noOf(row), keep: true }, S.format); er.setAttribute('role', 'alert'); b.append(pl.node, er);
      const ok = btn('btn-primary', 'Lưu', async () => {
        const s = pl.slot(); er.textContent = ''; if (!s) { er.textContent = pl.lack(); return; }
        const same = ['program', 'group_label', 'part'].every(k => s[k] === (row[k] || '')); if (skillTo(s, pl.type())) { closeWin(); await toSkill(pl.type(), s); return; } if (!same && o.taken(s, row.id)) { er.textContent = o.nameOf(s) + ' đã có, chọn số khác.'; return; }
        ok.disabled = true; try { if (!same) { await store.move(row.id, s); Object.assign(row, s); } if (!/^(?:ie|ly)$/.test(S.format)) S.type = pl.type(); closeWin(); edit(1); saveRow(); } catch (e) { ok.disabled = false; er.textContent = e.message === 'slot_taken' ? o.nameOf(s) + ' đã có, chọn số khác.' : err(e); }
      });
      win('Đổi nội dung, chỗ', b, [closer('Hủy'), ok]);
    }

    /* ---- IELTS: đổi kỹ năng của đề đang mở (Reading, Listening, Writing, Speaking, Luyện tập). Mỗi kỹ năng một khuôn riêng nên đổi là dựng lại đề trống: chưa gõ gì thì đổi ngay, gõ rồi thì hỏi trước, Hoàn tác lấy lại được ---- */
    const skillTo = (s, t) => X.fmtOf(s.program) === 'ie' && SK.includes(t) && t !== skillNow();
    const numAt = (t, s) => { if (!o.taken(s, row.id)) return s; const n = +o.nextNo(s.program, '', t); return { ...s, group_label: 'Đề ' + pad(n), group_order: n * 10 }; };
    async function toSkill(t, s) {
      const back = () => { if (row === R) edit(1); }, R = row; if (row.published_at) { LMS.toast('Đề đã đăng, không đổi kỹ năng được.'); back(); return; }
      if (!OP.empty(S) && !await LMS.confirm('Đổi sang ' + t + ' sẽ bỏ hết phần đã gõ ở đề này.', { ok: 'Đổi' })) { back(); return; } if (row !== R) return;
      if (birth) await birth; if (row !== R) return; if (!R.id) { strip.pl.pick(t); strip.pl.onProgram(); return; }
      const f = fmtFor(R.program, t), z = numAt(t, s || { program: R.program, group_label: R.group_label, group_order: R.group_order, part: t });
      try { await store.move(R.id, { ...z, format: f }); } catch (e) { LMS.toast(e.message === 'slot_taken' ? o.nameOf(z) + ' đã có, chọn số khác.' : err(e)); back(); return; }
      if (row !== R) return; Object.assign(R, z, { format: f }); S = blankDoc(z.program, t); cur = 0; ask = pick = null; edit(); hist.note(S); steps(); saveRow();
    }
    /* Hoàn tác, Làm lại đi qua một lần đổi kỹ năng: đưa nháp về đúng chỗ của kỹ năng đó */
    async function reseat() {
      const R = row, t = skillNow(), z = numAt(t, { program: R.program, group_label: R.group_label, group_order: R.group_order, part: t }); edit(); saveRow(); steps(); if (!R.id) { strip.pl.pick(t); return; }
      try { await store.move(R.id, { ...z, format: S.format }); Object.assign(R, z, { format: S.format }); if (row === R) edit(1); } catch (e) { LMS.toast(err(e)); }
    }

    /* ---- cửa sổ thả file; rep = đang đổi file của nháp row; intake: đưa file dán vào cửa sổ đang mở ---- */
    let intake = null;
    /* đề trống luôn có một phần 5 câu, chọn chương trình nào cũng vậy; muốn đủ khung đề thi thì chọn ở ô Dạng bài (WHOLE) */
    const WHOLE = { tn: 'Đủ đề TN THPT', va: 'Đủ đề V-ACT' }, fmtFor = (p, t) => t === LY ? 'ly' : X.fmtOf(p) === 'ie' && IE.SKILLS.includes(t) && t !== 'Speaking' ? 'ie' : 'gs';
    const FULL = { tn: [['Điền từ', 6], ['Điền từ', 6], ['Sắp xếp', 5], ['Điền câu', 5], ['Đọc hiểu', 8], ['Đọc hiểu', 10]], va: [['Trắc nghiệm', 5], ['Tìm lỗi sai', 5], ['Câu đồng nghĩa', 5], ['Đọc hiểu', 7], ['Đọc hiểu', 8]] };
    function blankDoc(p, t) {
      const f = fmtFor(p, t), D = { v: 1, format: f, type: f === 'ie' ? TYPES[0] : t, parts: [], files: { de: '', key: '' }, notes: [], nokey: true }, para = () => ({ h: '', src: false });
      if (t === 'Speaking') return scrub(OP.speaking());
      if (f === 'ly') { D.parts = [{ label: 'Mục 1', kind: '', lead: '', title: '', mode: 'read', paras: [para()], qs: [] }]; return scrub(D); }
      if (f === 'ie') { D.skill = t; D.texts = t === 'Reading' ? [{ title: '', paras: [para()] }] : []; if (t === 'Writing') { D.parts = ['Task 1', 'Task 2'].map(l => ({ label: l, kind: 'Viết đoạn', lead: '', title: '', mode: 'read', paras: [para()], qs: [] })); return scrub(D); } }
      const E = scrub(D); OP.addPart(E, -1, { kind: f === 'ie' ? IE.KINDS[0] : 'Từ vựng', n: 5 }); suit(E, p, t); return scrub(E);
    }
    /* dựng đủ khung đề thi, chỉ khi đề còn trống */
    function whole(f) { S.format = f; S.parts = []; FULL[f].forEach(([k, n], i) => OP.addPart(S, i - 1, { kind: k, n })); S = scrub(S); cur = 0; pick = null; draw(); changed(); if (view) { view.part(0); view.touch(true); } }
    /* hàng chương trình, loại, chỗ của nháp đang mở (máy tính): đổi là lưu ngay; đề đã đăng thì chỉ xem */
    function placeBar() {
      const R = row, node = el('div', 'sd-strip is-on'), z = { node, own: true, off: false }; let t = 0, busy = false;
      const build = () => {
        const pl = z.pl = placer({ program: R.program, type: S.type, skill: S.skill, group: R.group_label, no: noOf(R), keep: true }, S.format); if (!R.published_at) pl.node.append(btn('btn-soft sd-up', 'Đổi file', () => start(true))); else [...pl.node.querySelectorAll('select,input')].forEach(e => { e.disabled = true; });
        pl.onProgram = pl.onPlace = () => { clearTimeout(t); move(); }; pl.onNo = () => { clearTimeout(t); t = setTimeout(move, 700); }; node.replaceChildren(pl.node);
      };
      const move = async () => {
        if (row !== R || busy) return; const s = z.pl.slot(); if (!s) return; const same = ['program', 'group_label', 'part'].every(k => s[k] === (R[k] || ''));
        const no = e => { LMS.toast(e); build(); }; if (skillTo(s, z.pl.type())) { busy = true; try { await toSkill(z.pl.type(), s); } finally { busy = false; } return; } if (!same && o.taken(s, R.id)) { no(o.nameOf(s) + ' đã có, chọn số khác.'); return; }
        busy = true; node.inert = true; const from = R.program; try { if (!same) { await store.move(R.id, s); Object.assign(R, s); } if (row !== R) return; if (S.format !== 'ie' && S.format !== 'ly') { { const t0 = S.type; S.type = z.pl.type(); suit(S, R.program, S.type, from); if (S.type !== t0 && S.format === 'gs') OP.assign(S, S.type); } draw(); hist.note(S); steps(); } saveRow(); nameEl.textContent = o.nameOf(R); pubState(); if (view) view.touch(true); } catch (e) { if (row === R) no(e.message === 'slot_taken' ? o.nameOf(s) + ' đã có, chọn số khác.' : err(e)); } finally { busy = false; node.inert = false; }
      };
      build(); return z;
    }
    /* mở thẳng màn hình soạn khi chưa có tài liệu: hàng trên cùng chọn chỗ và nút Tải tài liệu lên */
    function blank(pre) {
      if (view) { view.close(); view = null; } seq++; pick = null; closeWin(); birth = null; cur = 0; now = 'saved'; first = true;
      const pl = placer({ program: o.defaultProgram(), many: true, blank: true, ...pre }), up = btn('btn-soft sd-up', 'Tải tài liệu lên', () => start(false, true)), node = el('div', 'sd-strip'); pl.node.append(up); node.append(pl.node); strip = { pl, node, off: false, own: false };
      const put = () => { const s = pl.slot(), from = row.program; Object.assign(row, s || { program: pl.program() }); if (S && S.format !== 'ie' && S.format !== 'ly') { S.type = pl.type(); suit(S, row.program, S.type, from); } if (nameEl) nameEl.textContent = o.nameOf(row); };
      const make = () => { const s = pl.slot(); row = { id: null, used: 0, part: '', ...(s || { program: pl.program(), group_label: '', group_order: 0 }) }; S = blankDoc(pl.program(), pl.type()); cur = 0; hist.reset(S); edit(); };
      pl.onProgram = () => { if (row.id || birth) return; const f = fmtFor(pl.program(), pl.type()), a = document.activeElement; if ((/^(?:tn|va)$/.test(S.format) ? 'gs' : S.format) !== f || f === 'ie' && S.skill !== pl.type()) make(); else { put(); draw(); hist.reset(S); head(); if (view) view.touch(true); } if (a && a.isConnected) a.focus(); }; pl.onPlace = pl.onNo = put; make();
    }
    /* bấm Soạn tài liệu hay Soạn bài ở kho: cửa sổ tải file kèm các ô chọn chỗ mở sẵn; không có file thì bấm Soạn trống */
    function begin(pre) { blank(pre); if (root.classList.contains('is-place')) nameEl.click(); start(false, true, pre); }
    function start(rep, over, pre) {
      let F = {}, J = null, snd = []; const drops = [], card = el('div', 'sd-new'), dz = el('div', 'sd-dz'), er = el('p', 'sd-err'); er.setAttribute('role', 'alert');
      const want = over ? strip.pl.program() : o.defaultProgram(), pl = rep ? null : placer(pre ? { program: want, ...pre } : { program: want }), progOf = () => rep ? row.program : pl.program(); if (pl && pre) pl.hold(pre); if (pl) { pl.onProgram = () => { sort(); byFrame(); }; pl.onPlace = () => tell(); }
      /* file có nhiều phần rõ ràng thì mở sẵn cách tách; Bảo đã tự chọn Loại thì giữ */
      const cutting = () => !!pl && pl.type() === TACH, isLy = () => rep ? S.format === 'ly' : !!pl && pl.type() === LY, fmtNow = () => isLy() ? 'ly' : X.fmtOf(progOf()) === 'ie' && (rep ? !ieDoc(S) : pl.type() === LT) ? 'gs' : X.fmtOf(progOf());
      /* seen: trang nhận ra file thuộc chương trình, Unit nào (GBExamFrame.where); told: file đã ghi Unit, sure: Unit đã rõ cho cả file; busy: đang đọc, đang đối chiếu */
      let told = false, sure = false, seen = null, busy = 0, off = false, asked = 0; const hint = el('div', 'sd-see'); hint.hidden = true; hint.setAttribute('role', 'status');
      /* Bảo đổi chương trình bằng tay thì tìm lại Unit trong khung của lớp đó; vừa lưu khung mới thì đối chiếu lại từ đầu */
      async function byFrame() {
        if (!pl || J || !drops.length) { tell(); return; } const my = ++asked, L = drops.flat(), p = pl.byHand() ? progOf() : ''; busy++; show();
        for (const x of L) x.g = await seek(x, p); busy--; if (my !== asked || off) { show(); return; } const g = bestOf(L); seen = g.seen; if (g.group) pl.guess({ program: g.program, group: g.group }); else if (!p) pl.guess({ program: g.program }); sure = !!seen.u; sort(); tell();
      }
      /* dòng kết quả ngay trên các ô: chương trình, Unit, số câu, vì sao, chữ cam khi chưa chắc */
      function tell() {
        hint.hidden = !pl || !!busy || (!F.de && !J); if (hint.hidden) return; const p = pl.program(), L = [p ? o.programs.find(z => z.code === p).name : '', pl.type() === TACH ? '' : pl.place() && o.titled(p, pl.place())].filter(Boolean), kids = [el('b', '', L.join(' · '))]; let n = '';
        if (!J && pl.type() !== TACH && pl.type() !== LY) try { const D = parseLy(fmtNow(), F.de.ps, F.key ? F.key.ps : null, pl.type()), l = lyCount(D); n = CK.sum(D) + (l ? ', ' + l + ' mục lý thuyết' : ''); } catch (e) { n = ''; }
        if (n) kids.push(el('span', '', n)); const [t, warn] = J ? ['Theo bản đã lưu.', false] : reason(seen, pl); if (t) kids.push(el('small', warn ? 'no' : '', t)); hint.replaceChildren(...kids);
      }
      let mineLy = false; const planOf = () => { const by = F.key && F.key.ps.marked, t = TH.blocks(by ? F.key.ps : F.de.ps), pn = SP.plan(t.rest, by ? null : F.key && F.key.ps, by && F.key.ps.gv); return { ...pn, ly: t, blocks: [...t.list, ...pn.blocks] }; };
      /* file chỉ có lý thuyết: đổi Loại thành Lý thuyết; thả thêm file bài tập thì trở lại như thường */
      const autoLy = () => {
        if (!pl || J || pl.picked()) return; if (mineLy) { mineLy = false; pl.pick(was0); sort(); } if (F.de || !secsOf(progOf()).length || !drops.some(raw => raw.some(x => TH.read(x.ps).length))) return;
        was0 = pl.type(); mineLy = true; pl.pick(LY); sort();
      }; let was0 = '';
      const auto = () => { autoLy(); if (mineLy) return; if (!pl || J || !F.de || pl.picked() || drops.flat().some(x => x.g && x.g.rev) || !secsOf(progOf()).length || !/^(Bài tập)?$/.test(pl.type() === TACH ? '' : pl.type())) return; const pn = planOf(); if (F.de.ps.some(p => X.tagOf(p)) && new Set(pn.blocks.map(b => b.u)).size < 2) return; /* file theo Template: mọi dạng nằm chung một bài */ if (SP.worth(pn) || (pn.ly.big && pn.blocks.some(b => b.part.qs.length))) { pl.pick(TACH); show(); } };
      const go0 = 'Tách đề và đáp án', plainGo = rep ? 'Thay cả bài' : 'Vào soạn', read = btn('btn-primary', go0, () => run()); read.disabled = true;
      /* một ô cho cả đề và key: một file chung hoặc hai file, thả cùng lúc hay lần lượt; trang tự nhận file nào là gì */
      const d = el('label', 'sd-drop'), i = el('input'), info = el('div', 'sd-got'); i.type = 'file'; i.accept = '.docx,.pdf,.json,.mp3,.m4a,image/*'; i.multiple = true; d.append(i, info); dz.append(d);
      const show = () => {
        const line = (k, t) => { const r = el('span', F[k] ? '' : 'no'); r.append(el('b', '', t + ': '), F[k] ? F[k].name : k === 'key' ? 'chưa có, thả thêm hoặc tick đáp án khi soạn' : 'chưa có, thả thêm vào đây'); return r; };
        d.classList.toggle('ok', !!F.de || !!J); read.disabled = !!busy || (!F.de && !J); read.textContent = J || isLy() ? plainGo : cutting() ? 'Xem cách chia' : go0; if (busy) { info.replaceChildren(el('b', '', stepT || 'Đang đọc file'), el('small', '', stepT ? 'File scan, ảnh chụp đọc lâu hơn file thường' : 'Đối chiếu tiêu đề, Unit, nội dung')); tell(); return; } if (J) { const z = el('span'); z.append(el('b', '', 'Bản đã lưu: '), J.name); info.replaceChildren(z); return; }
        info.replaceChildren(...isLy() && F.de ? [line('de', LY)] : !F.de && !F.key ? [el('b', '', isLy() ? 'File lý thuyết' : 'File đề và key'), el('small', '', 'Kéo thả, dán (Cmd V) hoặc bấm để chọn'), el('small', '', isLy() ? 'Trang lấy chữ, bảng và hình trong file' : 'Một hay nhiều đề cùng lúc, key chung file hoặc riêng')] : F.de && F.key && F.de.file === F.key.file ? [line('de', F.key.ps.marked ? 'Đề, đáp án tô màu' : 'Đề và key')] : [line('de', 'Đề'), line('key', 'Key')]);
        if (snd.length) { const z = el('span'); z.append(el('b', '', 'Audio: '), snd.length > 1 ? snd.length + ' file' : snd[0].name); info.append(z); } tell();
      };
      let line0 = Promise.resolve(), stepT = ''; const set = l => (line0 = line0.then(async () => { if (off) return; busy++; show(); try { await set1(l); } finally { busy--; if (!off) show(); } }));
      const set1 = async list => {
        const raw = [], bad = [], mp = list.filter(isAu); list = OC.gather(list); er.textContent = ''; if (mp.length) { snd = mp; list = list.filter(f => !isAu(f)); if (!list.length) { show(); return; } } J = null;
        if (pl && list.length > 1 && list.some(f => /\.json$/i.test(f.name))) { many(list, snd); return; }
        const js = list.find(f => /\.json$/i.test(f.name)); if (js) { try { const j = JSON.parse(await js.text()); if (j.gbexam !== 1 || !j.doc || !Array.isArray(j.doc.parts)) throw 0; j.doc = OP.speak(j.doc); J = { name: js.name, doc: j.doc }; drops.length = 0; F = {}; if (pl) pl.guess({ program: j.program, type: j.doc.type, skill: j.doc.skill, group: j.group_label, no: noOf(j) }); } catch (e) { er.textContent = js.name + ' không phải bản đề lưu từ trang này.'; } show(); return; }
        for (const file of list) { try { raw.push({ file, ps: await readFile(file, { step: t => { stepT = t; show(); }, off: () => off }) }); } catch (e) { bad.push(readBad(file, e)); } stepT = ''; }
        if (pl) for (const x of raw) x.g = await seek(x, pl.byHand() ? pl.program() : ''); if (off) return;
        const Z = pl && raw.length > 1 && packs(raw, want); if (Z && !(Z.items.length === 1 && Z.keys.length === 1 && !apart(Z.items[0].x, Z.keys[0].x || Z.keys[0])) && (alone(pair(Z.items, Z.keys), Z.items, want), Z.items.length > 1)) { many(list, snd); return; }
        /* chương trình, loại, chỗ theo kết quả nhận diện; ô nào Bảo đã tự chọn thì giữ; thả thêm file key thì giữ kết quả của đề */
        if (pl && raw.length) { const g = bestOf(raw), all = raw.map(x => x.g), lone = seen && !raw.some(x => readAs(x, X.fmtOf(x.g.program || progOf())).de) && !(g.seen.sure && !seen.sure); ['type', 'group', 'no'].forEach(k => { const hit = !g[k] && all.find(x => x[k]); if (hit) g[k] = hit[k]; });
          g.skill = raw.map(x => (/reading|listening|writing|speaking/i.exec(x.file.name) || [''])[0]).filter(Boolean).map(t => t[0].toUpperCase() + t.slice(1).toLowerCase())[0] || raw.map(x => IE.skillOf(x.ps)).find(Boolean); if (!lone) { seen = g.seen; pl.guess(g); sure = !!g.seen.u; told = !!g.group || raw.some(x => x.ps.some(p => !p.tb && SP.unitOf(p.t.trim()))); } }
        if (rep && (S.format === 'gs' || S.format !== 'ly' && TH.tagged(raw[0].ps)) && raw.length === 1 && !X.split(S.format, raw[0].ps, raw[0].file.name).de && TH.pick(raw[0].ps).length) { closeWin(); lyShow(raw[0].ps); return; } /* file chỉ có lý thuyết: gắn vào đề đang mở */
        if (raw.length) drops.push(raw); sort(bad); auto();
      };
      /* xếp mọi file đã thả thành đề, key theo chương trình đang chọn; lần thả sau thay lần trước */
      const sort = (bad = []) => {
        F = {}; er.textContent = ''; const fmt = fmtNow(); drops.forEach((raw, k) => { const now = k === drops.length - 1 ? bad : [], got = [];
        raw.forEach(({ file, ps }) => { const r = X.split(fmt, ps, file.name); if (r.de || r.key) got.push({ file, r }); else now.push(file.name + (fmt === 'ly' ? ' không có lý thuyết nào đọc được.' : TH.tagged(ps) ? ' chỉ có lý thuyết. Mở đề cần gắn rồi bấm Đổi file, hoặc dán lý thuyết lên đầu file đề.' : ' không có câu hỏi hay đáp án nào đọc được.')); });
        const two = k => got.filter(g => g.r[k] && !(g.r.de && g.r.key)).length > 1;
        if (two('de') || two('key') || got.filter(g => g.r.de && g.r.key).length > 1) now.push(two('key') ? 'Các file này đều là key.' : 'Mỗi lần chỉ thả một đề.');
        /* file chung xếp trước, file riêng thả cùng lúc thì thay phần của nó */
        else got.sort((a, b) => !!(b.r.de && b.r.key) - !!(a.r.de && a.r.key)).forEach(g => ['de', 'key'].forEach(k => { if (g.r[k]) F[k] = { ps: g.r[k], name: g.file.name, file: g.file }; })); });
        er.textContent = bad.join(' '); show();
      };
      i.onchange = async () => { const l = [...i.files]; i.value = ''; await set(l); }; d.ondragover = e => { e.preventDefault(); d.classList.add('ov'); }; d.ondragleave = () => d.classList.remove('ov'); d.ondrop = e => { e.preventDefault(); d.classList.remove('ov'); set([...e.dataTransfer.files]); }; intake = set; show();
      async function run(seen1, plus) {
        er.textContent = ''; if (busy) return; if (!seen1 && pl && !J && seen && reason(seen, pl)[1] && pl.slot() && !await LMS.confirm(seen.doubt + ' Vẫn để ở ' + o.programs.find(z => z.code === pl.program()).name + (pl.place() ? ' · ' + o.titled(pl.program(), pl.place()) : '') + '?', { ok: cutting() ? 'Xem cách chia' : go0 })) return; if (off) return;
        if (cutting() && !J) { const s = { program: pl.program(), group: pl.place(), sure: told || sure || pl.grouped() }, plan = planOf(); if (!plan.blocks.length) { er.textContent = 'Không đọc được bài nào trong file.'; return; } board(s, plan, { de: F.de.name, key: F.key ? F.key.name : '' }, snd, framed(s.program) ? await frameOf(s.program) : null); return; }
        const p = progOf(), s = rep ? null : pl.slot(); if (!rep && !s) { er.textContent = pl.lack(); return; }
        const used = () => { er.textContent = o.nameOf(s) + ' đã có, chọn số khác.'; };
        if (!rep && o.taken(s)) return used();
        let doc; if (J) { if ((J.doc.format === 'ly' ? !secsOf(p).length || (rep && S.format !== 'ly') : ieDoc(J.doc) !== (fmtNow() === 'ie') || (rep && S.format === 'ly')) || (rep && J.doc.skill !== S.skill)) { er.textContent = 'Bản này thuộc chương trình khác, chọn lại chương trình.'; return; } doc = J.doc; } else try { doc = parseLy(fmtNow(), F.de.ps, F.key ? F.key.ps : null, rep ? skillNow() : pl.type()); CK.tidy(doc); } catch (e) { er.textContent = err(e); return; }
        if (!J && doc.format !== 'ly' && !seen1) { const src = drops.flat().find(x => x.file === F.de.file), one = !F.key || F.key.file === F.de.file; check({ doc, name: rep ? o.nameOf(row) : o.nameOf(s), src: one && src ? src.ps : null, from: one && F.key && !F.key.ps.marked ? F.de.ps.length : -1, fmt: fmtNow(), skill: rep ? skillNow() : pl.type(), self: rep ? row.id : 0, only: rep === 'add', plus: rep && canPlus(doc), go: (c, more) => { if (c) { F.de = { ...F.de, ps: c.de }; F.key = { ps: c.key, name: F.de.name, file: F.de.file }; } return run(true, more); }, ok: plainGo }); return; } if (rep === 'add' && (J || !plus)) { er.textContent = J ? 'Bổ sung thì thả file Word, PDF hoặc ảnh.' : 'File này không cùng kiểu với bài đang mở.'; return; }
        if (!J) doc.files = { de: F.de.name, key: F.key ? F.key.name : '' }; if (J && doc.format === 'ly' && pl && pl.type() !== LY) { er.textContent = 'Bản này là Lý thuyết, chọn Nội dung là Lý thuyết.'; return; } doc.type = rep ? S.type : doc.format === 'ie' ? TYPES[0] : pl.type(); if (rep) ['ui', 'mins', 'nm'].forEach(k => { if (S[k]) doc[k] = S[k]; }); const pf = X.holders(doc).flatMap(h => list(h.pic).map(x => x.f)); doc = OP.lift(scrub(sign(scrub(doc)))); if (!J) { doc.parts.forEach(P => { if (OP.takeWords(doc, P, true) && doc.format === 'ie') P.form = OP.IWORDS; }); }
        if (plus) { closeWin(); await addFrom(doc, pf); if (snd.length && !row.used) addAudio(snd); return; }
        if (rep) { if (!await LMS.confirm('Đổi file sẽ mất mọi chỗ đã sửa trong nháp này.')) return; closeWin(); pick = null; S = doc; cur = 0; edit(); saveRow(); hist.note(S); steps(); if (snd.length) addAudio(snd); fromWord(pf); return; }
        read.disabled = true;
        try { const r = await store.add({ ...s, format: doc.format, doc }); waiting[r.id] = { snd, pf }; o.go(r.id); }
        catch (e) { read.disabled = false; if (e.message === 'slot_taken') used(); else er.textContent = err(e); }
      }
      card.append(dz, ...(pl ? [hint, pl.node] : []), er);
      win(rep === 'add' ? 'Bổ sung ' + o.nameOf(row) : rep ? 'Đổi file ' + o.nameOf(row) : 'Tải tài liệu lên', card, [...(pl && o.programs.some(p => framed(p.code)) ? [short(btn('btn-soft', 'Khung', () => { const d = document.getElementById('sd-dlg'), was = intake; frames(framed(progOf()) ? progOf() : '', () => { document.body.append(d); intake = was; byFrame(); }); }), ' chương trình')] : []), over ? shutBy(btn('btn-soft', 'Soạn trống', () => { const z = strip.pl, v = { program: pl.program(), type: pl.type(), group: pl.place(), no: +(pl.slot() || {}).group_label?.replace(/\D/g, '') || 0 }; off = true; closeWin(); z.guess(v); z.onProgram(); if (!root.classList.contains('is-place')) nameEl.click(); })) : closer('Hủy'), read], () => { off = true; });
    }

    /* bổ sung câu mới từ file vào bài đang mở (kể cả đã đăng), câu trùng đã bỏ; bài đã có em nộp thì không thêm câu được nên phần mới thành một nháp riêng cùng chỗ */
    const canPlus = d => !!S && d.format === S.format && !/^(?:ie|ly)$/.test(S.format) && !OP.empty(S);
    async function addFrom(doc, pf) {
      let k = 0; X.holders(doc).forEach(h => list(h.pic).forEach(x => { x.k = k++; })); const R = row, E = SM.extra(S, doc), sort1 = D => X.holders(D).flatMap(h => list(h.pic)).filter(x => x.k != null).map(x => { const f = pf[x.k]; delete x.k; return [x, f]; }); if (!E.add) { LMS.toast('Không có câu mới để thêm.'); return; }
      if (R.used) {
        if (!secsOf(R.program).length) { LMS.toast('Đã có em nộp bài nên không thêm câu được. Tạo đề mới cho phần này.'); return; }
        const D = { ...E.doc, type: S.type }; OP.rename(D); let n = +o.nextNo(R.program, R.group_label, S.type), r; const F = sort1(D).map(x => x[1]);
        for (let i = 0; ; i++) try { r = await store.add({ program: R.program, group_label: R.group_label, group_order: R.group_order, part: partOf(R.program, S.type, n + i), format: D.format, doc: scrub(D) }); break; } catch (e) { if (e.message !== 'slot_taken' || i > 20) { LMS.toast(err(e)); return; } }
        waiting[r.id] = { snd: [], pf: F }; LMS.toast('Đã có em nộp bài cũ nên ' + E.add + ' câu mới nằm ở nháp riêng, đăng thêm là xong.'); o.go(r.id); return;
      }
      const Z = SM.put(S, E), P = sort1(S); S.files = { ...S.files, de: S.files.de || doc.files.de }; cur = Math.max(0, S.parts.indexOf(Z)); ask = pick = null; draw(); changed(); if (view) { view.part(cur); view.touch(true); } P.forEach(([x, f]) => from.set(x, f)); if (P.length) sendPics(P.map(x => x[0]));
      LMS.toast('Đã thêm ' + E.add + ' câu mới' + (E.dup ? ', bỏ ' + E.dup + ' câu trùng' : '') + '.' + (R.published_at ? ' Bấm Cập nhật để học sinh thấy.' : ''));
    }
    /* ---- bước Đề và đáp án (exam-check.js): đề bên trái, đáp án bên phải, chỗ nghi sai ở trên; cắt nhầm chỗ thì bấm Chia lại rồi chọn dòng mở đầu phần đáp án.
       z: { doc, name, src: các đoạn của file (khi đề và key chung một file), from: chỗ đang cắt, go(chỗ cắt mới hoặc null), ok: chữ trên nút } */
    /* bài nào trong kho giống đề vừa đọc (exam-same.js); không quét được thì im lặng, không chặn việc soạn */
    const SM = window.GBExamSame, dupSay = L => [...L.slice(0, 4).map(SM.say), ...(L.length > 4 ? ['Và ' + (L.length - 4) + ' bài khác'] : [])], dupes = async (doc, self) => { try { return dupSay(await SM.scan({ client: o.client, papers: o.papers, nameOf: o.nameOf }, SM.units(doc), self)); } catch (e) { return []; } };
    /* tự quét (Bảo yêu cầu 31/12/2026): lúc mở đề và mỗi khi câu chữ đổi mà đã ngừng tay 6 giây; có bài giống mới hiện một dòng ở Chỗ nên xem */
    let dupT = 0, dupK = '', dupL = [], dupR = null;
    function dupSoon(now) {
      const R = row; if (dupR !== R) { dupR = R; dupK = ''; dupL = []; } clearTimeout(dupT);
      dupT = setTimeout(async () => { if (R !== row || !root.isConnected || !R.id || OP.empty(S)) return; const k = JSON.stringify(SM.units(S).map(u => u.h)); if (k === dupK) return; dupK = k; const L = await dupes(S, R.id); if (R !== row || dupK !== k || L.join() === dupL.join()) return; dupL = L; head(); if (popF) popF(); }, now ? 400 : 6000);
    }
    function check(z) {
      const was = document.getElementById('sd-dlg'), keep = intake, box = el('div', 'sd-chk'), er = el('p', 'sd-err'); er.setAttribute('role', 'alert'); let doc = z.doc, cut = null, from = z.from, raw = false, hint = null;
      const back = () => { document.body.append(was); intake = keep; }, use = i => { let c, d; try { c = X.cutAt(z.src, i); d = CK.tidy(X.parse(z.fmt, c.de, c.key, z.skill)); } catch (e) { er.textContent = 'Cắt ở dòng này thì không đọc được đáp án, chọn dòng khác.'; return; } er.textContent = ''; doc = d; cut = c; from = i; raw = false; paint(); };
      const ok = btn('btn-primary', z.ok, async () => { ok.disabled = true; closeWin(); back(); await z.go(cut); }), plus = z.plus && btn('btn-primary', 'Thêm vào bài', async () => { plus.disabled = true; closeWin(); back(); await z.go(cut, true); }), dupL = el('div', 'sd-ckw is-dup'); let dead = false; dupL.setAttribute('role', 'status'); dupL.hidden = true; dupes(doc, z.self).then(L => { if (dead || !L.length) return; dupL.hidden = false; dupL.replaceChildren(...L.map(t => el('div', '', t))); }); if (z.only) ok.hidden = true;
      const lines = () => { const L = el('div', 'sd-rl'); z.src.forEach((p, i) => { const t = p.t.trim(); if (!t) return; if (i === from) L.append(el('div', 'at', 'Đáp án bắt đầu từ đây')); const b = btn(from >= 0 && i >= from ? 'k' : '', t.length > 220 ? t.slice(0, 220) + '…' : t, () => { if (i > 3) use(i); }); L.append(b); }); return L; };
      function paint() {
        const W = CK.look(doc), bar = el('div', 'sd-ckb'), info = el('div', 'sd-ckw'), P = z.src && !(z.src.marked) && doc.format !== 'ie'; info.setAttribute('role', 'status'); bar.append(el('b', '', CK.sum(doc) || doc.parts.length + ' phần'));
        if (raw) bar.append(el('span', '', 'Bấm dòng đầu tiên của phần đáp án'), btn('sd-lk', 'Thôi', () => { raw = false; paint(); })); else if (P) bar.append(btn('sd-lk', 'Chia lại', () => { raw = true; paint(); const a = box.querySelector('.sd-rl .at'); if (a) a.scrollIntoView({ block: 'center' }); }));
        if (!raw) { if (P && W.length && !cut) { if (!hint) { const now = doc.parts.flatMap(x => x.qs).filter(q => q.key || String(q.ans || '').trim()).length; hint = CK.cuts(z.fmt, z.src, z.skill).filter(x => x.i !== from && x.k > now)[0] || {}; } if (hint.k) { const r = el('div'); r.append('Có vẻ đáp án bắt đầu từ “' + z.src[hint.i].t.trim().slice(0, 60) + '”: ' + hint.n + ' câu, ' + hint.k + ' đáp án. ', btn('sd-lk', 'Chia ở đó', () => use(hint.i))); info.append(r); } }
          W.forEach(w => info.append(w.n ? btn('sd-lk', w.t, () => { const r = box.querySelector('.sd-cr[data-n="' + w.n + '"]'); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.remove('fl'); void r.offsetWidth; r.classList.add('fl'); } }) : el('div', '', w.t))); if (!info.children.length) { info.classList.add('is-ok'); info.append(el('div', '', 'Đủ câu, đủ đáp án, số câu liền nhau')); } }
        if (plus) { const E = SM.extra(S, OP.lift(JSON.parse(JSON.stringify(scrub(doc))))); plus.disabled = !E.add; plus.textContent = E.add ? 'Thêm ' + E.add + ' câu mới' : 'Không có câu mới'; plus.hidden = raw; const n = el('div', '', E.dup ? E.dup + ' câu đã có trong bài, không thêm lại' : 'Không câu nào trùng với bài đang mở'); info.prepend(n); }
        const y = el('div', 'sd-cks'); y.append(raw ? lines() : CK.view(doc)); box.replaceChildren(bar, ...(raw ? [] : [dupL, info]), er, y); ok.hidden = raw || !!z.only;
      }
      paint(); const no = btn('btn-soft', 'Quay lại', null); no.dataset.close = ''; win((z.only ? 'Bổ sung: ' : 'Đề và đáp án: ') + z.name, box, [no, ok, ...(plus ? [plus] : [])], () => { dead = true; back(); }); intake = null; const w = document.querySelector('#sd-dlg .card'); w.style.setProperty('width', 'min(1000px,100%)', 'important');
    }

    /* ---- thả, dán nhiều đề một lần: mỗi đề một nháp; key ghép theo tên file ---- */
    const KEYNAME = /(?:^|[\s_(-])(?:keys?|answers?(?: keys?)?|đáp[ _]án|dap[ _]an|lời[ _]giải|gv|(?:bản[ _])?giáo[ _]viên|teacher(?:'?s)?)(?=[\s_.)-]|$)/i;
    const stem = n => n.normalize('NFC').replace(/\.(?:docx|pdf)$/i, '').replace(new RegExp(KEYNAME.source, 'gi'), ' ').toLowerCase().replace(/(?<![\p{L}\p{N}])(?:đề|có|co|và|kèm|with|and|chi tiết|copy|hs|bản|học sinh|students?)(?![\p{L}\p{N}])/gu, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(?<!\d)0+(?=\d)/g, '').trim();
    /* tên hai file ghi số khác hẳn nhau (Unit 9, GV Unit 10) thì không phải một cặp */
    const apart = (a, b) => { const n = x => stem(x.file.name).match(/\d+/g) || [], A = n(a), B = n(b); return A.length > 0 && A.length === B.length && A.join() !== B.join() && !!readAs(b, 'gs').de; };
    const readAs = (x, fmt) => { x.as = x.as || {}; return x.as[fmt] || (x.as[fmt] = X.split(fmt, x.ps, x.file.name)); };
    /* file thuộc chương trình, Unit nào: đối chiếu với khung mọi lớp; only: Bảo đã chọn chương trình này. Kết quả như GBExamImport.guess, thêm seen */
    async function seek(x, only) {
      const g = X.guess(x.file.name, x.ps), all = await frameAll(), has = p => o.programs.some(z => z.code === p), nm = ' ' + plain(x.file.name.normalize('NFC')).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ', own = o.programs.find(p => !/^(?:GS\d+|TN|DGNL|IE|TO|GT)$/.test(p.code) && [p.code, p.name].some(t => t.length > 1 && nm.includes(' ' + t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '))); if (own && !only) g.inName = own.code; const F = only ? all[only] ? { [only]: all[only] } : {} : all, w = FR.where({ frames: F, name: x.file.name, lines: x.ps.map(psText), inName: only || g.inName, inHead: only ? '' : g.inHead, group: g.group, nameAt: g.nameAt, label: p => (o.programs.find(z => z.code === p) || {}).name || p });
      if (w.p && !has(w.p)) Object.assign(w, { p: '', u: 0, sure: false, doubt: 'Trang nhận ra chương trình chưa có trong Học liệu.' });
      /* đang mở chương trình không theo lớp mà chỉ đoán được theo từ thì không tự đổi chương trình */
      if (!only && w.p && w.by.join() === 'từ trong bài' && !framed(o.defaultProgram())) Object.assign(w, { p: '', u: 0 });
      g.program = w.p; g.type = /^(?:TN|DGNL)$/.test(w.p) ? /đề cương/i.test(x.file.name.normalize('NFC')) ? 'Bài tập' : 'Đề thi' : g.sort; if (w.u) g.group = 'Unit ' + pad(w.u); g.seen = w; g.no = 0; /* bỏ số trong tên file: ô Số luôn là số kế tiếp trong kho và nháp (nextNo), Bảo yêu cầu 01/01/2027 */ return g;
    }
    /* đề và key thả cùng nhau: theo file nào nhận ra chắc, đề xét trước */
    const bestOf = L => { const D = [...L].sort((a, b) => !!readAs(b, X.fmtOf(b.g.program || 'GS9')).de - !!readAs(a, X.fmtOf(a.g.program || 'GS9')).de); return { ...(D.find(x => x.g.seen.sure) || D[0]).g }; };
    const reason = (w, pl) => !w ? ['', false] : w.sure || pl.chosen() ? [w.by.length && w.p === pl.program() && !(pl.byHand()) ? 'Nhận theo ' + w.by.join(', ') + (w.words.length ? ': ' + w.words.slice(0, 5).join(', ') : '') + '.' : '', false] : [w.doubt + ' Xem lại chương trình, Unit.', true];
    /* raw: [{ file, ps, g }] → đề, key chưa ghép, file không đọc được */
    function packs(raw, want) {
      const items = [], keys = [], bad = [];
      raw.forEach(x => {
        const g = x.g, p = g.program || want, r = readAs(x, X.fmtOf(p)), named = KEYNAME.test(x.file.name.normalize('NFC').replace(/\.(?:docx|pdf)$/i, ''));
        if (named && (r.key || !r.de) || !r.de && r.key) { keys.push(x); return; }
        const ly = !r.de && secsOf(p).length && TH.read(x.ps).length; if (r.de || ly) items.push({ x, g: { ...g, program: p, ...(ly ? { type: LY } : {}) }, key: null }); else bad.push(x);
      });
      return { items, keys, bad, want };
    }
    function pair(items, keys) {
      return keys.filter(k => {
        const t = stem(k.file.name), free = items.filter(i => i.x && !i.key), W = t.split(' '), near = free.filter(i => { const V = stem(i.x.file.name).split(' '), [a, b] = V.length < W.length ? [V, W] : [W, V]; return a.length > 1 && a.every(w => b.includes(w)) && [...V, ...W].filter(w => /^\d+$/.test(w)).every(w => V.includes(w) && W.includes(w)); }), same = free.filter(i => stem(i.x.file.name) === t), hit = same.length === 1 ? same[0] : !same.length && near.length === 1 ? near[0] : null;
        if (hit) hit.key = k; return !hit;
      });
    }
    /* key là nguyên đề có tô đáp án mà không có đề nào đi cùng: tự nó là một đề */
    const alone = (keys, items, want) => keys.filter(x => { const g = x.g, p = g.program || want, r = readAs(x, X.fmtOf(p)); if (!r.de) return true; items.push({ x, g: { ...g, program: p }, key: null, self: true }); return false; });
    function many(first, sound) {
      const box = el('div', 'sd-many'), rows = el('div'), say = el('p', 'sd-none'), er = el('p', 'sd-err'), d = el('label', 'sd-drop'), i = el('input'), want = o.defaultProgram(); let A = [], loose = [], snd = sound || [], busy = false, dead = false; er.setAttribute('role', 'alert'); say.setAttribute('aria-live', 'polite');
      const go = btn('btn-primary', 'Tạo nháp', make), same = (a, b) => a && b && ['program', 'group_label', 'part'].every(k => (a[k] || '') === (b[k] || '')), fmtPl = a => a.pl.type() === LY ? 'ly' : a.pl.type() === LT ? 'gs' : X.fmtOf(a.pl.program()), fmtOf = a => a.J ? a.J.format : fmtPl(a), nameOf = a => a.J ? a.name : a.x.file.name;
      /* đề đã đọc của một hàng, nhớ lại tới khi đổi chương trình, key hay chỗ cắt */
      const docOf = a => { const f = fmtOf(a); if (a.J || f === 'ly') return null; const r = readAs(a.x, f), k = a.key ? readAs(a.key, f).key : null, t = a.pl.type(), m = a.memo; if (!r.de) return null; if (m && m.r === r && m.k === k && m.t === t) return m.d; let d = null; try { d = CK.tidy(TH.tagged(r.de) ? parseLy(f, r.de, k || r.key || null, t) : X.parse(f, r.de, k || r.key || null, t)); } catch (e) { d = null; } if (d) d = OP.speak(d); a.memo = { r, k, t, d }; return d; };
      const line = a => { if (a.J) return 'Bản đã lưu'; if (fmtOf(a) === 'ly') return LY; if (a.key) return 'Key: ' + a.key.file.name; const r = readAs(a.x, fmtOf(a)); return r.key ? r.key.marked ? 'Đáp án tô màu trong file' : 'Đề và key chung file' : fmtOf(a) === 'ie' && /Writing|Speaking/.test(a.pl.type()) ? '' : 'Chưa có key'; };
      function count() { const n = A.length; go.disabled = busy || !n; if (!busy) go.textContent = n ? 'Tạo ' + n + ' nháp' : 'Tạo nháp'; say.textContent = n + ' đề' + (loose.length ? ', ' + loose.length + ' key chưa ghép' : '') + (snd.length ? ', ' + snd.length + ' audio' : '') + '. Xem lại chỗ của từng đề rồi bấm Tạo.'; }
      function paint() {
        const top = rows.parentElement ? rows.scrollTop : 0;
        rows.replaceChildren(...A.map(a => {
          const r = el('section', 'sd-mi'), h = el('div', 'sd-mh'), k = el('span', line(a) === 'Chưa có key' ? 'no' : '', line(a)); h.append(el('b', '', nameOf(a)), k);
          const ac = el('div', 'sd-mx'), st = el('span'); h.append(st, ac); k.title = k.textContent; h.firstChild.title = nameOf(a); { const D = docOf(a); if (D && a.dupOf !== D) { a.dupOf = D; dupes(D).then(L => { if (a.dupOf !== D) return; a.dup.hidden = !L.length; a.dup.replaceChildren(...L.map(t => el('div', '', t))); }); } if (D) { const W = CK.look(D); st.className = W.length ? 'no' : ''; st.textContent = CK.sum(D) + (W.length && !/^Chưa thấy đáp án/.test(W[0].t) ? '. ' + W[0].t + (W.length > 1 ? ', thêm ' + (W.length - 1) + ' chỗ' : '') : ''); st.title = st.textContent; ac.append(btn('sd-lk', 'Xem đề, đáp án', () => { if (busy) return; const f = fmtOf(a), r = readAs(a.x, f); check({ doc: docOf(a), name: nameOf(a), src: a.key ? null : a.x.ps, from: r.key && !r.key.marked && !a.key ? r.de.length : -1, fmt: f, skill: a.pl.type(), ok: 'Xong', go: c => { if (c) a.x.as[f] = c; paint(); } }); })); } } if (a.key) ac.append(btn('sd-lk', 'Tách key', () => { if (busy) return; loose.push(a.key); a.key = null; paint(); })); ac.append(btn('sd-lk', 'Bỏ', () => { if (busy) return; if (a.key) loose.push(a.key); A = A.filter(z => z !== a); paint(); })); a.er.hidden = !a.er.textContent; r.append(h, a.pl.node, a.dup, a.hint, a.er); return r;
        }), ...loose.map(k => { const r = el('section', 'sd-mi is-key'), h = el('div', 'sd-mh'), l = el('label', 'sd-fc'), s = el('select'); s.append(new Option('Chọn đề', ''), ...A.map((a, n) => [a, n]).filter(z => !z[0].J && !z[0].key).map(z => new Option(nameOf(z[0]), z[1]))); s.onchange = () => { if (busy || !s.value) return; A[+s.value].key = k; loose = loose.filter(z => z !== k); paint(); }; l.append(el('b', '', 'Ghép với:'), s); h.append(el('b', '', k.file.name), el('span', 'no', 'Key chưa rõ đề nào'), el('span'), el('div', 'sd-mx')); h.lastChild.append(btn('sd-lk', 'Bỏ', () => { if (busy) return; loose = loose.filter(z => z !== k); paint(); })); r.append(h, l); return r; })); rows.scrollTop = top; count();
      }
      const add = async a => {
        a.er = el('p', 'sd-err'); a.hint = el('p', 'sd-none sd-hint'); a.pl = placer({ program: a.g.program || want, many: true, used: s => A.some(z => z !== a && z.pl && same(z.pl.slot(), s)) }); a.pl.guess(a.g); a.seen = a.g.seen; A.push(a); a.dup = el('div', 'sd-ckw is-dup'); a.dup.hidden = true;
        const say1 = () => { const [t, warn] = reason(a.seen, a.pl); a.hint.textContent = a.many ? 'File có ghi Unit, xem lại ô Thuộc. Muốn tách nhiều phần thì thả riêng file này.' : t; a.hint.classList.toggle('no', !!warn); a.hint.hidden = !a.hint.textContent; };
        a.many = !a.J && !a.g.group && framed(a.pl.program()) && a.x.ps.some(z => !z.tb && SP.unitOf(z.t.trim())); say1(); a.pl.onPlace = () => { a.many = false; say1(); count(); };
        a.pl.onProgram = async () => { a.er.textContent = ''; if (!a.J) { const p = a.pl.program(), g = await seek(a.x, p); if (p !== a.pl.program() || busy || dead) return; a.seen = g.seen; if (g.group) a.pl.guess({ group: g.group }); } say1(); paint(); };
      };
      let line1 = Promise.resolve(); const take = l => (line1 = line1.then(() => eat(l)));
      async function eat(list) {
        if (busy || dead) return; er.textContent = ''; const raw = [], bad = [], mp = list.filter(isAu); if (mp.length) snd = mp; list = OC.gather(list.filter(f => !isAu(f))).sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }));
        for (const file of list) { if (/\.json$/i.test(file.name)) { try { const j = JSON.parse(await file.text()); if (j.gbexam !== 1 || !j.doc || !Array.isArray(j.doc.parts)) throw 0; j.doc = OP.speak(j.doc); await add({ J: j.doc, name: file.name, g: { program: j.program, type: j.doc.type, skill: j.doc.skill || (j.doc.type === 'Speaking' ? 'Speaking' : ''), group: j.group_label, no: noOf(j) } }); } catch (e) { bad.push(file.name + ' không phải bản đề lưu từ trang này.'); } continue; } try { raw.push({ file, ps: await readFile(file, { step: t => { say.textContent = file.name + ': ' + t; }, off: () => dead }) }); } catch (e) { bad.push(readBad(file, e)); }  }
        for (const x of raw) x.g = await seek(x); if (dead) return;
        const Z = packs(raw, want); { const mine = [...A]; Z.items.forEach(z => { const t = stem(z.x.file.name), h = mine.find(a => a.self && stem(a.x.file.name) === t); if (h) { A = A.filter(a => a !== h); Z.keys.push(h.x); } }); } loose = pair([...A, ...Z.items], [...loose, ...Z.keys]); loose = alone(loose, Z.items, want); for (const a of Z.items) { const k = a.key && a.key.g; if (k && !a.g.seen.sure && k.seen.sure) Object.assign(a.g, { program: k.program, group: k.group || a.g.group, seen: k.seen }); if (X.fmtOf(a.g.program) === 'ie') { const t = (/reading|listening|writing|speaking/i.exec(a.x.file.name) || [''])[0]; a.g.skill = t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : IE.skillOf(a.x.ps); } await add(a); }
        bad.push(...Z.bad.map(x => x.file.name + ' không có câu hỏi hay đáp án nào đọc được.')); er.textContent = bad.join(' '); paint();
      }
      async function make() {
        if (busy) return; er.textContent = ''; const D = []; let stop = false; A.forEach(a => { a.er.textContent = ''; });
        A.forEach(a => {
          const s = a.pl.slot(), no = t => { a.er.textContent = t; stop = true; }; if (!s) return no(a.pl.lack()); if (o.taken(s)) return no(o.nameOf(s) + ' đã có, chọn số khác.'); if (D.some(z => same(z.s, s))) return no(o.nameOf(s) + ' trùng với đề ở trên, chọn số khác.');
          const fmt = fmtOf(a), p = a.pl.program(); let doc; if (a.J) { if (a.J.format === 'ly' ? !secsOf(p).length || a.pl.type() !== LY : ieDoc(a.J) !== (fmtPl(a) === 'ie') || a.pl.type() === LY || a.J.format === 'ie' && a.J.skill !== a.pl.type()) return no('Bản này thuộc chương trình hoặc loại khác, chọn lại.'); doc = a.J; }
          else { const r = readAs(a.x, fmt), k = fmt !== 'ly' && a.key ? readAs(a.key, fmt).key : null; if (!r.de) return no(fmt === 'ly' ? 'File này không có lý thuyết nào đọc được.' : 'Không thấy câu hỏi nào theo chương trình này, chọn lại chương trình.'); if (a.key && fmt !== 'ly' && !k) return no('Không thấy đáp án nào trong ' + a.key.file.name + '.'); try { doc = parseLy(fmt, r.de, k || r.key || null, a.pl.type()); if (fmt !== 'ly') CK.tidy(doc); } catch (e) { return no(err(e)); } doc.files = { de: a.x.file.name, key: a.key ? a.key.file.name : r.key ? a.x.file.name : '' }; }
          doc.type = doc.format === 'ie' ? TYPES[0] : a.pl.type(); const pf = X.holders(doc).flatMap(h => list(h.pic).map(x => x.f)).filter(Boolean); D.push({ a, s, doc: a.J ? scrub(sign(scrub(doc))) : scrub(sign(scrub(doc))), pf });
        });
        paint(); if (stop) { er.textContent = 'Có đề chưa tạo được, xem dòng chữ đỏ ở từng đề.'; const e = A.find(a => a.er.textContent); if (e) e.er.scrollIntoView({ block: 'center' }); return; } if (loose.length && !await LMS.confirm('Còn ' + loose.length + ' key chưa ghép, tạo nháp sẽ bỏ các key này.', { ok: 'Tạo nháp' })) return; const dim = A.filter(a => !a.J && reason(a.seen, a.pl)[1]); if (dim.length && !await LMS.confirm(dim.length + ' đề chưa chắc chương trình hay Unit: ' + dim.slice(0, 3).map(nameOf).join(', ') + (dim.length > 3 ? '...' : '') + '. Vẫn tạo theo chỗ đang chọn?', { ok: 'Tạo nháp' })) return; if (busy || dead) return;
        busy = true; rows.inert = d.inert = true; count(); const ears = D.filter(z => z.doc.format === 'ie' ? z.doc.skill === 'Listening' : z.doc.parts.some(P => P.kind === 'Nghe')); let n = 0, firstId = 0, ear = 0, lost = 0;
        try { for (const z of D) { go.textContent = 'Đang tạo ' + (n + 1) + '/' + D.length; const r = await store.add({ ...z.s, format: z.doc.format, doc: z.doc }); n++; A = A.filter(a => a !== z.a); firstId = firstId || r.id; if (ears.length === 1 && ears[0] === z) ear = r.id; if (z.pf.length) try { lost += await sendAll(r.id, z.doc, z.pf); } catch (e) { lost += z.pf.length; } } }
        catch (e) { busy = false; rows.inert = d.inert = false; if (n) { o.made(firstId); await o.refresh(); } if (dead) return; paint(); er.textContent = (n ? 'Đã tạo ' + n + ' nháp, còn lại chưa tạo được. ' : '') + (e.message === 'slot_taken' ? 'Có chỗ vừa bị chiếm, đổi số rồi tạo lại.' : err(e)); return; }
        o.made(firstId); LMS.toast('Đã tạo ' + n + ' nháp.' + (lost ? ' ' + lost + ' hình chưa lấy được, thêm tay.' : '') + (snd.length && !ear ? ' Audio chưa dùng, mở từng nháp rồi thả.' : '')); if (dead) { o.refresh(); return; } if (snd.length && ear) { waiting[ear] = { snd, pf: [] }; o.go(ear); } else o.go(null);
      }
      i.type = 'file'; i.accept = '.docx,.pdf,.json,.mp3,.m4a,image/*'; i.multiple = true; d.append(i, el('small', '', 'Thả, dán (Cmd V) hoặc bấm để thêm đề, key')); i.onchange = () => { const l = [...i.files]; i.value = ''; take(l); }; d.ondragover = e => { e.preventDefault(); d.classList.add('ov'); }; d.ondragleave = () => d.classList.remove('ov'); d.ondrop = e => { e.preventDefault(); d.classList.remove('ov'); take([...e.dataTransfer.files]); };
      box.append(d, say, rows, er); say.textContent = 'Đang đọc ' + first.length + ' file'; go.disabled = true; win('Soạn nhiều đề', box, [closer('Hủy'), go], () => { dead = true; }); const w = document.querySelector('#sd-dlg .card'); w.style.setProperty('width', 'min(1000px,100%)', 'important'); intake = take; take(first);
    }

    /* ---- khung chương trình Global Success (exam-frame.js): thả sách PDF, xem lại từng Unit, lưu; back: việc cần làm khi đóng ---- */
    let bank = null; const FR = window.GBExamFrame, kept = FR.store(o.client), framed = p => !!o.groups(p), frameOf = p => kept.get(p).catch(() => null), frameAll = () => bank || (bank = kept.all().then(F => { Object.keys(F).forEach(p => { if (!framed(p)) delete F[p]; }); return F; }).catch(() => { bank = null; return {}; })), psText = p => p.tb ? p.tb.flat().map(c => c.t || plain(c.h || '')).join('\n') : p.t;
    /* đọc sách, mục lục (PDF, Word) thành khung, cho cửa sổ Thêm chương trình của library.js */
    async function outlineOf(file, step, told, off) {
      if (/\.pdf$/i.test(file.name) || file.pics) { const P = file.pics ? await OC.cells(file, { step: told, off }) : await FR.fromPdf(file, step).catch(e => { if (e.message !== 'scan') throw e; return OC.cells(file, { step: told, off }); }), v = FR.read(P, file.name); return v && v.units.length ? { ...v, kind: 'unit', parts: [], count: Math.max(...v.units.map(u => u.n)) } : FR.outline(FR.rowsOf(P), file.name); }
      return FR.outline((await X.readDocx(await file.arrayBuffer())).flatMap(p => psText(p).split('\n')), file.name);
    }
    const saveFrame = async (p, f) => { const v = await kept.save(p, f); bank = null; if (v) o.retitle(p, v); }, frameNow = p => kept.get(p);
    function frames(first, back) {
      const box = el('div', 'sd-new sd-fr'), f = el('div', 'sd-f'), cls = el('select'), un = el('select'), cell = (t, x) => { const l = el('label', 'sd-fc'); l.append(el('b', '', t), x); return l; }, info = el('p', 'sd-none'), er = el('p', 'sd-err'); er.setAttribute('role', 'alert'); info.setAttribute('role', 'status');
      const d = el('label', 'sd-drop'), i = el('input'), dt = el('b', '', 'Sách PDF'), name = el('input'), area = (k, ph, n) => { const t = el('textarea', 'sd-ta'), l = el('label', 'sd-frl'); t.rows = n; t.placeholder = ph; l.append(el('b', '', k), t); return [l, t]; }, [vl, voc] = area('Từ vựng', 'Các từ cách nhau bằng dấu phẩy', 5), [gl, gra] = area('Ngữ pháp', 'Mỗi điểm một dòng', 2), [sl, snd] = area('Ngữ âm', 'Mỗi điểm một dòng', 2);
      let D = null, at = 0, prog = '', dirty = false, busy = false, my = 0, dlg = null; const L = () => D.units, lines = (t, re) => t.value.split(re).map(x => x.trim()).filter(Boolean);
      const count = () => { const n = D.units.filter(u => u.vocab.length).length; info.textContent = n ? n + '/' + L().length + ' Unit có từ vựng, ' + D.units.reduce((k, u) => k + u.vocab.length, 0) + ' từ' + (D.from ? '. Sách: ' + D.from : '') : 'Lớp này chưa có khung.'; };
      const fill = () => { const u = L()[at]; name.value = u.title; voc.value = u.vocab.join(', '); gra.value = u.grammar.join('\n'); snd.value = u.sound.join('\n'); };
      const take = () => { const u = L()[at]; u.title = name.value.trim(); u.vocab = lines(voc, /[,;\n]/); u.grammar = lines(gra, /\n/); u.sound = lines(snd, /\n/); };
      const names = () => { un.replaceChildren(...L().map((u, k) => new Option('Unit ' + pad(u.n) + (u.title ? ' · ' + u.title : ''), k))); un.value = at; };
      const put = v => { const G = o.groups(prog).map(g => /^Unit (\d+)$/.exec(g[0])).filter(Boolean).map(m => +m[1]); D = v ? JSON.parse(JSON.stringify(v)) : { units: [], leads: {}, from: '' }; D.units = G.map(n => D.units.find(u => u.n === n) || { n, title: '', vocab: [], keys: [], grammar: [], sound: [], topic: [] }); at = Math.min(at, D.units.length - 1); names(); fill(); count(); };
      const lock = on => { busy = on; ok.disabled = on; cls.disabled = un.disabled = i.disabled = on; [name, voc, gra, snd].forEach(x => { x.disabled = on; }); };
      const ok = btn('btn-primary', 'Lưu', async () => { er.textContent = ''; take(); lock(true); try { await kept.save(prog, D); bank = null; o.retitle(prog, D); dirty = false; LMS.toast('Đã lưu khung chương trình.'); names(); count(); } catch (e) { er.textContent = err(e); } lock(false); });
      const load = async p => { const n = ++my; prog = p; cls.value = p; er.textContent = ''; lock(true); info.textContent = 'Đang tải…'; try { const v = await kept.get(p); if (n !== my) return; dirty = false; at = 0; put(v); lock(false); } catch (e) { if (n !== my) return; info.textContent = ''; er.textContent = err(e); cls.disabled = false; } };
      const read = async list => {
        const file = list.find(x => /\.pdf$/i.test(x.name)); er.textContent = ''; if (busy) return; if (!file) { er.textContent = 'Chỉ nhận file PDF.'; return; } if (dirty && !await LMS.confirm('Đọc sách mới sẽ mất phần chưa lưu.')) return; const n = ++my; lock(true); let v = null, p = prog;
        try { dt.textContent = 'Đang mở ' + file.name; const pages = await FR.fromPdf(file, (k, all) => { dt.textContent = 'Đang đọc trang ' + k + '/' + all; }).catch(e => { if (e.message !== 'scan') throw e; return OC.cells(file, { step: t => { dt.textContent = t; }, off: () => n !== my }); }), g = 'GS' + FR.gradeOf(file.name, pages); if (n !== my) return; v = FR.read(pages, file.name) || FR.outline(FR.rowsOf(pages), file.name); if ([...cls.options].some(z => z.value === g)) p = g; if (!v || !v.units.length) er.textContent = 'Không thấy tên Unit nào trong sách này.'; }
        catch (e) { if (n !== my) return; er.textContent = e.message === 'ocr_off' ? '' : OC.SAY[e.message] ? 'Sách này' + OC.SAY[e.message] : e.message === 'pass' ? 'File PDF có mật khẩu, gỡ mật khẩu rồi thả lại.' : 'Không đọc được file PDF này.'; }
        dt.textContent = 'Sách PDF'; if (v && v.units.length) { prog = p; cls.value = p; at = 0; put(v); dirty = true; info.textContent += '. Xem lại rồi bấm Lưu.'; } lock(false);
      };
      i.type = 'file'; i.accept = '.pdf'; d.append(i, dt, el('small', '', 'Kéo thả, dán (Cmd V) hoặc bấm để chọn')); i.onchange = () => { const l = [...i.files]; i.value = ''; read(l); }; d.ondragover = e => { e.preventDefault(); d.classList.add('ov'); }; d.ondragleave = () => d.classList.remove('ov'); d.ondrop = e => { e.preventDefault(); d.classList.remove('ov'); read([...e.dataTransfer.files]); };
      o.programs.filter(p => framed(p.code)).forEach(p => cls.append(new Option(p.name, p.code))); [name, voc, gra, snd].forEach(x => { x.oninput = () => { dirty = true; }; });
      un.onchange = () => { take(); at = +un.value; names(); fill(); }; cls.onchange = async () => { const p = cls.value; if (dirty && !await LMS.confirm('Đổi lớp sẽ mất phần chưa lưu.')) { cls.value = prog; return; } load(p); };
      name.maxLength = 80; const nc = cell('Tên:', name); nc.classList.add('is-ten'); f.append(cell('Lớp:', cls), cell('Unit:', un), nc); box.append(d, info, f, vl, gl, sl, er);
      const gone = async () => { if (dirty && !await LMS.confirm('Đóng lại sẽ mất phần chưa lưu.')) { dlg.hidden = false; document.body.append(dlg); intake = read; return; } my++; back(); };
      dlg = win('Khung chương trình', box, [closer('Hủy'), ok], gone); intake = read; load(first || cls.options[0].value);
    }

    /* ---- bảng chia một file lớn về các phần của cây: bấm Chuyển ở từng bài để đổi phần, rồi tạo mỗi phần một nháp ---- */
    function board(at, plan, names, snd, fr) {
      const P = secsOf(at.program), L = o.groups(at.program), B = plan.blocks.map(b => ({ ...b, u: L.some(g => g[0] === b.u) ? b.u : at.group })), box = el('div', 'sd-cut'), er = el('p', 'sd-err'), go = btn('btn-primary', '', make); er.setAttribute('role', 'alert'); let busy = false;
      B.forEach((b, i) => { const t = plan.blocks[i].twin; if (t) b.twin = B[plan.blocks.indexOf(t)]; if (!b.ly && !P.includes(b.sec)) b.sec = ''; });
      /* bài chưa rõ Unit, chưa rõ phần thì đoán theo khung; không chắc thì để như cũ */
      let byFr = 0; if (fr) { const loose = !at.sure && !plan.blocks.some(b => b.u), say = h => plain(h || ''); B.filter(b => !b.ly).forEach(b => { const Q = b.part.qs; let hit = false; if (loose) { const n = FR.unitOf(fr, [b.part.lead, ...b.part.paras.map(p => p.h), ...Q.flatMap(q => [q.stem, ...q.opts, q.ans])].map(say).join('\n')), g = 'Unit ' + pad(n); if (n && L.some(z => z[0] === g)) { b.u = g; hit = true; } } if (!b.sec && Q.length) { const s = FR.partOf(fr, say(b.part.lead), Q.map(q => say(q.ans || q.opts['ABCDEFGH'.indexOf(q.key)] || ''))); if (P.includes(s)) { b.sec = s; if (!b.part.kind && SP.DEF[s]) b.part.kind = SP.DEF[s]; hit = true; } } if (hit) byFr++; }); }
      /* lý thuyết nằm ngay trong từng phần (Bảo yêu cầu 28/12/2026), cạnh bài tập, mỗi mục có tag; chỉ khi Bảo chọn Lý thuyết riêng thì mới ở khối Lý thuyết */
      const kindLy = b => lyKind(b.sc, (b.lk = b.lk || lyFrom(b.part))[0]); B.filter(b => b.ly && b.sec === LY).forEach(b => { const w = kindLy(b), snd = w === 'Ngữ âm' || /phát âm|ngữ âm|phonetic|pronunciation|phụ âm|nguyên âm|trọng âm|consonant|vowel|stress|\/[^/\s]{1,8}\//i.test(b.part.label); b.sec = [w === 'Giao tiếp' ? 'Nói' : w, snd ? 'Ngữ âm' : '', snd ? 'Từ vựng' : 'Ngữ pháp', P[0]].find(x => x && P.includes(x)); });
      /* mục lý thuyết gắn vào bài nào của Unit: cùng phần, đúng nội dung trước; phần đó chưa có bài tập thì vào bài có cùng nội dung ở phần khác. Unit không có bài tập nào thì thành bài Lý thuyết riêng */
      const live = z => !z.ly && z.sec && !(z.twin && !size(z)), home = b => { if (!b.ly || !b.sec || b.sec === LY) return null; const E = B.filter(z => live(z) && z.u === b.u), w = kindLy(b) || b.sec, fit = z => OP.contOf(z.part) === w; return E.find(z => z.sec === b.sec && fit(z)) || E.find(z => z.sec === b.sec) || E.find(fit) || E[0] || null; };
      let only = ''; /* đang lọc: ly, bt hoặc hết */
      /* các nháp sẽ tạo, theo đúng chỗ đang xếp; HM: mục lý thuyết nào gắn vào bài nào */
      const plans = () => { const HM = B.filter(home).map(b => [b, home(b)]), G = [...TH.docs(B.filter(b => !home(b)), names), ...SP.docs(B.filter(b => !b.ly && !(b.twin && !size(b))), names, P).map(g => { OP.assign(g.doc, g.sec); return g; })].sort((a, b) => a.u.localeCompare(b.u)); HM.forEach(([b, w]) => { const g = G.find(z => z.sec === w.sec && z.u === b.u), Q = g.doc.parts[at2(w)] || g.doc.parts[0]; Q.ly = [...list(Q.ly), ...b.lk]; }); return { HM, G }; };
      const at2 = w => B.filter(z => live(z) && z.u === w.u && z.sec === w.sec).indexOf(w); /* bài đứng thứ mấy trong nháp */
      /* máy tính (Bảo yêu cầu 02/01/2027): cửa sổ dựng theo khung màn hình soạn, cột trái là các phần, bên phải là trang đề của phần đang chọn, chỉ xem. Dưới 1024px vẫn là danh sách */
      const big = matchMedia('(min-width:1024px)'), pane = el('div', 'sd-cv'), strip2 = el('div', 'sd-cvt'), stage = el('div', 'sd-cvs'), PV = window.GBExamPreview; let sel = null, each = false, now2 = null, frame = null, mine2 = 0, PL = null; pane.append(strip2, stage);
      const roll = () => { let z = box; while (z && z !== document.body && !(z.scrollHeight > z.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(z).overflowY))) z = z.parentElement; return z || box; };
      const units = () => [...new Set(B.map(b => b.u))].sort((x, y) => L.findIndex(g => g[0] === x) - L.findIndex(g => g[0] === y)), size = b => b.part.qs.length, lack = b => b.part.qs.filter(q => !q.key && !q.ans).length;
      /* bài trộn đã tách đôi: đưa một câu sang bên kia, giữ thứ tự câu như trong file */
      const other = b => b.twin && B.includes(b.twin) && b.twin.sec !== b.sec ? b.twin : null;
      const swapQ = (b, q) => { const to = other(b); if (!to) return; b.part.qs = b.part.qs.filter(x => x !== q); to.part.qs = b.ord.filter(x => x === q || to.part.qs.includes(x)); settle(b, q); };
      const settle = (b, q) => { b.ask = b.ask.filter(x => x !== q); paint(); const i = B.indexOf(b), f = strip2.querySelector('.sd-qa button') || box.querySelector('[data-i="' + i + '"] .sd-qa button') || box.querySelector('[data-i="' + i + '"] .sd-ct') || go; f.focus({ preventScroll: true }); };
      const place = (b, u, sec) => { b.u = u; b.sec = sec; paint(); const f = box.querySelector('[data-i="' + B.indexOf(b) + '"] .sd-mv'); if (f) f.focus({ preventScroll: true }); };
      /* danh sách xổ ngay dưới chữ Chuyển: các phần của Unit đang đứng, rồi tới Unit khác nếu file có nhiều Unit */
      let shut = null;
      function menu(at, b) {
        const same = shut && shut.at === at; if (shut) shut(); if (same) return; const m = el('div', 'sd-mm'), U = units(), secs = b.ly ? [...P, LY] : P; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Chuyển bài sang phần');
        const it = (t, u, sec) => { const on = b.sec === sec && (!sec || b.u === u), x = btn('', t === LY ? 'Lý thuyết riêng' : t, () => { shut(); place(b, u, sec); }); x.setAttribute('role', 'menuitemradio'); x.setAttribute('aria-checked', on); x.dataset.v = u + '|' + sec; m.append(x); };
        [b.u, ...U.filter(u => u !== b.u)].forEach(u => { if (U.length > 1) m.append(el('p', '', u)); secs.forEach(x => it(x, u, x)); }); m.append(el('hr')); it('Không lấy', b.u, '');
        const host = box.closest('.dlg') || document.body, sc = roll(), out = e => { if (!m.contains(e.target) && !at.contains(e.target)) shut(); }, hide = () => shut();
        const key = e => { const L = [...m.querySelectorAll('button')], i = L.indexOf(document.activeElement); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); at.focus(); } else if (e.key === 'Tab') shut(); else if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); L[(i + (e.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length].focus(); } };
        shut = () => { m.remove(); at.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true); sc.removeEventListener('scroll', hide); removeEventListener('resize', hide); shut = null; }; shut.at = at;
        host.append(m); at.setAttribute('aria-expanded', 'true'); const r = at.getBoundingClientRect(), h = m.offsetHeight, below = innerHeight - r.bottom - 12, up = below < h && r.top > below; m.style.maxHeight = Math.max(160, up ? r.top - 12 : below) + 'px'; m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = (up ? r.top - 4 - m.offsetHeight : r.bottom + 4) + 'px';
        document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', key, true); sc.addEventListener('scroll', hide); addEventListener('resize', hide); (m.querySelector('[aria-checked=true]') || m.querySelector('button')).focus({ preventScroll: true });
      }
      function card(b) {
        const r = el('div', 'sd-cb'), t = btn('sd-ct', b.ly ? b.part.label : plain(b.part.lead) || plain(b.part.title) || b.part.kind || 'Bài tập', () => { if (big.matches) { choose(b); return; } const on = more.hidden; more.hidden = !on; pv.hidden = on; t.setAttribute('aria-expanded', on); }), n = size(b), k = lack(b), more = el('div', 'sd-cm'); r.dataset.i = B.indexOf(b); t.setAttribute('aria-expanded', 'false'); more.hidden = true;
        const mv = btn('sd-mv', 'Chuyển', () => menu(mv, b)); mv.insertAdjacentHTML('beforeend', GBIcon('chevron-down', 14)); mv.setAttribute('aria-haspopup', 'menu'); mv.setAttribute('aria-expanded', 'false');
        const tag = el('span', 'sd-cn', (b.ly ? lySize(b.part) + (!b.sec ? '' : !home(b) ? ', thành bài Lý thuyết riêng' : home(b).sec === b.sec ? '' : ', gắn vào bài ' + home(b).sec) : n ? n + ' câu' : b.part.kind === 'Viết đoạn' ? 'Viết đoạn' : 'Không có câu hỏi') + (k ? ', thiếu ' + (k === n ? '' : k + ' ') + 'đáp án' : '')); if (k || !b.sec) tag.classList.add('is-bad'); if (B.some(z => z.ly)) tag.prepend(el('b', b.ly ? 'is-ly' : 'is-bt', b.ly ? LY : 'Bài tập'), ' ');
        const show = (h, c) => { const p = el('p', c || ''); p.innerHTML = clean(h); more.append(p); }; if (b.part.lead) show(b.part.lead, 'sd-lead'); b.part.paras.slice(0, b.ly ? 6 : 2).forEach(p => p.tb ? p.tb.slice(0, 4).forEach(r => show(r.map(c => c.h).filter(Boolean).join(' · '))) : show(p.h)); b.part.qs.slice(0, b.twin ? n : 4).forEach(q => { show((q.no || q.n) + '. ' + q.stem + (q.opts.length ? '<br>' + q.opts.map((x, i) => L8[i] + '. ' + x).join('  ') : '') + (q.key || q.ans ? '<br><b>→ ' + plain(q.key || q.ans).replace(/</g, '&lt;') + '</b>' : '')); if (other(b)) { const w = el('p'); w.append(btn('sd-lk', 'Đưa câu này sang ' + (other(b).sec || 'Chưa xếp'), () => swapQ(b, q))); more.append(w); } }); if (n > 4 && !b.twin) show('còn ' + (n - 4) + ' câu', 'sd-lead');
        /* câu mẫu hiện sẵn để nhìn là biết bài gì: 2 câu đầu; bài đọc thì thêm dòng đầu của bài; không có câu thì lấy chữ trong bài */
        const pv = el('div', 'sd-pv'), one = h => plain(str(h).replace(/<br\s*\/?>/g, ' ')).replace(/\s+/g, ' ').trim(), line = (x, c) => { if (x) pv.append(el('p', c || '', x.length > 220 ? x.slice(0, 220) + '…' : x)); }, txt = b.part.paras.flatMap(p => p.tb ? p.tb.slice(0, 3).map(w => w.map(c => one(c.h)).filter(Boolean).join(' · ')) : [one(p.h)]).filter(Boolean);
        txt.slice(0, n ? 1 : 2).forEach(x => line(x, 'is-tx')); b.part.qs.slice(0, 2).forEach(q => { line((q.no || q.n) + '. ' + (one(q.stem) || (q.opts.length ? '' : '______'))); if (q.opts.length) line(q.opts.map((x, i) => L8[i] + '. ' + one(x)).join('   '), 'is-op'); });
        /* câu không chắc là từ vựng hay ngữ pháp: tô cam, bấm chọn bên */
        const oc = el('div', 'sd-qas'), to = other(b); if (to && b.ask.length) { oc.append(el('p', '', b.ask.length + ' câu chưa chắc, bấm chọn bên:')); b.ask.forEach(q => { const w = el('div', 'sd-qa'), z = el('div'), a = el('div', 'sd-qb'), no = q.no || q.n, pick = (s, f) => { const x = btn('btn-soft sd-mini', s || 'Chưa xếp', f); x.setAttribute('aria-label', 'Câu ' + no + ': ' + (s || 'Chưa xếp')); return x; }; z.append(el('p', '', no + '. ' + (one(q.stem) || '______')), el('p', 'is-op', q.opts.map((x, i) => L8[i] + '. ' + one(x)).join('   '))); const two = [pick(b.sec, () => settle(b, q)), pick(to.sec, () => swapQ(b, q))]; if (b.part.kind === 'Ngữ pháp') two.reverse(); a.append(...two); w.append(z, a); oc.append(w); }); }
        if (!big.matches) { r.append(t, mv, tag, pv, ...(oc.firstChild ? [oc] : []), more); return r; }
        const on = b === sel, q = b.part.qs, nq = z => z.no || z.n, full = t.textContent; t.removeAttribute('aria-expanded'); t.setAttribute('aria-current', on); t.title = full; r.classList.toggle('is-on', on); t.replaceChildren(el('b', '', nameOf2(b)), el('span', b.ly ? 'is-ly' : '', b.ly ? LY : n ? 'Câu ' + nq(q[0]) + (n > 1 ? '–' + nq(q[n - 1]) : '') : ''));
        if (k) t.append(el('i', '', 'Thiếu ' + k)); else if (to && b.ask.length) t.append(el('i', '', b.ask.length + ' chưa chắc')); r.append(t);
        const box2 = el('div', 'sd-cp'); box2.append(tag, mv); r.append(box2); if (!on) return r; if (to) box2.append(btn('sd-lk', each ? 'Ẩn từng câu' : 'Chuyển từng câu', () => { each = !each; paint(); }));
        if (to && each) { more.hidden = false; strip2.append(more); } else if (oc.firstChild) strip2.append(oc); return r;
      }
      /* tên phần như sẽ thấy trong nháp: Đọc hiểu 1, Viết câu 2; lý thuyết thì tên mục */
      function nameOf2(b) {
        /* "Reported speech: đổi ngôi", "Reported speech: lùi thì": nhiều mục chung chữ đầu thì cột trái chỉ ghi phần sau cho khỏi bị cắt */
        if (b.ly) { const cut = z => /^([^:]{3,}):\s*(\S.*)$/.exec(z.part.label), m = cut(b), many = m && B.filter(z => z.ly && z.u === b.u && z.sec === b.sec && (cut(z) || [])[1] === m[1]).length > 1; return many ? m[2][0].toUpperCase() + m[2].slice(1) : b.part.label; }
        const g = b.sec && PL.G.find(z => z.u === b.u && z.sec === b.sec && z.doc.format !== 'ly'), Q = g && g.doc.parts[at2(b)]; return Q ? OP.nameOf(Q) : b.part.kind || 'Bài tập';
      }
      function choose(b) { if (sel === b) return; sel = b; each = false; paint(); const f = box.querySelector('[data-i="' + B.indexOf(b) + '"] .sd-ct'); if (f) f.focus({ preventScroll: true }); }
      /* hình còn nằm trong file Word, chưa tải lên: đổi thành dữ liệu để khung xem hiện được */
      const seen2 = new Map(), photo = f => { if (!seen2.has(f)) seen2.set(f, window.GBExamPic.shrink(f).then(z => new Promise((ok, no) => { const R = new FileReader(); R.onload = () => ok({ src: R.result, w: z.w, h: z.h }); R.onerror = no; R.readAsDataURL(z.blob); })).catch(() => null)); return seen2.get(f); };
      async function solid(doc) {
        const F = X.holders(doc).flatMap(h => list(h.pic).map(x => x.f)), D = scrub(doc), A = X.holders(D).flatMap(h => list(h.pic)); if (A.length !== F.length) return D;
        await Promise.all(A.map(async (x, i) => { const z = F[i] && await photo(F[i]); if (z) { x.w = Math.min(x.w || Math.min(z.w, 640), 1200); x.h = Math.round(x.w * z.h / z.w); x.src = z.src; } })); return D;
      }
      function fit2() { if (!frame || !stage.clientWidth) return; const k = stage.clientWidth / 1366; frame.style.transform = 'scale(' + k + ')'; frame.style.height = stage.clientHeight / k + 'px'; }
      const watch = new ResizeObserver(fit2); watch.observe(stage);
      const heard2 = e => { if (!box.isConnected && !busy) { removeEventListener('message', heard2); return; } const m = e.data; if (!m || !frame || e.source !== frame.contentWindow || m.gbxem !== mine2) return; if (m.ready && now2) { now2.ready = true; e.source.postMessage({ go: now2.part }, '*'); } if (m.moved && m.at && now2 && now2.ready && now2.own && m.at.part !== now2.part) { const b = now2.own[m.at.part]; if (b && B.includes(b)) { now2.part = m.at.part; choose(b); } } };
      addEventListener('message', heard2);
      /* trang đề của mục đang chọn: bài tập lấy nguyên nháp rồi mở đúng phần, lý thuyết chỉ mở mục đó */
      const LOCK = '<style>html body :is(#np#np,#npt#npt,#qnp#qnp,.edt-nt,.xn-no):not(#_){display:none!important}html body :is(#main#main,#pg#pg):not(#_){margin-right:0!important}[data-ph]::before,[data-ph]::after{content:none!important}[data-ed],.opt,.gap,.gbroot,.ed-add{pointer-events:none!important}</style><script>["beforeinput","keydown"].forEach(function(t){addEventListener(t,function(e){if(t==="beforeinput"||e.target.closest&&e.target.closest("[data-ed],.gap"))if(e.key!=="Tab")e.preventDefault()},true)})</' + 'script>';
      async function look() {
        if (!big.matches || !sel) { if (frame) frame.remove(); frame = now2 = null; stage.replaceChildren(); return; }
        const b = sel, g = !b.ly && (b.sec ? PL.G.find(z => z.u === b.u && z.sec === b.sec && z.doc.format !== 'ly') : SP.docs([{ ...b, sec: 'x' }], names)[0]), i = b.sec ? at2(b) : 0, doc = g ? g.doc : { v: 1, format: 'gs', parts: [{ label: b.part.label, kind: '', lead: '', title: '', mode: 'list', paras: [], qs: [], ly: b.lk || lyFrom(b.part) }] };
        const ask1 = g && doc.parts[i].qs.length > 0, sig = ask1 ? b.u + '|' + b.sec + '|' + (b.sec ? '' : B.indexOf(b)) + '|' + doc.parts.map(Q => Q.qs.map(q => q.no || q.n).join()).join(';') : 'b' + B.indexOf(b), my = mine2;
        const turn = D => PV.build(D).of[i]; if (now2 && now2.sig === sig) { const k = now2.D && turn(now2.D); if (k != null && k !== now2.part) { now2.part = k; if (now2.ready) frame.contentWindow.postMessage({ go: k }, '*'); } return; }
        const id = mine2 = my + 1, title = o.nameOf({ program: at.program, group_label: b.u, part: b.sec }), flat = () => { const z = el('div', 'sd-cvp'); [b.part.lead, ...b.part.paras.flatMap(p => p.tb ? p.tb.map(r => r.map(c => c.h).filter(Boolean).join(' · ')) : [p.h]), ...b.part.qs.map(q => (q.no || q.n) + '. ' + q.stem + q.opts.map((x, n) => '<br>' + L8[n] + '. ' + x).join(''))].filter(Boolean).forEach(h => { const p = el('p'); p.innerHTML = clean(h); z.append(p); }); frame = now2 = null; stage.replaceChildren(z); };
        if (!ask1 && !b.ly) { flat(); return; } now2 = { sig, ready: false, part: 0 }; const mark = now2;
        try {
          const D = await solid(doc); if (id !== mine2 || now2 !== mark) return; let html;
          if (b.ly) html = PV.lessonHtml(title, LS.packDoc(D), 0, id, false);
          else {
            const Z = PV.build(D), ui = sharedUi.get() || await sharedUi.load().catch(() => null), k = Z.of[i] || 0; mark.D = D; mark.part = k; mark.own = Z.at.map(x => b.sec ? B.filter(z => live(z) && z.u === b.u && z.sec === b.sec)[x] : b);
            html = (await PV.html(D, 'mock', title, { id, part: k, ver: 'mock', edit: true, pe: false, pos: {}, look: { set: PV.normUi(ui).look, o: { dev: 'pc', kind: true, forms: Z.at.map(x => window.GBExamLook.form(D, D.parts[x])), k: 1, swap: false, grab: false, scope: '' } } })).replace('</head>', () => LOCK + '</head>');
          }
          if (id !== mine2 || now2 !== mark || !box.isConnected) return; const f = el('iframe'); f.title = 'Trang đề của ' + nameOf2(b); f.setAttribute('sandbox', 'allow-scripts'); f.srcdoc = html; frame = f; stage.replaceChildren(f); fit2();
        } catch (e) { if (id === mine2) flat(); }
      }
      function paint() {
        if (shut) shut(); const sc = roll(), top = sc.scrollTop, open = new Set([...box.querySelectorAll('[aria-expanded=true]')].map(z => z.closest('.sd-cb').dataset.i)); box.replaceChildren(); strip2.replaceChildren(); PL = plans();
        const shown = b => !(b.twin && !size(b)) && (!only || !!b.ly === (only === 'ly')), turnOf = units().flatMap(u => [...P, LY, ''].flatMap(s => B.filter(b => b.u === u && b.sec === s && shown(b)).sort((x, y) => !!y.ly - !!x.ly))); if (big.matches && !turnOf.includes(sel)) { sel = turnOf[0] || null; each = false; }
        const nl = B.filter(b => b.ly).length, nb = B.filter(b => !b.ly && !(b.twin && !size(b))).length; if (!nl || !nb) only = '';
        if (nl && nb) { const f = el('div', 'kho-sub sd-cf'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Lọc theo tag'); [['', 'Tất cả'], ['ly', LY + ' ' + nl], ['bt', 'Bài tập ' + nb]].forEach(([v, t]) => { const x = btn('', t, () => { only = v; paint(); box.querySelector('.sd-cf [data-v="' + v + '"]').focus({ preventScroll: true }); }); x.dataset.v = v; x.setAttribute('aria-pressed', only === v); f.append(x); }); box.append(f); }
        units().forEach(u => {
          const h = el('label', 'sd-fc sd-cu'), s = el('select'), g = el('div', 'sd-cg'); L.forEach(z => s.append(new Option(z[0], z[0]))); s.value = u; s.onchange = () => { B.filter(b => b.u === u).forEach(b => { b.u = s.value; }); paint(); }; h.append(el('b', '', 'Thuộc:'), s); box.append(h, g);
          let last = null; ['', ...(B.some(b => b.u === u && b.sec === LY) ? [LY] : []), ...P].forEach(sec => { const own = B.filter(b => b.u === u && b.sec === sec && !(b.twin && !size(b)) && (!only || !!b.ly === (only === 'ly'))).sort((x, y) => !!y.ly - !!x.ly); if ((!sec || only) && !own.length) return; const c = el('section', 'sd-cs' + (sec ? '' : ' is-no') + (own.length ? '' : ' is-nil')); c.dataset.u = u; c.dataset.s = sec; const nq = own.reduce((k, b) => k + size(b), 0), h3 = el('h3'); h3.append(el('span', '', sec || 'Chưa xếp, sẽ không lấy'), el('small', '', own.length ? [own.some(b => b.ly) ? own.filter(b => b.ly).length + ' lý thuyết' : '', own.some(b => !b.ly) ? own.filter(b => !b.ly).length + ' bài' : '', nq ? nq + ' câu' : ''].filter(Boolean).join(', ') : 'Chưa có')); c.append(h3, ...own.map(card)); if (sec) g.append(c); else last = c; }); if (last) g.append(last);
        });
        open.forEach(i => { const t = box.querySelector('[data-i="' + i + '"] .sd-ct'); if (t) t.click(); }); sc.scrollTop = top; look(); const n = new Set(B.filter(b => b.sec && !home(b) && !(b.twin && !size(b))).map(b => b.u + (b.ly ? LY : b.sec))).size; go.textContent = n ? 'Tạo ' + n + ' nháp' : 'Tạo nháp'; go.disabled = !n || busy;
      }
      async function make() {
        if (busy) return; busy = true; go.disabled = true; box.inert = true; er.textContent = ''; const { HM, G } = plans(), made = []; let lost = 0, first = 0, ear = 0;
        try {
          for (const [i, g] of G.entries()) {
            go.textContent = 'Đang tạo ' + (i + 1) + '/' + G.length; const n = +o.nextNo(at.program, g.u, g.sec), files = X.holders(g.doc).flatMap(h => list(h.pic).map(x => x.f)), doc = scrub(sign(scrub(g.doc)));
            let r, k = n; for (;;) try { r = await store.add({ program: at.program, group_label: g.u, group_order: L.find(x => x[0] === g.u)[1], part: partOf(at.program, g.sec, k), format: doc.format, doc }); break; } catch (e) { if (e.message !== 'slot_taken' || ++k > n + 20) throw e; }
            made.push(g); B.filter(b => b.u === g.u && ((HM.find(h => h[0] === b) || [0, b.ly ? { sec: LY } : b])[1].sec === g.sec)).forEach(b => { b.done = 1; }); first = first || r.id; if (g.sec === 'Nghe') ear = ear || r.id; if (files.length) lost += await sendAll(r.id, doc, files);
          }
        } catch (e) { for (let i = B.length - 1; i >= 0; i--) if (B[i].done) B.splice(i, 1); busy = false; box.inert = false; paint(); er.textContent = (made.length ? 'Đã tạo ' + made.length + ' nháp, còn lại chưa tạo được. ' : '') + err(e); if (made.length) o.made(first); return; }
        busy = false; o.made(first); LMS.toast('Đã tạo ' + made.length + ' nháp.' + (lost ? ' ' + lost + ' hình chưa lấy được, thêm tay.' : snd.length && !ear ? ' Chưa có phần Nghe nên audio chưa dùng.' : ''));
        if (snd.length && ear) { waiting[ear] = { snd, pf: [] }; o.go(ear); } else o.go(null);
      }
      big.addEventListener('change', () => { if (box.isConnected && !busy) { paint(); tell2(); } }); paint(); const b = el('div', 'sd-new sd-cw'), dupL = el('div', 'sd-ckw is-dup'), notes = el('div', 'sd-cn2'), tell2 = () => { if (big.matches) pane.prepend(notes); else b.prepend(notes); }; dupL.hidden = true; dupes({ parts: B.filter(b => !b.ly).map(b => ({ ...b.part, label: plain(b.part.lead || '').slice(0, 40) || b.part.label })) }).then(L => { if (L.length) { dupL.hidden = false; dupL.append(...L.map(t => el('div', '', t))); } }); notes.append(dupL, ...[...plan.notes, ...(byFr ? [byFr + ' bài xếp theo khung chương trình, xem lại trước khi tạo.'] : []), ...(B.some(b => b.twin) ? ['Bài trộn đã tách từng câu về Từ vựng, Ngữ pháp. Câu cam là chưa chắc.'] : [])].map(t => el('p', 'sd-none', t)), er); b.append(box, pane); tell2(); win('Chia file về các phần', b, [closer('Hủy'), go], () => { watch.disconnect(); removeEventListener('message', heard2); }); const w = document.querySelector('#sd-dlg .card'); w.classList.add('sd-wide', 'sd-board'); w.style.setProperty('width', 'var(--bw)', 'important'); w.focus({ preventScroll: true }); look(); const top = () => { roll().scrollTop = 0; }; top(); requestAnimationFrame(top);
    }
    const lySize = P => { const t = P.paras.filter(p => p.tb), n = t.reduce((k, p) => k + p.tb.length - (p.th ? 1 : 0), 0), d = P.paras.length - t.length; return [d ? d + ' đoạn' : '', n ? n + ' hàng' : ''].filter(Boolean).join(', '); };
    /* hình của nháp vừa tách: tải lên ngay vì nháp chưa mở; trả về số hình không lấy được */
    async function sendAll(id, doc, files) {
      const A = X.holders(doc).flatMap(h => list(h.pic).map(x => [h, x])); let bad = 0; if (A.length !== files.length) return files.length;
      for (const [i, [h, x]] of A.entries()) try { const z = await window.GBExamPic.shrink(files[i]), path = 'soan/' + id + '/' + Date.now() + '-h' + (i + 1) + '.' + z.ext, Q = o.client.storage.from('audio'), r = await Q.upload(path, z.blob, { contentType: z.blob.type, cacheControl: '31536000' }); if (r.error) throw r.error; x.w = Math.min(x.w || Math.min(z.w, 640), 1200); x.h = Math.round(x.w * z.h / z.w); x.src = Q.getPublicUrl(path).data.publicUrl; } catch (e) { bad++; h.pic = h.pic.filter(y => y !== x); if (!h.pic.length) delete h.pic; h.img = true; }
      await store.open(id); store.save(id, doc); await store.flush(); return bad;
    }

    /* ---- phần nghe: file mp3, m4a tải lên Supabase (kho audio, thư mục soan/<số nháp>), mỗi phần nhớ file nào, bắt đầu từ giây nào (exam-audio.js) ---- */
    const AU = window.GBExamAudio, isAu = f => /\.(mp3|m4a)$/i.test(f.name), hear = P => S.format === 'ie' ? S.skill === 'Listening' : /^(?:dict|voice)$/.test(X.openOf(P)) || P.kind === 'Nghe' || OP.contOf(P) === 'Nghe' || /^Part [1-4]\b/.test(S.format === 'to' ? P.label : P.kind), waiting = {};
    /* các chỗ cần audio: IELTS theo Part (nhiều nhóm câu chung một Part), còn lại theo từng phần */
    const units = () => { const m = new Map(); S.parts.filter(P => P.qs.length && hear(P)).forEach(P => { const k = S.format === 'ie' ? P.t || 0 : P; if (!m.has(k)) m.set(k, []); m.get(k).push(P); }); return [...m.values()]; }, unit = P => units().find(u => u.includes(P)) || [P];
    const setAu = (u, v) => u.forEach(P => { if (v) P.au = v.slice(); else delete P.au; });
    function issues() {
      /* câu trống hoàn toàn thì bỏ lúc đăng, không báo thiếu; bài chỉ có lý thuyết thì khỏi cần câu nào. Đã có em nộp thì không bớt câu được nên vẫn báo */
      const bare = row && (row.used || row.mock_id && OP.lessonOnly(S)) ? null : OP.lessonOnly(S) ? 'only' : OP.blanks(S), skip = bare && bare !== 'only' ? new Set(bare.map(q => q.n)) : null;
      const L = X.issues(S).filter(x => bare === 'only' ? !/^(?:key|opts|exp|kind|count|chk)$/.test(x.field) : !(skip && skip.has(x.n))), U = bare === 'only' ? [] : units().filter(u => !u[0].qs.every(q => skip && skip.has(q.n))), add = (P, block, text) => L.push({ part: S.parts.indexOf(P), field: 'audio', block, text }); let was = null;
      U.forEach(u => { const P = u[0], a = P.au, ie = S.format === 'ie', nm = ie ? 'Part ' + ((P.t || 0) + 1) : 'Phần này'; if (!a) { if (!X.openOf(P)) add(P, ie, nm + ' chưa có audio'); /* chép chính tả, thu âm: không có file thì máy đọc */ } else if (ie && a[1] == null) add(P, true, nm + ' chưa đặt chỗ bắt đầu'); else if (was && was[0] === a[0] && a[1] != null && was[1] != null && a[1] <= was[1]) add(P, true, 'Chỗ bắt đầu phải sau phần trước'); if (a) was = a; });
      if (bare === 'only') L.push({ part: Math.max(0, S.parts.findIndex(P => list(P.ly).length)), field: 'ly', block: false, text: 'Chưa có câu nào, chỉ đăng lý thuyết' }); else if (bare && bare.length) L.push({ part: S.parts.findIndex(P => P.qs.includes(bare[0])), at: bare[0].n, field: 'void', block: false, text: bare.length + ' câu để trống, lúc đăng sẽ bỏ' });
      if (dupR === row) dupL.forEach(t => L.push({ part: -1, field: 'dup', block: false, text: t }));
      if (S.ocr) S.parts.forEach((P, part) => { const n = left(P).length; if (n) L.push({ part, field: 'ocr', block: false, text: n + ' chữ nhận từ hình chưa chắc, đang tô cam' }); });
      if (S.format === 'ly') { S.parts.forEach((P, part) => { if (X.holders({ parts: [P] }).some(noPic)) L.push({ part, field: 'pic', block: true, text: 'Có hình chưa tải lên, tải lại hoặc xóa' }); }); return L; }
      S.parts.forEach((P, i) => { const n = noPic(P) + P.paras.reduce((k, p) => k + noPic(p), 0) + (S.texts && S.parts.findIndex(z => z.t === P.t) === i ? [passage(P), ...passage(P).paras].reduce((k, p) => k + (p === P ? 0 : noPic(p)), 0) : 0); if (n) L.push({ part: i, field: 'pic', block: true, text: 'Có hình chưa tải lên, tải lại hoặc xóa' }); P.qs.forEach(q => { if (noPic(q)) L.push({ part: i, n: q.n, field: 'pic', block: true, text: 'Có hình chưa tải lên, tải lại hoặc xóa' }); }); });
      S.parts.forEach((P, part) => list(P.ly).forEach(s => { const add = (block, text) => L.push({ part, field: 'ly', block, text }), n = X.holders({ parts: [{ ly: [s] }] }).some(noPic), bad = s.q.filter(q => (plain(q.s) || q.o.some(plain)) && !LS.okQ(q)).length; if (s.ai) add(false, s.r ? s.r.length + ' từ AI gợi ý, chưa xem' : (s.k === 'gr' ? 'Ngữ pháp' : 'Cấu trúc') + ' AI gợi ý, chưa xem'); if (n) add(true, 'Lý thuyết có hình chưa tải lên, tải lại hoặc xóa'); if (bad) add(false, bad + ' câu kiểm nhanh chưa đủ hoặc chưa chọn đáp án, học sinh không thấy'); }));
      return L;
    }
    const LS = window.GBLesson, noPic = h => list(h.pic).filter(x => !x.src).length;
    const lengthOf = f => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(f), end = v => { URL.revokeObjectURL(u); ok(v); }; a.preload = 'metadata'; a.onloadedmetadata = () => end(isFinite(a.duration) ? Math.round(a.duration * 10) / 10 : 0); a.onerror = () => end(0); a.src = u; });
    let sending = 0;
    async function addAudio(files) {
      if (!row.id && files.length && !await needId()) return;
      const id = row.id, P0 = S.parts[cur], got = []; files = files.filter(isAu).sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })); if (!files.length || sending) return;
      const big = files.find(f => f.size > 50e6); if (big) { LMS.toast(big.name + ' lớn hơn 50 MB, nén lại rồi thả.'); return; } sending = files.length; draw(1);
      try {
        for (const [i, f] of files.entries()) {
          const dur = await lengthOf(f); if (!dur) throw new Error('audio:' + f.name); const m4 = /m4a$/i.test(f.name), path = 'soan/' + id + '/' + Date.now() + '-' + i + (m4 ? '.m4a' : '.mp3'), B = o.client.storage.from('audio');
          const r = await B.upload(path, f, { contentType: m4 ? 'audio/mp4' : 'audio/mpeg', cacheControl: '31536000' }); if (r.error) throw r.error; got.push({ src: B.getPublicUrl(path).data.publicUrl, name: f.name, dur }); if (!row || row.id !== id) return;
        }
      } catch (e) { if (row && row.id === id) LMS.toast(/^audio:/.test(e.message) ? 'Không mở được ' + e.message.slice(6) + '.' : 'Chưa tải được audio lên. Kiểm tra mạng rồi thử lại.'); return; } finally { sending = 0; if (S && row && row.id === id) draw(1); }
      const at = (S.audio = S.audio || []).length, U = units(), none = U.filter(u => !u[0].au), here = S.parts.includes(P0) ? unit(P0) : U[0] || [S.parts[0]]; S.audio.push(...got);
      if (got.length > 1) (none.length >= got.length ? none : U.length ? U : [here]).slice(0, got.length).forEach((u, i) => setAu(u, [at + i, 0]));
      else if (none.length) none.forEach((u, i) => setAu(u, [at, i ? null : 0])); else setAu(here, [at, 0]);
      draw(1); changed(); if (view) view.touch(true); LMS.toast(got.length > 1 ? 'Đã thêm ' + got.length + ' file, xếp theo tên.' : 'Đã thêm audio.');
    }
    const secs = t => { const m = /^\s*(?:(\d+)\s*[:.])?\s*(\d+)\s*$/.exec(t); return m ? (+m[1] || 0) * 60 + +m[2] : null; };
    function audioBox(P) {
      if (!hear(P) && !P.au) return null; const w = el('div', 'sd-au'), F = S.audio || [], u = unit(P), a = P.au, redo = () => { draw(1); changed(); if (view) view.touch(true); };
      const add = el('label', 'btn-soft sd-mini sd-file', sending ? 'Đang tải lên…' : F.length ? 'Thêm file' : 'Thêm audio'), i = el('input'); i.type = 'file'; i.accept = '.mp3,.m4a,audio/mpeg,audio/mp4'; i.multiple = true; i.disabled = !!sending; i.onchange = () => addAudio([...i.files]); add.append(i);
      if (!F.length) { w.append(el('span', '', 'Thả hoặc dán file mp3, m4a'), add); w.classList.add('no'); return w; }
      const l = el('label', 'sd-fc'), s = el('select'); s.append(new Option('Chưa chọn', '')); F.forEach((f, k) => s.append(new Option(f.name, k))); s.value = a ? a[0] : ''; s.onchange = () => { setAu(u, s.value === '' ? null : [+s.value, S.parts.some(z => !u.includes(z) && z.au && z.au[0] === +s.value) ? null : 0]); redo(); }; l.append(el('b', '', 'Audio:'), s); w.append(l, add);
      if (!a) return w; const p = el('audio'), t = el('input'), c = el('label', 'sd-fc is-at'); p.controls = true; p.preload = 'metadata'; p.src = F[a[0]].src + (a[1] ? '#t=' + a[1] : ''); t.inputMode = 'numeric'; t.placeholder = '0:00'; t.value = a[1] == null ? '' : AU.clk(a[1]); c.append(el('b', '', 'Bắt đầu:'), t); c.classList.toggle('is-bad', S.format === 'ie' && a[1] == null);
      const put = v => { setAu(u, [a[0], v]); redo(); }; t.onchange = () => { const v = secs(t.value); if (v == null || v >= F[a[0]].dur) { t.value = a[1] == null ? '' : AU.clk(a[1]); LMS.toast('Gõ phút:giây, ví dụ 5:20.'); return; } put(v); };
      w.append(p, c, btn('btn-soft sd-mini', 'Lấy chỗ đang nghe', () => put(Math.floor(p.currentTime)))); return w;
    }

    /* ---- hình: lấy từ Word, bấm Thêm hình, thả hoặc dán vào đúng câu, đoạn; tải lên cùng kho với audio ---- */
    const isPic = f => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp)$/i.test(f.name || ''), from = new WeakMap(), cards = new WeakMap(), fail = new WeakSet(), going = new WeakSet(); let up = 0, picN = 0;
    const redraw = () => { draw(1); changed(); if (view) view.touch(true); };
    /* một hình có thể hiện ở hai chỗ (khung soạn và cửa sổ Hình): vẽ lại đủ */
    const cardsOf = x => (cards.get(x) || []).filter(c => c.isConnected), card = x => cardsOf(x).forEach(c => c.replaceWith(picCard(x)));
    /* gửi lần lượt; đang gõ chữ thì chỉ vẽ lại đúng tấm hình, không vẽ lại cả khung */
    async function sendPics(A) {
      if (!A.length) return; if (!row.id) { if (await needId()) return sendPics(A); return; } const id = row.id, here = () => row && row.id === id && S; let bad = 0, lost = 0; up += A.length; A.forEach(x => { fail.delete(x); going.add(x); card(x); });
      for (const x of A) {
        try {
          let z; try { z = await window.GBExamPic.shrink(from.get(x)); } catch (e) { z = null; } if (!here()) { up--; continue; }
          const own = X.holders(S).find(h => list(h.pic).includes(x)); if (!own) { up--; continue; }
          if (!z) { lost++; own.pic.splice(own.pic.indexOf(x), 1); if (!own.pic.length) delete own.pic; own.img = true; cardsOf(x).forEach(c => c.remove()); up--; continue; }
          const path = 'soan/' + id + '/' + Date.now() + '-h' + (++picN) + '.' + z.ext, B = o.client.storage.from('audio'), r = await B.upload(path, z.blob, { contentType: z.blob.type, cacheControl: '31536000' }); if (r.error) throw r.error;
          x.w = Math.min(x.w || Math.min(z.w, 640), 1200); x.h = Math.round(x.w * z.h / z.w); x.src = B.getPublicUrl(path).data.publicUrl; up--;
        } catch (e) { bad++; fail.add(x); up--; }
        going.delete(x); if (here()) card(x);
      }
      if (!here()) return; saveRow(); hist.quiet(S); head(); if (view) view.touch(true); if (bad) LMS.toast('Còn ' + bad + ' hình chưa tải lên được. Kiểm tra mạng rồi bấm Tải lại.'); else if (lost) LMS.toast(lost + ' hình không mở được, thêm tay.');
    }
    const fromWord = files => { const A = X.holders(S).flatMap(h => list(h.pic)).filter(x => !x.src); if (!files || files.length !== A.length) return; A.forEach((x, i) => from.set(x, files[i])); sendPics(A); };
    function addPics(h, files, old) {
      files = files.filter(isPic); if (!files.length) return; const big = files.find(f => f.size > 30e6); if (big) { LMS.toast('Hình lớn hơn 30 MB, thu nhỏ rồi thả lại.'); return; }
      const A = files.slice(0, 12).map(f => { const x = { src: '', w: 0, h: 0 }; from.set(x, f); return x; }); h.pic = list(h.pic); if (old) h.pic.splice(h.pic.indexOf(old), 1, A[0]); else h.pic.push(...A); delete h.img; redraw(); sendPics(old ? A.slice(0, 1) : A);
    }
    const picFile = (t, many, go) => { const l = el('label', (many ? 'sd-lk' : 'btn-soft sd-mini') + ' sd-file', t), i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = many; i.setAttribute('aria-label', t); i.onchange = () => go([...i.files]); l.append(i); return l; };
    function picCard(x) {
      const h = X.holders(S).find(z => list(z.pic).includes(x)), w = el('div', 'sd-pic'), b = el('div', 'r'); cards.set(x, [...(cards.get(x) || []).slice(-5), w]); if (!h) return w; const at = h.pic.indexOf(x), run = passage(S.parts[cur]), i = h === run ? -1 : run.paras.indexOf(h), inText = !pas.hidden && (!prose() || S.format === 'ly') && (h === run || i >= 0);
      if (x.src) { const m = el('img'); m.src = x.src; m.alt = 'Hình ' + (at + 1); m.style.width = (x.w || 640) + 'px'; m.draggable = false; w.append(m); } else w.append(el('p', fail.has(x) || !from.has(x) ? 'is-bad' : '', fail.has(x) || !from.has(x) ? 'Hình chưa tải lên được' : 'Đang tải hình lên…'));
      const size = k => { const v = Math.round(Math.min(1200, Math.max(60, x.w * k))); x.h = Math.round(x.h * v / x.w); x.w = v; card(x); changed(); if (view) view.touch(true); }, act = (t, lab, f) => { const z = btn('btn-soft sd-mini', t, f); if (lab) { z.setAttribute('aria-label', lab); z.title = lab; } return z; };
      const move = d => { const to = i + d < 0 ? run : run.paras[i + d]; if (!to) return; h.pic.splice(at, 1); if (!h.pic.length) delete h.pic; to.pic = list(to.pic); if (d > 0) to.pic.unshift(x); else to.pic.push(x); redraw(); const c = cardsOf(x).find(z => z.offsetParent); if (c) c.scrollIntoView({ block: 'nearest' }); };
      if (x.src) b.append(act('−', 'Thu nhỏ hình', () => size(1 / 1.2)), act('+', 'Phóng to hình', () => size(1.2))); else if (fail.has(x)) b.append(act('Tải lại', '', () => sendPics([x])));
      if (inText) { if (i >= 0) b.append(act('Lên', 'Đưa hình lên một đoạn', () => move(-1))); if (i < run.paras.length - 1) b.append(act('Xuống', 'Đưa hình xuống một đoạn', () => move(1))); }
      b.append(picFile('Đổi hình', false, f => addPics(h, f, x)), act('Xóa', 'Xóa hình', () => { const Z = S.parts.find(p => OP.spotPics(p).includes(x)); if (Z) OP.spotGone(Z, OP.spotPics(Z).indexOf(x)); h.pic.splice(h.pic.indexOf(x), 1); if (!h.pic.length) delete h.pic; redraw(); })); w.append(b); return w;
    }
    /* add: có nút Thêm hình ngay đó */
    function picBox(h, add) {
      const A = list(h.pic); if (!A.length && !h.img && !add) return null; const w = el('div', 'sd-pics'); w.append(...A.map(picCard));
      if (h.img) { const n = el('p', 'sd-lost', 'Word có hình ở đây mà trang không lấy được. '); n.append(btn('sd-lk', 'Bỏ nhắc', () => { delete h.img; redraw(); })); w.append(n); }
      if (add || h.img) w.append(picFile('Thêm hình', true, f => addPics(h, f))); return w;
    }
    /* trong cửa sổ Hình: dán (Cmd V) hoặc kéo thả vào bất cứ chỗ nào của cửa sổ đều được */
    const dan = h => { const w = picBox(h, true); w.classList.add('dan'); w._dan = f => addPics(h, f); w.append(el('p', 'sd-hint', 'Dán hình (Cmd V) hoặc kéo thả vào đây cũng được')); return w; };
    const danOf = () => { const w = document.querySelector('#sd-dlg .sd-pics.dan'); return w && w._dan; };
    document.addEventListener('dragover', e => { if (danOf() && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    document.addEventListener('drop', e => { const go = danOf(), f = go && e.dataTransfer ? [...e.dataTransfer.files] : []; if (!f.length) return; e.preventDefault(); if (f.some(isPic)) go(f); else LMS.toast('Chỗ này chỉ nhận hình.'); });
    /* thả, dán hình trúng câu nào, đoạn nào thì vào chỗ đó */
    const placeOf = t => { const P = S.parts[cur], q = t.closest && t.closest('.sd-q'), p = t.closest && t.closest('.sd-p'); if (S.format === 'ly') { const c = t.closest && t.closest('[data-c]'), x = p && P.paras[+p.dataset.i]; return c && x && x.tb ? x.tb[c.dataset.r][c.dataset.c] : x || P; } if (prose()) return P; if (q) return P.qs[[...qbox.querySelectorAll('.sd-q')].indexOf(q)] || P; if (p) return passage(P).paras[+p.dataset.i] || P; return !pas.hidden && (!S.texts || pas.contains(t)) ? passage(P) : P; };
    /* file thả hoặc dán vào đề đang mở: audio, hình thì thêm ngay; Word, PDF, bản đã lưu thì mở cửa sổ Đổi file */
    function takeFiles(f, t) {
      const doc = f.filter(x => /\.(docx|pdf|json)$/i.test(x.name));
      /* đang ở Lý thuyết: dán, thả file là lấy lý thuyết trong file, không đổi file đề (Bảo yêu cầu 01/01/2027) */
      if (doc.length && inLy()) { const w = doc.find(x => !/\.json$/i.test(x.name)); if (w) lyWord(w); else LMS.toast('Lý thuyết chỉ nhận file Word, PDF.'); return; }
      if (doc.length) { if (row.published_at && /^(?:ie|ly)$/.test(S.format)) { LMS.toast('Đề đã đăng, không đổi file được.'); return; } start(row.published_at ? 'add' : !!row.id, !row.id); intake(f.filter(x => doc.includes(x) || isAu(x))); }
      else if (f.some(isAu)) addAudio(f); else if (!f.some(isPic)) LMS.toast('Chỉ nhận file Word, PDF, mp3, m4a và hình.'); else if (S.parts[cur]) addPics(placeOf(t), f);
    }
    /* dán file (Cmd V): chép từ Finder thì kèm chữ là tên file; chép chữ từ Word, Excel cũng kèm một tấm hình, khi đó để dán chữ như thường */
    const fileName = x => x.normalize('NFC').trim().split(/[\\/]/).pop();
    document.addEventListener('paste', e => {
      const D = e.clipboardData, f = D ? [...D.files] : [], go = danOf(); if (go) { e.preventDefault(); e.stopPropagation(); if (f.some(isPic)) go(f); else LMS.toast('Chưa có hình nào được chép. Chép hình rồi dán lại.'); return; } if (!f.length) return; const names = f.map(x => fileName(x.name)), words = D.getData('text/plain').split(/[\r\n]+/).filter(x => x.trim()); if (!words.every(x => names.includes(fileName(x)))) return;
      const dlg = document.querySelector('.dlg:not([hidden]),#lms-cf'), box = intake && document.querySelector('#sd-dlg .sd-drop'); if (dlg ? !(box && dlg.id === 'sd-dlg') : !S || !row || root.hidden) return;
      e.preventDefault(); e.stopPropagation(); if (dlg) intake(f); else takeFiles(f, e.target);
    }, true);
    root.addEventListener('dragover', e => { if (S && row && [...(e.dataTransfer ? e.dataTransfer.types : [])].includes('Files')) e.preventDefault(); });
    root.addEventListener('drop', e => { const f = S && row && e.dataTransfer ? [...e.dataTransfer.files] : []; if (!f.length) return; e.preventDefault(); takeFiles(f, e.target); });

    /* ---- màn hình soạn ---- */
    async function open(id) {
      if (view) { view.close(); view = null; } const my = ++seq; pick = null; stateEl = null; closeWin(); root.classList.remove('is-edit'); root.replaceChildren(el('p', 'kho-empty', 'Đang tải…'));
      let clash = false, r; const see = s => { if (s === 'conflict') clash = true; }; watch = see;
      try { r = await store.open(id); } catch (e) {
        if (my !== seq) return; const t = el('div', 'sd-top'); t.append(btn('btn-soft', '‹ Học liệu', () => o.go(null)), el('p', 'sd-err', err(e))); root.replaceChildren(t); return;
      } finally { watch = null; }
      if (my !== seq) return;
      row = r.row; row.used = 0; S = OP.lift(scrub(r.doc)); hist.reset(S); const mine = row; if (row.published_at) usage(mine); cur = 0; now = clash ? 'conflict' : r.local ? 'saving' : 'saved'; edit(); if (waiting[id]) { const f = waiting[id]; delete waiting[id]; addAudio(f.snd); fromWord(f.pf); } if (clash) askConflict(); else if (toFix === id) { const x = issues().find(z => z.block); if (x) jump(x); } toFix = null;
    }
    let watch = null, toFix = null; store.onState(s => { if (watch) watch(s); });
    const state = s => { stateEl.textContent = STATE[s]; stateEl.dataset.s = s; stateEl.classList.toggle('is-bad', s !== 'saved' && s !== 'saving'); stateEl.disabled = s !== 'conflict'; };
    let first = false, ptl = null, nameEl = null, cnt, cnt2, moreOff = null, rev, tabs, cols, pubEl = null, offEl = null;

    /* ---- đổi vị trí: kéo tab để đổi chỗ các phần, kéo số câu để đổi chỗ câu trong phần. Số câu tự đánh lại theo chỗ mới ---- */
    const spread = (qs, k) => { const v = qs.map(q => q[k]).sort((a, b) => a - b); return i => v[i]; };
    /* old -> mới (n, số ghi trong đề): dẫn chứng, chỗ trống trong bài đọc và lời dẫn "from 7 to 12" đi theo */
    function follow(P, mark, shown) {
      const olds = Object.keys(shown).map(Number).sort((a, b) => a - b), a = olds[0], b = olds[olds.length - 1], news = Object.values(shown).sort((x, y) => x - y);
      if (P.sheet) P.sheet.forEach(r => { r.h = r.h.replace(/\((\d+)\) ______/g, (m, d) => '(' + (shown[d] || d) + ') ______'); });
      P.paras.forEach(p => { p.h = p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (mark[d] || d) + '"'); if (P.mode === 'cloze') p.h = p.h.replace(/\((\d+)\)/g, (m, d) => shown[d] ? '(' + shown[d] + ')' : m); });
      if (b > a) P.lead = P.lead.replace(new RegExp('(^|\\D)' + a + '(\\D{1,12})' + b + '(?!\\d)', 'g'), (m, x, y) => x + news[0] + y + news[news.length - 1]);
    }
    /* IELTS: dẫn chứng nằm trong bài đọc dùng chung của nhiều phần */
    const remark = all => { if (S.texts) S.texts.forEach(T => T.paras.forEach(p => { p.h = p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (all[d] || d) + '"'); })); };
        function movePart(from, to) {
      if (locked()) return;
      if (S.parts[from].t !== S.parts[to].t) { LMS.toast(S.skill === 'Reading' ? 'Chỉ đổi chỗ trong cùng bài đọc.' : 'Chỉ đổi chỗ trong cùng Part.'); return; } const all = {};
      const stay = S.parts[cur], at = spread(S.parts.flatMap(P => P.qs), 'n'); S.parts.splice(to, 0, S.parts.splice(from, 1)[0]); let i = 0;
      S.parts.forEach(P => { const mark = {}, shown = {}; P.qs.forEach(q => { const n = at(i++); mark[q.n] = all[q.n] = n; if (!q.no) shown[q.n] = n; q.n = n; }); follow(P, mark, shown); }); remark(all); if (S.parts.some(OP.wide)) OP.seat(S);
      OP.rename(S);
      pick = null; cur = S.parts.indexOf(stay); draw(1); changed(); if (view) { view.part(cur); view.touch(true); }
    }
    function moveQ(from, to) {
      if (locked()) return;
      const P = S.parts[cur], n = spread(P.qs, 'n'), no = P.qs.every(q => q.no) ? spread(P.qs, 'no') : null, mark = {}; P.qs.splice(to, 0, P.qs.splice(from, 1)[0]);
      P.qs.forEach((q, i) => { mark[q.n] = n(i); q.n = n(i); if (no) q.no = no(i); }); follow(P, mark, {}); remark(mark); if (S.parts.some(OP.wide)) OP.seat(S); pick = null; draw(1); changed(); if (view) view.touch(true);
      const q = qbox.querySelectorAll('.sd-q')[to]; if (q) { q.scrollIntoView({ block: 'nearest' }); q.classList.add('fl'); }
    }
    /* chuột kéo ngay; cảm ứng: hold thì giữ 0,35 giây rồi kéo (để còn vuốt ngang được); bàn phím: Alt + mũi tên */
    function sortable(box, item, grip, ax, hold, move) {
      const flat = typeof ax === 'function' ? ax : () => ax;
      let d = null; const list = () => [...box.querySelectorAll(item)], tidy = () => box.querySelectorAll('.dr,.bf,.af').forEach(z => z.classList.remove('dr', 'bf', 'af'));
      const place = () => { const L = list(), o = L.filter(z => z !== d.it), at = flat() ? d.x : d.y; let k = o.findIndex(z => { const r = z.getBoundingClientRect(); return at < (flat() ? r.left + r.width / 2 : r.top + r.height / 2); }); if (k < 0) k = o.length; tidy(); d.it.classList.add('dr'); d.to = k; if (k !== d.from) { if (o[k]) o[k].classList.add('bf'); else o[o.length - 1].classList.add('af'); } };
      const begin = () => { d.on = true; box.classList.add('drag'); getSelection().removeAllRanges(); d.roll = setInterval(() => { let sc = box; while (sc && !flat() && sc !== document.documentElement && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; sc = sc || document.documentElement; const r = sc === document.documentElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect(), v = flat() ? (d.x < r.left + 40 ? -8 : d.x > r.right - 40 ? 8 : 0) : (d.y < r.top + 50 ? -12 : d.y > r.bottom - 50 ? 12 : 0); if (v) { sc[flat() ? 'scrollLeft' : 'scrollTop'] += v; place(); } }, 16); place(); };
      const end = ok => { if (!d) return; const z = d; clearTimeout(z.t); clearInterval(z.roll); d = null; box.classList.remove('drag'); tidy(); if (!z.on) return; const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); if (ok && z.to !== z.from) move(z.from, z.to); };
      box.addEventListener('pointerdown', e => { const g = e.target.closest(grip), it = g && g.closest(item); if (!it || e.button || list().length < 2) return; end(false); d = { it, from: list().indexOf(it), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; if (d.touch && hold) d.t = setTimeout(begin, 350); });
      addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; d.x = e.clientX; d.y = e.clientY; const far = Math.hypot(d.x - d.x0, d.y - d.y0); if (d.on) { e.preventDefault(); place(); } else if (d.touch && hold) { if (far > 8) end(false); } else if (far > 5) begin(); });
      addEventListener('pointerup', e => { if (d && e.pointerId === d.id) end(true); }); addEventListener('pointercancel', () => end(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); end(false); } }, true);
      box.addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, { passive: false }); box.addEventListener('contextmenu', e => { if (d && d.on) e.preventDefault(); });
      box.addEventListener('keydown', e => { const g = e.altKey && e.target.closest(grip), v = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!g || !v) return; const L = list(), i = L.indexOf(g.closest(item)), to = i + v; if (to < 0 || to >= L.length) return; e.preventDefault(); move(i, to); const n = list()[to], f = n && (n.matches(grip) ? n : n.querySelector(grip)); if (f) f.focus(); });
    }
    /* đổi chỗ hai đáp án; q trống là danh sách nối của phần */
    function swapOpt(P, q, a, b) {
      if (!OP.canSwap(P, q)) { LMS.toast(/lỗi/i.test(P.label) ? 'Câu tìm lỗi sai: A, B, C, D theo vị trí trong câu, không đổi được.' : 'Câu này không đổi chỗ đáp án được.'); return false; } if (locked()) return false;
      const r = OP.swap(P, q, a, b); if (!r) return false; const y = qbox.scrollTop; draw(1); qbox.scrollTop = y; changed(); if (view) view.touch(true); if (r === 'said') LMS.toast('Lời giải thích có nhắc A, B, C, D, pà xem lại chữ cái.'); return true;
    }
    /* kéo chữ A, B, C, D sang chỗ đáp án khác; bấm không kéo vẫn là chọn đáp án đúng; bàn phím: Alt + mũi tên */
    function swapper(box) {
      let d = null; const grip = '.sd-sw', list = o => [...o.parentElement.children].filter(z => z.matches('.sd-o')), of = o => { const r = o.closest('.sd-q'), P = S.parts[cur]; return [P, r ? P.qs[[...qbox.querySelectorAll('.sd-q')].indexOf(r)] : null]; };
      const end = ok => { const g = d; d = null; if (!g || !g.on) return; box.classList.remove('drag'); g.o.classList.remove('sd-mvo'); g.o.style.transform = ''; g.L.forEach(z => z.classList.remove('sd-to')); const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); if (ok && g.to) swapOpt(...of(g.o), g.L.indexOf(g.o), g.L.indexOf(g.to)); };
      box.addEventListener('pointerdown', e => { const g = e.target.closest(grip), o = g && g.closest('.sd-o'); if (!o || e.button) return; end(false); d = { o, L: list(o), id: e.pointerId, x: e.clientX, y: e.clientY }; });
      addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.on) { if (Math.hypot(x, y) < 6) return; d.on = true; box.classList.add('drag'); d.o.classList.add('sd-mvo'); getSelection().removeAllRanges(); } e.preventDefault(); d.o.style.transform = 'translate(' + x / zoom() + 'px,' + y / zoom() + 'px)'; d.to = d.L.find(z => { const r = z.getBoundingClientRect(); return z !== d.o && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }); d.L.forEach(z => z.classList.toggle('sd-to', z === d.to)); });
      addEventListener('pointerup', e => { if (d && e.pointerId === d.id) end(true); }); addEventListener('pointercancel', () => end(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); end(false); } }, true);
      box.addEventListener('keydown', e => { const g = e.altKey && e.target.closest(grip), v = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!g || !v) return; e.preventDefault(); const o = g.closest('.sd-o'), L = list(o), i = L.indexOf(o), [P, q] = of(o), k = q ? P.qs.indexOf(q) : -1; if (!L[i + v] || !swapOpt(P, q, i, i + v)) return; const h = k < 0 ? qbox.querySelector('.sd-bank') : qbox.querySelectorAll('.sd-q')[k], f = h && h.querySelectorAll('.sd-o>.sd-sw')[i + v]; if (f) f.focus(); });
    }
    const grab = (c, P, q) => { if (OP.canSwap(P, q)) { c.classList.add('sd-sw'); c.title += (c.title ? '. ' : '') + 'Kéo để đổi chỗ'; } };
    /* câu đang bấm trong khung thiết bị thì hiện ở khung bên cạnh: đáp án, giải thích, dẫn chứng */
    /* máy tính, một vùng (one, Bảo chốt 28/12/2026): chỉ có trang đề như học sinh thấy, sửa ngay trên đó; khung soạn vẫn vẽ nhưng ẩn, mở lại bằng thiết bị Khung soạn. Lý thuyết vẫn chia đôi. Mở sẵn theo thiết bị chọn lần trước */
    const beside = () => innerWidth >= 1024, devNow = () => { try { return localStorage.gb_sd_dev3 === 'edit' ? 'edit' : 'pc'; } catch (e) { return 'pc'; } }, one = () => onSide() && !!S && S.format !== 'ly', onSide = () => beside() && root.classList.contains('is-view'), col = () => !!o.col && beside() && !!S && S.format !== 'ly'; /* o.col: bố cục cột phần (Bộ 2), cả trang đề lẫn Khung soạn */
    matchMedia('(max-width:1023px)').addEventListener('change', e => { if (e.matches && view && view.on && root.classList.contains('is-view')) view.set('edit'); }); /* thu hẹp cửa sổ: hết chỗ chia đôi thì về Khung soạn */
    matchMedia('(min-width:1024px)').addEventListener('change', () => { if (o.col && S && S.parts.length && !root.hidden && qbox && qbox.isConnected) { colSet(); draw(1); fit(); if (view) view.widen(); } });
    /* chạm vào câu ở khung soạn thì bản học sinh tới đúng câu đó */
    /* máy tính: chỉ câu đang chọn mới mở giải thích, hình, thêm và xóa câu. Đang nhấn chuột thì chờ nhả ra mới đổi, và giữ nguyên chỗ của câu trên màn hình để không bấm trượt */
    let held = false; addEventListener('pointerdown', () => { held = true; }, true); ['click', 'pointercancel', 'dragend'].forEach(k => addEventListener(k, () => { held = false; }, true)); addEventListener('pointerup', () => setTimeout(() => { held = false; }), true);
    const keepAt = (r, f) => { const c = onSide() ? cols : qbox, y = r.getBoundingClientRect().top; f(); c.scrollTop += r.getBoundingClientRect().top - y; };
    const atQ = e => { if (e.type === 'focusin' && held) return; const r = beside() && e.target.closest('.sd-q'), P = r && S.parts[cur], q = P && P.qs[[...qbox.querySelectorAll('.sd-q')].indexOf(r)]; if (!q || q === ask) return; ask = q; keepAt(r, mine); if (onSide()) view.ask(q); };
    const mine = () => { const P = S.parts[cur]; if (!P) return; [...qbox.querySelectorAll('.sd-q')].forEach((r, i) => r.classList.toggle('now', P.qs[i] === ask)); };
    function edited(P, q, k, f) { typed = Date.now(); if (k === 'lab') { draw(1); changed(); view.touch(true); return; } if (k === 'para') { const d = pas.scrollTop; syncEv(P); pas.scrollTop = d; } saveRow(); hist.note(S, f ? null : 'khung' + k + (q ? q.n : S.parts.indexOf(P))); /* định dạng: mỗi lần bấm là một bước Hoàn tác */ steps(); head(); clearTimeout(askT); askT = setTimeout(() => { if (S && !qbox.contains(document.activeElement)) draw(1); }, 250); }
    function edit(keep) {
      const top = el('div', 'sd-top'), name = o.nameOf(row), h = el('h2'), nm = btn('sd-name', name, () => { if (innerWidth >= 1024 && !row.published_at) placeSet(!root.classList.contains('is-place')); else relocate(); }), box = el('div', 'sd-edit');
      nm.title = 'Đổi loại, chỗ'; nm.classList.toggle('is-fix', !!row.published_at);
      /* máy tính: chương trình, loại, chỗ, số nằm gọn trong bảng xổ dưới tên đề; đề trống thì mở sẵn để chọn */
      const placeSet = v => { root.classList.toggle('is-place', v); nm.setAttribute('aria-expanded', v); if (v) { strip.node.style.left = h.offsetLeft + top.offsetLeft + 'px'; seat.disconnect(); seat.observe(strip.node); } }, seat = new ResizeObserver(() => root.style.setProperty('--st', strip.node.offsetHeight + 'px')); /* --st: bảng chọn nằm trên cột trái thì danh sách phần lùi xuống chừng đó */ nameEl = nm; h.append(nm); cnt = el('span', 'tag'); stateEl = btn('tag', '', askConflict); stateEl.setAttribute('aria-live', 'polite'); if (row.id) state(now); else { state('saved'); stateEl.textContent = ''; }
      rev = btn('btn-soft sd-warn', '', showIssues); offEl = el('span', 'tag is-bad', 'Đã gỡ'); offTag();
      const was = view && view.state; if (view) view.close(); ask = null;
      view = window.GBExamPreview.create({ one, col, shared: sharedUi, init: was, part: () => cur, onEdit: edited, onSeat: q => { redraw(); view.ask(q); }, onSwap: (q, a, b) => { const P = S.parts.find(z => z.qs.includes(q)); if (P) swapOpt(P, P.bank ? null : q, a, b); }, onAsk: q => { ask = q; const i = S.parts.findIndex(P => P.qs.includes(q)); if (i !== cur && i >= 0) { cur = i; draw(); } mine(); if (one()) setTimeout(() => view && view.tools()); else if (onSide()) { const r = qbox.querySelector('.sd-q.now'); if (r) r.scrollIntoView({ block: 'nearest' }); } return i; }, tools, onAct, onVer: () => { drawPart(); if (col()) head(); }, onUi: () => { saveRow(); hist.note(S); steps(); }, onPanel: v => { root.classList.toggle('is-ui', v); if (view) view.tools(); }, doc: () => S, title: () => S.nm || o.nameOf(row), onPart: i => { cur = i; pick = null; draw(); }, onMode: (d, wide, hand) => { if (hand && beside()) try { localStorage.gb_sd_dev3 = d === 'edit' ? d : 'pc'; } catch (e) { /* trình duyệt chặn bộ nhớ */ } pick = null; root.classList.toggle('is-view', d !== 'edit'); root.classList.toggle('is-wide', wide); root.classList.toggle('is-half', d === 'pad'); root.classList.toggle('is-one', one()); colSet(); root.classList.toggle('is-tabs', !!S && S.format === 'ie'); if (S && S.parts.length && ptl && ptl.isConnected) drawPart(); if (qbox && qbox.isConnected) draw(1); fit(); } });
      pubEl = btn('btn-primary', '', publish); undoB = btn('btn-soft', 'Hoàn tác', () => step(-1)); undoB.title = 'Cmd Z'; redoB = btn('btn-soft sd-rd', 'Làm lại', () => step(1)); redoB.title = 'Cmd Shift Z'; steps();
      let swapB = null, killB = null; const upB = btn('btn-soft sd-uph', 'Tải tài liệu lên', () => start(false, true)); idBtn = () => { upB.hidden = !!row.id; if (swapB) swapB.textContent = row.id ? 'Đổi file' : 'Tải tài liệu lên'; if (killB) killB.hidden = !row.id; }; const back = btn('btn-soft', '', () => o.go(null)), more = el('span', 'sd-mp'), moreB = btn('btn-soft sd-mb', 'Khác', () => moreSet(!more.classList.contains('is-on'))), moreSet = v => { more.classList.toggle('is-on', v); moreB.setAttribute('aria-expanded', v); if (!v) more.querySelectorAll('.sd-tp').forEach(x => x.shut()); if (v) more.style.left = Math.max(0, Math.min(moreB.offsetLeft, top.clientWidth - more.offsetWidth)) + 'px'; }; /* điện thoại: nút ít dùng nằm trong Khác, máy tính vẫn hiện thẳng trên hàng */
      const bk = el('span'); bk.append(el('span', '', '‹'), el('span', 'sd-bt', ' Học liệu')); back.append(bk); back.setAttribute('aria-label', 'Về Học liệu'); moreB.setAttribute('aria-expanded', 'false'); cnt2 = el('p');
      top.addEventListener('keydown', e => { if (e.key === 'Escape' && more.classList.contains('is-on')) { moreSet(false); moreB.focus(); } }); root.onkeydown = e => { if (e.key === 'Escape' && root.classList.contains('is-place')) { placeSet(false); nm.focus(); } }; more.addEventListener('click', e => { if (e.target.closest('button')) moreSet(false); });
      if (moreOff) { document.removeEventListener('pointerdown', moreOff); removeEventListener('blur', moreOff); } moreOff = e => { if (e.type === 'blur') { if (document.activeElement && document.activeElement.tagName === 'IFRAME') { moreSet(false); placeSet(false); } return; } /* bấm vào trang đề cũng đóng */ if (!strip.node.contains(e.target) && !nm.contains(e.target)) placeSet(false); if (!more.contains(e.target) && !moreB.contains(e.target)) moreSet(false); }; document.addEventListener('pointerdown', moreOff); addEventListener('blur', moreOff);
      more.append(cnt2, btn('btn-soft', 'Tải Word', () => word(row, S)), tpl(), ...S.format === 'ly' || S.format === 'ie' && S.skill === 'Speaking' ? [] : [btn('btn-soft sd-kh', 'Khung soạn', () => view.pick('edit'))], ...S.format === 'ie' || S.format === 'ly' ? [] : [btn('btn-soft', 'Tạo giọng đọc', () => allSay()), btn('btn-soft', 'Bổ sung từ file', () => { if (OP.empty(S)) start(!!row.id, !row.id); else start('add'); })], ...row.published_at ? [btn('btn-soft', 'Cài đặt', settings)] : [swapB = btn('btn-soft sd-chg', 'Đổi file', () => start(!!row.id, !row.id)),
        killB = btn('btn-soft', 'Xóa nháp', async () => { if (!await LMS.confirm('Xóa nháp ' + name + '? Mọi chỗ đã sửa sẽ mất, không lấy lại được.')) return; try { const id = row.id, A = S.keep ? [] : [...(S.audio || []), ...X.holders(S).flatMap(h => list(h.pic))].map(f => f.src.split('/audio/')[1] || '').filter(p => p.startsWith('soan/' + id + '/')); await store.remove(id); if (A.length) o.client.storage.from('audio').remove(A); o.go(null); } catch (e) { LMS.toast(err(e)); } })]); top.append(back, h, cnt, offEl, stateEl, el('span', 'sp'), upB, rev, undoB, redoB, moreB, more, pubEl); idBtn(); pubState();
      tabs = el('div', 'kho-sub'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Các phần'); cols = el('div', 'sd-cols'); pas = el('div', 'sd-card sd-pane'); qbox = el('div', 'sd-card sd-pane'); pas.id = 'sd-pas'; qbox.id = 'sd-qs';
      ptl = el('div', 'sd-ptl'); cols.append(pas, qbox); box.append(tabs, ptl, cols); ocAt = null; ocBar = ocMake(); ocBar.hidden = true; box.prepend(ocBar); const work = el('div', 'sd-work'); work.append(view.bar, box, view.panel, view.node); if (row.id) strip = placeBar(); const hd = el('div', 'sd-hd'); hd.append(top, strip.node); root.replaceChildren(hd, work); root.classList.add('is-edit'); root.classList.toggle('is-ly', S.format === 'ly'); colSet(); draw(keep); fit(); dupSoon(true); placeSet(!row.id && (first || root.classList.contains('is-place'))); first = false;
      sortable(tabs, '[role=tab]', '[role=tab]', () => !col(), true, movePart); let hit = null; tabs.addEventListener('click', e => { const t = e.target.closest('[role=tab]'), z = hit; hit = null; if (e.detail === 2 && z && e.timeStamp - z.t < 600 && canName()) { e.stopPropagation(); e.preventDefault(); nameIt(z.i); } else if (t && e.detail === 1) hit = { i: [...tabs.querySelectorAll('[role=tab]')].indexOf(t), t: e.timeStamp }; }, true); /* bấm đúp để đổi tên: lần bấm đầu đã vẽ lại, đẩy hàng đi chỗ khác, nên nhớ hàng của lần đầu chứ không xem dưới chuột là gì */ sortable(qbox, '.sd-q', '.sd-n.mv', false, false, moveQ); swapper(qbox); qbox.addEventListener('focusin', atQ); qbox.addEventListener('click', atQ);
      const dev = was ? was.dev : beside() && !(S.format === 'ie' && S.skill === 'Speaking') ? S.format === 'ly' ? 'phone' : devNow() : 'edit'; if (dev !== 'edit') view.set(dev);
    }
    /* cột phần: thanh thiết bị lên thanh đen, hàng của phần nằm ngay dưới tên phần đang mở ở cột trái */
    function colSet() {
      const v = col(); root.classList.toggle('is-col', v); document.documentElement.classList.toggle('sd-col', v); if (!view || !undoB || !root.querySelector('.sd-work')) return;
      const top = root.querySelector('.sd-top'), work = root.querySelector('.sd-work'); if (v && view.bar.parentNode !== top) top.insertBefore(view.bar, undoB); else if (!v && view.bar.parentNode !== work) { work.prepend(view.bar); tabs.after(ptl); }
      const out = v && !one(), box = tabs.parentNode; if (out && cols.parentNode !== work) work.append(cols); else if (!out && cols.parentNode === work) box.append(cols); /* Khung soạn: phần soạn nằm ở chỗ của trang đề */
    }
    function ed(cls, h, set, ph) {
      const e = el('div', cls); e.contentEditable = 'true'; e.spellcheck = false; e.innerHTML = clean(h); e.dataset.fm = /sd-ttl|sd-lead/.test(cls) ? '1' : '0'; e.dataset.ph = ph; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', ph);
      e.addEventListener('input', () => { if (!e.textContent.trim() && !e.querySelector('br + *')) e.innerHTML = ''; set(clean(e.innerHTML).replace(/&nbsp;/g, ' ')); changed(e); });
      e.addEventListener('paste', v => { v.preventDefault(); document.execCommand('insertText', false, v.clipboardData.getData('text/plain')); });
      e.addEventListener('drop', v => v.preventDefault()); return e;
    }
    /* ---- chữ nhận từ hình chưa chắc: tô cam bằng CSS Highlight nên không đụng vào chữ của đề; sửa chữ đó hoặc bấm Đúng rồi là hết ---- */
    const canHl = window.CSS && CSS.highlights && window.Highlight; let ocBar = null, ocAt = null, ocT = 0;
    const left = P => list(S.ocr).filter(x => { const T = wordsOf(S, P); return T.some(t => OC.find(t, x).length); });
    const spots = () => { const out = []; [...pas.querySelectorAll('[contenteditable]'), ...qbox.querySelectorAll('[contenteditable]')].forEach(e => { if (e.closest('[hidden]')) return; const N = []; let t = ''; const w = document.createTreeWalker(e, 5); for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) { N.push([n, t.length]); t += n.data; } else if (n.nodeName === 'BR') t += ' '; } t = t.replace(/\s/g, ' '); if (t.trim()) S.ocr.forEach(x => OC.find(t, x).forEach(([a, b]) => { const f = (i, end) => { for (let k = N.length - 1; k >= 0; k--) if (end ? N[k][1] < i : N[k][1] <= i) return [N[k][0], Math.min(i - N[k][1], N[k][0].data.length)]; return [N[0][0], 0]; }, r = document.createRange(); r.setStart(...f(a)); r.setEnd(...f(b, 1)); out.push({ x, r, e }); })); }); return out; };
    function ocPaint() {
      if (!S || !ocBar) return; const some = list(S.ocr).length && qbox.isConnected, L = some ? spots() : [], n = some ? new Set(S.parts.flatMap(left)).size : 0; if (canHl) { CSS.highlights.set('sd-oc', new Highlight(...L.map(z => z.r))); const on = L.find(z => same3(z.x, ocAt)); if (on) CSS.highlights.set('sd-on', new Highlight(on.r)); else CSS.highlights.delete('sd-on'); }
      ocBar.hidden = !n; if (!n) return; const pic = ocAt && cutOf(ocAt), i = ocBar.querySelector('img'); ocBar.querySelector('b').textContent = 'Còn ' + n + ' chữ cam cần dò'; i.hidden = !pic; if (pic) i.src = pic; ocBar.querySelector('.is-ok').hidden = !ocAt;
    }
    const same3 = (a, b) => !!a && !!b && a.join('|') === b.join('|'); const ocSoon = () => { clearTimeout(ocT); ocT = setTimeout(ocPaint, 120); };
    function ocNext() {
      if (view && root.classList.contains('is-view') && (!onSide() || one())) view.set('edit'); let L = spots(), k = L.findIndex(z => same3(z.x, ocAt)) + 1; if (k >= L.length) { for (let j = 1; j <= S.parts.length; j++) { const i = (cur + j) % S.parts.length; if (left(S.parts[i]).length) { cur = i; pick = null; draw(); if (view) view.part(i); break; } } L = spots(); k = 0; }
      const z = L[k]; if (!z) return; ocAt = z.x; const q = z.e.closest('.sd-q'); if (q) { const P = S.parts[cur], k = P.qs[[...qbox.querySelectorAll('.sd-q')].indexOf(q)]; if (k && k !== ask) { ask = k; mine(); } } (q || z.e).scrollIntoView({ block: 'nearest' }); z.e.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(z.r); z.r.startContainer.parentElement.scrollIntoView({ block: 'nearest' }); ocPaint();
    }
    const ocDrop = f => { S.ocr = list(S.ocr).filter(f); if (!S.ocr.length) delete S.ocr; changed(); ocPaint(); };
    function ocMake() {
      const b = el('div', 'sd-ocb'), i = el('img'), ok = btn('btn-soft sd-mini is-ok', 'Đúng rồi', () => { const x = ocAt, L = spots(), k = L.findIndex(z => z.x === x), nx = L.slice(k + 1).find(z => z.x !== x); ocAt = null; ocDrop(z => z !== x); if (nx) { const M = spots(), j = M.findIndex(z => z.x === nx.x); ocAt = j > 0 ? M[j - 1].x : null; } if (S.ocr) ocNext(); }); i.alt = 'Chữ trong hình gốc'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Chữ nhận từ hình cần dò'); i.hidden = true;
      b.append(el('b', ''), btn('btn-primary sd-mini', 'Chỗ kế', ocNext), ok, i, el('span', 'sp'), btn('sd-lk', 'Bỏ hết cam', async () => { if (await LMS.confirm('Bỏ hết chữ cam? Chữ trong đề vẫn giữ nguyên.', { ok: 'Bỏ hết' })) { ocAt = null; ocDrop(() => false); } })); return b;
    }
    function head() { ocSoon();
      const L = issues(), qs = S.parts.flatMap(P => P.qs); cnt.textContent = !qs.length ? S.parts.length + (S.format === 'ly' ? ' mục' : ' phần') : qs.length + ' câu, ' + qs.filter(q => q.key || q.ans.trim()).length + ' đáp án'; cnt2.textContent = cnt.textContent; rev.hidden = !L.length || !row.id; rev.textContent = L.length + ' chỗ nên xem';
      tabs.replaceChildren(...S.parts.map((P, i) => { const b = btn('', OP.nameOf(P), () => { pick = null; cur = i; draw(); if (view) view.part(i); }), n = L.filter(x => x.part === i).length; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === cur); if (S.parts.some((Z, k) => k !== i && Z.t === P.t)) { b.title = 'Kéo để đổi vị trí'; b.classList.add('mv'); } if (canName()) b.title += (b.title ? '. ' : '') + 'Bấm đúp để đổi tên'; if (n && row.id) b.append(el('i', '', n)); return b; }));
      if (col()) { side(L); return; } const on = tabs.children[cur]; if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
    }
    /* đổi tên phần ngay trên hàng của nó: Enter là xong, Esc là thôi, xóa trống thì về tên tự đặt. IELTS gọi theo số câu nên không đổi */
    const canName = () => !!S && !/^(?:ie|ly)$/.test(S.format);
    const dub = (P, v) => { v = v.replace(/\s+/g, ' ').trim().slice(0, 40); if (v === OP.nameOf(P)) return; if (!v || v === P.label) delete P.nm; else P.nm = v; draw(1); changed(); if (view) view.touch(true); };
    function nameIt(i) {
      const P = S.parts[i], t = tabs.querySelectorAll('[role=tab]')[i]; if (!P || !t || !canName()) return; const n = el('input', 'sd-rn'); n.value = OP.nameOf(P); n.placeholder = P.label; n.maxLength = 40; n.spellcheck = false; n.setAttribute('aria-label', 'Tên phần'); let done = false;
      const end = ok => { if (done) return; done = true; const v = n.value.replace(/\s+/g, ' ').trim(); n.replaceWith(t); if (ok) dub(P, v); };
      n.addEventListener('keydown', e => { e.stopPropagation(); if (!e.isComposing && /^(?:Enter|Escape)$/.test(e.key)) { e.preventDefault(); end(e.key === 'Enter'); } }); n.addEventListener('blur', () => end(true)); t.replaceWith(n); n.focus(); n.select();
    }
    function side(L) {
      const box = tabs.parentNode, ie = S.format === 'ie', one1 = LS.shared(S) && inLy(), T = [...tabs.children], y = box.scrollTop, name = S.skill === 'Reading' ? 'Passage ' : 'Part ', lyN = one1 ? LS.home(S, cur) : cur; let t = null;
      T.forEach((b, i) => {
        const P = S.parts[i], n = P.qs.length, lack = P.qs.filter(q => !X.free(P) && !q.key && !q.ans.trim()).length, a = n ? numOf(P.qs[0]) : 0, z = n ? P.qs[n - 1] : null, last = z ? +numOf(z) + (OP.wide(P) ? OP.width(P, z) - 1 : 0) : 0, x = L.filter(k => k.part === i).length;
        /* đang ở Lý thuyết: mỗi bài đọc, Part một hàng; TN THPT, V-ACT cả đề một hàng */
        if (one1) { b.classList.remove('mv'); b.hidden = LS.home(S, i) !== i; b.setAttribute('aria-selected', i === lyN); b.title = ''; b.replaceChildren(el('b', '', LS.nameAt(S, i)), el('span', '', list(P.ly).some(s => s.ai) ? 'chưa xem' : '')); return; }
        const grp = ie && P.t != null, no = n ? 'Câu ' + a + (last > a ? '–' + last : '') : ''; b.replaceChildren(el('b', '', grp ? no || P.label : OP.nameOf(P)), el('span', '', grp ? OP.ieForm(S, P) : OP.nameOf(P).length > 18 ? '' : no)); if (lack && lack < n || lack && P.qs.some(q => plain(q.stem).trim() || q.opts.some(k => plain(k).trim()))) b.append(el('i', '', 'Thiếu ' + lack)); else if (x && row.id && !lack) b.append(el('i', '', x + ' chỗ xem'));
        b.title = (grp ? P.label : OP.nameOf(P) + (no ? ', ' + no.toLowerCase() : '')) + (b.title ? '. ' + b.title : ''); if (grp && P.t !== t) { t = P.t; const h = el('p', 'sd-sg', name + (t + 1)); h.setAttribute('role', 'presentation'); b.before(h); }
      });
      if (T[lyN]) T[lyN].after(ptl); if (!prose() && !one1) tabs.append(btn('btn-soft sd-plus', 'Thêm phần', morePart)); box.scrollTop = y; if (T[cur] && T[cur] !== sideAt) { sideAt = T[cur]; const r = ptl.getBoundingClientRect(), w = box.getBoundingClientRect(); if (r.bottom > w.bottom) box.scrollTop += Math.min(r.bottom - w.bottom, T[cur].getBoundingClientRect().top - w.top); else if (T[cur].getBoundingClientRect().top < w.top) box.scrollTop += T[cur].getBoundingClientRect().top - w.top; }
    }
    let sideAt = null;
    function draw(keep) {
      const y = [pas.scrollTop, qbox.scrollTop, cols.scrollTop]; bar.hidden = true; if (!S.parts[cur]) { cur = 0; if (!S.parts.length) { pas.hidden = true; cols.classList.add('one'); qbox.hidden = false; const ly = S.format === 'ly', p = el('p', 'sd-none', ly ? 'Bài chưa có mục nào. ' : 'Đề chưa có phần nào. '); if (ly) p.append(btn('btn-soft sd-mini', 'Thêm mục', moreLy)); if (!prose()) p.append(btn('btn-soft sd-mini', 'Thêm phần', morePart)); qbox.replaceChildren(p); ptl.replaceChildren(...S.format === 'ly' || prose() ? [] : [btn('btn-soft sd-mini', 'Thêm phần', morePart)]); head(); return; } }
      drawPas(); drawQs(); drawPart(); head(); if (popF) popF(); [pas.scrollTop, qbox.scrollTop, cols.scrollTop] = keep ? y : [0, 0, 0];
    }
    /* bài đọc của phần: IELTS Reading dùng chung cho nhiều phần, còn lại nằm ngay trong phần */
    const passage = P => S.texts && S.texts[P.t] || P, prose = () => S.format === 'ly' || S.format === 'ie' && /Writing|Speaking/.test(S.skill);
    const dropPart = P => btn('btn-soft sd-mini', 'Xóa phần', async () => { if (locked()) return; if (!await LMS.confirm('Xóa ' + (S.format === 'ly' ? 'mục ' : 'phần ') + OP.nameOf(P) + (P.qs.length ? '? Mất ' + P.qs.length + ' câu trong phần này.' : '?'))) return; { const z = list(P.ly).length && LS.mate(S, P); if (z) z.ly = [...P.ly, ...list(z.ly)]; } /* lý thuyết của bài đọc còn nhóm câu khác, của cả đề TN THPT, V-ACT thì giữ lại */ S.parts.splice(S.parts.indexOf(P), 1); OP.rename(S); pick = null; cur = Math.max(0, Math.min(cur, S.parts.length - 1)); draw(); changed(); if (view) { view.part(cur); view.touch(true); } });
    /* ---- thêm phần, thêm và xóa câu (exam-ops.js) ---- */
    /* phần Ngữ âm: loa đọc từng từ, mặc định có; từ máy đọc sai thì ghi phiên âm (exam-say.js) */
    const SAY = window.GBExamSay, hearW = async (P, w, b) => { const p = (P.say || {})[w] || ''; if (b) b.disabled = true; const m = await SAY.make(o.client, { [w]: p }); if (b) b.disabled = false; if (!m[w]) LMS.toast('Chưa tạo được giọng đọc cho “' + w + '”, đang nghe giọng của máy.'); SAY.play(w, m[w]); };
    /* tạo hết giọng đọc của cả bài một lần: từ ở phần Ngữ âm, bảng từ vựng ở Lý thuyết, câu của phần nghe chép, thu âm. File lưu trên máy chủ nên lần sau bấm là nghe ngay, Đăng cũng không phải chờ */
    /* ly: chỉ các từ ở Lý thuyết, mọi chương trình kể cả IELTS */
    async function allSay(b, ly) {
      if (!ly && S.format === 'ie' || S.format === 'ly') { LMS.toast('Bài này không có giọng đọc để tạo.'); return; } const M = ly ? [] : S.parts.filter(P => SAY.on(P)).map(P => SAY.words(P)), L = LS.words(LS.pack(S.parts)), T = ly ? [] : S.parts.filter(P => OPEN(P) && !P.au).flatMap(P => P.qs.map(q => X.said(P, q))).filter(Boolean); if (L.length) M.push(Object.fromEntries(L.map(w => [w, '']))); const n = new Set(M.flatMap(m => Object.keys(m).map(w => w + '|' + m[w]))).size + new Set(T).size;
      if (!n) { LMS.toast('Chưa có từ hay câu nào cần giọng đọc.'); return; } if (T.length && !await needId()) return; const t0 = b && b.textContent, my = row; if (b) { b.disabled = true; b.textContent = 'Đang tạo ' + n; } LMS.toast('Đang tạo ' + n + ' giọng đọc…'); let miss = 0;
      for (const m of M) { const r = await SAY.make(o.client, m); miss += Object.keys(m).filter(w => !r[w]).length; } if (T.length && row === my) { const r = await SAY.lines(o.client, my.id, T); miss += [...new Set(T)].filter(t => !r[t]).length; }
      if (b) { b.disabled = false; b.textContent = t0; } LMS.toast(miss ? 'Còn ' + miss + ' giọng chưa tạo được, bấm lại lần nữa.' : 'Đã có đủ ' + n + ' giọng đọc, bấm loa là nghe ngay.');
    }
    function sayBox(P) {
      const b = el('div', 'sd-say'), l = el('div', 'sd-sayl'), s = el('select'), top = el('label', 'sd-opt'), W = Object.keys(SAY.words(P)); s.append(new Option('Có', ''), new Option('Không', '1')); s.value = P.mute ? '1' : ''; top.append(el('b', '', 'Loa cạnh đáp án'), s);
      s.onchange = () => { if (s.value) P.mute = true; else delete P.mute; l.hidden = !!P.mute; changed(s); redraw(); }; l.hidden = !!P.mute;
      W.forEach(w => { const r = el('div', 'sd-sayr'), i = el('input'), h = btn('sd-lk', 'Nghe', () => hearW(P, w, h)); i.value = (P.say || {})[w] || ''; i.placeholder = 'Phiên âm'; i.setAttribute('aria-label', 'Phiên âm của ' + w); i.spellcheck = false; i.autocapitalize = 'off'; h.setAttribute('aria-label', 'Nghe ' + w);
        i.onchange = () => { const v = SAY.ipa(i.value); if (!SAY.isIpa(v)) { LMS.toast('Phiên âm của “' + w + '” có ký tự lạ.'); i.value = (P.say || {})[w] || ''; return; } i.value = v; const m = { ...P.say }; if (v) m[w] = v; else delete m[w]; if (Object.keys(m).length) P.say = m; else delete P.say; changed(i); }; r.append(el('b', '', w), i, h); l.append(r); });
      if (!W.length) l.append(el('p', 'sd-none', 'Chưa có từ nào. Mỗi đáp án là một từ thì mới có loa.')); b.append(top, l); const mk = btn('btn-soft', 'Tạo hết giọng đọc', () => allSay(mk)); win('Loa phần ' + P.label, b, [mk, closer('Xong')]);
    }
    /* nghe chép chính tả, dịch, nghe và thu âm (exam-open.js): dán cả đoạn, trang chia câu; có file audio thì máy chép ra chữ (Edge Function exam-voice) */
    const OPEN = P => S.format !== 'ie' && /^(?:Nghe chép chính tả|Dịch |Nghe và thu âm)/.test(P.form || '') ? X.openOf(P) : '';
    const lineOf = async (P, q) => {
      const t = X.said(P, q); if (!t) { LMS.toast('Gõ câu cho máy đọc trước.'); return ''; } if (!await needId()) return ''; const told = setTimeout(() => LMS.toast('Đang tạo giọng đọc…'), 400);
      const u = (await SAY.lines(o.client, row.id, [t]))[t]; clearTimeout(told); if (!u) LMS.toast('Chưa tạo được giọng đọc. Kiểm tra mạng rồi thử lại.'); return u || '';
    };
    const cutLines = t => { const L = t.replace(/\r/g, '').split(/\n+/).map(x => x.trim()).filter(Boolean); if (L.length > 1) return L; return (L[0] || '').replace(/([.!?]+["”’')]*)\s+(?=["“‘'(]?[\p{Lu}\d])/gu, (m, a, i, all) => /\b(?:Mr|Mrs|Ms|Dr|St|vs|etc)\.$/i.test(all.slice(0, i + a.length)) ? m : a + '\n').split('\n').map(x => x.trim()).filter(Boolean); };
    /* chép chữ từ audio của phần (hàm exam-voice, ElevenLabs), tới chỗ bắt đầu của phần sau */
    async function heard(P) {
      const a = (S.audio || [])[P.au[0]], path = decodeURIComponent((/\/audio\/(soan\/[^?#]+)/.exec(a.src) || [])[1] || ''), next = units().map(u => u[0].au).filter(z => z && z[0] === P.au[0] && z[1] > (P.au[1] || 0)).map(z => z[1]).sort((x, y) => x - y)[0];
      try { const z = await o.client.functions.invoke('exam-voice', { body: { listen: path, from: P.au[1] || 0, ...(next ? { to: next } : {}) } }); return z.error ? {} : z.data || {}; } catch (e) { return {}; /* mất mạng */ }
    }
    const heardSay = r => r.state === 'perm' ? 'Khóa ElevenLabs chưa bật quyền Speech to Text' : r.state === 'quota' ? 'ElevenLabs đã hết credit' : r.state === 'ok' ? r.text ? 'Đã chép xong, nghe lại audio để soát' : 'Không nghe được lời nào trong audio' : 'Chưa chép được, thử lại sau';
    function scriptBox() {
      const P = S.parts[cur], op = OPEN(P), ly = op === 'text', f = el('div', 'sd-new'), ta = el('textarea', 'sd-ta'), tb = el('textarea', 'sd-ta'), say = el('p', 'sd-none'), a = P.au && (S.audio || [])[P.au[0]], split = t => ly ? t.split(/\n\s*\n/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean) : cutLines(t).map(x => x.replace(/^\s*\d+[.)]\s+/, '')); say.setAttribute('aria-live', 'polite');
      const names = op === 'dict' ? ['Script', 'Dán script, mỗi dòng một câu hoặc cả đoạn'] : op === 'voice' ? ['Câu hỏi', 'Dán câu hỏi, mỗi dòng một câu'] : ['Đoạn cần dịch', 'Dán đoạn cần dịch, cách một dòng trống là sang đoạn mới']; ta.rows = 6; ta.placeholder = names[1]; ta.setAttribute('aria-label', names[0]); ta.spellcheck = false;
      const had = P.qs.map(q => op === 'dict' ? q.ans : plain(q.stem.replace(/<br\s*\/?>/g, ' '))); if (had.some(Boolean)) ta.value = had.filter(Boolean).join(ly ? '\n\n' : '\n'); f.append(ta);
      if (ly) { tb.rows = 6; tb.placeholder = 'Dán bản dịch mẫu để đối chiếu, để trống được'; tb.setAttribute('aria-label', 'Bản dịch mẫu'); tb.value = P.qs.some(q => q.ans.trim()) ? P.qs.map(q => q.ans).join('\n\n') : ''; f.append(tb); }
      const ok = btn('btn-primary', 'Dùng', async () => {
        const L = split(ta.value), M = ly ? split(tb.value) : [], was = P.qs.length; if (row.used && L.length !== was) { LMS.toast('Đã có em nộp bài, không đổi số câu được.'); return; }
        while (P.qs.length < L.length) OP.addQ(S, P, P.qs.length, true); while (P.qs.length > L.length) OP.dropQ(S, P, P.qs[P.qs.length - 1]);
        const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); P.qs.forEach((q, i) => { q.note = ''; if (op === 'dict') q.ans = L[i]; else q.stem = esc(L[i]); if (ly) q.ans = M[i] || ''; }); closeWin(); draw(1); changed(); if (view) view.touch(true); LMS.toast('Đã chia thành ' + L.length + (ly ? ' đoạn.' : ' câu.'));
      });
      const show = () => { const n = split(ta.value).length, m = ly ? split(tb.value).length : 0; say.textContent = !n ? '' : ly && m && m !== n ? n + ' đoạn, bản mẫu ' + m + ' đoạn, xem lại chỗ xuống dòng' : n + (ly ? ' đoạn' : ' câu'); say.classList.toggle('is-bad', !!(ly && m && m !== n)); ok.disabled = !n || n > 60; }; ta.oninput = tb.oninput = show; show();
      if (!ly && a) { const b = btn('sd-lk', 'Chép chữ từ audio', async () => {
        b.disabled = true; b.textContent = 'Đang nghe và chép…'; const r = await heard(P);
        if (!b.isConnected) return; b.disabled = false; b.textContent = 'Chép chữ từ audio'; if (r.state === 'ok' && r.text) { ta.value = cutLines(r.text).join('\n'); show(); say.textContent += ', nghe lại audio để soát'; } else { say.textContent = heardSay(r); say.classList.add('is-bad'); }
      }); f.insertBefore(b, ta); }
      f.append(say); win(names[0] + ' phần ' + P.label, f, [closer('Hủy'), ok]); ta.focus();
    }
    /* ô Số câu của phần: gõ số nhỏ hơn thì bỏ bớt câu từ cuối lên, lớn hơn thì giữ nguyên */
    function maxBox(P) {
      const l = el('label', 'sd-max'), n = el('input'), now = OP.sizeOf(S, P); n.inputMode = 'numeric'; n.maxLength = 3; n.value = now; n.onfocus = () => n.select(); n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
      n.onchange = () => { const v = /^\s*\d+\s*$/.test(n.value) ? +n.value : 0; n.value = now; if (!v || v >= now || locked()) return; const k = OP.trim(S, P, v); if (!k) return; if (!P.qs.includes(ask)) ask = null; pick = null; redraw(); LMS.toast('Đã bỏ ' + k + ' câu cuối. Bấm Hoàn tác để lấy lại.'); };
      l.append(el('b', '', 'Số câu:'), n); return l;
    }
    const partActs = P => { const w = el('span', 'sd-ka'); if (!prose() && P.qs.length && !P.multi) w.append(maxBox(P)); if (canName()) w.append(btn('btn-soft sd-mini', 'Đổi tên', () => setTimeout(() => nameIt(S.parts.indexOf(P))))); /* đợi ô xổ đóng xong mới mở ô gõ */ if (!prose()) { if (S.parts.some(z => z.qs.length)) w.append(btn('btn-soft sd-mini', 'Nhập đáp án', typeKeys)); if (S.format !== 'ie' && OP.contOf(P) === 'Ngữ âm') w.append(btn('btn-soft sd-mini', 'Loa', () => sayBox(P))); if (OPEN(P)) w.append(btn('btn-soft sd-mini', 'Nhập script', scriptBox)); if (S.format !== 'ie' && (P.words || OP.canWords(S, P))) w.append(btn('btn-soft sd-mini', P.words ? 'Bỏ khung từ' : 'Khung từ', () => { if (P.words) { delete P.words; } else if (!OP.takeWords(S, P)) P.words = ['', '', ''].map(() => ['', '']); redraw(); })); if (P.sheet && P.sheet.some(r => r.c)) w.append(btn('btn-soft sd-mini', 'Bảng', () => pop('Bảng', () => [sheetBox(P)]))); if (S.format === 'gs') w.append(btn('btn-soft sd-mini', 'Chuyển bài', () => moveOut())); w.append(btn('btn-soft sd-mini', 'Thêm phần', morePart)); } w.append(dropPart(P)); return w; };
    function fillSel(s, L, v) { s.replaceChildren(...L.map(x => new Option(x, x))); if (L.includes(v)) s.value = v; }
    function morePart() {
      if (locked()) return; const f = el('div', 'sd-f'), row1 = (t, x) => { const l = el('label', 'sd-fc'); l.append(el('b', '', t), x); f.append(l); return l; }, k = el('select'), n = el('input'), t = el('select'), P = S.parts[cur], ie = S.format === 'ie';
      const own = /^(?:tn|va|to)$/.test(S.format), to = toeic(), ex = S.format === 'gs' && OP.EXAM[famAt(row.program)], item = x => Array.isArray(x) ? new Option(x[1], x[0]) : new Option(x, x), two = (L, all) => { const has = L.map(x => [].concat(x)[0]), g = el('optgroup'), M = all.filter(x => !has.includes(x)); g.label = 'Dạng khác'; g.append(...M.map(item)); k.replaceChildren(...L.map(item), ...M.length ? [g] : []); k.value = has[0]; }; const fillK = () => { if (to && t.value !== LT) fillSel(k, OP.TOEIC[t.value]); else two(to ? OP.fit('Ngữ pháp') : OP.fit(t.value), OP.FORMS); };
      n.inputMode = 'numeric'; n.maxLength = 2; n.value = 5; if (ie) fillSel(k, OP.ieForms(S)); else if (own) two(OP.kinds(S).slice(0, 4), OP.kinds(S)); else if (ex) two(ex, OP.FORMS); else { fillSel(t, to ? [...Object.keys(OP.TOEIC), LT] : OP.CONT, P && (to && !TOE.includes(OP.formOf(P)) ? LT : OP.contOf(P))); fillK(); row1(to ? 'Kỹ năng:' : 'Nội dung:', t).classList.add('is-prog'); t.onchange = () => { fillK(); see(); }; } const kl = row1('Dạng bài:', k); kl.classList.add('is-prog'); const nl = row1('Số câu:', n);
      const see = () => { nl.hidden = k.value === 'Kiến thức'; kl.firstChild.textContent = to && t.value !== LT ? 'Phần:' : 'Dạng bài:'; }; k.onchange = () => { const v = k.value, d = own || ie || to || ex || OP.fit(t.value).includes(v) ? '' : OP.CONT.find(c => c !== 'Tổng hợp' && OP.fit(c).includes(v)); /* chọn ở Dạng khác thì Nội dung về mục có dạng đó, tên phần mới đúng */ if (d) { t.value = d; fillK(); k.value = v; } if (v === 'Viết đoạn' || /^Dịch /.test(v)) n.value = 1; see(); }; see();
      win(P ? 'Thêm phần sau ' + P.label : 'Thêm phần', f, [closer('Hủy'), btn('btn-primary', 'Thêm', () => {
        const v = parseInt(n.value, 10); if (!(v > 0 && v <= 60) && !nl.hidden) { n.focus(); return; } closeWin(); const at = P ? cur : -1; if (ie) { const N = OP.addPart(S, at, { kind: OP.ieKind(k.value), n: v }); if (!IE.KINDS.includes(k.value)) N.form = k.value; if (k.value === OP.IWORDS) OP.ieWords(S, N); } else if (own) OP.addPart(S, at, { kind: k.value, n: v || 0, text: /^(?:Dạng của từ|Viết câu)$/.test(k.value) }); else if (ex) { const N = OP.addForm(S, at, { nd: 'Tổng hợp', form: k.value, n: v || 0 }); if (k.value === 'Đọc điền từ') { N.kind = 'Điền từ'; OP.rename(S); } } else OP.addForm(S, at, { nd: to ? t.value === LT ? 'Ngữ pháp' : '' : t.value, form: k.value, n: v || 0 }); cur = P ? cur + 1 : 0; pick = null; draw(); changed(); if (view) { view.part(cur); view.touch(true); }
        if (ie && P) return; const z = pas.hidden ? qbox.querySelector('.sd-lead') : pas.querySelector('.sd-p [contenteditable]'); if (z) z.focus();
      })]);
    }
    /* ---- nhập đáp án nhanh: dán cả dãy, xem trước rồi mới điền ---- */
    function typeKeys() {
      const f = el('div', 'sd-new'), ta = el('textarea', 'sd-ta'), P = S.parts[cur], see = el('div', 'sd-kp'), say = el('p', 'sd-none'), k = el('select'), l = el('label', 'sd-fc'), all = S.parts.length > 1, ok = btn('btn-primary', 'Điền', () => { OP.giveKeys(R.rows); if (S.parts.some(OP.wide)) OP.seat(S); const n = R.rows.filter(r => r.bad == null).length; const nb = R.rows.length - n; closeWin(); draw(1); changed(); if (view) view.touch(true); LMS.toast('Đã điền ' + n + ' đáp án' + (nb ? ', ' + nb + ' câu tô đỏ cần xem lại' : '') + '. Bấm Hoàn tác để lấy lại.'); }); let R = { rows: [] };
      ta.rows = 5; ta.placeholder = '1B 2C 3A hoặc BCADB'; ta.setAttribute('aria-label', 'Đáp án'); ta.spellcheck = false; say.setAttribute('aria-live', 'polite'); k.append(new Option('Phần ' + OP.nameOf(P), '')); if (all) k.append(new Option('Cả đề', '1')); l.append(el('b', '', 'Điền cho:'), k); l.hidden = !all; if (!P.qs.length && all) k.value = '1';
      const show = () => {
        R = OP.readKeys(k.value ? S.parts : [P], ta.value); const good = R.rows.filter(r => r.bad == null), bad = R.rows.length - good.length; see.replaceChildren(...R.rows.map(r => { const was = r.q.key || r.q.ans, now = r.key || r.ans, c = el('span', r.bad != null ? 'is-bad' : was && was !== now ? 'is-new' : ''); c.append(el('b', '', numOf(r.q)), ' ' + (r.bad != null ? (r.bad || '?') + ' ✕' : was && was !== now ? was + ' → ' + now : now)); return c; }));
        say.textContent = !ta.value.trim() ? 'Câu điền thì ghi số: 5. kindness' : [bad ? bad + ' đáp án không khớp, điền xong sẽ tô đỏ câu đó' : '', R.extra.length ? 'thừa ' + R.extra.length + ' đáp án' : '', R.none.length ? 'còn ' + R.none.length + ' câu chưa có' : 'đủ hết các câu'].filter(Boolean).join(', ').replace(/^./, z => z.toUpperCase()); say.classList.toggle('is-bad', !!(bad || R.extra.length)); ok.disabled = !R.rows.length; ok.textContent = R.rows.length ? 'Điền ' + R.rows.length + ' câu' : 'Điền';
      };
      /* file key (Word, PDF, ảnh chụp): đọc ra chữ, đưa vào ô để Bảo xem, sửa rồi mới điền. File có cả đề thì lấy đáp án của từng câu */
      const fi = el('input'), fb = el('label', 'sd-lk sd-file'), take = async L => {
        const x = L.find(z => !isAu(z)); if (!x) return; const lab = fb.firstChild; lab.textContent = 'Đang đọc ' + x.name; fb.classList.add('busy');
        try {
          const ps = await readFile(x, { step: z => { lab.textContent = z || 'Đang đọc ' + x.name; }, off: () => !f.isConnected }), fm = S.format, r = X.split(fm, ps, x.name); let tx = ''; if (!f.isConnected) return;
          if (r.de && r.key) try { tx = X.parse(fm, r.de, r.key, S.skill).parts.flatMap(p => p.qs).filter(q => q.key || q.ans).map(q => (q.no || q.n) + '. ' + (q.key || q.ans)).join('\n'); } catch (e) { /* đọc như bảng key */ }
          if (!tx) tx = (r.key && !r.key.marked ? r.key : ps).map(p => p.t.trim()).filter(Boolean).join('\n'); if (all) k.value = '1'; ta.value = tx; show(); if (!R.rows.length) say.textContent = 'Không thấy đáp án nào trong ' + x.name + '.';
        } catch (e) { say.textContent = readBad(x, e); say.classList.add('is-bad'); } finally { lab.textContent = 'Tải file key'; fb.classList.remove('busy'); }
      }; fi.type = 'file'; fi.accept = '.docx,.pdf,image/*'; fi.onchange = () => { const L = [...fi.files]; fi.value = ''; take(L); }; fb.append(el('span', '', 'Tải file key'), fi); ta.ondragover = e => e.preventDefault(); ta.ondrop = e => { if (e.dataTransfer.files.length) { e.preventDefault(); take([...e.dataTransfer.files]); } }; ta.addEventListener('paste', e => { const L = [...e.clipboardData.files]; if (L.length && !e.clipboardData.getData('text/html')) { e.preventDefault(); e.stopPropagation(); take(L); } });
      ta.oninput = k.onchange = show; f.append(l, ta, fb, see, say); win('Nhập đáp án', f, [closer('Hủy'), ok]); show(); ta.focus();
    }
    /* ---- chuyển bài sang nháp khác, hoặc gộp cả nháp. Ghi nháp kia xong xuôi rồi mới bỏ khỏi nháp này, lỗi giữa chừng thì không mất bài ---- */
    async function moveOut(pre) {
      if (locked()) return; if (sending || up) { LMS.toast('Đang tải hình, audio lên, chờ một chút.'); return; }
      if (row.published_at && S.parts.length === 1) { LMS.toast('Đề đã đăng chỉ còn một phần, không chuyển đi được.'); return; }
      const my = seq, P = S.parts[cur], here = row, only = S.parts.length === 1; let D; try { D = (await o.drafts()).filter(d => d.program === here.program && d.id !== here.id && !d.off && d.format === 'gs'); } catch (e) { LMS.toast(err(e)); return; } if (my !== seq || S.parts[cur] !== P) return;
      const f = el('div', 'sd-f'), w = el('select'), t = el('select'), er = el('p', 'sd-err'), box = el('div', 'sd-new'), can = OP.canCarve(S, P), few = () => w.value === 'q', same = z => !z.any === !P.any && X.openOf(z) === X.openOf(P) && OP.rooted(z) === OP.rooted(P) && !z.qs[0].opts.length === !P.qs[0].opts.length, /* chỉ nối vào phần cùng cách làm bài */ sel = new Set(pre instanceof Object && P.qs.includes(pre) ? [pre] : []), ql = el('div', 'sd-pq'), cellOf = (n, x) => { const l = el('label', 'sd-fc is-prog'); l.append(el('b', '', n), x); f.append(l); return l; }, whole = () => only && !few() || w.value === '1'; er.setAttribute('role', 'alert');
      const slotAt = sec => ({ program: here.program, group_label: here.group_label, group_order: here.group_order, part: partOf(here.program, sec, +o.nextNo(here.program, here.group_label, sec)) }), fresh = secsOf(here.program).filter(s => !D.some(d => d.group_label === here.group_label && d.part === s) && s !== here.part);
      w.append(new Option('Cả phần ' + P.label + (P.qs.length ? ', ' + P.qs.length + ' câu' : ''), '')); if (can && P.qs.length > 1) w.append(new Option('Chọn từng câu', 'q')); if (sel.size && can && P.qs.length > 1) w.value = 'q'; if (!only && !here.published_at) w.append(new Option('Cả nháp, ' + S.parts.length + ' phần', '1')); cellOf('Chuyển:', w).hidden = w.options.length < 2; cellOf('Tới:', t);
      const fill = () => { const was = t.value, og = (n, L) => { if (!L.length) return; const g = el('optgroup'); g.label = n; L.forEach(x => g.append(new Option(x[0], x[1]))); t.append(g); }; t.replaceChildren(); ql.hidden = !few(); if (can && !whole()) { og('Trong bài này', S.parts.map((z, i) => [z, i]).filter(([z]) => z !== P && OP.canCarve(S, z) && z.mode !== 'read' && same(z)).map(([z, i]) => ['Phần ' + OP.nameOf(z), 'p' + i])); og('Phần mới trong bài này', OP.CONT.filter(c => c !== 'Tổng hợp' && (few() || c !== OP.contOf(P))).map(c => ['Phần mới: ' + c, 'n' + c])); } og('Nháp đang có', D.map(d => [d.group_label + ' · ' + d.part, 'd' + d.id])); if (!(only && here.published_at && !few())) og('Nháp mới ở ' + here.group_label, fresh.map(s => ['Nháp mới: ' + s, 's' + s])); if ([...t.options].some(z => z.value === was)) t.value = was; note(); };
      const note = () => { ok.disabled = !t.options.length || few() && !sel.size; say.textContent = few() && !sel.size ? 'Bấm vào câu để chọn.' : !t.options.length ? 'Chưa có nháp nào khác để chuyển tới.' : whole() && t.value[0] === 'd' ? 'Gộp xong thì nháp đang mở không còn riêng nữa.' : ''; ok.textContent = whole() && t.value[0] === 'd' ? 'Gộp' : few() && sel.size ? 'Chuyển ' + sel.size + ' câu' : 'Chuyển'; }, say = el('p', 'sd-none');
      const ok = btn('btn-primary', 'Chuyển', async () => {
        const all = whole(), to = t.value, part = few() && sel.size < P.qs.length ? P.qs.filter(q => sel.has(q)) : null, name = t.selectedOptions[0].textContent.replace(/^Nháp mới: /, ''); er.textContent = ''; ok.disabled = w.disabled = t.disabled = true; let gone = 0;
        if (/^[pn]/.test(to)) { const T = to[0] === 'p' ? S.parts[+to.slice(1)] : null, n = few() ? sel.size : P.qs.length; let Z = part ? OP.carve(S, P, part) : P; if (T) Z = OP.join(S, Z, T); else OP.setCont(S, Z, to.slice(1)); cur = S.parts.indexOf(Z); ask = pick = null; closeWin(); draw(); changed(); if (view) { view.part(cur); view.touch(true); } LMS.toast('Đã chuyển ' + n + ' câu sang ' + Z.label + '. Bấm Hoàn tác để lấy lại.'); return; }
        try {
          await saved(); if (row !== here) return; const L = all ? S.parts.slice() : part ? (c => [OP.carve(c, c.parts[S.parts.indexOf(P)], c.parts[S.parts.indexOf(P)].qs.filter((q, i) => sel.has(P.qs[i])))])(JSON.parse(JSON.stringify(S))) : [P]; /* tách trên bản sao: nháp kia lưu xong mới bỏ câu ở đây */
          if (to[0] === 's' && all) { const s = slotAt(to.slice(1)); await store.move(here.id, s); Object.assign(here, s); S.type = to.slice(1); OP.assign(S, S.type); closeWin(); edit(1); changed(); LMS.toast('Đã chuyển sang ' + name + '.'); return; }
          const stay = !all && !part && LS.whole(S) && list(P.ly).length && LS.mate(S, P); if (stay) { stay.ly = [...P.ly, ...list(stay.ly)]; delete P.ly; } /* lý thuyết của cả đề ở lại với đề */ const files = L.some(p => p.au || X.holders({ parts: [p] }).some(h => list(h.pic).length)); if (files) { S.keep = true; store.save(here.id, S); await saved(); }
          if (to[0] === 's') { const N = { v: 1, format: 'gs', type: to.slice(1), parts: [], files: { ...S.files }, notes: [], nokey: true, ...(files ? { keep: true } : {}) }; L.forEach(p => OP.attach(N, p, S)); OP.assign(N, N.type); if (!S.nokey) delete N.nokey; await store.add({ ...slotAt(to.slice(1)), format: 'gs', doc: scrub(N) }); }
          else await into(+to.slice(1), L, files, () => row === here);
          if (row !== here) return; gone = 1;
          if (all && !here.published_at) { await store.remove(here.id); LMS.toast('Đã gộp vào ' + name + '.'); closeWin(); o.go(+to.slice(1)); return; }
          if (part) OP.cut(S, P, part); else S.parts.splice(S.parts.indexOf(P), 1); OP.rename(S); cur = Math.max(0, Math.min(cur, S.parts.length - 1)); ask = pick = null; closeWin(); draw(); changed(); if (view) { view.part(cur); view.touch(true); } LMS.toast('Đã chuyển ' + (part ? part.length + ' câu ' : '') + 'sang ' + name + '.');
        } catch (e) { if (row !== here) return; state(store.clean(here.id) ? 'saved' : 'offline'); er.textContent = gone ? 'Đã chép sang ' + name + ' nhưng chưa bỏ được nháp này, bấm Xóa nháp.' : e.message === 'clash' ? 'Nháp kia đang sửa dở ở máy khác, mở nó ra xem trước.' : e.message === 'unsaved' ? 'Chưa chuyển được, chờ có mạng rồi thử lại.' : err(e); ok.disabled = !!gone; w.disabled = t.disabled = false; }
      });
      const allB = btn('sd-lk', 'Chọn hết', () => { const on = sel.size < P.qs.length; sel.clear(); if (on) P.qs.forEach(q => sel.add(q)); pickQ(); }), pickQ = () => { allB.textContent = sel.size < P.qs.length ? 'Chọn hết' : 'Bỏ chọn'; [...ql.querySelectorAll('[aria-pressed]')].forEach((b, i) => b.setAttribute('aria-pressed', sel.has(P.qs[i]))); note(); };
      ql.append(allB, ...P.qs.map(q => { const b = btn('', '', () => { if (!sel.delete(q)) sel.add(q); pickQ(); }), tx = plain(q.stem.replace(/<br\s*\/?>/g, ' ')).trim() || q.opts.map(plain).join(', '); b.append(el('b', '', numOf(q)), el('span', '', tx)); b.title = tx; return b; })); [...ql.children].slice(1).forEach(b => b.setAttribute('aria-pressed', 'false'));
      w.onchange = fill; t.onchange = note; box.append(f, ql, say, er); win('Chuyển bài', box, [closer('Hủy'), ok]); fill(); pickQ();
    }
    /* nối các phần L vào cuối nháp id; không lưu được thì trả nháp đó về như cũ */
    async function into(id, L, files, still) {
      let clash = false; const see = s => { if (s === 'conflict') clash = true; }; watch = see; let r; try { r = await store.open(id); } finally { watch = null; } if (clash) throw new Error('clash'); if (r.row.published_at) throw new Error('clash'); if (!still()) throw new Error('unsaved');
      const N = scrub(r.doc), was = scrub(r.doc); L.forEach(p => OP.attach(N, p, S)); OP.assign(N, N.type, N.parts.slice(-L.length)); if (files) N.keep = true; store.save(id, N); await store.flush(); if (!store.clean(id)) { store.save(id, was); throw new Error('unsaved'); }
    }
    const goQ = q => { const r = q && document.getElementById('sd-q' + q.n); if (r) { r.scrollIntoView({ block: 'nearest' }); r.classList.add('fl'); } return r; };
    function plusQ(P, at, text) {
      if (locked()) return; const q = OP.addQ(S, P, at, text); if (!q) return; ask = q; pick = null; redraw(); const r = goQ(q), e = r && r.querySelector('[contenteditable]'); if (e) e.focus({ preventScroll: true }); if (one()) view.ask(q, 'q');
      if (P.mode === 'cloze' || P.sheet) LMS.toast('Chỗ trống (' + numOf(q) + ') đã nằm sau câu trước, dời tới đúng chỗ nếu cần.');
    }
    function minusQ(P, q) { if (locked()) return; const n = numOf(q), i = P.qs.indexOf(q); if (!OP.dropQ(S, P, q)) return; ask = P.qs[Math.min(i, P.qs.length - 1)] || null; pick = null; redraw(); goQ(ask); if (one()) view.ask(ask); LMS.toast('Đã xóa câu ' + n + '. Bấm Hoàn tác để lấy lại.'); }
    /* ---- Lý thuyết: mỗi mục là một phần; đoạn chữ và bảng xếp theo thứ tự trong file ---- */
    function moreLy() { S.parts.splice(cur + (S.parts.length ? 1 : 0), 0, { label: 'Mục mới', kind: '', lead: '', title: '', mode: 'read', paras: [{ h: '', src: false }], qs: [] }); cur = Math.min(cur + (S.parts.length > 1 ? 1 : 0), S.parts.length - 1); draw(); changed(); if (view) { view.part(cur); view.touch(true); } const t = pas.querySelector('.sd-ttl'); if (t) { t.focus(); getSelection().selectAllChildren(t); } }
    const grid = (r, c) => Array.from({ length: r }, () => Array.from({ length: c }, () => ({ h: '' })));
    /* dán từ Excel, Word: các ô cách nhau bằng tab thì trải ra bảng bắt đầu từ ô đang đứng */
    function spreadIn(p, r, c, t) { const L = t.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(x => x.split('\t')); if (L.length === 1 && L[0].length === 1) return false; const e = el('i'), W = Math.min(12, Math.max(...p.tb.map(x => x.length), c + Math.max(...L.map(x => x.length)))); L.slice(0, 500 - r).forEach((x, i) => { const row = p.tb[r + i] || (p.tb[r + i] = grid(1, W)[0]); while (row.length < W) row.push({ h: '' }); x.forEach((v, j) => { if (c + j >= W) return; e.textContent = v.trim(); row[c + j].h = clean(e.innerHTML); }); }); return true; }
    function tableBox(P, p, i) {
      const w = el('div', 'sd-p sd-lt'), t = el('table'), sc = el('div', 'sd-tw'), end = el('div', 'sd-ka l'), W = Math.max(...p.tb.map(r => r.length)), at = (r, c) => { const z = pas.querySelector('.sd-lt[data-i="' + i + '"] td[data-r="' + r + '"][data-c="' + c + '"] [contenteditable]'); if (z) z.focus(); }; w.dataset.i = i;
      p.tb.forEach((r, a) => { const tr = el('tr', p.th && !a ? 'th' : ''); r.forEach((c, b) => { const td = el('td'); td.dataset.r = a; td.dataset.c = b; if (r.length === 1 && W > 1) td.colSpan = W; const e = ed('', c.h, h => { c.h = h; }, 'Ô trống'); e.addEventListener('paste', v => { if (spreadIn(p, a, b, v.clipboardData.getData('text/plain'))) { v.preventDefault(); v.stopImmediatePropagation(); redraw(); } }, true); td.append(e); const pb = picBox(c); if (pb) td.append(pb); tr.append(td); });
        const k = el('td', 'k'), add = btn('sd-lk', 'Thêm', () => { p.tb.splice(a + 1, 0, grid(1, W)[0]); redraw(); at(a + 1, 0); }), del = btn('sd-lk', 'Xóa', () => { p.tb.splice(a, 1); if (!p.tb.length) P.paras.splice(i, 1); redraw(); }); add.setAttribute('aria-label', 'Thêm hàng sau hàng ' + (a + 1)); del.setAttribute('aria-label', 'Xóa hàng ' + (a + 1)); k.append(add, del); tr.append(k); t.append(tr); });
      sc.append(t); end.append(btn('sd-lk', 'Thêm cột', () => { if (W >= 12) return; p.tb.forEach(r => { if (r.length > 1 || W === 1) r.push({ h: '' }); }); redraw(); }), ...W > 1 ? [btn('sd-lk', 'Xóa cột cuối', () => { p.tb.forEach(r => { if (r.length === W) r.pop(); }); redraw(); })] : [], btn('sd-lk', p.th ? 'Bỏ hàng tiêu đề' : 'Hàng đầu là tiêu đề', () => { if (p.th) delete p.th; else p.th = true; redraw(); }), btn('sd-lk', 'Xóa bảng', () => { P.paras.splice(i, 1); redraw(); }));
      w.append(sc, end); return w;
    }
    function drawLy(P) {
      const bar = el('div', 'sd-kind'), w = el('span', 'sd-ka'), x = dropPart(P), last = f => { redraw(); const e = [...pas.querySelectorAll(f)].pop(); if (e) { e.focus(); e.scrollIntoView({ block: 'nearest' }); } }; x.textContent = 'Xóa mục'; w.append(btn('btn-soft sd-mini', 'Thêm mục', moreLy), x); bar.append(w); const nm = ed('sd-ttl', '', () => {}, 'Tên mục'); nm.textContent = P.label; nm.addEventListener('input', () => { P.label = nm.textContent.replace(/\s+/g, ' ').trim(); changed(nm); }); pas.append(bar, nm);
      P.paras.forEach((p, i) => { if (p.tb) { pas.append(tableBox(P, p, i)); return; } const r = el('div', 'sd-p no'), e = ed('', p.h, h => { p.h = h; }, 'Đoạn trống'); r.dataset.i = i; e.addEventListener('paste', v => { if (!e.textContent.trim() && OP.paste(P, i, v.clipboardData.getData('text/plain'))) { v.preventDefault(); v.stopImmediatePropagation(); redraw(); } }, true); r.append(e); if (!plain(p.h) && !list(p.pic).length) r.append(btn('sd-lk', 'Xóa đoạn', () => { P.paras.splice(i, 1); redraw(); })); pas.append(r); const pb = picBox(p); if (pb) pas.append(pb); });
      const add = el('div', 'sd-ka l'); add.append(btn('sd-lk', 'Thêm đoạn', () => { P.paras.push({ h: '', src: false }); last('.sd-p.no [contenteditable]'); }), btn('sd-lk', 'Thêm bảng', () => { P.paras.push({ h: '', src: false, tb: grid(3, 3), th: true }); last('.sd-lt tr:first-child td:first-child [contenteditable]'); })); pas.append(add, picBox(P, true));
    }
    function drawPas() {
      const P = S.parts[cur], T = passage(P); pas.replaceChildren(); pas.hidden = P.mode === 'order' || P.mode === 'list'; cols.classList.toggle('one', pas.hidden || prose()); if (pas.hidden) return; if (S.format === 'ly') { drawLy(P); return; }
      if (prose()) pas.append(kindBar(P));
      if (pick) { const b = el('div', 'sd-pick'), g = btn('btn-soft sd-mini', 'Gắn', () => tag(last)); g.id = 'sd-set'; g.hidden = !matchMedia('(pointer:coarse)').matches; b.append(el('span', '', 'Bôi đen câu làm dẫn chứng cho câu ' + numOf(pick)), g, btn('btn-soft sd-mini', 'Thôi', () => { pick = null; draw(1); })); b.addEventListener('pointerdown', e => e.preventDefault()); pas.append(b); }
      if (!prose()) pas.append(ed('sd-ttl', T.title, h => { T.title = h; }, 'Gõ tiêu đề bài đọc')); let k = 0; if (!prose()) pas.append(picBox(T, true));
      T.paras.forEach((p, i) => { const num = P.mode === 'read' && !p.src && S.format !== 'ie' && (S.format !== 'gs' || /^Đọc|^Part 7/.test(P.kind)), r = el('div', 'sd-p' + (num ? '' : ' no')); r.dataset.i = i; if (num) r.append(el('span', '', ++k)); r.append(ed(p.src ? 'sd-src' : '', p.h, h => { p.h = h; syncEv(P); }, P.mode === 'cloze' && T.paras.length === 1 ? 'Dán bài đọc, chỗ trống ghi (' + (P.qs[0] ? numOf(P.qs[0]) : 1) + ') ______' : 'Đoạn trống')); const e = r.lastChild; e.addEventListener('paste', v => { if (!e.textContent.trim() && OP.paste(T, i, v.clipboardData.getData('text/plain'))) { v.preventDefault(); v.stopImmediatePropagation(); redraw(); } }, true); if (!plain(p.h) && !list(p.pic).length && T.paras.length > 1) r.append(btn('sd-lk', 'Xóa đoạn', () => { T.paras.splice(i, 1); redraw(); })); pas.append(r); const pb = !prose() && picBox(p); if (pb) pas.append(pb); });
      const none = OP.lost(P); if (none.length && T.paras.some(p => plain(p.h))) pas.append(el('p', 'sd-lost', 'Bài đọc chưa có chỗ trống (' + none.join('), (') + ').'));
      pas.append(btn('sd-lk sd-add', 'Thêm đoạn', () => { T.paras.push({ h: '', src: false }); redraw(); const e = [...pas.querySelectorAll('.sd-p [contenteditable]')].pop(); if (e) e.focus(); }));
      if (prose()) pas.append(picBox(P, true));
    }
    /* sửa bài đọc chạm vào câu dẫn chứng thì lời trích đổi theo, xóa mất thì bỏ */
    function syncEv(P) {
      const t = {}; passage(P).paras.forEach(p => { const d = el('div'); d.innerHTML = clean(p.h); d.querySelectorAll('mark').forEach(m => { t[m.dataset.q] = (t[m.dataset.q] || '') + m.textContent; }); });
      let ch = false; (S.texts ? S.parts.filter(z => passage(z) === passage(P)) : [P]).flatMap(z => z.qs).forEach(q => { const v = (t[q.n] || '').replace(/\s+/g, ' ').trim(); if (q.ev !== v) { q.ev = v; ch = true; } }); if (ch) { const y = qbox.scrollTop; drawQs(); qbox.scrollTop = y; }
    }
    /* hàng của phần: dạng bài, nhập đáp án, thêm và xóa phần */
    /* hai ô riêng (Bảo chốt 28/12/2026): Nội dung để gắn vào Học liệu, Dạng bài quyết định cách làm và cách hiện trang; IELTS là Kỹ năng và dạng câu, TOEIC là Kỹ năng và Part, TN THPT và V-ACT chỉ có Dạng bài. Chương trình nào chỉ bày dạng của chương trình đó (Bảo yêu cầu 28/12/2026) */
    const wideAt = new WeakSet();
    function kindBar(P) {
      const bar = el('div', 'sd-kind'), F = S.format; if (F === 'ly') { bar.append(partActs(P)); return bar; }
      const item = x => Array.isArray(x) ? new Option(x[1], x[0]) : new Option(x, x);
      /* more: các dạng ngoài danh sách của chương trình, bấm Dạng khác mới xổ ra; đang dùng dạng nào ngoài danh sách thì dạng đó vẫn đứng sẵn trong ô */
      const box = (t, L, v, f, more) => {
        const l = el('label', 'sd-fc'), s = el('select'), M = more || [], og = () => { const g = el('optgroup'); g.label = 'Dạng khác'; g.append(...M.filter(x => ![...s.options].some(z => z.value === [].concat(x)[0])).map(item)); return g; };
        s.append(...L.map(item)); if (v != null && ![...s.options].some(z => z.value === v)) { const x = M.find(z => [].concat(z)[0] === v); s.prepend(x ? item(x) : new Option(v || 'Chưa rõ', v)); } if (M.length) s.append(wideAt.has(P) ? og() : new Option('Dạng khác...', '+')); s.value = v;
        s.onchange = () => { if (s.value !== '+') { f(s); return; } wideAt.add(P); s.lastChild.remove(); s.append(og()); s.value = v; try { s.showPicker(); } catch (e) { /* máy không tự xổ được: bấm lại ô là thấy */ } }; l.append(el('b', '', t), s); l.classList.toggle('is-bad', !v); bar.append(l); return s;
      };
      const done = () => { draw(1); changed(); if (view) view.touch(true); }, fam = famAt(row.program), full = S.parts.every(P => OP.bare(P) && !list(P.ly).length) ? Object.keys(WHOLE).map(k => ['=' + k, WHOLE[k]]) : [], minus = (A, B) => { const has = new Set(B.map(x => [].concat(x)[0])); return A.filter(x => !has.has([].concat(x)[0])); };
      const turn = async (s, f, was) => { if (OP.lossy(P, f) && !await LMS.confirm('Đổi sang ' + f + ' sẽ bỏ các lựa chọn đã gõ ở phần này.')) { s.value = was; return; } if (locked()) { s.value = was; return; } (OP.EXAM[fam] && F === 'gs' ? OP.setExam : OP.setForm)(S, P, f); done(); };
      /* Nội dung, rồi các dạng hợp với nội dung đó */
      const free = () => { const nd = P.kind ? OP.contOf(P) : '', f = OP.formOf(P), wide1 = X.fmtOf(row.program) === 'ie' || toeic(), L = wide1 ? [...new Set([...OP.fit(nd), ...OP.FORMS])] : OP.fit(nd); /* IELTS, TOEIC Luyện tập: bày hết mọi dạng */ box('Nội dung:', OP.CONT, nd, s => { OP.setCont(S, P, s.value); done(); }); box('Dạng bài:', L, f, s => { if (s.value[0] === '=') whole(s.value.slice(1)); else turn(s, s.value, f); }, minus([...OP.FORMS, ...full], L)); };
      if (X.fmtOf(row.program) === 'ie') { const s = box('Kỹ năng:', SK, skillNow(), () => toSkill(s.value)); s.disabled = !!row.published_at; if (prose()) { bar.append(partActs(P)); return bar; } if (S.type === 'Speaking' && F === 'gs') { const f = OP.formOf(P), V = ['Nghe và thu âm']; box('Dạng bài:', V, f, s => turn(s, s.value, f), minus(OP.FORMS, V)); bar.append(partActs(P)); return bar; } }
      if (F === 'ie') {
        const L = OP.ieForms(S), v = OP.ieForm(S, P);
        box('Dạng bài:', L, v, async s => { if (s.value === OP.IWORDS) { if (/True|Yes|Trắc|Chọn/.test(P.kind) && P.qs.some(q => q.key) && !await LMS.confirm('Đổi dạng bài sẽ xóa đáp án của phần này.') || locked()) { s.value = v; return; } OP.ieWords(S, P); done(); return; } if (P.words && P.words.some(w => w[1]) && !await LMS.confirm('Đổi dạng bài sẽ bỏ khung từ của phần này.')) { s.value = v; return; } delete P.words; const m = OP.ieKind(s.value), same = m === P.kind; if (!same && P.qs.some(q => q.key || q.ans.trim()) && !await LMS.confirm('Đổi dạng bài sẽ xóa đáp án của phần này.')) { s.value = v; return; } if (!same) IE.retype(P, m); P.form = s.value; if (IE.KINDS.includes(P.form)) delete P.form; done(); });
      } else if (F === 'gs' && toeic()) {
        const f = OP.formOf(P), T = OP.TOEIC, k = Object.keys(T).find(x => T[x].includes(f)) || LT; box('Kỹ năng:', [...Object.keys(T), LT], k, s => turn(s, s.value === LT ? OP.ONE : T[s.value][0], k)); if (k === LT) free(); else box('Phần:', T[k], f, s => turn(s, s.value, f));
      } else if (F === 'gs' && OP.EXAM[fam]) {
        const f = P.kind ? OP.formOf(P) : '', L = [...OP.EXAM[fam], ...full.filter(x => x[0] === '=' + fam)]; box('Dạng bài:', L, f, s => { if (s.value[0] === '=') whole(s.value.slice(1)); else turn(s, s.value, f); }, minus([...OP.FORMS, ...full], L));
      } else if (F === 'gs') free();
      else if (F === 'to' && /^Part \d/.test(P.label)) {
        const f = /^Part \d/.exec(P.label)[0], T = OP.TOEIC, k = T.Listening.includes(f) ? 'Listening' : 'Reading', go = v => { P.label = P.label.replace(/^Part \d/, v); done(); }; box('Kỹ năng:', Object.keys(T), k, s => go(T[s.value][0])); box('Phần:', T[k], f, s => go(s.value));
      } else {
        /* đề thi TN THPT, V-ACT: dạng bài chỉ để chọn mẫu trình bày (exam-look.js), không đổi tên phần hay cách chấm */
        const LK = window.GBExamLook, own = LK.form(S, { ...P, fmt: '' }); const L = F === 'tn' ? ['Điền từ', 'Sắp xếp', 'Điền câu', 'Đọc hiểu'] : F === 'va' ? ['Trắc nghiệm', 'Tìm lỗi sai', 'Câu đồng nghĩa', 'Đọc hiểu'] : LK.FORMS; box('Dạng bài:', L, LK.form(S, P), s => { if (s.value === own) delete P.fmt; else P.fmt = s.value; changed(); if (view) view.look(); }, minus(LK.FORMS, L)).title = 'Phần này trình bày theo mẫu của dạng bài đã chọn';
      }
      bar.append(partActs(P)); return bar;
    }
    /* ---- một vùng: hàng của phần nằm trên trang đề, phần của câu nằm trong trang đề (exam-tools.js) ---- */
    let popF = null; const pop = (t, get, ord) => { const b = el('div', 'sd-pop'); if (ord) sortable(b, '.sd-ord', '.sd-ord', false, true, (x, y) => { movePart(x, y); if (popF) popF(); }); popF = () => { if (b.isConnected) b.replaceChildren(...get()); else popF = null; }; win(t, b, [closer('Xong')]); popF(); };
    /* ---- chế độ Lý thuyết (exam-lesson.js): nháp nằm ở P.ly, trang chỉ gửi việc về đây ---- */
    let lySec = 0; const lyPart = () => S.parts[LS.home(S, cur)], /* IELTS: nhiều nhóm câu chung lý thuyết của bài đọc, Part */ inLy = () => !!view && view.state.ver === 'lesson' && S.format !== 'ly', lySaid = (what, at) => { typed = Date.now(); saveRow(); hist.note(S, what); steps(); head(); if (at) { lySec = at.s; view.lesson(at); drawPart(); } };
    const lyHold = (P, m) => { const s = P.ly[m.s], [a, i, b, y, z] = m.path, x = s && s[a] && s[a][i]; return !x || !/[xb]/.test(a) ? null : x.tb ? b === 'tb' && x.tb[y] ? x.tb[y][z] : null : x; };
    function lyAct(m) {
      const P = S.parts[m.p]; if (!P) return; if (LS.home(S, cur) !== m.p) { cur = m.p; draw(); } if (m.op === 'sec') { if (lySec !== m.s) { lySec = m.s; drawPart(); } return; }
      if (m.op === 'files' && [...m.files].some(x => /\.(docx|pdf)$/i.test(x.name))) { takeFiles([...m.files]); return; } if (m.op === 'pic' || m.op === 'files') { const h = lyHold(P, m); if (!h) return; if (m.op === 'files') addPics(h, [...m.files]); else pop('Hình', () => [dan(h)]); return; }
      const r = LS.apply(P, m.op === 'new' && m.v === 'voc' ? { ...m, t: 'Từ vựng' } : m, clean, plain); if (r) lySaid(m.op === 'text' ? 'ly' + m.p + m.s + m.path.join() : null, m.op === 'text' ? null : r);
    }
    const lyBlank = s => !LS.pack([{ label: '', ly: [s] }]).length && !X.holders({ parts: [{ ly: [s] }] }).some(h => list(h.pic).length);
    /* mục lấy từ Word: hình tải lên lại cho bài này */
    async function lyTake(P, s) {
      const A = []; X.holders({ parts: [{ ly: [s] }] }).forEach(h => { if (list(h.pic).length) h.pic = h.pic.map(x => { const z = { src: '', w: x.w || 0, h: x.h || 0 }; A.push([z, x]); return z; }); });
      P.ly = list(P.ly); if (P.ly.length && lyBlank(P.ly[P.ly.length - 1])) P.ly.pop(); P.ly.push(s); if (A.length) await Promise.all(A.map(async ([z, x]) => { try { from.set(z, x.f || await (await fetch(x.src)).blob()); } catch (e) { /* không tải được: hình hiện Tải lại, Xóa */ } }));
      if (!S || !S.parts.includes(P)) return; lySaid(null, { s: P.ly.length - 1, path: [] }); sendPics(A.map(x => x[0]));
    }
    function lyList(title, G) {
      const b = el('div', 'sd-lyl'), P = lyPart(); if (!G.length) b.append(el('p', 'sd-none', 'Không thấy lý thuyết nào.'));
      G.forEach(g => { const r = el('div', 'sd-lyr'), t = btn('sd-lk', 'Lấy', () => { if (!S || !S.parts.includes(P)) return; t.disabled = true; t.textContent = 'Đã lấy'; lyTake(P, g.sec); }); t.setAttribute('aria-label', 'Lấy ' + g.name); r.append(el('b', '', g.name), el('span', '', g.from), el('span', '', LS.aim(g.sec) || LS.KINDS.find(k => k[0] === g.sec.k)[1]), t); b.append(r); }); win(title, b, [closer('Xong')]);
    }
    /* một mục lý thuyết đọc từ Word (TH.read) thành một hay nhiều mục của chế độ Lý thuyết; hình còn chờ tải thì giữ nguyên */
    const lyFrom = part => (part.lk ? LS.make(part.lk, part.label, part.paras) : LS.many(part.label, part.paras)).map(sec => ({ ...sec, ...LS.clean([sec], clean)[0], ...(sec.b ? { b: sec.b } : {}) }));
    /* phần nên nhận mục lý thuyết: đúng Từ vựng, Ngữ pháp */
    const lyKind = (sc, sec) => sc || ({ voc: 'Từ vựng', gr: 'Ngữ pháp', ph: 'Ngữ âm' })[sec.k] || LS.aim(sec);
    /* đọc đề, thấy phần lý thuyết trong file thì gắn vào chế độ Lý thuyết của phần cùng nội dung, không có thì phần đầu. Bỏ phần lý thuyết ra mà mất câu nào thì đọc như cũ */
    function parseLy(fmt, de, key, type) {
      /* file theo Template Lý thuyết: đề thi cũng nhận (Bảo yêu cầu 01/01/2027), gắn vào phần cùng nội dung, TOEIC không có thì Part 5 */
      const hang = (d, t) => { t.list.forEach(b => { const s = lyFrom(b.part), w = lyKind(b.sc, s[0]), P = d.parts.find(z => w && OP.contOf(z) === w) || d.parts.find(z => z.kind === 'Part 5') || d.parts[0]; (P.ly = P.ly || []).push(...s); }); return d; };
      if (fmt !== 'ly' && TH.tagged(de)) { const t = TH.blocks(de), d = OP.speak(X.parse(fmt, t.rest, key, type)); return d.parts.length ? hang(d, t) : d; }
      const doc = OP.speak(X.parse(fmt, de, key, type)); if (fmt !== 'gs') return doc; const t = TH.blocks(de); if (!t.list.length) return doc;
      const n = d => d.parts.reduce((k, P) => k + P.qs.length, 0), k = d => d.parts.reduce((z, P) => z + P.qs.filter(q => q.key || q.ans).length, 0); let d; try { d = X.parse(fmt, t.rest, key, type); } catch (e) { return doc; } if (!d.parts.length || n(d) < n(doc) || k(d) < k(doc)) return doc;
      return hang(d, t);
    }
    const lyCount = d => d.parts.reduce((n, P) => n + list(P.ly).length, 0);
    const unitNo = t => +(/(\d+)$/.exec(t || '') || [])[1] || 0;
    async function lyWord(f) {
      if (!f) return; const my = seq; LMS.toast('Đang đọc ' + f.name + '…'); let ps; try { ps = await readFile(f, { step() {}, off: () => my !== seq }); } catch (e) { const t = readBad(f, e); if (t) LMS.toast(t); return; } if (my !== seq) return; lyShow(ps);
    }
    function lyShow(ps) {
      const n = unitNo(row.group_label), G = TH.pick(ps).flatMap(z => { const p = X.seal({ parts: [TH.partOf(z)] }).parts[0]; return lyFrom(p).map(sec => ({ u: z.u, lost: !!p.img, name: sec.t || p.label, from: z.u ? 'Unit ' + String(z.u).padStart(2, '0') : '', sec })); }).sort((a, b) => (b.u === n) - (a.u === n)); lyList('Lý thuyết trong file', G); if (G.some(g => g.lost)) LMS.toast('Có hình trong Word không lấy được, thêm tay.');
    }
    /* ---- từ khó trong bài đọc (exam-hard.js): chỉ chạy khi Bảo bấm, mỗi lượt một bài, bấm nữa thì lấy thêm (Bảo yêu cầu 01/01/2027); rời màn hình soạn lúc đang chờ thì vẫn ghi vào đúng nháp */
    const hardBar = id => { if (row && row.id === id && S) drawPart(); };
    /* đang gõ thì chờ ngừng tay rồi mới vẽ lại trang */
    const hardShow = R => { if (row !== R || !S || !view) return; if (Date.now() - typed < 3000) setTimeout(() => hardShow(R), 1000); else view.touch(true); };
    function hardRun(R, L, own) {
      const id = R.id; hardOn.set(id, own ? 2 : 1); hardBar(id);
      hardQ = hardQ.then(async () => { let got = [], bad = null; try { if (L.length) got = own ? await HD.bank(o.client, R, L) : await HD.ask(o.client, R.program, L); } catch (e) { bad = e; } await hardPut(id, got, bad, own); }).catch(() => { /* nháp đã xóa hay mất mạng */ }).finally(() => { hardOn.delete(id); hardBar(id); });
    }
    /* quét ngữ pháp: nút riêng, xếp hàng chung với quét từ vựng */
    const gramBtn = () => { const on = row && hardOn.has(row.id), h = btn('btn-soft sd-mini sd-row', on && hardOn.get(row.id) === 3 ? 'Đang quét ngữ pháp…' : 'Quét ngữ pháp', () => gramNow()); h.disabled = !!on; return h; };
    async function gramNow() {
      const R = row; if (!await needId() || row !== R || hardOn.has(R.id)) return; const z = HD.gram(S, cur), id = R.id; if (!z) { if (HD.kind(S) === 'listen') talkBox(lyPart().t || 0, 3); else LMS.toast('Phần này chưa có chữ để quét ngữ pháp.'); return; }
      hardOn.set(id, 3); hardBar(id); hardQ = hardQ.then(async () => { let got = [], bad = null; try { got = await HD.askGram(o.client, R.program, z); } catch (e) { bad = e; } await hardPut(id, got, bad, false, true); }).catch(() => { /* nháp đã xóa hay mất mạng */ }).finally(() => { hardOn.delete(id); hardBar(id); });
    }
    async function hardPut(id, got, bad, own, gr) {
      const put = D => bad && gr ? 0 : gr ? HD.putGram(D, got) : HD.put(D, got), here = () => !!S && !!row && row.id === id, live = () => { const n = put(S); saveRow(); if (n) hist.note(S); else hist.quiet(S); steps(); head(); if (n) hardShow(row); return n; };
      let n = 0; if (here()) n = live(); else { const r = await store.open(id); if (here()) n = live(); else { const D = scrub(r.doc); n = put(D); store.save(id, D); await store.flush(); } }
      if (here()) LMS.toast(bad ? HD.say(bad) : gr ? n ? 'Đã thêm ' + n + ' điểm ngữ pháp vào Lý thuyết, xem kỹ trước khi đăng.' : 'Không còn điểm ngữ pháp nào mới để thêm.' : got.cut ? 'Đã thêm ' + n + ' từ, còn ' + got.cut + ' bài chưa quét được. Lát nữa bấm Quét thêm.' : own ? (n ? 'Đã lấy ' + n + ' gợi ý từ Từ điển và các đề trước.' : 'Từ điển chưa có từ nào hợp đề này.') + ' Cần thêm thì bấm Bổ sung.' : n ? 'Đã thêm ' + n + (/^(?:writing|speaking)$/.test(HD.kind(S)) ? ' gợi ý' : ' từ khó') + ' vào Lý thuyết, xem lại trước khi đăng.' : 'Bài không còn từ khó nào mới để thêm.');
    }
    /* Writing, Speaking: lượt đầu lấy trong Từ điển, sau đó nút thành Bổ sung */
    const hardTry = new Set(), hardAsk = P => HD.tipped(P) || row && hardTry.has(row.id + '.' + S.parts.indexOf(P));
    /* nút chỉ ở Lý thuyết */
    const hardBtn = P => { const on = row && hardOn.has(row.id) && hardOn.get(row.id) !== 3, tp = /^(?:writing|speaking)$/.test(HD.kind(S)), z = list(S.parts[LS.home(S, S.parts.indexOf(P))].ly), got = z.some(s => HD.mine(s)), h = btn('btn-soft sd-mini', on ? tp ? hardOn.get(row.id) === 2 ? 'Đang lấy gợi ý…' : 'Đang bổ sung…' : 'Đang quét từ vựng…' : tp ? hardAsk(P) ? 'Bổ sung' : 'Lấy gợi ý' : got ? 'Quét thêm' : LS.whole(S) ? 'Quét toàn đề' : 'Quét từ vựng', () => hardNow()); h.disabled = !!row && hardOn.has(row.id); return h; };
    async function hardNow() {
      const R = row; if (!await needId() || row !== R || hardOn.has(R.id)) return; const L = HD.one(S, cur), k = HD.kind(S);
      if (!L.length && k === 'listen') { talkBox(lyPart().t || 0, true); return; } /* không tự chép từ audio, tốn credit ElevenLabs (Bảo yêu cầu 01/01/2027) */
      if (!L.length) { LMS.toast(/^(?:writing|speaking)$/.test(k) ? 'Phần này chưa có đề bài để gợi ý.' : 'Phần này chưa có chữ để tìm từ khó.'); return; } const own = /^(?:writing|speaking)$/.test(k) && !hardAsk(S.parts[cur]); if (own) hardTry.add(R.id + '.' + cur); hardRun(R, L, own);
    }
    /* lời thoại của một Part Listening (S.scr): đọc từ file Word hoặc dán tay */
    function talkSet(t, v) { const A = Array.from({ length: Math.max(list(S.scr).length, t + 1) }, (_, i) => list(S.scr)[i] || ''); A[t] = v.trim().slice(0, 12000); if (A.some(Boolean)) S.scr = A; else delete S.scr; saveRow(); hist.note(S); steps(); drawPart(); }
    function talkBox(t, run) {
      const R = row, f = el('div', 'sd-new'), ta = el('textarea', 'sd-ta'), say = el('p', 'sd-none', run ? 'Part này chưa có lời thoại. Dán lời thoại để quét ' + (run === 3 ? 'ngữ pháp.' : 'từ vựng.') : 'Học sinh không thấy lời thoại này.'); ta.rows = 12; ta.placeholder = 'Dán lời thoại của Part ' + (t + 1); ta.setAttribute('aria-label', 'Lời thoại'); ta.spellcheck = false; ta.value = list(S.scr)[t] || ''; say.setAttribute('aria-live', 'polite'); f.append(ta);
      f.append(say); win('Lời thoại Part ' + (t + 1), f, [closer('Hủy'), btn('btn-primary', run ? 'Dùng và quét ' + (run === 3 ? 'ngữ pháp' : 'từ vựng') : 'Dùng', () => { if (row !== R || !S) return; const go = run && ta.value.trim(); talkSet(t, ta.value); closeWin(); if (go) { if (run === 3) gramNow(); else hardNow(); } })]); ta.focus();
    }
    function lyBar(P) {
      const bar = el('div', 'sd-kind sd-lyb'), a = el('div', 'sd-ka'), l = el('label', 'sd-fc'), k = el('select'), L = list(P.ly); lySec = Math.max(0, Math.min(lySec, L.length - 1)); const s = L[lySec], act = (t, f) => btn('btn-soft sd-mini', t, f);
      if (!s) k.append(new Option('Chọn mẫu', '')); k.append(...LS.KINDS.map(x => new Option(x[1], x[0]))); k.value = s ? s.k : ''; l.append(el('b', '', 'Mẫu:'), k); bar.append(l);
      /* mục Khác thuộc kỹ năng nào: tự nhận theo tên, tiêu đề, phần đang chứa; nhận sai thì chọn lại */
      if (s && s.k === 'nt') { const w = el('label', 'sd-fc'), g = el('select'), auto = LS.aim({ ...s, c: '' }, P); g.append(new Option('Tự nhận: ' + (auto || 'Khác'), ''), ...LS.SK.map(x => new Option(x, x)), new Option('Khác', '-')); g.value = s.c || ''; g.onchange = () => { if (g.value) s.c = g.value; else delete s.c; lySaid(null, { s: lySec, path: [] }); }; w.append(el('b', '', 'Kỹ năng:'), g); bar.append(w); }
      bar.append(a);
      k.onchange = async () => {
        if (!s) { lyAct({ op: 'new', p: S.parts.indexOf(P), s: -1, v: k.value }); return; } let N = [LS.blank(k.value, s.t)]; if (!lyBlank(s)) { const z = s.b ? lyFrom({ label: s.t, paras: s.b }) : []; if (z.length && z.every(x => x.k === k.value)) N = z; else if (!await LMS.confirm('Đổi mẫu sẽ bỏ nội dung đã gõ ở mục này. Bấm Hoàn tác để lấy lại.', { ok: 'Đổi' })) { k.value = s.k; return; } }
        N[N.length - 1].q = s.q; const i = L.indexOf(s); if (i < 0) return; L.splice(i, 1, ...N); lySaid(null, { s: i, path: ['t'] });
      };
/* bố cục gọn (Bảo chọn 01/01/2027): Đã xem cùng hàng với nhãn AI, rồi Quét và Thêm; việc ít dùng nằm trong menu Thêm */
      a.classList.add('is-ly'); const fi = el('input'), L2 = []; fi.type = 'file'; fi.accept = '.docx,.pdf'; fi.hidden = true; fi.setAttribute('aria-label', 'Lấy từ Word'); fi.onchange = () => { lyWord(fi.files[0]); fi.value = ''; }; const wb = act('Từ Word', () => fi.click()); wb.title = 'Chép file rồi bấm Cmd V trên trang cũng được'; wb.append(el('small', 'sd-key', 'hoặc Cmd V')); L2.push(wb);
      if (HD.kind(S) === 'listen') L2.push(act(list(S.scr)[P.t || 0] ? 'Lời thoại' : 'Thêm lời thoại', () => talkBox(P.t || 0))); if (s && s.ai) { const h = el('div', 'sd-air'); h.append(el('p', 'sd-ai', 'AI gợi ý, chưa xem')); bar.insertBefore(h, a); const b = act('Đã xem', async () => { const R = row; b.disabled = true; let n = 0; if (s.r) try { n = await HD.save(o.client, s.r); } catch (e) { b.disabled = false; LMS.toast('Chưa lưu được vào Từ điển, bấm Đã xem lại.'); return; } if (row !== R || !S) return; const Z = S.parts.find(z => list(z.ly).includes(s)); if (!Z) return; delete s.ai; if (Z === lyPart() && inLy()) lySaid(null, { s: Z.ly.indexOf(s), path: [] }); else { saveRow(); hist.note(S); steps(); head(); } if (s.r) LMS.toast(n ? 'Đã lưu ' + n + ' từ mới vào Từ điển.' : 'Các từ này đã có trong Từ điển.'); }); h.append(b); }
      /* mục đang là bảng, chữ trơn mà đọc ra được từ vựng, công thức: một nút là vào mẫu có màu, có loa */
      if (s && s.k === 'nt' && !lyBlank(s)) { const z = lyFrom({ label: s.t, paras: s.b }); if (z.every(x => x.k !== 'nt')) { const xb = act('Xếp vào mẫu', () => { const i = L.indexOf(s); if (i < 0) return; z[z.length - 1].q = s.q; L.splice(i, 1, ...z); lySaid(null, { s: i, path: [] }); }); xb.classList.add('sd-row'); a.append(xb); } }
      if (L.some(z => z.k === 'voc')) L2.push(act('Gắn CEFR', async () => {
        const R = row, V = L.filter(z => z.k === 'voc'); if (!V.some(z => z.r.some(x => x.w.trim() && !x.lv))) { LMS.toast('Từ nào cũng có CEFR rồi.'); return; } LMS.toast('Đang gắn CEFR…'); const W = V.flatMap(z => z.r).filter(x => x.w.trim() && !x.lv).map(x => ({ w: x.w, p: x.p, m: x.m })); let n = 0;
        try { n = await HD.levels(o.client, W); } catch (e) { LMS.toast(HD.say(e).replace(/ (?:Lát nữa|Mở Lý thuyết).*$/, ' Lát nữa bấm lại.')); return; } if (row !== R || !S) return; const key = x => x.w + '|' + x.m, m = new Map(W.filter(x => x.lv).map(x => [key(x), x.lv]));
        S.parts.forEach(z => list(z.ly).forEach(y => { if (y.k === 'voc') y.r.forEach(x => { if (!x.lv && m.has(key(x))) x.lv = m.get(key(x)); }); })); lySaid(null, inLy() ? { s: lySec, path: [] } : null); LMS.toast(n < W.length ? 'Đã gắn ' + n + ' từ, còn ' + (W.length - n) + ' từ chưa rõ mức.' : 'Đã gắn CEFR cho ' + n + ' từ.');
      }));
      if (L.some(z => z.k === 'voc')) L2.push(act('Gắn collocation, word form', async () => {
        const R = row, V = L.filter(z => z.k === 'voc').flatMap(z => z.r), W = V.filter(HD.lack).map(x => ({ w: x.w, p: x.p, m: x.m, ...(x.wf ? { wf: x.wf } : {}), ...(x.co ? { co: x.co } : {}), ...(x.tp ? { tp: x.tp } : {}) })); if (!W.length) { LMS.toast('Từ nào cũng có collocation, word form, chủ đề rồi.'); return; } LMS.toast('Đang gắn collocation, word form cho ' + W.length + ' từ…'); let n = 0;
        try { n = await HD.more(o.client, W, (i, all) => { if (i) LMS.toast('Đang gắn, xong ' + i + '/' + all + ' từ…'); }, HD.leaks(S)); } catch (e) { LMS.toast(HD.say(e).replace(/ (?:Lát nữa|Mở Lý thuyết).*$/, ' Lát nữa bấm lại.')); return; } if (row !== R || !S) return; const key = x => x.w + '|' + x.m, m = new Map(W.map(x => [key(x), x]));
        S.parts.forEach(z => list(z.ly).forEach(y => { if (y.k === 'voc') y.r.forEach(x => { const g = m.get(key(x)); if (!g) return; if (!x.co && g.co) x.co = g.co; if (!x.wf && g.wf) x.wf = g.wf; if (!x.tp && g.tp) x.tp = g.tp; }); })); lySaid(null, inLy() ? { s: lySec, path: [] } : null); LMS.toast(n ? 'Đã gắn cho ' + n + ' từ.' : 'Chưa tìm được gì thêm.');
      }));
      if (S.format === 'ie' && L.some(z => z.k === 'voc')) L2.push(act('Gắn ví dụ', async () => {
        const R = row, W = L.filter(z => z.k === 'voc').flatMap(z => z.r).filter(HD.lackEx).map(x => ({ w: x.w, p: x.p, m: x.m, e: x.e, was: x.e })); if (!W.length) { LMS.toast('Từ nào cũng đủ ba câu ví dụ rồi.'); return; } LMS.toast('Đang viết ví dụ cho ' + W.length + ' từ…'); let n = 0;
        try { n = await HD.examples(o.client, W, (i, all) => { if (i) LMS.toast('Đang viết, xong ' + i + '/' + all + ' từ…'); }); } catch (e) { LMS.toast(HD.say(e).replace(/ (?:Lát nữa|Mở Lý thuyết).*$/, ' Lát nữa bấm lại.')); return; } if (row !== R || !S) return; const key = (x, e) => x.w + '|' + x.m + '|' + e, m = new Map(W.map(x => [key(x, x.was), x.e]));
        S.parts.forEach(z => list(z.ly).forEach(y => { if (y.k === 'voc') y.r.forEach(x => { const e = m.get(key(x, x.e)); if (e) x.e = e; }); })); lySaid(null, inLy() ? { s: lySec, path: [] } : null); LMS.toast(n ? 'Đã gắn ví dụ cho ' + n + ' từ.' : 'AI chưa viết được câu nào. Bấm lại lần nữa.');
      }));
      if (LS.words(LS.pack(S.parts)).length) L2.push(act('Tạo giọng đọc', () => allSay(null, true)));
      if (s) L2.push(act('Câu kiểm nhanh', () => lyAct({ op: 'add', p: S.parts.indexOf(P), s: lySec, path: ['q', null] })), act('Mục mới', () => lyAct({ op: 'new', p: S.parts.indexOf(P), s: L.length - 1, v: s.k })), act(L.length > 1 ? 'Bỏ mục này' : 'Bỏ lý thuyết', async () => { if (!lyBlank(s) && !await LMS.confirm('Bỏ ' + (s.t || 'mục này') + '? Bấm Hoàn tác để lấy lại.', { ok: 'Bỏ' })) return; const i = L.indexOf(s); if (i < 0) return; L.splice(i, 1); if (!L.length) delete P.ly; lySaid(null, { s: Math.max(0, i - 1), path: [] }); }));
      if (s) L2[L2.length - 1].classList.add('sd-off'); const d = view.dd('Thêm', ...L2); d.firstChild.addEventListener('click', () => { if (d.classList.contains('is-on')) d.lastChild.scrollIntoView({ block: 'nearest' }); }); a.append(hardBtn(P), d, fi); if (HD.gramOn(S)) a.append(gramBtn());
      return bar;
    }
    function drawPart() {
      const P = S.parts[cur], L = []; if (!one() && !col() || !P) { ptl.replaceChildren(); return; } if (inLy()) { ptl.replaceChildren(lyBar(lyPart())); return; }
      const bar = kindBar(P), a = bar.querySelector('.sd-ka') || partActs(P); if (!a.isConnected && a.parentNode !== bar) bar.append(a); if (P.bank) a.prepend(btn('btn-soft sd-mini', 'Danh sách nối', () => onAct('bank'))); if (!prose() && (pas.hidden || S.texts)) a.prepend(btn('btn-soft sd-mini', 'Hình', () => onAct('picpart'))); L.push(bar);
      if (S.format !== 'ie' && S.parts.length > 1) a.append(btn('btn-soft sd-mini', 'Thứ tự', () => pop('Thứ tự các phần', () => S.parts.map((z, i) => { const r = el('div', 'sd-ord'), mv = (t, d) => { const b = btn('btn-soft sd-mini', t, () => movePart(i, i + d)); b.disabled = !S.parts[i + d]; b.setAttribute('aria-label', t + ': ' + OP.nameOf(z)); return b; }; r.append(el('b', '', OP.nameOf(z)), el('span', '', z.qs.length + ' câu'), mv('Lên', -1), mv('Xuống', 1)); r.title = 'Kéo để đổi chỗ'; return r; }).concat(el('p', 'sd-none', 'Kéo hàng để đổi chỗ.'), btn('sd-lk', 'Gom phần cùng nội dung', () => { if (locked()) return; const P0 = S.parts[cur]; if (!OP.group(S)) { LMS.toast('Các phần đã đứng gọn rồi.'); return; } cur = S.parts.indexOf(P0); pick = null; draw(1); changed(); if (view) { view.part(cur); view.touch(true); } if (popF) popF(); }))), 1));
      /* việc của cả phần gom vào ô Phần để hàng này còn chỗ cho Kiểu chữ, Bố cục, Làm bài */
      if (col()) a.querySelectorAll('.btn-soft').forEach(b => { if (b.textContent === 'Thêm phần') b.remove(); }); if (view && !prose() && !col()) { const L2 = [...a.children].filter(b => /^(?:Đổi tên|Chuyển bài|Thêm phần|Xóa phần|Thứ tự)$/.test(b.textContent)); if (L2.length) a.append(view.dd('Phần', ...L2)); }
      /* bố cục cột: hàng đầu là Nhập đáp án, Hình, ô Khác; nút riêng của dạng bài (Nhập script, Danh sách nối, Bảng) ở hàng hai */
      if (col() && view) { const B = [...a.children], rare = B.filter(b => /^(?:Đổi tên|Chuyển bài|Thứ tự|Loa|(?:Bỏ k|K)hung từ|Xóa phần)$/.test(b.textContent)).sort((x, y) => (x.textContent === 'Xóa phần') - (y.textContent === 'Xóa phần')); a.classList.add('is-3'); B.forEach(b => { if (!rare.includes(b)) b.classList.add(b.textContent === 'Nhập đáp án' ? 'k1' : /^Hình/.test(b.textContent) ? 'k2' : 'k4'); }); if (rare.length) { const d = view.dd('Khác', ...rare); a.append(d); d.firstChild.addEventListener('click', () => { if (d.classList.contains('is-on')) d.lastChild.scrollIntoView({ block: 'nearest' }); }); } }
      const lost = pas.hidden || prose() ? [] : OP.lost(P); if (lost.length && passage(P).paras.some(p => plain(p.h))) L.push(el('p', 'sd-lost', 'Bài đọc chưa có chỗ trống (' + lost.join('), (') + ').'));
      if (one() && !P.qs.length && !prose()) { const w = el('div', 'sd-ka l'), gs = S.format === 'gs'; w.append(el('span', 'sd-none', 'Phần này chưa có câu hỏi.'), btn('btn-soft sd-mini', gs ? 'Thêm câu trắc nghiệm' : 'Thêm câu', () => plusQ(P, 0))); if (gs) w.append(btn('btn-soft sd-mini', 'Thêm câu điền', () => plusQ(P, 0, true))); L.push(w); }
      const au = audioBox(P); if (au) L.push(au); ptl.replaceChildren(...L); if (view) requestAnimationFrame(view.home);
    }
    /* ô điền đặt trên hình (exam-spot.js). set: dời, đổi cỡ, che chữ gốc thì khung tự vẽ rồi, không tải lại */
    function spotAct(P, q, m) {
      const at = i => { const A = OP.spotPics(P), x = A.filter(z => z.src)[i]; return Math.max(0, A.indexOf(x)); }, box = s => ({ i: at(+list(s)[0]), x: s[1], y: s[2], w: s[3], h: s[4], c: s[5] });
      if (m.op === 'set') { if (!q.spot || !Array.isArray(m.s)) return; q.spot = OP.normSpot(box(m.s)); saveRow(); hist.note(S, 'spot' + q.n); steps(); return; }
      if (m.op === 'add') { if (!Array.isArray(m.s) || !P.qs.some(z => !z.spot) && locked()) return; const z = OP.spotAdd(S, P, box(m.s)); if (!z) return; ask = z; redraw(); view.ask(z, 'q'); return; }
      if (m.op === 'turn') { const k = view.qAt(m.to), z = k && P.qs.includes(k) ? k : null; if (!z || z === q || locked()) return; OP.spotTurn(q, z); ask = z; redraw(); view.ask(z); return; }
      if (m.op === 'mode') { OP.spotDrag(S, P, !!m.v); redraw(); view.ask(q); LMS.toast(m.v ? 'Học sinh kéo từ vào ô. Sửa từ ngay trên khung từ, thêm vài từ gây nhiễu nếu cần.' : 'Học sinh gõ từ vào ô.'); return; }
      if (m.op === 'del') { const n = numOf(q), i = P.qs.indexOf(q); if (row.used && !plain(q.stem) && locked()) return; const gone = OP.spotDel(S, P, q); ask = gone ? P.qs[Math.min(i, P.qs.length - 1)] || null : q; redraw(); view.ask(ask); LMS.toast((gone ? 'Đã bỏ ô và câu ' : 'Đã bỏ ô câu ') + n + '. Bấm Hoàn tác để lấy lại.'); }
    }
    const picsIn = T => [T, ...T.paras].reduce((n, h) => n + list(h.pic).length, 0);
    function tools() {
      const P = one() && S.parts[cur]; if (!P) return null; const q = P.qs.includes(ask) ? ask : null, i = P.qs.indexOf(q), free = q && !P.multi && P.mode !== 'cloze' && !P.sheet, mc = q && (S.format === 'ie' && P.kind === IE.KINDS[0] || OP.wide(P)), txt = !pas.hidden;
      let nt = false; try { nt = !!localStorage.gb_sd_notes; } catch (e) { /* bị chặn */ } return { q, head: { nm: S.nm || '', auto: o.nameOf(row) }, tabs: canName() ? S.parts.filter(Z => Z.qs.length).map(Z => [OP.nameOf(Z), Z.label]) : null, mv: S.parts.map(Z => Z.qs.length > 1 && !Z.multi && Z.mode !== 'cloze' && !Z.sheet ? Z.qs : []), notes: nt, grip: !!view && view.open, m: q ? q.n : 0, no: q ? String(numOf(q)) : '', exp: q ? q.exp || '' : '', read: P.mode === 'read', ev: q ? q.ev || '' : '', pics: q ? list(q.pic).length : 0, edit: !!q && !P.multi, move: !!q && OP.canCarve(S, P) && P.qs.length > 1, up: !!free && i > 0, down: !!free && i < P.qs.length - 1, optAdd: !!mc && q.opts.length < 8, optDel: mc && q.opts.length > 2 ? L8[q.opts.length - 1] : '', para: txt, picp: txt ? picsIn(prose() ? P : passage(P)) : 0 };
    }
    /* việc bấm trong trang đề */
    function onAct(k, q, m) {
      if (k === 'ly') { lyAct(m); return; } if (k === 'headname') { const v = str(m.v).replace(/\s+/g, ' ').trim().slice(0, 80); if (!v || v === o.nameOf(row)) delete S.nm; else S.nm = v; changed(); if (view) view.touch(true); return; } /* tên đề sửa ngay trên đầu trang đề */ if (k === 'tabgo') { const i = S.parts.indexOf(S.parts.filter(Z => Z.qs.length)[m.i]); if (i >= 0 && i !== cur) { cur = i; pick = null; draw(); view.part(i); } return; } if (k === 'tabname' || k === 'tabsort') { const L = S.parts.filter(Z => Z.qs.length), A = L[m.i], B = L[m.to]; if (!canName() || !A) return; if (k === 'tabname') dub(A, str(m.v)); else if (B && B !== A) movePart(S.parts.indexOf(A), S.parts.indexOf(B)); return; } /* hàng tab trên trang đề */ if (k === 'words') { const Z = S.parts[m.p]; if (Z && Z.words && Array.isArray(m.v)) { Z.words = m.v.map(w => [str(w[0]).slice(0, 5), str(w[1]).slice(0, 200)]); let hit = false; if (Array.isArray(m.r)) Z.qs.forEach(z => { const t = m.r.find(x => x[0] && x[1] && x[0].trim().toLowerCase() === z.ans.trim().toLowerCase()); if (t) { z.ans = String(t[1]).trim(); hit = true; } }); saveRow(); hist.note(S, hit ? null : 'words' + m.p); steps(); if (hit) { draw(1); if (view) view.touch(true); } } return; }
      if (k === 'say') { const w = String(m.v || ''), Z = S.parts[cur]; if (Z && SAY.WORD.test(w)) hearW(Z, w); return; } if (k === 'notes') { try { localStorage.gb_sd_notes = m.v ? '1' : ''; } catch (e) { /* bị chặn: chỉ nhớ tới lần vẽ kế */ } return; }
      if (k === 'line') { const x = q && S.parts.find(z => z.qs.includes(q)); const v = view; (x ? lineOf(x, q) : Promise.resolve('')).then(u => { if (v && v === view) v.line(m.n, u); }, () => { if (v && v === view) v.line(m.n, ''); }); return; }
      const P = q ? S.parts.find(z => z.qs.includes(q)) : S.parts[cur], T = P && passage(P), i = q ? P.qs.indexOf(q) : -1; if (!P) return; if (q && k !== 'exp') { ask = q; cur = S.parts.indexOf(P); }
      if (k === 'spot') { if (q) spotAct(P, q, m); return; } if (k === 'exp') { q.exp = String(m.v); edited(P, q, 'exp'); } else if (k === 'undo') step(m.v); else if (k === 'add') plusQ(P, i + 1); else if (k === 'del') minusQ(P, q); else if (k === 'move') moveOut(q);
      else if (k === 'up' || k === 'down') { moveQ(i, i + (k === 'up' ? -1 : 1)); if (one()) view.ask(q); } else if (k === 'sort') { if (P.qs[m.to] && m.to !== i) { moveQ(i, m.to); view.ask(q); } }
      else if (k === 'optadd') { q.opts.push(''); redraw(); view.ask(q); } else if (k === 'optdel') { const l = L8[q.opts.length - 1]; if (OP.wide(P) && q.key.split(' ').includes(l)) OP.toggle(S, P, q, l); q.opts.pop(); q.key = q.key.split(' ').filter(z => z !== l).join(' '); redraw(); view.ask(q); }
      else if (k === 'pic') pop('Hình của câu ' + numOf(q), () => [dan(q)]); else if (k === 'picpart') pop('Hình của phần ' + OP.nameOf(P), () => [dan(P)]); else if (k === 'bank') pop('Danh sách nối', () => [bankBox(P)]);
      else if (k === 'picp') pop('Hình trong bài đọc', () => { const H = prose() ? P : T; return [dan(H), ...H.paras.map((p, z) => { const b = picBox(p); if (b) b.prepend(el('b', '', 'Dưới đoạn ' + (z + 1))); return b; }).filter(Boolean)]; });
      else if (k === 'addpara') { T.paras.push({ h: '', src: false }); redraw(); view.ask(null, 'para'); } else if (k === 'delpara') { if (T.paras[m.i] && !plain(T.paras[m.i].h) && !list(T.paras[m.i].pic).length) { T.paras.splice(m.i, 1); redraw(); } }
      else if (k === 'paste') { if (T.paras[m.i] && OP.paste(T, m.i, m.v)) redraw(); } else if (k === 'files') { const f = [...m.files]; if (f.every(isPic)) addPics(q || (m.i >= 0 && T.paras[m.i]) || (pas.hidden ? P : T), f); else takeFiles(f, qbox); }
    }
    function drawQs() {
      const P = S.parts[cur], ie = S.format === 'ie', gs = S.format === 'gs' || ie; qbox.replaceChildren(); qbox.hidden = prose(); if (qbox.hidden) return;
      if (!col()) qbox.append(kindBar(P));
      qbox.append(ed('sd-lead', P.lead, h => { P.lead = h; }, 'Gõ lời dẫn'));
      const au = col() ? null : audioBox(P); if (au) qbox.append(au); if (pas.hidden || S.texts) qbox.append(picBox(P, true)); if (P.bank) qbox.append(bankBox(P)); if (P.words) qbox.append(wordBox(P)); if (P.sheet) qbox.append(sheetBox(P));
      if (!P.qs.length) { const w = el('div', 'sd-ka l'); w.append(btn('btn-soft sd-mini', gs && !ie ? 'Thêm câu trắc nghiệm' : 'Thêm câu', () => plusQ(P, 0))); if (gs && !ie) w.append(btn('btn-soft sd-mini', 'Thêm câu điền', () => plusQ(P, 0, true))); qbox.append(el('p', 'sd-none', 'Phần này không có câu hỏi.'), w); }
      if (!P.qs.includes(ask)) ask = P.qs[0] || null;
      P.qs.forEach(q => {
        const r = el('div', 'sd-q' + (q.key || q.ans.trim() || (!q.opts.length && X.free(P)) ? '' : ' nk') + (/^Key /.test(q.note || '') ? ' bad' : '') + (OP.wide(P) && q.key.length < 3 ? ' nk' : '')), b = el('div'), os = el('div', 'sd-os' + (q.opts.some(x => plain(x).length > 34) ? ' w' : '')); r.id = 'sd-q' + q.n; r.classList.toggle('now', q === ask); const nb = el('div', 'sd-n', numOf(q)); if (P.mode !== 'cloze' && P.qs.length > 1 && !P.sheet && !P.multi) { nb.classList.add('mv'); nb.tabIndex = 0; nb.title = 'Kéo để đổi vị trí'; nb.setAttribute('role', 'button'); nb.setAttribute('aria-label', 'Câu ' + numOf(q) + ', kéo hoặc Alt và mũi tên để đổi vị trí'); } r.append(nb, b);
        if (P.mode !== 'cloze' && !P.multi && (!P.sheet || q.stem)) b.append(ed('sd-st' + (P.mode === 'order' ? ' lite' : ''), q.stem, h => { q.stem = h; }, 'Gõ câu hỏi'));
        if (OP.rooted(P)) { const w = el('div', 'sd-rt'), i = el('input'); i.value = q.root || ''; i.maxLength = 40; i.spellcheck = false; i.placeholder = 'beauty'; i.setAttribute('aria-label', 'Từ gốc câu ' + numOf(q)); i.oninput = () => { q.root = i.value.trim(); if (!q.root) delete q.root; changed(i); }; w.append(el('b', '', 'Từ gốc'), i); b.append(w); }
        const pb = picBox(q); if (pb) b.append(pb);
        q.opts.forEach((x, i) => {
          if (ie) { os.append(...ieOpt(P, q, x, i, r, os)); return; }
          const L = L8[i], w = el('div', 'sd-o' + (q.key.split(' ').includes(L) ? ' y' : '')), c = btn('', L, () => { if (OP.wide(P)) { OP.toggle(S, P, q, L); draw(1); changed(); return; } q.key = L; q.clash = ''; q.note = ''; r.classList.remove('nk'); [...os.children].forEach((z, j) => { z.classList.toggle('y', j === i); z.firstChild.setAttribute('aria-pressed', j === i); }); changed(); });
          c.title = 'Chọn ' + L + ' làm đáp án đúng'; c.setAttribute('aria-label', 'Câu ' + numOf(q) + ', đáp án ' + L); c.setAttribute('aria-pressed', q.key.split(' ').includes(L)); grab(c, P, q); w.append(c, ed('', x, h => { q.opts[i] = h; }, 'Đáp án ' + L)); os.append(w);
        });
        if (ie && P.kind === IE.KINDS[0] || OP.wide(P)) { const m = el('div', 'sd-more'); if (q.opts.length < 8) m.append(btn('sd-lk', 'Thêm lựa chọn', () => { q.opts.push(''); draw(1); changed(); })); if (q.opts.length > 2) m.append(btn('sd-lk', 'Bỏ ' + L8[q.opts.length - 1], () => { const l = L8[q.opts.length - 1]; q.opts.pop(); q.key = q.key.split(' ').filter(k => k !== l).join(' '); draw(1); changed(); })); os.append(m); }
        if (P.bank) { os.classList.add('w'); os.append(P.multi ? el('p', 'sd-said', q.key ? 'Đáp án ' + q.key : 'Chưa có đáp án') : bankKey(P, q, r)); }
        else if (!q.opts.length && P.kind !== 'Viết đoạn') { const w = el('div', 'sd-an'), op = X.openOf(P), a = ed('', '', () => {}, op === 'dict' ? 'Câu máy đọc, cũng là đáp án' : op ? 'Để trống được' : 'Gõ đáp án, nhiều đáp án cách bằng " / "'); a.textContent = q.ans; delete a.dataset.fm; /* chữ trơn, không định dạng */ a.setAttribute('aria-label', 'Đáp án câu ' + numOf(q)); a.addEventListener('input', () => { q.ans = plain(clean(a.innerHTML)).trim(); q.note = ''; r.classList.toggle('nk', !q.ans && !X.free(P)); changed(a); }); w.append(el('b', '', op === 'dict' ? 'Script' : op === 'text' ? 'Bản mẫu' : op ? 'Gợi ý' : 'Đáp án'), a); os.append(w); os.classList.add('w'); }
        const x = el('div', 'sd-ex'), g = el('div', 'r'), t = ed('', '', () => {}, 'Chưa có'); t.textContent = q.exp; delete t.dataset.fm; t.addEventListener('input', () => { q.exp = t.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); changed(t); }); g.append(el('b', '', 'Giải thích'), t); x.append(g);
        const pf = picFile('Thêm hình', true, f => addPics(q, f));
        if (P.mode === 'read') {
          const v = el('div', 'r'), d = el('div'); v.append(el('b', '', 'Dẫn chứng'), d);
          d.append(btn('sd-lk' + (q.ev ? ' ev' : ''), q.ev ? '“' + q.ev + '”' : 'Gắn câu trong bài đọc', () => {
            if (view && view.on && !onSide()) view.set('edit'); /* gắn dẫn chứng cần bài đọc ở Khung soạn */
            if (!q.ev) { pick = q; last = null; draw(1); pas.scrollTop = cols.scrollTop = 0; if (innerWidth < 1024) pas.scrollIntoView({ block: 'start' }); return; }
            const m = pas.querySelector('mark[data-q="' + q.n + '"]'); if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); m.classList.add('hot'); setTimeout(() => m.classList.remove('hot'), 1500); }
          }));
          if (q.ev) v.append(btn('sd-lk', 'Bỏ', () => { q.ev = ''; passage(P).paras.forEach(p => { const z = el('div'); z.innerHTML = clean(p.h); z.querySelectorAll('mark[data-q="' + q.n + '"]').forEach(m => m.replaceWith(...m.childNodes)); p.h = clean(z.innerHTML); }); draw(1); changed(); }));
          x.append(v);
        }
        if (!P.multi) { const w = el('div', 'sd-qa'), a = btn('sd-lk', 'Thêm câu', () => plusQ(P, P.qs.indexOf(q) + 1)), d = btn('sd-lk', 'Xóa câu', () => minusQ(P, q)); a.setAttribute('aria-label', 'Thêm câu sau câu ' + numOf(q)); d.setAttribute('aria-label', 'Xóa câu ' + numOf(q)); w.append(pf, a, d); if (OP.canCarve(S, P) && P.qs.length > 1) { const mv = btn('sd-lk', 'Chuyển câu', () => { cur = S.parts.indexOf(P); moveOut(q); }); mv.setAttribute('aria-label', 'Chuyển câu ' + numOf(q) + ' sang phần khác'); w.append(mv); } x.append(w); } else x.append(pf);
        b.append(os, x); qbox.append(r);
      });
      if (view) view.tools();
    }

    /* ---- IELTS: lựa chọn, danh sách nối, ghi chú và bảng ---- */
    function ieOpt(P, q, x, i, r, os) {
      const L = L8[i], has = () => q.key.split(' ').includes(L), tf = /True|Yes/.test(P.kind), w = el('div', 'sd-o' + (has() ? ' y' : ''));
      const c = btn('', L, () => { q.key = P.any ? (has() ? q.key.split(' ').filter(k => k !== L) : q.key.split(' ').concat(L)).filter(Boolean).sort().join(' ') : L; q.note = ''; r.classList.toggle('nk', !q.key); [...os.querySelectorAll('.sd-o')].forEach((z, j) => { const y = q.key.split(' ').includes(L8[j]); z.classList.toggle('y', y); z.firstChild.setAttribute('aria-pressed', y); }); changed(); });
      c.title = 'Chọn ' + (tf ? plain(x) : L) + ' làm đáp án đúng'; c.setAttribute('aria-label', 'Câu ' + q.n + ', đáp án ' + (tf ? plain(x) : L)); c.setAttribute('aria-pressed', has()); grab(c, P, q); w.append(c, tf ? el('div', 'sd-tf', plain(x)) : ed('', x, h => { q.opts[i] = h; }, 'Đáp án ' + L)); return [w];
    }
    const nextLab = P => { const L = P.bank.map(b => b[0]), low = L.length && L.every(x => /^[ivx]+$/.test(x)), num = L.length && L.every(x => /^\d+$/.test(x)), R = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv']; for (let i = 0; i < 15; i++) { const z = low ? R[i] : num ? String(i + 1) : 'ABCDEFGHIJKLMNO'[i]; if (!L.includes(z)) return z; } return ''; };
    /* bỏ một mục trong danh sách: câu đang chọn mục đó thành chưa có đáp án */
    function bankBox(P) {
      const w = el('div', 'sd-bank'); w.append(ed('sd-bt', P.bankTitle || '', h => { P.bankTitle = h; }, 'Tên danh sách')); const used = l => P.qs.find(q => q.key === l);
      P.bank.forEach((b, i) => {
        const l = b[0], row = el('div', 'sd-o' + (P.multi && used(l) ? ' y' : '')); let t;
        if (P.multi) { t = btn('', l, () => { const u = used(l), free = P.qs.find(q => !q.key); if (u) u.key = ''; else if (free) { free.key = l; free.note = ''; } else { LMS.toast('Đã đủ ' + P.qs.length + ' đáp án, bỏ bớt một cái trước.'); return; } draw(1); changed(); }); t.setAttribute('aria-pressed', !!used(l)); t.title = 'Chọn ' + l + ' làm đáp án đúng'; } else { t = el('b', 'sd-bl', l); t.tabIndex = 0; } reName(t, P, l);
        grab(t, P, null);
        const x = btn('sd-lk', 'Bỏ', () => { P.bank.splice(i, 1); P.qs.forEach(q => { if (q.key === l) q.key = ''; }); draw(1); changed(); }); x.setAttribute('aria-label', 'Bỏ ' + l + ' khỏi danh sách'); row.append(t, ed('', b[1], h => { b[1] = h; }, 'Nội dung ' + l), x); w.append(row);
      });
      const l = nextLab(P); if (l) w.append(btn('sd-lk', 'Thêm ' + l, () => { P.bank.push([l, '']); draw(1); changed(); })); return w;
    }
    /* đổi nhãn nối ngay trên nút: bấm đúp rồi gõ, Enter là xong, Esc là thôi */
    function reName(t, P, l, back) {
      t.title = (t.title ? t.title + '. ' : '') + 'Bấm đúp để đổi nhãn'; t.addEventListener('dblclick', e => {
        e.preventDefault(); if (t.isContentEditable || locked()) return; if (back) back(); t.contentEditable = 'true'; t.focus(); getSelection().selectAllChildren(t); let done = false;
        const end = ok => { if (done) return; done = true; const v = t.textContent.trim(); t.contentEditable = 'false'; if (ok && OP.relabel(P, l, v)) { draw(1); changed(); if (view) view.touch(true); } else { t.textContent = l; if (ok && v !== l) LMS.toast('Nhãn chỉ gồm chữ hoặc số, tối đa 5 ký tự.'); } };
        t.addEventListener('keydown', k => { if (done) return; k.stopPropagation(); if (k.key === 'Enter' || k.key === 'Escape') { k.preventDefault(); end(k.key === 'Enter'); } }); t.addEventListener('blur', () => end(true), { once: true });
      });
    }
    /* khung từ kéo thả ở Khung soạn; trên trang đề thì gõ thẳng lên nút (exam-words.js) */
    function wordBox(P) {
      const w = el('div', 'sd-bank'), label = P.words.some(x => x[0]); w.append(el('b', 'sd-bt', 'Khung từ'));
      P.words.forEach((x, i) => { const r = el('div', 'sd-o'), a = el('input'), b = el('input'); a.value = x[0]; a.maxLength = 5; a.placeholder = '–'; a.setAttribute('aria-label', 'Nhãn từ ' + (i + 1)); a.oninput = () => { x[0] = a.value.trim(); changed(a); }; b.value = x[1]; b.placeholder = 'Gõ từ'; b.setAttribute('aria-label', 'Từ ' + (i + 1)); b.oninput = () => { x[1] = b.value; changed(b); }; const d = btn('sd-lk', 'Bỏ', () => { P.words.splice(i, 1); draw(1); changed(); }); d.setAttribute('aria-label', 'Bỏ từ ' + (i + 1)); r.append(a, b, d); w.append(r); });
      w.append(btn('sd-lk', 'Thêm từ', () => { P.words.push([label ? 'abcdefghijklmnopqrstuvwxyz'[P.words.length] || '' : '', '']); draw(1); changed(); const L = qbox.querySelectorAll('.sd-bank .sd-o'); if (L.length) L[L.length - 1].children[1].focus(); })); return w;
    }
    function bankKey(P, q, r) {
      const w = el('div', 'sd-bk'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Đáp án câu ' + q.n);
      P.bank.forEach(b => { const c = btn('', b[0], () => { q.key = b[0]; q.note = ''; r.classList.remove('nk'); [...w.children].forEach(z => z.setAttribute('aria-pressed', z === c)); changed(); }); c.setAttribute('aria-pressed', q.key === b[0]); c.title = plain(b[1]).slice(0, 90) || 'Chọn ' + b[0]; let was = q.key, t0 = 0; c.addEventListener('pointerdown', () => { if (Date.now() - t0 > 600) was = q.key; t0 = Date.now(); }); reName(c, P, b[0], () => { q.key = was; }); w.append(c); }); return w;
    }
    /* bảng: các dòng liền nhau có cùng số bảng; còn lại là từng dòng ghi chú */
    function sheetBox(P) {
      const w = el('div', 'sd-sheet'), one = r => ed('', r.h, h => { r.h = h; }, r.c ? 'Ô trống' : 'Dòng trống'), again1 = () => { draw(1); changed(); if (view) view.touch(true); if (w.isConnected) w.replaceWith(sheetBox(P)); }, cutG = (no, d, at) => { if (locked()) return; if (OP.gridDel(P, no, d, at)) again1(); else LMS.toast((d === 1 ? 'Hàng' : 'Cột') + ' này có câu hỏi, xóa câu trước.'); }; let i = 0;
      while (i < P.sheet.length) {
        const r = P.sheet[i]; if (!r.c) { w.append(one(r)); i++; continue; }
        const t = el('table'), rows = {}; for (; i < P.sheet.length && P.sheet[i].c && P.sheet[i].c[0] === r.c[0]; i++) { const z = P.sheet[i], [, a, b] = z.c; const tr = rows[a] || (rows[a] = {}); (tr[b] = tr[b] || []).push(z); }
        const max = Math.max(...Object.values(rows).flatMap(x => Object.keys(x).map(Number))); Object.keys(rows).map(Number).sort((a, b) => a - b).forEach(a => { const tr = el('tr'); for (let b = 0; b <= max; b++) { const td = el('td'); (rows[a][b] || []).forEach(z => td.append(one(z))); tr.append(td); } const no = r.c[0], k = el('td', 'k'), add = btn('sd-lk', 'Thêm', () => { if (locked()) return; OP.gridAdd(P, no, 1, a); again1(); }), del = btn('sd-lk', 'Xóa', () => cutG(no, 1, a)); add.setAttribute('aria-label', 'Thêm hàng sau hàng ' + (a + 1)); del.setAttribute('aria-label', 'Xóa hàng ' + (a + 1)); k.append(add, del); tr.append(k); t.append(tr); });
        { const no = r.c[0], tr = el('tr'); for (let b = 0; b <= max; b++) { const td = el('td', 'k'), add = btn('sd-lk', 'Thêm', () => { if (locked()) return; OP.gridAdd(P, no, 2, b); again1(); }), del = btn('sd-lk', 'Xóa', () => cutG(no, 2, b)); add.setAttribute('aria-label', 'Thêm cột sau cột ' + (b + 1)); del.setAttribute('aria-label', 'Xóa cột ' + (b + 1)); td.append(add, del); tr.append(td); } t.append(tr); } const bx = el('div', 'sd-tw'); bx.append(t); w.append(bx);
      } return w;
    }

    /* ---- bôi đen: gắn dẫn chứng, hoặc hiện thanh B I U ---- */
    bar = el('div'); bar.id = 'sd-bar'; bar.hidden = true; [['bold', 'In đậm', 'b', 'B'], ['italic', 'In nghiêng', 'i', 'I'], ['underline', 'Gạch chân', 'u', 'U']].forEach(([c, t, g, x]) => { const b = btn('', null, null); b.title = t; b.setAttribute('aria-label', t); b.dataset.c = c; b.append(el(g, '', x)); bar.append(b); });
    bar.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('button'); if (b) document.execCommand(b.dataset.c); }); document.body.append(bar);
    document.addEventListener('scroll', () => { bar.hidden = true; }, true);
    const area = () => { const s = getSelection(); if (!S || root.hidden || !s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0), up = n => (n.nodeType === 1 ? n : n.parentNode).closest('.sd-pane [contenteditable]'), a = up(r.startContainer); return a && a === up(r.endContainer) ? { a, r } : null; };
    document.addEventListener('selectionchange', () => { const z = pick && area(); if (z && z.a.closest('.sd-p')) last = { a: z.a, r: z.r.cloneRange() }; });
    document.addEventListener('pointerup', e => { if (e.target.closest && e.target.closest('#sd-bar,.sd-pick')) return; setTimeout(() => {
      const z = area(); if (!z) { bar.hidden = true; return; }
      if (pick) { if (e.pointerType === 'mouse' && z.a.closest('.sd-p')) tag(z); return; }
      const b = z.r.getBoundingClientRect(), k = zoom(); bar.hidden = false; bar.style.left = Math.min(innerWidth / k - 116, Math.max(8, (b.left + b.width / 2) / k - 54)) + 'px'; bar.style.top = Math.max(8, b.top / k - 46) + 'px';
    }, 0); });
    function tag(z) {
      if (!pick || !z || !z.a.isConnected) return;
      /* nới ra cho trọn chữ, bỏ khoảng trắng hai đầu */
      const { a, r } = z, w = /[\p{L}\p{N}'’-]/u, c = r.startContainer, e = r.endContainer; let i = r.startOffset, j = r.endOffset;
      if (c.nodeType === 3) { while (i < c.data.length && /\s/.test(c.data[i])) i++; while (i > 0 && w.test(c.data[i - 1]) && w.test(c.data[i] || '')) i--; r.setStart(c, i); }
      if (e.nodeType === 3) { while (j > 0 && /\s/.test(e.data[j - 1])) j--; while (j < e.data.length && w.test(e.data[j]) && w.test(e.data[j - 1] || '')) j++; r.setEnd(e, j); }
      if (r.toString().trim().length < 3) return;
      const m = el('mark'), P = S.parts[cur]; m.dataset.q = pick.n; m.append(r.extractContents()); r.insertNode(m); passage(P).paras[+a.closest('.sd-p').dataset.i].h = clean(a.innerHTML); const q0 = pick; pick = null; last = null; getSelection().removeAllRanges(); syncEv(P); draw(1); changed(); if (onSide()) goQ(q0);
    }

    /* ---- đăng, cập nhật, cài đặt sau khi đăng ---- */
    /* Đề đăng trước khi có loa, hoặc còn từ chưa tạo được giọng: vẫn cho bấm Cập nhật dù không sửa gì */
    const noSay = () => { const l = row.live; return !!l && S.format !== 'ie' && S.format !== 'ly' && (l.say ? l.say.some(x => Object.values(x[2]).some(u => !u)) : S.parts.some(P => SAY.on(P) && Object.keys(SAY.words(P)).length > 0)); };
    const pend = () => !row.published_at || store.rev(row.id) !== row.published_rev || !store.clean(row.id) || noSay();
    function pubState() { if (!pubEl) return; pubEl.textContent = row.published_at ? 'Cập nhật' : 'Đăng'; pubEl.disabled = !row.id || !pend(); pubEl.title = !row.published_at ? '' : pend() ? 'Học sinh vẫn thấy bản cũ cho tới khi bấm' : 'Học sinh đang thấy đúng bản này'; }
    const ids = r => [r.mock_id, r.practice_id].filter(Boolean), tell = async q => { const r = await q; if (r.error) throw r.error; return r.data || []; };
    async function usage(r) {
      try {
        const [q, a, w] = await Promise.all([o.client.from('submissions').select('id').in('assignment_id', ids(r)).limit(1), o.client.from('assignments').select('id,is_active').in('id', ids(r)), S.skill === 'Writing' ? o.client.from('writing_submissions').select('id').in('assignment_id', ids(r)).limit(1) : { data: [] }]);
        if (!q.error && !w.error) r.used = (q.data || []).length + (w.data || []).length; if (!a.error) { r.off = !!(a.data || []).length && a.data.every(x => !x.is_active); if (row === r) offTag(); }
      } catch (e) { /* server vẫn chặn lúc cập nhật */ }
    }
    const offTag = () => { if (offEl) offEl.hidden = !(row && row.off); };
    /* ---- gỡ đề: ẩn với học sinh trước, rồi mới xem đã có ai làm chưa. Có rồi thì chỉ ẩn, điểm giữ nguyên; chưa có thì bỏ bài trong kho và đưa về nháp ---- */
    const made = async L => { if (!L.length) return false; for (const t of ['submissions', 'writing_submissions', 'grades', 'assignment_drafts']) if ((await tell(o.client.from(t).select('assignment_id').in('assignment_id', L).limit(1))).length) return true; return false; };
    async function takeDown() {
      const r = row, c = o.client, L = ids(r), page = PB.meta(S, r).page;
      try {
        let had = await made(L); if (row !== r) return; closeWin(); if (!await LMS.confirm(had ? 'Gỡ ' + o.nameOf(r) + '? Đã có em làm nên đề chỉ ẩn đi, bài và điểm giữ nguyên.' : 'Gỡ ' + o.nameOf(r) + '? Chưa có em nào làm nên đề về lại nháp, lớp đã giao phải giao lại.', { ok: 'Gỡ đề' }) || row !== r) return;
        if (L.length) await tell(c.from('assignments').update({ is_active: false }).in('id', L)); had = had || await made(L);
        if (had) { r.off = true; offTag(); o.published(r); LMS.toast('Đã gỡ, học sinh không còn thấy đề.'); return; }
        if (L.length) await tell(c.from('assignments').delete().in('id', L)); await tell(c.from('library_items').delete().like('url', '%' + page + '-inclass.html?d=' + r.id));
        const bare = { published_at: null, published_rev: null, live: null, live_teacher: null, code: null, mock_id: null, practice_id: null }; await tell(c.from('exam_docs').update(bare).eq('id', r.id)); Object.assign(r, bare, { used: 0, off: false });
        o.published(r); if (row === r) edit(1); LMS.toast('Đã gỡ, đề về lại nháp.');
      } catch (e) { LMS.toast('Chưa gỡ xong. ' + err(e)); if (row === r) usage(r); }
    }
    async function bringBack() { const r = row; try { await tell(o.client.from('assignments').update({ is_active: true }).in('id', ids(r))); r.off = false; offTag(); closeWin(); o.published(r); LMS.toast('Đã hiện lại cho các lớp đã giao.'); } catch (e) { LMS.toast(err(e)); } }
    async function saved() { await store.flush(); if (!store.clean(row.id)) throw new Error('unsaved'); }
    /* bỏ các câu trống khỏi nháp ngay lúc đăng, để số câu ở nháp và bản học sinh khớp nhau; Hoàn tác được */
    const cutBlanks = () => { if (row.used || !OP.dropBlanks(S)) return; ask = null; pick = null; redraw(); };
    const pubErr = e => e.message === 'unsaved' ? 'Chưa lưu được bản nháp, chờ có mạng rồi thử lại.' : PB.why(e) || err(e);
    async function publish() {
      if (!PB.can(S, row)) { LMS.toast(S.skill === 'Speaking' ? 'Speaking chưa có trang làm bài nên chưa đăng được.' : 'Đặt số cho đề rồi mới đăng được.'); return; }
      if (sending || up) { LMS.toast('Đang tải ' + (up ? 'hình' : 'audio') + ' lên, chờ một chút.'); return; }
      if (issues().some(x => x.block)) { showIssues(1); return; }
      const id = row.id, first = !row.published_at; let K, chg = [];
      pubEl.disabled = true;
      try {
        await saved(); await usage(row); K = PB.pack(S, row);
        if (!first && row.used) { const m = PB.shuffled(row.live, K.live); if (m.length) { LMS.toast('Đã có em nộp bài, không đổi thứ tự câu được (câu ' + m.slice(0, 4).join(', ') + ').'); return; } if (PB.moved(row.live, K.live)) { LMS.toast('Đã có em nộp bài, không thêm, bớt câu dịch, câu thu âm được.'); return; } }
        if (!first && S.format !== 'ly' && !K.live.only) chg = (await PB.preview(o.client, id, K)).changed || [];
      } catch (e) { LMS.toast(pubErr(e)); return; } finally { if (row && row.id === id) pubState(); }
      if (!row || row.id !== id) return;
      const b = el('div', 'sd-pub'), er = el('p', 'sd-err'); er.setAttribute('role', 'alert');
      const run = (t, cls, regrade) => { const z = btn(cls, t, async () => {
        [...document.querySelectorAll('#sd-dlg .acts button')].forEach(q => { q.disabled = true; }); er.textContent = '';
        try {
          cutBlanks(); await saved(); K = PB.pack(S, row); const rv = store.rev(id), r = await PB.send(o.client, id, rv, K, regrade); if (!row || row.id !== id) return;
          Object.assign(row, { published_at: row.published_at || new Date().toISOString(), published_rev: rv, live: K.live, code: r.code, mock_id: r.mock_id, practice_id: r.practice_id }); closeWin(); edit(1); o.published(row);
          LMS.toast(r.lyoff ? 'Đã cập nhật, nhưng chế độ Lý thuyết chưa đổi. Bấm Cập nhật lại sau.' : r.left ? 'Đã cập nhật, nhưng chưa bỏ được phần đã tắt khỏi kho. Thử lại sau.' : r.regraded ? 'Đã cập nhật, đổi điểm ' + r.regraded + ' bài.' : 'Đã cập nhật.');
        } catch (e) { er.textContent = pubErr(e); [...document.querySelectorAll('#sd-dlg .acts button')].forEach(q => { q.disabled = false; }); }
      }); return z; };
      if (first) { /* lần đầu: cửa sổ Đăng là hộp Giao bài ở library.js thêm phần Cài đặt, đăng xong giao luôn cho lớp đã chọn (Bảo yêu cầu 28/12/2026) */
        const ly = S.format === 'ly' || !!K.live.only, pre = K.meta.pre || '', R = row; b.append(...options());
        o.publish({ row: R, name: o.nameOf(R), opts: ly ? null : b, sum: optSum, way: () => ly ? '' : S.way || '', items: ly ? [['Lý thuyết', 'lesson']] : [[pre + 'Mock', 'homework'], [pre + 'Practice', 'lesson']], err: pubErr, ok: () => row === R,
          send: async () => { cutBlanks(); await saved(); K = PB.pack(S, R); const rv = store.rev(id), r = await PB.send(o.client, id, rv, K, null); Object.assign(R, { published_at: new Date().toISOString(), published_rev: rv, live: K.live, code: r.code, mock_id: r.mock_id, practice_id: r.practice_id }); if (row === R) edit(1); if (r.lyoff) LMS.toast('Đã đăng, nhưng chế độ Lý thuyết chưa hiện. Sửa một chữ rồi bấm Cập nhật.'); if (r.left) LMS.toast('Chưa bỏ được phần đã tắt khỏi kho, bấm Cập nhật để thử lại.'); await o.published(R); return R; },
          done: given => { if (row === R && !given) settings(1); } }); return; }
      if (!chg.length) { b.append(el('p', '', row.off ? 'Đề đang gỡ, học sinh chưa thấy.' : 'Học sinh sẽ thấy bản vừa sửa.'), el('p', '', S.format === 'ly' || K.live.only ? '' : row.used ? 'Điểm đã có giữ nguyên.' : 'Chưa có em nào nộp bài.'), er); win('Cập nhật ' + o.nameOf(row), b, [closer('Hủy'), run('Cập nhật', 'btn-primary', false)]); return; }
      b.append(el('p', '', 'Đáp án mới làm đổi điểm ' + chg.length + ' bài đã nộp:')); const l = el('div', 'sd-chg');
      chg.forEach(x => { const r = el('div'); r.append(el('b', '', x.name), el('span', '', x.cls + ' · ' + (x.kind === 'lesson' ? 'Practice Mode' : 'Test Mode')), el('span', 'n', x.old + ' → ' + x.new)); l.append(r); }); b.append(l, er);
      win('Cập nhật ' + o.nameOf(row), b, [closer('Hủy'), run('Giữ điểm cũ', 'btn-soft', false), run('Chấm lại', 'btn-primary', true)]);
    }
    /* Các mục chọn của đề, dùng chung cho cửa sổ Đăng và Cài đặt: mỗi mục một hàng, đổi là lưu vào nháp; đề đã đăng thì bấm Cập nhật mới áp dụng.
       Số phút không có ở IELTS Listening (theo audio); xáo đáp án chỉ mở cho đề PB.canMix; Writing không có đáp án để hiện */
    function options() {
      const L = [], ie = S.format === 'ie', wr = ie && S.skill === 'Writing', row1 = (t, e) => { const l = el('label', 'sd-opt'); l.append(el('b', '', t), e); L.push(l); return l; }, note = el('p', 'sd-none'), pick1 = (t, O, v, f) => { const s = el('select'); O.forEach(x => s.append(new Option(x[1], x[0]))); s.value = v; s.onchange = () => { f(s.value); changed(s); say(); if (optTell) optTell(); }; row1(t, s); return s; }, flag = (k, v) => { if (v) S[k] = v; else delete S[k]; };
      const say = () => { const n = S.parts.reduce((k, P) => k + P.qs.length, 0), m = S.mix ? PB.mixed(S) : 0; note.textContent = [S.mix && PB.canMix(S) ? 'Test Mode xáo ' + m + ' câu' + (n > m ? ', ' + (n - m) + ' câu giữ nguyên.' : '.') : '', row.published_at && pend() ? 'Bấm Cập nhật để áp dụng.' : ''].filter(Boolean).join(' '); note.hidden = !note.textContent; };
      /* chia theo chế độ (Bảo yêu cầu 31/12/2026): mục nào của Practice, Mock, Lý thuyết, In-class nằm dưới tên chế độ đó */
      const head1 = (t, c) => { const h = el('h3', 'sd-oh ' + c, t); L.push(h); }, SEE = [['', 'Không'], ['now', 'Sau khi nộp'], ['due', 'Sau hạn làm']];
      /* bài có chế độ nào (Bảo yêu cầu 31/12/2026): tick cho cả bài, ít nhất một chế độ. Bảng tick từng phần để đóng, bấm Chọn từng phần mới mở, bỏ chọn là về đủ phần */
      const NM = { p: 'Practice Mode', m: 'Test Mode' }, A = PB.canSplit(S) ? PB.units(S) : [], off = c => !!S.way && S.way !== c, ROWS = [], G = { p: [], m: [] };
      const tick = (c, name, on, f) => { const z = el('button', 'sd-tk'); z.type = 'button'; z.dataset.c = c; z.setAttribute('role', 'checkbox'); z.setAttribute('aria-label', name + ', ' + NM[c]); z.setAttribute('aria-checked', on); z.onclick = async () => { const v = z.getAttribute('aria-checked') !== 'true'; if (await f(v) === false) return; z.setAttribute('aria-checked', v); sync(); changed(z); say(); if (optTell) optTell(); }; return z; };
      const sync = () => { ROWS.forEach(r => r.querySelectorAll('.sd-tk').forEach(z => { z.style.visibility = off(z.dataset.c) ? 'hidden' : ''; })); Object.keys(G).forEach(c => G[c].forEach(x => { x.hidden = off(c); })); };
      { const h = el('div', 'sd-use sd-useh'), r = el('div', 'sd-use sd-way'); h.append(el('b', '', 'Chế độ'), ...PB.VERS.map(([, c]) => el('span', c, NM[c])));
        r.append(el('b', '', 'Cả bài'), ...PB.VERS.map(([, c]) => tick(c, 'Cả bài', !off(c), async v => {
          if (v) { delete S.way; return true; } if (S.way) { LMS.toast('Bài phải có ít nhất một chế độ.'); return false; }
          const aid = c === 'm' ? row.mock_id : row.practice_id; if (row.published_at && aid) { const x = await o.client.from('assignment_classes').select('class_id').eq('assignment_id', aid).eq('is_active', true); if (x.error) { LMS.toast(err(x.error)); return false; } if ((x.data || []).length) { LMS.toast(NM[c] + ' đang giao cho lớp, bỏ giao trước rồi mới tắt được.'); return false; } }
          if (S.way) return false; S.way = c === 'm' ? 'p' : 'm'; return true; }))); L.push(h, r); }
      if (A.length) {
        const more = el('div', 'sd-use sd-each'), b = btn('sd-lk', '', () => { const open = ROWS[0].hidden; if (!open && PB.split(S)) { S.parts.forEach(P => { delete P.skip; }); ROWS.forEach(r => r.querySelectorAll('.sd-tk').forEach(z => z.setAttribute('aria-checked', true))); changed(b); say(); if (optTell) optTell(); } show(open); }), show = v => { ROWS.forEach(r => { r.hidden = !v; }); b.textContent = v ? 'Bỏ chọn từng phần' : 'Chọn từng phần'; b.setAttribute('aria-expanded', v); }; more.append(b); L.push(more);
        A.forEach(U => { const r = el('div', 'sd-use sd-part'), nm = el('b', '', U.label); nm.title = U.label; r.append(nm, ...PB.VERS.map(([, c]) => tick(c, U.label, !PB.skips(U, c), v => { if (!v && A.filter(x => !PB.skips(x, c)).length < 2) { LMS.toast(NM[c] + ' phải còn ít nhất một phần.'); return false; } U.parts.forEach(P => { const k = (P.skip || '').replace(c, '') + (v ? '' : c); if (k) P.skip = k; else delete P.skip; }); }))); ROWS.push(r); L.push(r); });
        show(PB.split(S));
      }
      const from = c => { const n = L.length; return () => { G[c] = L.slice(n); }; }; let end = from('p');
      if (!wr) { head1('Practice Mode', 'p'); pick1('Hiện đáp án', SEE, S.showp && S.showp !== '0' ? S.showp : '', v => { S.showp = v || '0'; }); }
      end(); end = from('m'); head1('Test Mode', 'm');
      if (!ie || S.skill !== 'Listening') { const i = el('input'); i.inputMode = 'numeric'; i.maxLength = 3; i.value = PB.mins(S); i.oninput = () => { const v = parseInt(i.value, 10); if (v > 0) { S.mins = Math.min(300, v); changed(i); say(); if (optTell) optTell(); } }; i.onblur = () => { i.value = PB.mins(S); }; row1('Số phút', i); }
      /* đề chưa đăng mặc định không giới hạn (Bảo yêu cầu 01/01/2027); đề đã đăng mà trống là 1 lần như cũ */
      if (!wr) { const fresh = !row.published_at && !S.tries; if (fresh) S.tries = '0'; const s = pick1('Số lần làm', [['0', 'Không giới hạn'], ['1', '1 lần'], ['2', '2 lần'], ['3', '3 lần']], S.tries || '1', v => flag('tries', v)); if (fresh) changed(s); }
      if (!wr) pick1('Hiện đáp án', SEE, S.show || '', v => { if (!S.showp) S.showp = '0'; flag('show', v); });
      pick1("Student's notes", [['', 'Mở'], ['1', 'Khóa']], S.lockn ? '1' : '', v => flag('lockn', !!v));
      if (PB.canMix(S)) pick1('Xáo đáp án', [['', 'Tắt'], ['1', 'Bật']], S.mix ? '1' : '', v => flag('mix', !!v));
      end(); sync();
      if (S.parts.some(P => (P.ly || []).length)) { head1('Lý thuyết', 'l'); pick1('Cho học sinh xem', [['', 'Có'], ['1', 'Không']], S.noly ? '1' : '', v => flag('noly', !!v)); }
      head1('In-class', 'i'); pick1('Có trong kho', [['', 'Có'], ['1', 'Không']], S.noic ? '1' : '', v => flag('noic', !!v));
      note.setAttribute('aria-live', 'polite'); say(); return [...L, note];
    }
    let optTell = null;
    const optSum = f => { optTell = f || optTell; return [S.way ? (S.way === 'p' ? 'Practice' : 'Test') : '', PB.split(S) ? 'tách phần' : '', S.way === 'p' || S.format === 'ie' && S.skill === 'Listening' ? '' : PB.mins(S) + (S.tries && S.show && S.noic ? '\'' : ' phút'), S.tries && S.way !== 'p' ? (+S.tries ? S.tries + ' lần' : 'nhiều lần') : '', S.show || S.showp && S.showp !== '0' ? (S.tries && S.noic ? 'đáp án' : 'hiện đáp án') : '', S.noic ? 'bỏ In-class' : ''].filter(Boolean).join(', ') || 'Như mặc định'; };
    const when = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
    /* fresh: vừa đăng xong lần đầu */
    async function settings(fresh) {
      const id = row.id, page = PB.meta(S, row).page, b = el('div', 'sd-pub'), line = (t, ...x) => { const r = el('div', 'sd-set'), z = el('div'); z.append(...x); r.append(el('b', '', t), z); b.append(r); return z; };
      const link = (v, t) => { const a = el('a', 'btn-soft sd-mini', t); a.href = page + '-' + v + '.html?d=' + id + '&s=0000'; a.target = '_blank'; a.rel = 'noopener'; return a; };
      if (fresh === 1) b.append(el('p', '', 'Đã đăng. Giao lớp thì học sinh mới thấy.')); else if (row.off) b.append(el('p', '', 'Đề đang gỡ, học sinh không thấy. Bài và điểm vẫn còn.'));
      const ly = S.format === 'ly' || !!(row.live && row.live.only); optTell = null; if (!ly) b.append(...options()); const cls = line('Lớp', el('span', '', 'Đang tải')); if (ly) line('Mở', link('lesson', 'Trang học sinh')); else line('Mở', ...S.way === 'p' ? [] : [link('mock', 'Test Mode')], ...S.way === 'm' ? [] : [link('practice', 'Practice Mode')], ...S.noic ? [] : [link('inclass', 'In-class')]); line('Tải về', btn('btn-soft sd-mini', 'Lưu một bản trên máy', download)); const old = ly ? el('div') : line('Bản cũ', el('span', '', 'Đang tải'));
      win('Cài đặt ' + o.nameOf(row), b, [...row.off ? [] : [btn('btn-soft', 'Gỡ đề', takeDown)], closer('Đóng'), row.off ? btn('btn-primary', 'Hiện lại', bringBack) : btn('btn-primary', 'Giao lớp', () => { closeWin(); o.assign(row); })]);
      const c = o.client, [a, v] = await Promise.all([c.from('assignment_classes').select('class_id,classes(class_code)').in('assignment_id', [row.mock_id, row.practice_id].filter(Boolean)).eq('is_active', true), c.from('exam_versions').select('id,saved_at').eq('exam_id', id).order('id', { ascending: false })].map(p => Promise.resolve(p).catch(e => ({ error: e }))));
      if (!b.isConnected) return; const codes = a.error ? [] : [...new Set((a.data || []).map(x => (x.classes || {}).class_code).filter(Boolean))].sort();
      cls.replaceChildren(el('span', '', a.error ? 'Không tải được' : codes.length ? codes.join(', ') : 'Chưa giao lớp nào'));
      const list = v.error ? [] : (v.data || []).slice(1); /* bản đầu là bản học sinh đang thấy */
      old.replaceChildren(...v.error ? [el('span', '', 'Không tải được')] : list.length ? list.map(x => btn('btn-soft sd-mini', when(x.saved_at), () => restore(x))) : [el('span', '', 'Chưa có')]);
    }
    async function restore(v) {
      const id = row.id; if (!await LMS.confirm('Lấy lại bản ' + when(v.saved_at) + '? Phần đang sửa chưa cập nhật sẽ mất.', { ok: 'Lấy lại' })) return;
      const r = await o.client.from('exam_versions').select('content').eq('id', v.id).maybeSingle(); if (r.error || !r.data) { LMS.toast(r.error ? err(r.error) : 'Không tìm thấy bản này.'); return; }
      if (!row || row.id !== id) return; closeWin(); pick = null; S = scrub(r.data.content); cur = 0; edit(); changed(); LMS.toast('Đã lấy lại. Bấm Cập nhật để học sinh thấy.');
    }
    /* tải Word để in (exam-word.js): file đề và file Key riêng */
    async function wordOf(id) { /* mở từ hàng của đề ở kho, không vào màn hình soạn */
      await store.flush(); const r = await o.client.from('exam_docs').select('id,program,group_label,group_order,part,format,draft').eq('id', id).maybeSingle(); if (r.error || !r.data) { LMS.toast(r.error ? err(r.error) : 'Không tìm thấy đề này.'); return; }
      const D = scrub(r.data.draft); if (!D.parts.length) { LMS.toast('Đề chưa có nội dung.'); return; } if (!/^#soan=/.test(location.hash)) word(r.data, D);
    }
    /* xóa nháp ngay từ hàng ở kho, kèm hình và audio của nháp (nháp mang keep thì file dùng chung, giữ lại) */
    async function kill(id) {
      const r = await o.client.from('exam_docs').select('id,published_at,draft').eq('id', id).maybeSingle(); if (r.error) throw r.error; if (!r.data) return; if (r.data.published_at) throw new Error('Đề này đã đăng, không xóa ở đây được.');
      const D = scrub(r.data.draft), A = D.keep ? [] : [...(D.audio || []), ...X.holders(D).flatMap(h => h.pic || [])].map(f => String(f.src || '').split('/audio/')[1] || '').filter(p => p.startsWith('soan/' + id + '/'));
      await store.remove(id); if (A.length) o.client.storage.from('audio').remove(A);
    }
    function word(row, S) {
      const WD = window.GBExamWord, solo = WD.one(S), b = el('div', 'sd-pub'), er = el('p', 'sd-err'), n = solo ? 0 : WD.blank(S), all = WD.total(S), m = framed(row.program) && /^Unit (\d+)$/.exec(row.group_label), fr = m ? frameOf(row.program) : Promise.resolve(null); er.setAttribute('role', 'alert');
      /* hình có ô điền: file Word in luôn ô và số câu lên hình */ const spotted = src => { const P = S.parts.find(p => OP.canSpot(S, p) && OP.spotPics(p).some(x => x.src === src)), i = P ? OP.spotPics(P).findIndex(x => x.src === src) : -1; return P ? P.qs.filter(q => q.spot && q.spot.i === i).map(q => [q.spot.x, q.spot.y, q.spot.w, q.spot.h, String(numOf(q)), q.spot.c]) : []; };
      const pic = async src => { const r = await fetch(src); if (!r.ok) return null; const sp = spotted(src); let z = await r.blob(); if (sp.length) z = (await window.GBExamPic.bake(z, sp, true)).blob; const g = await createImageBitmap(z), out = { w: g.width, h: g.height, type: z.type }; if (/png|jpe?g|gif/.test(z.type)) return { ...out, b: new Uint8Array(await z.arrayBuffer()) }; const c = el('canvas'); c.width = g.width; c.height = g.height; c.getContext('2d').drawImage(g, 0, 0); const p = await new Promise(ok => c.toBlob(ok, 'image/png')); return { ...out, type: 'image/png', b: new Uint8Array(await p.arrayBuffer()) }; };
      const get = (t, cls, key) => { const x = btn(cls, t, async () => { er.textContent = ''; x.disabled = true; try { const f = await fr, u = f && f.units.find(z => z.n === +m[1]), r = await WD.make(S, row, { key, unit: u ? u.title : '', pic }); if (!b.isConnected) return; saveAs(r.b, r.name); if (r.lost) er.textContent = r.lost + ' hình không tải được, file thiếu hình đó.'; } catch (e) { er.textContent = 'Chưa tạo được file Word, thử lại.'; console.error(e); } x.disabled = false; }); return x; };
      b.append(el('p', '', WD.names(S, row).file), ...(n ? [el('p', '', n === all ? 'Đề chưa có đáp án nên chưa có file Key.' : n + ' câu chưa có đáp án, file Key sẽ ghi rõ.')] : []), er);
      win('Tải Word', b, [closer('Hủy'), ...(solo ? [get('Tải file', 'btn-primary', false)] : [...(all && n < all ? [get('File Key', 'btn-soft', true)] : []), get('File đề', 'btn-primary', false)])]);
    }
    function download() {
      const a = el('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ gbexam: 1, program: row.program, group_label: row.group_label, part: row.part, doc: S })], { type: 'application/json' }));
      a.href = u; a.download = o.nameOf(row).replace(/[\\/:*?"<>|]+/g, ' ') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    }

    /* bấm một dòng ở Chỗ nên xem: tới đúng câu; dòng không ghi số câu thì tới chỗ gần nhất phải xem */
    const none = q => !q.key && !q.ans.trim();
    function jump(x) {
      if (x.part < 0) return;
      if (view && !onSide()) view.set('edit'); pick = null; cur = x.part; const all = S.parts.flatMap(P => P.qs); let n = x.n || x.at;
      if (!n && x.field === 'count') { const q = /lý thuyết/.test(x.text) ? null : all.find((z, i) => i && z.n !== all[i - 1].n + 1) || all.find(none) || all[0]; if (q) { n = q.n; cur = S.parts.findIndex(P => P.qs.includes(q)); } }
      if (view && view.on) view.part(cur);
      if (x.field === 'ly') { draw(); if (view.on && !inLy()) view.show('lesson'); else if (!view.on) LMS.toast('Mở phần xem Máy tính, chọn Lý thuyết để sửa.'); return; } if (inLy()) view.show('mock');
      if (!n && x.field === 'chk') { const L = S.parts[cur].qs, q = L.find(none) || L[0]; n = q && q.n; }
      if (n) ask = S.parts[cur].qs.find(z => z.n === n) || ask; draw(); if (x.field === 'ocr') { ocAt = null; ocNext(); return; }
      if (one()) { const s = { kind: 'select', audio: '.sd-au select,.sd-au input' }[x.field], e = s && ptl.querySelector(s); if (/^(?:img|pic)$/.test(x.field) && !n) { onAct(pas.hidden ? 'picpart' : 'picp'); return; } if (e) e.focus(); view.ask(n ? ask : null, x.field === 'title' ? 'title' : n && !e ? 'q' : ''); return; }
      const wide = innerWidth >= 1024, q = n && document.getElementById('sd-q' + n), f = q || { title: () => pas.querySelector('.sd-ttl'), kind: () => (col() ? ptl : qbox).querySelector('select'), audio: () => root.querySelector('.sd-au'), img: () => root.querySelector('.sd-lost'), pic: () => root.querySelector('.sd-pic,.sd-lost') }[x.field]; const e = q || f && f(); if (!e) return;
      const box = e.closest('.sd-pane'), h = Math.min(innerHeight, box && wide ? box.clientHeight : innerHeight); e.scrollIntoView({ block: e.offsetHeight > h * 0.8 ? 'start' : 'center' });
      if (q) { q.classList.add('fl'); const a = wide && /^(?:key|note|clash)$/.test(x.field) && q.querySelector('.sd-an [contenteditable],.sd-o button'); if (a) a.focus({ preventScroll: true }); } else if (/title|kind/.test(x.field)) e.focus({ preventScroll: true });
    }

    function showIssues(stop) {
      const b = el('div'), L = issues(); if (stop === 1) b.append(el('p', '', 'Sửa các chỗ này rồi mới đăng được.')); [['Phải sửa', L.filter(x => x.block)], ['Nên xem', L.filter(x => !x.block)]].forEach(([t, list]) => {
        if (!list.length) return; b.append(el('p', 'sd-gh', t + ' (' + list.length + ')'));
        list.forEach(x => { const r = btn('sd-it', null, () => { closeWin(); jump(x); }); const q = x.n && S.parts[x.part].qs.find(z => z.n === x.n); r.append(el('b', '', q ? 'Câu ' + numOf(q) : x.field === 'dup' ? 'Trùng' : x.field === 'count' ? 'Cả đề' : S.parts[x.part].label), el('span', '', x.text)); b.append(r); });
      }); win('Chỗ nên xem', b, [closer('Đóng')]);
    }
    /* ---- đăng nhiều nháp một lần, giao lớp luôn nếu có chọn lớp. D: các nháp chưa đăng của chương trình đang xem ---- */
    const issuesOf = doc => { const was = S; S = doc; try { return issues().filter(x => x.field !== 'dup'); } finally { S = was; } };
    async function bulk(D) {
      const box = el('div', 'sd-bulk'), rows = el('div'), er = el('p', 'sd-err'), say = el('p', 'sd-none', 'Đang xem ' + D.length + ' nháp'), cls = el('div', 'as-grid'), due = el('input'), when = el('div', 'sd-f'), cellOf = (n, x) => { const l = el('label', 'sd-fc is-prog'); l.append(el('b', '', n), x); when.append(l); }, pickC = () => [...cls.querySelectorAll('input:checked')].map(i => ({ id: +i.value, code: i.dataset.code })); er.setAttribute('role', 'alert'); say.setAttribute('aria-live', 'polite'); let busy = false, stop = false, any = false;
      const go = btn('btn-primary', 'Đăng', run), d = win('Đăng nhiều nháp', box, [closer('Đóng'), go], () => { stop = true; if (any && !busy) o.go(null); }), A = D.map(row => ({ row, st: 'wait' }));
      go.disabled = true; o.classes().forEach(c => { const l = el('label', 'as-pick'), i = el('input'); i.type = 'checkbox'; i.value = c.id; i.dataset.code = c.code; i.onchange = count; l.append(i, el('span', '', c.code)); cls.append(l); }); due.type = 'datetime-local'; cellOf('Hạn:', due);
      const giao = el('div', 'sd-bg'); giao.append(el('p', 'sd-gh', 'Giao lớp, bỏ trống thì giao sau'), cls, when); box.append(say, rows, giao, er);
      function draw1(a) {
        const r = a.el || (a.el = el('div', 'sd-br')), l = el('label'), i = el('input'), m = el('div', 'sd-bm'); i.type = 'checkbox'; i.checked = !!a.on; i.disabled = busy || a.st !== 'ok'; i.onchange = () => { a.on = i.checked; count(); }; l.append(i, el('b', '', a.row.group_label + (a.row.part ? ' · ' + a.row.part : ''))); r.className = 'sd-br' + (a.st === 'bad' ? ' is-bad' : a.st === 'done' ? ' is-done' : '');
        m.append(el('span', '', a.st === 'done' ? 'Đã đăng' : a.st === 'run' ? 'Đang đăng' : a.why || a.info || 'Đang xem'));
        if (a.st === 'bad') m.append(btn('sd-lk', 'Mở sửa', () => { if (busy) return; closeWin(); toFix = a.row.id; o.go(a.row.id); })); else if (a.st === 'ok' && !/^(?:ie|ly)$/.test(a.doc.format) && !PB.only(a.doc)) { const n = el('input', 'sd-bn'); n.inputMode = 'numeric'; n.maxLength = 3; n.value = PB.mins(a.doc); n.disabled = busy; n.setAttribute('aria-label', 'Số phút Test Mode của ' + a.row.group_label + ' ' + a.row.part); n.oninput = () => { const v = parseInt(n.value, 10); if (v > 0) { a.doc.mins = Math.min(300, v); a.mins = 1; } }; n.onblur = () => { n.value = PB.mins(a.doc); }; const z = el('label', 'sd-bp'); z.append(n, ' phút'); m.append(z); } r.replaceChildren(l, m);
      }
      function count() {
        const n = A.filter(a => a.on && a.st === 'ok').length, k = pickC().length, left = A.filter(a => a.st === 'done' && !a.given).length, bad = A.filter(a => a.st === 'bad').length; when.hidden = !k; if (busy) return;
        go.disabled = !n && !(left && k); go.textContent = n ? 'Đăng ' + n + ' nháp' + (k ? ', giao ' + k + ' lớp' : '') : left && k ? 'Giao ' + left + ' bài' : 'Đăng'; say.textContent = bad ? bad + ' nháp chưa đăng được, mở ra sửa trước.' : left ? '' : 'Đủ đáp án hết, đăng được.'; say.hidden = !say.textContent;
      }
      A.forEach(a => { rows.append(a.el = el('div')); draw1(a); }); when.hidden = true;
      const look = async a => {
        try {
          let clash = false; const r = await store.open(a.row.id); clash = r.local && !store.clean(a.row.id) && store.rev(a.row.id) !== r.row.rev; if (clash) throw new Error('clash'); if (r.local) { await store.flush(); if (!store.clean(a.row.id)) throw new Error('unsaved'); }
          Object.assign(a.row, r.row); a.doc = scrub(r.doc); const L = issuesOf(a.doc).filter(x => x.block), n = a.doc.parts.reduce((k, P) => k + P.qs.length, 0), nk = L.filter(x => x.field === 'key').length;
          if (!PB.can(a.doc, a.row)) { a.st = 'bad'; a.why = a.doc.skill === 'Speaking' ? 'Speaking chưa đăng được' : 'Chưa có số đề'; } else if (!n && !a.doc.parts.length) { a.st = 'bad'; a.why = a.doc.format === 'ly' ? 'Chưa có mục nào' : 'Chưa có câu nào'; } else if (L.length) { a.st = 'bad'; a.why = nk === L.length ? 'Thiếu ' + nk + ' đáp án' : L.length === 1 ? L[0].text : L.length + ' chỗ phải sửa'; } else if (OP.blanks(a.doc).length) { a.st = 'bad'; a.why = 'Có câu để trống, mở ra đăng'; } else { const only = PB.only(a.doc); a.st = 'ok'; a.on = true; a.info = only ? 'Chỉ có lý thuyết' : n ? n + ' câu' : a.doc.parts.length + (a.doc.format === 'ly' ? ' mục' : ' phần'); const au = issuesOf(a.doc).filter(x => x.field === 'audio').length; if (au) { a.on = false; a.info += ', chưa có audio'; } }
        } catch (e) { a.st = 'bad'; a.why = e.message === 'clash' ? 'Đang sửa dở ở máy khác' : e.message === 'unsaved' ? 'Chưa lưu được, chờ mạng' : err(e); } if (d.isConnected) draw1(a);
      };
      for (let i = 0; i < A.length && !stop; i += 4) await Promise.all(A.slice(i, i + 4).map(look)); if (stop) return; count();
      async function run() {
        const L = A.filter(a => a.on && a.st === 'ok'), C = pickC(), due0 = due.value; if (busy || !L.length && !C.length) return;
        if (!await LMS.confirm((L.length ? 'Đăng ' + L.length + ' nháp' : 'Giao các bài vừa đăng') + (C.length ? (L.length ? ' và giao cho ' : ' cho ') + C.map(c => c.code).join(', ') : '') + '?', { ok: L.length ? 'Đăng' : 'Giao' }) || busy || !d.isConnected) return;
        busy = true; er.textContent = ''; go.disabled = true; giao.inert = true; A.forEach(draw1); let k = 0;
        for (const a of L) {
          if (stop) break; go.textContent = 'Đang đăng ' + ++k + '/' + L.length; a.st = 'run'; draw1(a); const id = a.row.id;
          try { if (a.mins) { store.save(id, a.doc); await store.flush(); if (!store.clean(id)) throw new Error('unsaved'); a.mins = 0; } const r = await PB.send(o.client, id, store.rev(id), PB.pack(a.doc, a.row), null); Object.assign(a, { st: 'done', on: false, ids: [a.doc.way === 'p' ? 0 : r.mock_id, a.doc.way === 'm' ? 0 : r.practice_id].filter(Boolean) }); any = true; }
          catch (e) { a.st = 'bad'; a.why = pubErr(e); } draw1(a);
        }
        const G = A.filter(a => a.st === 'done' && !a.given); let fail = '';
        if (G.length && C.length && !stop) { go.textContent = 'Đang giao'; try { const r = await o.give(G.map(a => ({ id: a.row.id, ids: a.ids })), { classIds: C.map(c => c.id), codes: C.map(c => c.code), dueAt: due0 ? new Date(due0).toISOString() : null }); if (r.error) throw r.error; G.forEach(a => { a.given = 1; }); } catch (e) { fail = 'Đã đăng nhưng chưa giao xong: ' + err(e); } }
        busy = false; const n = L.filter(a => a.st === 'done').length, bad = L.length - n, given = C.length && G.some(a => a.given);
        if (stop || !bad && !fail) { if (d.isConnected) closeWin(); LMS.toast((n ? 'Đã đăng ' + n + ' đề' : 'Đã giao') + (n && given ? ', giao ' + C.length + ' lớp.' : n && !given ? '. Giao lớp thì học sinh mới thấy.' : '.')); if (!/^#soan=/.test(location.hash)) await o.refresh(); return; }
        giao.inert = false; A.forEach(draw1); count(); er.textContent = fail || 'Đăng được ' + n + ', còn ' + bad + ' nháp chưa đăng.'; o.refresh();
      }
    }
    return { outlineOf, gather: OC.gather, saveFrame, frameNow, start: begin, bulk, wordOf, kill, open, async leave() { seq++; pubEl = null; undoB = redoB = offEl = null; pick = null; if (view) { view.close(); view = null; } root.classList.remove('is-view', 'is-wide', 'is-half', 'is-one', 'is-col'); document.documentElement.classList.remove('sd-col'); bar.hidden = true; closeWin(); stateEl = null; root.classList.remove('is-edit'); root.replaceChildren(); if (birth) { strip.off = true; await birth; } await store.flush(); S = null; row = null; birth = null; } };
  }
  return { mount };
})();
