/* Chạy: node --test tools/exam-same.test.mjs   (quét trùng, bổ sung câu từ file; đề giả) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const G = vm.createContext({ console, Date }); G.window = G; for (const f of ['exam-import.js', 'exam-ielts.js', 'exam-ops.js', 'exam-same.js']) vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), G);
const M = G.GBExamSame, O = G.GBExamOps, J = x => JSON.parse(JSON.stringify(x));
const q = (n, w, o = {}) => ({ n, stem: `Fake ${w} sentence number ${w}${n} has a ______ in it.`, opts: ['a' + n, 'b' + n, 'c' + n, 'd' + n], key: 'B', ans: '', exp: '', ev: '', clash: '', note: '', ...o });
const P = (Q, o = {}) => ({ label: 'Từ vựng', kind: 'Từ vựng', nd: 'Từ vựng', form: O.ONE, lead: 'Choose the best answer.', title: '', mode: 'list', paras: [], qs: Q, ...o }), GS = (...L) => ({ format: 'gs', type: 'Bài tập', parts: L, files: {}, notes: [] });
const long = w => Array.from({ length: 6 }, (_, i) => `The ${w} river number ${w}${i} runs through a quiet valley`).join('. ') + '.';

test('bổ sung: bỏ câu trùng, câu mới nối vào đúng phần, số chạy tiếp', () => {
  const S = GS(P([q(1, 'x'), q(2, 'x')])), D = GS(P([q(1, 'x', { stem: 'FAKE x sentence  number x1 has a ____ in it', opts: ['b1', 'a1', 'c1', 'd1'] }), q(2, 'x'), q(3, 'y'), q(4, 'y')])), E = M.extra(S, D);
  assert.equal(E.add, 2); assert.equal(E.dup, 2); assert.equal(D.parts[0].qs.length, 4); M.put(S, E); assert.equal(S.parts.length, 1); assert.deepEqual(J(S.parts[0].qs.map(z => z.n)), [1, 2, 3, 4]); assert.match(S.parts[0].qs[3].stem, /y4/);
});
test('cùng câu, khác đáp án thì vẫn là câu mới; file giống hệt thì không thêm gì', () => {
  const S = GS(P([q(1, 'x')])); assert.equal(M.extra(S, GS(P([q(1, 'x', { opts: ['p', 'q', 'r', 's'] })]))).add, 1); const E = M.extra(S, GS(P([q(1, 'x')]))); assert.equal(E.add, 0); assert.equal(E.doc.parts.length, 0);
});
test('phần khác nội dung thành phần mới; bài đọc đã có thì không chép lại', () => {
  const R = w => P([q(1, w), q(2, w)], { label: 'Đọc hiểu', kind: 'Đọc hiểu', nd: 'Đọc', form: 'Đọc hiểu', mode: 'read', paras: [{ h: long(w), src: false }] }), S = GS(P([q(1, 'x')]), R('r')); S.parts[1].qs.forEach((z, i) => { z.n = i + 2; });
  const E = M.extra(S, GS(R('r'), R('t'))); assert.equal(E.dup, 2); M.put(S, E); assert.equal(S.parts.length, 3); assert.match(S.parts[2].paras[0].h, /The t river/); assert.deepEqual(J(S.parts.flatMap(p => p.qs.map(z => z.n))), [1, 2, 3, 4, 5]);
});
test('quét trùng: nhận ra nháp cùng nội dung, file bài cũ, không báo nhầm bài khác', () => {
  const A = GS(P([1, 2, 3, 4, 5].map(n => q(n, 'x')))), ix = [{ id: 1, label: 'Bài A', h: M.units(A).flatMap(u => u.h) }, { id: 2, label: 'Bài B', h: M.units(GS(P([1, 2, 3, 4, 5].map(n => q(n, 'z'))))).flatMap(u => u.h) }, { id: 0, label: 'File cũ', h: M.page('<style>.a{color:red}</style><script>window.DATA={"passages":[{"paras":["' + long('old').replace(/\. /g, '.\\n') + '"]}]};function f(){return 1}</script>') }];
  const r = M.compare(M.units(A), ix.map(J)); assert.deepEqual(J(r.map(x => [x.label, x.share, x.all])), [['Bài A', 100, true]]); assert.equal(M.say(r[0]), 'Giống 100%: Bài A');
  const T = { format: 'ie', texts: [{ title: '', paras: [{ h: long('old') }] }, { title: '', paras: [{ h: long('new') }] }], parts: [] }, k = M.compare(M.units(T), ix.map(J)); assert.deepEqual(J(k.map(x => [x.label, x.units])), [['File cũ', ['Passage 1']]]); assert.equal(M.say(k[0]), 'Giống 100%: File cũ (Passage 1)');
});
test('câu mẫu nằm ở nhiều bài thì không tính là trùng', () => { const U = M.units(GS(P([1, 2, 3].map(n => q(n, 'x'))))); assert.equal(M.compare(U, [1, 2, 3, 4, 5].map(i => ({ id: i, label: 'B' + i, h: U[0].h }))).length, 0); assert.equal(M.lines('Read the following passage and mark the letter A, B, C or D.').length, 0); });
test('Speaking: file đọc ra thành ba Part, Part 2 giữ cả thẻ đề ở lời dẫn', () => {
  const D = O.speak({ format: 'ie', skill: 'Speaking', files: {}, parts: [{ label: 'Part 1', paras: [{ h: 'Fake town' }, { h: '1. Where is it?' }, { h: '2. Do you like it?' }], qs: [] }, { label: 'Part 2', paras: [{ h: 'Describe a fake thing.' }, { h: 'You should say:' }, { h: 'what it is' }], qs: [] }, { label: 'Part 3', paras: [{ h: 'Why is it fake?' }], qs: [] }] });
  assert.equal(D.format, 'gs'); assert.equal(D.type, 'Speaking'); assert.deepEqual(J(D.parts.map(p => p.qs.map(z => z.n + z.stem))), [['1Where is it?', '2Do you like it?'], ['3Describe a fake thing.'], ['4Why is it fake?']]); assert.equal(D.parts[0].lead, 'Fake town'); assert.match(D.parts[1].lead, /You should say:<br>what it is/); O.rename(D); assert.deepEqual(J(D.parts.map(p => p.label)), ['Part 1', 'Part 2', 'Part 3']); assert.equal(O.speaking().parts.length, 3);
});
