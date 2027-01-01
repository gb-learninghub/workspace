/* Bài Lý thuyết trong Soạn tài liệu (nháp format 'ly'): lấy bảng từ vựng, ngữ pháp, hình từ file Word; bài chỉ để đọc, không có câu hỏi.
   read(ps) → [{ u: số Unit hoặc 0, sc: 'Từ vựng' | 'Ngữ pháp' | '', label, paras, used: các đoạn Word đã lấy }]
   doc(L) → nháp; pack(S) → các mục cho trang học sinh (soan/doc-lesson.html, soan/doc.js).
   Trong nháp mỗi mục là một phần (parts), không có câu; bảng là một đoạn có tb: [[ô]], ô là { h, pic }; th: hàng đầu là tiêu đề.
   File có gì lấy nấy, không viết thêm. Gặp bài tập, câu hỏi, đáp án thì ngừng lấy.
   Thử: node --test tools/exam-theory.test.mjs */
(function (root) {
  'use strict';
  const X = root.GBExamImport, K = X.kit, SP = root.GBExamSplit, plain = X.plain, LY = 'Lý thuyết', pad = n => String(n).padStart(2, '0');
  const THEORY = /lý thuyết|lí thuyết|\btheory\b|kiến thức (?:trọng tâm|cần nhớ|cơ bản)|tóm tắt (?:lý thuyết|ngữ pháp)/i;
  /* dòng chỉ có trong phần giảng ngữ pháp */
  const TELL = /^\W*(?:[a-h\d]+\s*[.)]\s*)?(?:công thức|cấu trúc|cách dùng|cách sử dụng|cách thành lập|dấu hiệu(?: nhận biết)?|định nghĩa|khái niệm|(?:câu |thể )?(?:khẳng định|phủ định|nghi vấn)|form|structure|usage|uses?)\b\s*(?:[:(–-]|$)/i;
  /* tiêu đề cột của bảng từ, bảng ngữ pháp */
  const COL = /^\W*(?:(?:new )?words?(?: ?\/ ?phrases?)?|phrases?|vocabulary|từ(?: mới| vựng)?|(?:cụm )?từ|meanings?|nghĩa(?: tiếng việt)?|pronunciations?|transcriptions?|phiên âm|phát âm|part of speech|type|từ loại|loại từ|pictures?|hình(?: ảnh)?|examples?|ví dụ|structures?|cấu trúc|forms?|công thức|usages?|uses?|cách (?:dùng|sử dụng)|ghi chú|lưu ý|notes?|dấu hiệu(?: nhận biết)?|khẳng định|phủ định|nghi vấn|affirmative|negative|interrogative|positive)\W*$/i;
  const EX = /^\W*(?:[ivx\d]+\s*[.)]\s*)?(?:(?:ex(?:ercise)?|bt|bài(?: tập)?|task|activity|question|câu|test)\s*\.?\s*\d+|(?:phần|part)?\s*[ivx\d]*\W*(?:bài tập|exercises?|practice|luyện tập|vận dụng|homework|kiểm tra)(?![\p{L}]))/iu;
  /* phần giảng phát âm: đề mục Pronunciation, Phát âm, Ngữ âm, rồi các dòng mở đầu bằng ký hiệu âm */
  const PHON = /^\W*(?:[ivx\d]+\s*[.)]\s*)?(?:pronunciation|phonetics|phát âm|ngữ âm)\W*$/iu, SOUND = /^\W{0,3}(?:(?:âm|đuôi|đọc(?: là)?|phát âm(?: là)?)\s+)?\/[^/\s]{1,6}\/\s*(?:$|[:=(–-]|(?:khi|sau|nếu)\s)/iu, sounds = P => P.paras.filter(p => !p.tb && SOUND.test(plain(p.h).trim())).length > 1 || P.paras.some(p => p.tb && p.tb[0].length > 1 && p.tb[0].every(c => SOUND.test(plain(c.h).trim())));
  const isKey = t => t.length < 90 && K.KEYTOP.test(t) && !/có đáp án|kèm đáp án|không/i.test(t);
  const isAsk = t => /^\s*(?:câu|question)\s*\d+\s*[.:)]/i.test(t) || /^\s*[A-D]\s*[.)].*\s[B-D]\s*[.)]/.test(t) || K.FILL.test(t) || (K.asksFor(t) && t.length < 420 && !/^\W*\p{Lu}[\p{L}. ]{0,14}:/u.test(t));
  const NUMB = /^\s*(?:[IVX]+|\d{1,2})\s*[.):–-]+\s*(?=\S)/, bold = p => { const s = p.t.split('').map((c, i) => /\s/.test(c) || p.s[i].includes('b')); return s.length > 0 && s.every(Boolean); }, caps = t => /\p{Lu}/u.test(t) && t === t.toUpperCase();
  const cellText = c => c.map(p => p.t.trim()).filter(Boolean).join(' ');

  /* chữ Word tự đánh số, tự chấm đầu dòng không nằm trong chữ: thêm lại */
  function whole(p) {
    const add = p.num && !/^\s*(?:\d{1,3}|[A-Za-z]|[IVX]+)\s*[.)]/.test(p.t) ? p.num + (/\s$/.test(p.num) ? '' : ' ') : p.li && !p.num && !/^\s*[^\p{L}\p{N}\s("'“]/u.test(p.t) && p.t.trim() ? '• ' : '';
    return add ? { ...p, t: add + p.t, s: [...Array(add.length).fill(''), ...p.s], ...(p.m ? { m: [...Array(add.length).fill(['', '']), ...p.m] } : {}), was: p } : p;
  }
  /* gom các đoạn cùng một bảng thành { rows: [[ô]] }, ô là danh sách đoạn */
  function items(ps) {
    const out = []; let T = null;
    ps.forEach(p0 => { const p = whole(p0); if (!p.tb) { T = null; out.push({ p, own: [p0] }); return; } const [n, r, c] = p.tb; if (!T || T.n !== n) out.push(T = { n, own: [], R: {} }); T.own.push(p0); const row = T.R[r] = T.R[r] || []; (row[c] = row[c] || []).push(p); });
    out.forEach(x => { if (x.R) x.rows = Object.keys(x.R).map(Number).sort((a, b) => a - b).map(r => Array.from(x.R[r], c => c || [])); }); return out;
  }
  const full = r => r.filter(c => c.length).length, titled = r => full(r) > 1 && r.filter(c => COL.test(cellText(c))).length >= Math.max(2, full(r) * 0.6);
  const unitRow = r => full(r) === 1 ? SP.unitOf(cellText(r.find(c => c.length))) : 0;
  const answers = rows => /^\W*(?:câu|questions?|đáp án|answers?|keys?|no\.?)\W*$/i.test(cellText(rows[0].find(c => c.length) || [])) || rows.flat().some(c => c.some(p => K.FILL.test(p.t))) || rows.flat().filter(c => /^\s*\d{1,3}\s*[.)]?\s*[A-D]\s*$/.test(cellText(c))).length > 3;
  /* bảng thành đoạn của nháp; bảng đôi (Word, Meaning, Word, Meaning) thì xếp nửa phải xuống dưới nửa trái cho vừa điện thoại */
  function table(rows, th) {
    let R = rows.filter(full), W = Math.max(...R.map(r => r.length));
    if (th && W % 2 === 0 && W > 2) { const h = W / 2, a = R[0].slice(0, h).map(cellText), b = R[0].slice(h).map(cellText); if (a.join('|').toLowerCase() === b.join('|').toLowerCase()) { const L = R.slice(1); R = [R[0].slice(0, h), ...L.map(r => full(r) === 1 ? r : r.slice(0, h)), ...L.filter(r => full(r) > 1).map(r => r.slice(h))].filter(full); W = h; } }
    return { h: '', src: false, tb: R.map(r => full(r) === 1 && r.length === 1 && W > 1 ? [cell(r[0])] : Array.from({ length: W }, (_, i) => cell(r[i] || []))), ...(th ? { th: true } : {}) };
  }
  const cell = c => c.reduce((o, p) => K.put(o, p), { h: c.map(p => K.htmlOf(p)).filter(Boolean).join('<br>') });
  const weigh = P => P.paras.reduce((n, p) => n + (p.tb ? 200 : plain(p.h).length + (p.img || p.pic ? 60 : 0)), 0);

  /* file theo Template: "Lý thuyết: Ngữ pháp (Present simple)" mở một mục, ghi rõ kiểu và tên nên không phải đoán; mục kéo dài tới dòng mốc kế tiếp, tới câu hỏi hoặc phần đáp án */
  const LYT = /^\s*lý thuyết\s*:\s*(từ vựng|ngữ pháp|phát âm|khác)\s*(?:\((.+)\))?\s*$/i, lyTag = p => p.tb ? null : LYT.exec(p.t.normalize('NFC')), KIND = { 'từ vựng': ['voc', 'Từ vựng'], 'ngữ pháp': ['gr', 'Ngữ pháp'], 'phát âm': ['ph', 'Ngữ âm'], 'khác': ['nt', ''] };
  const OVER = /^\W*(?:part [1-7]\s*[:–-]|part [1-4]\s*$|reading passage|writing task|(?:questions?|câu)\s*\d+|(?:read|mark) the (?:following|letter)|(?:answer )?keys?\W*$|(?:bảng )?đáp án\W*$)/i, tagged = ps => ps.some(lyTag);
  function readTagged(ps) {
    const out = []; let u = 0, P = null;
    items(ps).forEach(x => {
      if (!x.rows) {
        const p = x.p, t = p.t.trim(), m = lyTag(x.own[0]), n = !m && (!P || bold(p)) && SP.unitOf(t); if (n) { u = n; P = null; return; }
        if (m) { const [lk, sc] = KIND[m[1].toLowerCase()]; P = { u, sc, lk, label: (m[2] || '').trim() || m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), paras: [], used: [x.own[0]] }; out.push(P); return; }
        if (P && (X.tagOf(p) || OVER.test(t) || EX.test(t) && bold(p))) P = null; if (!P) return; P.used.push(...x.own); if (t || p.img) P.paras.push(K.put({ h: t ? K.htmlOf(p) : '', src: false }, p)); return;
      }
      if (P) { P.used.push(...x.own); if (x.rows.some(full)) P.paras.push(table(x.rows, titled(x.rows.find(full)))); }
    });
    return out.filter(z => weigh(z));
  }
  /* all: file Bảo đã chọn là Lý thuyết mà không có câu hỏi nào thì lấy hết, trừ đoạn bài tập */
  function read(ps, all) {
    if (tagged(ps)) return readTagged(ps);
    const I = items(ps), out = []; let u = 0, sc = '', on = !!all, P = null, head = [], base = null, inner = false; /* base: Unit lúc mở đề mục; inner: Unit đổi từ trong bảng của đề mục đó, sang đề mục khác thì trả về base */
    /* đề mục đứng ở i có dẫn vào phần giảng không: xem vài dòng kế tiếp, gặp bài tập trước thì thôi */
    const leads = i => { for (let j = i + 1; j < I.length && j < i + 7; j++) { const x = I[j]; if (x.rows) return titled(x.rows.find(r => full(r) > 1) || []); const t = x.p.t.trim(); if (TELL.test(t)) return true; if (EX.test(t) || isAsk(t) || isKey(t)) return false; } return false; };
    const open = label => { P = { u, sc, label, paras: [], used: [] }; out.push(P); }, take = (para, own) => { if (!P || P.u !== u) open(sc || LY); if (head.length) { P.paras.push(...head.map(h => h[0])); P.used.push(...head.map(h => h[1])); head = []; } P.paras.push(para); P.used.push(...own); };
    I.forEach((x, i) => {
      if (x.rows) {
        /* tên Unit nằm trong ô của bảng: cắt bảng theo từng Unit, hàng tiêu đề dùng lại */
        let part = [], names = null; const cut = () => { if (!part.length) return; const th = titled(part[0]); if (th) names = part[0]; const L = th || !names ? part : [names, ...part]; if (th || names) { if (!sc && !P) sc = L[0].some(c => /^\W*(?:new )?(?:words?|từ|vocab)/i.test(cellText(c))) ? 'Từ vựng' : 'Ngữ pháp'; if (L.length > 1) { on = true; take(table(L, true), x.own); } } else if (on && !answers(part)) take(table(part, false), x.own); part = []; };
        x.rows.filter(full).forEach(r => { const n = unitRow(r); if (n) { cut(); if (n !== u) { if (base != null) inner = true; u = n; P = null; head = []; } } else part.push(r); }); cut(); return;
      }
      const p = x.p, t = p.t.trim(), n = SP.unitOf(t); if (n) { if (n !== u) { u = n; P = null; sc = ''; on = !!all; base = null; inner = false; } head = []; if (t.replace(/^\W*unit\s*\d+/i, '').length < 70) return; }
      if (!t && p.img) { if (on) take(K.put({ h: '', src: false }, p), x.own); return; }
      const h = SP.headOf(t); if (PHON.test(t) && t.length < 60) { if (inner) u = base; inner = false; base = u; sc = 'Ngữ âm'; P = null; head = []; on = true; return; }
      if (THEORY.test(t) && t.length < 90) { on = true; P = null; head = []; return; }
      if (h) { if (inner) u = base; inner = false; base = u; const ok = !h.extra && /^(?:Từ vựng|Ngữ pháp)$/.test(h.sc) && !/bài tập|exercise|practice|luyện tập/i.test(t); sc = ok ? h.sc : ''; P = null; head = []; on = ok || (!!all && !h.extra); return; }
      if (isKey(t) || EX.test(t) || (t.length < 420 && isAsk(t) && !TELL.test(t))) { on = false; head = []; return; }
      if (on && /^\W*[A-H]\s*[.)]\s*\p{Lu}{4}/u.test(t) && t.length < 90 && bold(p)) { P = null; sc = ''; head = []; return; }
      const no = NUMB.test(p.t), big = t.length < 120 && !TELL.test(t) && !/[.!?]$/.test(t) && (bold(p) || caps(t));
      if (!on) { if (big && leads(i) || TELL.test(t) && P) on = true; else return; }
      if (no && big) { P = null; open(t.replace(NUMB, '').replace(/\s*:$/, '')); P.used.push(x.own[0]); return; }
      take(K.put({ h: K.htmlOf(p), src: false }, p), x.own);
    });
    /* mục quá ít chữ là đề mục trống; mục chỉ có chữ mà không có bảng hay dòng giảng nào thì chưa chắc là lý thuyết */
    out.forEach(z => { if (z.sc === 'Ngữ âm' && !sounds(z)) { if (z.label === z.sc) z.label = 'Từ vựng'; z.sc = 'Từ vựng'; } }); /* không có ký hiệu âm thì như cũ, đi chung Từ vựng */
    const good = out.filter(z => weigh(z) >= (all ? 1 : z.label === LY ? 150 : z.label === z.sc ? 30 : 8)), sure = good.some(z => z.sc === 'Ngữ âm' && sounds(z) || z.paras.some(p => p.th || TELL.test(plain(p.h)))) || (good.length && ps.some(p => THEORY.test(p.t) && p.t.length < 90) && good.reduce((n, z) => n + weigh(z), 0) > 200);
    return sure || all ? good : [];
  }
  const pick = ps => { const some = X.split('gs', ps).de ? read(ps) : read(ps, true); return some.length ? some : read(ps, true); };
  /* chữ hoa hết thì đổi về chữ thường cho dễ đọc trên tab */
  const nice = s => { s = s.replace(/\s+/g, ' ').trim(); if (caps(s) && s.length > 5) s = s[0] + s.slice(1).toLowerCase(); return s.length > 60 ? s.slice(0, 58).replace(/\s+\S*$/, '') + '…' : s; };
  const unitName = u => u ? 'Unit ' + pad(u) : '';
  const partOf = (z, many) => ({ label: (many && z.u ? 'Unit ' + z.u + ' · ' : '') + nice(z.label), kind: '', lead: '', title: '', mode: 'read', ...(z.lk ? { lk: z.lk } : {}), paras: z.paras, qs: [], ...(z.img ? { img: true } : {}) });
  const doc = parts => ({ v: 1, format: 'ly', type: LY, parts, files: { de: '', key: '' }, notes: [] });
  /* cắt đề và đáp án khi có phần lý thuyết ghi rõ: bỏ lý thuyết ra rồi mới cắt, không thì công thức, ví dụ bị hiểu là câu hỏi; lý thuyết trả lại vào đầu phần đề */
  const split0 = X.split; X.split = (f, ps, name) => {
    if (f === 'ly' || !ps || !tagged(ps)) return split0(f, ps, name); const gone = new Set(readTagged(ps).flatMap(z => z.used)), rest = Object.assign(ps.filter(p => !gone.has(p)), { marked: ps.marked, gv: ps.gv }), r = split0(f, rest, name); if (!r || !r.de) return r;
    return { ...r, de: Object.assign([...ps.filter(p => gone.has(p)), ...r.de], { marked: r.de.marked, gv: r.de.gv }) };
  };
  X.add('ly', {
    split: ps => ({ de: pick(ps).length ? ps : null, key: null }),
    parse(de) { const L = pick(de); if (!L.length) throw new Error('ly_empty'); const many = new Set(L.map(z => z.u)).size > 1; return doc(L.map(z => partOf(z, many))); },
    issues(S) {
      const L = []; if (!S.parts.length) L.push({ part: 0, field: 'count', block: true, text: 'Chưa có mục nào' });
      S.parts.forEach((P, part) => { const H = X.holders({ parts: [P] }); if (!P.label.trim()) L.push({ part, field: 'title', block: true, text: 'Chưa có tên mục' }); if (!H.some(h => plain(h.h || '') || (h.pic || []).length)) L.push({ part, field: 'empty', block: true, text: 'Mục còn trống' }); if (H.some(h => h.img)) L.push({ part, field: 'img', block: false, text: 'Có hình trong Word không lấy được, thêm tay' }); });
      return L;
    }
  });
  /* Tách theo phần: mỗi Unit một nháp Lý thuyết; rest là các đoạn còn lại để đọc bài tập */
  function blocks(ps) {
    const L = read(ps), gone = new Set(L.flatMap(z => z.used).filter(p => !SP.unitOf(p.t)));
    L.forEach(z => X.seal({ parts: [z] })); /* hình đọc từ Word đổi thành hình chờ tải lên */
    return { list: L.map(z => ({ u: unitName(z.u), sec: LY, k: '', ly: true, sc: z.sc, part: partOf(z) })), rest: ps.filter(p => !gone.has(p)), big: L.some(z => z.paras.some(p => p.th)) || L.reduce((n, z) => n + weigh(z), 0) >= 600 };
  }
  function docs(B, names) {
    const G = new Map(); B.filter(b => b.ly && b.sec).forEach(b => { if (!G.has(b.u)) G.set(b.u, []); G.get(b.u).push(b.part); });
    return [...G].map(([u, parts]) => ({ u, sec: LY, doc: { ...doc(parts), files: { ...names } } }));
  }
  /* bản học sinh: [{ t: tên mục, b: [['p', chữ, hình] | ['t', hàng tiêu đề 1/0, [[[chữ, hình]]]]] }], hình là [[src, w, h]] */
  function pack(S) {
    const pics = h => (h.pic || []).filter(x => x.src).map(x => [x.src, x.w, x.h]), h = s => X.cleanHtml(s).replace(/<\/?mark[^>]*>/g, '');
    return S.parts.map(P => ({ t: P.label, b: P.paras.filter(p => p.tb || plain(p.h) || pics(p).length).map(p => p.tb ? ['t', p.th ? 1 : 0, p.tb.map(r => r.map(c => [h(c.h), pics(c)]))] : ['p', h(p.h), pics(p)]) }));
  }
  root.GBExamTheory = { LY, tagged, blocks, docs, read, pick, partOf, doc, unitName, pack };
})(typeof window === 'undefined' ? globalThis : window);
