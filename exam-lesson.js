/* Chế độ Lý thuyết của đề soạn trong Học liệu (Bảo duyệt mẫu 28/12/2026), cạnh Practice và Mock. GBLesson.
   Nháp: P.ly của từng phần là danh sách mục { k, t, ..., q }:
     voc Từ vựng  r: [{ w từ, p loại từ, i phiên âm, m nghĩa, e ví dụ }]  (chữ thường, không có thẻ)
     gr  Ngữ pháp f: [{ l, h }] công thức, u cách dùng, s dấu hiệu, x: [{ h, v nghĩa, pic }] ví dụ, e: [{ a sai, b đúng }]
     ph  Phát âm  a: [{ h ký hiệu, d dấu hiệu, c cách đọc, w: [{ w từ, <b> là chữ tô màu, i phiên âm }] }], l lưu ý (Bảo duyệt mẫu 31/12/2026)
     nt  Khác     b: [{ h, pic } | { tb: [[{ h, pic }]], th }], c kỹ năng (SK; trống là tự nhận bằng aim, '-' là không thuộc kỹ năng nào); dòng đậm cả hàng là tiêu đề, các tiêu đề xếp thành cột
     ai (voc, nt) 1 là mục AI gợi ý, Bảo chưa bấm Đã xem (exam-hard.js); không có trong bản đăng
     n (voc) số từ mỗi trang, trống là hết trong một trang
     q: [{ s câu, o: [lựa chọn], r số thứ tự đáp án đúng, w vì sao }] kiểm nhanh, không tính điểm
   Bản đăng: live.ly = [{ i: số thứ tự phần trong nháp, p: tab của phần đó ở trang Practice, t: tên phần, ly: [mục] }], ô trống đã bỏ, từ có link giọng đọc ở a.
   show() vẽ trang cho học sinh (soan/de-lesson.html, soan/run.js) và cho màn hình soạn (exam-preview.js, edit: gõ thẳng trên trang).
   Mỗi mục là một trang riêng, hàng tên mục nằm dưới tên phần (Bảo yêu cầu 28/12/2026); mỗi mẫu một màu: Từ vựng xanh lá, Ngữ pháp vàng đậm, Ghi chú xanh dương.
   Trang không tự viết thêm kiến thức, chỉ xếp lại nội dung Bảo đưa vào. Sửa file này thì tăng ?v= ở library.js (SOAN), soan/run.js. */
