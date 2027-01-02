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

/* ---- nhập đáp án nhanh, chuyển bài ---- */
const G1 = () => ({ format: 'gs', parts: [part('', 'list', qs(1, 3, () => ({ key: '' })), { kind: 'Từ vựng' }), part('', 'list', qs(4, 5, () => ({ opts: [], key: '' })).map((z, i) => ({ ...z, no: i + 1 })), { kind: 'Dạng của từ' }), part('', 'list', qs(6, 7, () => ({ opts: ['True', 'False'], key: '' })), { kind: 'Đọc hiểu' })] });
const read = (t, i) => { const S = G1(), r = O.readKeys(i == null ? S.parts : [S.parts[i]], t); return [r.rows.map(x => x.q.n + ':' + (x.bad != null ? '?' + x.bad : x.key || x.ans)).join(' '), J(r.extra), r.none.map(q => q.n).join()]; };
test('đáp án: các kiểu gõ cho câu trắc nghiệm', () => { for (const t of ['1B 2C 3A', '1.B 2.C 3.A', '1-B, 2-C, 3-A', '1B2C3A', '1 b 2 c 3 a', 'BCA', 'B C A', 'b, c, a', 'B\nC\nA', '1. B\n2. C\n3. A', 'Câu 1: B\nCâu 2: C\nCâu 3: A', '1-3: BCA', '1\tB\n2\tC\n3\tA', '1. B. b1\n2. C. c2\n3. a3']) assert.deepEqual(read(t, 0), ['1:B 2:C 3:A', [], ''], t); });
test('đáp án: câu điền giữ nguyên chữ, số trong câu trả lời không bị tách', () => { assert.equal(read('1. at 9.30\n2. in 3 days', 1)[0], '4:at 9.30 5:in 3 days'); assert.equal(read('1. kindness 2. noisy', 1)[0], '4:kindness 5:noisy'); assert.equal(read('kindness\nvery noisy', 1)[0], '4:kindness 5:very noisy'); assert.equal(read("1. isn't / is not\n2. 3 apples", 1)[0], "4:isn't / is not 5:3 apples"); });
test('đáp án: đúng sai', () => { for (const t of ['6T 7F', '6. True 7. False', 'T F', 'true\nfalse', '6 T 7 F', 'Đúng\nSai', '6A 7B']) assert.equal(read(t, 2)[0], '6:A 7:B', t); });
test('đáp án cả đề: số đánh lại từng bài thì đi lần lượt, tiêu đề bỏ qua', () => assert.deepEqual(read('ANSWER KEY\nExercise 1\n1B 2C 3A\nII. WORD FORM\n1. kindness\n2. noisy\n6T 7F'), ['1:B 2:C 3:A 4:kindness 5:noisy 6:A 7:B', [], '']));
test('đáp án sai kiểu, thừa, thiếu đều báo', () => { assert.deepEqual(read('1B 2F 9C', 0), ['1:B 2:?F', ['9 C'], '2,3']); assert.deepEqual(read('BCAD', 0)[1], ['D']); assert.deepEqual(read('', 0), ['', [], '1,2,3']); });
test('nhận đáp án: xóa ghi chú cũ, câu không đọc được giữ nguyên', () => { const S = G1(); S.parts[0].qs[0].note = 'x'; S.parts[0].qs[1].key = 'D'; O.giveKeys(O.readKeys([S.parts[0]], '1B 2F').rows); assert.equal(S.parts[0].qs[0].key + S.parts[0].qs[0].note, 'B'); assert.equal(S.parts[0].qs[1].key, 'D'); });
test('IELTS: nối tiêu đề, chọn nhiều', () => { const P = { bank: [['i', 'a'], ['ii', 'b']], qs: qs(1, 2, () => ({ opts: [], key: '' })) }; assert.equal(O.readKeys([P], '1. ii 2. i').rows.map(r => r.key).join(), 'ii,i'); const A = { any: true, qs: qs(1, 1, () => ({ key: '' })) }; assert.equal(O.readKeys([A], '1. B, D').rows[0].key, 'B D'); });
test('chuyển bài: nối số câu, giữ số trong đề, dẫn chứng và audio đi theo', () => {
  const S = { ...G1(), audio: [{ src: 'http://a/1.mp3' }, { src: 'http://a/2.mp3' }] }, P = S.parts[2]; P.paras = [{ h: 'x <mark data-q="7">y</mark>' }]; P.au = [1, 5]; const D = { format: 'gs', nokey: true, parts: [part('', 'list', qs(1, 2), { kind: 'Đọc hiểu' })] }, was = JSON.stringify(S);
  O.attach(D, P, S); assert.deepEqual(J(D.parts[1].qs.map(z => [z.n, z.no])), [[3, 6], [4, 7]]); assert.match(D.parts[1].paras[0].h, /data-q="4"/); assert.deepEqual(J(D.audio), [{ src: 'http://a/2.mp3' }]); assert.deepEqual(J(D.parts[1].au), [0, 5]); assert.deepEqual(J(D.parts.map(x => x.label)), ['Đọc hiểu 1', 'Đọc hiểu 2']); assert.equal(D.nokey, undefined); assert.equal(JSON.stringify(S), was);
});

