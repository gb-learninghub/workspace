/* Lý thuyết do AI gợi ý (Bảo duyệt 01/01/2027): từ khó trong bài đọc, trong lời thoại Listening; từ vựng và cấu trúc theo chủ đề cho IELTS Writing, Speaking. GBExamHard, exam-editor.js gọi; AI chạy ở hàm vocab-hard trên Supabase.
   Chỉ chạy khi Bảo bấm, mỗi lượt MAX từ cho một bài, từ đã có thì bỏ qua nên bấm nữa là lấy thêm. Mục AI tạo có ai: 1 trong P.ly, bấm Đã xem thì bỏ.
   kind(S): read, listen (lời thoại ở S.scr theo Part), writing, speaking, '' là không có. IELTS Reading, Listening: mỗi bài đọc, Part một lần quét, gắn vào phần GBLesson.home.
   ready(S, i): phần có bài để quét; one(S, i): [{ i, t, k, skip }] của phần đang mở, không có bài đọc thì cả đề; ask(client, program, L) → [{ i, t, k, r: [hàng từ], b: [[cấu trúc, dùng để, ví dụ]] }]; put(S, L) gắn vào đúng phần, trả số từ; save(client, hàng từ): lưu vào Từ điển (vocab_bank) lúc bấm Đã xem, trả số từ đã lưu.
   Thử: node --test tools/exam-hard.test.mjs. Sửa thì tăng ?v= ở SOAN trong library.js. */
