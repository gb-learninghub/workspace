/* Tách một file Global Success lớn thành nhiều nháp cho Soạn tài liệu trong Học liệu: chia theo Unit, rồi về từng phần của cây (Từ vựng, Ngữ pháp, Nghe...).
   plan(ps, key) → { blocks: [{ u: 'Unit 04' | '', sec: tên phần | '', part }], nokey, notes }: mỗi bài tập là một khối; sec trống là chưa rõ, Bảo tự xếp.
   docs(blocks, names) → [{ u, sec, doc }]: gom khối cùng Unit, cùng phần thành một đề, đánh số câu lại.
   Phần lấy theo đề mục trong file (VOCABULARY, KỸ NĂNG ĐỌC...), không có đề mục thì theo dạng bài mà exam-import.js nhận ra. Lý thuyết, bảng từ không có câu hỏi nên nằm ở chưa rõ hoặc bị bỏ.
   Thử: node --test tools/exam-split.test.mjs */
(function (root) {
  'use strict';
  const X = root.GBExamImport, K = X.kit, plain = X.plain, EXTRA = 'Bài tập tăng cường', pad = n => String(n).padStart(2, '0');
  const SECS = ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', EXTRA];
  const EN = { 'Từ vựng': 'VOCABULARY', 'Ngữ pháp': 'GRAMMAR', 'Nghe': 'LISTENING', 'Nói': 'SPEAKING', 'Đọc': 'READING', 'Viết': 'WRITING' };
  /* đề mục có chữ nào thì là phần nấy; ngữ âm đi chung Từ vựng */
  const WORDS = [['Từ vựng', /vocabulary|word study|word ?list|phonetics|pronunciation|từ vựng|ngữ âm|phát âm/i], ['Ngữ pháp', /grammar|ngữ pháp/i], ['Nghe', /listening|\bnghe\b/i], ['Nói', /speaking|\bnói\b/i], ['Đọc', /reading|\bđọc\b/i], ['Viết', /writing|\bviết\b/i]];
  const MORE = /bài tập (?:bổ trợ|tăng cường|nâng cao|về nhà|tổng hợp)|homework|extra (?:practice|exercises?)|further practice|challenge|practice test|\breview\b|ôn tập|kiểm tra/i;
  const BARE = /^\W*(?:(?:part|section|phần|chuyên đề)\s*(?:\d+|[ivx]+|[a-h])|[ivx]+|[a-h]|\d+)\s*[.:)–-]+\s*/i, FORM = t => { const m = /^\W*(part|section|phần|[ivx]+|[a-h]|\d+)(?=\s*[\s.:)–-])/i.exec(t); return !m ? '' : /^(part|section|phần)$/i.test(m[1]) ? 'part' : /^\d/.test(m[1]) ? '1' : /^[ivx]+$/i.test(m[1]) ? 'i' : 'a'; };
  /* chỉ gồm tên phần và vài chữ đi kèm; câu lệnh "Đọc đoạn văn...", câu hỏi, câu đánh số thì không phải đề mục */
  const REST = /vocabulary|word study|word ?list|phonetics|pronunciation|grammar|listening|speaking|reading|writing|comprehension|skills?|practice|exercises?|focus|points?|language|theory|section|part|and|từ vựng|ngữ âm|phát âm|ngữ pháp|nghe|nói|đọc|viết|hiểu|kỹ năng|kĩ năng|bài tập|phần|bt|trọng tâm|lý thuyết|và|unit|units|[\d\s&,/().:;–+-]/gi;
  function headOf(t) {
    if (t.length > 80 || /[?]|_{2,}|…/.test(t) || /^\s*[A-D]\s*[.)].*\s[B-D]\s*[.)]/.test(t)) return null; const b = t.replace(BARE, '').trim(), hit = WORDS.filter(w => w[1].test(b)).map(w => w[0]);
    if (hit.length && plain(b.replace(REST, '')).length < 3) return { sc: hit.length === 1 ? hit[0] : '', extra: false };
    if (MORE.test(b) && b.split(/\s+/).length < 8 && !/[.!]$/.test(b) && !K.asksFor(t)) return { sc: EXTRA, extra: true };
    return null;
  }
  const unitOf = t => { if (t.length > 90 || /^\s*[A-D]\s*[.)]|[?]|_{2,}/.test(t)) return 0; const m = /(?:^|[^\p{L}])(?:unit|bài học)\s*0?(\d{1,2})(?!\d|\s*[-–]\s*\d)/iu.exec(t); return m && +m[1] > 0 && +m[1] <= 20 && !K.asksFor(t) ? +m[1] : 0; };
  /* thêm số Word tự đánh vào chữ, ghi Unit và phần đang đứng vào từng đoạn (at) */
  function mark(ps) {
    let u = 0, sc = '', form = '', hold = false;
    return ps.map(p => {
      const q = { ...p }, typed = (/\d/.test(p.num) ? /^\s*\d{1,3}\s*[.)]/ : /^\s*(?:[A-Za-z]|[IVX]+)\s*[.)]/).test(p.t); if (p.num && !typed) { const n = p.num + (/\s$/.test(p.num) ? '' : ' '); q.t = n + p.t; q.s = [...Array(n.length).fill(''), ...p.s]; if (p.m) q.m = [...Array(n.length).fill(p.m[0] || ['', '']), ...p.m]; }
      const t = q.t.trim(), n = !p.tb && unitOf(t); let cut = false;
      if (n) { if (u && u !== n) { sc = ''; hold = false; } if (u !== n) cut = true; u = n; }
      const h = !p.tb && headOf(n ? t.replace(/(?:unit|bài học)\s*0?\d{1,2}/i, '') : t), f = FORM(t);
      if (h) { if (h.extra) { sc = h.sc; form = f; hold = true; cut = true; } else if (!hold || (form && f === form)) { sc = h.sc; hold = false; cut = true; } else cut = true; }
      q.at = { u, sc };
      if (cut) { q.top = 1; q.raw = t; if (!h || !K.SECT.test(t)) { q.t = h && EN[h.sc] || 'LANGUAGE'; q.s = Array(q.t.length).fill(''); delete q.m; q.cut = 1; } }
      return q;
    });
  }
  const isKey = t => t.length < 90 && K.KEYTOP.test(t) && !/có đáp án|kèm đáp án|không|chọn|choose/i.test(t) && !/^\s*(?:\d+|[A-D])\s*[.)]/.test(t) && !/đáp án\s*(?:đúng)?\s*:?\s*[A-D]\b/i.test(t);
  /* đáp án nằm xen giữa bài: [{ body, key }]; vùng đáp án kéo tới đề mục kế có câu hỏi thật */
  function zones(ps, gv) {
    const out = [{ body: [], key: [] }]; let inKey = false;
    const real = i => { let j = i + 1; while (j < ps.length && !ps[j].top && !isKey(ps[j].t.trim())) j++; const c = ps.slice(i, j); if (c.filter(p => /đáp án\s*:|giải thích\s*:/i.test(p.t)).length > 2) return false; return K.asked(c) > 1 || c.filter(p => K.FILL.test(p.t)).length > 1 || c.some(p => p.t.length > 400); };
    /* file GV: sau key của một bài là bài kế, câu chưa có trong đề thì là đề chứ không phải key */
    const line = p => /^\s*A\s*[.)]/.test(p.t) && K.norm(p.t), had = new Set(), fresh = i => { const c = ps.slice(i + 1, i + 13).map(line).filter(Boolean); return c.length > 1 && c.every(x => !had.has(x)); };
    ps.forEach((p, i) => {
      if (!inKey) { const x = line(p); if (x) had.add(x); }
      if (!p.tb && isKey(p.t.trim())) { inKey = true; if (out[out.length - 1].body.length) { out[out.length - 1].key.push(p); return; } }
      else if (inKey && ((p.top && real(i)) || (gv && !p.tb && K.asksFor(p.t) && fresh(i)))) { inKey = false; out.push({ body: [], key: [] }); }
      const m = inKey && /^\s*\d{1,3}\s*[.:)]\s*(?=(?:đáp án|answer)\s*:)/i.exec(p.t), a = m && m[0].length + /^(?:đáp án|answer)\s*:\s*/i.exec(p.t.slice(m[0].length))[0].length; /* "1. Đáp án: B" */
      out[out.length - 1][inKey ? 'key' : 'body'].push(m ? { ...p, t: m[0] + p.t.slice(a), s: [...p.s.slice(0, m[0].length), ...p.s.slice(a)], ...(p.m ? { m: [...p.m.slice(0, m[0].length), ...p.m.slice(a)] } : {}) } : p);
    });
    return out;
  }
  const units = ps => [...new Set(ps.map(p => p.at.u).filter(Boolean))];
  /* đề và key cùng chia Unit thì ghép từng Unit với nhau, đáp án không lạc sang Unit khác */
  function byUnit(z) { const a = units(z.body), b = units(z.key); return a.length > 1 && a.length === b.length && a.every(u => b.includes(u)) ? a.map((u, i) => ({ body: z.body.filter(p => p.at.u === u || (!i && !p.at.u)), key: z.key.filter(p => p.at.u === u) })) : [z]; }
  const BY = { 'Nghe': 'Nghe', 'Ngữ âm': 'Từ vựng', 'Từ vựng': 'Từ vựng', 'Dạng của từ': 'Từ vựng', 'Ngữ pháp': 'Ngữ pháp', 'Giao tiếp': 'Nói', 'Biển báo': 'Đọc', 'Đọc điền từ': 'Đọc', 'Đọc hiểu': 'Đọc', 'Sắp xếp': 'Viết', 'Viết câu': 'Viết', 'Viết đoạn': 'Viết' };
  const DEF = { 'Từ vựng': 'Từ vựng', 'Ngữ pháp': 'Ngữ pháp', 'Viết': 'Viết câu', 'Nói': 'Giao tiếp' };
  function hint(P) { const t = plain(P.lead); return /\bsome\b.*\bany\b|how (?:much|many)|\bmuch\b.*\bmany\b|a few|a little|countable|đếm được/i.test(t) ? 'Ngữ pháp' : /(?:make|write|đặt|viết) (?:the )?(?:questions|câu hỏi)|write a question|using the (?:cues|words|given)|underlined (?:part|word)s?\W*$/i.test(t) ? 'Viết câu' : /match .*(?:word|phrase|meaning|definition|picture)|odd one|nối từ/i.test(t) ? 'Từ vựng' : ''; }
  function plan(ps, key, gv) { /* gv: file giáo viên, đáp án tô màu ngay trong bài */
    let end = null, from = 0; if (!key) { const c = K.tail(ps); if (c) { end = ps.slice(c); ps = ps.slice(0, c); } } else if (key.from !== undefined) { end = key; key = null; }
    const M = mark(ps); if (end) from = K.startOf(ps, end); let at = from; /* key cuối file chỉ của phần cuối */
    let Z = end && from >= 0 ? [...(from ? zones(M.slice(0, from), gv) : []), ...K.pairs(ps.slice(from), end).map(z => ({ body: M.slice(at, at += z.body.length), key: z.key.map(p => ({ ...p, at: { u: 0, sc: '' } })) }))] : zones(M, gv); if (key) Z = [{ body: Z.flatMap(z => z.body), key: mark(key) }];
    const blocks = [], notes = []; let bare = 0;
    Z.flatMap(byUnit).forEach(z => {
      if (!z.body.length) return; let d = null; try { const k = z.key.length ? Object.assign(z.key, { gv }) : gv ? Object.assign([...z.body], { marked: true, gv: true }) : null; d = X.parse('gs', z.body, k); } catch (e) { if (z.key.length || gv) try { d = X.parse('gs', z.body, null); } catch (x) { d = null; } }
      if (!d) return; (d.notes || []).forEach(t => { if (!/lý thuyết/.test(t) && !notes.includes(t)) notes.push(t); }); if (d.nokey) bare++;
      d.parts.forEach(P => {
        const at = P.at || {}, some = P.qs.length > 0 || P.kind === 'Viết đoạn'; delete P.at; if (some && !P.kind) P.kind = hint(P); const k = BY[P.kind] || '';
        const sec = !some ? '' : at.sc === EXTRA ? EXTRA : k === 'Nghe' ? k : at.sc || k; if (some && !P.kind && DEF[sec]) P.kind = DEF[sec];
        blocks.push({ u: at.u ? 'Unit ' + pad(at.u) : '', sec, k: some ? k : '', part: P });
      });
    });
    /* file GV chép bài hai lần, lần đầu để trống, lần sau có đáp án: chỉ giữ lần có đáp án */
    if (gv) for (let i = blocks.length - 2; i >= 0; i--) { const a = blocks[i].part, b = blocks[i + 1].part, n = P => P.qs.filter(q => q.key || q.ans).length, one = P => K.norm(P.qs[0].stem).split(' ')[0]; if (a.qs.length > 2 && Math.abs(a.qs.length - b.qs.length) < 2 && K.norm(a.lead) === K.norm(b.lead) && !n(a) && n(b) > b.qs.length * 0.6 && one(a) === one(b)) blocks.splice(i, 1); }
    /* tên file ghi Homework, Practice test: cả file là một phần thì chia lại theo dạng bài */
    if (blocks.every(b => !b.sec || b.sec === EXTRA)) blocks.forEach(b => { b.sec = b.k; });
    return { blocks, notes, nokey: !!blocks.length && blocks.every(b => b.part.qs.every(q => !q.key && !q.ans)) };
  }
  /* nên mở sẵn cách tách khi file có từ hai Unit, hoặc từ hai phần trở lên có đề mục riêng */
  const worth = pl => new Set(pl.blocks.map(b => b.u).filter(Boolean)).size > 1 || new Set(pl.blocks.map(b => b.sec).filter(Boolean)).size > 2;
  function docs(blocks, names, order) {
    const G = new Map(); blocks.filter(b => b.sec).forEach(b => { const k = b.u + '|' + b.sec; if (!G.has(k)) G.set(k, { u: b.u, sec: b.sec, L: [] }); G.get(k).L.push(b.part); });
    const S = order || SECS; return [...G.values()].sort((a, b) => a.u.localeCompare(b.u) || S.indexOf(a.sec) - S.indexOf(b.sec)).map(g => {
      let n = 0; const parts = X.relabel(g.L.map(P => { const mark = {}, qs = P.qs.map(q => { const was = q.no || q.n, z = { ...q, n: ++n }; mark[q.n] = n; delete z.no; if (was !== n) z.no = was; return z; }); return { ...P, qs, paras: P.paras.map(p => ({ ...p, h: p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (mark[d] || d) + '"') })) }; }));
      const doc = { v: 1, format: 'gs', type: g.sec, parts, files: { ...names }, notes: [] }; if (parts.every(P => P.qs.every(q => !q.key && !q.ans))) doc.nokey = true; return { u: g.u, sec: g.sec, doc };
    });
  }
  root.GBExamSplit = { SECS, DEF, plan, docs, worth, headOf, unitOf };
})(typeof window === 'undefined' ? globalThis : window);
