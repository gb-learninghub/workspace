/* Nút Tải Word ở trang In-class theo lớp (inclass.html, Bảo yêu cầu 02/01/2027): tải file Word của phần đang mở (một passage, part, task thì file chỉ có phần đó; TN THPT, V-ACT là cả đề), chỉ các chương trình luyện thi, chỉ giáo viên.
   Đề soạn trong Học liệu: tạo Word ngay từ nháp (exam-word.js). Đề cũ: file Word gốc của Bảo ở kho riêng de-word trên Supabase, thư mục là đường dẫn trang bỏ .html, gồm de.docx, key.docx, hoặc full.docx (đề và lời giải chung một file); GBWord.cut cắt lấy đúng phần theo dòng đầu phần (Reading Passage 1, Part 2, Writing Task 1).
   Không đưa các file này vào repo vì repo công khai. */
window.GBWord = function (client) {
  'use strict';
  const FILES = ['exam-fmt.js?v=5', 'exam-import.js?v=30', 'exam-ielts.js?v=6', 'exam-ops.js?v=23', 'exam-pic.js?v=4', 'exam-spot.js?v=1', 'exam-word.js?v=14'], NAMES = { de: 'File đề', key: 'File Key', full: 'File đề và lời giải' }, got = {}, soanId = u => (/soan\/de-\w+\.html\?d=(\d+)/.exec(String(u || '')) || [])[1]; let lib = null;
  const add = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('mạng')); }; document.head.append(s); });
  const tools = () => lib = lib || Promise.all(FILES.map(add)).catch(e => { lib = null; throw e; });
  const prog = { IE: 'IELTS', TN: 'TN THPT', DGNL: 'V-ACT', TO: 'TOEIC' };
  const on = t => !!t && !!prog[t.pr];
  const dir = t => t.u.replace(/\.html.*$/, ''), part = t => (t.p || []).length ? t.n.split(' · ').pop() : ''; /* "Passage 1" */
  /* nháp chỉ còn các phần đang mở; t.p đếm theo bản đăng, bản đăng bỏ phần không có câu hỏi (build trong exam-preview.js, exam-preview-ie.js) */
  function only(S, t, use) {
    if (!(t.p || []).length) return S; const at = use && use.inclass && use.inclass.at, P = t.p.map(i => at ? at[i] : i), L = S.parts.filter(p => p.qs.length);
    if (S.format !== 'ie' || /Writing|Speaking/.test(S.skill)) { const K = S.format === 'ie' ? S.parts : L; return { ...S, parts: P.map(i => K[i]).filter(Boolean) }; }
    const ts = [...new Set(L.map(p => p.t || 0))].sort((a, b) => a - b), T = P.map(i => ts[i]); return { ...S, parts: S.parts.filter(p => T.includes(p.t || 0)), texts: (S.texts || []).map((x, i) => T.includes(i) ? x : null) };
  }
  /* phần đang mở có những file nào: [loại] */
  async function kinds(t) {
    const x = await (got[t.u] = got[t.u] || (async () => {
      const id = soanId(t.u);
      if (id) { const [r] = await Promise.all([client.from('exam_docs').select('id,program,group_label,group_order,part,format,draft,use:live->use').eq('id', id).maybeSingle(), tools()]); if (r.error) throw r.error; return { row: r.data, S: (r.data || {}).draft }; }
      const r = await client.storage.from('de-word').list(dir(t)); if (r.error) throw r.error; const F = (r.data || []).map(x => x.name.replace(/\.docx$/, '')); return { L: Object.keys(NAMES).filter(k => F.includes(k)) };
    })().catch(e => { delete got[t.u]; throw e; }));
    if (x.L) return x; if (!x.S) return { L: [] };
    const S = only(x.S, t, x.row.use), W = window.GBExamWord; if (!(S.parts || []).length) return { L: [] }; const n = W.total(S); return { row: x.row, S, cut: S.parts.length < x.S.parts.length, L: W.one(S) ? ['de'] : n && W.blank(S) < n ? ['de', 'key'] : ['de'] };
  }
  function save(b, name) { const a = document.createElement('a'), h = URL.createObjectURL(b); a.href = h; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(h), 5000); }
  const DOCX = { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, tail = (name, p) => p ? name.replace(/( - Key)?\.docx$/, ' - ' + p + '$1.docx') : name;
  /* trả về { lost: số hình không tải được, all: true khi không tách được phần nên tải cả đề } */
  async function get(t, k) {
    const x = await kinds(t), p = part(t); if (x.S) { const r = await window.GBExamWord.make(x.S, x.row, { key: k === 'key', unit: '', pic: window.GBExamWord.pics(x.S) }); save(new Blob([r.b], DOCX), tail(r.name, x.cut && p)); return { lost: r.lost || 0 }; }
    const load = async f => { const r = await client.storage.from('de-word').download(dir(t) + '/' + f + '.docx'); if (r.error) throw r.error; return r.data; }, name = [prog[t.pr] + ' ' + t.g, t.sk && t.sk !== 'Đề' && t.sk !== prog[t.pr] ? t.sk : '', k === 'key' ? 'Key' : ''].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ') + '.docx';
    const [b, de] = await Promise.all([load(k), p && k === 'key' && x.L.includes('de') ? load('de') : null, p && tools()]); if (!p) { save(b, name); return { lost: 0 }; }
    const c = await window.GBWord.cut(b, t.p.map(i => i + 1), { key: k === 'key', listen: t.sk === 'Listening', de }); save(c && c !== b ? new Blob([c], DOCX) : b, c && c !== b ? tail(name, p) : name); return { lost: 0, all: !c };
  }
  return { on, kinds, get, NAMES };
};
/* Cắt file Word gốc, chỉ giữ các phần want ([1] là Passage 1). Trả Uint8Array; lấy hết mọi phần thì trả lại chính file; không tìm ra đủ phần thì null.
   o.key: file Key, giữ thêm tiêu đề chung; o.listen: Listening, mỗi part 10 câu; o.de: file đề, để biết passage nào gồm câu nào */
