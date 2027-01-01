/* Đăng đề soạn trong Học liệu: đổi nháp thành bản học sinh thấy (live, không có đáp án), dẫn chứng cho In-class, đáp án, rồi gọi exam_publish trên Supabase.
   Một đường cho mọi chương trình: trang học sinh luôn là soan/de-*.html (soan/run.js), live.frame ghi đề dùng khung nào; mã, tên theo chương trình ở META. */
window.GBExamPublish = (() => {
  'use strict';
  const X = window.GBExamImport, V = window.GBExamPreview, pad = n => String(n).padStart(2, '0');
  const year = (d = new Date()) => { const y = d.getFullYear() % 100, a = d.getMonth() >= 5 ? y : y - 1; return pad(a) + pad(a + 1); }; /* năm học từ tháng 6: 2627 */
  /* mã, tên theo khuôn các đề đang chạy; part (Đề cương, Bài tập) thì thêm vào sau */
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const no = r => (/(\d+)$/.exec(r.group_label) || [, ''])[1], tail = r => r.part ? ' · ' + r.part : '';
  /* mã 2627-10 đến 15 của TN THPT, V-ACT đã dùng cho đề nay mang số 05 đến 10, nên đề mới số đó thêm chữ b */
  const ma = r => no(r) + (year() === '2627' && +no(r) >= 10 && +no(r) <= 15 ? 'b' : '');
  /* IELTS: số 01 đến 15 đều đã có mã cũ (file ielts04 đến 13, đề soạn 01, 15), nên đề mới các số đó thêm chữ b */
  const maIe = r => no(r) + (+no(r) <= 15 ? 'b' : '');
  const META = {
    tn: r => ({ code: 'tn' + year() + '-' + ma(r), title: 'TN THPT - Đề ' + no(r), name: 'AC12 · TN THPT ' + no(r), program: 'ac12', skill: 'thpt' }),
    va: r => ({ code: 'dgnl' + year() + '-' + ma(r), title: 'V-ACT - Đề ' + no(r), name: 'AC12 · ĐGNL ' + no(r), program: 'ac12', skill: 'dgnl' }),
    to: r => ({ code: 'to' + year() + '-' + no(r), title: 'TOEIC - Đề ' + no(r), name: 'TO · TOEIC ' + no(r), program: 'toeic' }),
    gs: r => { const g = /^GS(\d+)/.exec(r.program), p = g ? 'GS' + g[1] : r.program; return { code: (r.program + '-' + year() + '-' + slug(r.group_label)).slice(0, 38).replace(/-$/, ''), title: p + ' - ' + r.group_label, name: p + ' · ' + r.group_label, program: r.program === 'IE' ? 'ielts' : g ? 'ac' + pad(g[1]) : r.program.toLowerCase() }; },
    ly: r => { const m = META.gs(r); return { ...m, page: 'soan/doc' }; },
    ie: (r, k) => ({ code: 'IELTS' + maIe(r), title: 'Test ' + no(r) + ' - ' + k, name: 'IE · ' + k + ' ' + no(r), program: 'ielts', skill: k === 'Reading' ? null : k.toLowerCase(), ord: { Reading: 1, Listening: 3, Writing: 5, Speaking: 7 }[k] })
  };
  /* mã, tên theo chỗ cất đề, không theo kiểu soạn: đề soạn kiểu nào cũng cất được vào mọi chương trình (28/12/2026) */
  const fam = (doc, r) => /^(?:ie|ly)$/.test(doc.format) ? doc.format : { TN: 'tn', DGNL: 'va', TO: 'to' }[r.program] || 'gs';
  const can = (doc, r) => !!META[doc.format] && doc.skill !== 'Speaking' && (/^(?:gs|ly)$/.test(fam(doc, r)) || !!no(r));
  function meta(doc, r) { const sp = doc.type === 'Speaking' && r.program === 'IE' && no(r), as = doc.format === 'ie' || sp, m = { page: 'soan/de', skill: null, ...META[sp ? 'ie' : fam(doc, r)](r, sp ? 'Speaking' : doc.skill) }; if (r.part) { m.code += '-' + (as ? r.part : slug(r.part)); if (!as) { m.title += ' - ' + r.part; m.name += ' ' + r.part; } m.pre = r.part + ' · '; } return m; }
  /* Tách phần theo từng bản (Bảo yêu cầu 31/12/2026): P.skip ghi bản nào không lấy phần này (p Luyện tập, m Thi thử). In-class luôn đủ mọi phần, tới buổi mới chọn phần dạy (inclass.html); chữ i trong nháp cũ bỏ qua. Bản đăng ghi live.use = { mock: { at: thứ tự phần, q: số câu }, practice, inclass }; không tách thì không có. Số câu giữ nguyên ở mọi bản */
  const VERS = [['practice', 'p'], ['mock', 'm']];
  /* các phần tick được, đúng thứ tự phần của bản đăng: IELTS Reading, Listening là từng passage, part (gồm nhiều nhóm câu), Writing là từng task */
  const units = doc => { if (doc.format === 'ly') return []; if (doc.format === 'ie' && doc.skill === 'Writing') return doc.parts.map(P => ({ label: P.label, parts: [P] })); const A = doc.parts.filter(P => P.qs.length); if (doc.format !== 'ie') return A.map(P => ({ label: window.GBExamOps.nameOf(P), parts: [P] }));
    return [...new Set(A.map(P => P.t || 0))].sort((a, b) => a - b).map((t, k) => ({ label: doc.skill === 'Listening' ? 'Part ' + (t + 1) : 'Passage ' + (k + 1), parts: A.filter(P => (P.t || 0) === t) })); };
  const canSplit = doc => units(doc).length > 1, skips = (U, c) => U.parts.some(P => (P.skip || '').includes(c)), split = doc => canSplit(doc) && units(doc).some(U => VERS.some(([, c]) => skips(U, c)));
  const useOf = (doc, B) => { const A = units(doc), all = A.map((U, i) => i); return Object.fromEntries(VERS.concat([['inclass', '-']]).map(([v, c]) => { let at = all.filter(i => !skips(A[i], c)); if (!at.length) at = all;
    return [v, { at, q: B.tasks ? [] : at.flatMap(i => { const [a, z] = B.passages[i].range; return Array.from({ length: z - a + 1 }, (_, k) => a + k); }), ...(doc.format === 'ie' ? { p: at.map(i => B.tasks ? B.tasks[i].id : i + 1) } : {}) }]; })); }; /* p: mã phần (parts[].id) của IELTS, mỗi phần nộp riêng */
  /* số phút của Mock khi chưa đặt; IELTS Reading, Writing mặc định theo giờ thi thật, Listening theo audio */
  const small = doc => doc.format === 'gs' && !/^(?:Đề thi|Đề cương|Bài tập)$/.test(doc.type) ? Math.min(60, Math.max(10, Math.ceil(doc.parts.reduce((n, P) => n + P.qs.length + (P.kind === 'Viết đoạn' ? 15 : /^Dịch /.test(P.form || '') ? 9 * P.qs.length : 0), 0) / 5) * 5)) : 0; /* nháp một phần (Từ vựng, Đọc...): khoảng một phút một câu */
  const mins = doc => doc.mins || (doc.format === 'ie' && doc.skill === 'Writing' ? doc.parts.reduce((n, P, i) => n + (+(/\d+/.exec(P.label) || [i + 1])[0] === 1 ? 20 : 40), 0) : 0) || small(doc) || { tn: 50, va: 40, to: Math.max(15, Math.round(doc.parts.reduce((n, P) => n + P.qs.length, 0) * 0.6 / 5) * 5) }[doc.format] || 60;
  /* dạng của từng câu cho khung Dạng bài cần luyện (lms-kinds.js đọc qua exam_kinds); Global Success chỉ tính đề thi */
  const GS = { 'Dạng của từ': 'Từ vựng', 'Biển báo': 'Đọc hiểu', 'Sắp xếp': 'Sắp xếp hội thoại, đoạn văn', 'Kiến thức': '', 'Viết đoạn': '', 'Dịch đoạn văn': '', 'Nghe chép': 'Nghe', 'Nói': 'Giao tiếp' };
  const EN = { 'Điền từ': 'Đọc điền từ', 'Điền câu': 'Đọc điền từ', 'Trắc nghiệm': '', 'Tìm lỗi sai': 'Ngữ pháp', 'Câu đồng nghĩa': 'Viết câu' }, sayGs = t => { const k = EN[t] == null ? t : EN[t]; return GS[k] == null ? k : GS[k]; };
  function kinds(doc, B, qids, r) {
    const o = {}, on = new Set(qids), put = (t, q) => { if (t && on.has('q' + q)) (o[t] = o[t] || []).push(q); }, K = window.GBKinds, each = (P, f) => { for (let n = P.range[0]; n <= P.range[1]; n++) f(n); };
    const F = fam(doc, r); if (F === 'to' || (F === 'gs' && doc.type !== 'Đề thi')) return o;
    if (doc.format !== 'ie') B.passages.forEach((P, i) => { const p = doc.parts[B.at[i]], k = doc.format === 'gs' ? F === 'gs' ? p.kind : window.GBExamOps.look(p) : p.label.replace(/ \d+$/, ''), t = F === 'gs' ? sayGs(k) : k === 'Đọc điền từ' ? 'Điền từ' : k; each(P, n => put(t, n)); });
    else B.passages.forEach(P => { (P.groups || []).forEach(g => { const m = /(\d+)(?:\D+(\d+))?/.exec(g.title), t = K.kindOf('Reading', g.kind, g.lines.join(' ')); for (let n = +m[1]; n <= +(m[2] || m[1]); n++) put(t, n); }); let gi = ''; (P.blocks || []).forEach(b => { if (b.gi != null) gi = b.gi; const t = K.kindOf('Listening', b.kind, gi); b.qs.forEach(n => put(t, n)); }); });
    /* IELTS: Bảo đã chọn dạng câu lúc soạn thì theo đó, không đoán theo lời dẫn */
    if (doc.format === 'ie') doc.parts.forEach(P => { const k = P.form === window.GBExamOps.IWORDS ? window.GBKinds.kindOf(doc.skill, 'notes', X.plain(P.lead)) : P.form, t = P.form === window.GBExamOps.IWORDS && !/completion|labelling/i.test(k) ? 'Summary completion' : String(k || '').replace(/, nhiều đáp án$/, ''); if (t) P.qs.forEach(q => { Object.keys(o).forEach(k => { o[k] = o[k].filter(n => n !== q.n); if (!o[k].length) delete o[k]; }); put(t, q.n); }); });
    return o;
  }
  /* bài đọc: khung tự đổi < & thành chữ, chỉ nhận đậm, nghiêng, gạch chân; xuống dòng là ký tự xuống dòng */
  /* TN THPT, bật Xáo đáp án: số các câu trang Mock được xáo; máy vẫn lưu và chấm theo chữ gốc */
  const mixOf = A => A.flatMap(P => (P.groups || []).filter(g => g.kind === 'mcq').flatMap(g => g.items.filter(it => Array.isArray(it[2]) && window.GBExamOps.canMix(P.label, it[2].map(o => o[1]))).map(it => it[0])));
  const canMix = doc => doc.format === 'tn', mixed = doc => mixOf(V.build(doc).passages || []).length;
  const raw = h => h.replace(/<br\s*\/?>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  /* khung IELTS: bỏ dấu sửa của bản soạn (xem exam-preview-ie.js) */
  const bareOf = o => JSON.parse(JSON.stringify(o).replace(/\uE000\d+\uE001/g, ''));
  /* chưa có câu nào, chỉ có lý thuyết: đăng một bài để đọc (soan/de-lesson.html), không Mock, không In-class. Sau này thêm câu rồi Cập nhật thì thành đủ bộ */
  const only = doc => window.GBExamOps.lessonOnly(doc) && window.GBLesson.pack(doc.parts).length > 0;
  function pack(doc, r) {
    if (doc.format === 'ly') { const M = meta(doc, r); return { meta: M, live: { frame: 'ly', title: doc.nm || M.title, parts: window.GBExamTheory.pack(doc) } }; }
    if (only(doc)) { const M = meta(doc, r); return { meta: M, live: { frame: 'de', only: true, title: M.title, ...(doc.nm ? { nm: doc.nm } : {}), ly: window.GBLesson.pack(doc.parts) } }; }
    if (window.GBExamOps.blanks(doc).length) { doc = JSON.parse(JSON.stringify(doc)); window.GBExamOps.dropBlanks(doc); }
    const B = V.build(doc), M = meta(doc, r), ie = doc.format === 'ie', key = {}, qids = [], A = B.passages || [], parts = [];
    A.forEach((P, i) => { const own = []; for (let n = P.range[0]; n <= P.range[1]; n++) { const k = B.key['q' + n]; if (k) { own.push('q' + n); key['q' + n] = { answer: k.a, explanation: k.e || '' }; } } qids.push(...own); if (ie) parts.push({ id: i + 1, name: (doc.skill === 'Reading' ? 'Passage ' : 'Part ') + (i + 1), qids: own }); });
    /* chọn hai, chọn ba: Reading tự xếp chữ cái theo thứ tự nên đáp án cũng vậy; Listening thì câu nào cũng nhận mọi đáp án của nhóm */
    if (ie) doc.parts.filter(P => P.multi).forEach(P => { const L = P.qs.map(q => q.key).sort(); P.qs.map(q => q.n).sort((a, b) => a - b).forEach((n, i) => { if (key['q' + n]) key['q' + n].answer = doc.skill === 'Reading' ? L[i] : L; }); });
    const live = { frame: ie ? doc.skill.toLowerCase() : 'de', title: M.title, ...(doc.nm ? { nm: doc.nm } : {}) }; /* nm: tên đề tự đặt, chỉ hiện ở đầu trang bài làm; title vẫn theo chỗ cất vì trang làm bài đọc số đề ở đó */
    if (B.tasks) { live.tasks = bareOf(B.tasks); B.tasks.forEach(t => parts.push({ id: t.id, name: t.name })); }
    else {
      live.passages = ie ? bareOf(A) : A.map(P => ({ ...P, ...(P.paras ? { paras: P.paras.map(p => [p[0], raw(p[1])]) } : {}) })); live.kinds = kinds(doc, { ...B, passages: live.passages }, qids, r);
      if (!ie) { live.mins = mins(doc); parts.push({ id: 1, name: 'Cả bài', qids, ...(B.open.some(x => x.t !== 'dict') ? { open: B.open.filter(x => x.t !== 'dict').map(x => ({ q: x.n, kind: x.t })) } : {}) }); if (B.open.length) live.open = B.open.map(x => ({ ...x })); } else if (doc.skill === 'Listening') live.anyOrder = B.anyOrder;
    }
    if (ie && doc.skill !== 'Listening') live.mins = mins(doc);
    if (split(doc)) live.use = useOf(doc, B);
    if (doc.ui && doc.ui.own) live.ui = doc.ui.set;
    if (canMix(doc) && doc.mix) live.mix = mixOf(live.passages);
    /* chọn ở cửa sổ Đăng: xem đáp án sau khi nộp, số lần làm Mock (0 là không giới hạn), khóa Student's notes ở Mock, có In-class hay không */
    if (doc.show && !B.tasks) live.show = doc.show; if (doc.showp && !B.tasks && (doc.show || doc.showp !== '0')) live.showp = doc.showp; /* showp: ở Luyện tập, '0' là không */ if (doc.tries && !B.tasks) live.tries = doc.tries; if (doc.lockn) live.lockn = true;
    (live.passages || []).forEach(P => { if (P.words) { P.words = P.words.filter(w => w[1].trim() || w[0].trim()); if (!P.words.length) delete P.words; } if (P.sets) P.sets = P.sets.map(z => ({ ...(z.r ? { r: 1 } : {}), n: z.n, w: z.w.filter(w => w[1].trim() || w[0].trim()) })).filter(z => z.w.length); }); if (!doc.noly) { const ly = window.GBLesson.packDoc(doc, B.of); if (ly.length) live.ly = ly; } /* chế độ Lý thuyết, xem exam-lesson.js */
    if (B.pics.length) live.pics = B.pics.map(x => x[6] && !x[6].length ? x.slice(0, 5) : x); if (B.say && B.say.length) live.say = B.say; /* send đổi phiên âm thành link giọng đọc, xem exam-say.js */
    { const R = {}; (ie ? B.refs.list : B.text.parts.map(p => ({ h: p.title }))).forEach(x => { const t = X.plain(x.h).replace(/\s+/g, ' ').trim(); if (t.length > 1 && /<(?:[bius]>|f-)/.test(x.h)) R[t] = x.h.replace(/<\/?mark[^>]*>/g, '').replace(/<br\s*\/?>/g, ' '); }); if (Object.keys(R).length) live.rich = R; }
    return { meta: M, live, teacher: { eloc: B.eloc || {}, ...(B.open && B.open.length ? { open: Object.fromEntries(B.open.map(x => { const q = B.refs.q[x.n], P = doc.parts.find(z => z.qs.includes(q)); return [x.n, { t: x.t, f: P.form || P.kind, stem: X.plain(q.stem.replace(/<br\s*\/?>/g, '\n')), s: q.ans }]; })) } : {}) }, key, parts, noic: !!doc.noic, way: doc.way || '' };
  }
  /* câu nào đang ở số mới mà nội dung là của số khác trong bản đang dùng: thứ tự đã đổi, bài đã nộp sẽ chấm sai */
  const face = L => { const m = {}; ((L && L.passages) || []).forEach(P => (P.groups || []).forEach(g => (g.stem != null ? [[g.firstq, g.stem, g.options]] : g.items).forEach(it => { m[it[0]] = X.plain(JSON.stringify([String(it[1]).startsWith('Blank (') ? '' : it[1], (it[2] || []).map(o => o[1])])); }))); return m; };
  function shuffled(was, now) { const a = face(was), b = face(now), at = {}; Object.keys(a).forEach(n => { at[a[n]] = at[a[n]] || n; }); return Object.keys(b).filter(n => a[n] !== b[n] && at[b[n]] && at[b[n]] !== n).map(Number); }
  /* câu mở đã đổi chỗ, thêm, bớt: bài dịch, bản thu đã nộp sẽ lệch câu */
  const openKey = L => JSON.stringify(L.open.filter(x => x.t !== 'dict').map(x => [x.n, x.t])), moved = (a, b) => !!(a && a.open) && openKey(a) !== openKey({ open: b.open || [] });
  const ERR = { no_cover: 'Chưa che được chữ gốc trên hình. Kiểm tra mạng rồi bấm lại.', no_voice: 'Chưa tạo được giọng đọc cho câu nghe. Kiểm tra mạng, credit ElevenLabs rồi thử lại.', stale: 'Đề vừa được lưu ở máy khác. Tải lại trang rồi thử lại.', slot_taken: 'Chỗ này trong kho đã có bài. Bấm tên đề để đổi số.', count_changed: 'Đã có em nộp bài nên không thêm, bớt câu hay đổi phần của bản đó được.', missing_key: 'Còn câu chưa có đáp án.', bad_numbers: 'Có hai câu trùng số.', forbidden: 'Cần đăng nhập lại.', no_questions: 'Đề chưa có câu hỏi nào.' };
  const why = e => { const k = Object.keys(ERR).find(x => String(e && e.message).includes(x)); return k ? ERR[k] : null; };
  const call = async (c, f, a) => { const r = await c.rpc(f, a); if (r.error) throw r.error; return r.data; };
  /* Lý thuyết: một bài lesson để đọc, không câu hỏi, không Mock, không In-class. Làm lại được từ đầu nếu đứt mạng giữa chừng: bài đã tạo thì tìm theo đường dẫn */
  async function sendRead(c, id, rev, K) {
    const ask = async q => { const r = await q; if (r.error) throw r.error; return r.data; }, M = K.meta, url = M.page + '-lesson.html?d=' + id;
    const d = await ask(c.from('exam_docs').select('*').eq('id', id).maybeSingle()); if (!d || d.rev !== rev) throw new Error('stale'); const part = d.part || 'Lý thuyết', L = await ask(c.from('library_items').select('id,assignment_id').eq('program', d.program).eq('group_label', d.group_label).in('part', K.live.only ? [part, (M.pre || '') + 'Mock', (M.pre || '') + 'Practice'] : [part]));
    let a = d.practice_id || ((await ask(c.from('assignments').select('id').eq('page_path', url).limit(1)))[0] || {}).id; if (L.some(x => x.assignment_id !== a)) throw new Error('slot_taken');
    if (!a) a = (await ask(c.from('assignments').insert({ assignment_code: M.code + '-Lesson', assignment_name: M.name, is_active: true, questions: [], page_path: url, program: M.program, parts: [], kind: 'lesson', skill: null }).select('id').single())).id;
    const hit = await ask(c.from('exam_docs').update({ code: d.code || M.code, live: K.live, practice_id: a, published_at: d.published_at || new Date().toISOString(), published_rev: rev }).eq('id', id).eq('rev', rev).select('id')); if (!hit.length) throw new Error('stale');
    if (!L.length) await ask(c.from('library_items').insert({ program: d.program, group_label: d.group_label, group_order: d.group_order, part, part_order: 0, assignment_id: a, auto_assign: false }));
    return { code: d.code || M.code, mock_id: null, practice_id: a, regraded: 0 };
  }
  /* hình có ô che chữ gốc: tải lên một bản sao đã vẽ trắng chỗ đó, bản đăng chỉ dùng bản sao, học sinh mở riêng hình ra cũng không thấy chữ gốc. Tên file tính từ nội dung nên Cập nhật lại không đẻ thêm file */
  async function hide(c, id, L) {
    const B = c.storage.from('audio'); for (const x of L || []) for (const [i, p] of (x[6] ? x[4] : []).entries()) {
      const sp = x[6].filter(s => s[1] === i && s[6]).map(s => s.slice(2, 6)); if (!sp.length) continue; const k = p[0] + JSON.stringify(sp); let h = 5381, j = 52711; for (let n = 0; n < k.length; n++) { h = Math.imul(h, 33) ^ k.charCodeAt(n); j = Math.imul(j, 31) ^ k.charCodeAt(n); }
      try { const f = await fetch(p[0]); if (!f.ok) throw new Error('http'); const z = await window.GBExamPic.bake(await f.blob(), sp), path = 'soan/' + id + '/o' + (h >>> 0).toString(36) + (j >>> 0).toString(36) + '.' + z.ext, r = await B.upload(path, z.blob, { contentType: z.blob.type, cacheControl: '31536000' }); if (r.error && !/exist|duplicate/i.test(r.error.message + r.error.error)) throw r.error; p[0] = B.getPublicUrl(path).data.publicUrl; } catch (e) { throw new Error('no_cover'); }
    }
  }
  return { VERS, only, units, canSplit, split, skips, moved, can, canMix, mixed, meta, mins, pack, shuffled, why,
    preview: (c, id, K) => call(c, 'exam_regrade_preview', { p_id: id, p_key: K.key }),
    send: async (c, id, rev, K, regrade) => {
      if (K.live.frame === 'ly') return sendRead(c, id, rev, K); const voices = async () => { if (!K.live.ly) return; const m = {}; window.GBLesson.words(K.live.ly).forEach(w => { m[w] = ''; }); if (Object.keys(m).length) window.GBLesson.voice(K.live.ly, await window.GBExamSay.make(c, m)); }; if (K.live.only) { await voices(); return sendRead(c, id, rev, K); } { const O = (K.live.open || []).filter(x => x.u), m = O.length ? await window.GBExamSay.lines(c, id, O.map(x => x.u)) : {}; if (O.some(x => !m[x.u])) throw new Error('no_voice'); O.forEach(x => { x.u = m[x.u]; }); } if (K.live.say) { const n = await window.GBExamSay.fill(c, K.live.say); if (n) setTimeout(() => window.LMS.toast('Còn ' + n + ' từ chưa tạo được giọng đọc, tạm dùng giọng của máy. Bấm Cập nhật để thử lại.'), 3500); } await voices();
      await hide(c, id, K.live.pics); const r = await call(c, 'exam_publish', { p_id: id, p_rev: rev, p_meta: K.meta, p_live: K.live, p_teacher: K.teacher, p_key: K.key, p_parts: K.parts, p_regrade: regrade });
      /* đường dẫn có ly=1 là bài có lý thuyết: trang học sinh nhìn vào đó để hiện chế độ Lý thuyết */
      for (const [a, v] of [[r.mock_id, 'mock'], [r.practice_id, 'practice']]) { const x = await c.from('assignments').update({ page_path: K.meta.page + '-' + v + '.html?d=' + id + (K.live.ly ? '&ly=1' : '') }).eq('id', a); if (x.error) r.lyoff = true; }
      /* trước đây chỉ đăng lý thuyết, nay đã có câu: bài đọc cũ thành Practice, đổi mã và chỗ trong kho theo */
      if (r.first === false) { const x = await c.from('assignments').select('assignment_code').eq('id', r.practice_id).maybeSingle(); if (x.data && /-Lesson$/.test(x.data.assignment_code)) for (const q of [c.from('assignments').update({ assignment_code: r.code + '-Practice' }).eq('id', r.practice_id), c.from('library_items').update({ part: (K.meta.pre || '') + 'Practice', part_order: (K.meta.ord || 1) + 1 }).eq('assignment_id', r.practice_id)]) { const y = await q; if (y.error) r.lyoff = true; } }
      /* exam_publish luôn thêm In-class vào kho; đề chọn không có In-class thì bỏ dòng đó ra, bật lại thì lần Cập nhật sau tự thêm */
      if (K.noic) { const x = await c.from('library_items').delete().like('url', '%' + K.meta.page + '-inclass.html?d=' + id); if (x.error) r.left = true; }
      /* bài chỉ chọn một chế độ: bỏ dòng của chế độ kia khỏi kho, bật lại thì lần Cập nhật sau tự thêm */
      if (K.way) { const x = await c.from('library_items').delete().eq('assignment_id', K.way === 'p' ? r.mock_id : r.practice_id); if (x.error) r.left = true; } return r;
    } };
})();
