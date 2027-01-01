/* Chạy: node --test tools/exam-hard.test.mjs   (dữ liệu giả; hàm Supabase chạy với AI giả, không gọi ra ngoài) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import { stripTypeScriptTypes } from 'node:module';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx = vm.createContext({ console }); ctx.window = ctx; vm.runInContext(read('exam-lesson.js'), ctx); vm.runInContext(read('exam-hard.js'), ctx); const H = ctx.GBExamHard, plain = x => JSON.parse(JSON.stringify(x));
const fill = 'The quiet farmers walk to the river every day and they talk about the weather. '.repeat(5), T1 = 'The fabricated story was hardly credible. ' + fill, T2 = 'They set up a (1) ______ to curb pollution. Smog is a hazard. ' + fill;
const part = (mode, t, qs = []) => ({ label: mode, mode, title: '', paras: t ? [{ h: t }] : [], qs }), q = stem => ({ stem, opts: ['one', 'two'] });
const doc = (...parts) => ({ format: 'gs', parts }), auto = S => S.parts.flatMap((P, i) => H.ready(S, i) ? H.one(S, i).filter(z => z.i === i) : []); /* bấm lần lượt từng phần có bài */

test('chỉ phần có bài đọc đủ dài; mỗi lượt một bài, tối đa 15 từ, bấm nữa thì gửi kèm từ đã có', async () => {
  const S = doc(part('list', '', [q('x')]), part('read', T1), part('cloze', T2), part('read', 'Too short.')); assert.deepEqual(plain(auto(S).map(z => z.i)), [1, 2]); assert.equal(H.ready({ ...S, format: 'ly' }, 1), false); assert.equal(H.auto, undefined);
  let b; const cl = { functions: { invoke: async (n, o) => { b = o.body; return { data: { items: [[{ f: 'credible', w: 'credible', p: 'adj', m: 'đáng tin' }]] } }; } } }; H.put(S, await H.ask(cl, 'GS9', H.one(S, 1))); assert.deepEqual([b.texts.length, b.max], [1, 15]);
  delete S.parts[1].ly[0].ai; await H.ask(cl, 'GS9', H.one(S, 1)); assert.ok(b.texts[0].skip.includes('credible')); H.put(S, [{ ...H.one(S, 1)[0], r: [{ w: 'hardly', m: 'x', p: '', i: '', e: '' }] }]); assert.deepEqual(plain(S.parts[1].ly.map(s => [s.r.length, s.ai])), [[2, 1]]); /* nối vào mục cũ, nhắc xem lại */
});
test('bỏ từ đang được hỏi nghĩa', () => { assert.deepEqual(plain(auto(doc(part('read', T1, [q('The word “credible” in paragraph 1 is closest in meaning to ____.'), q('The word <b>hardly</b> is OPPOSITE in meaning to'), q('What did “Tom Lee” do?')])))[0].skip), ['credible', 'hardly']); });
test('bài đọc: ví dụ của AI đứng trước, thiếu thì lấy câu ngắn trong bài, bỏ chữ A. đầu đoạn', async () => {
  const S = doc(part('read', T1)), cl = { functions: { invoke: async () => ({ data: { items: [[{ f: 'fabricated', w: 'fabricate', m: 'x', e: 'He fabricated a funny story.' }, { f: 'credible', w: 'credible', m: 'y' }]] } }) } }, r = await H.ask(cl, 'GS9', H.one(S, 0));
  assert.deepEqual(plain(r[0].r.map(x => x.e)), ['He fabricated a funny story.', 'The fabricated story was hardly credible.']);
  assert.equal(H.sentence('A. The plan was acclaimed by all.', 'acclaimed'), 'The plan was acclaimed by all.'); assert.equal(H.sentence('The ' + 'very '.repeat(20) + 'acclaimed plan won.', 'acclaimed'), '');
});
test('ví dụ là câu trong bài; câu còn chỗ trống thì bỏ', () => { assert.equal(H.sentence(T1, 'fabricated'), 'The fabricated story was hardly credible.'); assert.equal(H.sentence(T2, 'curb'), ''); assert.equal(H.sentence(T2, 'hazard'), 'Smog is a hazard.'); assert.equal(H.sentence('Dr. Lee paid $3.5 million for it. Fine.', 'paid'), 'Dr. Lee paid $3.5 million for it.'); });
test('mức theo chương trình', () => assert.deepEqual(['GS7', 'GS10', 'GS12', 'TN', 'IE', 'TO', 'GT'].map(H.level), ['A2', 'B1', 'B2', 'B2', 'B2', 'B1', 'B1']));
test('gắn đúng phần dù đã đổi chỗ, không trùng từ, quét lại thì nối vào mục chưa xem', () => {
  const S = doc(part('read', T1), part('cloze', T2)), L = auto(S), r = w => ({ w, p: '', i: '', m: 'x', e: '' }); S.parts.reverse(); assert.equal(H.put(S, L.map((z, i) => ({ ...z, r: [r(i ? 'curb' : 'credible'), r('hazard')] }))), 3);
  assert.deepEqual(plain(S.parts.map(P => P.ly[0].r.map(x => x.w))), [['curb'], ['credible', 'hazard']]); assert.equal(S.parts[0].ly[0].ai, 1); assert.equal(H.put(S, [{ i: 0, t: T2, r: [r('Curb'), r('smog')] }]), 1); assert.equal(S.parts[0].ly.length, 1);
  S.parts[1].paras = [{ h: 'Another text. ' + 'Completely different words appear now. '.repeat(20) }]; assert.equal(H.put(S, [{ i: 1, t: T1, r: [r('story')] }]), 0);
});