test('xáo đáp án: câu nào phải giữ nguyên', () => {
  for (const o of [['cat', 'dog', 'fish', 'bird'], ['a-b-c', 'b-a-c', 'c-a-b', 'a-c-b'], ['by all means', 'in vain', 'at all', 'above it'], ['A dog', 'A cat', 'An owl', 'I am'], ['Which is sold', 'sold', 'to sell', 'selling'], ['vitamin A and iron', 'x', 'y', 'z']]) assert.ok(O.canMix('Đọc hiểu', o), o.join());
  for (const o of [['True', 'False'], ['x', 'y', 'z', 'All of the above'], ['x', 'y', 'Both A and B', 'z'], ['x', 'y', 'z', 'A & C'], ['[I]', '[II]', '[III]', '[IV]'], ['Paragraph 1', 'Paragraph 2', 'Paragraph 3', 'Paragraph 4'], ['A', 'B', 'C', 'D'], ['x', 'y', 'z', 'Cả A và B'], ['x', 'y', 'z', 'Tất cả đều đúng'], ['1', '2', '3', '4'], ['x']]) assert.ok(!O.canMix('Đọc hiểu', o), o.join());
  assert.ok(!O.canMix('Tìm lỗi sai', ['a', 'b', 'c', 'd']));
});

test('dán chữ chép từ PDF: nối dòng ngắt giữa câu, dòng trống mới tách đoạn', () => { const N = { paras: [{ h: '', src: false }] }, a = 'This is a long fake line copied from a file and it stops right', b = 'here in the middle of it.'; O.paste(N, 0, a + '\n' + b + '\n\nNext one.'); assert.deepEqual(J(N.paras.map(p => p.h)), [a + ' ' + b, 'Next one.']); });
test('xếp vào phần nào thì Nội dung theo phần đó, dạng bài giữ nguyên', () => {
  const q = o => ({ n: 1, stem: 'x ______', opts: o, key: '', ans: '' }), P = (kind, mode, o = ['a', 'b', 'c', 'd']) => ({ label: kind, kind, mode, lead: '', title: '', paras: [], qs: [q(o)] });
  const S = { format: 'gs', parts: [P('Ngữ pháp', 'list'), P('Ngữ âm', 'list'), P('Dạng của từ', 'list', []), P('Viết câu', 'list', []), P('', 'list')] }, f = S.parts.map(O.formOf); O.assign(S, 'Từ vựng');
  assert.deepEqual(S.parts.map(O.contOf), ['Từ vựng', 'Ngữ âm', 'Từ vựng', 'Từ vựng', 'Từ vựng']); assert.deepEqual(S.parts.map(O.formOf).slice(0, 4), f.slice(0, 4)); assert.equal(S.parts[4].kind, ''); assert.equal(S.parts[0].label, 'Từ vựng 1');
  const T = { format: 'gs', parts: [P('Ngữ pháp', 'list')] }; O.assign(T, 'Bài tập tăng cường'); assert.equal(O.contOf(T.parts[0]), 'Ngữ pháp');
});