(function (root) {
  'use strict';
  const MAX = 15, FEW = 8, MANY = 12, ROOM = 30, MIN = 60, list = x => Array.isArray(x) ? x : [], low = s => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const text = h => String(h || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const kind = S => !S || S.format === 'ly' ? '' : S.format === 'ie' ? { Reading: 'read', Listening: 'listen', Writing: 'writing' }[S.skill] || '' : S.type === 'Speaking' ? 'speaking' : 'read', off = S => !kind(S), TOPIC = /^(?:writing|speaking)$/, home = (S, i) => root.GBLesson.home(S, i), words = t => (t.match(/[A-Za-z][A-Za-z'\u2019-]*/g) || []).length;
  /* mức dễ nhất được lấy, theo chương trình */
  const level = p => { const g = +(/^GS(\d+)/.exec(p || '') || [])[1]; return g ? g <= 8 ? 'A2' : g <= 11 ? 'B1' : 'B2' : /^(?:TN|DGNL|IE)$/.test(p) ? 'B2' : 'B1'; };
  const passage = P => [P.title, ...list(P.paras).map(p => p.h)].map(text).map(t => t.trim()).filter(Boolean).join('\n');
  /* chữ để quét của phần i: bài đọc, lời thoại, hoặc đề bài viết, nói */
  const src = (S, i) => { const P = S.parts[i], k = kind(S); if (!P) return ''; if (k === 'listen') return String(list(S.scr)[P.t || 0] || '').trim(); if (k === 'writing') return passage(P); if (k === 'speaking') return [P.lead, ...list(P.qs).map(q => q.stem)].map(text).map(t => t.trim()).filter(Boolean).join('\n'); return S.format === 'ie' ? passage(list(S.texts)[P.t || 0] || P) : passage(P); };
  const ready = (S, i) => { const n = words(src(S, i)), k = kind(S); return TOPIC.test(k) ? n >= 4 : n >= MIN && (k === 'listen' || S.format === 'ie' || /^(?:read|cloze)$/.test(S.parts[i].mode)); };
  const vocs = S => S.parts.flatMap(P => list(P.ly)).filter(s => s.k === 'voc' && list(s.r).some(x => x.w.trim())), have = S => vocs(S).flatMap(s => s.r.flatMap(x => [low(x.w), ...fam(x)])).filter(Boolean);
  /* word form: mỗi dòng "pollution (n) - sự ô nhiễm". fam: các từ trong đó; safe: bỏ dòng có từ đang bị hỏi, đáp án phải điền */
  const lines = t => String(t || '').split('\n').map(z => z.trim()).filter(Boolean), formOf = z => low(z.replace(/\s*\(.*$|\s+[-\u2013\u2014]\s.*$/, '')), fam = x => lines(x.wf).map(formOf).filter(Boolean), safe = (t, no) => lines(t).filter(z => !list(no).includes(formOf(z))).join('\n');
  /* từ đang được hỏi nghĩa ở câu hỏi: cho vào Lý thuyết là lộ đáp án */
  const asked = P => list(P.qs).flatMap(q => { const t = text(q.stem); if (!/\b(?:word|phrase|expression|idiom)\b|closest in meaning|opposite in meaning|synonym|antonym/i.test(t)) return []; return [...t.matchAll(/["\u201c]([^"\u201d]{2,50})["\u201d]|(?<!\w)['\u2018]([^'\u2019]{2,50})['\u2019](?!\w)/g)].map(m => m[1] || m[2]).concat([...String(q.stem).matchAll(/<(b|u|i)>(.*?)<\/\1>/g)].map(m => text(m[2]))).map(low).filter(w => w && w.length <= 50); });
  /* đáp án phải tự điền: cũng không đưa vào bảng từ */
  const filled = P => list(P.qs).flatMap(q => q.opts && q.opts.length ? [] : String(q.ans || '').split(/\s*\/\s*/)).map(low).filter(w => w && w.length <= 50);
  const leaks = S => [...new Set(S.parts.flatMap(P => [...asked(P), ...filled(P)]))], mates = (S, i) => root.GBLesson.whole(S) ? S.parts : S.format === 'ie' && !TOPIC.test(kind(S)) ? S.parts.filter(P => (P.t || 0) === (S.parts[i].t || 0)) : [S.parts[i]];
  const job = (S, i, t) => { const no = TOPIC.test(kind(S)) ? [] : [...new Set(mates(S, i).flatMap(P => [...asked(P), ...filled(P)]))]; return { i, t, k: kind(S), label: S.parts[i].label, no, skip: [...new Set([...have(S), ...no])] }; };
  const all = S => S.parts.flatMap(P => [passage(P), ...P.qs.flatMap(q => [text(q.stem), ...list(q.opts).map(text)])]).filter(t => t.trim()).join('\n');
  function one(S, i) {
    if (off(S) || !S.parts[i]) return [];
    /* TN THPT, V-ACT: một lần bấm quét lần lượt mọi bài đọc trong đề, bài ngắn FEW từ, bài dài MANY từ */
    if (root.GBLesson.whole(S)) { const L = S.parts.map((P, k) => k).filter(k => ready(S, k)); if (L.length) return L.map(k => { const t = src(S, k); return { ...job(S, k, t), max: words(t) < 250 ? FEW : MANY }; }); }
    i = home(S, i); if (ready(S, i)) return [job(S, i, src(S, i))]; if (S.format === 'ie' || TOPIC.test(kind(S))) return [];
    const t = all(S); return words(t) ? [{ ...job(S, i, t), all: true, no: S.parts.flatMap(asked), skip: [...new Set([...have(S), ...S.parts.flatMap(asked)])] }] : [];
  }
  /* ví dụ do AI viết (Bảo yêu cầu 01/01/2027); AI quên thì bài đọc lấy câu trong bài nếu câu đó ngắn, còn chỗ trống thì để trống */
  const ABBR = /(?:^|\s|\()(?:Dr|Mr|Mrs|Ms|Prof|St|vs|etc|e\.g|i\.e|No|[A-Z])\.$/;
  function sentence(t, f) {
    const k = low(f), L = t.split(/\n+/).flatMap(p => p.match(/(?:[^.!?]|[.!?](?![\s"'\u201d\u2019)]|$))+(?:[.!?]+["'\u201d\u2019)]*)?/g) || []).map(s => s.replace(/\s+/g, ' ').trim()).reduce((o, s) => { if (o.length && ABBR.test(o[o.length - 1])) o[o.length - 1] += ' ' + s; else o.push(s); return o; }, []), s = L.find(x => low(x).includes(k) && !/_{2,}|\(\d+\)|\.{4,}|\u2026{2,}/.test(x));
    return s && words(s) <= 20 && words(s) > words(f) + 1 ? s.replace(/^[A-Z][.)]\s+(?=[A-Z"'\u201c\u2018])/, '') : '';
  }
  const LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  /* CEFR cho các hàng còn trống: lấy trong Từ điển trước, từ nào chưa có thì hỏi AI một lượt. Trả về số hàng vừa gắn */
  async function levels(client, rows) {
    const R = list(rows).filter(x => String(x.w || '').trim() && !LV.includes(x.lv)), K = [...new Set(R.map(x => low(x.w)))], B = []; let n = 0; if (!R.length) return 0;
    for (let i = 0; i < K.length; i += 50) { const r = await client.from('vocab_bank').select('word_key,pos,level').in('word_key', K.slice(i, i + 50)); B.push(...list(r.data).filter(b => LV.includes(b.level))); }
    R.forEach(x => { const s = B.filter(b => b.word_key === low(x.w)), b = s.find(z => posOf(z.pos) === posOf(x.p)) || (s.length === 1 && (!s[0].pos || !x.p) ? s[0] : null); if (b) { x.lv = b.level; n++; } });
    const T = R.filter(x => !x.lv); for (let i = 0; i < T.length; i += 60) {
      const G = T.slice(i, i + 60), r = await client.functions.invoke('vocab-hard', { body: { kind: 'level', words: G.map(x => ({ w: String(x.w).slice(0, 80), p: x.p || '', m: String(x.m || '').slice(0, 120) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.levels)) { if (n) break; let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } throw new Error('hard_' + (code || 'net')); }
      G.forEach((x, k) => { if (LV.includes(r.data.levels[k])) { x.lv = r.data.levels[k]; n++; } });
    } return n;
  }
  /* collocation, word form và chủ đề cho các hàng còn trống: Từ điển trước, AI sau. Từ vốn là cụm thì chỉ gắn chủ đề. Trả về số hàng có thêm; done(n, tổng) báo tiến độ */
  const lackCo = x => !String(x.co || '').trim() && !/\s/.test(String(x.w || '').trim()), lackWf = x => !String(x.wf || '').trim() && !/\s/.test(String(x.w || '').trim()), lack = x => String(x.w || '').trim() && (lackCo(x) || lackWf(x) || !x.tp);
  async function more(client, rows, done, no) {
    const R = list(rows).filter(lack), K = [...new Set(R.map(x => low(x.w)))], B = [], hit = new Set(), fill = (x, z) => { if (!z) return; if (z.co && lackCo(x)) { x.co = String(z.co); hit.add(x); } if (z.tp && !x.tp) { x.tp = String(z.tp); hit.add(x); } const f = lackWf(x) && safe(z.wf, no); if (f) { x.wf = f; hit.add(x); } }; if (!R.length) return 0;
    for (let i = 0; i < K.length; i += 50) { const r = await client.from('vocab_bank').select('word_key,pos,meaning_vi,topic,collocations,word_forms').in('word_key', K.slice(i, i + 50)); B.push(...list(r.data)); }
    R.forEach(x => { const s = B.filter(b => b.word_key === low(x.w)), b = s.find(z => posOf(z.pos) === posOf(x.p)) || (s.length === 1 && (!s[0].pos || !x.p) ? s[0] : null); if (b) fill(x, { co: b.collocations, tp: b.topic, wf: b.word_forms }); });
    const T = R.filter(lack); for (let i = 0; i < T.length; i += 15) {
      if (done) done(i, T.length); const G = T.slice(i, i + 15), r = await client.functions.invoke('vocab-hard', { body: { kind: 'more', words: G.map(x => ({ w: String(x.w).slice(0, 80), p: x.p || '', m: String(x.m || '').slice(0, 120) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.more)) { if (hit.size) break; let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } throw new Error('hard_' + (code || 'net')); }
      G.forEach((x, k) => fill(x, r.data.more[k]));
    } return hit.size;
  }
  /* IELTS: mỗi từ ba câu ví dụ từ dễ tới khó, mỗi dòng một câu (Bảo yêu cầu 01/01/2027). Điền cho hàng chưa đủ ba; câu ngắn có sẵn giữ làm câu đầu. Trả về số hàng có thêm */
  const exs = t => String(t || '').split('\n').map(z => z.trim()).filter(Boolean), lackEx = x => !!String(x.w || '').trim() && exs(x.e).length < 3;
  async function examples(client, rows, done) {
    const T = list(rows).filter(lackEx); let n = 0; for (let i = 0; i < T.length; i += 12) {
      if (done) done(i, T.length); const G = T.slice(i, i + 12), keep = G.map(x => exs(x.e).filter(z => words(z) <= 14)), r = await client.functions.invoke('vocab-hard', { body: { kind: 'examples', words: G.map((x, k) => ({ w: String(x.w).slice(0, 80), p: x.p || '', m: String(x.m || '').slice(0, 120), have: keep[k].join(' ').slice(0, 300) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.examples)) { if (n) break; let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } throw new Error('hard_' + (code || 'net')); }
      G.forEach((x, k) => { const E = exs(r.data.examples[k]); if (E.length < 3) return; x.e = [...keep[k], ...E.slice(keep[k].length)].slice(0, 3).join('\n'); n++; });
    } return n;
  }
  async function ask(client, program, L) {
    const out = []; /* mỗi lần gọi tối đa ba bài, ROOM từ: 10 từ mất chừng 10 giây, quá 60 giây là bị ngắt */
    for (let n = 0, G; n < L.length; n += G.length) {
      G = [L[n]]; while (G.length < 3 && L[n + G.length] && [...G, L[n + G.length]].reduce((k, z) => k + (z.max || 0), 0) <= ROOM) G.push(L[n + G.length]);
      const done = out.flatMap(z => z.r.flatMap(x => [low(x.w), ...fam(x)])), r = await client.functions.invoke('vocab-hard', { body: { level: level(program), max: MAX, ...(program === 'IE' ? { ex: 3 } : {}), ...(G[0].k && G[0].k !== 'read' ? { kind: G[0].k } : {}), texts: G.map(z => ({ t: z.t.slice(0, 12000), skip: [...new Set([...z.skip, ...done].filter(w => !list(z.no).includes(w))), ...list(z.no)].slice(-200), ...(z.max ? { max: z.max } : {}), ...(TOPIC.test(z.k) ? { label: z.label } : {}) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.items)) { let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } if (out.length) { out.cut = L.length - out.length; break; } throw new Error('hard_' + (code || 'net')); }
      G.forEach((z, k) => out.push({ i: z.i, t: z.t, k: z.k, all: z.all, b: list(list(r.data.forms)[k]).map(x => [x.f, x.v, x.e].map(y => String(y || ''))).filter(x => x[0]), r: list(r.data.items[k]).map(x => ({ w: String(x.w || ''), p: String(x.p || ''), i: String(x.i || ''), m: String(x.m || ''), e: String(x.e || '') || (z.k && z.k !== 'read' ? '' : sentence(z.t, x.f)), ...(LV.includes(x.lv) ? { lv: x.lv } : {}), ...(safe(x.wf, z.no) ? { wf: safe(x.wf, z.no) } : {}), ...(x.co ? { co: String(x.co) } : {}), ...(x.tp ? { tp: String(x.tp) } : {}) })).filter(x => x.w && x.m) }));
    }
    return out;
  }
  /* cấu trúc gợi ý: bảng ba cột trong một mục mẫu Khác; mục AI chưa xem thì nối thêm hàng */
  const HEAD = ['Cấu trúc', 'Dùng để', 'Ví dụ'], esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function forms(P, B, k, own) {
    const all = new Set(P.ly.filter(s => s.k === 'nt').flatMap(s => list(s.b)).filter(x => x.tb).flatMap(x => x.tb.map(r => low(text(r[0] && r[0].h))))), F = B.filter(x => !all.has(low(x[0])) && all.add(low(x[0]))).map(x => x.map((t, i) => ({ h: i ? esc(t) : '<b>' + esc(t) + '</b>' }))); if (!F.length) return 0;
    const s = P.ly.find(x => x.k === 'nt' && (x.ai || x.t === PAT)), T = s && list(s.b).find(x => x.tb); if (T) { T.tb.push(...F); if (!own) s.ai = 1; } else P.ly.push({ k: 'nt', t: PAT, ...(own ? {} : { ai: 1 }), c: k === 'writing' ? 'Viết' : 'Nói', b: [{ tb: [HEAD.map(h => ({ h })), ...F], th: true }], q: [] }); return F.length;
  }
  /* Gom trùng (Bảo yêu cầu 01/01/2027): cụm chứa một từ đã có trong bảng (economic perspective, perspective) không thành hàng riêng mà vào collocation của từ đó, tối đa tám cụm; từ đơn đã nằm trong một cụm ở bảng thì bỏ. Cụm động từ, thành ngữ giữ riêng */
  const SMALL = new Set('about above after again against along among around away back before behind below between beyond down during from into near over that their them there this through under upon what when where which with within without your'.split(' '));
  const stem = w => low(w).replace(/(?:ing|ied|ies|es|ed|s)$/, '').replace(/[ey]$/, ''), parts = w => low(w).split(/[^a-z']+/).filter(z => z.length > 3 && !SMALL.has(z)).map(stem), multi = x => /\s/.test(String(x.w).trim()), loose = x => multi(x) && !/^(?:v\.phr|idiom)$/.test(posOf(x.p));
  /* Cùng gốc khác từ loại (Bảo yêu cầu 01/01/2027): pollute, pollution thành một hàng, từ gặp trước là từ chính, từ kia vào Word form. Chỉ nhận khi Word form của một trong hai có ghi từ kia, không đoán theo đuôi chữ (general, generate không cùng họ) */
  function kin(rows, old) {
    const K = old.filter(x => String(x.w || '').trim() && !multi(x)), add = (t, L) => { const has = new Set(lines(t.wf).map(low)), F = lines(t.wf); L.forEach(z => { const w = formOf(z); if (w && w !== low(t.w) && F.length < 6 && !has.has(low(z)) && !F.some(y => formOf(y) === w)) F.push(z); }); if (F.length) t.wf = F.join('\n'); };
    return rows.filter(x => { if (multi(x)) return true; const w = low(x.w), t = K.find(y => low(y.w) !== w && (fam(y).includes(w) || fam(x).includes(low(y.w)))); if (!t) { K.push(x); return true; } add(t, [x.w + (x.p ? ' (' + x.p + ')' : '') + ' - ' + x.m, ...lines(x.wf)]); return false; });
  }
  function gather(rows, old) {
    rows = kin(rows, old);
    const one = new Map(), had = new Set(old.filter(loose).flatMap(x => parts(x.w))); [...old, ...rows].filter(x => String(x.w || '').trim() && !multi(x)).forEach(x => { const k = stem(x.w); if (!one.has(k)) one.set(k, x); });
    return rows.filter(x => {
      if (!multi(x)) return !had.has(stem(x.w)); if (!loose(x)) return true; const k = parts(x.w).reverse().find(z => one.has(z) && !(had.has(z) && rows.includes(one.get(z)))); if (!k) return true;
      const t = one.get(k), L = String(t.co || '').split('\n').filter(z => z.trim()); if (L.length < 8 && !L.some(z => low(z).includes(low(x.w)))) t.co = [...L, x.w + ' - ' + x.m].join('\n'); return false;
    });
  }
  /* Writing, Speaking (Bảo yêu cầu 01/01/2027): lấy gợi ý từ Từ điển trước, không tốn tiền; chỉ khi bấm Bổ sung mới gọi AI. Đoán chủ đề theo chữ trong đề bài; từ có sẵn trong đề, từ cùng chủ đề, từ học sinh đã lưu vào sổ được ưu tiên */
  const KEYS = { Agriculture: 'farm|crop|agricultur|harvest|livestock', Business: 'business|compan|customer|consumer|advertis|brand|market|product|shop|store|compet', Economics: 'econom|money|income|price|cost|tax|spend|spent|salar|financ|trade|wealth|afford', Education: 'school|universit|student|teach|learn|educat|stud|exam|course|class|librar|read|book|skill', Energy: 'energ|electric|fuel|power|oil|solar', Environment: 'environment|pollut|climate|recycl|waste|plastic|rubbish|carbon|emission|global warming|resource|planet', Everyday: 'home|house|flat|apartment|room|daily|routine|housework|furniture|accommodation|neighbou?r', Food: 'food|eat|meal|cook|restaurant|diet|dish|fruit|vegetable|drink', Health: 'health|disease|illness|doctor|hospital|medic|exercise|obes|stress|sleep|diet|fitness|smok', Law: 'law|crime|criminal|prison|polic|punish|illegal|legal|rule', Media: 'media|news|television|tv|film|movie|music|advertis|celebrit|famous|magazine|internet', Nature: 'nature|natural|animal|wildlife|plant|forest|species|river|sea|ocean|weather|tree|zoo', People: 'person|friend|famil|parent|child|personalit|admire|relative', Places: 'place|city|cities|town|countryside|village|building|urban|rural|hometown|area|park', Science: 'scien|research|experiment|space|discover|laborator', Society: 'societ|communit|cultur|tradition|government|population|poverty|immigra|generation|festival|equal|gender|volunteer', Technology: 'technolog|computer|phone|internet|online|robot|digital|machine|software|app|device|artificial', Transport: 'transport|traffic|car|bus|train|road|vehicle|bicycle|bike|commut|cycl|drive|driving|airport|flight', Travel: 'travel|touris|trip|holiday|visit|journey|tourist|hotel|abroad', Work: 'work|job|career|employ|office|colleague|boss|retire|worker|staff' };
  const topicsOf = t => Object.entries(KEYS).map(([k, r]) => [k, new Set((low(t).match(new RegExp('\\b(?:' + r + ')', 'g')) || [])).size]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  /* chữ đề nào cũng có, trùng thì không nói lên gì */
  const DULL = new Set('people some many think believe agree disagree extent opinion discuss give reason example should could would because other than most more much make made what does like when show shows chart graph table below percentage number problem cause solution describe know time best important good different country countries world years year'.split(' ').map(stem));
  /* Ba mục (Bảo chọn Bộ 1, 01/01/2027): từ đơn, phrasal verb (động từ đi với toàn giới từ, trạng từ), còn lại là Collocation (cả thành ngữ). g ở mục nhớ nhóm nên đổi tên mục vẫn nối đúng chỗ. mine: nhóm của mục; mục Từ khó đời trước tính là nhóm w */
  const GROUPS = [['w', 'Từ vựng'], ['p', 'Phrasal verb'], ['c', 'Collocation']], WAS = 'Từ khó', PART = new Set('about across after against ahead along apart around as aside at away back by down for forward from in into of off on onto out over round through to together towards under up upon with without sb sth somebody someone something oneself'.split(' '));
  const phrasal = x => { const W = low(x.w).split(' '); return multi(x) && /^v(?:\.phr)?$/.test(posOf(x.p)) && !PART.has(W[0]) && W.slice(1).every(z => PART.has(z)); }, group = x => !multi(x) ? 'w' : phrasal(x) ? 'p' : 'c';
  const mine = s => s.k !== 'voc' ? '' : GROUPS.some(z => z[0] === s.g) ? s.g : s.t === WAS || s.ai && s.t !== VT ? 'w' : '';
  function place(P, r) {
    const old = P.ly.find(s => mine(s) === 'w' && !s.g), by = { w: [], p: [], c: [] }, moved = old ? old.r.filter(x => x.w.trim() && multi(x)) : [], wasAi = !!(old && old.ai); moved.forEach(x => by[group(x)].push(x));
    if (old) { old.r = old.r.filter(x => x.w.trim() && !multi(x)); old.g = 'w'; if (old.t === WAS && !P.ly.some(s => s !== old && s.t === GROUPS[0][1])) old.t = GROUPS[0][1]; }
    GROUPS.forEach(([g, name], at) => {
      const N = r.filter(x => group(x) === g), R = [...by[g], ...N]; if (!R.length) return; let s = P.ly.find(x => mine(x) === g);
      if (!s) { s = { k: 'voc', t: P.ly.some(x => x.t === name) && g === 'w' ? WAS : name, g, r: [], q: [] }; const rank = x => GROUPS.findIndex(z => z[0] === mine(x)), lo = P.ly.findLastIndex(x => mine(x) && rank(x) < at), hi = P.ly.findIndex(x => mine(x) && rank(x) > at); P.ly.splice(lo >= 0 ? lo + 1 : hi >= 0 ? hi : P.ly.length, 0, s); }
      s.r = [...s.r.filter(x => x.w.trim()), ...R]; if (N.length || by[g].length && wasAi) s.ai = 1;
    });
    if (old && !old.r.length && !list(old.q).length) P.ly.splice(P.ly.indexOf(old), 1);
  }
  const PICK = 10, PAT = 'Cấu trúc gợi ý', VT = 'Từ vựng chủ đề';
  async function bank(client, R, L) {
    const rows = []; let extra = ',vocab_student(count)';
    for (let i = 0; i < 20000; i += 1000) {
      let r = await client.from('vocab_bank').select('id,word,pos,ipa,meaning_vi,example,level,topic,collocations,word_forms' + extra).eq('meaning_status', 'approved').not('meaning_vi', 'is', null).order('id').range(i, i + 999); if (r.error && extra) { extra = ''; i -= 1000; continue; }
      if (r.error) throw new Error('hard_net'); rows.push(...r.data); if (r.data.length < 1000) break;
    }
    /* cấu trúc: mục đã xem ở các đề khác, cùng Task hoặc Part, đề mới sửa gần nhất trước */
    let old = []; try { const r = await client.from('exam_docs').select('id,parts:draft->parts').eq('program', R.program).eq('part', R.part).neq('id', R.id).order('updated_at', { ascending: false }).limit(12); old = list(r.data); } catch (e) { /* không có thì thôi */ }
    const taken = new Set();
    return L.map(z => {
      const T = topicsOf(z.t), inQ = new Set(low(z.t).split(/[^a-z']+/).filter(w => w.length > 3 && !SMALL.has(w)).map(stem)), skip = new Set(z.skip.map(low));
      const r = rows.filter(b => !/[()/]|\b[ab]\b/.test(b.word) && !/^A[12]$/.test(b.level || '') && !skip.has(low(b.word)) && !taken.has(low(b.word))).map(b => { const W = parts(b.word), hit = W.length && W.every(w => inQ.has(w)), at = T.indexOf(b.topic); const core = T[0] && new RegExp('\\b(?:' + KEYS[T[0]] + ')').test(low(b.word)) ? 1.5 : 0, near = new Set(parts(b.example).filter(w => inQ.has(w) && !DULL.has(w) && !W.includes(w))).size, key = T[0] ? Math.min(2, new Set((low(b.example).replace(low(b.word), '').match(new RegExp('\\b(?:' + KEYS[T[0]] + ')', 'g')) || [])).size) : 0; return { b, at, n: (hit ? 5 : 0) + (at < 0 ? 0 : 3 - at) + Math.min(near, 2) * 1.5 + core + key * .5 + (list(b.vocab_student)[0] && b.vocab_student[0].count ? .75 : 0), ok: hit || at >= 0 || near > 1 && b.topic !== 'General' }; }).filter(x => x.ok).sort((a, c) => c.n - a.n || a.b.id - c.b.id)
        .filter(x => !taken.has(low(x.b.word)) && taken.add(low(x.b.word))).filter((x => y => y.at !== 1 || x++ < 4)(0)).slice(0, PICK).map(({ b }) => ({ w: b.word, p: posOf(b.pos), i: b.ipa || '', m: b.meaning_vi, e: b.example || '', ...(LV.includes(b.level) ? { lv: b.level } : {}), ...(b.word_forms && safe(b.word_forms) ? { wf: safe(b.word_forms) } : {}), ...(b.collocations ? { co: b.collocations } : {}), ...(b.topic ? { tp: b.topic } : {}) }));
      const s = old.flatMap(d => list(d.parts)).filter(P => P.label === z.label).flatMap(P => list(P.ly)).find(s => s.k === 'nt' && !s.ai && s.t === PAT && list(s.b).some(x => x.tb)), B = s ? s.b.find(x => x.tb).tb.slice(1, 9).map(c => [0, 1, 2].map(i => text(c[i] && c[i].h).trim())).filter(c => c[0]) : [];
      return { ...z, r, b: B, own: 1 };
    });
  }
  const tipped = P => list(P.ly).some(s => s.k === 'voc' && (s.ai || s.t === VT) || s.k === 'nt' && (s.ai || s.t === PAT));
  /* phần có thể đã đổi chỗ trong lúc chờ: tìm theo đúng bài đọc đó; bài đọc đã xóa hay thay thì bỏ kết quả. Mục AI cũ chưa xem thì nối thêm vào */
  function put(S, L) {
    let n = 0; L.forEach(z => {
      const at = z.all ? z.i : S.parts.findIndex((x, i) => src(S, i) === z.t), h = at >= 0 ? at : S.parts[z.i] && ready(S, z.i) && near(src(S, z.i), z.t) ? z.i : -1, P = h < 0 ? null : S.parts[home(S, h)], topic = TOPIC.test(z.k); if (!P) return;
      const old = new Set(have(S)), r = gather(z.r.filter(x => !old.has(low(x.w)) && old.add(low(x.w))), vocs(S).flatMap(s => s.r)); if (!r.length && !list(z.b).length) return; n += r.length; P.ly = list(P.ly);
      if (topic) n += forms(P, list(z.b), z.k, z.own); if (!r.length) { if (!P.ly.length) delete P.ly; return; }
      if (!topic) { place(P, r); return; }
      const s = P.ly.find(x => x.k === 'voc' && (x.ai || x.t === VT)); if (s) { s.r = [...s.r.filter(x => x.w.trim()), ...r]; if (!z.own) s.ai = 1; } else { const at = P.ly.findIndex(x => x.k === 'nt' && (x.ai || x.t === PAT)); P.ly.splice(at < 0 ? P.ly.length : at, 0, { k: 'voc', t: VT, ...(z.own ? {} : { ai: 1 }), r, q: [] }); }
    }); return n;
  }
  /* vừa sửa vài chữ thì vẫn là bài đó */
  const near = (a, b) => { const A = new Set(low(a).split(' ')), B = low(b).split(' '); return B.filter(w => A.has(w)).length >= B.length * 0.8; };
  /* lưu vào Từ điển: từ chưa có thì thêm, có mà trống nghĩa thì điền ô trống; đã có nghĩa (cùng loại từ) thì giữ nguyên */
  const POS = { noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', conjunction: 'conj', 'phrasal verb': 'v.phr', 'noun phrase': 'n.phr', 'verb phrase': 'v.phr', 'adjective phrase': 'phrase', 'linking phrase': 'phrase' }, posOf = p => POS[low(p)] || low(p).slice(0, 20);
  async function save(client, rows) {
    const seen = new Set(), R = list(rows).map(x => ({ w: String(x.w || '').replace(/\s+/g, ' ').trim(), p: posOf(x.p), i: String(x.i || '').trim(), m: String(x.m || '').trim(), e: exs(x.e).map(z => text(z).replace(/\s+/g, ' ').trim()).join('\n'), lv: LV.includes(x.lv) ? x.lv : null, wf: String(x.wf || '').trim().slice(0, 400), co: String(x.co || '').trim().slice(0, 800), tp: String(x.tp || '').trim() })).filter(x => x.w && x.w.length <= 80 && x.m && !seen.has(x.w.toLowerCase() + '|' + x.p) && seen.add(x.w.toLowerCase() + '|' + x.p));
    const ok = r => { if (r.error) throw r.error; return r.data; }, old = []; let n = 0; if (!R.length) return 0;
    const K = [...new Set(R.map(x => x.w.toLowerCase()))]; for (let i = 0; i < K.length; i += 50) old.push(...ok(await client.from('vocab_bank').select('id,word_key,pos,ipa,meaning_vi,example,level,topic,collocations,word_forms').in('word_key', K.slice(i, i + 50))));
    const rest = (b, x) => ({ ...(b.level || !x.lv ? {} : { level: x.lv }), ...(b.topic || !x.tp ? {} : { topic: x.tp }), ...(b.collocations || !x.co ? {} : { collocations: x.co }), ...(b.word_forms || !x.wf ? {} : { word_forms: x.wf }) });
    for (const x of R) {
      const same = old.filter(b => b.word_key === x.w.toLowerCase()), b = same.find(z => posOf(z.pos) === x.p) || same.find(z => !z.pos || !x.p);
      if (b) { if (String(b.meaning_vi || '').trim()) { /* cùng nghĩa thì điền thêm ô còn trống, khác nghĩa thì để yên */ const z = rest(b, x); if (low(b.meaning_vi) === low(x.m) && Object.keys(z).length) { ok(await client.from('vocab_bank').update(z).eq('id', b.id)); Object.assign(b, z); } continue; } ok(await client.from('vocab_bank').update({ meaning_vi: x.m, meaning_status: 'approved', ...(b.ipa || !x.i ? {} : { ipa: x.i }), ...(b.example || !x.e ? {} : { example: x.e }), ...(b.pos || !x.p ? {} : { pos: x.p }), ...rest(b, x) }).eq('id', b.id)); b.meaning_vi = x.m; n++; continue; }
      const r = await client.from('vocab_bank').insert({ word: x.w, pos: x.p, kind: x.p === 'idiom' ? 'idiom' : /\s/.test(x.w) ? 'phrase' : 'word', ipa: x.i || null, meaning_vi: x.m, meaning_status: 'approved', example: x.e || null, ...rest({}, x) }); if (r.error && r.error.code === '23505') continue; ok(r); n++;
    }
    return n;
  }
  /* ---- Ngữ pháp (Bảo duyệt 01/01/2027; hàm grammar-hard): nút riêng, mỗi điểm một mục mẫu Ngữ pháp có ai: 1. Bài có bài đọc, lời thoại thì quét chữ đó (TN THPT, V-ACT gộp cả đề, tối đa GALL điểm: items là câu hỏi không thuộc loại đọc hiểu, AI ưu tiên điểm các câu này đang hỏi, rồi mới tới bài đọc), không thì quét câu của phần đang mở. Chỉ bài đọc mới được trích câu; không bao giờ lấy câu trong lời thoại, câu hỏi */
  const GONE = 3, GALL = 5, GAP = /_{2,}|\.{4,}|\u2026{2,}|\(\d+\)/, bare = t => low(String(t || '').replace(/\*\*/g, '')).replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const asks = P => [P.lead, passage(P), ...list(P.qs).flatMap(q => [text(q.stem), ...list(q.opts).map(text)])].map(t => text(t).trim()).filter(Boolean).join('\n'), gramOn = S => /^(?:read|listen)$/.test(kind(S));
  const tested = S => S.parts.filter(P => P.mode !== 'read').flatMap(P => list(P.qs).map(q => [text(q.stem).trim(), list(q.opts).map(text).map(t => t.trim()).filter(Boolean).join(' / ')].filter(Boolean).join('\n'))).filter(Boolean).join('\n\n').slice(0, 14000);
  function gram(S, i) {
    if (!gramOn(S) || !S.parts[i]) return null; const skip = [...new Set(S.parts.flatMap(P => list(P.ly)).filter(s => s.k === 'gr').map(s => text(s.t).trim()).filter(Boolean))], listen = kind(S) === 'listen';
    if (root.GBLesson.whole(S)) { const L = S.parts.map((P, k) => k).filter(k => ready(S, k)); const items = tested(S); if (L.length || words(items) >= 20) return { i: 0, all: true, t: L.map(k => src(S, k)).join('\n\n'), items, skip, max: GALL, quote: L.length > 0, no: leaks(S), qs: S.parts.map(asks).join('\n') }; }
    const h = home(S, i); if (ready(S, h)) return { i: h, t: src(S, h), skip, max: GONE, quote: !listen, no: leaks(S), qs: S.parts.map(asks).join('\n') }; if (listen || S.format === 'ie') return null;
    const t = asks(S.parts[i]); return words(t) >= 20 ? { i: h, at: i, own: true, t, skip, max: GONE, quote: false, no: leaks(S), qs: S.parts.map(asks).join('\n') } : null;
  }
  /* câu ví dụ lộ đáp án: trùng câu có chỗ trống đã điền sẵn, hay chép câu của bài trong khi không được trích, hay câu trích có đáp án phải tự điền */
  function spoils(h, z) {
    const s = ' ' + bare(h) + ' ', L = z.qs.split(/\n+|(?<=[.!?])\s+/), inText = (' ' + bare(z.t) + ' ').includes(s);
    if (GAP.test(h)) return true; /* gần giống một câu hỏi (câu tìm lỗi sai đã sửa, câu viết lại) cũng là lộ */
    const W = new Set(bare(h).split(' ')); if (z.items && z.items.split(/\n+/).some(q => { const Q = new Set(bare(q.replace(GAP, ' ')).split(' ')); if (Q.size < 4 || W.size < 4) return false; const n = [...W].filter(w => Q.has(w)).length; return n >= W.size * .8 || n >= Q.size * .8; })) return true; if (L.some(q => { if (!GAP.test(q)) return false; const F = q.replace(/^\s*\d+[.)]\s*/, '').split(new RegExp(GAP, 'g')).map(bare).filter(Boolean); return F.reduce((n, f) => n + f.split(' ').length, 0) >= 3 && F.every(f => s.includes(' ' + f + ' ')); })) return true;
    return inText && (!z.quote || z.no.some(w => s.includes(' ' + bare(w) + ' ')));
  }
  const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '').replace(/\n/g, '<br>');
  async function askGram(client, program, z) {
    const r = await client.functions.invoke('grammar-hard', { body: { level: level(program), max: z.max, text: z.t.slice(0, 24000), ...(z.items ? { items: z.items } : {}), skip: z.skip, ...(z.quote ? { quote: 1 } : {}) } });
    if (r.error || !r.data || !Array.isArray(r.data.points)) { let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } throw new Error('hard_' + (code || 'net')); }
    return { ...z, g: r.data.points.map(p => ({ k: 'gr', t: String(p.t || '').trim(), ai: 1, f: list(p.f).map(x => ({ l: rich(x.l || ''), h: rich(x.h || '') })), u: rich(p.u || ''), s: rich(p.s || ''), x: list(p.x).filter(x => !spoils(x.h, z)).map(x => ({ h: rich(x.h), v: rich(x.v || '') })), e: list(p.e).filter(x => !spoils(x.a, z) && !spoils(x.b, z)).map(x => ({ a: rich(x.a), b: rich(x.b) })), q: [] })).filter(s => s.t && s.f.length) };
  }
  /* gắn sau mục Ngữ pháp cuối, chưa có thì cuối lý thuyết; trả số điểm đã thêm. Bài đã xóa hay thay trong lúc chờ thì bỏ */
  function putGram(S, z) {
    const get = i => z.own ? asks(S.parts[i]) : src(S, i), first = z.own ? z.at : z.i, at = z.all ? 0 : S.parts.findIndex((P, i) => get(i) === z.t), h = at >= 0 ? at : S.parts[first] && near(get(first), z.t) ? first : -1, P = h < 0 ? null : S.parts[home(S, h)]; if (!P) return 0;
    const had = new Set(S.parts.flatMap(x => list(x.ly)).filter(s => s.k === 'gr').map(s => low(text(s.t)))), G = list(z.g).filter(s => !had.has(low(s.t)) && had.add(low(s.t))); if (!G.length) return 0;
    P.ly = list(P.ly); const end = P.ly.findLastIndex(s => s.k === 'gr'); P.ly.splice(end < 0 ? P.ly.length : end + 1, 0, ...G); return G.length;
  }
  const SAY = { hard_no_key: 'Chưa có khóa AI trong Supabase nên chưa lấy được.', hard_busy: 'AI hết lượt, chưa lấy được. Lát nữa bấm lấy lại ở Lý thuyết.' }, say = e => SAY[e && e.message] || 'Chưa lấy được. Mở Lý thuyết bấm lấy lại.';
  root.GBExamHard = { gramOn, gram, askGram, putGram, mine, group, ready: (S, i) => !off(S) && ready(S, i), one, ask, levels, more, lack, leaks, fam, examples, lackEx, gather, bank, tipped, topicsOf, put, kind, save, say, level, sentence, asked };
})(typeof window === 'undefined' ? globalThis : window);