test('lưu Từ điển: không đè nghĩa đã có, khác loại từ thì thêm, lỗi thì báo', async () => {
  const W = [], B = [{ id: 1, word_key: 'set up', pos: 'phrasal verb', meaning_vi: 'lập' }, { id: 2, word_key: 'book', pos: 'noun', meaning_vi: 'sách' }]; let err = null;
  const client = { from: () => ({ select: () => ({ in: async () => ({ data: B, error: err }) }), insert: async r => { W.push(r); return {}; }, update: p => ({ eq: async (k, id) => { W.push([id, p]); return {}; } }) }) };
  assert.equal(await H.save(client, [{ w: 'Set up', p: 'v.phr', m: 'x' }, { w: 'book', p: 'v', m: 'đặt chỗ', e: 'Book a &amp; b.' }, { w: 'book', p: 'v', m: 'y' }, { w: 'empty', p: 'n', m: '' }]), 1); assert.deepEqual(plain(W), [{ word: 'book', pos: 'v', kind: 'word', ipa: null, meaning_vi: 'đặt chỗ', meaning_status: 'approved', example: 'Book a & b.' }]);
  err = new Error('x'); await assert.rejects(H.save(client, [{ w: 'a', m: 'b' }]));
});

const ie = (skill, parts, more) => ({ format: 'ie', skill, texts: [], parts, ...more }), grp = (t, qs = []) => ({ label: 'P', mode: 'read', title: '', paras: [], t, qs }), w1 = (w, e = '') => ({ w, p: '', i: '', m: 'x', e });
test('IELTS Reading: mỗi passage một lần quét, gắn ở nhóm đầu, bỏ từ là đáp án phải điền', () => {
  const S = ie('Reading', [grp(0), grp(0, [{ stem: '', opts: [], ans: 'River / rivers' }]), grp(1)], { texts: [{ title: 'A', paras: [{ h: T1 }] }, { title: 'B', paras: [{ h: T2 }] }] }), L = auto(S); assert.deepEqual(plain(L.map(z => [z.i, z.k])), [[0, 'read'], [2, 'read']]); assert.ok(L[0].skip.includes('river'));
  assert.equal(H.one(S, 1)[0].i, 0); S.parts.splice(0, 0, S.parts.pop()); assert.equal(H.put(S, L.map((z, i) => ({ ...z, r: [w1(i ? 'curb' : 'credible')] }))), 2); assert.deepEqual(plain(S.parts.map(P => (P.ly || []).map(s => s.r[0].w).join())), ['curb', 'credible', '']);
  assert.deepEqual(plain(ctx.GBLesson.packDoc(S).map(z => [z.i, z.t])), [[0, 'Passage 2'], [1, 'Passage 1']]); assert.equal(ctx.GBLesson.home(S, 2), 1);
});
test('IELTS Listening: quét lời thoại, chưa có lời thoại thì thôi; ví dụ không lấy từ lời thoại', async () => {
  const S = ie('Listening', [grp(0), grp(1)], { scr: [T1] }), L = auto(S); assert.deepEqual(plain(L.map(z => [z.i, z.k])), [[0, 'listen']]); assert.equal(H.one(S, 1).length, 0); let b;
  const r = await H.ask({ functions: { invoke: async (n, o) => { b = o.body; return { data: { items: [[{ f: 'credible', w: 'credible', p: 'adj', m: 'đáng tin', e: 'Her excuse sounded credible.' }]] } }; } } }, 'IE', L); assert.deepEqual([b.kind, b.level], ['listen', 'B2']); assert.equal(r[0].r[0].e, 'Her excuse sounded credible.');
});
test('Writing, Speaking: từ vựng chủ đề và bảng cấu trúc; lấy lại thì nối hàng, không trùng', () => {
  const S = ie('Writing', [{ label: 'Task 2', mode: 'read', title: '', paras: [{ h: 'Some people think children should learn to cook at school.' }], qs: [] }]), [J] = auto(S); assert.equal(J.k, 'writing'); const B = [['It is often argued that S + V', 'nêu ý kiến', 'It is often argued that <b>…']];
  assert.equal(H.put(S, [{ ...J, r: [w1('nutrition', 'Good nutrition matters.')], b: B }]), 2); assert.deepEqual(plain(S.parts[0].ly.map(s => [s.k, s.t, s.ai])), [['voc', 'Từ vựng chủ đề', 1], ['nt', 'Cấu trúc gợi ý', 1]]); assert.equal(S.parts[0].ly[1].b[0].tb[1][2].h, 'It is often argued that &lt;b&gt;…');
  assert.equal(H.put(S, [{ ...J, r: [w1('nutrition')], b: [...B, ['While S + V, S + V', 'nhượng bộ', 'x']] }]), 1); assert.equal(S.parts[0].ly[1].b[0].tb.length, 3);
  assert.equal(auto({ format: 'gs', type: 'Speaking', parts: [{ label: 'Part 1', lead: 'Home town', paras: [], qs: [{ stem: 'Where is your home town?' }] }, { label: 'Part 2', lead: '', paras: [], qs: [{ stem: '' }] }] }).map(z => z.k + z.i).join(), 'speaking0');
});

