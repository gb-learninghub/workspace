/* Chạy: node --test tools/exam-ops.test.mjs   (thêm, xóa câu, thêm phần, Hoàn tác của Soạn tài liệu; đề giả) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const G = vm.createContext({ console, Date }); G.window = G; for (const f of ['exam-import.js', 'exam-ielts.js', 'exam-ops.js']) vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), G);
const O = G.GBExamOps, X = G.GBExamImport, J = x => JSON.parse(JSON.stringify(x));
const q = (n, o = {}) => ({ n, stem: 'S' + n, opts: ['a' + n, 'b' + n, 'c' + n, 'd' + n], key: 'B', ans: '', exp: 'E' + n, ev: '', clash: '', note: '', ...o }), qs = (a, b, o) => Array.from({ length: b - a + 1 }, (_, i) => q(a + i, o && o(a + i)));
const part = (label, mode, Q, o = {}) => ({ label, kind: '', lead: `Mark A, B, C or D from ${Q[0]?.n} to ${Q.at(-1)?.n}.`, title: '', mode, paras: [], qs: Q, ...o });
const ns = S => S.parts.map(P => P.qs.map(z => z.n).join()), labs = S => S.parts.map(P => P.qs.map(z => z.no || z.n).join());
const TN = () => ({ format: 'tn', parts: [part('Điền từ', 'cloze', qs(1, 3), { paras: [{ h: 'One (1) ______, two <b>(2)</b> ______. Three (3) ______.' }] }), part('Đọc hiểu', 'read', qs(4, 6), { paras: [{ h: 'A <mark data-q="4">quick</mark> fox and <mark data-q="6">a dog</mark>.' }] })] });
const IE = () => ({ format: 'ie', skill: 'Reading', texts: [{ title: 'T', paras: [{ h: 'x <mark data-q="2">two</mark> <mark data-q="5">five</mark>' }] }], parts: [
  part('', 'read', qs(1, 2, () => ({ opts: ['True', 'False', 'Not Given'] })), { t: 0, kind: 'True/False/Not Given' }), part('', 'read', qs(3, 4, n => ({ opts: [], key: '', ans: 'w' + n + ' / z', stem: '' })), { t: 0, kind: 'Điền từ', sheet: [{ h: 'first (3) ______ here', c: [0, 0, 1] }, { h: 'then (4) ______ end' }] }), part('', 'read', qs(5, 6, () => ({ opts: [] })), { t: 0, kind: 'Chọn nhiều đáp án', multi: true, bank: [['A', 'x'], ['B', 'y']] })] });

test('thêm câu: số sau dời lên, dẫn chứng, chỗ trống, lời dẫn đi theo', () => {
  const S = TN(), z = O.addQ(S, S.parts[0], 2); assert.equal(z.n, 3); assert.deepEqual(ns(S), ['1,2,3,4', '5,6,7']); assert.deepEqual(J(z.opts), ['', '', '', '']);
  assert.equal(S.parts[0].paras[0].h, 'One (1) ______, two <b>(2)</b> ______ (3) ______. Three (4) ______.'); assert.match(S.parts[1].paras[0].h, /data-q="5">quick.*data-q="7">a dog/); assert.match(S.parts[0].lead, /from 1 to 4/); assert.match(S.parts[1].lead, /from 5 to 7/);
});
test('xóa câu: điền lại đáp án đúng, giữ dấu câu, dồn số, bỏ dẫn chứng của câu đó', () => {
  const S = TN(); O.dropQ(S, S.parts[0], S.parts[0].qs[1]); assert.equal(S.parts[0].paras[0].h, 'One (1) ______, two b2</b>. Three (2) ______.'.replace('two b2', 'two <b>b2')); assert.deepEqual(ns(S), ['1,2', '3,4,5']);
  O.dropQ(S, S.parts[1], S.parts[1].qs[0]); assert.equal(S.parts[1].paras[0].h, 'A quick fox and <mark data-q="4">a dog</mark>.'); assert.match(S.parts[1].lead, /from 3 to 4/);
});
test('thêm rồi xóa đúng câu đó thì số trở lại như cũ', () => { const S = TN(), a = J(ns(S)), P = S.parts[1], z = O.addQ(S, P, 1); O.dropQ(S, P, z); assert.deepEqual(ns(S), a); assert.equal(P.paras[0].h, TN().parts[1].paras[0].h); });
test('đang nhảy số thì câu mới lấp chỗ trống, câu sau đứng yên', () => { const S = TN(); S.parts[1].qs.splice(1, 1); O.addQ(S, S.parts[1], 1); assert.deepEqual(ns(S), ['1,2,3', '4,5,6']); assert.match(S.parts[1].paras[0].h, /data-q="6">a dog/); });
test('đề cương đánh số lại từng phần: chỉ dời số trong phần', () => {
  const S = { format: 'gs', parts: [part('', 'list', qs(1, 3), { kind: 'Từ vựng' }), part('', 'list', qs(4, 6).map((z, i) => ({ ...z, no: i + 1 })), { kind: 'Ngữ pháp' })] };
  O.addQ(S, S.parts[0], 3); assert.deepEqual(ns(S), ['1,2,3,4', '5,6,7']); assert.deepEqual(labs(S), ['1,2,3,4', '1,2,3']); O.addQ(S, S.parts[1], 1); assert.deepEqual(labs(S), ['1,2,3,4', '1,2,3,4']); O.dropQ(S, S.parts[1], S.parts[1].qs[0]); assert.deepEqual(labs(S)[1], '1,2,3');
  O.addPart(S, 1, { kind: 'Ngữ pháp', n: 2 }); assert.deepEqual(labs(S)[2], '1,2'); assert.deepEqual(ns(S)[2], '8,9'); assert.deepEqual(S.parts.map(P => P.label), ['Từ vựng', 'Ngữ pháp 1', 'Ngữ pháp 2']);
});
test('IELTS: True/False chép lựa chọn, ghi chú và bảng có thêm dòng, dẫn chứng của phần khác đi theo', () => {
  const S = IE(), z = O.addQ(S, S.parts[0], 1); assert.deepEqual(J(z.opts), ['True', 'False', 'Not Given']); assert.match(S.texts[0].paras[0].h, /data-q="3">two.*data-q="6">five/); assert.equal(S.parts[1].sheet[0].h, 'first (4) ______ here');
  O.addQ(S, S.parts[1], 1); assert.deepEqual(J(S.parts[1].sheet), [{ h: 'first (4) ______ here', c: [0, 0, 1] }, { h: '(5) ______', c: [0, 0, 1] }, { h: 'then (6) ______ end' }]); O.dropQ(S, S.parts[1], S.parts[1].qs[2]); assert.equal(S.parts[1].sheet[2].h, 'then w4 end');
  assert.equal(O.addQ(S, S.parts[2], 1), null); assert.equal(O.dropQ(S, S.parts[2], S.parts[2].qs[0]), false);
});
test('thêm phần: IELTS đúng dạng, TN đánh số tên phần, bài điền báo chỗ trống còn thiếu', () => {
  const S = IE(), P = O.addPart(S, 0, { kind: 'Nối đáp án', n: 3 }); assert.deepEqual(ns(S), ['1,2', '3,4,5', '6,7', '8,9']); assert.equal(P.t, 0); assert.equal(P.bank.length, 5); assert.equal(P.label, 'P1 · 3–5'); assert.equal(O.addPart(S, 1, { kind: 'Chọn nhiều đáp án', n: 1 }).qs.length, 2);
  const T = TN(), N = O.addPart(T, 1, { kind: 'Điền từ', n: 4 }); assert.deepEqual(T.parts.map(x => x.label), ['Điền từ 1', 'Đọc hiểu', 'Điền từ 2']); assert.deepEqual(ns(T)[2], '7,8,9,10'); assert.match(N.lead, /from 7 to 10/); assert.deepEqual(J(O.lost(N)), [7, 8, 9, 10]);
  assert.ok(O.paste(N, 0, 'One (7) ____ a\n\nTwo (8) ____ & (9) ____\n')); assert.deepEqual(J(N.paras.map(p => p.h)), ['One (7) ____ a', 'Two (8) ____ &amp; (9) ____']); assert.deepEqual(J(O.lost(N)), [10]);
});
test('xóa hết câu rồi thêm lại vẫn có số đúng', () => { const S = TN(), P = S.parts[0]; while (P.qs.length) O.dropQ(S, P, P.qs[0]); assert.deepEqual(ns(S), ['', '1,2,3']); O.addQ(S, P, 0); assert.deepEqual(ns(S), ['1', '2,3,4']); });
test('Hoàn tác: gõ liền gom một bước, Làm lại, hình tải lên sau không mất link', () => {
  let t = 0; const H = O.history(3, 800, () => t), pic = { src: '', w: 0, h: 0 }; let S = { parts: [{ label: 'a', pic: [pic], qs: [] }] }; H.reset(S);
  S.parts[0].label = 'ab'; H.note(S, 'x'); t = 300; S.parts[0].label = 'abc'; H.note(S, 'x'); t = 2000; S.parts[0].label = 'abcd'; H.note(S, 'x'); assert.deepEqual(J(H.can), [2, 0]);
  Object.assign(pic, { src: 'http://a/b.png', w: 100, h: 50 }); H.quiet(S); assert.deepEqual(J(H.can), [2, 0]); S = H.undo(); assert.equal(S.parts[0].label, 'abc'); assert.equal(S.parts[0].pic[0], pic); assert.equal(pic.src, 'http://a/b.png');
  S = H.undo(); assert.equal(S.parts[0].label, 'a'); assert.equal(H.undo(), null); S = H.redo(); assert.equal(S.parts[0].label, 'abc'); S.parts[0].label = 'z'; H.note(S); assert.deepEqual(J(H.can), [2, 0]);
  pic.w = 200; pic.h = 100; H.note(S); S = H.undo(); assert.equal(pic.w, 100); for (const x of 'mnopq') { S.parts[0].label = x; H.note(S); } assert.equal(H.can[0], 3);
});
test('số phần chỉ có hình, phần viết thư: hình không bị bỏ', () => {
  const p = (t, img) => ({ t, s: [...t].map(() => ''), c: false, ...(img ? { img: [{ b: new Uint8Array([1]), type: 'image/png', w: 100 }] } : {}) }), d = X.parse('gs', [p('I. Choose the best answer A, B, C or D.'), p('1. Fake ______ here.'), p('A. a\tB. b\tC. c\tD. d'), p('Part 3. Look at the poster. Write an application letter (120-150 words) for this position.'), p('', 1), p('Hết')], null);
  assert.deepEqual(J(d.parts.map(P => [P.kind, (P.pic || []).length])), [['Ngữ pháp', 0], ['Viết đoạn', 1]]);
});
test('đổi chỗ đáp án: đáp án đúng đi theo, danh sách nối cũng vậy, True/False và câu tìm lỗi thì không', () => {
  const P = part('Đọc hiểu', 'read', qs(1, 1, () => ({ exp: 'Chọn B vì đoạn 1.' }))), z = P.qs[0]; assert.equal(O.swap(P, z, 1, 3), 'said'); assert.deepEqual(J(z.opts), ['a1', 'd1', 'c1', 'b1']); assert.equal(z.key, 'D'); assert.equal(O.swap(P, z, 0, 2), 'ok'); assert.equal(z.key, 'D'); assert.equal(O.swap(P, z, 0, 4), '');
  const M = part('', 'list', qs(1, 1, () => ({ key: 'A C' }))); O.swap(M, M.qs[0], 0, 1); assert.equal(M.qs[0].key, 'B C');
  const B = part('', 'list', qs(1, 2, n => ({ opts: [], key: n === 1 ? 'i' : 'iii' })), { bank: [['i', 'x'], ['ii', 'y'], ['iii', 'z']] }); O.swap(B, null, 0, 1); assert.deepEqual(J(B.bank), [['i', 'y'], ['ii', 'x'], ['iii', 'z']]); assert.deepEqual(B.qs.map(k => k.key), ['ii', 'iii']);
  const T = IE().parts[0]; assert.equal(O.swap(T, T.qs[0], 0, 1), ''); assert.equal(O.swap(part('Tìm lỗi sai', 'list', qs(1, 1)), q(1), 0, 1), '');
});
