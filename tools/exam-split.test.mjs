/* Chạy: node --test tools/exam-split.test.mjs   (dữ liệu giả, không có đề thật) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console }); for (const f of ['exam-import.js', 'exam-split.js']) vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const X = ctx.GBExamImport, S = ctx.GBExamSplit, J = x => JSON.parse(JSON.stringify(x));
const line = x => typeof x === 'string' ? { t: x, s: Array(x.length).fill('') } : { ...line(x.t), ...x, s: Array(x.t.length).fill('') }, mk = a => a.map(line);
const mc = (n, w) => [`${n}. Fake ${w} stem ${n} ______ here.`, `A. ${w}a${n}\tB. ${w}b${n}\tC. ${w}c${n}\tD. ${w}d${n}`], many = (k, w) => Array.from({ length: k }, (_, i) => mc(i + 1, w)).flat();
const text = 'Filler words make this sentence long enough to look like a passage. '.repeat(5);
const unit = (u, w) => [`UNIT ${u}: FAKE TOPIC`, 'I. VOCABULARY', 'Exercise 1. Choose the best answer A, B, C or D.', ...many(3, w + 'v'), 'II. GRAMMAR', 'Exercise 1. Choose the best answer A, B, C or D.', ...many(4, w + 'g'), 'KỸ NĂNG ĐỌC (READING SKILLS)', 'Read the passage and choose the best answer.', text, ...many(2, w + 'r')];
const keys = (u, L) => [`UNIT ${u}`, 'I. VOCABULARY', ...[1, 2, 3].map(n => `${n}. ${L}`), 'II. GRAMMAR', ...[1, 2, 3, 4].map(n => `${n}. ${L}`), 'READING', ...[1, 2].map(n => `${n}. ${L}`)];
const sum = p => J(p.blocks.map(b => [b.u, b.sec, b.part.qs.length, b.part.qs.map(q => q.key).join('')]));

test('chia theo Unit và đề mục, đáp án cuối file ghép đúng Unit', () => {
  const p = S.plan(mk([...unit(4, 'x'), ...unit(5, 'y'), 'ANSWER KEY', ...keys(4, 'B'), ...keys(5, 'C')]));
  assert.deepEqual(sum(p), [['Unit 04', 'Từ vựng', 3, 'BBB'], ['Unit 04', 'Ngữ pháp', 4, 'BBBB'], ['Unit 04', 'Đọc', 2, 'BB'], ['Unit 05', 'Từ vựng', 3, 'CCC'], ['Unit 05', 'Ngữ pháp', 4, 'CCCC'], ['Unit 05', 'Đọc', 2, 'CC']]); assert.ok(S.worth(p)); assert.equal(p.nokey, false);
});
test('key ở file riêng', () => assert.deepEqual(sum(S.plan(mk([...unit(4, 'x'), ...unit(5, 'y')]), mk([...keys(4, 'A'), ...keys(5, 'D')]))).map(x => x[3]), ['AAA', 'AAAA', 'AA', 'DDD', 'DDDD', 'DD']));
test('đáp án nằm ngay sau từng Unit', () => { const p = S.plan(mk([...unit(4, 'x'), 'KEY', ...keys(4, 'B').slice(1), ...unit(5, 'y'), 'KEY', ...keys(5, 'C').slice(1)])); assert.deepEqual(sum(p).map(x => x[0] + x[1] + x[3]), ['Unit 04Từ vựngBBB', 'Unit 04Ngữ phápBBBB', 'Unit 04ĐọcBB', 'Unit 05Từ vựngCCC', 'Unit 05Ngữ phápCCCC', 'Unit 05ĐọcCC']); });
test('không có key vẫn chia', () => { const p = S.plan(mk(unit(4, 'x'))); assert.equal(p.nokey, true); assert.equal(p.blocks.length, 3); });
test('bài tập tăng cường gom cả đề mục con; đề mục cùng kiểu thì ra khỏi', () => {
  const ex = ['Exercise 1. Choose the best answer A, B, C or D.', ...many(2, 'k')];
  assert.deepEqual(sum(S.plan(mk(['UNIT 4', 'I. VOCABULARY', ...ex, 'BÀI TẬP BỔ TRỢ', 'I. GRAMMAR', ...ex]))).map(x => x[1]), ['Từ vựng', 'Bài tập tăng cường']);
  assert.deepEqual(sum(S.plan(mk(['UNIT 4', 'I. VOCABULARY', ...ex, 'II. HOMEWORK', ...ex, 'III. GRAMMAR', ...ex]))).map(x => x[1]), ['Từ vựng', 'Bài tập tăng cường', 'Ngữ pháp']);
});
test('không đề mục thì theo dạng bài; cả file là Homework thì chia lại', () => { const p = S.plan(mk(['Homework', 'UNIT 4', 'Exercise 1. Give the correct form of the words in brackets.', '1. Her ______ is nice. (KIND)', '2. Such ______ here. (HAPPY)', 'Exercise 2. Rewrite the sentences without changing the meaning.', '1. Fake sentence one.', '2. Fake sentence two.'])); assert.deepEqual(sum(p).map(x => x[1]), ['Từ vựng', 'Viết']); });
test('lý thuyết không câu hỏi thì để chưa xếp', () => { const p = S.plan(mk(['UNIT 4', 'I. GRAMMAR', 'Exercise 1. Choose the best answer A, B, C or D.', ...many(2, 'k'), 'Exercise 2. Read the notes below.', text])); assert.equal(p.blocks[0].sec, 'Ngữ pháp'); assert.ok(p.blocks.slice(1).every(b => b.sec === '')); });
test('số Word tự đánh được thêm vào chữ', () => { const p = S.plan(mk(['UNIT 4', 'I. VOCABULARY', 'Exercise 1. Choose the odd one out.', ...[1, 2, 3].map(n => ({ t: `A. a${n}\tB. b${n}\tC. c${n}\tD. d${n}`, num: n + '.' }))])); assert.deepEqual(sum(p).map(x => x.slice(1, 3)), [['Từ vựng', 3]]); });
test('gom thành đề: số câu liền, số trong file giữ ở no', () => {
  const D = J(S.docs(S.plan(mk(['UNIT 4', 'I. VOCABULARY', 'Exercise 1. Choose the best answer A, B, C or D.', ...many(2, 'a'), 'Exercise 2. Choose the best answer A, B, C or D.', ...many(2, 'b')])).blocks, { de: 'f.docx', key: '' }));
  assert.equal(D.length, 1); assert.deepEqual(D[0].doc.parts.flatMap(P => P.qs.map(q => [q.n, q.no || q.n])), [[1, 1], [2, 2], [3, 1], [4, 2]]); assert.equal(D[0].doc.type, 'Từ vựng'); assert.equal(D[0].doc.nokey, true); assert.ok(!JSON.stringify(D).includes('"at"'));
});
test('câu lệnh, câu hỏi không bị coi là đề mục', () => { for (const t of ['Read the passage and answer the questions.', 'Viết lại câu sao cho nghĩa không đổi.', '1. Reading is ______ fun.', 'Do you like reading?', 'A. reading  B. writing', 'Listen and complete.']) assert.equal(S.headOf(t), null, t); for (const [t, k] of [['PRACTICE :VOCABULARY', 'Từ vựng'], ['Part A – Reading', 'Đọc'], ['KỸ NĂNG NGHE (LISTENING SKILLS)', 'Nghe'], ['B. NGỮ PHÁP', 'Ngữ pháp'], ['Vocabulary and Reading', '']]) assert.equal(S.headOf(t).sc, k, t); assert.equal(S.unitOf('Units 1-3'), 0); assert.equal(S.unitOf('UNIT 05: FOOD'), 5); });
/* ---- bài trộn từ vựng, ngữ pháp ---- */
const side = (...o) => S.sideOf({ opts: o });
test('nhận từng câu theo đáp án', () => {
  for (const o of [['go', 'goes', 'went', 'gone'], ['in', 'on', 'at', 'with'], ['a', 'an', 'the', 'Ø'], ['because', 'although', 'despite', 'so'], ['will rain', 'is going to rain', 'are going to rain', 'is raining'], ['taller', 'tall', 'tallest', 'more tall'], ['to make', 'making', 'make', 'to making'], ['how long it is', 'how long is it', 'it is how long', 'how it is long']]) assert.equal(side(...o), 'g', o.join());
  for (const o of [['pollution', 'solution', 'tradition', 'invention'], ['look after', 'look for', 'look at', 'look up'], ['apply', 'applicant', 'application', 'applying'], ['solve', 'support', 'invent', 'benefit'], ['price tag', 'checkout', 'wallet', 'shopping list']]) assert.equal(side(...o), 'v', o.join());
  for (const o of [['make', 'making', 'solve', 'solving'], ['part', 'over', 'on', 'place'], ['A', 'B']]) assert.equal(side(...o), '', o.join());
});
const MX = [['pollution', 'solution', 'tradition', 'invention'], ['go', 'goes', 'went', 'gone'], ['solve', 'support', 'invent', 'benefit'], ['in', 'on', 'at', 'with'], ['part', 'over', 'on', 'place'], ['is', 'are', 'was', 'were']], mix = MX.flatMap((o, i) => [`${i + 1}. Fake stem ${i + 1} ______ here.`, o.map((x, j) => 'ABCD'[j] + '. ' + x).join('\t')]);
test('bài trộn tách đôi, câu không chắc nằm trong ask, số câu và đáp án giữ đúng', () => {
  const p = S.plan(mk(['UNIT 4', 'Exercise 1. Choose the best answer A, B, C or D.', ...mix, 'KEY', '1A 2B 3C 4D 5A 6B'])); assert.deepEqual(sum(p), [['Unit 04', 'Từ vựng', 2, 'AC'], ['Unit 04', 'Ngữ pháp', 4, 'BDAB']]); assert.deepEqual(J(p.blocks.map(b => b.ask.map(q => q.n))), [[], [5]]); assert.equal(p.blocks[0].twin, p.blocks[1]);
  const D = J(S.docs(p.blocks, {})); assert.deepEqual(D.map(d => [d.sec, d.doc.parts[0].kind, d.doc.parts[0].qs.length]), [['Từ vựng', 'Từ vựng', 2], ['Ngữ pháp', 'Ngữ pháp', 4]]);
});
test('đề mục ghi rõ một bên, bài toàn một loại, bài đồng nghĩa: để nguyên', () => {
  assert.equal(S.plan(mk(['UNIT 4', 'I. GRAMMAR', 'Exercise 1. Choose the best answer A, B, C or D.', ...mix])).blocks.length, 1); assert.equal(S.plan(mk(['UNIT 4', 'Exercise 1. Choose the best answer A, B, C or D.', ...many(5, 'k')])).blocks.length, 1); assert.equal(S.plan(mk(['UNIT 4', 'Exercise 1. Choose the word closest in meaning to the underlined word.', ...mix])).blocks.length, 1);
});
/* ---- file theo Template: dòng "Dạng bài: Trắc nghiệm 1 đáp án" có chữ đáp án nhưng không phải đầu phần đáp án (lỗi 02/01/2027: mất 26 trên 28 bài) ---- */
test('dòng Dạng bài có chữ đáp án vẫn là đề, không mất bài nào', () => {
  const b = (n, w) => [`${n}. Fake ${w} stem ${n} ______ here.`, `A. ${w}a${n}\tB. ${w}b${n}\tC. ${w}c${n}\tD. ${w}d${n}`], T = t => 'Dạng bài: ' + t, L = ['Unit 7: Fake topic', T('Đọc hiểu (Nghe)'), 'Listen and choose the best answer A, B, C or D.', ...b(1, 'l'), ...b(2, 'l'), T('Trắc nghiệm 1 đáp án (Ngữ âm)'), 'Choose the word whose underlined part is pronounced differently.', ...b(3, 'p'), ...b(4, 'p'), T('Trắc nghiệm 1 đáp án (Ngữ pháp)'), 'Choose the correct answer.', ...b(5, 'g'), ...b(6, 'g'), T('Viết câu (Viết)'), 'Rewrite the sentences without changing the meaning.', '7. Fake sentence seven.', '8. Fake sentence eight.'];
  const p = S.plan(mk(L), mk(['ANSWER KEY', ...[1, 2, 3, 4, 5, 6].map(n => `${n}. B`), '7. One.', '8. Two.'])); assert.equal(p.blocks.length, 4); assert.deepEqual(J(p.blocks.flatMap(x => x.part.qs.map(q => q.n))), [1, 2, 3, 4, 5, 6, 7, 8]); assert.ok(p.blocks.every(x => x.u === 'Unit 07' && x.part.qs.every(q => q.key || q.ans)));
});
