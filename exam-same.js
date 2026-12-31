/* So trùng nội dung cho Soạn tài liệu (Học liệu), chung mọi chương trình (Bảo yêu cầu 31/12/2026).
   extra(S, doc): bổ sung file vào đề đang mở, câu nào đề đã có thì bỏ; put(S, E): ghép phần còn lại vào đề.
   scan(...): đối chiếu đề đang đọc với mọi nháp và mọi file bài trong kho theo từng câu chữ, trả về bài nào giống, giống bao nhiêu.
   Chỉ lưu mã băm của câu trên máy (localStorage gb_same1), không lưu nội dung đề. Thử: node --test tools/exam-same.test.mjs */
(function (root) {
  'use strict';
  const list = x => Array.isArray(x) ? x : [], ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
  const bare = h => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m, k) => ENT[k]);
  /* bỏ dấu câu, chỗ trống, số thứ tự của chỗ trống, chữ hoa thường: hai bản gõ hơi khác nhau vẫn nhận ra */
  const norm = t => bare(t).normalize('NFC').toLowerCase().replace(/\(\s*\d+\s*\)/g, ' ').replace(/[’‘']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const hash = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + ((b >>> 0) % 1296).toString(36); };
  /* lời dẫn đề nào cũng có: không tính là trùng */
  const LEAD = /^(?:read the (?:following|passage|text)|mark the letter|choose the (?:best|correct|word)|circle the|listen (?:to|and)|complete the|fill in|give the correct|rewrite|questions? \d|you should spend|write (?:your|no more|one word|true|yes|the correct|about|at least)|do the following|in boxes|answer sheet|the correct (?:answer|letter)|indicate the)/;
  const lines = (h, out) => { bare(h).split(/[.?!;:\n\r]+(?=\s|$)|\n/).forEach(x => { const t = norm(x); if (t.length >= 18 && t.split(' ').length >= 4 && !LEAD.test(t)) out.add(hash(t)); }); return out; };

  /* đề đang soạn: mỗi bài đọc, mỗi phần một nhóm */
  function units(doc) {
    const one = (name, L) => { const s = new Set(); L.forEach(h => lines(h, s)); return { name, h: [...s] }; };
    const body = P => [P.title, ...list(P.paras).flatMap(p => p.tb ? p.tb.flat().map(c => c.h) : [p.h]), ...list(P.sheet).map(r => r.h), ...list(P.bank).map(b => b[1]), ...list(P.qs).flatMap(q => [q.stem, ...list(q.opts), q.stem ? '' : q.ans])];
    const T = list(doc.texts); if (T.length) return T.map((t, i) => one('Passage ' + (i + 1), [...body(t), ...list(doc.parts).filter(P => (P.t || 0) === i).flatMap(body)])); return list(doc.parts).map(P => one(P.label || P.kind || 'Phần', body(P)));
  }
  /* file bài cũ (html): lấy mọi câu chữ, bỏ phần là code */
  function page(html) {
    const s = new Set(); String(html).replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, ' ').replace(/\\u([0-9a-f]{4})/gi, (m, x) => String.fromCharCode(parseInt(x, 16))).replace(/\\[nrt]/g, '\n').replace(/\\"/g, '”').replace(/<\/?(?:b|i|u|em|strong|mark|span)(?:\s[^<>]*)?>/gi, '').split(/["<>\n]|\\/).forEach(x => { if (x.length > 17 && !/[{}=;$[\]|`]|=>|\/\//.test(x)) lines(x, s); }); return [...s];
  }
  /* index: [{ id, label, h }]; câu nằm ở từ năm bài khác nhau trở lên thì là câu mẫu, không tính */
  function compare(U, index) {
    const seen = new Map(); index.forEach(e => new Set(e.h).forEach(x => seen.set(x, (seen.get(x) || 0) + 1))); const out = new Map();
    U.forEach(u => { const H = u.h.filter(x => (seen.get(x) || 0) < 5); if (H.length < 3) return; index.forEach(e => { const n = H.filter(x => (e.s = e.s || new Set(e.h)).has(x)).length; if (n < 3 || n / H.length < 0.4) return; const o = out.get(e) || { id: e.id, label: e.label, units: [], hit: 0, of: 0 }; o.units.push(u.name); o.hit += n; o.of += H.length; out.set(e, o); }); });
    return [...out.values()].map(o => ({ id: o.id, label: o.label, units: o.units, share: Math.round(o.hit / o.of * 100), n: o.hit, all: o.units.length === U.filter(u => u.h.length > 2).length })).sort((a, b) => b.n - a.n);
  }
  const say = r => 'Giống ' + r.share + '%: ' + r.label + (r.all ? '' : ' (' + (r.units.length > 3 ? r.units.slice(0, 3).join(', ') + '...' : r.units.join(', ')) + ')');

  /* o: { client, papers() -> [{ path, label }] file bài trong kho, nameOf(row) }; skip: mã nháp đang mở */
  const KEY = 'gb_same1', D = new Map(); let files = null;
  async function indexOf(o) {
    if (!files) { try { files = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { files = {}; } }
    const c = o.client, r = await c.from('exam_docs').select('id,program,group_label,part,updated_at,rev'); if (r.error) throw r.error; const need = (r.data || []).filter(x => !D.has(x.id) || D.get(x.id).rev !== x.rev);
    for (let i = 0; i < need.length; i += 20) { const z = await c.from('exam_docs').select('id,rev,draft').in('id', need.slice(i, i + 20).map(x => x.id)); if (z.error) throw z.error; (z.data || []).forEach(x => D.set(x.id, { rev: x.rev, h: [...new Set(units(x.draft || {}).flatMap(u => u.h))] })); }
    const P = [...new Map(o.papers().map(x => [x.path, x])).values()], miss = P.filter(x => !files[x.path]); let k = 0;
    const work = async () => { while (k < miss.length) { const x = miss[k++]; try { const f = await fetch(x.path); if (f.ok) files[x.path] = page(await f.text()).join(' '); } catch (e) { /* file không tải được: lần quét sau thử lại */ } } };
    await Promise.all([1, 2, 3, 4].map(work)); if (miss.length) try { localStorage.setItem(KEY, JSON.stringify(files)); } catch (e) { /* máy đầy: lần sau tải lại */ }
    return [...(r.data || []).filter(x => D.has(x.id)).map(x => ({ id: x.id, label: o.nameOf(x), h: D.get(x.id).h })), ...P.filter(x => files[x.path]).map(x => ({ id: 0, label: x.label, h: files[x.path].split(' ') }))];
  }
  const scan = async (o, U, skip) => compare(U, (await indexOf(o)).filter(e => !skip || e.id !== skip));

  /* ---- bổ sung vào đề đang mở ---- */
  const qKey = q => { const s = norm(q.stem), L = list(q.opts).map(norm).filter(Boolean).sort(); return s || L.length ? s + '|' + L.join('|') : ''; };
  const text = P => { const s = new Set(); list(P.paras).forEach(p => lines(p.h, s)); return [...s]; };
  /* E: { doc: các phần còn lại, to: phần nào nối vào phần thứ mấy của đề (-1 là phần mới), add, dup } */
  function extra(S, doc) {
    const OP = root.GBExamOps, Z = JSON.parse(JSON.stringify(doc)), mine = new Map(), T = S.parts.map(P => new Set(text(P))); S.parts.forEach((P, i) => P.qs.forEach(q => { const k = qKey(q); if (k && !mine.has(k)) mine.set(k, i); })); let dup = 0; const to = new Map();
    Z.parts.slice().forEach(P => {
      const H = text(P), same = H.length > 2 ? T.findIndex(t => H.filter(x => t.has(x)).length >= H.length * 0.6) : -1, old = P.qs.filter(q => mine.has(qKey(q))), gone = () => { dup += P.qs.length; Z.parts.splice(Z.parts.indexOf(P), 1); };
      if (same >= 0 && P.mode === 'cloze' || P.qs.length && old.length === P.qs.length || !P.qs.length && same >= 0) { gone(); return; }
      if (old.length && !OP.canCarve(Z, P)) { if (old.length * 2 >= P.qs.length) gone(); return; }
      if (!old.length) return; const i = mine.get(qKey(old[0])), A = S.parts[i]; dup += old.length; OP.cut(Z, P, old); if (OP.canCarve(S, A) && A.mode === P.mode && A.mode === 'list' && !A.any === !P.any && OP.formOf(A) === OP.formOf(P)) to.set(P, i);
    });
    return { doc: Z, to: Z.parts.map(P => to.has(P) ? to.get(P) : -1), add: Z.parts.reduce((n, P) => n + P.qs.length, 0), dup };
  }
  /* trả về phần đầu tiên có câu mới */
  function put(S, E) {
    const OP = root.GBExamOps, home = E.to.map(i => S.parts[i]); let first = null; E.doc.parts.forEach((P, k) => { const words = P.words, N = OP.attach(S, P, E.doc); if (words && !N.words) N.words = words; const z = home[k] ? OP.join(S, N, home[k]) : N; first = first || z; }); OP.rename(S); return first;
  }
  root.GBExamSame = { norm, units, page, compare, say, scan, extra, put, lines: h => [...lines(h, new Set())] };
})(typeof window === 'undefined' ? globalThis : window);
