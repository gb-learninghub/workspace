/* Chạy: node --test tools/exam-hard.test.mjs   (dữ liệu giả; hàm Supabase chạy với AI giả, không gọi ra ngoài) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import { stripTypeScriptTypes } from 'node:module';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx = vm.createContext({ console }); vm.runInContext(read('exam-hard.js'), ctx); const H = ctx.GBExamHard, plain = x => JSON.parse(JSON.stringify(x));
const fill = 'The quiet farmers walk to the river every day and they talk about the weather. '.repeat(5), T1 = 'The fabricated story was hardly credible. ' + fill, T2 = 'They set up a (1) ______ to curb pollution. Smog is a hazard. ' + fill;
const part = (mode, t, qs = []) => ({ label: mode, mode, title: '', paras: t ? [{ h: t }] : [], qs }), q = stem => ({ stem, opts: ['one', 'two'] });
const doc = (...parts) => ({ format: 'gs', parts });

test('tự quét: chỉ phần có bài đọc đủ dài, không IELTS, không khi đã có bảng từ', () => {
  const S = doc(part('list', '', [q('x')]), part('read', T1), part('cloze', T2), part('read', 'Too short.')); assert.deepEqual(plain(H.auto(S).map(z => z.i)), [1, 2]);
  assert.equal(H.auto({ ...S, format: 'ie' }).length, 0); S.parts[0].ly = [{ k: 'voc', r: [{ w: 'hobby' }] }]; assert.equal(H.auto(S).length, 0);
});
test('bỏ từ đang được hỏi nghĩa', () => { assert.deepEqual(plain(H.auto(doc(part('read', T1, [q('The word “credible” in paragraph 1 is closest in meaning to ____.'), q('The word <b>hardly</b> is OPPOSITE in meaning to'), q('What did “Tom Lee” do?')])))[0].skip), ['credible', 'hardly']); });
test('ví dụ là câu trong bài; câu còn chỗ trống thì bỏ', () => { assert.equal(H.sentence(T1, 'fabricated'), 'The fabricated story was hardly credible.'); assert.equal(H.sentence(T2, 'curb'), ''); assert.equal(H.sentence(T2, 'hazard'), 'Smog is a hazard.'); assert.equal(H.sentence('Dr. Lee paid $3.5 million for it. Fine.', 'paid'), 'Dr. Lee paid $3.5 million for it.'); });
test('mức theo chương trình', () => assert.deepEqual(['GS7', 'GS10', 'GS12', 'TN', 'TO', 'GT'].map(H.level), ['A2', 'B1', 'B2', 'B2', 'B1', 'B1']));
test('gắn đúng phần dù đã đổi chỗ, không trùng từ, quét lại thì nối vào mục chưa xem', () => {
  const S = doc(part('read', T1), part('cloze', T2)), L = H.auto(S), r = w => ({ w, p: '', i: '', m: 'x', e: '' }); S.parts.reverse(); assert.equal(H.put(S, L.map((z, i) => ({ ...z, r: [r(i ? 'curb' : 'credible'), r('hazard')] }))), 3);
  assert.deepEqual(plain(S.parts.map(P => P.ly[0].r.map(x => x.w))), [['curb'], ['credible', 'hazard']]); assert.equal(S.parts[0].ly[0].ai, 1); assert.equal(H.put(S, [{ i: 0, t: T2, r: [r('Curb'), r('smog')] }]), 1); assert.equal(S.parts[0].ly.length, 1);
  S.parts[1].paras = [{ h: 'Another text. ' + 'Completely different words appear now. '.repeat(20) }]; assert.equal(H.put(S, [{ i: 1, t: T1, r: [r('story')] }]), 0);
});

test('lưu Từ điển: không đè nghĩa đã có, khác loại từ thì thêm, lỗi thì báo', async () => {
  const W = [], B = [{ id: 1, word_key: 'set up', pos: 'phrasal verb', meaning_vi: 'lập' }, { id: 2, word_key: 'book', pos: 'noun', meaning_vi: 'sách' }]; let err = null;
  const client = { from: () => ({ select: () => ({ in: async () => ({ data: B, error: err }) }), insert: async r => { W.push(r); return {}; }, update: p => ({ eq: async (k, id) => { W.push([id, p]); return {}; } }) }) };
  assert.equal(await H.save(client, [{ w: 'Set up', p: 'v.phr', m: 'x' }, { w: 'book', p: 'v', m: 'đặt chỗ', e: 'Book a &amp; b.' }, { w: 'book', p: 'v', m: 'y' }, { w: 'empty', p: 'n', m: '' }]), 1); assert.deepEqual(plain(W), [{ word: 'book', pos: 'v', kind: 'word', ipa: null, meaning_vi: 'đặt chỗ', meaning_status: 'approved', example: 'Book a & b.' }]);
  err = new Error('x'); await assert.rejects(H.save(client, [{ w: 'a', m: 'b' }]));
});

/* hàm vocab-hard */
let handler, teacher = true, sent = [], reply, keys; const bank = [{ id: 7, word: 'fabricate', pos: 'verb', ipa: '/f/', meaning_vi: 'bịa đặt' }, { id: 8, word: 'bank', pos: 'n', ipa: '/b/', meaning_vi: 'ngân hàng' }];
globalThis.__db = { createClient: () => ({ rpc: async () => ({ data: teacher }), from: () => { const a = {}; for (const k of ['select', 'eq', 'not', 'order']) a[k] = () => a; a.range = async () => ({ data: bank }); return a; } }) };
globalThis.Deno = { env: { get: k => keys[k] }, serve: f => { handler = f; } };
await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(read('supabase/functions/vocab-hard/index.ts')).replace(/^import .*$/m, 'const { createClient } = globalThis.__db;')));
globalThis.fetch = async (u, o) => { sent.push([String(u), JSON.parse(o.body)]); return reply(String(u)); };
const call = async body => { sent = []; const r = await handler(new Request('http://x', { method: 'POST', body: JSON.stringify(body) })); return [r.status, await r.json()]; }, say = o => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(o) } }] }));
test('hàm: từ có sẵn lấy nghĩa Từ điển, bỏ từ bịa, từ dễ, từ cấm', async () => {
  keys = { OPENAI_API_KEY: 'k' }; reply = () => say({ items: [{ p: 0, words: [{ f: 'credible', w: 'credible', lv: 'C1', pos: 'adjective', ipa: '/k/', vi: 'đáng tin' }, { f: 'fabricated', w: 'fabricate', lv: 'C1', b: 7 }, { f: 'zorble', w: 'zorble', lv: 'C2', pos: 'n', ipa: '/z/', vi: 'x' }, { f: 'river', w: 'river', lv: 'A1', pos: 'n', ipa: '/r/', vi: 'sông' }, { f: 'hardly', w: 'hardly', lv: 'B2', pos: 'adv', ipa: '/h/', vi: 'hầu như không' }] }] });
  const [s, r] = await call({ level: 'B1', texts: [{ t: T1, skip: ['Hardly'] }] }); assert.equal(s, 200); assert.deepEqual(r.items, [[{ f: 'fabricated', w: 'fabricate', p: 'v', i: '/f/', m: 'bịa đặt', own: 1 }, { f: 'credible', w: 'credible', p: 'adj', i: '/k/', m: 'đáng tin' }]]);
  assert.deepEqual(JSON.parse(sent[0][1].messages[1].content).passages[0].known.map(x => x.b), [7]);
});
test('hàm: hãng đầu lỗi thì sang hãng sau; hết lượt, thiếu khóa, không phải giáo viên', async () => {
  keys = { OPENAI_API_KEY: 'k', GROQ_API_KEY: 'g' }; reply = u => /openai\.com/.test(u) ? new Response('no', { status: 401 }) : say({ items: [] }); let r = await call({ texts: [{ t: T1 }] }); assert.equal(r[0], 200); assert.match(r[1].model, /^groq/); assert.equal(sent.length, 2);
  reply = () => new Response('slow', { status: 429 }); r = await call({ texts: [{ t: T1 }] }); assert.equal(r[1].error, 'busy'); keys = {}; r = await call({ texts: [{ t: T1 }] }); assert.equal(r[1].error, 'no_key'); teacher = false; r = await call({ texts: [{ t: T1 }] }); assert.equal(r[0], 403); assert.equal(sent.length, 0); teacher = true;
});
