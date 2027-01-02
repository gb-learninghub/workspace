/* Thêm, xóa câu và thêm phần trong nháp (Soạn tài liệu), cộng lịch sử Hoàn tác. Chỉ đổi dữ liệu nháp, không đụng màn hình; exam-editor.js gọi.
   Số câu: chèn thì các câu liền sau dời lên một số cho tới chỗ số đang bị nhảy, xóa thì dồn xuống. Chỗ trống "(5) ______", dẫn chứng, "from 1 to 5" trong lời dẫn đi theo.
   Thử: node --test tools/exam-ops.test.mjs */
(function (root) {
  'use strict';
  const X = root.GBExamImport, IE = root.GBExamIelts, plain = X.plain, esc = X.kit.esc, lab = q => q.no || q.n, all = S => S.parts.flatMap(P => P.qs);
  const FIX = /^(?:true|false|not given|yes|no|[A-H])$/i;
  const TN = ['Điền từ', 'Sắp xếp', 'Điền câu', 'Đọc hiểu'], VA = ['Trắc nghiệm', 'Tìm lỗi sai', 'Câu đồng nghĩa', 'Đọc hiểu'];
  /* dạng bài chọn được không theo chương trình (Bảo yêu cầu 28/12/2026): dạng quen của kiểu đề đứng trước, rồi tới mọi dạng khác; chỉ IELTS có bộ dạng riêng */
  const MORE = ['Trắc nghiệm', 'Điền câu', 'Tìm lỗi sai', 'Câu đồng nghĩa'], kinds = S => S.format === 'ie' ? IE.KINDS : S.format === 'gs' ? [...X.KINDS, ...MORE] : [...new Set([...(S.format === 'va' ? VA : TN), ...X.KINDS.filter(k => k !== 'Đọc điền từ'), ...MORE])];
  /* phần chưa gõ gì: đổi dạng thì dựng lại theo dạng mới */
  const bare = P => { const no = h => !plain(h || '').trim(), pic = h => (h.pic || []).length; return no(P.lead) && no(P.title) && !pic(P) && P.paras.every(p => no(p.h) && !pic(p)) && P.qs.every(q => no(q.stem) && !q.key && !q.ans.trim() && !q.exp.trim() && !pic(q) && q.opts.every(no)); };
  const BYHAND = /^(?:Dạng của từ|Viết câu)$/;
  function rekind(S, i, k) {
    const P = S.parts[i], T = { format: S.format, parts: [] }, keep = k === 'Kiến thức' ? 0 : k === 'Viết đoạn' ? 1 : P.qs.length || 5; addPart(T, -1, { kind: k, n: keep, text: BYHAND.test(k) }); const N = T.parts[0];
    while (P.qs.length > keep) dropQ(S, P, P.qs[P.qs.length - 1]); while (P.qs.length < keep) addQ(S, P, P.qs.length); P.qs.forEach((q, j) => { q.opts = N.qs[j].opts; }); ['kind', 'mode', 'paras'].forEach(f => { P[f] = N[f]; }); rename(S);
  }
  /* ---- Nội dung và Dạng bài là hai chuyện riêng (Bảo chốt 28/12/2026). Nội dung (P.nd: Từ vựng, Ngữ pháp...) để gắn vào Học liệu, đặt tên phần, thống kê; Dạng bài (P.form) quyết định cách làm và cách hiện trang.
     P.kind vẫn giữ làm tên phần, suy ra từ hai ô (kindOf); nháp cũ chưa có nd, form thì suy ngược lại (contOf, formOf). TOEIC: nd là kỹ năng, form là Part. IELTS: kỹ năng nằm ở S.skill, form là dạng câu theo ielts.org, P.kind là kiểu ô trả lời ---- */
  const CONT = ['Từ vựng', 'Ngữ pháp', 'Ngữ âm', 'Giao tiếp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Tổng hợp'], ONE = 'Trắc nghiệm 1 đáp án', MANY = 'Trắc nghiệm nhiều đáp án';
  /* dạng bài: [cách hiện, lựa chọn của câu mới, mẫu trình bày (exam-look.js)] */
  const four = ['', '', '', ''], SPEC = { [ONE]: ['list', four, 'Trắc nghiệm'], [MANY]: ['list', ['', '', '', '', ''], 'Trắc nghiệm'], 'True/False': ['list', ['True', 'False'], 'Trắc nghiệm'], 'Điền từ': ['list', [], 'Dạng của từ'], 'Điền dạng đúng của từ': ['list', [], 'Dạng của từ'], 'Đọc điền từ': ['cloze', four, 'Điền từ'], 'Đọc điền từ, tự gõ': ['cloze', [], 'Điền từ'], 'Đọc hiểu': ['read', four, 'Đọc hiểu'], 'Điền câu': ['cloze', four, 'Điền câu'], 'Sắp xếp': ['order', four, 'Sắp xếp'], 'Tìm lỗi sai': ['list', four, 'Tìm lỗi sai'], 'Câu đồng nghĩa': ['list', four, 'Câu đồng nghĩa'], 'Viết câu': ['list', [], 'Viết câu'], 'Viết đoạn': ['list', [], 'Viết đoạn'], 'Kiến thức': ['read', [], 'Kiến thức'], 'Nghe chép chính tả': ['list', [], 'Viết câu'], 'Dịch Việt sang Anh': ['list', [], 'Viết đoạn'], 'Dịch Anh sang Việt': ['list', [], 'Viết đoạn'], 'Nghe và thu âm': ['list', [], 'Viết câu'] };
  const TOEIC = { Listening: ['Part 1', 'Part 2', 'Part 3', 'Part 4'], Reading: ['Part 5', 'Part 6', 'Part 7'] }, TSPEC = { 'Part 1': ['list', ['A', 'B', 'C', 'D'], 'Trắc nghiệm'], 'Part 2': ['list', ['', '', ''], 'Trắc nghiệm'], 'Part 3': ['list', four, 'Trắc nghiệm'], 'Part 4': ['list', four, 'Trắc nghiệm'], 'Part 5': ['list', four, 'Trắc nghiệm'], 'Part 6': ['cloze', four, 'Điền từ'], 'Part 7': ['read', four, 'Đọc hiểu'] };
  const specOf = f => SPEC[f] || TSPEC[f], FORMS = Object.keys(SPEC), skillAt = f => TOEIC.Listening.includes(f) ? 'Listening' : 'Reading';
  const contOf = P => P.nd || (CONT.includes(P.kind) ? P.kind : { 'Dạng của từ': 'Từ vựng', 'Biển báo': 'Đọc', 'Đọc điền từ': 'Đọc', 'Đọc hiểu': 'Đọc', 'Sắp xếp': 'Viết', 'Viết câu': 'Viết', 'Viết đoạn': 'Viết', 'Kiến thức': 'Đọc', 'Nghe chép': 'Nghe', 'Dịch đoạn văn': 'Viết' }[P.kind] || (TSPEC[P.kind] ? skillAt(P.kind) : P.kind ? 'Tổng hợp' : ''));
  const isTF = q => q.opts.length > 0 && q.opts.every(o => /^(?:true|false|not given|yes|no)$/i.test(plain(o).trim()));
  const formOf = P => {
    if (P.form) return P.form; if (P.any) return MANY; const k = P.kind, text = P.qs.length > 0 && P.qs.every(q => !q.opts.length); if (k === 'Viết đoạn' || k === 'Kiến thức' || TSPEC[k]) return k; if (P.mode === 'order') return 'Sắp xếp';
    if (P.mode === 'cloze') return k === 'Điền câu' ? k : text ? 'Đọc điền từ, tự gõ' : 'Đọc điền từ'; if (P.mode === 'read') return 'Đọc hiểu'; const n = k + ' ' + P.label; if (/lỗi/i.test(n)) return 'Tìm lỗi sai'; if (/đồng nghĩa/i.test(n)) return 'Câu đồng nghĩa';
    return text ? k === 'Dạng của từ' ? 'Điền dạng đúng của từ' : k === 'Viết câu' ? k : 'Điền từ' : P.qs.length && P.qs.every(isTF) ? 'True/False' : ONE;
  };
  /* tên hiện ra của phần: P.nm là tên Bảo tự đặt; P.label vẫn là tên tự sinh vì cách làm, thống kê nhận dạng theo nó */
  const nameOf = P => P.nm || P.label;
  /* tên phần: nội dung đứng tên, trừ dạng tự nó đã nói rõ nội dung */
  const kindOf = (nd, f) => f === 'Nghe chép chính tả' ? 'Nghe chép' : /^Dịch /.test(f) ? 'Dịch đoạn văn' : f === 'Nghe và thu âm' ? 'Nói' : TSPEC[f] || f === 'Viết đoạn' || f === 'Kiến thức' ? f : f === 'Điền dạng đúng của từ' && (!nd || nd === 'Từ vựng') ? 'Dạng của từ' : nd === 'Đọc' ? /^Đọc điền từ/.test(f) ? 'Đọc điền từ' : f === 'Sắp xếp' ? f : 'Đọc hiểu' : nd === 'Viết' ? f === 'Sắp xếp' ? f : 'Viết câu' : nd && nd !== 'Tổng hợp' ? nd : f === ONE || f === MANY || f === 'True/False' ? 'Trắc nghiệm' : f.replace(/, tự gõ$/, '');
  const wide = P => !!P.any && !P.bank, letters = q => q.key ? q.key.split(' ') : [], width = (P, q) => wide(P) ? Math.max(2, letters(q).length) : 1;
  const spread = (S, P, q) => S.format === 'ie' ? 1 : width(P, q); /* câu chọn nhiều đáp án chiếm nhiều số, mỗi đáp án đúng một điểm */
  /* đánh số lại từ đầu khi trong đề có câu chiếm nhiều số */
  function renum(S, force) {
    if (S.format === 'ie' || !force && !S.parts.some(wide)) return; let n = S.format === 'va' ? 31 : 1; const own = S.parts.some(P => P.qs.some(q => q.no));
    S.parts.forEach(P => { let l = P.qs[0] ? lab(P.qs[0]) : 0; P.qs.forEach(q => { const w = width(P, q), was = lab(q); q.n = n; if (own) setLab(q, wide(P) || force === P ? l : was); else delete q.no; n += w; l += w; }); });
  }
  const seat = (S, force) => { const was = count(S); renum(S, force); refer(S, was); };
  /* bấm một chữ cái ở câu chọn nhiều đáp án; trả true khi số câu phía sau đổi theo */
  function toggle(S, P, q, l) {
    const was = count(S), w = width(P, q), L = letters(q), i = L.indexOf(l); if (i < 0) L.push(l); else L.splice(i, 1); q.key = L.sort().join(' '); q.clash = q.note = ''; if (width(P, q) === w) return false; renum(S); refer(S, was); return true;
  }
  /* đổi dạng thì mất gì: 'opts' là mất các lựa chọn đã gõ */
  const lossy = (P, f) => { const T = specOf(f), W = P.qs.some(q => q.opts.some(o => plain(o).trim() && !FIX.test(plain(o).trim()))); return !!T && W && (!T[1].length || f === 'True/False'); };
  function setForm(S, P, f) {
    const T = specOf(f); if (!T) return; const [mode, opts] = T, clear = bare(P), many = f === MANY, was = count(S), old = formOf(P), wasWide = wide(P), said = P.paras.some(p => plain(p.h).trim() || (p.pic || []).length) || !!plain(P.title).trim(); P.nd = TSPEC[f] ? skillAt(f) : TSPEC[old] ? { 'Part 6': 'Đọc', 'Part 7': 'Đọc', 'Part 5': 'Ngữ pháp' }[old] || 'Nghe' : contOf(P) || 'Tổng hợp'; P.form = f; if (many) P.any = true; else delete P.any;
    P.kind = kindOf(P.nd, f); if (clear || !(said && /list|order/.test(mode))) P.mode = mode; else P.mode = P.mode === 'cloze' && f === 'Sắp xếp' ? 'order' : 'read'; if (/cloze|read/.test(P.mode)) { if (!P.paras.length) P.paras = [{ h: '', src: false }]; } else if (!said) P.paras = [];
    P.qs.forEach(q => {
      const blank = q.opts.every(o => !plain(o).trim() || FIX.test(plain(o).trim())), fresh = () => opts.slice();
      if (!opts.length) { if (q.opts.length) { const i = 'ABCDEFGH'.indexOf(q.key); if (i >= 0 && !blank) q.ans = plain(q.opts[i]).trim(); q.opts = []; q.key = ''; } }
      else if (!q.opts.length) { q.opts = fresh(); if (q.ans.trim() && !opts[0]) { q.opts[0] = esc(q.ans.split(/\s+\/\s+/)[0]); q.key = 'A'; } q.ans = ''; }
      else if (blank && (clear || isTF(q) || opts[0])) { q.opts = fresh(); q.key = ''; }
      else if (f === 'True/False') { q.opts = fresh(); q.key = ''; }
      else { while (q.opts.length > (many ? 8 : 4)) q.opts.pop(); while (q.opts.length < opts.length) q.opts.push(''); }
      if (!many && letters(q).length > 1 || q.key && 'ABCDEFGH'.indexOf(q.key[0]) >= q.opts.length) q.key = '';
    });
    if (clear) { const need = f === 'Kiến thức' ? 0 : f === 'Viết đoạn' || /^Dịch /.test(f) ? 1 : P.qs.length > 1 ? P.qs.length : 5; while (P.qs.length > need) { const q = P.qs[P.qs.length - 1]; delete P.any; dropQ(S, P, q); } while (P.qs.length < need) addQ(S, P, P.qs.length, !opts.length); if (many) P.any = true; P.qs.forEach(q => { q.opts = opts.slice(); }); if (P.mode === 'cloze') lost(P).forEach(n => { const p = P.paras[P.paras.length - 1]; if (plain(P.paras.map(z => z.h).join('')).trim()) p.h += (p.h ? ' ' : '') + blankAt(n); }); }
    if (many || wasWide) { renum(S, P); refer(S, was); } rename(S); if (f === 'Điền dạng đúng của từ') lift(S);
  }
  function setCont(S, P, nd) { const f = formOf(P); P.nd = nd; P.form = f; P.kind = kindOf(nd, f); rename(S); }
  /* phần có dòng "Dạng bài: ..." trong Word (P.want, xem tagOf ở exam-import.js): đặt đúng dạng, đúng nội dung ghi trong ngoặc. Tên lạ, hoặc đề có lựa chọn mà ghi dạng không có lựa chọn, thì giữ dạng trang đoán và báo ở Chỗ nên xem */
  const flat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(), ALIAS = { 'trac nghiem': ONE, 'chon dap an': ONE, 'nhieu dap an': MANY, 'true false not given': 'True/False', 'dung sai': 'True/False', 'dang cua tu': 'Điền dạng đúng của từ', 'word form': 'Điền dạng đúng của từ', cloze: 'Đọc điền từ', 'viet lai cau': 'Viết câu', 'chep chinh ta': 'Nghe chép chính tả', 'thu am': 'Nghe và thu âm', 'dich viet anh': 'Dịch Việt sang Anh', 'dich anh viet': 'Dịch Anh sang Việt' };
  function tagged(S) {
    const say = t => { S.notes = S.notes || []; if (!S.notes.includes(t)) S.notes.push(t); };
    S.parts.forEach(P => {
      const w = P.want; delete P.want; if (!w) return; if (TSPEC[w]) { P.form = P.kind = w; P.nd = skillAt(w); return; } /* TOEIC: mỗi Part một dạng */ const m = /^(.*?)\s*(?:\(([^()]*)\))?\s*\.?$/.exec(w), k = flat(m[1]), f = FORMS.find(x => flat(x) === k) || ALIAS[k], nd = m[2] && CONT.find(x => flat(x) === flat(m[2]));
      if (!f) { say('Dạng bài "' + m[1] + '" chưa có trong danh sách, chọn lại ở ô Dạng bài'); return; } if (m[2] && !nd) say('Nội dung "' + m[2] + '" chưa có trong danh sách');
      if (lossy(P, f)) { say('Phần ghi Dạng bài ' + f + ' mà có lựa chọn A, B, C, D, xem lại dạng'); return; }
      if (P.kind === 'Kiến thức' && P.qs.length) P.kind = ''; const had = P.qs.map(q => [q.ans, q.opts.length, isTF(q) ? q.opts.slice() : null, q.key]);
      /* key ghi "A, C": chữ sau dấu phẩy đang nằm ở giải thích */
      if (f === MANY) P.qs.forEach(q => { const x = /^\s*([A-H](?:\s*(?:,|&|\+|và|and|\s)\s*[A-H])*)\s*(?:\n|$)/.exec(q.exp || ''); if (q.key && x) { q.key = [...new Set([...letters(q), ...x[1].match(/[A-H]/g)])].sort().join(' '); q.exp = q.exp.slice(x[0].length).trim(); } });
      if (formOf(P) !== f) setForm(S, P, f); else P.form = f;
      if (f === MANY) P.qs.forEach((q, i) => { while (q.opts.length > Math.max(3, had[i][1]) && !plain(q.opts[q.opts.length - 1]).trim()) q.opts.pop(); });
      if (f === 'True/False') { const ng = had.some(x => /^\W*(?:NG|not given)\W*$/i.test(x[0])); P.qs.forEach((q, i) => { if (had[i][2]) { q.opts = had[i][2]; q.key = q.key || had[i][3]; } if (ng && q.opts.length === 2) q.opts.push('Not Given'); const v = /^\W*(?:(true|t|yes|đúng)|(false|f|no|sai)|(not given|ng))\W*$/i.exec(had[i][0] || ''); if (!q.key && v) q.key = v[1] ? 'A' : v[2] ? 'B' : 'C'; }); } const c = nd || (CONT.includes(contOf(P)) && fit(contOf(P)).includes(f) && contOf(P) !== 'Tổng hợp' ? contOf(P) : CONT.find(x => fit(x) !== FORMS && fit(x)[0] === f) || CONT.find(x => fit(x) !== FORMS && fit(x).includes(f)) || contOf(P)); P.nd = c; P.kind = kindOf(c, f);
    }); rename(S); return S;
  }
  /* dạng bài hợp với từng nội dung (Bảo yêu cầu 28/12/2026); dạng ngoài danh sách vẫn chọn được ở mục Dạng khác. Nội dung không có tên ở đây (Tổng hợp) thì bày đủ */
  const FIT = { 'Từ vựng': [ONE, 'Điền từ', 'Điền dạng đúng của từ', 'Câu đồng nghĩa'], 'Ngữ pháp': [ONE, 'Điền từ', 'Điền dạng đúng của từ', 'Tìm lỗi sai', 'Viết câu'], 'Ngữ âm': [ONE], 'Giao tiếp': [ONE, 'Sắp xếp', 'Nghe và thu âm'], Nghe: [ONE, MANY, 'True/False', 'Điền từ', 'Nghe chép chính tả'], 'Nói': ['Nghe và thu âm', ONE, 'Điền từ', 'Sắp xếp'], 'Đọc': ['Đọc hiểu', 'Đọc điền từ', 'Đọc điền từ, tự gõ', 'True/False', 'Điền câu'], 'Viết': ['Viết câu', 'Sắp xếp', 'Viết đoạn', 'Dịch Việt sang Anh', 'Dịch Anh sang Việt', 'Câu đồng nghĩa', ONE] };
  const fit = nd => FIT[nd] || FORMS;
  /* đề thi TN THPT (tn), V-ACT (va): [dạng, tên gọi trong đề thi đó] */
  const EXAM = { tn: [['Đọc điền từ', 'Điền từ'], ['Sắp xếp', 'Sắp xếp'], ['Điền câu', 'Điền câu'], ['Đọc hiểu', 'Đọc hiểu']], va: [[ONE, 'Trắc nghiệm'], ['Tìm lỗi sai', 'Tìm lỗi sai'], ['Câu đồng nghĩa', 'Câu đồng nghĩa'], ['Đọc hiểu', 'Đọc hiểu']] };
  /* đổi dạng trong đề thi: tên phần đi theo dạng, không theo nội dung */
  /* Bảo xếp bài vào phần nào thì Nội dung và tên phần theo phần đó, không theo chỗ trang đoán (Bảo yêu cầu 28/12/2026). Dạng bài giữ nguyên; Ngữ âm giữ tên riêng vì loa đọc từ đi theo nội dung này; phần chưa rõ dạng vẫn để Bảo chọn */
  function assign(S, sec, L) {
    if (!CONT.includes(sec)) return; (L || S.parts).forEach(P => { const c = contOf(P); if (c === sec || c === 'Ngữ âm' || TSPEC[P.kind]) return; if (!P.kind) { P.nd = sec; return; } const f = formOf(P); P.nd = sec; P.form = f; P.kind = kindOf(sec, f); }); rename(S);
  }
  /* từ gốc của dạng Điền dạng đúng của từ: lấy chữ trong ngoặc sát chỗ trống hoặc cuối câu, chữ in hoa đứng riêng sau dấu chấm, đưa sang q.root. Không chắc thì để yên trong câu */
  const rooted = P => P.mode !== 'cloze' && !P.sheet && !P.bank && !P.any && P.qs.length > 0 && P.qs.every(q => !q.opts.length) && formOf(P) === 'Điền dạng đúng của từ';
  const NOROOT = /^(?:use|using|n|v|adj|adv|noun|verb|adjective|adverb|es|s|ed|ing)$/i, TG = '((?:<[^>]+>|\\s)*)', WD = "([A-Za-z][A-Za-z'’-]*(?: [A-Za-z'’-]+){0,2})", ROOTS = [new RegExp('\\s*\\(' + TG + WD + TG + '\\)((?:<\\/[^>]+>)*\\s*[.?!]?\\s*(?:<\\/[^>]+>)*)$'), new RegExp('(?<=_{3,}(?:<\\/[^>]+>)*)\\s*\\(' + TG + WD + TG + '\\)()'), new RegExp('(?<=[.?!…”"](?:<\\/[^>]+>)*)\\s+' + TG + "([A-Z][A-Z'’-]{2,29})" + TG + '()$')];
  function lift(S) {
    if (S.format !== 'gs') return S; S.parts.filter(rooted).forEach(P => P.qs.forEach(q => { if (q.root) return; for (const re of ROOTS) { const m = re.exec(q.stem); if (!m || NOROOT.test(m[2])) continue; q.root = m[2]; q.stem = X.cleanHtml(q.stem.slice(0, m.index) + m[1].replace(/\s+/g, '') + m[3].replace(/\s+/g, '') + m[4] + q.stem.slice(m.index + m[0].length)); return; } })); return S;
  }
  /* ---- khung từ kéo thả (exam-words.js): phần điền chữ của mọi chương trình trừ IELTS ---- */
  const canWords = (S, P) => S.format !== 'ie' && S.format !== 'ly' && P.qs.length > 0 && P.qs.every(q => !q.opts.length) && !X.free(P) && !X.openOf(P) && !rooted(P);
  /* tìm khung từ có sẵn trong lời dẫn, đoạn văn: danh sách "a. ..." khớp đáp án (bài nối), hoặc dòng nhiều từ rời chứa phần lớn đáp án. sure: chỉ nhận khi khớp đáp án. Lấy xong thì bỏ dòng đó khỏi đề */
  const tidyW = t => plain(t).replace(/\u00a0/g, ' ').trim(), sameW = t => tidyW(t).toLowerCase().replace(/[.,;:!?]+$/, '');
  /* Word ngăn từ bằng tab, bằng khoảng trắng nên đọc vào thành một dòng liền: chỉ tách khi mọi đáp án đều có trong dòng; cụm nhiều chữ nhận theo đáp án, chữ còn lại mỗi chữ một từ */
  function loose(t, A) {
    if (A.length < 2 || t.length > 260 || /[.,;:!?_()]/.test(t)) return null; const out = []; let low = ' ' + t.toLowerCase().replace(/\s+/g, ' ') + ' '; const raw = ' ' + t.replace(/\s+/g, ' ') + ' ';
    for (const a of [...new Set(A)].sort((x, y) => y.length - x.length)) { const i = low.indexOf(' ' + a + ' '); if (i < 0) return null; out.push([i, raw.slice(i + 1, i + 1 + a.length)]); low = low.slice(0, i + 1) + '\u0001'.repeat(a.length) + low.slice(i + 1 + a.length); }
    for (const m of low.matchAll(/[^\s\u0001]+/g)) out.push([m.index, raw.slice(m.index, m.index + m[0].length)]); return out.length > A.length * 2 + 2 ? null : out.sort((x, y) => x[0] - y[0]).map(x => x[1]);
  }
  function takeWords(S, P, sure) {
    const ie = S.format === 'ie' && P.kind === 'Điền từ'; if (P.words || !ie && !canWords(S, P)) return false; const A = P.qs.flatMap(q => q.ans.split(/\s+\/\s+/).slice(0, 1).map(sameW)).filter(Boolean), src = [];
    P.lead.split(/<br\s*\/?>/).forEach((h, i) => src.push({ h, i, lead: true })); P.paras.forEach((p, i) => { if (!p.src && !/_{3}|\(\d+\)/.test(plain(p.h)) && !(p.pic || []).length) p.h.split(/<br\s*\/?>/).forEach(h => src.push({ h, i, p })); });
    const drop = L => { const lead = new Set(L.filter(x => x.lead).map(x => x.i)); if (lead.size) P.lead = X.cleanHtml(P.lead.split(/<br\s*\/?>/).filter((h, i) => !lead.has(i)).join('<br>')); const by = new Map(); L.filter(x => x.p).forEach(x => by.set(x.p, (by.get(x.p) || []).concat(x.h))); by.forEach((H, p) => { p.h = p.h.split(/<br\s*\/?>/).filter(h => !H.includes(h)).join('<br>'); }); P.paras = P.paras.filter(p => !by.has(p) || tidyW(p.h)); if (!P.paras.length && P.mode === 'read') P.mode = 'list'; };
    const lab1 = src.map(x => [x, /^([A-Za-z]|[ivx]{1,4}|\d{1,2})\s*[.)]\s*(\S.*)$/.exec(tidyW(x.h))]).filter(x => x[1]), names = lab1.map(x => x[1][1].toLowerCase());
    if (lab1.length > 2 && new Set(names).size === names.length && (A.length ? A.every(a => names.includes(a)) : !sure)) { P.words = lab1.map(x => [x[1][1], x[1][2].trim()]); drop(lab1.map(x => x[0])); return true; }
    /* IELTS: khung từ là một bảng không có chỗ trống, hoặc một dòng trong khung ghi chú */
    if (ie && P.sheet) {
      const gap = r => /\(\d+\) _{3}/.test(r.h), cutW = h => tidyW(h).split(/\t+|\s*[|•;/]\s*|\s+[–-]\s+|\s{3,}|\s*,\s*/).map(w => w.trim()).filter(Boolean), ids = [...new Set(P.sheet.filter(r => r.c).map(r => r.c[0]))];
      for (const G of [...ids.map(k => P.sheet.filter(r => r.c && r.c[0] === k)), ...P.sheet.filter(r => !r.c).map(r => [r])]) {
        if (G.some(gap)) continue; let L = G.flatMap(r => cutW(r.h)); if (G.length === 1 && L.length < 3) L = loose(tidyW(G[0].h), A) || L; if (L.length < 3 || L.some(w => w.split(/\s+/).length > 5)) continue;
        const n = A.filter(a => L.some(w => sameW(w) === a)).length; if (A.length ? n < Math.max(2, Math.ceil(A.length * .6)) : sure || L.length < Math.min(4, P.qs.length)) continue;
        P.words = L.map(w => ['', w.replace(/[.,;]+$/, '')]); P.sheet = P.sheet.filter(r => !G.includes(r)); return true;
      }
    }
    for (const x of src) {
      const t = plain(x.h).replace(/\u00a0/g, ' ').trim(); let L = [/\t+/, /\s*[|•–/;]\s*/, /\s{3,}/, /\s*,\s*/].map(r => t.split(r).map(w => w.trim()).filter(Boolean)).sort((a, b) => b.length - a.length).find(l => l.length > 2 && l.every(w => w.split(/\s+/).length < 6 && w.length < 45)); if (!L) L = loose(t, A); if (!L) continue;
      const hit = A.filter(a => L.some(w => sameW(w) === a)).length; if (A.length ? hit < Math.max(2, Math.ceil(A.length * .6)) : sure || L.length < Math.min(4, P.qs.length)) continue; P.words = L.map(w => ['', w.replace(/[.,;]+$/, '')]); drop([x]); return true;
    } return false;
  }
  /* ---- ô điền đặt ngay trên hình của phần (exam-spot.js). Ô nằm ở câu: q.spot = { i: hình thứ mấy của phần, x, y, w, h: phần trăm bề ngang, bề cao của hình, c: 1 là che chữ gốc }.
     Chỉ cho câu gõ chữ, hình nằm ở khung câu hỏi (không phải hình trong bài đọc) ---- */
  const spotPics = P => [P, ...(P.paras || [])].flatMap(h => h.pic || []);
  const canSpot = (S, P) => S.format !== 'ly' && S.skill !== 'Writing' && P.qs.length > 0 && !P.bank && !P.multi && P.qs.every(q => !q.opts.length) && !X.free(P) && !X.openOf(P) && !rooted(P) && (!!S.texts || !(P.paras || []).length || /^(?:list|order)$/.test(P.mode));
  function normSpot(s) {
    const v = (x, a, b) => Math.round(Math.min(b, Math.max(a, +x || 0)) * 10) / 10; if (!s || typeof s !== 'object') return null; const w = v(s.w, 3, 100), h = v(s.h, 2, 100);
    return { i: Math.min(40, Math.max(0, Math.round(+s.i) || 0)), x: v(s.x, 0, 100 - w), y: v(s.y, 0, 100 - h), w, h, c: s.c ? 1 : 0 };
  }
  /* ô mới: vào câu đầu tiên chưa có ô, hết thì thêm câu */
  function spotAdd(S, P, s) { const q = P.qs.find(z => !z.spot) || addQ(S, P, P.qs.length); if (q) q.spot = normSpot(s); return q; }
  /* đổi số: ô mang đáp án của nó sang câu kia, câu kia có ô thì đổi cho nhau */
  function spotTurn(a, b) { ['spot', 'ans', 'exp', 'note', 'clash'].forEach(k => { const t = a[k]; a[k] = b[k]; b[k] = t; }); [a, b].forEach(q => { if (!q.spot) delete q.spot; }); }
  /* bỏ ô: câu chỉ có ô thì bỏ cả câu, câu có chữ thì về lại danh sách dưới hình. Trả về true khi bỏ cả câu */
  function spotDel(S, P, q) {
    delete q.spot; const row = P.sheet && P.sheet.find(r => plain(r.h).trim() === blank(lab(q)).trim()); if (P.qs.length < 2 || plain(q.stem).replace(/_{3,}/g, '').trim() || P.sheet && !row) return false;
    if (row) P.sheet.splice(P.sheet.indexOf(row), 1); return dropQ(S, P, q);
  }
  /* xóa hình thứ i: ô trên hình đó mất, ô ở hình sau lùi lại */
  const spotGone = (P, i) => P.qs.forEach(q => { if (!q.spot) return; if (q.spot.i === i) delete q.spot; else if (q.spot.i > i) q.spot.i--; });
  /* Gõ từ hay Kéo thả cho phần có ô trên hình: kéo thả mà chưa có từ nào thì lấy luôn các đáp án, xếp theo bảng chữ cái */
  function spotDrag(S, P, on) {
    if (!on) { delete P.words; if (P.form === IWORDS) delete P.form; return; } if (P.words) return; if (S.format === 'ie') ieWords(S, P); else if (!takeWords(S, P)) P.words = [];
    if (!P.words.some(w => w[0] || w[1])) { const A = [...new Set(P.qs.map(q => q.ans.split(/\s+\/\s+/)[0].trim()).filter(Boolean))].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1); P.words = (A.length ? A : ['', '', '']).map(w => ['', w]); }
  }
  /* ---- đổi nhãn một mục trong danh sách nối: nhãn đã có ở mục khác thì hai mục đổi nhãn cho nhau, đáp án đi theo nội dung ---- */
  function relabel(P, from, to) {
    to = String(to || '').trim().replace(/[.)]+$/, ''); if (!P.bank || !/^[A-Za-z0-9]{1,5}$/.test(to) || to === from) return false; const a = P.bank.find(b => b[0] === from), b = P.bank.find(z => z[0] === to); if (!a) return false; a[0] = to; if (b) b[0] = from;
    const turn = k => k === from ? to : k === to && b ? from : k; P.qs.forEach(q => { if (q.key) q.key = q.key.split(' ').map(turn).join(' '); if (q.clash) q.clash = turn(q.clash); }); return true;
  }
  /* ---- bảng có chỗ trống (P.sheet, ô là { h, c: [bảng, hàng, cột] }): thêm, xóa hàng, cột. Hàng, cột có câu hỏi thì không xóa ---- */
  const HOLE = /\(\d+\)\s*_{2,}|_{3,}/, sizeT = (P, t) => { const L = P.sheet.filter(r => r.c && r.c[0] === t); return [Math.max(...L.map(r => r.c[1])) + 1, Math.max(...L.map(r => r.c[2])) + 1]; };
  function gridAdd(P, t, d, at) { /* d: 1 hàng, 2 cột; thêm ngay sau vị trí at */
    const [R, C] = sizeT(P, t); if (d === 2 && C >= 12) return false; P.sheet.forEach(r => { if (r.c && r.c[0] === t && r.c[d] > at) r.c[d]++; }); const N = Array.from({ length: d === 1 ? C : R }, (_, i) => ({ h: '', c: d === 1 ? [t, at + 1, i] : [t, i, at + 1] }));
    const own = P.sheet.filter(r => r.c && r.c[0] === t).concat(N).sort((a, b) => a.c[1] - b.c[1] || a.c[2] - b.c[2]), first = P.sheet.findIndex(r => r.c && r.c[0] === t); P.sheet = P.sheet.filter(r => !(r.c && r.c[0] === t)); P.sheet.splice(first, 0, ...own); return true;
  }
  function gridDel(P, t, d, at) { const L = P.sheet.filter(r => r.c && r.c[0] === t && r.c[d] === at); if (!L.length || sizeT(P, t)[d - 1] < 2 || L.some(r => HOLE.test(plain(r.h)))) return false; P.sheet = P.sheet.filter(r => !L.includes(r)); P.sheet.forEach(r => { if (r.c && r.c[0] === t && r.c[d] > at) r.c[d]--; }); return true; }
  /* tách các câu đang chọn ở phần P thành một phần mới đứng ngay sau; bài điền từ, bảng, danh sách nối thì chỗ trống dính với bài nên không tách */
  const again = (S, was) => { let n = Math.min(...[...was.values()].flat().map(x => x[1])); S.parts.forEach(p => p.qs.forEach(q => { q.n = n++; delete q.no; })); renum(S); refer(S, was); }; /* đánh số lại liền từ trên xuống, chỗ trống và dẫn chứng đi theo */
  const canCarve = (S, P) => S.format === 'gs' && !/cloze/.test(P.mode) && !P.bank && !P.sheet && !P.multi && P.qs.length > 0;
  function carve(S, P, L) {
    const was = count(S), pick = P.qs.filter(q => L.includes(q)), Z = { ...JSON.parse(JSON.stringify({ ...P, qs: [], ly: undefined, au: undefined, nm: undefined })), qs: pick }; if (P.mode === 'read') { Z.paras = []; Z.title = ''; Z.mode = 'list'; delete Z.form; pick.forEach(q => { unmark(S, P, q.n); q.ev = ''; }); }
    P.qs = P.qs.filter(q => !L.includes(q)); S.parts.splice(S.parts.indexOf(P) + 1, 0, Z); again(S, was); return Z;
  }
  /* bỏ các câu L khỏi phần P (đã chép sang nháp khác) */
  const cut = (S, P, L) => { const Z = carve(S, P, L), was = count(S); S.parts.splice(S.parts.indexOf(Z), 1); again(S, was); };
  /* gom các phần cùng Nội dung đứng cạnh nhau, thứ tự theo lần gặp đầu tiên */
  function group(S) { const K = [], k = P => contOf(P) + (P.kind === 'Dạng của từ' ? '2' : ''), was = count(S); S.parts.forEach(P => { const c = contOf(P); if (!K.includes(c)) K.push(c); }); const L = S.parts.map((P, i) => [K.indexOf(contOf(P)), k(P).endsWith('2') ? 1 : 0, i, P]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map(x => x[3]); if (L.every((P, i) => P === S.parts[i])) return false; S.parts = L; again(S, was); rename(S); return true; }
  /* đưa cả phần Z vào cuối phần T đã có */
  function join(S, Z, T) { const was = count(S); Z.qs.forEach(q => { delete q.spot; }); /* hình của phần không đi theo */ if ((Z.ly || []).length) T.ly = [...(T.ly || []), ...Z.ly]; if (Z.words) T.words = (T.words || []).concat(Z.words.filter(w => !(T.words || []).some(x => x[0] === w[0] && x[1] === w[1]))); T.qs.push(...Z.qs); Z.qs = []; S.parts.splice(S.parts.indexOf(Z), 1); again(S, was); rename(S); return T; }
  function setExam(S, P, f) { setForm(S, P, f); P.nd = 'Tổng hợp'; P.kind = f === 'Đọc điền từ' ? 'Điền từ' : kindOf(P.nd, f); rename(S); }
  /* cả đề chưa gõ gì, chưa có hình, audio */
  const empty = S => !(S.audio || []).length && S.parts.every(P => bare(P) && !(P.ly || []).length && !(P.sheet || []).some(r => plain(r.h).replace(/\(\d+\)|_/g, '').trim()) && !(P.bank || []).some(b => plain(b[1]).trim())) && !(S.texts || []).some(T => plain(T.title).trim() || (T.pic || []).length || T.paras.some(p => plain(p.h).trim() || (p.pic || []).length));
  /* phần mới theo nội dung và dạng bài */
  function addForm(S, at, o) { const P = addPart(S, at, { kind: 'Từ vựng', n: o.n || 1 }); P.nd = o.nd; delete P.form; const n = P.qs.length; setForm(S, P, o.form); if (o.nd && !TSPEC[o.form]) setCont(S, P, o.nd); while (!/^(?:Viết đoạn|Kiến thức)$/.test(o.form) && P.qs.length > n) dropQ(S, P, P.qs[P.qs.length - 1]); rename(S); return P; }
  /* IELTS: dạng câu theo ielts.org -> kiểu ô trả lời (IE.KINDS) */
  const IMANY = 'Multiple choice, nhiều đáp án', IWORDS = 'Completion, chọn từ cho sẵn', ieForms = S => { const K = root.GBKinds, L = K && K.LIST[S.skill]; return L && /Reading|Listening/.test(S.skill) ? [L[0], IMANY, ...L.slice(1), IWORDS] : IE.KINDS; };
  /* Completion, chọn từ cho sẵn (Bảo yêu cầu 01/01/2027): từ nằm ở P.words, có nhãn A, B, C thì đáp án là nhãn, không thì là chữ. Danh sách nối của bài có chỗ trống (file có A, B, C trong khung) cũng là dạng này, chọn lại dạng thì giữ từ và đáp án */
  const ieBox = P => !!P.words || !!P.sheet && !P.multi && (P.bank || []).length > 0 && P.bank.every(b => plain(b[1]).trim());
  function ieWords(S, P) {
    if (P.words) return; if (ieBox(P)) { P.words = P.bank.map(b => [b[0], plain(b[1]).trim()]); delete P.bank; delete P.bankTitle; P.kind = 'Điền từ'; P.qs.forEach(q => { q.ans = q.key; q.key = ''; q.note = ''; }); }
    else { if (P.kind !== 'Điền từ') IE.retype(P, 'Điền từ'); if (!takeWords(S, P)) P.words = ['', '', ''].map(() => ['', '']); } P.form = IWORDS;
  }
  const ieKind = f => IE.KINDS.includes(f) ? f : IE.KINDS[f === IMANY ? 1 : /^Multiple/.test(f) ? 0 : /^True/.test(f) ? 2 : /^Yes/.test(f) ? 3 : /^Matching|^Plan/.test(f) ? 4 : 5];
  function ieForm(S, P) {
    if (ieBox(P)) return IWORDS; if (P.form === IWORDS) delete P.form;
    if (P.form && ieKind(P.form) === P.kind) return P.form; const L = ieForms(S), i = IE.KINDS.indexOf(P.kind); if (L === IE.KINDS || i < 0) return P.kind; if (i < 2) return L[i]; const R = S.skill === 'Reading'; if (R && i < 4) return L[i];
    const g = i === 4 ? 'match' : P.sheet ? 'notes' : 'fill', f = i > 3 ? root.GBKinds.kindOf(S.skill, g, plain(P.lead)) : ''; return L.includes(f) && ieKind(f) === P.kind ? f : L.find(x => ieKind(x) === P.kind) || P.kind;
  }
  /* IELTS Speaking (31/12/2026): soạn như đề thường, mỗi Part một phần Nghe và thu âm nên đăng, chấm được. speak: file Word đọc ra từng dòng thì xếp thành câu hỏi; Part 2 cả thẻ đề nằm ở lời dẫn cho học sinh đọc, dòng đầu là câu máy đọc */
  const VOICE = 'Nghe và thu âm', voiced = (label, lead, Q) => ({ label, kind: kindOf('Nói', VOICE), nd: 'Nói', form: VOICE, lead, title: '', mode: 'list', paras: [], qs: Q.map(t => ({ ...mk([]), stem: t })) });
  const order1 = D => { let n = 0; D.parts.forEach(P => P.qs.forEach(q => { q.n = ++n; })); };
  const speaking = () => { const D = { v: 1, format: 'gs', type: 'Speaking', parts: [voiced('Part 1', '', ['', '', '', '', '']), voiced('Part 2', '', ['']), voiced('Part 3', '', ['', '', '', '', ''])], files: { de: '', key: '' }, notes: [], nokey: true }; order1(D); return D; };
  function speak(D) {
    if (D.format !== 'ie' || D.skill !== 'Speaking') return D; const num = h => h.replace(/^((?:<[^>]+>|\s)*)(?:\d{1,2}\s*[.)]|[•●▪–-])\s*/, '$1');
    const parts = D.parts.map(P => { const L = P.paras.map(p => p.h).filter(h => plain(h).trim()), two = /2/.test(P.label), ask = h => /\?\W*$/.test(plain(h)) || /^\W*(?:\d{1,2}\s*[.)]\s*)?(?:tell me|describe|talk about)\b/i.test(plain(h)), i = Math.max(0, L.findIndex(h => /\bdescribe\b/i.test(plain(h))));
      return { ...voiced(P.label, two ? L.join('<br>') : L.filter(h => !ask(h)).join('<br>'), two ? L.length ? [num(L[i])] : [] : L.filter(ask).map(num)), ...(P.pic ? { pic: P.pic } : {}), ...(P.img ? { img: P.img } : {}) }; });
    const Z = { v: 1, format: 'gs', type: 'Speaking', parts, files: D.files || { de: '', key: '' }, notes: D.notes || [], nokey: true }; order1(Z); return Z;
  }
  const mk = opts => ({ n: 0, stem: '', opts, key: '', ans: '', exp: '', ev: '', clash: '', note: '' });
  const count = S => { const m = new Map(); S.parts.forEach(P => m.set(P, P.qs.map(q => [q, q.n, lab(q), lab(q) + spread(S, P, q) - 1]))); return m; };

  /* was: số cũ của từng câu; đổi mọi chỗ nhắc tới số câu theo số mới */
  function refer(S, was) {
    const every = {};
    S.parts.forEach(P => {
      const old = was.get(P) || [], mark = {}, shown = {}; old.forEach(([q, n, l]) => { if (P.qs.includes(q)) { mark[n] = every[n] = q.n; shown[l] = lab(q); } });
      const re = (h, p) => h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (mark[d] || d) + '"').replace(/\((\d+)\)/g, (m, d) => p && shown[d] ? '(' + shown[d] + ')' : m);
      P.paras.forEach(p => { p.h = re(p.h, P.mode === 'cloze'); }); if (P.sheet) P.sheet.forEach(r => { r.h = r.h.replace(/\((\d+)\) ______/g, (m, d) => '(' + (shown[d] || d) + ') ______'); });
      if (P.miss) P.miss = P.miss.map(n => mark[n] || (old.some(o => o[1] === n) ? 0 : n)).filter(Boolean);
      if (!old.length || !P.qs.length) return; const a = Math.min(...old.map(o => o[2])), b = Math.max(...old.map(o => o[3])), l = P.qs.map(lab), c = Math.min(...l), d = Math.max(...P.qs.map(q => lab(q) + spread(S, P, q) - 1)); if (a === c && b === d) return;
      if (b > a) P.lead = P.lead.replace(new RegExp('(^|\\D)' + a + '(\\D{1,12})' + b + '(?!\\d)', 'g'), (m, x, y) => x + c + y + d); else P.lead = P.lead.replace(new RegExp('\\b(Question|Câu)( )' + a + '(?!\\d)', 'g'), (m, x, y) => d > c ? (x === 'Câu' ? x : 'Questions') + y + c + '–' + d : x + y + c);
    });
    if (S.texts) S.texts.forEach(T => T.paras.forEach(p => { p.h = p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (every[d] || d) + '"'); }));
  }
  const setLab = (q, l) => { if (l === q.n) delete q.no; else q.no = l; };
  /* đặt câu q vào P ở chỗ at (sau câu at - 1) */
  function put(S, P, at, q) {
    P.qs.splice(at, 0, q); const L = all(S), i = L.indexOf(q), prev = L[i - 1], tops = L.slice(0, i).map(z => z.n), own = P.qs[at - 1] || P.qs[at + 1], again = L.some(z => z !== q && z.no), labs = new Map(L.map(z => [z, z === q ? 0 : lab(z)]));
    let need = q.n = prev ? Math.max(...tops) + 1 : S.format === 'va' ? 31 : 1; for (let k = i + 1; k < L.length; k++) if (L[k].n === need) L[k].n = ++need; else if (L[k].n > need) break;
    need = !own ? again ? 1 : q.n : at ? labs.get(own) + 1 : labs.get(own); labs.set(q, need); for (let k = i + 1; k < L.length && labs.get(L[k]) === need; k++) labs.set(L[k], ++need);
    L.forEach(z => setLab(z, labs.get(z))); renum(S);
  }
  const GAP = '(?:</[^>]*>)*(?:\\s*(?:_+|…+|\\.{3,}))?(?:</[^>]*>)*'; /* vạch trống đứng sau số, không lấy dấu chấm cuối câu */
  const blank = n => '(' + n + ') ______', blankAt = blank;
  /* câu mới cùng kiểu với câu đứng trước; text: phần chưa có câu nào mà muốn câu điền */
  function addQ(S, P, at, text) {
    if (P.multi) return null; const was = count(S), like = P.qs[at - 1] || P.qs[at], tf = /True|Yes/.test(P.kind) && S.format === 'ie';
    const q = mk(like ? like.opts.map(o => FIX.test(plain(o)) ? o : '') : tf ? (/^Yes/.test(P.kind) ? ['Yes', 'No', 'Not Given'] : ['True', 'False', 'Not Given']) : text || P.bank || P.kind === 'Điền từ' && S.format === 'ie' ? [] : ['', '', '', '']);
    put(S, P, at, q); refer(S, was); const n = blank(lab(q)), prev = P.qs[at - 1];
    if (P.sheet) { const k = prev ? P.sheet.findIndex(r => r.h.includes(blank(lab(prev)))) : -1, r = P.sheet[k]; P.sheet.splice(k < 0 ? P.sheet.length : k + 1, 0, { h: n, ...(r && r.c ? { c: r.c.slice() } : {}) }); }
    else if (P.mode === 'cloze') {
      const re = prev && new RegExp('\\(' + lab(prev) + '\\)' + GAP), p = prev && P.paras.find(z => re.test(z.h));
      if (p) p.h = p.h.replace(re, m => m.replace(/\s+$/, '') + ' ' + n + (/\s$/.test(m) ? ' ' : '')); else if (P.paras.length) { const z = P.paras.filter(y => !y.src).pop() || P.paras[P.paras.length - 1]; z.h += (z.h ? ' ' : '') + n; } else P.paras.push({ h: n, src: false });
    }
    return q;
  }
  /* phần chỉ giữ tối đa max câu: dư thì xóa từ câu cuối lên, thiếu thì thôi; trả về số câu đã bỏ */
  const sizeOf = (S, P) => P.qs.reduce((n, q) => n + spread(S, P, q), 0);
  function trim(S, P, max) { let k = 0; while (max > 0 && P.qs.length > 1 && sizeOf(S, P) > max && dropQ(S, P, P.qs[P.qs.length - 1])) k++; return k; }
  const unmark = (S, P, n) => (S.texts && S.texts[P.t] || P).paras.forEach(p => { p.h = p.h.replace(new RegExp('<mark data-q="' + n + '">([\\s\\S]*?)</mark>', 'g'), '$1'); });
  /* xóa câu; chỗ trống trong bài thì điền lại đáp án đúng để câu văn không bị hụt */
  function dropQ(S, P, q) {
    if (P.multi) return false; const was = count(S), n = lab(q), i = all(S).indexOf(q), bank = P.bank && P.bank.find(b => b[0] === q.key), full = q.opts.length ? q.opts['ABCDEFGH'.indexOf(q.key[0] || '-')] || '' : bank ? (plain(bank[1]) ? bank[1] : esc(bank[0])) : esc(String(q.ans || '').split(/\s+\/\s+/)[0]), word = full.replace(/<\/?mark[^>]*>/g, '');
    unmark(S, P, q.n); if (P.sheet) P.sheet.forEach(r => { r.h = r.h.replace(blank(n), () => word); }); else if (P.mode === 'cloze') P.paras.forEach(p => { p.h = p.h.replace(new RegExp('\\(' + n + '\\)' + GAP), m => word + (m.match(/<[^>]*>/g) || []).join('') + (/\s$/.test(m) ? ' ' : '')); });
    const rest = all(S).slice(i + 1), labs = new Map(rest.map(z => [z, lab(z)])); let gone = q.n, l = n; P.qs.splice(P.qs.indexOf(q), 1);
    for (const z of rest) { if (z.n !== gone + 1) break; z.n = gone++; } for (const z of rest) { if (labs.get(z) !== l + 1) break; labs.set(z, l++); } rest.forEach(z => setLab(z, labs.get(z))); renum(S);
    refer(S, was); return true;
  }
  /* tên phần: hai phần cùng tên thì đánh số sau tên */
  function rename(S) {
    if (S.format === 'ly') return; /* mục lý thuyết giữ tên của đề mục */
    if (S.format === 'ie') { if (/Reading|Listening/.test(S.skill)) IE.relabel(S.parts); return; } if (S.format === 'gs') { X.relabel(S.parts); if (S.type === 'Speaking') S.parts.forEach((P, i) => { P.label = 'Part ' + (i + 1); }); return; }
    const base = P => P.label.replace(/\s+\d+$/, ''), n = {}, k = {}; if (S.format === 'to') return; S.parts.forEach(P => { n[base(P)] = (n[base(P)] || 0) + 1; }); S.parts.forEach(P => { const l = base(P); P.label = n[l] > 1 ? l + ' ' + (k[l] = (k[l] || 0) + 1) : l; });
  }
  /* phần mới đứng sau phần at; o: { kind, n: số câu, text: câu điền } */
  function addPart(S, at, o) {
    const ie = S.format === 'ie', k = o.kind, by = S.parts[at], same = S.parts.find(P => P.label.replace(/\s+\d+$/, '') === k), text = !!o.text || k === 'Viết đoạn';
    const mode = ie ? S.skill === 'Reading' ? 'read' : 'list' : /^(?:Đọc điền từ|Điền từ|Điền câu)$/.test(k) ? 'cloze' : k === 'Sắp xếp' ? 'order' : /^(?:Đọc hiểu|Kiến thức)$/.test(k) ? 'read' : 'list';
    const P = { label: k, kind: ie ? IE.KINDS[0] : S.format === 'tn' && TN.includes(k) ? '' : k, ...(text && !/^(?:gs|ie)$/.test(S.format) ? { free: true } : {}), lead: S.format !== 'gs' && !ie && same ? same.lead : '', title: '', mode, paras: !ie && /cloze|read/.test(mode) ? [{ h: '', src: false }] : [], qs: [], ...(ie ? { t: by && Number.isInteger(by.t) ? by.t : 0 } : {}) };
    const was = count(S), m = k === 'Kiến thức' ? 0 : ie && k === IE.KINDS[1] ? Math.max(2, o.n) : o.n; S.parts.splice(at + 1, 0, P); renum(S); for (let i = 0; i < m; i++) put(S, P, i, mk(text || ie ? [] : ['', '', '', ''])); refer(S, was); if (ie) IE.retype(P, k);
    if (same && by && P.lead) { const r = same.qs.map(lab), z = P.qs.map(lab); if (r.length && z.length) P.lead = P.lead.replace(new RegExp('(^|\\D)' + Math.min(...r) + '(\\D{1,12})' + Math.max(...r) + '(?!\\d)', 'g'), (x, a, b) => a + Math.min(...z) + b + Math.max(...z)); }
    rename(S); return P;
  }
  /* chỗ trống của phần điền chưa có trong bài đọc */
  const lost = P => P.mode !== 'cloze' ? [] : P.qs.filter(q => !P.paras.some(p => new RegExp('\\(' + lab(q) + '\\)').test(plain(p.h)))).map(lab);
  /* chữ dán nhiều dòng thành nhiều đoạn; dòng bị ngắt giữa câu (chép từ PDF) thì nối lại trước */
  const paste = (T, i, t) => { const N = t.replace(/\r/g, '').split('\n').filter(x => x.trim()), L = t.replace(/\r/g, '').split(/\n\s*\n/).flatMap(b => X.rejoin(b.split('\n').map(x => esc(x.trim())).filter(Boolean), false, true)); if (N.length < 2) return false; T.paras.splice(i, 1, ...L.map((h, k) => k ? { h, src: false } : { ...T.paras[i], h })); return true; };

  /* ---- đổi chỗ hai đáp án a, b của một câu, đáp án đúng đi theo; q trống: hai mục trong danh sách nối của phần. Trả về '' là không đổi được, 'said' là lời giải thích có nhắc tới chữ cái vừa đổi ---- */
  const canSwap = (P, q) => q ? q.opts.length > 1 && !P.bank && !/lỗi/i.test(P.label + (P.form || '')) && !q.opts.some(o => FIX.test(plain(o).trim())) : !!P.bank && P.bank.filter(b => plain(b[1]).trim()).length > 1;
  /* câu nào xáo đáp án theo từng em được: bỏ câu tìm lỗi sai, đáp án cố định, đáp án nhắc tới đáp án khác, đáp án theo thứ tự sẵn ([I], [II], đoạn 1, 2) */
  const REFER = /\b(?:all|both|none|neither|either|any)\b.*\b(?:above|below|options?|answers?)\b|\b(?:both|neither|either|only)\s+[A-H]\b|(?:^|[^\w'’])[A-H]\s*(?:,|&|and|or|nor|và|hoặc)\s*[A-H](?![\w'’])|(?:tất cả|cả hai|cả ba|không).*(?:trên|đều|đáp án|phương án)|(?:câu|đáp án|phương án|options?|answers?|pictures?|hình)\s+[A-H](?![\w'’])/i, STEP = /^(?:[[(]?\s*(?:[IVX]+|\d)\s*[\])]?|(?:paragraph|đoạn)\s*\d+)\.?$/i;
  const canMix = (label, opts) => { const O = opts.map(o => plain(o).trim()); return O.length > 1 && !/lỗi/i.test(label) && !O.some(o => FIX.test(o) || REFER.test(o)) && !O.every(o => STEP.test(o)); };
  function swap(P, q, a, b) {
    const N = q ? q.opts.length : (P.bank || []).length, l = i => q ? 'ABCDEFGH'[i] : P.bank[i][0]; if (a === b || !(a >= 0 && b >= 0 && a < N && b < N) || !canSwap(P, q)) return '';
    const x = l(a), y = l(b), turn = k => k === x ? y : k === y ? x : k, Q = q ? [q] : P.qs, hit = Q.filter(z => q || z.key === x || z.key === y);
    if (q) [q.opts[a], q.opts[b]] = [q.opts[b], q.opts[a]]; else [P.bank[a][1], P.bank[b][1]] = [P.bank[b][1], P.bank[a][1]];
    Q.forEach(z => { if (z.key) z.key = z.key.split(' ').map(turn).sort().join(' '); if (z.clash) z.clash = turn(z.clash); });
    const s = '(?:' + x + '|' + y + ')', end = '(?![\\wÀ-ỹ])', re = new RegExp('(?:^|\\n)\\s*' + s + '\\s*[.):–-]|(?:[Đđ]áp án|ĐÁP ÁN|[Pp]hương án|[Cc]họn|[Oo]ption|[Aa]nswer)\\W{0,3}' + s + end + '|(?:^|[^\\wÀ-ỹ])' + s + '\\s+(?:đúng|sai|không|correct|incorrect|wrong)|\\(' + s + '\\)');
    return hit.some(z => re.test(z.exp || '')) ? 'said' : 'ok';
  }

  /* ---- nhập đáp án nhanh: đọc "1B 2C", "1-5: BCADB", "BCADB", "5. kindness" hoặc mỗi dòng một đáp án. Có số thì ghép theo số câu ghi trong đề, không số thì ghép lần lượt.
     Trả về { rows: [{ q, key | ans | bad }], extra: đáp án không có câu nào nhận, none: các câu chưa có } ---- */
  const WORDS = { t: 'true', f: 'false', ng: 'not given', y: 'yes', n: 'no', 'đúng': 'true', 'đ': 'true', sai: 'false', s: 'false' }, TFS = '(?:true|false|not given|yes|no|ng|t|f|y|n|đúng|sai)';
  function oneKey(P, q, w) {
    const t = w.trim().replace(/^[([]|[)\].,;]+$/g, '').trim(), low = t.toLowerCase(), O = q.opts.map(o => plain(o).trim().toLowerCase()), L = 'ABCDEFGH'.slice(0, O.length), U = t.toUpperCase();
    if (P.bank) { const b = P.bank.find(x => x[0].toLowerCase() === low.replace(/[.)].*$/, '')); return b ? { key: b[0] } : { bad: t }; }
    if (!O.length) return w.trim() ? { ans: w.trim() } : { bad: '' };
    const tf = O.every(o => /^(?:true|false|not given|yes|no)$/.test(o)), word = O.indexOf(low); if (word >= 0) return { key: L[word] }; if (tf && WORDS[low] && O.includes(WORDS[low])) return { key: L[O.indexOf(WORDS[low])] };
    if (P.any && /^[A-H](?:[\s,;&+/]*[A-H])*$/.test(U)) { const k = [...new Set(U.match(/[A-H]/g))].sort(); return k.every(x => L.includes(x)) ? { key: k.join(' ') } : { bad: t }; }
    const m = /^([A-H])(?:\s*[.):–-]\s*\S.*|\s+\S.*)?$/i.exec(t), k = m && m[1].toUpperCase(); return k && L.includes(k) && (t.length === 1 || /^.\s*[.):–-]/.test(t) || O[L.indexOf(k)] === low.slice(1).trim()) ? { key: k } : { bad: t };
  }
  const TITLE = /^(?:(?:answer )?keys?|(?:bảng )?đáp án|(?:exercise|unit|part|section|bài|phần)\s*(?:tập\s*)?(?:\d+|[IVX]+)?(?:\s*[.:–-].*)?|[IVX]+\s*[.)]\s*[A-ZÀ-Ỹ &]{4,})\s*:?$/i;
  function keyTokens(text, count) {
    const lines = text.replace(/\u00a0/g, ' ').replace(/(?:câu|question)\s*(?=\d)/gi, '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !TITLE.test(x)), out = []; if (!lines.length) return out;
    const HEAD = new RegExp('^(\\d{1,3})(?:\\s*[.):=–-]\\s*(?!\\d)|\\s+|(?=(?:[A-H]|' + TFS + ')(?![A-Za-zÀ-ỹ])))', 'i'), RANGE = /^(\d{1,3})\s*[-–]\s*(\d{1,3})\s*[.):]?\s*([A-H][A-H\s,;]*)$/i, PAIRS = /^(?:\d{1,3}\s*[.):=–-]?\s*[A-H](?![A-Za-z])[\s,;|]*)+$/i;
    if (!HEAD.test(lines[0]) && !RANGE.test(lines[0]) && lines.filter(l => HEAD.test(l) || RANGE.test(l)).length * 2 < lines.length) {
      const one = lines.join(' '); if (lines.length > 1 && lines.length === count) return lines.map(w => ({ w }));
      if (/^[A-H\s,;.|-]+$/.test(one) || /^[A-Ha-h](?:[\s,;.|-]+[A-Ha-h])*$/.test(one)) return one.match(/[A-H]/gi).map(w => ({ w })); if (new RegExp('^' + TFS + '(?:[\\s,;]+' + TFS + ')*$', 'i').test(one)) return one.match(new RegExp(TFS + '(?![a-zđ])', 'gi')).map(w => ({ w })); return lines.map(w => ({ w }));
    }
    let prev = 0; const MID = new RegExp('[\\s,;|]+(\\d{1,3})(?:\\s*[.):=–-]\\s*(?!\\d)|\\s*(?=(?:[A-H]|' + TFS + ')(?![\\wÀ-ỹ\'’])))', 'gi');
    lines.forEach(l => {
      const r = RANGE.exec(l), rk = r && r[3].match(/[A-H]/gi); if (r && rk.length === r[2] - r[1] + 1) { rk.forEach((w, i) => out.push({ n: +r[1] + i, w })); prev = +r[2]; return; }
      if (PAIRS.test(l.replace(/(\d)([A-H])(?=\d)/gi, '$1$2 '))) { for (const m of l.matchAll(/(\d{1,3})\s*[.):=–-]?\s*([A-H])/gi)) { out.push({ n: +m[1], w: m[2] }); prev = +m[1]; } return; }
      const h = HEAD.exec(l); if (!h) { const z = out[out.length - 1]; if (z && !z.w) z.w = l; return; }
      let cur = { n: +h[1], w: '' }, from = h[0].length; prev = cur.n; MID.lastIndex = Math.max(0, from - 1);
      for (let m; (m = MID.exec(l));) { if (+m[1] !== prev + 1 || !l.slice(from, m.index).trim()) { MID.lastIndex = m.index + 1; continue; } cur.w = l.slice(from, m.index).replace(/[\s,;|]+$/, '').trim(); out.push(cur); cur = { n: +m[1], w: '' }; prev = cur.n; from = m.index + m[0].length; MID.lastIndex = Math.max(from - 1, m.index + 1); }
      cur.w = l.slice(from).trim(); out.push(cur);
    }); return out;
  }
  function readKeys(parts, text) {
    const T = parts.flatMap(P => P.kind === 'Viết đoạn' ? [] : P.qs.map(q => ({ P, q }))), rows = [], extra = [], got = new Set(); let at = 0;
    keyTokens(String(text), T.length).forEach(k => {
      let i = at; if (k.n != null) { i = T.findIndex((z, j) => j >= at && lab(z.q) === k.n); if (i < 0) i = T.findIndex((z, j) => j < at && !got.has(z.q) && lab(z.q) === k.n); }
      const z = T[i]; if (!z) { extra.push((k.n != null ? k.n + ' ' : '') + k.w); return; } at = i + 1; got.add(z.q); rows.push({ q: z.q, ...(k.w ? oneKey(z.P, z.q, k.w) : { bad: '' }) });
    });
    return { rows, extra, none: T.map(z => z.q).filter(q => !rows.some(r => r.q === q && r.bad == null) && !(q.key || String(q.ans).trim())) };
  }
  const giveKeys = rows => rows.forEach(r => { if (r.bad != null) { r.q.note = r.bad ? 'Key ghi “' + r.bad + '”, không khớp câu này' : 'Key có số câu mà không có đáp án'; return; } if (r.key) r.q.key = r.key; else r.q.ans = r.ans; r.q.clash = ''; r.q.note = ''; });

  /* ---- chép phần P của nháp S vào cuối nháp D: câu nối số tiếp theo, số ghi trong đề giữ nguyên, dẫn chứng và audio đi theo ---- */
  function attach(D, P, S) {
    let n = Math.max(0, ...all(D).map(q => q.n)); const Z = JSON.parse(JSON.stringify(P)), mark = {}; Z.qs.forEach(q => { const l = lab(q); mark[q.n] = ++n; q.n = n; setLab(q, l); });
    Z.paras.forEach(p => { p.h = p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (mark[d] || d) + '"'); }); delete Z.au;
    const f = P.au && (S.audio || [])[P.au[0]]; if (f) { D.audio = D.audio || []; let k = D.audio.findIndex(x => x.src === f.src); if (k < 0) k = D.audio.push({ ...f }) - 1; Z.au = [k, P.au[1]]; }
    D.parts.push(Z); if (D.parts.some(wide)) seat(D); if (!S.nokey) delete D.nokey; rename(D); return Z;
  }

  /* ---- Hoàn tác: mỗi bước giữ nguyên nháp. Gõ liền một chỗ gom thành một bước. Hình giữ đúng đối tượng đang dùng, tải lên sau vẫn có link ---- */
  function history(max = 60, gap = 800, clock = Date.now) {
    let past = [], next = [], now = '', kind = null, at = 0, k = 0; const ids = new WeakMap(), pics = new Map();
    const snap = S => JSON.stringify(S, (key, v) => key === 'pic' && Array.isArray(v) ? v.map(x => { if (!ids.has(x)) { ids.set(x, ++k); pics.set(k, x); } return { k: ids.get(x), w: x.w, h: x.h }; }) : v);
    const back = s => JSON.parse(s, (key, v) => key === 'pic' && Array.isArray(v) ? v.map(z => { const x = pics.get(z.k); if (z.w) { x.w = z.w; x.h = z.h; } return x; }) : v);
    const go = (a, b) => { if (!a.length) return null; b.push(now); now = a.pop(); kind = null; return back(now); };
    return {
      reset(S) { past = []; next = []; now = snap(S); kind = null; pics.forEach((x, i) => { if (!now.includes('"k":' + i + ',')) pics.delete(i); }); },
      /* what: chỗ đang gõ; không có thì là một bước riêng */
      note(S, what) { const z = snap(S); if (z === now) return; const t = clock(); if (!(what && what === kind && t - at < gap)) { past.push(now); if (past.length > max) past.shift(); } now = z; kind = what || null; at = t; next = []; },
      /* đổi do máy (hình tải xong): không thành bước */
      quiet(S) { now = snap(S); }, undo: () => go(past, next), redo: () => go(next, past), get can() { return [past.length, next.length]; }
    };
  }
  /* Câu trống hoàn toàn (Bảo yêu cầu 31/12/2026): không đề, không lựa chọn, không đáp án, không giải thích, không hình. Lúc đăng thì bỏ, không báo thiếu.
     Phần có đoạn văn điền từ, bảng, khung từ, danh sách chọn thì chỉ tính khi cả phần còn trống, vì câu ở đó gắn với chỗ trống trong bài */
  const bareIn = P => empty({ parts: [{ ...P, ly: [] }] }), void1 = q => !plain(q.stem || '').trim() && !q.key && !q.ans.trim() && !q.exp.trim() && !q.note && !q.clash && !q.root && !q.spot && !q.img && !(q.pic || []).length && q.opts.every(h => !plain(h).trim());
  const blanks = S => { if (S.format === 'ie' || S.format === 'ly') return []; const all = S.parts.flatMap(P => P.qs), L = S.parts.flatMap(P => bareIn(P) ? P.qs : P.mode === 'cloze' || P.any || P.multi || P.words || P.sheet || P.bank ? [] : P.qs.filter(void1)); return L.length < all.length ? L : []; };
  /* bài chỉ có lý thuyết: có lý thuyết, ngoài ra chưa gõ gì */
  const lessonOnly = S => S.format !== 'ie' && S.format !== 'ly' && !S.noly && S.parts.some(P => (P.ly || []).length) && empty({ ...S, parts: S.parts.map(P => ({ ...P, ly: [] })) });
  const dropBlanks = S => { const L = blanks(S); L.forEach(q => { const P = S.parts.find(z => z.qs.includes(q)); if (P) { if (bareIn(P)) delete P.any; dropQ(S, P, q); } }); return L.length; };
  root.GBExamOps = { trim, sizeOf, blanks, lessonOnly, dropBlanks, nameOf, CONT, FORMS, fit, EXAM, setExam, empty, ONE, MANY, TOEIC, contOf, formOf, look: P => (specOf(formOf(P)) || [])[2] || '', lossy, tagged, setForm, setCont, assign, rooted, lift, speaking, speak, spotPics, canSpot, normSpot, spotAdd, spotTurn, spotDel, spotGone, spotDrag, canWords, takeWords, relabel, gridAdd, gridDel, canCarve, carve, cut, group, join, addForm, ieForms, ieForm, ieKind, ieWords, IWORDS, wide, width, seat, toggle, kinds, bare, rekind, addQ, dropQ, addPart, rename, lost, paste, canSwap, canMix, swap, readKeys, giveKeys, attach, history };
})(typeof window === 'undefined' ? globalThis : window);