window.GBWord.cut = async function (file, want, o = {}) {
  const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', all = (n, t) => [...n.getElementsByTagNameNS(NS, t)], txt = n => all(n, 't').map(x => x.textContent).join('').trim(), NO = { one: 1, two: 2, three: 3, four: 4 };
  const HEAD = /^(?:reading\s+passage|passage|part|writing\s+task|task)\s*([1-4])\s*(?:$|[:(.–-])/i, SCRIPT = /^(?:audio\s*script|tapescript|transcript)/i, COMMON = /^(?:detailed explanations|evidence in the passages)/i;
  async function open(f) {
    const u = new Uint8Array(await f.arrayBuffer()), v = new DataView(u.buffer); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('docx');
    const Z = []; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) { const nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), d = u.slice(s, s + v.getUint32(p + 20, true)), zip = v.getUint16(p + 10, true); Z.push([new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)), zip ? new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : d]); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    const x = Z.find(z => z[0] === 'word/document.xml'), D = new DOMParser().parseFromString(new TextDecoder().decode(x[1]), 'application/xml'); return { Z, x, D, body: all(D, 'body')[0] };
  }
  const F = await open(file), kids = [...F.body.children].filter(n => n.localName !== 'sectPr');
  /* câu cuối của từng phần */
  let ends = o.listen ? [10, 20, 30, 40] : null; if (o.key && !ends && o.de) { const m = [...txt((await open(o.de)).body).matchAll(/minutes on Questions\s*\d+\s*[–-]\s*(\d+)/gi)].map(z => +z[1]); if (m.length === 3) ends = m; }
  const ofQ = n => ends ? ends.findIndex(e => n <= e) + 1 : 0;
  /* mỗi đoạn, bảng thuộc phần nào; 0 là phần chung */
  const tag = new Map(), seen = new Set(), T = kids.map(n => n.localName === 'p' ? txt(n) : ''), from = T.findIndex(t => SCRIPT.test(t)), worded = from >= 0 && !T.slice(from).some(t => HEAD.test(t)); let cur = 0, lost = false;
  kids.forEach((n, i) => {
    const t = T[i], h = HEAD.exec(t); if (h) { cur = +h[1]; seen.add(cur); } else if (i === from) cur = 0; else if (COMMON.test(t)) cur = 0;
    else if (worded && i > from) { const w = /^(?:now turn to )?(?:part|section) (one|two|three|four)\b/i.exec(t); if (w) { cur = NO[w[1].toLowerCase()]; if (/^Speaker \d+$/.test(T[i - 1])) tag.set(kids[i - 1], cur); } else if (!cur) cur = 1; }
    const q = !cur && o.key && /^(\d{1,2})\.\s/.exec(t); if (q) { const k = ofQ(+q[1]); if (!k) lost = true; seen.add(k); tag.set(n, k); } else tag.set(n, cur);
    /* bảng đáp án nhanh của cả đề: số câu, đáp án nằm từng cặp cột; xếp lại các câu cần giữ */
    if (n.localName === 'tbl' && !cur && o.key) {
      const R = all(n, 'tr'), C = R.map(r => all(r, 'tc')), A = C.flatMap((c, j) => c.map((z, k) => [j, k, +txt(z)])).filter(z => z[1] % 2 === 0 && z[2] > 0 && C[z[0]][z[1] + 1]).sort((a, b) => a[2] - b[2]); if (!A.length) return; if (!ends) { lost = true; return; }
      const body = (c, L) => { [...c.children].forEach(z => { if (z.localName !== 'tcPr') z.remove(); }); L.forEach(z => c.append(z)); }, blank = () => [F.D.createElementNS(NS, 'w:p')];
      const keep = A.filter(z => want.includes(ofQ(z[2]))).map(z => [0, 1].map(d => [...C[z[0]][z[1] + d].children].filter(y => y.localName !== 'tcPr').map(y => y.cloneNode(true)))), rows = [...new Set(A.map(z => z[0]))], cols = Math.max(...A.map(z => z[1])) / 2 + 1, h1 = Math.ceil(keep.length / cols);
      rows.forEach((j, r) => { if (r >= h1) { R[j].remove(); return; } for (let k = 0; k < cols; k++) { const z = keep[k * h1 + r]; [0, 1].forEach(d => { const c = C[j][k * 2 + d]; if (c) body(c, z ? z[d] : blank()); }); } });
    }
  });
  if (lost || want.some(k => !seen.has(k))) return null; if ([...seen].every(k => want.includes(k))) return file;
  /* ngắt phần của Word nằm ở đoạn cuối: phần cuối còn giữ thì lấy khổ giấy, đầu trang của chính nó */
  const keep = kids.filter(n => want.includes(tag.get(n)) || (o.key && !tag.get(n) && !/\b(?:1 to 40|all 40)\b/i.test(txt(n)))), void1 = n => n.localName === 'p' && !txt(n) && !['drawing', 'pict', 'object'].some(t => all(n, t).length);
  kids.forEach(n => { if (!keep.includes(n)) n.remove(); });
  let last = null; while (keep.length && void1(keep[keep.length - 1])) { const n = keep.pop(); last = all(n, 'sectPr')[0] || last; n.remove(); } while (keep.length && void1(keep[0])) keep.shift().remove(); if (!keep.length) return null;
  const end = keep[keep.length - 1]; last = all(end, 'sectPr')[0] || last; const base = [...F.body.children].find(n => n.localName === 'sectPr'); if (last) { last.remove(); if (base) base.replaceWith(last); else F.body.append(last); }
  all(keep[0], 'pageBreakBefore').concat(all(keep[0], 'br').filter(b => b.getAttributeNS(NS, 'type') === 'page')).forEach(n => n.remove()); if (end.localName === 'tbl') end.after(F.D.createElementNS(NS, 'w:p'));
  F.x[1] = new TextEncoder().encode(new XMLSerializer().serializeToString(F.D)); return window.GBExamWord.zip(F.Z);
};
