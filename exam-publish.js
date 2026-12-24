/* Đăng đề soạn trong Học liệu: đổi nháp thành bản học sinh thấy (live, không có đáp án), dẫn chứng cho In-class, đáp án, rồi gọi exam_publish trên Supabase.
   Trang học sinh mở ở soan/*.html (soan/run.js). Mở thêm chương trình thì thêm vào META, thêm FRAME trong run.js và ba trang trong soan/. */
window.GBExamPublish = (() => {
  'use strict';
  const X = window.GBExamImport, V = window.GBExamPreview, pad = n => String(n).padStart(2, '0');
  const year = (d = new Date()) => { const y = d.getFullYear() % 100, a = d.getMonth() >= 5 ? y : y - 1; return pad(a) + pad(a + 1); }; /* năm học từ tháng 6: 2627 */
  /* mã, tên theo khuôn các đề đang chạy; part (Đề cương, Bài tập) thì thêm vào sau */
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const no = r => (/(\d+)$/.exec(r.group_label) || [, ''])[1], tail = r => r.part ? ' · ' + r.part : '';
  const META = {
    tn: r => ({ code: 'tn' + year() + '-' + no(r), title: 'TN THPT - Đề ' + no(r), name: 'AC12 · TN THPT ' + no(r), program: 'ac12', skill: 'thpt', page: 'soan/tn' })
  };
  const can = (doc, r) => !!(META[doc.format] && no(r));
  function meta(doc, r) { const m = META[doc.format](r); if (r.part) { m.code += '-' + slug(r.part); m.title += ' - ' + r.part; m.name += ' ' + r.part; m.pre = r.part + ' · '; } return m; }
  /* bài đọc: khung tự đổi < & thành chữ, chỉ nhận đậm, nghiêng, gạch chân; xuống dòng là ký tự xuống dòng */
  const raw = h => h.replace(/<br\s*\/?>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  function pack(doc, r) {
    const B = V.build(doc), M = meta(doc, r), key = {}, qids = [];
    B.passages.forEach(P => { for (let n = P.range[0]; n <= P.range[1]; n++) { qids.push('q' + n); const k = B.key['q' + n]; if (k) key['q' + n] = { answer: k.a, explanation: k.e || '' }; } });
    const live = { title: M.title, passages: B.passages.map(P => ({ ...P, ...(P.paras ? { paras: P.paras.map(p => [p[0], raw(p[1])]) } : {}) })), ...(doc.ui && doc.ui.own ? { ui: doc.ui.set } : {}) };
    return { meta: M, live, teacher: { eloc: B.eloc }, key, parts: [{ id: 1, name: 'Cả bài', qids }] };
  }
  /* câu nào đang ở số mới mà nội dung là của số khác trong bản đang dùng: thứ tự đã đổi, bài đã nộp sẽ chấm sai */
  const face = L => { const m = {}; ((L && L.passages) || []).forEach(P => P.groups.forEach(g => g.items.forEach(it => { m[it[0]] = X.plain(JSON.stringify([String(it[1]).startsWith('Blank (') ? '' : it[1], (it[2] || []).map(o => o[1])])); }))); return m; };
  function shuffled(was, now) { const a = face(was), b = face(now), at = {}; Object.keys(a).forEach(n => { at[a[n]] = at[a[n]] || n; }); return Object.keys(b).filter(n => a[n] !== b[n] && at[b[n]] && at[b[n]] !== n).map(Number); }
  const ERR = { stale: 'Đề vừa được lưu ở máy khác. Tải lại trang rồi thử lại.', slot_taken: 'Chỗ này trong kho đã có bài. Bấm tên đề để đổi số.', count_changed: 'Đã có em nộp bài nên không thêm, bớt câu được.', missing_key: 'Còn câu chưa có đáp án.', bad_numbers: 'Số câu chưa liền nhau.', forbidden: 'Cần đăng nhập lại.', no_questions: 'Đề chưa có câu hỏi nào.' };
  const why = e => { const k = Object.keys(ERR).find(x => String(e && e.message).includes(x)); return k ? ERR[k] : null; };
  const call = async (c, f, a) => { const r = await c.rpc(f, a); if (r.error) throw r.error; return r.data; };
  return { can, meta, pack, shuffled, why,
    preview: (c, id, K) => call(c, 'exam_regrade_preview', { p_id: id, p_key: K.key }),
    send: (c, id, rev, K, regrade) => call(c, 'exam_publish', { p_id: id, p_rev: rev, p_meta: K.meta, p_live: K.live, p_teacher: K.teacher, p_key: K.key, p_parts: K.parts, p_regrade: regrade }) };
})();
