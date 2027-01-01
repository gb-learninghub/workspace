/* Chạy: node --test tools/exam-theory.test.mjs   (dữ liệu giả, không có tài liệu thật) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console }); for (const f of ['exam-import.js', 'exam-split.js', 'exam-theory.js']) vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const T = ctx.GBExamTheory, X = ctx.GBExamImport, SP = ctx.GBExamSplit, plain = x => JSON.parse(JSON.stringify(x)); let tn = 0;
/* '*chữ*' là đậm cả dòng */
const p = t => { const b = /^\*.*\*$/.test(t), s = b ? t.slice(1, -1) : t; return { t: s, s: [...s].map(() => b ? 'b' : ''), c: [...s].map(() => '') }; };
const tb = rows => { const n = ++tn; return rows.flatMap((r, i) => r.flatMap((c, j) => [].concat(c).map(x => ({ ...(typeof x === 'string' ? p(x) : { ...p(''), ...x }), tb: [n, i, j] })))); };
const VO = u => tb([['New words', 'Meaning', 'Picture'], ['fakeword' + u, 'từ giả ' + u, { img: [{ b: new Uint8Array(4), type: 'image/png', w: 80 }] }], ['otherword' + u, 'từ khác', '']]);
const EXS = ['Exercise 1. Choose the best answer A, B, C or D.', '1. Fake ______ one.', 'A. a\tB. b\tC. c\tD. d', '2. Fake ______ two.', 'A. a\tB. b\tC. c\tD. d'].map(p);
const GR = ['*II. GRAMMAR*', '*1. Fake tense*', 'Công thức: S + fake + O.', 'Cách dùng: diễn tả việc giả.', 'Ví dụ:', 'Mark: How much is this?', '*2. Other tense*', 'Công thức: S + other + O.'].map(p);
const one = u => [p(`*UNIT ${u}: FAKE*`), p('*I. VOCABULARY*'), ...VO(u), ...GR, p('*III. BÀI TẬP*'), ...EXS];
test('lấy bảng từ, hình trong ô, ngữ pháp; bỏ bài tập', () => {
  const L = T.read(one(4)); assert.deepEqual(plain(L.map(z => [z.u, z.sc, z.label])), [[4, 'Từ vựng', 'Từ vựng'], [4, 'Ngữ pháp', 'Fake tense'], [4, 'Ngữ pháp', 'Other tense']]);
  const t = L[0].paras[0]; assert.equal(t.th, true); assert.equal(t.tb.length, 3); assert.equal(t.tb[1][2].img.length, 1); assert.match(L[1].paras.map(x => x.h).join('|'), /Công thức.*Mark: How much/); assert.ok(!/Fake ______|Exercise/.test(JSON.stringify(L.map(z => z.paras.map(x => x.h)))));
});
test('chỉ có bài tập thì không có lý thuyết', () => { assert.equal(T.read([p('*UNIT 4: FAKE*'), p('*I. VOCABULARY*'), ...EXS]).length, 0); assert.equal(T.read(EXS).length, 0); assert.equal(T.read(tb([['Câu', 'Đáp án'], ['1', 'A'], ['2', 'B']])).length, 0); });
test('bảng đôi xếp thành một, tên Unit nằm trong ô thì cắt bảng; mục sau không dính Unit cuối', () => {
  const H = ['Word', 'Meaning', 'Word', 'Meaning'], L = T.read([p('*A. VOCABULARY*'), ...tb([['UNIT 1: ONE'], H, ['a1', 'x', 'b1', 'y'], ['UNIT 2: TWO'], H, ['a2', 'x', 'b2', 'y']]), p('*B. GRAMMAR*'), p('*1. Fake tense*'), p('Công thức: S + fake + O nhé các em.')]);
  assert.deepEqual(plain(L.map(z => [z.u, z.label])), [[1, 'Từ vựng'], [2, 'Từ vựng'], [0, 'Fake tense']]); assert.deepEqual(plain(L[0].paras[0].tb.map(r => r.map(c => X.plain(c.h)))), [['Word', 'Meaning'], ['a1', 'x'], ['b1', 'y']]);
});
test('đọc thành nháp ly; hình trong ô đổi thành pic; bản học sinh', () => {
  const ps = one(4), r = X.split('ly', ps, 'x'); assert.ok(r.de && !r.key); const S = X.parse('ly', r.de, null); assert.equal(S.format, 'ly'); assert.equal(S.type, 'Lý thuyết'); assert.equal(S.parts.length, 3); const c = S.parts[0].paras[0].tb[1][2]; assert.equal(c.pic.length, 1); assert.ok(!c.img); assert.equal(X.holders(S).filter(h => h.pic).length, 1);
  c.pic[0].src = 'https://x.test/a.png'; const K = T.pack(S); assert.equal(K[0].b[0][0], 't'); assert.deepEqual(plain(K[0].b[0][2][1][2][1]), [['https://x.test/a.png', 80, 0]]); assert.equal(X.issues(S).filter(x => x.block).length, 0); assert.ok(X.issues({ ...S, parts: [{ ...S.parts[0], paras: [] }] }).some(x => x.block));
});
test('tách: mỗi Unit một nháp Lý thuyết, bài tập vẫn đủ và không lặp phần lý thuyết', () => {
  const B = T.blocks([...one(4), ...one(5)]), pl = SP.plan(B.rest, null); assert.equal(B.big, true); assert.deepEqual(plain(B.list.map(b => b.u)), ['Unit 04', 'Unit 04', 'Unit 04', 'Unit 05', 'Unit 05', 'Unit 05']); assert.equal(pl.blocks.reduce((n, b) => n + b.part.qs.length, 0), 4); assert.deepEqual(plain([...new Set(pl.blocks.map(b => b.u))]), ['Unit 04', 'Unit 05']); assert.ok(!/Công thức/.test(JSON.stringify(pl.blocks))); assert.equal(X.holders({ parts: B.list.map(b => b.part) }).filter(h => (h.pic || []).length).length, 2);
  const D = T.docs(B.list, { de: 'x' }); assert.deepEqual(plain(D.map(d => [d.u, d.sec, d.doc.format, d.doc.parts.length])), [['Unit 04', 'Lý thuyết', 'ly', 3], ['Unit 05', 'Lý thuyết', 'ly', 3]]);
});
test('file không có đề mục, không có câu hỏi: Bảo chọn Lý thuyết thì lấy hết', () => { const L = [p('Mệnh đề giả là một mệnh đề không có thật.'), p('Ta bỏ đại từ rồi đổi động từ thành dạng khác.')]; assert.equal(T.read(L).length, 0); assert.equal(X.parse('ly', L, null).parts[0].paras.length, 2); assert.throws(() => X.parse('ly', [p('')], null), /ly_empty/); });

