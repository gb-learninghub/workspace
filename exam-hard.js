/* Lý thuyết do AI gợi ý (Bảo duyệt 01/01/2027): từ khó trong bài đọc, trong lời thoại Listening; từ vựng và cấu trúc theo chủ đề cho IELTS Writing, Speaking. GBExamHard, exam-editor.js gọi; AI chạy ở hàm vocab-hard trên Supabase.
   Chỉ chạy khi Bảo bấm, mỗi lượt MAX từ cho một bài, từ đã có thì bỏ qua nên bấm nữa là lấy thêm. Mục AI tạo có ai: 1 trong P.ly, bấm Đã xem thì bỏ.
   kind(S): read, listen (lời thoại ở S.scr theo Part), writing, speaking, '' là không có. IELTS Reading, Listening: mỗi bài đọc, Part một lần quét, gắn vào phần GBLesson.home.
   ready(S, i): phần có bài để quét; one(S, i): [{ i, t, k, skip }] của phần đang mở, không có bài đọc thì cả đề; ask(client, program, L) → [{ i, t, k, r: [hàng từ], b: [[cấu trúc, dùng để, ví dụ]] }]; put(S, L) gắn vào đúng phần, trả số từ; save(client, hàng từ): lưu vào Từ điển (vocab_bank) lúc bấm Đã xem, trả số từ đã lưu.
   Thử: node --test tools/exam-hard.test.mjs. Sửa thì tăng ?v= ở SOAN trong library.js. */