/* từ gốc, chuyển câu, gom phần (31/12/2026) */
const GS = (...P) => ({ format: 'gs', type: 'Từ vựng', parts: P }), W = (n, stem) => q(n, { stem, opts: [], key: '', ans: 'x' });
const word = Q => part('Dạng của từ', 'list', Q, { kind: 'Dạng của từ', nd: 'Từ vựng', form: 'Điền dạng đúng của từ' });
test('từ gốc: tách khỏi câu, không chắc thì để yên', () => {
  const S = GS(word([W(1, 'She is ______. (BEAUTY)'), W(2, 'It was a ______ (danger) road.'), W(3, 'He ______ well. <b>(sing)</b>'), W(4, 'I ______ (use) it (n)'), W(5, 'No word here ______.'), W(6, 'They live ______. HAPPY')])); O.lift(S);
  assert.deepEqual(J(S.parts[0].qs.map(z => z.root || '')), ['BEAUTY', 'danger', 'sing', '', '', 'HAPPY']);
  assert.equal(X.plain(S.parts[0].qs[0].stem).trim(), 'She is ______.'); assert.equal(X.plain(S.parts[0].qs[1].stem), 'It was a ______ road.'); const b = JSON.stringify(S); O.lift(S); assert.equal(JSON.stringify(S), b);
});
test('chuyển câu: phần mới, phần đã có, bỏ hẳn; số câu liền nhau', () => {
  const S = GS(part('Từ vựng', 'list', qs(1, 5), { kind: 'Từ vựng', nd: 'Từ vựng', form: 'Trắc nghiệm 1 đáp án' }), part('Ngữ pháp', 'list', qs(6, 7), { kind: 'Ngữ pháp', nd: 'Ngữ pháp', form: 'Trắc nghiệm 1 đáp án' }));
  const A = S.parts[0], Z = O.carve(S, A, [A.qs[1], A.qs[3]]); assert.deepEqual(J(S.parts.map(P => P.qs.map(z => z.stem).join())), ['S1,S3,S5', 'S2,S4', 'S6,S7']); assert.deepEqual(ns(S), ['1,2,3', '4,5', '6,7']);
  O.join(S, Z, S.parts[2]); assert.deepEqual(J(S.parts.map(P => P.qs.map(z => z.stem).join())), ['S1,S3,S5', 'S6,S7,S2,S4']); assert.deepEqual(ns(S), ['1,2,3', '4,5,6,7']);
  O.cut(S, S.parts[0], [S.parts[0].qs[0]]); assert.deepEqual(ns(S), ['1,2', '3,4,5,6']);
});
test('gom phần cùng nội dung', () => {
  const p = (l, a) => part(l, 'list', qs(a, a), { kind: l, nd: l, form: 'Trắc nghiệm 1 đáp án' }), S = GS(p('Ngữ âm', 1), p('Từ vựng', 2), p('Ngữ âm', 3), p('Từ vựng', 4));
  assert.equal(O.group(S), true); assert.deepEqual(J(S.parts.map(P => P.nd)), ['Ngữ âm', 'Ngữ âm', 'Từ vựng', 'Từ vựng']); assert.deepEqual(ns(S), ['1', '2', '3', '4']); assert.equal(O.group(S), false);
});