/* hàm vocab-hard */
let handler, teacher = true, sent = [], reply, keys; const bank = [{ id: 7, word: 'fabricate', pos: 'verb', ipa: '/f/', meaning_vi: 'bịa đặt' }, { id: 8, word: 'bank', pos: 'n', ipa: '/b/', meaning_vi: 'ngân hàng' }];
globalThis.__db = { createClient: () => ({ rpc: async () => ({ data: teacher }), from: () => { const a = {}; for (const k of ['select', 'eq', 'not', 'order']) a[k] = () => a; a.range = async () => ({ data: bank }); return a; } }) };
globalThis.Deno = { env: { get: k => keys[k] }, serve: f => { handler = f; } };
await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(read('supabase/functions/vocab-hard/index.ts')).replace(/^import .*$/m, 'const { createClient } = globalThis.__db;')));
globalThis.fetch = async (u, o) => { sent.push([String(u), JSON.parse(o.body)]); return reply(String(u)); };
const call = async body => { sent = []; const r = await handler(new Request('http://x', { method: 'POST', body: JSON.stringify(body) })); return [r.status, await r.json()]; }, say = o => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(o) } }] }));
test('hàm: từ có sẵn lấy nghĩa Từ điển, bỏ từ bịa, từ dễ, từ cấm', async () => {
  keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ p: 0, words: [{ f: 'credible', w: 'credible', lv: 'C1', pos: 'adjective', ipa: '/k/', vi: 'đáng tin' }, { f: 'fabricated', w: 'fabricate', lv: 'C1', b: 7, e: 'He fabricated a funny story.' }, { f: 'zorble', w: 'zorble', lv: 'C2', pos: 'n', ipa: '/z/', vi: 'x' }, { f: 'river', w: 'river', lv: 'A1', pos: 'n', ipa: '/r/', vi: 'sông' }, { f: 'hardly', w: 'hardly', lv: 'B2', pos: 'adv', ipa: '/h/', vi: 'hầu như không' }] }] });
  const [s, r] = await call({ level: 'B1', texts: [{ t: T1, skip: ['Hardly'] }] }); assert.equal(s, 200); assert.deepEqual(r.items, [[{ f: 'fabricated', w: 'fabricate', p: 'v', i: '/f/', m: 'bịa đặt', e: 'He fabricated a funny story.', lv: 'C1', own: 1 }, { f: 'credible', w: 'credible', p: 'adj', i: '/k/', m: 'đáng tin', e: '', lv: 'C1' }]]);
  assert.deepEqual(JSON.parse(sent[0][1].messages[1].content).passages[0].known.map(x => x.b), [7]);
});
test('hàm: hãng đầu lỗi thì sang hãng sau; hết lượt, thiếu khóa, không phải giáo viên', async () => {
  keys = { OPENAI_API_KEY: 'k', GROQ_API_KEY: 'g' }; reply = u => /openai\.com/.test(u) ? new Response('no', { status: 401 }) : say({ items: [] }); let r = await call({ texts: [{ t: T1 }] }); assert.equal(r[0], 200); assert.match(r[1].model, /^groq/); assert.equal(sent.length, 2);
  reply = () => new Response('slow', { status: 429 }); r = await call({ texts: [{ t: T1 }] }); assert.equal(r[1].error, 'busy'); keys = {}; r = await call({ texts: [{ t: T1 }] }); assert.equal(r[1].error, 'no_key'); teacher = false; r = await call({ texts: [{ t: T1 }] }); assert.equal(r[0], 403); assert.equal(sent.length, 0); teacher = true;
});
test('hàm: Writing trả từ và cấu trúc, Listening có câu ví dụ riêng', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ p: 0, words: [{ w: 'Nutrition', lv: 'B2', pos: 'noun', ipa: '/n/', vi: 'dinh dưỡng', e: 'Nutrition matters.' }, { w: 'cook', pos: 'verb', vi: 'nấu' }], forms: [{ f: 'It is often argued that S + V', vi: 'nêu ý kiến', e: 'x' }, { f: '', vi: 'y' }] }] });
  const [s, r] = await call({ kind: 'writing', level: 'B2', texts: [{ t: 'Children should learn to cook.', label: 'Task 2', skip: ['cook'] }] }); assert.equal(s, 200); assert.deepEqual(r.items, [[{ w: 'nutrition', p: 'n', i: '/n/', m: 'dinh dưỡng', e: 'Nutrition matters.', lv: 'B2' }]]); assert.deepEqual(r.forms, [[{ f: 'It is often argued that S + V', v: 'nêu ý kiến', e: 'x' }]]); assert.match(sent[0][1].messages[0].content, /IELTS Writing/); assert.equal(JSON.parse(sent[0][1].messages[1].content).tasks[0].part, 'Task 2');
  reply = () => say({ items: [{ p: 0, words: [{ f: 'fabricated', w: 'fabricate', lv: 'C1', b: 7, e: 'He fabricated an excuse.' }] }] }); const [, z] = await call({ kind: 'listen', level: 'B2', texts: [{ t: T1, skip: [] }] }); assert.equal(z.items[0][0].e, 'He fabricated an excuse.'); assert.match(sent[0][1].messages[0].content, /Never copy or paraphrase/);
});
test('hàm: Từ điển lớn, ba bài dài vẫn nhẹ CPU (lỗi 546 ngày 01/01/2027)', async () => {
  keys = { OPENAI_API_KEY: 'k' }; teacher = true; const was = bank.splice(0); for (let i = 0; i < 900; i++) bank.push({ id: i, word: i % 3 ? 'word' + i : 'two word' + i, pos: 'n', ipa: '', meaning_vi: 'x' }); bank.push({ id: 9001, word: 'carry out', pos: 'v.phr', ipa: '', meaning_vi: 'thực hiện' }, { id: 9002, word: 'study', pos: 'v', ipa: '', meaning_vi: 'học' });
  const t = ('They studied hard and then, carry out, tests. ' + fill).repeat(26).slice(0, 12000); reply = () => say({ items: [] }); const c0 = process.cpuUsage().user; await call({ texts: [{ t }, { t }, { t }] }); const ms = (process.cpuUsage().user - c0) / 1000; assert.ok(ms < 400, ms + ' ms');
  assert.deepEqual(JSON.parse(sent[0][1].messages[1].content).passages[0].known.map(x => x.b), [9001, 9002]); bank.splice(0, bank.length, ...was);
});
test('CEFR: hàm trả đúng thứ tự, mức lạ thì để trống; Từ điển trước, AI sau, không đè mức đã có', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ n: 1, lv: 'b2' }, { n: 0, lv: 'Z9' }] });
  const [s, r] = await call({ kind: 'level', words: [{ w: 'abc', m: 'x' }, { w: 'tackle', p: 'v', m: 'giải quyết' }] }); assert.equal(s, 200); assert.deepEqual(r.levels, ['', 'B2']); assert.equal(JSON.parse(sent[0][1].messages[1].content).words[1].vi, 'giải quyết'); assert.equal((await call({ kind: 'level', words: [] }))[0], 400);
  let asked; const cl = { from: () => ({ select: () => ({ in: async () => ({ data: [{ word_key: 'rise', pos: 'v', level: 'A2' }, { word_key: 'curb', pos: '', level: null }] }) }) }), functions: { invoke: async (n, o) => { asked = o.body; return { data: { levels: ['C1', ''] } }; } } };
  const R = [{ w: 'Rise', p: 'verb', m: 'tăng' }, { w: 'curb', p: 'v', m: 'kiềm chế' }, { w: 'old', p: 'adj', m: 'cũ', lv: 'A1' }, { w: 'zzz', p: '', m: '' }]; assert.equal(await H.levels(cl, R), 2); assert.deepEqual(R.map(x => x.lv || ''), ['A2', 'C1', 'A1', '']); assert.deepEqual(plain(asked.words.map(x => x.w)), ['curb', 'zzz']);
});
test('collocation, chủ đề: 5 đến 8 cụm, bỏ cụm trùng, chủ đề lạ thì bỏ, từ vốn là cụm thì không gắn; Từ điển trước, AI sau', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; const C = ['tackle a problem', 'Tackle a problem', 'tackle an issue', 'tackle', 'tackle crime', 'tackle poverty', 'tackle climate change', 'tackle a task', 'tackle head-on', 'tackle it well', 'tackle too many'].map(c => ({ c, vi: 'nghĩa' }));
  reply = () => say({ items: [{ n: 0, co: C, tp: 'society' }, { n: 1, co: C, tp: 'Lạ' }] }); const [s, r] = await call({ kind: 'more', words: [{ w: 'tackle', m: 'giải quyết' }, { w: 'carry out', m: 'x' }] }); assert.equal(s, 200);
  assert.deepEqual(r.more[0].co.split('\n').map(x => x.split(' - ')[0]), ['tackle a problem', 'tackle an issue', 'tackle crime', 'tackle poverty', 'tackle climate change', 'tackle a task', 'tackle head-on', 'tackle it well']); assert.equal(r.more[0].tp, 'Society'); assert.deepEqual(r.more[1], {}); assert.match(sent[0][1].messages[0].content, /5 to 8 common collocations[\s\S]*Mix the patterns/);
  let asked; const cl = { from: () => ({ select: () => ({ in: async () => ({ data: [{ word_key: 'rise', pos: 'v', topic: 'Economics', collocations: 'rise sharply - tăng mạnh', word_forms: 'rise (n) - sự tăng' }] }) }) }), functions: { invoke: async (n, o) => { asked = o.body; return { data: { more: [{ co: 'a b - c', tp: 'Law' }, { tp: 'Food' }] } }; } } };
  const R = [{ w: 'rise', p: 'v', m: 'tăng' }, { w: 'curb', p: 'v', m: 'x', tp: 'Media' }, { w: 'carry out', m: 'y' }, { w: 'ok', co: 'z', tp: 'Law', wf: 'okay (adj) - ổn' }]; assert.equal(await H.more(cl, R), 3); assert.deepEqual(R.map(x => [x.co || '', x.tp]), [['rise sharply - tăng mạnh', 'Economics'], ['a b - c', 'Media'], ['', 'Food'], ['z', 'Law']]); assert.deepEqual(plain(asked.words.map(x => x.w)), ['curb', 'carry out']);
});
test('IELTS: mỗi từ ba câu ví dụ, mỗi dòng một câu; điền bù giữ câu ngắn có sẵn làm câu đầu, câu dài thì thay', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ n: 0, e: ['One a.', 'Two  b.', 'Three c.', 'Four.'] }, { n: 1, e: 'Chỉ một câu.' }] }); 
  const [s, r] = await call({ kind: 'examples', words: [{ w: 'tackle', m: 'giải quyết' }, { w: 'curb', m: 'x' }] }); assert.equal(s, 200); assert.equal(r.examples[0], 'One a.\nTwo b.\nThree c.'); assert.equal(r.examples[1], 'Chỉ một câu.'); assert.match(sent[0][1].messages[0].content, /exactly three different English example sentences/);
  const bodies = [], cl = { functions: { invoke: async (n, o) => { bodies.push(o.body); return { data: { examples: (o.body.words || []).map(() => 'E1.\nE2.\nE3.'), items: [[]] } }; } } }, long = 'This sentence has far more than fourteen words in it because it was copied from the reading passage itself.';
  const R = [{ w: 'a', m: 'x', e: 'Short one here.' }, { w: 'b', m: 'x', e: long }, { w: 'c', m: 'x', e: '1\n2\n3' }]; assert.equal(await H.examples(cl, R), 2); assert.deepEqual(R.map(x => x.e), ['Short one here.\nE2.\nE3.', 'E1.\nE2.\nE3.', '1\n2\n3']);
  await H.ask(cl, 'IE', [{ i: 0, t: 'a b c', k: 'read', skip: [] }]); await H.ask(cl, 'GS11', [{ i: 0, t: 'a b c', k: 'read', skip: [] }]); assert.deepEqual(bodies.slice(1).map(b => b.ex), [3, undefined]);
});
test('hàm: chữ đơn không mang loại từ của cụm, lời dặn đòi nghĩa gốc trước', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ p: 0, words: [{ f: 'credible', w: 'credible', lv: 'C1', pos: 'n.phr', vi: 'đáng tin' }] }] });
  const [s, r] = await call({ texts: [{ t: T1 }] }); assert.equal(s, 200); assert.equal(r.items[0][0].p, 'n'); assert.match(sent[0][1].messages[0].content, /core dictionary meaning/);
});
test('không quét dư: cụm vào collocation của từ, cụm động từ giữ riêng, không quá tám cụm', () => {
  const R = L => L.map(([w, p, co]) => ({ w, p, m: 'nghĩa ' + w, ...(co ? { co } : {}) })), names = L => plain(L.map(x => x.w));
  const A = R([['economic perspective', 'n.phr'], ['perspective', 'n'], ['urgent measures', 'n.phr'], ['measure', 'n', 'take measures - x'], ['opt for', 'v.phr'], ['global warming', 'n.phr']]); const g = H.gather(A, []);
  assert.deepEqual(names(g), ['perspective', 'measure', 'opt for', 'global warming']); assert.equal(g[0].co, 'economic perspective - nghĩa economic perspective'); assert.equal(g[1].co, 'take measures - x\nurgent measures - nghĩa urgent measures');
  const old = R([['glacier', 'n', 'a\nb\nc\nd\ne\nf\ng\nh'], ['carbon dioxide', 'n.phr']]); assert.deepEqual(names(H.gather(R([['melt glacier', 'n.phr'], ['carbon', 'n'], ['tackle', 'v']]), old)), ['tackle']); assert.equal(old[0].co, 'a\nb\nc\nd\ne\nf\ng\nh');
});
test('Writing, Speaking: lấy từ Từ điển theo chủ đề, cấu trúc từ đề trước, không gắn dấu AI; AI thêm sau thì nối vào', async () => {
  const B = [['traffic', 'Transport'], ['pesticide', 'Environment'], ['layover', 'Transport', 'B2'], ['customs', 'Transport', 'A2'], ['fire (pottery)', 'Transport'], ['commuter', 'Transport']].map(([word, topic, level], i) => ({ id: i, word, topic, level: level || null, pos: 'noun', meaning_vi: 'nghĩa', example: word === 'commuter' ? 'Commuters need cheap public buses in cities.' : '' })), tb = [['Cấu trúc', '', ''], ['<b>It is often argued that ...</b>', 'nêu ý kiến', 'x']].map(r => r.map(h => ({ h })));
  const from = n => { const r = { select: () => r, eq: () => r, not: () => r, neq: () => r, order: () => r, limit: async () => ({ data: [{ id: 9, parts: [{ label: 'Task 2', ly: [{ k: 'nt', t: 'Cấu trúc gợi ý', b: [{ tb }] }] }] }] }), range: async () => ({ data: B }) }; return r; };
  const S = { format: 'ie', skill: 'Writing', texts: [], parts: [{ label: 'Task 2', t: 0, paras: [{ h: 'Cities should make public buses free to reduce traffic. Do you agree?' }], qs: [] }] }, L = H.one(S, 0), got = await H.bank({ from }, { id: 1, program: 'IE', part: 'Writing' }, L);
  assert.deepEqual(plain(got[0].r.map(x => x.w)), ['traffic', 'commuter', 'layover']); assert.equal(H.tipped(S.parts[0]), false); assert.equal(H.put(S, got), 4); assert.equal(H.tipped(S.parts[0]), true);
  assert.deepEqual(plain(S.parts[0].ly.map(s => [s.t, s.ai || 0, s.r ? s.r.length : s.b[0].tb.length])), [['Từ vựng chủ đề', 0, 3], ['Cấu trúc gợi ý', 0, 2]]);
  H.put(S, [{ ...H.one(S, 0)[0], r: [{ w: 'congestion', m: 'tắc nghẽn', p: 'n', i: '', e: '' }], b: [['While ..., ...', 'x', 'y']] }]); assert.deepEqual(plain(S.parts[0].ly.map(s => [s.t, s.ai, s.r ? s.r.length : s.b[0].tb.length])), [['Từ vựng chủ đề', 1, 4], ['Cấu trúc gợi ý', 1, 3]]);
});
test('cùng gốc khác từ loại thì gom một hàng, từ gặp trước là từ chính; không đoán theo đuôi chữ', () => {
  const r = (w, p, wf) => ({ w, p, m: 'nghĩa ' + w, ...(wf ? { wf } : {}) }), g = H.gather([r('pollute', 'v', 'pollution (n) - sự ô nhiễm'), r('pollution', 'n', 'pollutant (n) - chất gây ô nhiễm'), r('general', 'adj'), r('generate', 'v'), r('well-being', 'n', 'well (adv) - tốt')], []);
  assert.deepEqual(plain(g.map(x => x.w)), ['pollute', 'general', 'generate', 'well-being']); assert.equal(g[0].wf, 'pollution (n) - sự ô nhiễm\npollutant (n) - chất gây ô nhiễm'); assert.deepEqual(plain(H.fam(g[3])), ['well']);
  const old = [r('economy', 'n')]; assert.equal(H.gather([r('economic', 'adj', 'economy (n) - nền kinh tế')], old).length, 0); assert.equal(old[0].wf, 'economic (adj) - nghĩa economic');
});
test('Word form không lộ từ đang bị hỏi; đã có trong Word form thì lượt sau không lấy nữa', async () => {
  const S = doc(part('read', T1, [q('The word “credibility” is closest in meaning to')])); let b; const cl = { functions: { invoke: async (n, o) => { b = o.body; return { data: { items: [[{ f: 'hardly', w: 'hardly', m: 'x', p: 'adv', wf: 'credibility (n) - x\nhard (adj) - khó' }]] } }; } } };
  H.put(S, await H.ask(cl, 'GS9', H.one(S, 0))); assert.equal(S.parts[0].ly[0].r[0].wf, 'hard (adj) - khó'); await H.ask(cl, 'GS9', H.one(S, 0)); assert.deepEqual([...b.texts[0].skip].sort(), ['credibility', 'hard', 'hardly']);
});
test('TN THPT, V-ACT: một lần quét hết các bài đọc, chung một lý thuyết ở phần đầu, đúng thứ tự bài', async () => {
  const long = T2 + fill.repeat(4), S = { ...doc(part('list', '', [q('The word “smog” is closest in meaning to')]), part('read', T1), part('cloze', long), part('read', T1.replace('fabricated', 'invented')), part('read', T1.replace('fabricated', 'dubious'))), format: 'tn' }, L = H.one(S, 3);
  assert.deepEqual(plain(L.map(z => [z.i, z.max])), [[1, 8], [2, 12], [3, 8], [4, 8]]); assert.ok(L.every(z => z.skip.includes('smog'))); const sent = []; let k = 0;
  const cl = { functions: { invoke: async (n, o) => { sent.push(o.body.texts); return { data: { items: o.body.texts.map(() => [{ f: 'x', w: 'word' + 'abcd'[k++], m: 'y' }]) } }; } } }, got = await H.ask(cl, 'TN', L); assert.deepEqual(plain(sent.map(t => t.map(z => z.max))), [[8, 12, 8], [8]]); assert.ok(sent[1][0].skip.includes('worda'));
  assert.equal(H.put(S, got), 4); assert.deepEqual(plain(S.parts.map(P => (P.ly || []).map(s => s.r.map(x => x.w).join()).join('|'))), ['worda,wordb,wordc,wordd', '', '', '', '']); assert.deepEqual(plain(ctx.GBLesson.packDoc(S).map(z => [z.i, z.t])), [[0, 'Toàn đề']]);
  let n = 0; const half = await H.ask({ functions: { invoke: async (a, o) => n++ ? { error: {} } : { data: { items: o.body.texts.map(() => []) } } } }, 'TN', L); assert.deepEqual([half.length, half.cut], [3, 1]);
});
test('TN THPT: lý thuyết nằm rải ở nhiều phần thì dồn về phần đầu, không mất từ, mục cùng tên nhập một', () => {
  const v = (t, ...w) => ({ k: 'voc', t, r: w.map(x => w1(x)), q: [] }), S = { ...doc(part('read', T1), part('read', T2), part('read', T1)), format: 'va' }; S.parts[1].ly = [v('Từ khó', 'a1', 'b1')]; S.parts[2].ly = [v('Từ khó', 'B1', 'c1'), { k: 'gr', t: 'Thì', q: [] }];
  ctx.GBLesson.unite(S); assert.deepEqual(plain(S.parts.map(P => (P.ly || []).map(s => s.t + (s.r || []).map(x => x.w).join()))), [['Từ khóa1,b1,c1', 'Thì'], [], []]); assert.equal(ctx.GBLesson.mate(S, S.parts[0]), S.parts[1]);
  const G = doc(part('read', T1), part('read', T2)); G.parts[1].ly = [v('x', 'a1')]; ctx.GBLesson.unite(G); assert.equal(G.parts[0].ly, undefined);
});
test('hàm: Word form kèm từng từ, bỏ dạng trùng và loại từ lạ, số từ theo từng bài; Từ điển có sẵn thì dùng', async () => {
  teacher = true; keys = { OPENAI_API_KEY: 'k' }; bank[0].word_forms = 'fabrication (n) - sự bịa đặt'; const wf = [{ w: 'credibility', pos: 'noun', vi: 'sự đáng tin' }, { w: 'credible', pos: 'adj', vi: 'x' }, { w: 'two words', pos: 'n', vi: 'x' }, { w: 'zz', pos: 'prep', vi: 'x' }, { w: 'credibly', pos: 'adv', vi: '' }];
  reply = () => say({ items: [{ p: 0, words: [{ f: 'fabricated', w: 'fabricate', lv: 'C1', b: 7, wf }, { f: 'credible', w: 'credible', lv: 'C1', pos: 'adj', vi: 'đáng tin', wf }, { f: 'hardly', w: 'hardly', lv: 'B2', pos: 'adv', vi: 'x' }] }] });
  const [, r] = await call({ level: 'B1', max: 10, texts: [{ t: T1, max: 2 }] }); assert.deepEqual(r.items[0].map(x => x.wf), ['fabrication (n) - sự bịa đặt', 'credibility (n) - sự đáng tin']); assert.equal(JSON.parse(sent[0][1].messages[1].content).passages[0].max, 2); assert.match(sent[0][1].messages[0].content, /word family/); delete bank[0].word_forms;
  reply = () => say({ items: [{ n: 0, wf }] }); const [, m] = await call({ kind: 'more', words: [{ w: 'credible', p: 'adj', m: 'x' }] }); assert.equal(m.more[0].wf, 'credibility (n) - sự đáng tin');
});

