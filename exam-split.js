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
    if (X.tagOf({ t }) || t.length > 80 || /[?]|_{2,}|…/.test(t) || /^\s*[A-D]\s*[.)].*\s[B-D]\s*[.)]/.test(t)) return null; const b = t.replace(BARE, '').trim(), hit = WORDS.filter(w => w[1].test(b)).map(w => w[0]);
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
  /* dòng Template "Dạng bài: Trắc nghiệm 1 đáp án" mở một phần mới, không phải đầu phần đáp án */
  const isKey = t => !X.tagOf({ t }) && t.length < 90 && K.KEYTOP.test(t) && !/có đáp án|kèm đáp án|không|chọn|choose/i.test(t) && !/^\s*(?:\d+|[A-D])\s*[.)]/.test(t) && !/đáp án\s*(?:đúng)?\s*:?\s*[A-D]\b/i.test(t);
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
  /* ---- bài trắc nghiệm trộn từ vựng và ngữ pháp: nhìn 4 đáp án của từng câu. 'v' từ vựng, 'g' ngữ pháp, '' không chắc ---- */
  const set = s => new Set(s.split(' '));
  const PREP = set('in on at to for of from with by about into onto over under between among during since until till within without through across along around behind beside besides near off out up down after before against towards toward above below beyond than as like away back forward'), AUX = set("am is are was were be been being do does did done have has had having will would shall should can could may might must ought need used dare won't wouldn't shan't shouldn't can't cannot couldn't mightn't mustn't needn't don't doesn't didn't isn't aren't wasn't weren't haven't hasn't hadn't ain't not never better rather");
  const FN = new Set([...PREP, ...AUX, ...set("a an the this that these those some any no none every each either neither both all much many few little less least more most several enough lot lots plenty deal number amount i you he she it we they me him her us them my your his its our their mine yours hers ours theirs myself yourself himself herself itself ourselves themselves one ones other others another who whom whose which what when where why how whoever whatever whichever whenever wherever however and but or so nor yet if unless because although though even while whereas whether despite spite therefore moreover furthermore nevertheless nonetheless otherwise thus hence instead consequently addition result due owing thanks case order provided providing long soon only just already still ever ago too very quite such same different there here then now let let's not-only also who's whom's it's he's she's that's i'm you're they're we're i've ø x someone somebody something anyone anybody anything everyone everybody everything nobody nothing")]);
  const IRR = {}; 'go goes went gone going|see saw seen seeing|take took taken taking|make made making|give gave given giving|come came coming|get got gotten getting|write wrote written writing|know knew known|think thought|buy bought|bring brought|teach taught|catch caught|find found|leave left leaving|lose lost losing|meet met|pay paid|say said|sell sold|send sent|spend spent|build built|speak spoke spoken|break broke broken breaking|choose chose chosen choosing|drive drove driven driving|eat ate eaten|fall fell fallen|fly flew flown flies|forget forgot forgotten|grow grew grown|hear heard|hold held|keep kept|feel felt|lead led|learn learnt|lie lay lain lying|mean meant|ride rode ridden riding|ring rang rung|rise rose risen rising|run ran running|sing sang sung|sit sat sitting|sleep slept|stand stood|steal stole stolen|swim swam swum swimming|tell told|throw threw thrown|understand understood|wake woke woken waking|wear wore worn|win won winning|begin began begun beginning|draw drew drawn|drink drank drunk|good better best well|bad worse worst badly|far farther further farthest furthest|hide hid hidden hiding|shake shook shaken|show shown|blow blew blown|bite bit bitten|become became becoming|tear tore torn|cut cutting|put putting|set setting|die died dying'.split('|').forEach(l => { const w = l.split(' '); w.forEach(x => { IRR[x] = w[0]; }); });
  const DERI = /(?:[ts]ion|ations?|ment|ness|ity|ities|ance|ence|ancy|ency|ship|hood|ism|ist|ists|ful|less|ous|ive|able|ible|ical|ic|al|ial|ally|ly|ize|ise|ized|ify|age|ure|dom|ant|ent|y)s?$/, base = w => IRR[w] || w.replace(/'s?$/, '').replace(/ies$|ied$|ying$/, 'y').replace(/([^aeiou])\1(?:ing|ed|er|est)$/, '$1').replace(/(?:ing|ed|es|s)$/, '').replace(/e$/, '');
  const kin = (a, b) => { const x = base(a), y = base(b); if (x === y) return true; const n = Math.min(x.length, y.length); let i = 0; while (i < n && x[i] === y[i]) i++; if (n < 3) return i === n && n > 1; return i >= Math.max(3, Math.ceil(n * 0.7)); };
  function sideOf(q) {
    const O = q.opts.map(o => (plain(o).toLowerCase().replace(/[‘’`]/g, "'").replace(/\bgoing to\b/g, 'will to').match(/[a-zø]+(?:'[a-z]+)?/g) || [])).filter((o, i) => o.length || /^\W*(?:ø|x|no article)?\W*$/i.test(plain(q.opts[i]))); if (O.length < 3 || O.filter(o => o.length).length < 3) return '';
    const L = O.filter(o => o.length), C = L.map(o => o.filter(w => !FN.has(w))), bare = C.filter(c => !c.length).length, most = Math.ceil(L.length * 0.75);
    if (bare === L.length) return 'g'; if (bare) return bare >= most ? 'g' : '';
    const same = f => L.every(f), one = C[0][0];
    if (same((o, i) => o.length > 1 && C[i].length === 1 && o[0] === L[0][0] && !FN.has(o[0]) && o.slice(1).every(w => PREP.has(w)))) return 'v'; /* look after, look for: cụm động từ */
    if (new Set(L.map(o => [...o].sort().join(' '))).size === 1) return 'g'; /* cùng chữ, khác thứ tự */
    const near = C.filter(c => c.length === C[0].length && c.every((w, j) => kin(w, C[0][j]))).length;
    if (near === L.length || (near >= most && C[0].length === 1)) {
      const ws = C.map(c => c[c.length - 1]), cmp = L.some(o => o.some(w => /^(?:more|most|than)$/.test(w))) || ws.some(w => /est$/.test(w) && ws.some(z => z !== w && kin(z, w) && /er$/.test(z))); if (cmp) return near === L.length ? 'g' : '';
      const der = new Set(ws.filter(w => DERI.test(w) && !IRR[w]).map(w => DERI.exec(w)[0])), all = ws.every(w => base(w) === base(ws[0])); const verb = ws.filter(w => !DERI.test(w) || IRR[w]).length; return all ? 'g' : near < L.length ? (der.size ? 'v' : '') : !der.size ? 'g' : verb >= most && ws.some(w => /ing$/.test(w)) && ws.some(w => /ed$/.test(w)) ? '' : 'v'; /* concentrate, -ed, -ing kèm một danh từ: vừa dạng vừa nghĩa */
    }
    if (near > 1) return ''; const long = Math.max(...L.map(o => o.length)); if (long > 3) { const s = new Set(L[0]); return L.length > 2 && L.slice(1).every(o => o.filter(w => s.has(w)).length >= o.length * 0.6) ? 'g' : ''; }
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) if (C[i].length === C[j].length && C[i].every((w, k) => kin(w, C[j][k]) && w.length > 3)) return ''; /* hai cặp cùng gốc: vừa nghĩa vừa dạng */
    return one ? 'v' : '';
  }
  /* bài nào tách được: trắc nghiệm rời, không bài đọc, đề mục không ghi rõ một bên, hai bên đều có từ 2 câu (bài dài thì từ một phần mười) */
  const ONLY = /closest|opposite|synonym|antonym|similar|pronounc|pronunciation|stress|sound|underlined|odd one|mistake|error|correction|response|reply|exchange|conversation|dialogue|đồng nghĩa|trái nghĩa|phát âm|trọng âm|lỗi sai|gạch chân/i;
  function mixed(P) {
    if (P.qs.length < 4 || P.paras.length || P.pic || P.img || !/^(?:|Từ vựng|Ngữ pháp|Trắc nghiệm)$/.test(P.kind) || ONLY.test(plain(P.lead)) || P.qs.some(q => q.opts.length < 3)) return null;
    const s = P.qs.map(sideOf), n = x => s.filter(y => y === x).length, v = n('v'), g = n('g'); return Math.min(v, g) >= Math.max(2, P.qs.length * 0.1) ? s : null;
  }
  /* một khối thành hai, câu không chắc theo bên nhiều hơn và có tên trong ask để Bảo chọn; twin là khối bên kia */
  function halve(b) {
    const s = mixed(b.part); if (!s) return [b]; const big = s.filter(x => x === 'v').length > s.filter(x => x === 'g').length ? 'v' : 'g', P = b.part, ord = [...P.qs];
    const L = [['v', 'Từ vựng'], ['g', 'Ngữ pháp']].map(([k, name]) => ({ ...b, sec: name, k: name, ord, ask: ord.filter((q, i) => !s[i] && big === k), part: { ...P, kind: name, qs: ord.filter((q, i) => (s[i] || big) === k) } })); L[0].twin = L[1]; L[1].twin = L[0]; return L;
  }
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
        blocks.push({ u: at.u ? 'Unit ' + pad(at.u) : '', sec, k: some ? k : '', part: P, own: at.sc });
      });
    });
    /* file GV chép bài hai lần, lần đầu để trống, lần sau có đáp án: chỉ giữ lần có đáp án */
    if (gv) for (let i = blocks.length - 2; i >= 0; i--) { const a = blocks[i].part, b = blocks[i + 1].part, n = P => P.qs.filter(q => q.key || q.ans).length, one = P => K.norm(P.qs[0].stem).split(' ')[0]; if (a.qs.length > 2 && Math.abs(a.qs.length - b.qs.length) < 2 && K.norm(a.lead) === K.norm(b.lead) && !n(a) && n(b) > b.qs.length * 0.6 && one(a) === one(b)) blocks.splice(i, 1); }
    /* tên file ghi Homework, Practice test: cả file là một phần thì chia lại theo dạng bài */
    if (blocks.every(b => !b.sec || b.sec === EXTRA)) blocks.forEach(b => { b.sec = b.k; });
    for (let i = blocks.length - 1; i >= 0; i--) { const b = blocks[i]; if (!b.own || (b.own === EXTRA && b.sec !== EXTRA)) blocks.splice(i, 1, ...halve(b)); }
    /* Bảo ghi sẵn nội dung Tổng hợp mà không tách được từng câu thì vào Bài tập tăng cường, không để Chưa xếp rồi mất */
    blocks.forEach(b => { if (!b.sec && b.part.nd === 'Tổng hợp' && b.part.qs.length) b.sec = EXTRA; });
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
  root.GBExamSplit = { SECS, DEF, sideOf, halve, plan, docs, worth, headOf, unitOf };
})(typeof window === 'undefined' ? globalThis : window);