window.GBLesson = (function () {
  'use strict';
  const KINDS = [['voc', 'Từ vựng'], ['gr', 'Ngữ pháp'], ['ph', 'Phát âm'], ['nt', 'Khác']], list = x => Array.isArray(x) ? x : [], str = x => x == null ? '' : String(x);
  const esc = t => str(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), text = h => str(h).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const WORD = /^[a-z][a-z' -]{0,39}$/, spoken = w => { const t = str(w).replace(/[\u2018\u2019]/g, "'").replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); return WORD.test(t) ? t : ''; };

  /* ---- nháp ---- */
  const NEW = { r: () => ({ w: '', p: '', i: '', m: '', e: '' }), f: () => ({ l: '', h: '' }), x: () => ({ h: '', v: '' }), e: () => ({ a: '', b: '' }), b: () => ({ h: '' }), a: () => ({ h: '', d: '', c: '', w: [NEW.w(), NEW.w(), NEW.w()] }), w: () => ({ w: '', i: '' }), q: () => ({ s: '', o: ['', '', ''], r: -1, w: '' }) };
  const SIZES = [10, 20, 30], LISTS = { voc: ['r'], gr: ['f', 'x', 'e'], ph: ['a'], nt: ['b'] }, listsOf = s => [...LISTS[s.k], 'q'];
  function blank(k, t) {
    const s = { k, t: t || '' }; if (k === 'voc') s.r = [NEW.r(), NEW.r(), NEW.r()]; if (k === 'nt') s.b = [NEW.b()]; if (k === 'ph') Object.assign(s, { a: [NEW.a(), NEW.a(), NEW.a()], l: '' });
    if (k === 'gr') Object.assign(s, { f: ['Khẳng định', 'Phủ định', 'Câu hỏi'].map(l => ({ l, h: '' })), u: '', s: '', x: [NEW.x()], e: [NEW.e()] }); s.q = []; return s;
  }
  /* mục Khác thuộc kỹ năng nào: Bảo chọn thì theo Bảo, không thì xem tên mục, rồi các tiêu đề trong mục, rồi Nội dung của phần đang chứa nó */
  const SK = { 'Giao tiếp': 'gt', Nghe: 'ng', Nói: 'no', Đọc: 'do', Viết: 'vi' }, AIM = [['Giao tiếp', /communicat|giao tiếp|everyday english|đáp lời/iu], ['Viết', /writing|essay|paragraph|(?<!\p{L})(?:viết|e-?mail|đoạn văn|bài luận)(?!\p{L})/iu], ['Nghe', /listening|(?<!\p{L})nghe(?!\p{L})/iu], ['Nói', /speaking|(?<!\p{L})nói(?!\p{L})/iu], ['Đọc', /reading|skimming|scanning|(?<!\p{L})đọc(?!\p{L})/iu]];
  const isBar = h => { const t = text(h); return !!t && t.length < 100 && !/[.,]$/.test(t) && /^(?:<[a-z0-9-]+>)*<b>/.test(str(h).trim()) && !text(str(h).replace(/<b>.*?<\/b>/g, '')); };
  const aim = (s, P) => { if (!s || s.k !== 'nt') return ''; if (s.c === '-') return ''; if (SK[s.c]) return s.c; const find = t => (AIM.find(x => x[1].test(t)) || [''])[0], nd = P && (P.nd || (typeof window !== 'undefined' && window.GBExamOps && P.kind ? window.GBExamOps.contOf(P) : '')); return find(s.t) || list(s.b).filter(x => !x.tb && isBar(x.h)).map(x => find(text(x.h))).find(Boolean) || (SK[nd] ? nd : ''); };
  /* đưa về đúng khuôn; fix: làm sạch thẻ, pics: làm sạch hình */
  function clean(L, fix, pics) {
    const h = x => fix(str(x)).replace(/&nbsp;/g, ' '), P = x => pics ? pics(x) : {}, row = f => x => f(x || {}), t = x => str(x).slice(0, 400);
    return list(L).filter(s => s && LISTS[s.k]).slice(0, 30).map(s => ({
      k: s.k, t: t(s.t), ...(/^(?:voc|nt)$/.test(s.k) && s.ai ? { ai: 1 } : {}), ...(s.k === 'voc' && SIZES.includes(s.n) ? { n: s.n } : {}),
      ...(s.k === 'voc' ? { r: list(s.r).slice(0, 300).map(row(x => ({ w: t(x.w), p: t(x.p), i: t(x.i), m: t(x.m), e: t(x.e) }))) } : {}),
      ...(s.k === 'gr' ? { f: list(s.f).slice(0, 40).map(row(x => ({ l: h(x.l), h: h(x.h) }))), u: h(s.u), s: h(s.s), x: list(s.x).slice(0, 100).map(row(x => ({ h: h(x.h), v: h(x.v), ...P(x) }))), e: list(s.e).slice(0, 60).map(row(x => ({ a: h(x.a), b: h(x.b) }))) } : {}),
      ...(s.k === 'ph' ? { a: list(s.a).slice(0, 12).map(row(x => ({ h: t(x.h), d: h(x.d), c: h(x.c), w: list(x.w).slice(0, 60).map(row(w => ({ w: h(w.w), i: t(w.i) }))) }))), l: h(s.l) } : {}),
      ...(s.k === 'nt' && (SK[s.c] || s.c === '-') ? { c: s.c } : {}),
      ...(s.k === 'nt' ? { b: list(s.b).slice(0, 300).map(row(x => Array.isArray(x.tb) ? { tb: x.tb.slice(0, 300).map(r => list(r).slice(0, 12).map(row(c => ({ h: h(c.h), ...P(c) })))), ...(x.th ? { th: true } : {}) } : { h: h(x.h), ...P(x) })) } : {}),
      q: list(s.q).slice(0, 30).map(row(x => { const o = list(x.o).slice(0, 5).map(h); return { s: h(x.s), o, r: Number.isInteger(x.r) && x.r < o.length ? x.r : -1, w: h(x.w) }; }))
    }));
  }
  const okQ = q => text(q.s) && q.o.filter(text).length > 1 && q.r >= 0 && text(q.o[q.r]);
  /* bản cho học sinh: bỏ ô trống; at: số thứ tự tab của từng phần ở trang Practice */
  function pack(parts, at) {
    const pic = x => list(x.pic).filter(z => z.src).map(z => [z.src, z.w, z.h]), withPic = (o, x) => { const L = pic(x); if (L.length) o.pic = L; return o; }, has = x => text(x.h) || pic(x).length;
    return parts.map((P, i) => ({ i, ...(at && at[i] != null ? { p: at[i] } : {}), t: P.nm || P.label, ly: list(P.ly).map(s => {
      const o = { k: s.k, t: s.t }; if (s.r && s.n) o.n = s.n; if (s.r) o.r = s.r.filter(x => x.w.trim()).map(x => ({ ...x }));
      if (s.k === 'gr') Object.assign(o, { f: s.f.filter(x => text(x.h)), u: text(s.u) ? s.u : '', s: text(s.s) ? s.s : '', x: s.x.filter(has).map(x => withPic({ h: x.h, v: text(x.v) ? x.v : '' }, x)), e: s.e.filter(x => text(x.a) || text(x.b)) });
      if (s.k === 'nt') o.c = aim(s, P) || '-'; if (s.k === 'ph') Object.assign(o, { a: s.a.map(x => ({ h: x.h, d: text(x.d) ? x.d : '', c: text(x.c) ? x.c : '', w: x.w.filter(w => text(w.w)).map(w => ({ w: w.w, i: w.i })) })).filter(x => x.h.trim() || x.d || x.c || x.w.length), l: text(s.l) ? s.l : '' });
      if (s.b) o.b = s.b.filter(x => x.tb ? x.tb.length : has(x)).map(x => x.tb ? { tb: x.tb.map(r => r.map(c => withPic({ h: c.h }, c))), ...(x.th ? { th: true } : {}) } : withPic({ h: x.h }, x));
      o.q = s.q.filter(okQ).map(q => { const right = q.o[q.r], L = q.o.filter(text); return { s: q.s, o: L, r: L.indexOf(right), w: text(q.w) ? q.w : '' }; }); return o;
    }).filter(o => list(o.r).length || list(o.f).length || o.u || o.s || list(o.x).length || list(o.e).length || list(o.b).length || list(o.a).length || o.l || o.q.length) })).filter(z => z.ly.length);
  }
  /* IELTS Reading, Listening: nhiều nhóm câu chung một bài đọc hay Part nên chung một lý thuyết, nằm ở nhóm đầu tiên có lý thuyết, chưa có thì nhóm đầu của bài đó. home: phần i dùng lý thuyết của phần nào; nameAt: tên phần trong Lý thuyết; packDoc: pack cho cả đề */
  const shared = S => !!S && S.format === 'ie' && /^(?:Reading|Listening)$/.test(S.skill);
  const home = (S, i) => { const P = S.parts[i]; if (!P || !shared(S)) return i; const L = S.parts.map((z, k) => k).filter(k => (S.parts[k].t || 0) === (P.t || 0)), h = L.find(k => list(S.parts[k].ly).length); return h == null ? L[0] : h; };
  const nameAt = (S, i) => { const P = S.parts[i]; return shared(S) ? (S.skill === 'Reading' ? 'Passage ' : 'Part ') + ((P.t || 0) + 1) : P.nm || P.label; };
  const packDoc = (S, at) => pack(S.parts.map((P, i) => ({ ...P, nm: nameAt(S, i) })), at);
  /* bảng ở Ghi chú mà có cột từ và cột nghĩa thì cột từ cũng có loa; trả về số thứ tự cột từ, -1 là không phải */
  const wordCol = x => { if (!x.tb || !x.th) return -1; const H = x.tb[0].map(c => text(c.h).replace(/[:.]$/, '')), is = (h, k) => COLS.find(c => c[0] === k)[1].test(h); return H.some(h => is(h, 'm')) ? H.findIndex(h => is(h, 'w')) : -1; };
  const cellWord = h => spoken(text(h).replace(/^\d+[.)]\s*/, ''));
  const held = s => [...list(s.r).map(x => [x, spoken(x.w)]), ...list(s.a).flatMap(x => list(x.w).map(w => [w, spoken(text(w.w))])), ...list(s.b).flatMap(x => { const c = wordCol(x); return c < 0 ? [] : x.tb.slice(1).filter(r => r.length === x.tb[0].length).map(r => [r[c], cellWord(r[c].h)]); })].filter(z => z[1]);
  const words = L => [...new Set(list(L).flatMap(z => z.ly.flatMap(s => held(s).map(x => x[1]))))];
  const voice = (L, m) => list(L).forEach(z => z.ly.forEach(s => held(s).forEach(([x, w]) => { const u = m[w]; if (u) x.a = u; else delete x.a; })));

  /* một thao tác từ trang (chữ vừa gõ, nút Thêm, Xóa...) vào nháp. Trả về đường tới ô cần đặt con trỏ, null là không nhận */
  function apply(P, m, fix, plain) {
    const L = P.ly || [], s = L[m.s], [a, i, b, j, k] = list(m.path); if (m.op === 'new') { if (!LISTS[m.v]) return null; const z = blank(m.v, m.t); (P.ly = L).splice(m.s + 1, 0, z); return { s: m.s + 1, path: ['t'] }; }
    if (!s) return null; const put = (o, f, p) => { if (!o || !(f in o)) return null; const h = fix(str(m.v)).replace(/&nbsp;/g, ' '); o[f] = p ? plain(h.replace(/<br>/g, ' ')).trim() : h; return { s: m.s, path: m.path }; };
    if (m.op === 'text') { if (a === 't') return put(s, 't', 1); if (s.k === 'gr' && (a === 'u' || a === 's') || s.k === 'ph' && a === 'l') return put(s, a); if (!listsOf(s).includes(a)) return null; const x = s[a][i]; if (!x) return null; if (a === 'b' && b === 'tb') return x.tb && x.tb[j] ? put(x.tb[j][k], 'h') : null; if (a === 'q' && b === 'o') return j in x.o ? put(x.o, j) : null; if (a === 'a') return b === 'w' ? (k === 'w' || k === 'i') && x.w[j] ? put(x.w[j], k, k === 'i') : null : /^[hdc]$/.test(b) ? put(x, b, b === 'h') : null; return ['w', 'p', 'i', 'm', 'e', 'l', 'h', 'v', 'a', 'b', 's'].includes(b) ? put(x, b, a === 'r') : null; }
    /* số từ mỗi trang; gộp vào mục trước cùng mẫu */
    if (m.op === 'n' && s.k === 'voc') { if (SIZES.includes(m.v)) s.n = m.v; else delete s.n; return { s: m.s, path: [] }; }
    if (m.op === 'join') { const z = L[m.s - 1]; if (!z || z.k !== s.k || s.k === 'gr') return null; listsOf(s).forEach(k => { z[k] = [...list(z[k]), ...list(s[k])]; }); if (s.l && text(s.l)) z.l = text(z.l) ? z.l + '<br>' + s.l : s.l; L.splice(m.s, 1); return { s: m.s - 1, path: [] }; }
    if (!listsOf(s).includes(a)) return null; const A = s[a], n = i == null ? A.length - 1 : i, x = A[n], T = x && x.tb, first = { r: 'w', f: 'l', x: 'h', e: 'a', b: 'h', a: 'h', q: 's' }[a], at = (z, f) => ({ s: m.s, path: [a, z, ...(f || (a === 'b' && A[z] && A[z].tb ? ['tb', 0, 0] : [first]))] });
    /* từ ví dụ nằm trong từng âm: path là ['a', âm, 'w', từ] */
    if (/^w[+-]$|^w(?:up|down|many)$/.test(m.op)) { if (a !== 'a' || !x) return null; const N = x.w, c = j == null ? N.length - 1 : j, go = z => ({ s: m.s, path: ['a', n, 'w', z, 'w'] });
      if (m.op === 'w+') { N.splice(c + 1, 0, NEW.w()); return go(c + 1); } if (m.op === 'w-') { if (!N[c]) return null; N.splice(c, 1); return N.length ? go(Math.min(c, N.length - 1)) : { s: m.s, path: [] }; }
      if (m.op === 'wmany') { const R = str(m.v).split(/\r?\n/).flatMap(z => wordsOf(z) || (z.trim() ? [{ w: esc(z.trim()), i: '' }] : [])); if (!R.length) return null; if (N[c] && !text(N[c].w)) N.splice(c, 1, ...R); else N.splice(c + 1, 0, ...R); while (N.length > R.length && !text(N[N.length - 1].w)) N.pop(); return go(Math.min(c, N.length - 1)); }
      const z = c + (m.op === 'wup' ? -1 : 1); if (!N[c] || !N[z]) return null; [N[c], N[z]] = [N[z], N[c]]; return go(z); }
    if (m.op === 'head') { if (a !== 'b' || !x || x.tb) return null; x.h = isBar(x.h) ? x.h.replace(/<\/?b>/g, '') : '<b>' + esc(text(x.h).replace(/[.,\s]+$/, '')) + '</b>'; return at(n); }
    if (m.op === 'add') { A.splice(n + 1, 0, NEW[a]()); return at(n + 1); }
    if (m.op === 'many') { const R = lines(m.v); if (a !== 'r' || !R.length) return null; const old = x || NEW.r(); if (!old.w) A.splice(n, 1, ...R); else A.splice(n + 1, 0, ...R); return at(n); }
    if (m.op === 'table') { const c = () => ({ h: '' }); A.splice(n + 1, 0, { tb: [[c(), c()], [c(), c()]], th: true }); return at(n + 1); }
    /* tách từ hàng này trở xuống thành mục mới, tức là một trang mới */
    if (m.op === 'cut') { if (!x || !n || !/^[rba]$/.test(a)) return null; const base = s.t.replace(/\s+\d+$/, '') || { voc: 'Từ vựng', ph: 'Phát âm', nt: aim(s, P) || 'Khác' }[s.k], no = L.filter(z => z.t.replace(/\s+\d+$/, '') === base).length + 1; L.splice(m.s + 1, 0, { ...blank(s.k, base + ' ' + String(Math.max(2, no)).padStart(2, '0')), ...(s.n ? { n: s.n } : {}), [a]: A.splice(n) }); return { s: m.s + 1, path: ['t'] }; }
    if (!x) return null; if (m.op === 'del') { A.splice(n, 1); return A.length ? at(Math.min(n, A.length - 1)) : { s: m.s, path: [] }; }
    if (m.op === 'up' || m.op === 'down') { const z = n + (m.op === 'up' ? -1 : 1); if (!A[z]) return null; [A[n], A[z]] = [A[z], A[n]]; return at(z); }
    if (m.op === 'right' && a === 'q' && x.o[m.v] != null) { x.r = m.v; return { s: m.s, path: [a, n, 'o', m.v] }; }
    if (m.op === 'opt+' && a === 'q' && x.o.length < 5) { x.o.push(''); return at(n, ['o', x.o.length - 1]); } if (m.op === 'opt-' && a === 'q' && x.o.length > 2) { x.o.pop(); if (x.r >= x.o.length) x.r = -1; return at(n); }
    if (T) { const r = Math.min(j || 0, T.length - 1), c = k || 0, W = Math.max(...T.map(z => z.length));
      if (m.op === 'row+') { T.splice(r + 1, 0, Array.from({ length: W }, () => ({ h: '' }))); return at(n, ['tb', r + 1, 0]); } if (m.op === 'row-' && T.length > 1) { T.splice(r, 1); return at(n, ['tb', Math.max(0, r - 1), 0]); }
      if (m.op === 'col+' && W < 12) { T.forEach(z => { if (z.length > 1 || W === 1) z.splice(c + 1, 0, { h: '' }); }); return at(n, ['tb', r, c + 1]); } if (m.op === 'col-' && W > 1) { T.forEach(z => { if (z.length > 1) z.splice(c, 1); }); return at(n, ['tb', r, 0]); } }
    return null;
  }

  /* ---- đọc lý thuyết có sẵn (Word, bài khác) thành mục ---- */
  const POS = '(?:n|v|adj|adv|prep|conj|pron|phr|idiom|n\\.?\\s?phr|v\\.?\\s?phr|phr\\.?\\s?v|noun|verb|adjective|adverb|phrase)', LINE = new RegExp('^\\W*?(?:\\d+[.)]\\s*)?([A-Za-z][A-Za-z\'\u2019 /()-]*?)\\s*(?:[([]\\s*(' + POS + '\\.?(?:\\s*[,/]\\s*' + POS + '\\.?)*)\\s*[)\\]])?\\s*(\\/[^/]{2,60}\\/)?\\s*(?:[:=]|\\s[-\u2013\u2014]|\\t)\\s*(.+)$', 'i');
  /* tô từ đang học trong câu ví dụ, kể cả dạng chia và cụm bị tách (look it up) (Bảo yêu cầu 01/01/2027) */
  const IRR = Object.fromEntries('be am is are was were been being|have has had|do does did done|go goes went gone|take took taken|make made|give gave given|get got gotten|come came|become became|see saw seen|say said|tell told|think thought|bring brought|buy bought|catch caught|teach taught|seek sought|fight fought|find found|keep kept|leave left|feel felt|meet met|lead led|lose lost|pay paid|send sent|spend spent|build built|hold held|stand stood|understand understood|withstand withstood|run ran|begin began begun|drive drove driven|rise rose risen|arise arose arisen|write wrote written|break broke broken|speak spoke spoken|choose chose chosen|freeze froze frozen|steal stole stolen|wear wore worn|bear bore borne born|tear tore torn|grow grew grown|know knew known|throw threw thrown|draw drew drawn|withdraw withdrew withdrawn|blow blew blown|fly flew flown|eat ate eaten|fall fell fallen|hide hid hidden|shake shook shaken|undertake undertook undertaken|overcome overcame|undergo underwent undergone|sell sold|win won|hang hung|strike struck stricken|shrink shrank shrunk|sink sank sunk|spring sprang sprung|swim swam swum|drink drank drunk|sing sang sung|deal dealt|mean meant|breed bred|feed fed|sleep slept|sweep swept|child children|person people|man men|woman women|foot feet|tooth teeth|mouse mice|good better best|bad worse worst|far further furthest'.split('|').map(l => { const A = l.split(' '); return [A[0], A]; }));
  function lit(w, e) {
    const T = str(w).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\(.*?\)/g, ' ').split('/')[0].trim().split(/\s+/).filter(Boolean), E = str(e); if (!T.length || !E || T.length > 8) return esc(E);
    const q = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['\u2019]"), one = t => {
      if (/^(?:sth|sb|something|somebody|someone|doing|\.{2,}|\u2026)$/.test(t)) return ''; if (/^(?:one's|sb's|someone's|somebody's)$/.test(t)) return "(?:my|your|his|her|its|our|their|[\\p{L}]+['\u2019]s?)";
      const L = [...(IRR[t] || []), t + "(?:s|es|d|ed|ing|r|er|st|est|['\u2019]s?)?"].map((x, i, A) => i === A.length - 1 ? q(t) + x.slice(t.length) : q(x)); if (/e$/.test(t)) L.push(q(t.slice(0, -1)) + 'ing'); if (/[^aeiou]y$/.test(t)) L.push(q(t.slice(0, -1)) + '(?:ies|ied|ier|iest)'); if (/[aeiou][bdgklmnprtv]$/.test(t)) L.push(q(t) + t.slice(-1) + '(?:ed|ing|er|est)'); return '(?:' + L.join('|') + ')';
    }, G = T.map(one).filter(Boolean); if (!G.length) return esc(E); const R = new RegExp('(?<![\\p{L}\\p{N}])' + G.map(g => '(' + g + ')').join('((?:\\s+[^\\s.,;!?]+){0,3}?\\s+)') + '(?![\\p{L}\\p{N}])', 'giu');
    let o = '', at = 0; for (const m of E.matchAll(R)) { o += esc(E.slice(at, m.index)); const P = m.slice(1); let run = P[0]; for (let i = 1; i < P.length; i += 2) { if (P[i].trim()) { o += '<b class="hw">' + esc(run) + '</b>' + esc(P[i]); run = P[i + 1]; } else run += P[i] + P[i + 1]; } o += '<b class="hw">' + esc(run) + '</b>'; at = m.index + m[0].length; } return o + esc(E.slice(at));
  }
  const lines = t => str(t).split(/\r?\n/).map(z => { const c = z.split('\t').map(y => y.trim()); if (c.length > 2 && c[0]) { const o = NEW.r(); o.w = c[0]; c.slice(1).forEach(y => { if (!o.p && new RegExp('^\\(?' + POS + '\\.?\\)?$', 'i').test(y)) o.p = y.replace(/[()]/g, ''); else if (!o.i && /^\/.*\/$/.test(y)) o.i = y; else if (!o.m) o.m = y; else o.e = (o.e ? o.e + ' ' : '') + y; }); return o; } const m = LINE.exec(z.trim()); return m ? { w: m[1].trim(), p: str(m[2]).trim(), i: str(m[3]), m: m[4].trim(), e: '' } : z.trim() && z.length < 60 ? { ...NEW.r(), w: z.trim() } : null; }).filter(Boolean);
  const COLS = [['w', /^(?:new )?(?:words?|vocabulary|từ(?: mới| vựng)?|words?\/phrases?|structures?|cấu trúc|cụm từ)$/i], ['p', /^(?:type|part of speech|pos|class|từ loại|loại từ|loại)$/i], ['i', /^(?:pronunciation|transcription|ipa|phiên âm|phát âm)$/i], ['m', /^(?:meanings?|nghĩa(?: của từ)?|vietnamese(?: meaning)?|ý nghĩa)$/i], ['e', /^(?:examples?|ví dụ)$/i]], NO = /^(?:no\.?|stt|#|)$/i;
  const colsOf = r => { const H = r.map(c => text(c.h).replace(/[:.]$/, '')); while (H.length > 2 && !H[H.length - 1]) H.pop(); const at = H.map(h => (COLS.find(c => c[1].test(h)) || [NO.test(h) ? '-' : ''])[0]); return at.includes('w') && at.includes('m') && !at.includes('') ? at : null; };
  const calm = t => t === t.toUpperCase() && /[A-ZÀ-Ỹ]{2}/.test(t) ? t[0] + t.slice(1).toLowerCase() : t, partsIn = h => str(h).split(/<br\s*\/?>/).map(text).filter(Boolean);
  /* một bảng từ thành một hay nhiều nhóm [tên, hàng]: hàng ngang chỉ có một ô chữ (STRUCTURES) mở nhóm mới, có thể kèm hàng tên cột mới; ô gộp nhiều từ (exhibition, exhibit) mà các cột cùng số dòng thì tách từng từ */
  function vocOf(b) {
    const T = b.tb; let at = colsOf(T[0]); if (!at || T.flat().some(c => list(c.pic).length || c.img)) return null; const G = [['', []]];
    for (const r of T.slice(1)) {
      const full = r.filter(c => text(c.h)); if (!full.length) continue; const head = colsOf(r); if (head) { at = head; continue; }
      if (full.length === 1) { const t = text(full[0].h); if (/^\d+$/.test(t)) continue; if (t.length > 60) return null; G.push([calm(t), []]); continue; }
      if (r.length < at.length || r.slice(at.length).some(c => text(c.h))) return null;
      const C = at.map((k, i) => [k, partsIn(r[i].h)]).filter(c => c[0] !== '-' && c[1].length), n = (C.find(c => c[0] === 'w') || [0, []])[1].length, cut = n > 1 && C.every(c => c[1].length === n);
      if (!n) return null; for (let i = 0; i < (cut ? n : 1); i++) { const o = NEW.r(); C.forEach(([k, L]) => { const t = cut ? L[i] : L.join(' '); o[k] = (o[k] ? o[k] + ' ' : '') + t; }); if (!o.p) { const m = new RegExp('^(.*?)\\s*\\((' + POS + '\\.?)\\)$', 'i').exec(o.w); if (m) { o.w = m[1]; o.p = m[2]; } } G[G.length - 1][1].push(o); }
    }
    const L = G.filter(g => g[1].length); return L.length && G.every((g, i) => !i || g[1].length) ? L : null;
  }
  const HEADS = [['f', /^\W*(?:công thức|cấu trúc|form|structure)s?\W*$/i], ['u', /^\W*(?:cách dùng|cách sử dụng|uses?|usage)\W*$/i], ['s', /^\W*(?:dấu hiệu(?: nhận biết)?|signals?(?: words)?)\W*$/i], ['x', /^\W*(?:ví dụ|examples?)\W*$/i], ['e', /^\W*(?:lỗi hay gặp|lỗi sai thường gặp|common mistakes?)\W*$/i]], EXAM = /^\W*(?:ví dụ|vd|e\.?g\.?|ex(?:ample)?s?)\s*[:.]\s*/i, FORM = /(?:^|[\s(:])(?:S|O|V|Wh-?\w*|N|adj)\w*(?:\([^)]*\))?\s*\+|\+\s*(?:S|V|O|N|to V|adj|be|not)\b/i, CAPS = /\b[A-Z]{2,}(?:\/[A-Z]+)*\s*\+\s*[A-Z]{2,}/, isForm = t => FORM.test(t) || CAPS.test(t);
  /* từ ví dụ: "worked /wɜːkt/, stopped", mỗi từ tối đa ba chữ; có chữ lạ thì không phải danh sách từ */
  function wordsOf(z) { const A = str(z).split(/[,;•]|\s{2,}|\t/).map(y => y.trim().replace(/\.$/, '')).filter(Boolean), R = A.map(y => /^[-–]?\s*([a-z][a-z'’ -]{0,30}?)\s*(\/[^/]+\/)?$/i.exec(y)); return A.length && R.every(m => m && m[1].trim().split(/\s+/).length < 4) ? R.map(m => ({ w: esc(m[1].trim()), i: m[2] || '' })) : null; }
  /* phần nói về cách đọc: từ hai dòng mở đầu bằng ký hiệu âm (/t/: sau âm vô thanh) thì mỗi âm một cột; không chắc thì trả null, giữ nguyên */
  const SND = /^\W{0,3}(?:(?:âm|đuôi|đọc(?:\s+là)?|phát âm(?:\s+là)?)\s+)?(\/[^/\s]{1,6}\/)\s*(?!và|and|\/)(?:[:=.–—-]\s*)?(.*)$/iu;
  function phon(label, L) {
    if (L.some(p => p.tb || list(p.pic).length || p.img)) return null; const T = L.flatMap(p => str(p.h).split(/<br\s*\/?>/)).filter(text), at = T.map(h => SND.exec(text(h))); if (new Set(at.filter(Boolean).map(m => m[1])).size < 2 || at.filter(Boolean).length > 12) return null;
    const g = { ...blank('ph', label), a: [], l: '' }, put = (o, k, t) => { if (t) o[k] += (o[k] ? '<br>' : '') + esc(t); };
    T.forEach((h, i) => {
      let t = text(h), x = g.a[g.a.length - 1]; if (at[i]) { x = { ...NEW.a(), h: at[i][1], w: [] }; g.a.push(x); t = at[i][2].trim(); if (!t) return; }
      if (!x) { if (!i && isBar(h)) g.t = calm(t); else put(g, 'l', t); return; } if (!at[i] && isBar(h) || /^\W*(?:lưu ý|chú ý|ngoại lệ|note|exceptions?)/iu.test(t)) { x.end = 1; } if (x.end) { put(g, 'l', t); return; }
      const m = /^(.*?)\W*(?:ví dụ|vd|e\.g\.|examples?)\s*[:.]\s*(.+)$/iu.exec(t), W = wordsOf(m ? m[2] : t); if (W && (m || W.length > 1 || W[0].i || !at[i])) { x.w.push(...W); if (!m) return; t = m[1].trim(); if (!t) return; }
      const c = /^\W*(cách đọc|cách phát âm|dấu hiệu(?: nhận biết)?|quy tắc)\s*[:.]\s*(.+)$/iu.exec(t); put(x, c && /^cách/iu.test(c[1]) ? 'c' : 'd', c ? c[2] : t);
    });
    g.a.forEach(x => { delete x.end; }); return g.a.every(x => x.d || x.c || x.w.length) ? g : null;
  }
  /* bảng mà hàng đầu toàn ký hiệu âm: mỗi cột một âm, bên dưới là từ ví dụ */
  function phonTb(label, p) {
    const H = p.tb && p.tb.length > 1 ? p.tb[0].map(c => /^(\/[^/\s]{1,6}\/)$/.exec(text(c.h))) : []; if (H.length < 2 || !H.every(Boolean) || p.tb.flat().some(c => list(c.pic).length || c.img)) return null;
    const C = H.map((m, i) => p.tb.slice(1).flatMap(r => str((r[i] || {}).h).split(/<br\s*\/?>/).filter(text).map(h => wordsOf(text(h))))); if (C.some(L => !L.length || L.some(w => !w))) return null; return { ...blank('ph', label), a: H.map((m, i) => ({ ...NEW.a(), h: m[1], w: C[i].flat() })) };
  }
  /* chỉ xếp vào mẫu khi chắc: không chắc thì để nguyên ở Ghi chú, không bỏ chữ nào */
  /* sure: file ghi rõ "Lý thuyết: Ngữ pháp" thì luôn xếp vào mẫu Ngữ pháp */
  function from(label, paras, sure) {
    const L = list(paras).filter(p => p.tb || text(p.h) || list(p.pic).length || p.img), copy = p => ({ ...(p.tb ? { tb: p.tb.map(r => r.map(c => ({ ...c }))), ...(p.th ? { th: true } : {}) } : { h: p.h }), ...(list(p.pic).length ? { pic: p.pic } : {}) }), note = { ...blank('nt', label), b: L.map(copy) }, pic = L.some(p => list(p.pic).length || p.img);
    if (pic || !L.length) return note; const T = L.filter(p => p.tb);
    if (T.length) return note;
    const W = L.map(p => LINE.exec(text(p.h))); if (!sure && L.length > 2 && W.every(m => m && !isForm(m[0]) && m[1].split(' ').length < 6)) return { ...blank('voc', label), r: lines(L.map(p => text(p.h)).join('\n')) };
    if (!sure && !L.some(p => isForm(text(p.h)))) return note; const g = { ...blank('gr', label), f: [], x: [], e: [] }, add = (k, h) => { g[k] += (g[k] ? '<br>' : '') + h; }; let on = 'u';
    for (const p of L.flatMap(p => p.h.split('<br>').map(h => ({ h }))).filter(p => text(p.h))) {
      const H = HEADS.find(x => x[1].test(text(p.h))); if (H) { on = H[0]; continue; } const lead = /^\s*(cách dùng|cách sử dụng|dấu hiệu(?: nhận biết)?)\s*:\s*/i.exec(p.h); if (lead) { on = /^c/i.test(lead[1]) ? 'u' : 's'; p.h = p.h.slice(lead[0].length); if (!text(p.h)) continue; } const t = text(p.h);
      if (on === 'e') { if (!sure) return note; const c = /^\W*?(?:sai\s*:\s*)?(.+?)\s*(?:→|->|=>)\s*(?:đúng\s*:\s*)?(.+)$/i.exec(t); g.e.push(c ? { a: esc(c[1]), b: esc(c[2]) } : { a: p.h, b: '' }); continue; } if ((isForm(t) || sure && on === 'f') && !EXAM.test(t)) { const m = /^\W*?(\([+?\-\u2013]\)|[^:+]{2,28}?)\s*:\s*(.+)$/.exec(t) || /^(\([+?\-\u2013]\))\s*(.+)$/.exec(t), nm = m && { '(+)': 'Khẳng định', '(-)': 'Phủ định', '(\u2013)': 'Phủ định', '(?)': 'Câu hỏi' }[m[1]]; g.f.push(m ? { l: esc(nm || m[1].trim()), h: esc(m[2]) } : { l: '', h: p.h }); continue; }
      if (on === 'x' || EXAM.test(t)) { const old = g.x[g.x.length - 1]; if (old && !old.v && /^\(.*[\u00c0-\u1ef9].*\)\s*\.?$/.test(t)) { old.v = p.h.replace(/^((?:<[^>]*>)*)\(/, '$1').replace(/\)(\s*\.?(?:<[^>]*>)*)$/, ''); continue; } const raw = p.h.replace(EXAM, '').replace(/^((?:<[^>]*>)*)\s*[-\u2013\u2022]\s+/, '$1'), m = /^(.*?[.!?])\s*[([](.*[\u00c0-\u1ef9].*)[)\]]\s*\.?$/.exec(raw); g.x.push(m ? { h: m[1], v: m[2] } : { h: raw, v: '' }); continue; }
      if (on === 'f') { g.f.push({ l: '', h: p.h }); continue; } add(on === 's' ? 's' : 'u', p.h);
    }
    return g;
  }

  /* cả phần lý thuyết thành một hay nhiều mục, mỗi mục một trang: bảng từ tách theo hàng ngang, ngữ pháp tách theo dòng đậm; khung một cột (Word hay kẻ khung quanh chữ) coi như chữ thường */
  const boxed = p => p.tb && p.tb.every(r => r.length === 1) && !p.tb.flat().some(c => list(c.pic).length || c.img), open = L => L.flatMap(p => boxed(p) ? p.tb.flatMap(r => str(r[0].h).split(/<br\s*\/?>/)).filter(text).map(h => ({ h })) : [p]);
  const isHead = h => { const t = text(h); return t.length < 70 && /[a-zÀ-ỹ]{2}/i.test(t) && !/[+=]|[:.?!,]$/.test(t) && !HEADS.some(x => x[1].test(t)) && /^(?:<u>)?<b>/.test(str(h).trim()) && !text(str(h).replace(/<b>.*?<\/b>/g, '')); };
  function gram(label, L) {
    const W = open(L), ph = phon(label, W); if (ph) return [ph]; if (W.some(p => p.tb || list(p.pic).length || p.img)) return [from(label, L)]; const S = [[label, []]]; let lead = [];
    W.forEach(p => { if (!isHead(p.h)) { S[S.length - 1][1].push(p); return; } const z = S[S.length - 1]; if (S.length > 1 && !z[1].length) { lead.push(z[0]); S.pop(); } S.push([p.h, []]); });
    if (!S[0][1].length) S.shift(); const G = S.map(([t, P], i) => { const g = from(calm(text(t)), P); if (!i && lead.length && g.k === 'gr') g.u = lead.join('<br>') + (g.u ? '<br>' + g.u : ''); return g; });
    if (S.length > 1 && S.every(z => z[1].length) && G.every(g => g.k === 'gr')) return G; const one = from(label, W); return [one.k === 'nt' ? from(label, L) : one];
  }
  /* mục có ghi rõ kiểu trong file (exam-theory.js, readTagged) */
  function make(k, label, paras) {
    const pic = list(paras).some(p => list(p.pic).length || p.img || p.tb && !boxed(p)); if (k === 'gr' && !pic) return [from(label, open(list(paras)), true)];
    if (k === 'nt') return [{ ...blank('nt', label), b: list(paras).map(p => ({ ...(p.tb ? { tb: p.tb.map(r => r.map(c => ({ ...c }))), ...(p.th ? { th: true } : {}) } : { h: p.h }), ...(list(p.pic).length ? { pic: p.pic } : {}) })) }]; return many(label, paras);
  }
  function many(label, paras) {
    const L = list(paras).filter(p => p.tb || text(p.h) || list(p.pic).length || p.img), out = [], V = L.map(p => p.tb ? vocOf(p) : null), PT = L.map(p => phonTb(label, p)); let run = []; const flush = () => { if (run.length) out.push(...gram(label, run)); run = []; }; if (!L.length) return [from(label, paras)];
    L.forEach((p, i) => { if (PT[i]) { const h = run[run.length - 1]; if (h && !h.tb && isHead(h.h)) PT[i].t = calm(text(run.pop().h)); flush(); out.push(PT[i]); return; } if (!V[i]) { run.push(p); return; } const h = run[run.length - 1], name = h && !h.tb && isHead(h.h) ? calm(text(run.pop().h)) : ''; flush(); V[i].forEach(([t, r]) => { const z = out[out.length - 1], nm = t || name; if (!nm && z && z.k === 'voc') z.r.push(...r); else out.push({ ...blank('voc', nm || label), r }); }); });
    flush(); out.forEach(z => { if (z.k === 'voc' && z.r.length > 30) z.n = 20; }); return out;
  }

  /* ---- trang ---- */
  const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5v5h3.5L12 19V5L6.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11"/></svg>';
  const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font:16px/1.6 "Be Vietnam Pro",Arial,Helvetica,sans-serif;color:#1B1D22;background:#fff;min-height:100vh;display:flex;flex-direction:column}
button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;border-radius:0}h1,h2,h3,p{margin:0}
.lk{font-weight:600;font-size:15px;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1.5px;white-space:nowrap;min-height:44px;color:inherit}main .lk{font-size:.9375em}.lk:hover{color:#8A6100}.lk.ok{color:#15803D;text-decoration:none;cursor:default}
:focus-visible{outline:2px solid #C99A2E;outline-offset:3px}
.lh{position:sticky;top:0;z-index:5;background:#16181D;color:#fff;display:grid;grid-template-columns:minmax(180px,1fr) minmax(0,auto) minmax(180px,1fr);align-items:stretch;grid-template-rows:64px auto;gap:0 24px;padding:0 32px}.lt{align-self:center;min-width:0}.lt h1{font-size:18px;line-height:1.3;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lt small{display:block;font-size:13px;line-height:1.4;color:#B9BCC4}
.lts{display:flex;gap:28px;overflow-x:auto;scrollbar-width:none;min-width:0}.lts::-webkit-scrollbar{display:none}.lts button{flex:none;font-size:15px;font-weight:500;color:#B9BCC4;border-bottom:4px solid transparent;border-top:4px solid transparent;white-space:nowrap}.lts [aria-selected=true]{color:#E5C16B;border-bottom-color:#E5C16B;font-weight:700}.lts button:focus-visible{outline-offset:-3px}
.lh>.lt,.lh>.lts{grid-row:1}.lp{grid-column:1/-1;grid-row:2;display:flex;gap:28px;overflow-x:auto;scrollbar-width:none;min-width:0;height:44px;border-top:1px solid #3A3D45}.lp::-webkit-scrollbar{display:none}.lp[hidden]{display:none}.lp button{flex:none;font-size:15px;color:#B9BCC4;white-space:nowrap;border-bottom:3px solid transparent;border-top:3px solid transparent;--d:#8DB8F5}.lp .p-voc{--d:#86D3A0}.lp .p-gr{--d:#E5C16B}.lp .p-ph,.lp .c-no{--d:#F0A3C4}.lp .c-ng{--d:#7CCFC3}.lp .c-vi{--d:#F2B27C}.lp .c-gt{--d:#C6D27A}.lp [aria-current]{color:var(--d);border-bottom-color:var(--d);font-weight:700}.lp button:focus-visible{outline-offset:-3px}.lz{grid-column:3;grid-row:1;display:flex;gap:4px;justify-content:flex-end;align-items:center}.lz button{width:44px;height:44px;font-size:15px;font-weight:600;display:grid;place-items:center}.lz button:hover{color:#E5C16B}.lz svg{width:18px;height:18px}
main{flex:1;width:100%;max-width:73.75em;margin:0 auto;padding:1.5em 2em 2.5em;font-size:var(--fs,16px)}section+section{margin-top:2.75em}
section [class]{counter-reset:fpu fpn fpa fpi}section{--c:#1D5FBF;--t:#E8F0FB}.k-voc{--c:#15803D;--t:#E6F4EA}.k-gr{--c:#7A5600;--t:#F6EFD9}.k-ph{--c:#A62560;--t:#FBE9F1}.c-ng{--c:#0B756B;--t:#E0F2EF}.c-no{--c:#B4316B;--t:#FBE9F1}.c-vi{--c:#B04E0F;--t:#FBEBDD}.c-gt{--c:#56620F;--t:#EFF2DB}.hd{display:flex;flex-wrap:wrap;gap:0 1.75em;align-items:baseline;border-bottom:2px solid var(--c);background:var(--t);color:var(--c);padding:.35em .75em}.hd .lk{color:#1B1D22}.hd .lk.ok{color:#15803D}.hd .lk[aria-pressed=true][data-v]{text-decoration-color:#C99A2E;text-decoration-thickness:3px}.hd .pn{font-size:.9375em;color:#3A3D45}
.h-s{--h:#0B756B}.h-x{--h:#15803D}.h-e{--h:#B42318}.h-q{--h:#B04E0F}.hd h2{flex:1;min-width:0;font-size:1.25em;line-height:1.4;overflow-wrap:break-word}.hd .lk{min-height:0;padding:.4em 0}
h3{font-size:.9375em;color:var(--h,#1D5FBF);border-bottom:1px solid #6B6F78;padding-bottom:.3em;margin:1.6em 0 .2em}
.v{display:grid;grid-template-columns:2em var(--w,9.4em) 4em var(--m,10.6em) var(--e,minmax(0,1fr)) 3.75em;column-gap:.75em;align-items:baseline;padding:.75em 0;border-bottom:1px solid #DDD9D0}.v.ip{grid-template-columns:2em var(--w,9.4em) 4em 9.4em var(--m,10.6em) var(--e,minmax(0,1fr)) 3.75em}.v.ne{--m:minmax(0,1fr);--e:0px}.v>*{min-width:0;overflow-wrap:break-word}.v .s{align-self:start;height:1.8em;width:1.8em;display:grid;place-items:center start;color:#1D5FBF}.v .s svg{width:1.2em;height:1.2em}.v .s.on{color:#B07A12}.v .w{font-weight:700;font-size:1.0625em}.v .p,.v .i{color:#5F6B7A;font-size:.9375em}.v .m{color:#15803D;font-weight:500}.v .m .lk{color:#15803D}.v .e{color:#3A3D45}.v .e b.hw{font-weight:600;color:#16181D;background:#FBF0CF;box-shadow:0 0 0 .12em #FBF0CF}.v .lk{min-height:0;text-align:left}.v .ie{display:contents}.v .ie>*{min-width:0;overflow-wrap:break-word}.v.ip .i{grid-column:4;grid-row:1}.v.ip .m{grid-column:5;grid-row:1}
.fm{background:#16181D;padding:.25em 1.5em;margin-top:1em}.fm .r{display:grid;grid-template-columns:8.2em minmax(0,1fr);align-items:baseline;padding:.6em 0;border-bottom:1px solid #3A3D45}.fm .r:last-child{border:0}.fm .l{color:#B9BCC4;font-size:.9375em}.fm .h{color:#E5C16B;font-weight:700;font-size:1.25em;line-height:1.45;overflow-wrap:break-word}.fm .one{grid-column:1/-1}
.g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 2.75em}.g2.o{grid-template-columns:minmax(0,1fr)}.tx{padding:.5em 0;line-height:1.9}.x{padding:.6em 0;border-bottom:1px solid #DDD9D0}.x b,.x strong{color:#8A6100}.x .vi{color:#5F6B7A;font-size:.9375em}.x .lk{min-height:0;display:block}.no{color:#B42318;text-decoration:line-through}.ok{color:#15803D;font-weight:600}
.b{margin:.6em 0;overflow-wrap:break-word}.tw{overflow-x:auto;margin:.8em 0}table{border-collapse:collapse;width:100%}th{background:var(--t);color:var(--c)}td>.s,th>.s{float:left;width:1.9em;height:1.6em;color:#1D5FBF}td>.s svg{width:1.2em;height:1.2em;vertical-align:-.2em}td>.s.on{color:#B07A12}td,th{border-bottom:1px solid #DDD9D0;padding:.55em .75em;text-align:left;vertical-align:top;overflow-wrap:break-word}th{border-bottom:1px solid #6B6F78;font-size:.9375em}td.f{font-weight:700}.w4 td,.w4 th{min-width:8.5em}img{display:block;max-width:100%;height:auto;margin:.4em 0}
.ph{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 2.75em;margin-top:1em}.ph .a{display:grid;grid-row:span var(--r);grid-template-rows:subgrid;margin-bottom:1em}.ky{font-size:2.5em;line-height:1.3;font-weight:700;color:var(--c);border-bottom:1px solid #6B6F78;padding-bottom:.12em;overflow-wrap:break-word}.dc{padding:.6em 0;border-bottom:1px solid #DDD9D0;overflow-wrap:break-word}.dc>b{display:block;font-size:.9375em;color:#1D5FBF}.dc.c>b{color:#0B756B}
.wd{display:grid;grid-template-columns:2em minmax(0,1fr) minmax(0,1fr);align-items:center;min-height:2.75em;border-bottom:1px solid #DDD9D0}.wd>*{min-width:0;overflow-wrap:break-word}.wd .s{height:2.75em;color:#1D5FBF;display:grid;place-items:center start}.wd .s svg{width:1.2em;height:1.2em}.wd .s.on{color:#B07A12}.wd .w{font-weight:600}.wd .w b,.wd .w strong,.wd .w u{color:var(--c);font-weight:700;text-decoration:none}.wd .i{color:#5F6B7A;font-size:.9375em}.wd .tl{padding-left:2em}
.k-nt .b{margin:0;padding:.6em 0;border-bottom:1px solid #DDD9D0}.k-nt .b.kh{font-size:1.25em;line-height:1.4;font-weight:700;color:var(--c);border-color:#6B6F78;padding:.8em 0 .25em}.k-nt .b.kh .lk{font-size:.75em;color:#1B1D22}.ng{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 2.75em}
.q{padding:.5em 0 .8em}.q .st{font-weight:600}.q .os{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 1.5em}.q .o{display:flex;gap:.6em;align-items:baseline;text-align:left;min-height:44px;padding:.55em .5em;border-bottom:1px solid #DDD9D0;width:100%}.q .o>b{font-weight:600}.q .o>span{flex:1;min-width:0;overflow-wrap:break-word}.q .y{background:#E6F4EA;color:#15803D;font-weight:700}.q .n{background:#FBEAE8;color:#B42318}.q .sy{font-size:.9375em;font-weight:600;margin-top:.5em}.q .sy.n{background:none}
.ft{position:sticky;bottom:0;background:#fff;border-top:1px solid #DDD9D0;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:12px;align-items:center;height:60px;padding:0 32px}.ft .lk{overflow:hidden;text-overflow:ellipsis;line-height:44px;max-width:100%;justify-self:start}.ft>:last-child{justify-self:end}
.none{color:#5F6B7A;padding:2em 0}
@media(max-width:800px){.ph,.ng{grid-template-columns:minmax(0,1fr)}.ph .a{grid-row:auto;grid-template-rows:none;grid-template-columns:5em minmax(0,1fr);gap:0 .75em;margin-bottom:1.4em}.ky{font-size:1.75em;border:0;grid-row:1/3;padding-top:.15em}.dc{grid-column:2}.ws{grid-column:1/-1}.lh{grid-template-rows:auto auto auto;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;padding:8px 16px 0}.lh.one{padding-bottom:8px}.lt h1{font-size:16px}.lh>.lts{grid-column:1/-1;grid-row:2;gap:24px;height:44px}.lp{grid-row:3;gap:24px}.lz{grid-column:2;grid-row:1}.lz .full{display:none}.lz button{width:36px}.ft{padding:0 16px}main{padding:1em 16px 1.5em}
.v,.v.ip{grid-template-columns:1.75em var(--w,6.5em) 3.25em minmax(0,1fr) 3.4em;gap:.1em .5em;padding:.6em 0}.v .w{font-size:1em}.v .m,.v.ip .m{grid-column:4;grid-row:1}.v .lk.sv{grid-column:5;grid-row:1}.v .ie{display:block;grid-column:2/-1;grid-row:2;font-size:.9375em}.v .ie>*{display:inline;font-size:1em}.v .ie>*+:not(:empty)::before{content:' '}
.g2{grid-template-columns:minmax(0,1fr)}.fm{padding:.25em .9em}.fm .r{grid-template-columns:6em minmax(0,1fr)}.fm .h{font-size:1.0625em}.q .os{grid-template-columns:minmax(0,1fr)}.hd{gap:1em}}
/* mở trong trang bài: trang bài đã có tên đề, A−, A+, toàn màn hình */
.in .lt,.in .lz,.in .lh.one>.lts{display:none}.in .lh{grid-template-columns:minmax(0,1fr);grid-template-rows:48px auto;padding-top:0;padding-bottom:0}.in .lh>.lts{grid-column:1;grid-row:1;height:48px}.in .lh>.lp{grid-row:2}.in .lh.one>.lp{grid-column:1;grid-row:1;height:48px;border:0}
@media print{.lh,.ft,.lk{display:none!important}}`;
  const ECSS = `[data-p]{outline:0;cursor:text;min-width:2em;min-height:1.6em}[data-p]:hover{background:#F6F1E3}[data-p]:focus{background:#fff;box-shadow:0 0 0 2px #1B1D22}[data-p]:empty::before{content:attr(data-ph);color:#6F6A5E;font-weight:400}.fm [data-p]:hover{background:#2A2D35}.fm [data-p]:focus{background:#16181D;box-shadow:0 0 0 2px #E5C16B}.fm [data-p]:empty::before{color:#9EA2AC}
[data-row].sel{background:#ECEAE4;box-shadow:0 0 0 8px #ECEAE4}.fm [data-row].sel{background:#2A2D35;box-shadow:0 0 0 8px #2A2D35;color:#fff}.tl{display:flex;flex-wrap:wrap;gap:0 1.25em;grid-column:1/-1!important;grid-row:auto!important}.tl .lk{min-height:36px;display:inline-block!important}.q .o{cursor:default}.q .o>button{width:32px;height:32px;margin:-4px 0;font-weight:700}.q .o>button:hover{text-decoration:underline}.pk{display:flex;gap:1.75em;margin-top:.5em}@media(max-width:800px){.v .ie{display:grid;gap:.1em}.v .ie>*{display:block}}`;

  let D = null, now = 0, O = {}, root = null, fs = 0, sel = null, was = ''; const hid = new Set(), seen = new Set(), pick = {}, kept = new Set();
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* bị chặn */ } } }, tell = m => { if (O.id) parent.postMessage({ gbxem: O.id, ...m }, '*'); };
  /* một ô chữ: học sinh thấy chữ, lúc soạn thì gõ được */
  const box = (tag, cls, h, path, ph) => O.edit ? `<${tag} class="${cls}" contenteditable="true" spellcheck="false" role="textbox" aria-label="${esc(ph)}" data-ph="${esc(ph)}" data-p="${esc(JSON.stringify(path))}"${path[0] === 't' || path[0] === 'r' ? '' : ' data-fm="' + (/^[usl]$/.test(path[0]) || path[0] === 'b' && path[2] === 'h' ? 2 : 0) + '"'}>${h}</${tag}>` : `<${tag} class="${cls}">${h}</${tag}>`;
  const imgs = x => list(x.pic).map(z => Array.isArray(z) ? z : [z.src, z.w, z.h]).filter(z => /^https?:\/\/[^"'<>\s]+$/.test(z[0])).map(z => `<img src="${esc(z[0])}" alt=""${+z[1] ? ` style="width:${+z[1]}px"` : ''}>`).join('');
  const rowAt = (a, i) => O.edit ? ` data-row="${a},${i}"` : '', more = (a, t) => O.edit ? `<button type="button" class="lk" data-op="add" data-a="${a}">${t}</button>` : '';
  const VOC = { voc: 'Từ vựng', gr: 'Tên điểm ngữ pháp', ph: 'Phát âm, bấm để đặt tên', nt: 'Tên mục' };
  /* mỗi mục một trang; mục Từ vựng có đặt số từ thì chia tiếp thành nhiều trang */
  const nameOf = (s, P) => s.t || { voc: O.edit ? '' : 'Từ vựng', ph: 'Phát âm', nt: aim(s, P) }[s.k] || (O.edit ? 'Chưa đặt tên' : P.t), pagesOf = P => list(P && P.ly).flatMap((s, si) => { const N = list(s.r).length, t = nameOf(s, P); if (!s.n || N <= s.n) return [{ si, k: s.k, c: SK[aim(s, P)], t, a: 0, b: Infinity }]; return Array.from({ length: Math.ceil(N / s.n) }, (_, i) => { const a = i * s.n, b = Math.min(N, a + s.n); return { si, k: s.k, t: t + ' ' + (a + 1) + '–' + b, a, b: b === N ? Infinity : b }; }); }), pg = {};
  const pageAt = P => { const L = pagesOf(P); return pg[P.i] = Math.max(0, Math.min(pg[P.i] || 0, L.length - 1)); };
  /* mục Khác: dòng đậm cả hàng là tiêu đề; từ hai tiêu đề trở lên, không có bảng hay hình thì mỗi tiêu đề một cột như mẫu Phát âm, chữ dài thì bớt cột */
  function blocks(s, one) {
    const G = [[]]; s.b.forEach((x, i) => { const kh = !x.tb && isBar(x.h); if (kh) G.push([]); G[G.length - 1].push([x, i, kh]); }); const [lead, ...R] = G, put = L => L.map(z => one(...z)).join(''), long = Math.max(0, ...R.map(L => L.reduce((n, [x]) => n + text(x.h).length, 0)));
    const n = R.length < 2 || R.flat().some(([x]) => x.tb || imgs(x)) || long > 900 ? 1 : long > 400 || R.length === 4 ? 2 : Math.min(3, R.length); return put(lead) + (n < 2 ? R.map(put).join('') : `<div class="ng" style="--n:${n}">${R.map(L => `<div>${put(L)}</div>`).join('')}</div>`);
  }
  const whole = h => O.edit ? h : h.replace(/\/[^/\s<>]{1,14}\//g, '<span style="white-space:nowrap">$&</span>'); /* /θ/ không bị ngắt đôi giữa hàng */
  function secHtml(s, si, P, a0, b0) {
    const id = P.i + '.' + si, E = O.edit, hide = hid.has(id), sv = O.save && list(s.r).length;
    const sk = aim(s, P); let out = `<section class="k-${s.k}${sk ? ' c-' + SK[sk] : ''}" data-s="${si}"><div class="hd">${box('h2', '', esc(s.t || (E ? '' : nameOf(s, P))), ['t'], sk ? sk + ', bấm để đặt tên' : VOC[s.k])}${s.k === 'voc' && !E ? `<button type="button" class="lk" data-do="hide" data-id="${id}" aria-pressed="${hide}">${hide ? 'Hiện nghĩa' : 'Ẩn nghĩa'}</button>${sv ? s.r.every(x => kept.has(x.w)) ? '<span class="lk ok">Đã lưu hết</span>' : `<button type="button" class="lk" data-do="all" data-s="${si}">Lưu hết vào sổ</button>` : ''}` : ''}${E ? (s.k === 'voc' && s.r.length > SIZES[0] ? `<span class="pn">Mỗi trang:</span>${[0, ...SIZES].map(n => `<button type="button" class="lk" data-op="n" data-v="${n}" aria-pressed="${(s.n || 0) === n}">${n || 'Tất cả'}</button>`).join('')}` : '') + (si && s.k !== 'gr' && P.ly[si - 1].k === s.k ? '<button type="button" class="lk" data-op="join">Gộp vào mục trước</button>' : '') : ''}</div>`;
    if (s.k === 'voc') {
      const ip = E || s.r.some(x => x.i), ne = !E && !s.r.some(x => x.e); out += s.r.map((x, i) => { if (i < a0 || i >= b0) return ''; const w = spoken(x.w), cv = hide && !seen.has(id + '.' + i); return `<div class="v${ip ? ' ip' : ''}${ne ? ' ne' : ''}"${rowAt('r', i)}>${w ? `<button type="button" class="s" data-do="say" data-w="${esc(w)}" data-u="${esc(x.a || '')}" aria-label="Nghe ${esc(w)}">${SPK}</button>` : '<span class="s"></span>'}${box('div', 'w', esc(x.w), ['r', i, 'w'], 'Từ')}${box('div', 'p', esc(x.p), ['r', i, 'p'], 'Loại')}${cv ? `<div class="m"><button type="button" class="lk" data-do="see" data-id="${id}.${i}" aria-label="Xem nghĩa của ${esc(x.w)}">Xem</button></div>` : box('div', 'm', esc(x.m), ['r', i, 'm'], 'Nghĩa')}<div class="ie">${ip ? box('div', 'i', esc(x.i), ['r', i, 'i'], 'Phiên âm') : ''}${box('div', 'e', lit(x.w, x.e), ['r', i, 'e'], 'Ví dụ')}</div>${E ? '' : !sv ? '<span></span>' : kept.has(x.w) ? '<span class="lk sv ok">Đã lưu</span>' : `<button type="button" class="lk sv" data-do="keep" data-s="${si}" data-i="${i}" aria-label="Lưu ${esc(x.w)} vào sổ từ vựng">Lưu</button>`}</div>`; }).join('') + (s.r.length ? '' : more('r', 'Thêm từ'));
    } else if (s.k === 'gr') {
      if (E || s.f.length) out += `<div class="fm">${s.f.map((x, i) => `<div class="r"${rowAt('f', i)}>${E || text(x.l) ? box('div', 'l', x.l, ['f', i, 'l'], 'Tên dạng') : ''}${box('div', 'h' + (E || text(x.l) ? '' : ' one'), x.h, ['f', i, 'h'], 'Gõ công thức')}</div>`).join('')}${s.f.length ? '' : `<div class="r" style="color:#fff">${more('f', 'Thêm công thức')}</div>`}</div>`;
      const col = (t, h, c) => h ? `<h3 class="${c || ''}">${t}</h3>${h}` : '', tx = k => E || s[k] ? box('div', 'tx', s[k], [k], k === 'u' ? 'Gõ cách dùng, để trống thì học sinh không thấy ô này' : 'Gõ dấu hiệu, để trống thì học sinh không thấy ô này') : '';
      const xs = s.x.map((x, i) => { const k = id + '.x' + i; return `<div class="x"${rowAt('x', i)}>${box('div', 'en', x.h, ['x', i, 'h'], 'Gõ ví dụ, chữ đậm hiện màu vàng')}${imgs(x)}${E || x.v && seen.has(k) ? box('div', 'vi', x.v, ['x', i, 'v'], 'Gõ nghĩa tiếng Việt') : x.v ? `<button type="button" class="lk" data-do="see" data-id="${k}">Xem nghĩa</button>` : ''}</div>`; }).join('') + (E && !s.x.length ? more('x', 'Thêm ví dụ') : '');
      const es = s.e.map((x, i) => `<div class="x"${rowAt('e', i)}>${E || text(x.a) ? box('div', 'no', x.a, ['e', i, 'a'], 'Câu sai') : ''}${E || text(x.b) ? box('div', 'ok', x.b, ['e', i, 'b'], 'Câu đúng') : ''}</div>`).join('') + (E && !s.e.length ? more('e', 'Thêm lỗi hay gặp') : '');
      const a = col('Cách dùng', tx('u')) + col('Dấu hiệu', tx('s'), 'h-s'), b = col('Ví dụ', xs, 'h-x') + col('Lỗi hay gặp', es, 'h-e'); if (a || b) out += `<div class="g2${a && b ? '' : ' o'}">${a ? `<div>${a}</div>` : ''}${b ? `<div>${b}</div>` : ''}</div>`;
    } else if (s.k === 'ph') {
      const any = k => E || s.a.some(x => x[k]), rows = 2 + any('d') + any('c') + (E ? 1 : 0), lab = (x, i, k, t, ph) => !any(k) ? '' : x[k] || E ? `<div class="dc ${k}"><b>${t}</b>${box('div', '', whole(x[k]), ['a', i, k], ph)}</div>` : '<div></div>';
      out += `<div class="ph" style="--n:${s.a.length === 4 ? 2 : Math.min(3, s.a.length) || 1};--r:${rows}">${s.a.map((x, i) => `<div class="a"${rowAt('a', i)}>${box('div', 'ky', esc(x.h), ['a', i, 'h'], '/âm/')}${lab(x, i, 'd', 'Dấu hiệu', 'Gõ dấu hiệu nhận biết')}${lab(x, i, 'c', 'Cách đọc', 'Gõ cách đọc')}<div class="ws">${x.w.map((w, j) => { const t = spoken(text(w.w)); return `<div class="wd"${rowAt('a', i + ',w,' + j)}>${t ? `<button type="button" class="s" data-do="say" data-w="${esc(t)}" data-u="${esc(w.a || '')}" aria-label="Nghe ${esc(t)}">${SPK}</button>` : '<span class="s"></span>'}${box('div', 'w', w.w, ['a', i, 'w', j, 'w'], 'Gõ từ')}${box('div', 'i', esc(w.i), ['a', i, 'w', j, 'i'], 'Phiên âm')}</div>`; }).join('')}${E && !x.w.length ? `<button type="button" class="lk" data-op="w+" data-a="a" data-i="${i}">Thêm từ</button>` : ''}</div></div>`).join('')}</div>${s.a.length ? '' : more('a', 'Thêm âm')}`;
      if (E || s.l) out += `<h3 class="h-e">Lưu ý</h3>${box('div', 'tx', whole(s.l), ['l'], 'Gõ ngoại lệ, lỗi hay gặp, để trống thì học sinh không thấy ô này')}`;
    } else out += blocks(s, (x, i, kh) => {
      if (!x.tb) return `<div class="b${kh ? ' kh' : ''}"${rowAt('b', i)}>${text(x.h) || E ? box('div', '', x.h, ['b', i, 'h'], 'Gõ nội dung') : ''}${imgs(x)}</div>`;
      const W = Math.max(...x.tb.map(r => r.length)), wc = wordCol(x); return `<div class="tw${W > 3 ? ' w4' : ''}"${rowAt('b', i)}><table>${x.tb.map((r, y) => `<tr>${r.map((c, z) => { const t = x.th && !y ? 'th' : 'td', one = r.length === 1 && W > 1; return `<${t}${one ? ` class="f" colspan="${W}"` : ''}>${y && z === wc && !one && cellWord(c.h) ? `<button type="button" class="s" data-do="say" data-w="${esc(cellWord(c.h))}" data-u="${esc(c.a || '')}" aria-label="Nghe ${esc(cellWord(c.h))}">${SPK}</button>` : ''}${box('div', '', c.h, ['b', i, 'tb', y, z, 'h'], '…')}${imgs(c)}</${t}>`; }).join('')}</tr>`).join('')}</table></div>`;
    }) + (s.b.length ? '' : more('b', 'Thêm đoạn'));
    if (s.q.length && b0 === Infinity) out += `<h3 class="h-q">Kiểm nhanh</h3>` + s.q.map((q, i) => {
      const k = id + '.q' + i, c = pick[k], n = q.o.length; return `<div class="q"${rowAt('q', i)}><div class="st" style="display:flex;gap:.4em"><span>${i + 1}.</span>${box('div', 'sx', q.s, ['q', i, 's'], 'Gõ câu hỏi')}</div><div class="os" style="--n:${q.o.some(o => text(o).length > 90 / n) ? 1 : n}">${q.o.map((o, j) => E ? `<div class="o${q.r === j ? ' y' : ''}"><button type="button" data-op="right" data-v="${j}" aria-pressed="${q.r === j}" title="Chọn ${'ABCDE'[j]} làm đáp án đúng">${'ABCDE'[j]}</button>${box('span', '', o, ['q', i, 'o', j], 'Đáp án ' + 'ABCDE'[j])}</div>` : `<button type="button" class="o${c === j ? j === q.r ? ' y' : ' n' : ''}" data-do="pick" data-id="${k}" data-j="${j}" aria-pressed="${c === j}"><b>${'ABCDE'[j]}.</b><span>${o}</span></button>`).join('')}</div>${E ? box('div', 'sy', q.w, ['q', i, 'w'], 'Vì sao đúng, để trống được') : c == null ? '' : c === q.r ? `<div class="sy ok" role="status">Đúng.${q.w ? ' ' + q.w : ''}</div>` : '<div class="sy n" role="status">Chưa đúng, chọn lại.</div>'}</div>`;
    }).join('');
    return out + '</section>';
  }
  const cur = () => D.parts.find(z => z.i === now) || D.parts[0];
  function draw(keep) {
    const P = cur(), E = O.edit, y = scrollY; if (P) now = P.i;
    const tabs = D.parts.map(z => `<button type="button" role="tab" aria-selected="${z === P}" tabindex="${z === P ? 0 : -1}" data-do="tab" data-i="${z.i}">${esc(z.t)}</button>`).join(''), PS = P ? pagesOf(P) : [], n = P ? pageAt(P) : 0, G = PS[n], ALL = D.parts.flatMap(z => (pagesOf(z).length ? pagesOf(z) : [{ t: z.t }]).map((x, k) => ({ i: z.i, k, t: z === P ? x.t : z.t }))), here = ALL.findIndex(x => P && x.i === P.i && x.k === n), step = (z, l) => z ? `<button type="button" class="lk" data-do="page" data-i="${z.i}" data-k="${z.k}">${l ? '‹ ' : ''}${esc(z.t)}${l ? '' : ' ›'}</button>` : '<span></span>', go = P && O.go && O.go(P);
    const body = !P ? '<p class="none">Chưa có lý thuyết.</p>' : (G ? secHtml(P.ly[G.si], G.si, P, G.a, G.b) : '') || (E ? `<p class="none" style="padding-bottom:0">Phần này chưa có lý thuyết, học sinh không thấy tab này. Chọn mẫu để soạn:</p><div class="pk">${KINDS.map(([k, t]) => `<button type="button" class="lk" data-new="${k}">${t}</button>`).join('')}</div>` : '<p class="none">Phần này chưa có lý thuyết.</p>');
    const had = !!root.firstChild; if (!had) root.innerHTML = `<header class="lh"><div class="lt"><h1>${esc(D.title)}</h1><small>Lý thuyết</small></div><div class="lts" role="tablist" aria-label="Các phần"></div><nav class="lp" aria-label="Các mục"></nav><div class="lz"><button type="button" data-do="fs" data-v="-1" aria-label="Chữ nhỏ hơn">A−</button><button type="button" data-do="fs" data-v="1" aria-label="Chữ to hơn">A+</button><button type="button" class="full" data-do="full" aria-label="Toàn màn hình"${document.fullscreenEnabled ? '' : ' hidden'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button></div></header><main></main><footer class="ft"></footer>`;
    const nav = root.querySelector('.lts'); nav.innerHTML = tabs; nav.hidden = D.parts.length < 2; root.querySelector('.lh').classList.toggle('one', nav.hidden); root.querySelector('main').innerHTML = body;
    const sub = root.querySelector('.lp'), sx = sub.scrollLeft; sub.hidden = PS.length < 2; sub.innerHTML = PS.map((x, k) => `<button type="button" class="p-${x.k}${x.c ? ' c-' + x.c : ''}" data-do="page" data-i="${P.i}" data-k="${k}"${k === n ? ' aria-current="page"' : ''}>${esc(x.t)}</button>`).join(''); sub.scrollLeft = sx; { const c = sub.querySelector('[aria-current]'); if (c && sub.scrollWidth > sub.clientWidth) sub.scrollLeft = c.offsetLeft - sub.offsetLeft - (sub.clientWidth - c.offsetWidth) / 2; }
    if (E && P) { const w = now + '.' + (G ? G.si : 0); if (w !== was) { was = w; tell({ act: 'ly', op: 'sec', p: now, s: G ? G.si : 0 }); } }
    root.querySelector('.ft').innerHTML = step(ALL[here - 1], 1) + (go ? O.id ? '<button type="button" class="lk" data-do="back">Luyện tập ›</button>' : `<a class="lk" href="${esc(go)}">Luyện tập ›</a>` : '<span></span>') + step(ALL[here + 1]);
    /* cột từ và cột nghĩa rộng theo ô dài nhất trong bảng, có mức tối đa, nên mọi hàng thẳng cột */
    root.querySelectorAll('section').forEach(z => { const V = z.querySelectorAll('.v'), em = V.length && parseFloat(getComputedStyle(V[0]).fontSize), ph = innerWidth <= 800, w = (c, lo, hi) => { let m = 0; const r = document.createRange(); z.querySelectorAll('.v>.' + c).forEach(e => { e.style.whiteSpace = 'nowrap'; r.selectNodeContents(e); m = Math.max(m, r.getBoundingClientRect().width / (O.zoom || 1)); e.style.whiteSpace = ''; }); return Math.min(hi, Math.max(lo, Math.ceil(m * 10 / em) / 10 + .3)) + 'em'; }; if (!V.length) return; z.style.setProperty('--w', w('w', ph ? 5 : 9.4, ph ? 9 : 16)); if (!ph) z.style.setProperty('--m', w('m', 8, 15)); });
    const t = nav.querySelector('[aria-selected=true]'); if (t && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = t.offsetLeft - nav.offsetLeft - (nav.clientWidth - t.offsetWidth) / 2; scrollTo(0, keep ? y : 0); sel = null;
  }
  const size = v => { fs = Math.min(30, Math.max(14, v)); document.documentElement.style.setProperty('--fs', fs + 'px'); };
  function rowTools(r) {
    if (sel === r) return; if (sel) { sel.classList.remove('sel'); const t = sel.querySelector(':scope>.tl'); if (t) t.remove(); } sel = r; if (!r) return; const [a, i, sub, j] = r.dataset.row.split(','), A = list(cur().ly[+r.closest('section').dataset.s][a]), n = A.length, T = document.createElement('div'), tb = r.classList.contains('tw'); T.className = 'tl';
    const L = sub ? [['w+', 'Thêm từ'], ['bold', 'Tô chữ'], ['w-', 'Xóa'], ...(+j ? [['wup', 'Lên']] : []), ...(+j < list(A[i].w).length - 1 ? [['wdown', 'Xuống']] : [])] : [['add', { r: 'Thêm từ', f: 'Thêm công thức', x: 'Thêm ví dụ', e: 'Thêm lỗi', b: 'Thêm đoạn', a: 'Thêm âm', q: 'Thêm câu' }[a]], ...(a === 'q' ? [['opt+', 'Thêm lựa chọn'], ['opt-', 'Bớt lựa chọn']] : []), ...(a === 'a' ? [['w+', 'Thêm từ']] : []), ...(a === 'b' ? [...(tb ? [] : [['head', 'Tiêu đề']]), ['table', 'Thêm bảng']] : []), ...(tb ? [['row+', 'Thêm hàng'], ['row-', 'Xóa hàng'], ['col+', 'Thêm cột'], ['col-', 'Xóa cột']] : []), ...(/[xb]/.test(a) && !tb ? [['pic', 'Hình'], ['bold', 'Đậm']] : []), ...(+i && /[rba]/.test(a) ? [['cut', 'Tách từ đây']] : []), ['del', tb ? 'Xóa bảng' : 'Xóa'], ...(+i ? [['up', 'Lên']] : []), ...(+i < n - 1 ? [['down', 'Xuống']] : [])];
    T.innerHTML = L.map(([k, t]) => `<button type="button" class="lk" data-op="${k}">${t}</button>`).join(''); r.append(T); r.classList.add('sel');
  }
  const caret = (s, path) => { const e = [...root.querySelectorAll(`section[data-s="${s}"] [data-p]`)].find(z => JSON.stringify(JSON.parse(z.dataset.p)).startsWith(JSON.stringify(path).slice(0, -1))); if (!e) return; e.focus({ preventScroll: true }); const g = getSelection(); g.selectAllChildren(e); g.collapseToEnd(); e.scrollIntoView({ block: 'nearest' }); };
  async function keep(s, L) {
    const btns = root.querySelectorAll('[data-do=keep],[data-do=all]'); btns.forEach(b => { b.disabled = true; }); let bad = 0;
    for (const x of L) if (!kept.has(x.w)) try { await O.save(x); kept.add(x.w); } catch (e) { bad++; }
    if (O.memo) store.set(O.memo, JSON.stringify([...kept].slice(-600))); draw(1); if (bad) { const b = root.querySelector('.hd [data-do=all]'); if (b) b.textContent = 'Chưa lưu được, thử lại'; }
  }
  /* chữ mang âm trong từ ví dụ: ô này vốn đã đậm nên lệnh Đậm của trình duyệt không dùng được, tự bọc <b>; bôi chữ đang tô thì bỏ tô */
  function hue() {
    const g = getSelection(), n = g.rangeCount && g.anchorNode, f = n && (n.nodeType === 1 ? n : n.parentNode).closest('.wd [data-p].w'); if (!f) return false; if (g.isCollapsed || !f.contains(g.focusNode)) return true;
    const r = g.getRangeAt(0), z = document.createRange(), t = f.textContent; z.selectNodeContents(f); z.setEnd(r.startContainer, r.startOffset); const a = z.toString().length, b = a + r.toString().length, old = f.querySelector('b'), off = old && old.textContent === t.slice(a, b);
    f.innerHTML = off ? esc(t) : esc(t.slice(0, a)) + '<b>' + esc(t.slice(a, b)) + '</b>' + esc(t.slice(b)); f.dispatchEvent(new Event('input', { bubbles: true })); return true;
  }
  function wire() {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-do],[data-op],[data-new]'); if (!b) return; const d = b.dataset, P = cur(), k = d.do;
      if (d.new) { tell({ act: 'ly', op: 'new', p: now, s: -1, v: d.new }); return; }
      if (d.op) { const S = b.closest('section'), r = b.closest('[data-row]'); if (!S) return; if (d.op === 'bold') { if (!hue()) document.execCommand('bold'); return; } const [a, i, sub, j] = r && !d.a ? r.dataset.row.split(',') : [d.a, d.i == null ? null : d.i], c = sub ? [sub, +j] : r && r.classList.contains('tw') && lastCell && r.contains(lastCell) ? JSON.parse(lastCell.dataset.p).slice(2, 5) : []; tell({ act: 'ly', op: d.op, p: now, s: +S.dataset.s, path: [a, i == null ? null : +i, ...c], ...(d.v ? { v: +d.v } : {}) }); return; }
      if (k === 'back') tell({ lyback: 1 }); else if (k === 'tab') { const was = document.activeElement, tabbed = b.getAttribute('role') === 'tab'; go(+d.i, 1); if (tabbed && was === b) { const t = root.querySelector('[role=tab][aria-selected=true]'); if (t) t.focus(); } }
      else if (k === 'page') { const foot = b.closest('.ft'); pg[+d.i] = +d.k; go(+d.i, +d.i !== now); const t = root.querySelector(foot ? 'main' : '.lp [aria-current]'); if (t && !foot) t.focus({ preventScroll: true }); }
      else if (k === 'hide') { if (!hid.delete(d.id)) { hid.add(d.id); [...seen].forEach(x => { if (x.startsWith(d.id + '.') && !/x\d+$/.test(x)) seen.delete(x); }); } draw(1); } else if (k === 'see') { seen.add(d.id); draw(1); }
      else if (k === 'pick') { pick[d.id] = +d.j; draw(1); const n = root.querySelector(`[data-id="${d.id}"][data-j="${d.j}"]`); if (n) n.focus({ preventScroll: true }); }
      else if (k === 'say') { if (O.say) O.say(d.w, d.u, b); else tell({ act: 'say', v: d.w }); } else if (k === 'keep') keep(0, [P.ly[+d.s].r[+d.i]]); else if (k === 'all') keep(0, P.ly[+d.s].r);
      else if (k === 'fs') { size(fs + 2 * d.v); store.set('gb_ly_fs', fs); draw(1); } else if (k === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
    });
    root.addEventListener('keydown', e => { const t = e.target.closest('[role=tab]'); if (t && /^Arrow(Left|Right)$/.test(e.key)) { const i = D.parts.indexOf(cur()) + (e.key === 'ArrowRight' ? 1 : -1); if (D.parts[i]) { go(D.parts[i].i, 1); root.querySelector('[role=tab][aria-selected=true]').focus(); } } });
    let W = innerWidth; addEventListener('resize', () => { if (innerWidth !== W) { W = innerWidth; if (!O.edit) draw(1); } });
    if (O.id) { addEventListener('message', e => { const m = e.data; if (e.source !== parent || !m) return; if (Number.isInteger(m.go) && m.go !== now) go(m.go); if (m.lesson) take(m.lesson); }); }
    if (!O.edit) return; let lastCell = null;
    root.addEventListener('mousedown', e => { if (e.target.closest('.tl')) e.preventDefault(); });
    const at = e => { const r = e.target.closest('[data-row]'), S = e.target.closest('section'), f = e.target.closest('[data-p]'); if (e.target.closest('.tl')) return; if (f && f.closest('.tw')) lastCell = f; if (r || f) rowTools(r); if (S && now + '.' + S.dataset.s !== was) { was = now + '.' + S.dataset.s; tell({ act: 'ly', op: 'sec', p: now, s: +S.dataset.s }); } };
    root.addEventListener('focusin', at); root.addEventListener('pointerdown', at);
    const pathOf = f => ({ p: now, s: +f.closest('section').dataset.s, path: JSON.parse(f.dataset.p) });
    root.addEventListener('input', e => { const f = e.target.closest('[data-p]'); if (!f) return; if (!f.textContent.trim() && !f.querySelector('br + *')) f.innerHTML = ''; tell({ act: 'ly', op: 'text', ...pathOf(f), v: f.innerHTML }); });
    root.addEventListener('drop', e => e.preventDefault());
    root.addEventListener('paste', e => {
      const f = e.target.closest('[data-p]'), files = [...e.clipboardData.files], t = e.clipboardData.getData('text/plain'); e.preventDefault(); if (!f) return; const m = pathOf(f);
      if (files.length && !t.trim()) { tell({ act: 'ly', op: 'files', ...m, files }); return; } if (m.path[0] === 'r' && /\n/.test(t.trim())) { tell({ act: 'ly', op: 'many', p: m.p, s: m.s, path: m.path.slice(0, 2), v: t.trim() }); return; }
      if (m.path[0] === 'a' && m.path[2] === 'w' && m.path[4] === 'w' && (/\n/.test(t.trim()) || /[,;/]/.test(t))) { tell({ act: 'ly', op: 'wmany', p: m.p, s: m.s, path: m.path.slice(0, 4), v: t.trim() }); return; }
      if (/^[usl]$/.test(m.path[0]) || m.path[0] === 'a' && /^[dc]$/.test(m.path[2])) t.trim().split(/\r?\n/).forEach((z, i) => { if (i) document.execCommand('insertLineBreak'); document.execCommand('insertText', false, z); }); else document.execCommand('insertText', false, t.replace(/\s*\n\s*/g, ' '));
    });
    root.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && /^b$/i.test(e.key) && hue()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    if (window.GBExamFmt) window.GBExamFmt.keys(root); /* phím tắt kiểu Word, chỉ lúc soạn */
    root.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && /^s$/i.test(e.key)) { e.preventDefault(); return; }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && /^[zy]$/i.test(e.key)) { e.preventDefault(); tell({ act: 'undo', v: e.shiftKey || /y/i.test(e.key) ? 1 : -1 }); return; }
      const f = e.target.closest('[data-p]'); if (!f || e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const m = pathOf(f), a = m.path[0]; if (/^[usl]$/.test(a) || m.path[2] === 'tb' || a === 'a' && /^[dc]$/.test(m.path[2])) document.execCommand('insertLineBreak'); else if (a === 'a') { if (m.path[2] === 'w') tell({ act: 'ly', op: 'w+', p: m.p, s: m.s, path: m.path.slice(0, 4) }); } else if (a !== 't' && a !== 'q') tell({ act: 'ly', op: 'add', p: m.p, s: m.s, path: m.path.slice(0, 2) });
    });
  }
  function go(i, moved) { if (!D.parts.some(z => z.i === i)) return; now = i; draw(); if (moved) tell({ moved: true, at: { v: 'p', y: [0, 0], part: i } }); if (O.url) O.url(i); }
  /* màn hình soạn gửi nháp mới: vẽ lại tại chỗ, giữ chỗ đang cuộn */
  function take(m) { const same = D && m.part === now; D = { title: D.title, parts: m.parts }; if (Number.isInteger(m.part)) now = m.part; const P = cur(), z = m.at; let turn = false; if (z && P) { const L = pagesOf(P), i = L.findIndex(x => x.si === z.s && (z.path[0] !== 'r' || z.path[1] == null || z.path[1] >= x.a && z.path[1] < x.b)); if (i >= 0) { turn = pg[P.i] !== i; pg[P.i] = i; } was = now + '.' + z.s; } draw(same && !turn); if (m.at && m.at.path && m.at.path.length) caret(m.at.s, m.at.path); }
  /* d: { title, parts }; o: { part, edit, id (khung soạn), go(phần) -> link Luyện tập, inside: đang mở trong trang bài, save(từ) -> lưu sổ, memo khóa nhớ từ đã lưu, say(từ, link, nút), url(i) } */
  function show(d, o) {
    D = d; O = o || {}; now = Number.isInteger(O.part) ? O.part : 0; if (O.memo) try { JSON.parse(store.get(O.memo) || '[]').forEach(w => kept.add(w)); } catch (e) { /* hỏng thì coi như chưa lưu */ }
    const st = document.createElement('style'); st.textContent = CSS + (O.edit ? ECSS : ''); document.head.append(st); document.title = d.title + ' · Lý thuyết'; document.body.replaceChildren(); document.body.classList.toggle('in', !!O.inside); root = document.body; size(+store.get('gb_ly_fs') || (innerWidth >= 1800 ? 22 : innerWidth >= 1600 ? 20 : 16)); wire(); draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!O.edit) draw(1); }); tell({ ready: 1 });
  }
  return { lit, KINDS, SK: Object.keys(SK), aim, blank, clean, pack, packDoc, home, nameAt, words, voice, spoken, apply, from, many, make, lines, okQ, text, show };
})();