test('ba mục: Từ vựng, Phrasal verb, Collocation; bảng cũ tự tách, mục tự soạn để yên', () => {
  const w = (w, p) => ({ w, p, i: '', m: 'nghĩa ' + w, e: '' }), view = S => plain(S.parts[0].ly.map(s => [s.t, s.ai || 0, s.r.map(x => x.w).join()])), go = (S, ...r) => H.put(S, [{ ...H.one(S, 0)[0], r }]);
  const mix = [w('raise awareness', 'v.phr'), w('carry out', 'v.phr'), w('hazard', 'n'), w('a drop in the ocean', 'idiom'), w('run out of', 'v.phr'), w('renewable energy', 'n.phr'), w('look down on sb', 'v.phr'), w('at risk', 'phrase')];
  const A = doc(part('read', T1)); assert.equal(go(A, ...mix), 8); const want = [['Từ vựng', 1, 'hazard'], ['Phrasal verb', 1, 'carry out,run out of,look down on sb'], ['Collocation', 1, 'raise awareness,a drop in the ocean,renewable energy,at risk']]; assert.deepEqual(view(A), want);
  /* mục trống không tạo; mục thêm sau vẫn đúng thứ tự; đổi tên mục vẫn nối đúng chỗ; chỉ mục có từ mới mới nhắc xem */
  const B = doc(part('read', T1)); go(B, w('raise awareness', 'v.phr')); assert.deepEqual(view(B).map(x => x[0]), ['Collocation']); delete B.parts[0].ly[0].ai; B.parts[0].ly[0].t = 'Cụm hay'; go(B, w('hazard', 'n')); go(B, w('give up', 'v.phr'), w('on purpose', 'phrase'));
  assert.deepEqual(view(B), [['Từ vựng', 1, 'hazard'], ['Phrasal verb', 1, 'give up'], ['Cụm hay', 1, 'raise awareness,on purpose']]); delete B.parts[0].ly[2].ai; go(B, w('smog', 'n')); assert.deepEqual(view(B)[2], ['Cụm hay', 0, 'raise awareness,on purpose']);
  /* g còn nguyên sau khi lưu nháp, không vào bản đăng */
  assert.deepEqual(plain(ctx.GBLesson.clean(B.parts[0].ly, x => x).map(s => s.g)), ['w', 'p', 'c']); assert.ok(!/"g":/.test(JSON.stringify(ctx.GBLesson.packDoc(B))));
  /* bảng Từ khó đời trước: quét thêm thì cụm tách ra, phần đã xem không bị nhắc lại */
  const O = doc(part('read', T1)); O.parts[0].ly = [{ k: 'voc', t: 'Từ khó', r: [w('hazard', 'n'), w('carry out', 'v.phr'), w('raise awareness', 'v.phr')], q: [] }]; assert.equal(go(O, w('smog', 'n')), 1); assert.deepEqual(view(O), [['Từ vựng', 1, 'hazard,smog'], ['Phrasal verb', 0, 'carry out'], ['Collocation', 0, 'raise awareness']]);
  /* mục Từ vựng tự soạn: không đụng, mục AI mang tên Từ khó */
  const M = doc(part('read', T1)); M.parts[0].ly = [{ k: 'voc', t: 'Từ vựng', r: [w('smoke', 'n'), w('set up', 'v.phr')], q: [] }]; go(M, w('hazard', 'n'), w('give up', 'v.phr')); go(M, w('smog', 'n')); assert.deepEqual(view(M), [['Từ vựng', 0, 'smoke,set up'], ['Từ khó', 1, 'hazard,smog'], ['Phrasal verb', 1, 'give up']]);
});