/* khung từ, nhãn nối, bảng (31/12/2026) */
test('khung từ: lấy từ lời dẫn, từ đoạn; không khớp đáp án thì để yên', () => {
  const w = (n, a) => ({ ...W(n, 'Fake ______ here.'), ans: a }), fill = (lead, Q, o) => part('Từ vựng', 'list', Q, { kind: 'Từ vựng', nd: 'Từ vựng', form: 'Điền từ', lead, ...o });
  const A = fill('Fill in each blank.<br>alpha – beta – gamma – delta', [w(1, 'beta'), w(2, 'alpha'), w(3, 'delta')]), S = GS(A); assert.equal(O.takeWords(S, A, true), true); assert.deepEqual(J(A.words.map(x => x[1])), ['alpha', 'beta', 'gamma', 'delta']); assert.equal(X.plain(A.lead).trim(), 'Fill in each blank.');
  const B = fill('Match.', [w(1, 'c'), w(2, 'a')], { paras: ['c. to eat', 'a. to run', 'b. to swim'].map(h => ({ h, src: false })) }); assert.equal(O.takeWords(GS(B), B, true), true); assert.deepEqual(J(B.words), [['c', 'to eat'], ['a', 'to run'], ['b', 'to swim']]); assert.equal(B.paras.length, 0);
  const C = fill('Choose red, green, or blue words.', [w(1, 'x'), w(2, 'y')]), was = JSON.stringify(C); assert.equal(O.takeWords(GS(C), C, true), false); assert.equal(JSON.stringify(C), was);
  const E = fill('Read.<br>look after give up polite', [w(1, 'give up'), w(2, 'look after')]); assert.equal(O.takeWords(GS(E), E, true), true); assert.deepEqual(J(E.words.map(x => x[1])), ['look after', 'give up', 'polite']);
  const D = fill('one – two – three', [w(1, ''), w(2, '')]); assert.equal(O.takeWords(GS(D), D, true), false); assert.equal(O.takeWords(GS(D), D), true);
});
test('đổi nhãn nối: đáp án theo nội dung, trùng nhãn thì đổi cho nhau', () => {
  const P = { bank: [['A', 'x'], ['B', 'y'], ['C', 'z']], qs: [{ key: 'A' }, { key: 'C' }] }; assert.equal(O.relabel(P, 'A', 'F'), true); assert.equal(P.qs[0].key, 'F'); assert.equal(O.relabel(P, 'F', 'C'), true); assert.deepEqual(J(P.bank.map(b => b[0])), ['C', 'B', 'F']); assert.deepEqual(J(P.qs.map(z => z.key)), ['C', 'F']); assert.equal(O.relabel(P, 'B', 'a b'), false); assert.equal(O.relabel(P, 'B', ''), false);
});
test('bảng: thêm, xóa hàng cột; ô có câu hỏi thì không xóa', () => {
  const c = (r, k, h) => ({ h, c: [0, r, k] }), P = { sheet: [{ h: 'Title' }, c(0, 0, 'a'), c(0, 1, 'b'), c(1, 0, 'c'), c(1, 1, '(1) ______'), { h: 'end' }] }; O.gridAdd(P, 0, 1, 0); assert.deepEqual(J(P.sheet.map(r => r.h)), ['Title', 'a', 'b', '', '', 'c', '(1) ______', 'end']); O.gridAdd(P, 0, 2, 1); assert.equal(P.sheet.filter(r => r.c).length, 9);
  assert.equal(O.gridDel(P, 0, 1, 2), false); assert.equal(O.gridDel(P, 0, 2, 1), false); assert.equal(O.gridDel(P, 0, 1, 1), true); assert.equal(O.gridDel(P, 0, 2, 2), true); assert.deepEqual(J(P.sheet.filter(r => r.c).map(r => r.c.join(''))), ['000', '001', '010', '011']);
});
test('ô trên hình: thêm, đổi số, bỏ ô, xóa hình, gõ từ hay kéo thả', () => {
  const w = (n, ans) => q(n, { stem: '', opts: [], key: '', ans, exp: '' }), P = part('Từ vựng', 'list', [w(1, 'net'), w(2, 'Court')], { pic: [{ src: 'a' }, { src: 'b' }] }), S = { format: 'gs', parts: [P] }, at = (i, x) => ({ i, x, y: 10, w: 20, h: 10, c: 1 });
  assert.equal(O.canSpot(S, P), true); assert.equal(O.canSpot(S, { ...P, bank: [['A', 'x']] }), false); assert.equal(O.canSpot(S, { ...P, qs: qs(1, 2) }), false); assert.equal(O.canSpot({ ...S, skill: 'Writing' }, P), false); assert.equal(O.spotPics(P).length, 2);
  assert.deepEqual(J(O.normSpot({ i: 0, x: 95, y: -4, w: 20, h: 1, c: 1 })), { i: 0, x: 80, y: 0, w: 20, h: 2, c: 1 }); assert.equal(O.normSpot('x'), null);
  assert.equal(O.spotAdd(S, P, at(0, 1)).n, 1); assert.equal(O.spotAdd(S, P, at(1, 2)).n, 2); assert.equal(O.spotAdd(S, P, at(1, 3)).n, 3); assert.equal(P.qs.length, 3);
  O.spotTurn(P.qs[0], P.qs[1]); assert.deepEqual(J(P.qs.map(z => [z.ans, z.spot.x])), [['Court', 2], ['net', 1], ['', 3]]);
  O.spotDrag(S, P, true); assert.deepEqual(J(P.words.map(x => x[1])), ['Court', 'net']); O.spotDrag(S, P, false); assert.equal(P.words, undefined);
  O.spotGone(P, 0); assert.deepEqual(J(P.qs.map(z => z.spot ? z.spot.i : -1)), [0, -1, 0]);
  P.qs[2].stem = 'The ______ is here.'; O.spotDel(S, P, P.qs[2]); assert.equal(P.qs.length, 3); O.spotDel(S, P, P.qs[0]); assert.deepEqual(J(P.qs.map(z => [z.n, z.ans])), [[1, 'net'], [2, '']]);
});
test('số câu tối đa của phần: dư thì bỏ từ cuối lên, thiếu thì giữ nguyên', () => {
  const S = TN(); assert.equal(O.trim(S, S.parts[0], 5), 0); assert.equal(O.trim(S, S.parts[0], 0), 0); assert.deepEqual(ns(S), ['1,2,3', '4,5,6']);
  assert.equal(O.trim(S, S.parts[0], 1), 2); assert.deepEqual(ns(S), ['1', '2,3,4']); assert.equal(S.parts[0].paras[0].h, 'One (1) ______, two <b>b2</b>. Three b3.'); assert.match(S.parts[1].lead, /from 2 to 4/);
  const I = IE(); assert.equal(O.trim(I, I.parts[2], 1), 0);
});