/* Template Lý thuyết (Bảo yêu cầu 01/01/2027): dòng mốc ghi rõ kiểu, đề thi cũng nhận */
const LYT = () => [p('*Lý thuyết: Từ vựng (Fake food)*'), ...tb([['Từ', 'Từ loại', 'Nghĩa'], ['fakeword', 'n', 'từ giả']]), ...['*Lý thuyết: Ngữ pháp (Fake tense)*', '*Công thức*', 'Câu hỏi: Have + S + V3?', '*Ví dụ*', '1. She has faked. (Cô ấy giả vờ.)', '*Lỗi hay gặp*', 'She have faked. → She has faked.'].map(p)];
test('mốc Lý thuyết: lấy đúng kiểu, tên mục; đề thi và đáp án y nguyên', () => {
  const de = ['Read the following advertisement and mark the letter A, B, C or D to indicate the option that best fits each of the numbered blanks from 1 to 2.', 'Fake (1) ______ and (2) ______ here.', 'Question 1. A. a\tB. b\tC. c\tD. d', 'Question 2. A. a\tB. b\tC. c\tD. d', 'ANSWER KEY', 'Câu 1. B', 'Câu 2. C'].map(p);
  for (const f of ['gs', 'tn', 'va', 'to']) { const A = X.split(f, de, 'x'), B = X.split(f, [p('*Fake title*'), ...LYT(), ...de], 'x'); if (!A.de) continue; const t = T.blocks(B.de); assert.deepEqual(plain(t.list.map(b => [b.part.lk, b.sc, b.part.label])), [['voc', 'Từ vựng', 'Fake food'], ['gr', 'Ngữ pháp', 'Fake tense']]); assert.deepEqual(plain(t.rest.map(x => x.t).slice(-A.de.length)), plain(A.de.map(x => x.t))); assert.deepEqual(plain((B.key || []).map(x => x.t)), plain((A.key || []).map(x => x.t))); }
  assert.equal(T.tagged(de), false); assert.equal(T.read(LYT()).length, 2);
});