/* ---- Ngữ pháp ---- */
const point = (t, x = [], o = {}) => ({ t, f: [{ l: 'Chủ động', h: 'N + **V-ing**' }], u: 'Dùng khi <rút> gọn.\nÝ hai.', s: 'Sau danh từ.', x, e: [{ a: 'The man **live** here.', b: 'The man **living** here.' }], ...o });
test('Ngữ pháp: một bài ba điểm, cả đề TN năm điểm một lần gọi, phần không có bài đọc thì quét câu của phần đó', async () => {
  const S = doc(part('read', T1), part('list', '', ['She ______ to school every day since she was six.', 'If I ______ you, I would accept the offer.'].map(q)), part('list', '', [q('x')])); S.parts[0].ly = [{ k: 'gr', t: 'Thì', q: [] }];
  const a = H.gram(S, 0), b = H.gram(S, 1); assert.deepEqual([a.i, a.max, a.quote, plain(a.skip)], [0, 3, true, ['Thì']]); assert.deepEqual([b.i, b.own, b.quote], [1, true, false]); assert.match(b.t, /since she was six/); assert.ok(!b.t.includes('fabricated')); assert.equal(H.gram(S, 2), null);
  const W = { ...doc(part('read', T1), part('list', '', [q('Mẫu')]), part('cloze', T2)), format: 'tn' }, w = H.gram(W, 1); assert.deepEqual([w.i, w.max, w.all], [0, 5, true]); assert.ok(w.t.includes('fabricated') && w.t.includes('Smog')); let n = 0, body; const cl = { functions: { invoke: async (f, o) => { n++; body = [f, o.body]; return { data: { points: [point('Câu bị động')] } }; } } };
  const got = await H.askGram(cl, 'TN', w); assert.equal(n, 1); assert.deepEqual([body[0], body[1].level, body[1].max, body[1].quote], ['grammar-hard', 'B2', 5, 1]); assert.equal(H.putGram(W, got), 1); assert.equal(W.parts[0].ly[0].t, 'Câu bị động'); assert.equal(W.parts[0].ly[0].ai, 1);
  assert.equal(H.gramOn({ format: 'ie', skill: 'Writing', parts: [] }), false); assert.equal(H.gram({ format: 'ie', skill: 'Listening', parts: [part('list', '', [q('x')])] }, 0), null);
  const I = { format: 'ie', skill: 'Listening', scr: [fill], parts: [part('list', '', [q('x')])] }; assert.equal(H.gram(I, 0).quote, false);
});
test('Ngữ pháp TN, V-ACT: gửi kèm câu hỏi của đề, không gửi câu đọc hiểu; ví dụ gần giống câu hỏi thì bỏ', async () => {
  const err = 'The students who <u>was</u> late yesterday had to stay after class.', S = { ...doc(part('list', '', [q('If I ______ you, I would accept the offer.'), q(err)]), part('read', T1, [q('What is the main idea of the passage?')]), part('cloze', T2, [{ stem: '', opts: ['which pollutes', 'polluting'] }])), format: 'va' }, z = H.gram(S, 1);
  assert.match(z.items, /If I ______ you/); assert.match(z.items, /which pollutes \/ polluting/); assert.ok(!z.items.includes('main idea')); let body; const X = h => ({ h, v: 'x' }), cl = { functions: { invoke: async (f, o) => { body = o.body; return { data: { points: [point('Hòa hợp chủ vị', [X('The students who **were** late yesterday had to stay after class.'), X('If I **were** you, I would accept the offer.'), X('People who **are** kind make good friends.')], { e: [{ a: 'The students who **was** late yesterday had to stay.', b: 'The students who **were** late yesterday had to stay.' }, { a: 'He **like** tea.', b: 'He **likes** tea.' }] })] } }; } } };
  const g = await H.askGram(cl, 'DGNL', z); assert.equal(body.items, z.items); assert.deepEqual(plain(g.g[0].x.map(x => x.h)), ['People who <b>are</b> kind make good friends.']); assert.deepEqual(plain(g.g[0].e.map(x => x.b)), ['He <b>likes</b> tea.']);
  /* đề chỉ có câu lẻ vẫn quét được, gắn vào lý thuyết chung */
  const O = { ...doc(part('list', '', [q('x')]), part('list', '', Array.from({ length: 6 }, (_, i) => q('Number ' + i + ' ______ is a sentence here.')))), format: 'tn' }, o = H.gram(O, 1); assert.deepEqual([o.i, o.t, o.quote], [0, '', false]); assert.equal(H.putGram(O, { ...o, g: g.g }), 1); assert.equal(O.parts[0].ly.length, 1);
});
test('Ngữ pháp: chữ đậm đúng thẻ, thẻ lạ thành chữ; ví dụ lộ đáp án bị bỏ; nối sau mục Ngữ pháp, không trùng tên', async () => {
  const S = doc(part('read', T1, [{ stem: 'The story is ____ .', opts: [], ans: 'fabricated' }, q('She ______ to school every day.')])), z = H.gram(S, 0);
  const P = [point('Câu bị động', [{ h: 'The **fabricated** story was hardly credible.', v: 'x' }, { h: 'The quiet farmers **walk** to the river every day and they talk about the weather.', v: 'trích được' }, { h: 'She **goes** to school every day.', v: 'x' }, { h: 'He (1) ___ it.', v: 'x' }, { h: 'My bike **was** repaired.', v: 'mới' }])], cl = { functions: { invoke: async () => ({ data: { points: P } }) } };
  const g = await H.askGram(cl, 'GS9', z), s = plain(g.g[0]); assert.deepEqual(s.x.map(x => x.v), ['trích được', 'mới']); assert.equal(s.f[0].h, 'N + <b>V-ing</b>'); assert.equal(s.u, 'Dùng khi &lt;rút&gt; gọn.<br>Ý hai.'); assert.equal(s.e[0].b, 'The man <b>living</b> here.');
  /* không được trích (lời thoại, câu hỏi) thì câu có trong bài cũng bỏ */
  assert.deepEqual(plain((await H.askGram(cl, 'GS9', { ...z, quote: false })).g[0].x.map(x => x.v)), ['mới']);
  S.parts[0].ly = [{ k: 'voc', t: 'Từ vựng', r: [], q: [] }, { k: 'gr', t: 'Thì', q: [] }, { k: 'nt', t: 'Mẹo', b: [], q: [] }]; assert.equal(H.putGram(S, g), 1); assert.equal(H.putGram(S, g), 0); assert.deepEqual(plain(S.parts[0].ly.map(x => x.t)), ['Từ vựng', 'Thì', 'Câu bị động', 'Mẹo']);
  assert.equal(plain(ctx.GBLesson.clean(S.parts[0].ly, x => x))[2].ai, 1); S.parts[0].ly = ctx.GBLesson.clean(S.parts[0].ly, x => x); assert.ok(!/"ai"/.test(JSON.stringify(ctx.GBLesson.packDoc(S)))); S.parts[0].paras = [{ h: 'Completely different words. '.repeat(20) }]; assert.equal(H.putGram(S, { ...g, g: [{ ...g.g[0], t: 'Khác' }] }), 0);
  await assert.rejects(H.askGram({ functions: { invoke: async () => ({ error: { context: new Response('{"error":"busy"}') } }) } }, 'GS9', z), /hard_busy/);
});
test('Hàm grammar-hard: chỉ giáo viên, lọc điểm đã có, điểm thiếu công thức, không quá số điểm', async () => {
  const was = handler, old = globalThis.fetch, k0 = keys.OPENAI_API_KEY, db0 = globalThis.__db; keys.OPENAI_API_KEY = 'k'; let teacher = true, sent; globalThis.__db = { createClient: () => ({ rpc: async () => ({ data: teacher }) }) };
  try {
    await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(read('supabase/functions/grammar-hard/index.ts')).replace(/^import .*$/m, 'const { createClient } = globalThis.__db;'))); const fn = handler, raw = (t, o) => ({ t, f: [{ l: '', h: 'S + V' }], u: ['một', 'hai'], s: ['dấu'], x: [{ en: 'I **am** here.', vi: 'Tôi ở đây.' }], e: [{ a: 'x', b: 'x' }, { a: 'I is.', b: 'I am.' }], ...o });
    globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ points: [raw('thì hiện tại'), raw('Bị động'), raw('Thiếu', { f: [] }), raw('bị động'), raw('Đảo ngữ'), raw('So sánh')] }) } }] })); };
    const go = b => fn(new Request('http://x', { method: 'POST', body: JSON.stringify(b) })), r = await (await go({ text: 'A text.', level: 'B2', max: 2, skip: ['Thì hiện tại'], quote: 1 })).json(); assert.deepEqual(r.points.map(p => p.t), ['Bị động', 'Đảo ngữ']); assert.deepEqual([r.points[0].u, r.points[0].x[0].h, r.points[0].e.length], ['một\nhai', 'I **am** here.', 1]); assert.match(sent.messages[0].content, /copied word for word/);
    await go({ items: 'Q1', quote: 1 }); assert.match(sent.messages[0].content, /exam questions with their options/); assert.ok(!/copied word for word/.test(sent.messages[0].content)); assert.equal(JSON.parse(sent.messages[1].content).questions, 'Q1');
    await go({ text: 'A text.' }); assert.ok(!/exam questions with/.test(sent.messages[0].content)); assert.match(sent.messages[0].content, /Never copy, complete or paraphrase/); assert.equal((await go({ text: ' ' })).status, 400); teacher = false; assert.equal((await go({ text: 'A' })).status, 403);
  } finally { handler = was; globalThis.fetch = old; globalThis.__db = db0; if (k0 === undefined) delete keys.OPENAI_API_KEY; else keys.OPENAI_API_KEY = k0; }
});
