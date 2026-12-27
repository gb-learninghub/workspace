/* node --test tools/exam-check.test.mjs: bước Đề và đáp án (exam-check.js), dữ liệu bịa */
import test from 'node:test'; import assert from 'node:assert/strict'; import '../exam-import.js'; import '../exam-check.js';
const X = globalThis.GBExamImport, C = globalThis.GBExamCheck, q = (n, o = {}) => ({ n, stem: 'Fake ' + n + '?', opts: ['a', 'b', 'c', 'd'], key: 'A', exp: '', ...o }), doc = qs => ({ parts: [{ label: 'Phần 1', qs }] });
test('lời giải nằm đầu câu sau thì về đúng câu trước', () => {
  const d = C.tidy(doc([q(1, { key: '' }), q(2, { stem: 'Hướng dẫn giải<br>- Fake reason.<br>Đáp án: B<br>A ______ fake sentence.' })])), [a, b] = d.parts[0].qs;
  assert.equal(b.stem, 'A ______ fake sentence.'); assert.equal(a.exp, '- Fake reason.'); assert.equal(a.key, 'B');
});
test('đáp án đã có mà lời giải ghi khác thì giữ và báo', () => { const d = C.tidy(doc([q(1), q(2, { stem: 'Lời giải<br>Đáp án: C<br>Fake.' })])); assert.equal(d.parts[0].qs[0].key, 'A'); assert.match(C.look(d).map(x => x.t).join(), /hai đáp án khác nhau: câu 1/); });
test('câu thường không bị đụng tới', () => { const s = 'Giải thích<br>this word.'; assert.equal(C.tidy(doc([q(1), q(2, { stem: s })])).parts[0].qs[1].stem, s); });
test('báo câu thiếu, thiếu đáp án, thiếu lựa chọn, dính lời giải', () => {
  const t = C.look(doc([q(1), q(2), q(3, { key: '' }), q(5, { opts: ['a', 'b', 'c'] }), q(6, { stem: 'Fake? Lời giải: abc' })])).map(x => x.t).join('|');
  assert.match(t, /Thiếu câu 4/); assert.match(t, /Chưa có đáp án: câu 3/); assert.match(t, /Thiếu lựa chọn: câu 5/); assert.match(t, /dính lời giải: câu 6/); assert.deepEqual(C.look(doc([q(1), q(2)])), []);
});
test('chỉ dòng mở đầu phần đáp án thì cắt đúng chỗ', () => {
  const ps = ['I. Choose the best answer.', ...[1, 2, 3, 4, 5, 6].flatMap(n => [n + '. Fake sentence ' + n + ' has a ______.', 'A. red' + n + '\tB. blue' + n + '\tC. green' + n + '\tD. pink' + n]), 'THE END', '1. B', '2. C', '3. A', '4. D', '5. B', '6. C'].map(t => ({ t, s: [...t].map(() => ''), c: false })), i = ps.findIndex(p => p.t === 'THE END');
  const { de, key } = X.cutAt(ps, i), Q = X.parse('gs', de, key).parts.flatMap(P => P.qs); assert.equal(Q.map(x => x.key).join(''), 'BCADBC'); assert.equal(C.cuts('gs', ps)[0].i, i);
});