(function (root) {
  'use strict';
  const MAX = 10, MIN = 60, NAME = 'Từ khó', list = x => Array.isArray(x) ? x : [], low = s => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const text = h => String(h || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const kind = S => !S || S.format === 'ly' ? '' : S.format === 'ie' ? { Reading: 'read', Listening: 'listen', Writing: 'writing' }[S.skill] || '' : S.type === 'Speaking' ? 'speaking' : 'read', off = S => !kind(S), TOPIC = /^(?:writing|speaking)$/, home = (S, i) => S.format === 'ie' ? root.GBLesson.home(S, i) : i, words = t => (t.match(/[A-Za-z][A-Za-z'\u2019-]*/g) || []).length;
  /* mức dễ nhất được lấy, theo chương trình */
  const level = p => { const g = +(/^GS(\d+)/.exec(p || '') || [])[1]; return g ? g <= 8 ? 'A2' : g <= 11 ? 'B1' : 'B2' : /^(?:TN|DGNL|IE)$/.test(p) ? 'B2' : 'B1'; };
  const passage = P => [P.title, ...list(P.paras).map(p => p.h)].map(text).map(t => t.trim()).filter(Boolean).join('\n');
  /* chữ để quét của phần i: bài đọc, lời thoại, hoặc đề bài viết, nói */
  const src = (S, i) => { const P = S.parts[i], k = kind(S); if (!P) return ''; if (k === 'listen') return String(list(S.scr)[P.t || 0] || '').trim(); if (k === 'writing') return passage(P); if (k === 'speaking') return [P.lead, ...list(P.qs).map(q => q.stem)].map(text).map(t => t.trim()).filter(Boolean).join('\n'); return S.format === 'ie' ? passage(list(S.texts)[P.t || 0] || P) : passage(P); };
  const ready = (S, i) => { const n = words(src(S, i)), k = kind(S); return TOPIC.test(k) ? n >= 4 : n >= MIN && (k === 'listen' || S.format === 'ie' || /^(?:read|cloze)$/.test(S.parts[i].mode)); };
  const vocs = S => S.parts.flatMap(P => list(P.ly)).filter(s => s.k === 'voc' && list(s.r).some(x => x.w.trim())), have = S => vocs(S).flatMap(s => s.r.map(x => low(x.w))).filter(Boolean);
  /* từ đang được hỏi nghĩa ở câu hỏi: cho vào Lý thuyết là lộ đáp án */
  const asked = P => list(P.qs).flatMap(q => { const t = text(q.stem); if (!/\b(?:word|phrase|expression|idiom)\b|closest in meaning|opposite in meaning|synonym|antonym/i.test(t)) return []; return [...t.matchAll(/["\u201c]([^"\u201d]{2,50})["\u201d]|(?<!\w)['\u2018]([^'\u2019]{2,50})['\u2019](?!\w)/g)].map(m => m[1] || m[2]).concat([...String(q.stem).matchAll(/<(b|u|i)>(.*?)<\/\1>/g)].map(m => text(m[2]))).map(low).filter(w => w && w.length <= 50); });
  /* đáp án phải tự điền: cũng không đưa vào bảng từ */
  const filled = P => list(P.qs).flatMap(q => q.opts && q.opts.length ? [] : String(q.ans || '').split(/\s*\/\s*/)).map(low).filter(w => w && w.length <= 50);
  const mates = (S, i) => S.format === 'ie' && !TOPIC.test(kind(S)) ? S.parts.filter(P => (P.t || 0) === (S.parts[i].t || 0)) : [S.parts[i]];
  const job = (S, i, t) => ({ i, t, k: kind(S), label: S.parts[i].label, skip: [...new Set([...have(S), ...(TOPIC.test(kind(S)) ? [] : mates(S, i).flatMap(P => [...asked(P), ...filled(P)]))])] });
  const whole = S => S.parts.flatMap(P => [passage(P), ...P.qs.flatMap(q => [text(q.stem), ...list(q.opts).map(text)])]).filter(t => t.trim()).join('\n');
  function one(S, i) {
    if (off(S) || !S.parts[i]) return []; i = home(S, i); if (ready(S, i)) return [job(S, i, src(S, i))]; if (S.format === 'ie' || TOPIC.test(kind(S))) return [];
    const t = whole(S); return words(t) ? [{ ...job(S, i, t), all: true, skip: [...new Set([...have(S), ...S.parts.flatMap(asked)])] }] : [];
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
  /* collocation và chủ đề cho các hàng còn trống: Từ điển trước, AI sau. Từ vốn là cụm thì chỉ gắn chủ đề. Trả về số hàng có thêm; done(n, tổng) báo tiến độ */
  const lackCo = x => !String(x.co || '').trim() && !/\s/.test(String(x.w || '').trim()), lack = x => String(x.w || '').trim() && (lackCo(x) || !x.tp);
  async function more(client, rows, done) {
    const R = list(rows).filter(lack), K = [...new Set(R.map(x => low(x.w)))], B = [], hit = new Set(), fill = (x, z) => { if (!z) return; if (z.co && lackCo(x)) { x.co = String(z.co); hit.add(x); } if (z.tp && !x.tp) { x.tp = String(z.tp); hit.add(x); } }; if (!R.length) return 0;
    for (let i = 0; i < K.length; i += 50) { const r = await client.from('vocab_bank').select('word_key,pos,meaning_vi,topic,collocations').in('word_key', K.slice(i, i + 50)); B.push(...list(r.data)); }
    R.forEach(x => { const s = B.filter(b => b.word_key === low(x.w)), b = s.find(z => posOf(z.pos) === posOf(x.p)) || (s.length === 1 && (!s[0].pos || !x.p) ? s[0] : null); if (b) fill(x, { co: b.collocations, tp: b.topic }); });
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
    const out = []; for (let n = 0; n < L.length; n += 3) {
      const G = L.slice(n, n + 3), done = out.flatMap(z => z.r.map(x => low(x.w))), r = await client.functions.invoke('vocab-hard', { body: { level: level(program), max: MAX, ...(program === 'IE' ? { ex: 3 } : {}), ...(G[0].k && G[0].k !== 'read' ? { kind: G[0].k } : {}), texts: G.map(z => ({ t: z.t.slice(0, 12000), skip: [...z.skip, ...done].slice(-200), ...(TOPIC.test(z.k) ? { label: z.label } : {}) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.items)) { let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } if (out.length) break; throw new Error('hard_' + (code || 'net')); }
      G.forEach((z, k) => out.push({ i: z.i, t: z.t, k: z.k, all: z.all, b: list(list(r.data.forms)[k]).map(x => [x.f, x.v, x.e].map(y => String(y || ''))).filter(x => x[0]), r: list(r.data.items[k]).map(x => ({ w: String(x.w || ''), p: String(x.p || ''), i: String(x.i || ''), m: String(x.m || ''), e: String(x.e || '') || (z.k && z.k !== 'read' ? '' : sentence(z.t, x.f)), ...(LV.includes(x.lv) ? { lv: x.lv } : {}), ...(x.co ? { co: String(x.co) } : {}), ...(x.tp ? { tp: String(x.tp) } : {}) })).filter(x => x.w && x.m) }));
    }
    return out;
  }
  /* cấu trúc gợi ý: bảng ba cột trong một mục mẫu Khác; mục AI chưa xem thì nối thêm hàng */
  const HEAD = ['Cấu trúc', 'Dùng để', 'Ví dụ'], esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function forms(P, B, k) {
    const all = new Set(P.ly.filter(s => s.k === 'nt').flatMap(s => list(s.b)).filter(x => x.tb).flatMap(x => x.tb.map(r => low(text(r[0] && r[0].h))))), F = B.filter(x => !all.has(low(x[0])) && all.add(low(x[0]))).map(x => x.map((t, i) => ({ h: i ? esc(t) : '<b>' + esc(t) + '</b>' }))); if (!F.length) return 0;
    const s = P.ly.find(x => x.k === 'nt' && x.ai), T = s && list(s.b).find(x => x.tb); if (T) T.tb.push(...F); else P.ly.push({ k: 'nt', t: 'Cấu trúc gợi ý', ai: 1, c: k === 'writing' ? 'Viết' : 'Nói', b: [{ tb: [HEAD.map(h => ({ h })), ...F], th: true }], q: [] }); return F.length;
  }
  /* Gom trùng (Bảo yêu cầu 01/01/2027): cụm chứa một từ đã có trong bảng (economic perspective, perspective) không thành hàng riêng mà vào collocation của từ đó, tối đa tám cụm; từ đơn đã nằm trong một cụm ở bảng thì bỏ. Cụm động từ, thành ngữ giữ riêng */
  const SMALL = new Set('about above after again against along among around away back before behind below between beyond down during from into near over that their them there this through under upon what when where which with within without your'.split(' '));
  const stem = w => low(w).replace(/(?:ing|ied|ies|es|ed|s)$/, '').replace(/[ey]$/, ''), parts = w => low(w).split(/[^a-z']+/).filter(z => z.length > 3 && !SMALL.has(z)).map(stem), multi = x => /\s/.test(String(x.w).trim()), loose = x => multi(x) && !/^(?:v\.phr|idiom)$/.test(posOf(x.p));
  function gather(rows, old) {
    const one = new Map(), had = new Set(old.filter(loose).flatMap(x => parts(x.w))); [...old, ...rows].filter(x => String(x.w || '').trim() && !multi(x)).forEach(x => { const k = stem(x.w); if (!one.has(k)) one.set(k, x); });
    return rows.filter(x => {
      if (!multi(x)) return !had.has(stem(x.w)); if (!loose(x)) return true; const k = parts(x.w).reverse().find(z => one.has(z) && !(had.has(z) && rows.includes(one.get(z)))); if (!k) return true;
      const t = one.get(k), L = String(t.co || '').split('\n').filter(z => z.trim()); if (L.length < 8 && !L.some(z => low(z).includes(low(x.w)))) t.co = [...L, x.w + ' - ' + x.m].join('\n'); return false;
    });
  }
  /* phần có thể đã đổi chỗ trong lúc chờ: tìm theo đúng bài đọc đó; bài đọc đã xóa hay thay thì bỏ kết quả. Mục AI cũ chưa xem thì nối thêm vào */
  function put(S, L) {
    let n = 0; L.forEach(z => {
      const at = z.all ? z.i : S.parts.findIndex((x, i) => src(S, i) === z.t), h = at >= 0 ? at : S.parts[z.i] && ready(S, z.i) && near(src(S, z.i), z.t) ? z.i : -1, P = h < 0 ? null : S.parts[home(S, h)], topic = TOPIC.test(z.k); if (!P) return;
      const old = new Set(have(S)), r = gather(z.r.filter(x => !old.has(low(x.w)) && old.add(low(x.w))), vocs(S).flatMap(s => s.r)); if (!r.length && !list(z.b).length) return; n += r.length; P.ly = list(P.ly);
      if (topic) n += forms(P, list(z.b), z.k); if (!r.length) { if (!P.ly.length) delete P.ly; return; }
      const s = P.ly.find(x => x.k === 'voc' && (x.ai || !topic && x.t === NAME)); if (s) { s.r = [...s.r.filter(x => x.w.trim()), ...r]; s.ai = 1; } else { const at = topic ? P.ly.findIndex(x => x.k === 'nt' && x.ai) : -1; P.ly.splice(at < 0 ? P.ly.length : at, 0, { k: 'voc', t: topic ? 'Từ vựng chủ đề' : NAME, ai: 1, r, q: [] }); }
    }); return n;
  }
  /* vừa sửa vài chữ thì vẫn là bài đó */
  const near = (a, b) => { const A = new Set(low(a).split(' ')), B = low(b).split(' '); return B.filter(w => A.has(w)).length >= B.length * 0.8; };
  /* lưu vào Từ điển: từ chưa có thì thêm, có mà trống nghĩa thì điền ô trống; đã có nghĩa (cùng loại từ) thì giữ nguyên */
  const POS = { noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', conjunction: 'conj', 'phrasal verb': 'v.phr', 'noun phrase': 'n.phr', 'verb phrase': 'v.phr', 'adjective phrase': 'phrase', 'linking phrase': 'phrase' }, posOf = p => POS[low(p)] || low(p).slice(0, 20);
  async function save(client, rows) {
    const seen = new Set(), R = list(rows).map(x => ({ w: String(x.w || '').replace(/\s+/g, ' ').trim(), p: posOf(x.p), i: String(x.i || '').trim(), m: String(x.m || '').trim(), e: exs(x.e).map(z => text(z).replace(/\s+/g, ' ').trim()).join('\n'), lv: LV.includes(x.lv) ? x.lv : null, co: String(x.co || '').trim().slice(0, 800), tp: String(x.tp || '').trim() })).filter(x => x.w && x.w.length <= 80 && x.m && !seen.has(x.w.toLowerCase() + '|' + x.p) && seen.add(x.w.toLowerCase() + '|' + x.p));
    const ok = r => { if (r.error) throw r.error; return r.data; }, old = []; let n = 0; if (!R.length) return 0;
    const K = [...new Set(R.map(x => x.w.toLowerCase()))]; for (let i = 0; i < K.length; i += 50) old.push(...ok(await client.from('vocab_bank').select('id,word_key,pos,ipa,meaning_vi,example,level,topic,collocations').in('word_key', K.slice(i, i + 50))));
    const rest = (b, x) => ({ ...(b.level || !x.lv ? {} : { level: x.lv }), ...(b.topic || !x.tp ? {} : { topic: x.tp }), ...(b.collocations || !x.co ? {} : { collocations: x.co }) });
    for (const x of R) {
      const same = old.filter(b => b.word_key === x.w.toLowerCase()), b = same.find(z => posOf(z.pos) === x.p) || same.find(z => !z.pos || !x.p);
      if (b) { if (String(b.meaning_vi || '').trim()) { /* cùng nghĩa thì điền thêm ô còn trống, khác nghĩa thì để yên */ const z = rest(b, x); if (low(b.meaning_vi) === low(x.m) && Object.keys(z).length) { ok(await client.from('vocab_bank').update(z).eq('id', b.id)); Object.assign(b, z); } continue; } ok(await client.from('vocab_bank').update({ meaning_vi: x.m, meaning_status: 'approved', ...(b.ipa || !x.i ? {} : { ipa: x.i }), ...(b.example || !x.e ? {} : { example: x.e }), ...(b.pos || !x.p ? {} : { pos: x.p }), ...rest(b, x) }).eq('id', b.id)); b.meaning_vi = x.m; n++; continue; }
      const r = await client.from('vocab_bank').insert({ word: x.w, pos: x.p, kind: x.p === 'idiom' ? 'idiom' : /\s/.test(x.w) ? 'phrase' : 'word', ipa: x.i || null, meaning_vi: x.m, meaning_status: 'approved', example: x.e || null, ...rest({}, x) }); if (r.error && r.error.code === '23505') continue; ok(r); n++;
    }
    return n;
  }
  const SAY = { hard_no_key: 'Chưa có khóa AI trong Supabase nên chưa lấy được.', hard_busy: 'AI hết lượt, chưa lấy được. Lát nữa bấm lấy lại ở Lý thuyết.' }, say = e => SAY[e && e.message] || 'Chưa lấy được. Mở Lý thuyết bấm lấy lại.';
  root.GBExamHard = { NAME, ready: (S, i) => !off(S) && ready(S, i), one, ask, levels, more, lack, examples, lackEx, gather, put, kind, save, say, level, sentence, asked };
})(typeof window === 'undefined' ? globalThis : window);
