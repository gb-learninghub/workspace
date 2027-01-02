/* Nút Tải Word ở trang In-class theo lớp (inclass.html, Bảo yêu cầu 02/01/2027): tải file Word của đề đang mở, chỉ các chương trình luyện thi, chỉ giáo viên.
   Đề soạn trong Học liệu: tạo Word ngay từ nháp (exam-word.js). Đề cũ: file Word gốc của Bảo ở kho riêng de-word trên Supabase, thư mục là đường dẫn trang bỏ .html, gồm de.docx, key.docx, hoặc full.docx (đề và lời giải chung một file).
   Không đưa các file này vào repo vì repo công khai. */
window.GBWord = function (client) {
  'use strict';
  const FILES = ['exam-fmt.js?v=5', 'exam-import.js?v=30', 'exam-ielts.js?v=6', 'exam-ops.js?v=23', 'exam-pic.js?v=4', 'exam-spot.js?v=1', 'exam-word.js?v=13'], NAMES = { de: 'File đề', key: 'File Key', full: 'File đề và lời giải' }, got = {}, soanId = u => (/soan\/de-\w+\.html\?d=(\d+)/.exec(String(u || '')) || [])[1]; let lib = null;
  const add = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('mạng')); }; document.head.append(s); });
  const tools = () => lib = lib || Promise.all(FILES.map(add)).catch(e => { lib = null; throw e; });
  const prog = { IE: 'IELTS', TN: 'TN THPT', DGNL: 'V-ACT', TOEIC: 'TOEIC' };
  const on = t => !!t && !!prog[t.pr];
  /* đề này có những file nào: [[loại, nhãn]] */
  function kinds(t) {
    return got[t.u] = got[t.u] || (async () => {
      const id = soanId(t.u);
      if (id) { const [r] = await Promise.all([client.from('exam_docs').select('id,program,group_label,group_order,part,format,draft').eq('id', id).maybeSingle(), tools()]); if (r.error) throw r.error; const S = (r.data || {}).draft, W = window.GBExamWord; if (!S || !(S.parts || []).length) return { L: [] }; const n = W.total(S); return { row: r.data, S, L: W.one(S) ? ['de'] : n && W.blank(S) < n ? ['de', 'key'] : ['de'] }; }
      const r = await client.storage.from('de-word').list(t.u.replace(/\.html.*$/, '')); if (r.error) throw r.error; const F = (r.data || []).map(x => x.name.replace(/\.docx$/, '')); return { L: Object.keys(NAMES).filter(k => F.includes(k)) };
    })().catch(e => { delete got[t.u]; throw e; });
  }
  function save(b, name) { const a = document.createElement('a'), h = URL.createObjectURL(b); a.href = h; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(h), 5000); }
  /* trả về số hình không tải được */
  async function get(t, k) {
    const x = await kinds(t); if (x.S) { const r = await window.GBExamWord.make(x.S, x.row, { key: k === 'key', unit: '', pic: window.GBExamWord.pics(x.S) }); save(new Blob([r.b], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), r.name); return r.lost || 0; }
    const r = await client.storage.from('de-word').download(t.u.replace(/\.html.*$/, '') + '/' + k + '.docx'); if (r.error) throw r.error;
    save(r.data, [prog[t.pr] + ' ' + t.g, t.sk && t.sk !== 'Đề' && t.sk !== prog[t.pr] ? t.sk : '', k === 'key' ? 'Key' : ''].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ') + '.docx'); return 0;
  }
  return { on, kinds, get, NAMES };
};
