/* Chạy: node --test tools/exam-import.test.mjs   (dữ liệu giả, không có đề thật) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console }); vm.runInContext(fs.readFileSync(new URL('../exam-import.js', import.meta.url), 'utf8'), ctx);
const X = ctx.GBExamImport, J = x => JSON.parse(JSON.stringify(x));
/* para('chữ <b>đậm</b>') dựng một đoạn Word giả */
const para = (h, c) => { let t = ''; const s = [], on = new Set(); h.split(/(<\/?[biu]>)/).forEach(x => { const m = /^<(\/?)([biu])>$/.exec(x); if (m) m[1] ? on.delete(m[2]) : on.add(m[2]); else for (const ch of x) { t += ch; s.push([...on].join('')); } }); return { t, s, c: !!c }; };
const L = 'ABCD', long = n => l => `This is a rather long option ${n}${l}`, short = n => l => `Option ${n}${l}`;
const q = (n, stem, o = short(n), lay = 0) => { const v = [...L].map(l => `<b>${l}.</b> ${o(l)}`), h = `<b>Question ${n}.</b>`;
  return stem ? [`${h} ${stem}`, ...(lay ? v : [v.slice(0, 2).join('\t'), v.slice(2).join('\t')])] : lay ? [h, ...v] : [`${h}\t${v.join('\t')}`]; };
const seq = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i)).flat(), gaps = (a, b) => seq(a, b, n => `word <b>(${n})</b> _______ `).join('');
const deLines = [
  ['ĐỀ GIẢ', 1], 'Read the following advertisement and mark the letter A, B, C, or D from 1 to 6.', gaps(1, 6), ...seq(1, 6, n => q(n)),
  '<b>Questions 7–12. Read the following leaflet and mark the letter A, B, C, or D from 7 to 12.</b>', ['<b>FAKE TITLE</b>', 1], gaps(7, 12), ...seq(7, 12, n => q(n)),
  'Mark the letter A, B, C, or D to indicate the best arrangement from 13 to 17.', ...seq(13, 17, n => [`Question ${n}.`, "a. Ann: I'm in class 11A. Nice.", 'b. Bob: Hi.', ...q(n).map(x => x.replace(/^<b>Question \d+\.<\/b>\t/, ''))]),
  'Read the following passage about X and mark the letter A, B, C, or D from 18 to 22.', gaps(18, 22), ...seq(18, 22, n => q(n, '', long(n), 1)),
  'Read the following passage about Y and mark the letter A, B, C, or D from 23 to 30.', 'First one.', 'Some <b>word</b> here. <u>Underlined sentence.</u>', '(Adapted from Nowhere)', ...seq(23, 30, n => q(n, n === 24 ? 'The word <b>word</b> means _______.' : `<b>Stem ${n}?</b>`, short(n), n % 2)),
  'Read the following passage about Z and mark the letter A, B, C, or D from 31 to 40.', 'Para [I] one.', ...seq(31, 40, n => q(n, n === 33 ? 'Where does it best fit? Inserted sentence.' : `Stem ${n}?`)), '— THE END —'];
const mk = a => a.map(x => Array.isArray(x) ? para(...x) : para(x)), DE = mk(deLines), ans = n => L[n % 4];
const KEY = mk(seq(1, 40, n => [`Câu ${n}. ${ans(n)} – ${n === 23 ? 'Đoạn 1.' : 'Vì thế ' + n + '.'}`]));
const doc = J(X.parse('tn', DE, KEY)), Q = (d, n) => d.parts.flatMap(p => p.qs).find(z => z.n === n);

test('chia phần, câu, lựa chọn', () => {
  assert.deepEqual(doc.parts.map(p => [p.label, p.mode, p.qs.length]), [['Điền từ 1', 'cloze', 6], ['Điền từ 2', 'cloze', 6], ['Sắp xếp', 'order', 5], ['Điền câu', 'cloze', 5], ['Đọc hiểu 1', 'read', 8], ['Đọc hiểu 2', 'read', 10]]);
  assert.deepEqual(doc.parts.flatMap(p => p.qs).map(z => z.n), Array.from({ length: 40 }, (_, i) => i + 1));
});
test('lựa chọn cùng dòng, hai dòng, bốn dòng đều tách như nhau', () => { for (const n of [1, 13, 24, 25]) assert.deepEqual(Q(doc, n).opts, [...L].map(short(n))); assert.deepEqual(Q(doc, 18).opts, [...L].map(long(18))); });
test('"class 11A." không bị coi là lựa chọn', () => assert.equal(Q(doc, 13).stem, "a. Ann: I'm in class 11A. Nice.<br>b. Bob: Hi."));
test('lời dẫn bỏ "Questions 7–12.", tiêu đề canh giữa', () => { assert.match(doc.parts[1].lead, /^Read the following leaflet/); assert.equal(doc.parts[1].title, 'FAKE TITLE'); assert.equal(doc.parts[0].title, ''); });
test('giữ gạch chân, in đậm giữa câu; đậm cả câu thì bỏ', () => { assert.equal(doc.parts[4].paras[1].h, 'Some <b>word</b> here. <u>Underlined sentence.</u>'); assert.equal(Q(doc, 24).stem, 'The word <b>word</b> means ______.'); assert.equal(Q(doc, 23).stem, 'Stem 23?'); });
test('dòng nguồn có src', () => assert.deepEqual(doc.parts[4].paras.map(p => p.src), [false, false, true]));
test('câu chèn được tách dòng', () => assert.equal(Q(doc, 33).stem, 'Where does it best fit?<br><i>Inserted sentence.</i>'));
test('key đọc được cả ba kiểu', () => {
  const only = k => J(X.parse('tn', DE, mk(k))).parts.flatMap(p => p.qs).map(z => z.key).join(''), want = seq(1, 40, ans).join('');
  assert.equal(only(seq(1, 40, n => [`${n}.${ans(n)}`])), want);
  assert.equal(only([0, 10, 20, 30].flatMap(a => [...seq(a + 1, a + 10, n => [`Câu ${n}`]), ...seq(a + 1, a + 10, n => [ans(n)])])), want);
  assert.equal(Q(doc, 31).key, ans(31)); assert.equal(Q(doc, 31).exp, 'Vì thế 31.');
});
test('bảng và lời giải lệch nhau', () => { const d = J(X.parse('tn', DE, [para('5.D'), ...KEY])); assert.equal(Q(d, 5).key, 'B'); assert.equal(Q(d, 5).clash, 'D'); assert.ok(J(X.issues(d)).some(i => i.n === 5 && i.field === 'clash' && i.block)); });
test('file trống', () => { const E = (a, b, r) => assert.throws(() => X.parse('tn', a, b), r); E(mk(['chữ']), KEY, /de_empty/); E(DE, mk(['chữ']), /key_empty/); });
test('tự nhận đề, key, file chung', () => {
  const role = ps => { const r = X.split('tn', ps); return [!!r.de, !!r.key]; }, all = [...DE, para('ĐÁP ÁN', 1), ...KEY];
  assert.deepEqual(role(DE), [true, false]); assert.deepEqual(role(KEY), [false, true]); assert.deepEqual(role(mk(['chữ'])), [false, false]);
  assert.deepEqual(role(mk(seq(1, 40, n => [`Question ${n}. ${ans(n)} – Vì thế.`]))), [false, true]);
  const qk = mk(seq(1, 40, n => [`Question ${n}. ${ans(n)} – ${n === 23 ? 'Đoạn 1.' : 'Vì thế ' + n + '.'}`]));
  for (const ps of [all, [...DE.slice(0, -1), ...KEY], [...DE.slice(0, -1), ...qk], [...DE, para('KEY'), ...mk(seq(1, 40, n => [`${n}.${ans(n)}`])), para('II. GIẢI THÍCH'), ...KEY]]) { const r = X.split('tn', ps); assert.deepEqual(J(X.parse('tn', r.de, r.key)), doc); }
});
test('cleanHtml', () => {
  assert.equal(X.cleanHtml('<p onclick=x><b>a</b><img src=x onerror=y><script>z</script> &lt;c&gt;</p>'), '<b>a</b> &lt;c&gt;');
  assert.equal(X.cleanHtml('<strong>a</strong><div>b</div><mark data-q="23" onclick="x">c</mark><mark data-q="x">d</mark>'), '<b>a</b><br>b<mark data-q="23">c</mark>d');
  assert.equal(X.cleanHtml('<a title=">" href="javascript:x">k</a> 1 < 2 & 3 <svg/onload=x><b>hở'), 'k 1 &lt; 2 &amp; 3 <b>hở</b>');
  assert.equal(X.cleanHtml('<scr<script>ipt>alert(1)</scr</script>ipt>').includes('<'), false);
});
test('issues', () => {
  const I = J(X.issues(doc)); assert.ok(I.every(i => !i.block)); assert.deepEqual(I.filter(i => i.field === 'title').map(i => i.part), [0, 3, 4, 5]); assert.deepEqual(I.filter(i => i.field === 'exp').map(i => i.n), [23]);
  const d = J(doc); Q(d, 23).ev = 'x'; Q(d, 1).key = ''; Q(d, 2).opts[3] = ' '; Q(d, 3).exp = ''; d.parts[5].qs.pop();
  const K = J(X.issues(d)).filter(i => i.field !== 'title').map(i => [i.field, i.n || 0, i.block]); assert.deepEqual(K.sort(), [['count', 0, true], ['exp', 3, false], ['key', 1, true], ['opts', 2, true]].sort());
});
test('số chỗ trống chỉ đậm con số vẫn liền "(1)"', () => { const a = mk(deLines); a[2] = para('go (<b>1</b>) ___ x <b>(2)</b> ___ <i>all (<b>3</b>) in</i>'); assert.equal(J(X.parse('tn', a, KEY)).parts[0].paras[0].h, 'go (1) ______ x (2) ______ <i>all (3) in</i>'); });

/* ---- Global Success và V-ACT ---- */
const fill = 'Filler words make this a real paragraph in a fake passage. '.repeat(5), ms = (n, a = 1) => [`${n}. Fake sentence ${n} has a ______ in it.`, 'ABCD'.split('').map(l => `${l}. word${n * a}${l}`).join('\t')];
test('GS: chia phần, dạng bài, đúng sai, câu viết, đáp án', () => {
  const de = mk(['Lý thuyết ngắn ở đầu.', 'I. Choose the best answer A, B, C or D.', ...ms(1), ...ms(2), 'II. Give the correct form of the words in brackets.', '3. Her ______ made us smile. (KIND)', 'III. Read the passage and decide whether the statements are true or false.', fill, '4. The fox is quick.', '5. The dog is busy.', 'IV. Rewrite the sentences without changing the meaning.', '6. It is fake. → This ______', 'V. Fun time', '7. blue ______']);
  const d = J(X.parse('gs', de, mk(['1. A', '2. D', '3. kindness – sau “her” cần danh từ', '4. T', '5. F', '6. This is fake.', '7. sky'])));
  assert.deepEqual(d.parts.map(p => [p.label, p.qs.length]), [['Ngữ pháp', 2], ['Dạng của từ', 1], ['Đọc hiểu', 2], ['Viết câu', 1], ['Chưa rõ dạng', 1]]);
  assert.deepEqual(d.parts.flatMap(p => p.qs.map(x => x.key || x.ans)), ['A', 'D', 'kindness', 'A', 'B', 'This is fake.', 'sky']);
  assert.equal(d.parts[1].qs[0].exp, 'sau “her” cần danh từ'); assert.deepEqual(d.parts[2].qs[0].opts, ['True', 'False']); assert.equal(d.parts[2].paras.length, 1);
  assert.deepEqual(J(X.issues(d)).filter(i => i.block).map(i => [i.field, i.part]), [['kind', 4]]);
});
test('GS: đánh số lại từng phần, key dạng bảng, đáp án là con số', () => {
  const de = mk(['TASK 1. Listen and complete the notes.', 'FAKE NOTES', 'Room: (1) ______ on floor (2) ______ and seat (3) ______ for the whole fake group of people', 'TASK 2. Choose the best answer A, B, C or D.', ...ms(1), ...ms(2), ...ms(3)]);
  const key = mk(['ANSWER KEY', 'Task 1']).concat([['1', '18'], ['2', '3'], ['3', '4']].flatMap((r, i) => r.map(t => ({ ...para(t), tb: [1, 0, i] }))), mk(['Task 2', '1. D', '2. C', '3. B']));
  const d = J(X.parse('gs', de, key)); assert.deepEqual(d.parts.map(p => p.qs.map(x => x.ans || x.key).join()), ['18,3,4', 'D,C,B']); assert.deepEqual(d.parts.flatMap(p => p.qs.map(x => [x.n, x.no || x.n])), [[1, 1], [2, 2], [3, 3], [4, 1], [5, 2], [6, 3]]);
});
test('GS: hai phần liền nhau không có câu hỏi thì không xóa mất phần trước', () => {
  const d = J(X.parse('gs', mk(['Exercise 1. Choose the best answer A, B, C or D.', ...ms(1), ...ms(2), 'Exercise 2. Fun', 'one two three', 'Exercise 3. More fun', 'four five six', 'Exercise 4. Choose the best answer A, B, C or D.', ...ms(1, 7), ...ms(2, 7)]), mk(['Exercise 1', '1. A', '2. B', 'Exercise 4', '1. C', '2. D'])));
  assert.deepEqual(d.parts.filter(p => p.qs.length).map(p => p.qs.map(x => x.key).join()), ['A,B', 'C,D']);
});
test('GS: key ghi hai kiểu khác nhau thì báo, không tự chọn', () => {
  const d = J(X.parse('gs', mk(['I. Choose the best answer A, B, C or D.', ...ms(1), ...ms(2), ...ms(3)]), mk(['1. A', '2. B', '3. word3C', '1. B'])));
  assert.equal(d.parts[0].qs[2].key, 'C'); assert.equal(d.parts[0].qs[0].clash, 'B');
});
const vq = (a, b) => seq(a, b, n => [`Câu ${n}. Fake stem ${n} ______ here?`, 'ABCD'.split('').map(l => `${l}. choice ${n}${l}`).join('\t')]), PASS = [fill, fill];
const VA = lead => ['Questions 31-35: Choose a suitable word.', ...vq(31, 35), 'Questions 36-40: Each of the following sentences has one error.', ...vq(36, 40), 'Questions 41-45: Which of the following best restates each sentence?', ...vq(41, 45), ...(lead ? PASS : []), 'Questions 46-52: Read the passage carefully.', ...(lead ? [] : PASS), 'Choose an option (A, B, C, or D) that best answers each question.', ...vq(46, 52), ...(lead ? PASS : []), 'Questions 53-60: Read the passage carefully.', ...(lead ? [] : PASS), 'Choose an option (A, B, C, or D) that best answers each question.', ...vq(53, 60)];
const VKEY = ['BẢNG ĐÁP ÁN', ...seq(31, 60, n => `${n}.${L[n % 4]}`), ...seq(31, 60, n => [`Câu ${n}. Kiến thức về chữ giả`, `Lời giải ${n}.`, `Chọn ${L[n % 4]}.`])];
test('V-ACT: file chung, 5 phần, 30 câu, bài đọc đứng trước hay sau dòng Questions đều giữ', () => {
  for (const lead of [0, 1]) {
    const s = X.split('va', mk([...VA(lead), ...VKEY]), 'VACT 16.docx'); assert.ok(s.de && s.key); const d = J(X.parse('va', s.de, s.key));
    assert.deepEqual(d.parts.map(p => [p.label, p.qs.length, p.paras.length]), [['Trắc nghiệm', 5, 0], ['Tìm lỗi sai', 5, 0], ['Câu đồng nghĩa', 5, 0], ['Đọc hiểu 1', 7, 2], ['Đọc hiểu 2', 8, 2]]);
    assert.ok(d.parts.flatMap(p => p.qs).every(x => x.key === L[x.n % 4] && x.exp === `Lời giải ${x.n}.` && !x.clash)); assert.deepEqual(J(X.issues(d)).filter(i => i.block), []);
  }
});
test('V-ACT: nhiều đề trong một file thì báo many', () => { assert.throws(() => X.parse('va', mk([...VA(0), ...VA(0)]), mk(VKEY)), /many/); });
test('đoán chương trình, loại, chỗ từ tên file', () => {
  const g = n => { const x = X.guess(n, []); return [x.program, x.type, x.group, x.no]; };
  assert.deepEqual(g('GS10 Đề cương ôn tập cuối kì 01 - Bộ 03.docx'), ['GS10', 'Bài tập', 'Review Cuối kì 1', 3]); assert.deepEqual(g('VACT 12.docx').slice(0, 2), ['DGNL', 'Đề thi']); assert.equal(g('VACT 12.docx')[3], 12);
  assert.deepEqual(g('GS08 Bài tập từ vựng Unit 3.docx').slice(0, 3), ['GS8', 'Bài tập', 'Unit 03']); assert.equal(g('IELTS 14 Reading.docx')[0], 'IE'); assert.deepEqual(g('de.docx'), ['', '', '', 0]);
});
test('không có key: vẫn đọc đủ câu, đáp án trống, chỉ nhắc thiếu đáp án', () => {
  for (const [f, de, n] of [['tn', mk(deLines), 40], ['va', mk(VA(0)), 30], ['gs', mk(['I. Choose the best answer A, B, C or D.', ...ms(1), ...ms(2), 'II. Give the correct form of the words in brackets.', '3. Her ______ made us smile. (KIND)']), 3]]) {
    const d = J(X.parse(f, de, null)), q = d.parts.flatMap(p => p.qs); assert.equal(q.length, n); assert.equal(d.nokey, true); assert.ok(q.every(x => x.key === '' && x.ans === '' && x.exp === ''));
    const I = J(X.issues(d)); assert.equal(I.filter(i => i.field === 'key').length, n); assert.equal(I.filter(i => i.field === 'exp').length, 0);
  }
  assert.throws(() => X.parse('va', mk([...VA(0), ...VA(0)]), null), /many/);
});
test('đoán IELTS theo tên file dù không có chữ IELTS; không lẫn với đề khác', () => {
  for (const [n, p] of [['Practice Test 14 - Reading.docx', 'IE'], ['Practice Test 09 - Writing.docx', 'IE'], ['IELTS 08 Listening.docx', 'IE'], ['TOEIC Test 03 - Reading.docx', 'TO'], ['TN THPT 2026 - Tuần 11.docx', 'TN']]) assert.equal(X.guess(n, []).program, p, n);
});

test('hình trong Word: vào đúng câu, đúng phần; hình không lấy được thì nhắc', () => {
  const img = (...a) => ({ t: '', s: [], c: false, img: a }), pic = { b: new Uint8Array([1]), type: 'image/png', w: 100 };
  const d = X.parse('gs', [...mk(['I. Look at the signs and choose the best answer A, B, C or D.']), img(pic), ...mk(['1. What is it?', 'A. a1\tB. b1\tC. c1\tD. d1']), img(pic), ...mk(['2. What is this?', 'A. a2\tB. b2\tC. c2\tD. d2', '3. And this?']), img({}), ...mk(['A. a3\tB. b3\tC. c3\tD. d3'])], null), g = n => Q(d, n);
  assert.equal(g(1).pic.length, 1); assert.equal(g(2).pic.length, 1); assert.equal(d.parts[0].pic, undefined); assert.equal(g(3).pic, undefined); assert.equal(g(3).img, true); assert.equal(g(1).pic[0].f.b.length, 1);
  assert.ok(X.issues(d).some(x => x.n === 3 && x.field === 'img')); assert.ok(!X.issues(d).some(x => x.n === 1 && x.field === 'img'));
});

/* ---- file GV: đáp án tô màu. '{{…}}' là chữ được tô nền, '[[…]]' là chữ đỏ ---- */
const gv = (h, base = '') => { let t = ''; const s = [], m = []; let c = ['', base]; h.split(/(\{\{|\}\}|\[\[|\]\])/).forEach(x => { if (x === '{{') c = ['yellow', base]; else if (x === '[[') c = ['', 'ff0000']; else if (x === '}}' || x === ']]') c = ['', base]; else for (const ch of x) { t += ch; s.push(''); m.push(c); } }); return { t, s, ...(m.some(x => x[0] || x[1]) ? { m } : {}) }; };
const GQ = (n, k, w = 'w', order = [0, 1, 2, 3], o = ['{{', '}}']) => [`${n}. Fake sentence ${n} has a ______ here.`, order.map((z, i) => { const x = `${L[i]}. ${w}${z}x${n}`; return z === k ? o[0] + x + o[1] : x; }).join('\t')];
const GH = ['Exercise 1. Choose the best answer A, B, C or D.'], G8 = f => [...GH, ...seq(1, 8, f)], keys = d => d.parts.flatMap(p => p.qs).map(z => z.key).join('');
const run1 = (lines, name, base) => { const ps = lines.map(x => gv(x, base)), r = X.split('gs', ps, name); return { r, d: r.de && J(X.parse('gs', r.de, r.key)) }; };
test('GV: tô nền là đáp án, một file vừa là đề vừa là key', () => { const { r, d } = run1(G8(n => GQ(n, n % 4)), 'GV UNIT 3 TEST 1.docx'); assert.ok(r.key.marked); assert.equal(keys(d), 'BCDABCDA'); assert.ok(!d.nokey); assert.equal(d.parts[0].qs[0].stem, 'Fake sentence 1 has a ______ here.'); });
test('GV: cả bốn lựa chọn chữ xanh, đáp án tô thêm nền; hoặc chỉ khác màu chữ', () => { assert.equal(keys(run1(G8(n => GQ(n, n % 4)), 'GV x.docx', '0000ff').d), 'BCDABCDA'); assert.equal(keys(run1(G8(n => GQ(n, n % 4, 'w', undefined, ['[[', ']]'])), 'GV x.docx', '0000ff').d), 'BCDABCDA'); });
test('không cần chữ GV trong tên vẫn nhận; đề thường thì không', () => { assert.ok(run1(G8(n => GQ(n, 1)), 'Unit 3.docx').r.key.marked); const a = run1(G8(n => GQ(n, 9)), 'Unit 3.docx'); assert.equal(a.r.key, null); assert.ok(a.d.nokey); });
test('tô hai đáp án hoặc quên tô thì để trống, không đoán', () => { const L8 = G8(n => GQ(n, n % 4)); L8[2] = '{{A. a1}}\t{{B. b1}}\tC. c1\tD. d1'; L8[4] = 'A. a2\tB. b2\tC. c2\tD. d2'; const { d } = run1(L8, 'GV x.docx'), q = d.parts[0].qs; assert.equal(q[0].key + q[1].key, ''); assert.match(q[0].note, /nhiều đáp án/); assert.equal(keys(d), 'DABCDA'); });
test('GV đi cùng đề riêng: ghép theo chữ, đổi thứ tự lựa chọn vẫn đúng', () => { const ord = n => n % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3], de = G8(n => GQ(n, 9, 'w', ord(n))).map(x => gv(x)), k = X.split('gs', G8(n => GQ(n, 1)).map(x => gv(x)), 'GV x.docx').key; assert.equal(keys(J(X.parse('gs', de, k))), 'CBCBCBCB'); });
test('GV đi cùng đề khác hẳn: báo không thấy đáp án, không điền bừa', () => { const de = G8(n => GQ(n, 9, 'other')).map(x => gv(x)), k = X.split('gs', G8(n => GQ(n, 1)).map(x => gv(x)), 'GV x.docx').key; assert.throws(() => X.parse('gs', de, k), /key_empty/); });
test('GV câu điền: chữ tô thành đáp án, đề không lộ', () => { const { d } = run1(['Exercise 1. Give the correct form of the verbs in brackets.', ...seq(1, 6, n => `${n}. She {{has fakeda${n}}} the box. (fake)`)], 'GV x.docx'), q = d.parts[0].qs; assert.equal(q[0].ans, 'has fakeda1'); assert.match(q[0].stem, /^She ______ the box/); assert.ok(!/fakeda/.test(JSON.stringify(q.map(z => z.stem)))); });
test('key chữ và chỗ tô lệch nhau thì báo', () => { const { d } = run1([...G8(n => GQ(n, 1)), 'ANSWER KEY', ...seq(1, 8, n => `${n}. ${n === 3 ? 'C' : 'B'}`)], 'Unit 3.docx'); assert.deepEqual(d.parts[0].qs.filter(q => q.clash).map(q => [q.n, q.key, q.clash]), [[3, 'C', 'B']]); });
test('TN THPT: file GV tô màu', () => { const ps = DE.map(p => ({ ...p, s: p.s.slice() })); let n = 0; ps.forEach(p => { const q = /Question (\d+)/.exec(p.t); if (q) n = +q[1]; const i = n ? p.t.search(new RegExp(`(?<![A-Za-z])${ans(n)}\\. `)) : -1; if (i >= 0) { p.m = [...p.t].map((c, k) => [k === i ? 'yellow' : '', '']); } }); const r = X.split('tn', ps, 'GV TN 1.docx'), d = J(X.parse('tn', r.de, r.key)); assert.equal(d.parts.flatMap(p => p.qs).filter(q => q.key === ans(q.n)).length, 40); });
test('V-ACT: lời dẫn lặp dưới từng số câu thì gom lại, không mất câu', () => { const lead = 'Choose a suitable word or phrase (marked A, B, C or D) to fill in each blank.', two = 'Which of the following best restates each of the given sentences?', ps = [...seq(31, 35, n => [`Câu ${n}:`, lead, `Fake stem ${n} has ______ here.`, `A. a${n}\tB. b${n}\tC. c${n}\tD. d${n}`]), ...seq(41, 45, n => [`Câu ${n}:`, two, `Fake sentence number ${n}.`, ...[...'ABCD'].map(l => `${l}. A fake longer sentence ${l} for ${n}.`)])].map(x => gv(x)), q = J(X.parse('va', ps, null)).parts.flatMap(p => p.qs); assert.equal(q.length, 10); assert.ok(q.every(z => z.opts.length === 4 && /^Fake/.test(z.stem)), JSON.stringify(q.map(z => [z.n, z.stem]))); });
test('đề mục "E1:", "E2:" là một phần, giữ lời dẫn', () => { const d = J(X.parse('gs', mk(['E1: Choose the best answer A, B, C or D.', '1. Fake one ______ here.', 'A. red\tB. blue\tC. pink\tD. green', 'E2: Make correct sentences using the words given.', '1. she / like / tea', '2. he / go / home']), null)); assert.equal(d.parts.length, 2); assert.match(d.parts[0].lead, /Choose the best answer/); assert.equal(d.parts[1].kind, 'Viết câu'); });

/* ---- một file GV: vừa đề vừa key ---- */
const sty = (h, base = '') => { let t = ''; const s = []; let c = ''; h.split(/(<<|>>)/).forEach(x => { if (x === '<<') c = 'bu'; else if (x === '>>') c = ''; else for (const ch of x) { t += ch; s.push(c); } }); const m = base ? s.map(() => ['', base]) : null; return { t, s, ...(m ? { m } : {}) }; };
const one = (ps, name = 'GV x.docx') => { const r = X.split('gs', ps, name); return { r, d: J(X.parse('gs', r.de, r.key)) }; }, FL = 'Exercise 1. Give the correct form of the verbs in brackets.';
test('GV: phần này tô nền, phần kia chữ đỏ vẫn lấy đủ', () => { const a = seq(1, 8, n => GQ(n, 1)).flat(), b = seq(1, 4, n => GQ(n, 2, 'z', undefined, ['[[', ']]'])).flat(), { d } = one([...GH, ...a, 'Exercise 2. Choose the best answer A, B, C or D.', ...b].map(x => gv(x))); assert.equal(keys(d), 'BBBBBBBBCCCC'); });
test('GV: đáp án gõ giữa chỗ trống', () => { const { d } = one([FL, ...seq(1, 5, n => `${n}. She ____has faked${n}____ (fake) it.`)].map(x => gv(x))); const q = d.parts[0].qs[1]; assert.equal(q.ans, 'has faked2'); assert.ok(!/faked/.test(q.stem)); assert.equal(q.stem.match(/_{3,}/g).length, 1); });
test('hai chỗ trống có chữ của đề ở giữa thì không lấy nhầm', () => { const ps = [FL, ...seq(1, 5, n => `${n}. ______ you ______ (fake) it ${n}?`)].map(x => gv(x)); assert.ok(J(X.parse('gs', ps, null)).parts[0].qs.every(q => !q.ans)); });
test('GV: đáp án đậm gạch chân trong câu; câu trả lời dưới dòng kẻ', () => {
  const a = one([FL, ...seq(1, 5, n => `${n}. Tom often (fake) <<fakes${n}>> the dog.`)].map(x => sty(x))).d.parts[0].qs[0]; assert.equal(a.ans, 'fakes1'); assert.ok(!/fakes/.test(a.stem));
  const b = one(['Exercise 1. Rewrite the sentences.', ...seq(1, 4, n => [`${n}. Fake line ${n} is long.`, `The box ______________`, `The box is not short ${n}.`])].flat().map(x => sty(x))).d.parts[0].qs[2]; assert.equal(b.ans, 'The box is not short 3.'); assert.ok(!/not short/.test(b.stem));
});
test('GV: lời giải tiếng Việt dưới câu ra khỏi đề, vào giải thích', () => { const { d } = one(G8(n => [...GQ(n, 1), 'Đáp án: B', 'Giải thích: câu này dùng thì hiện tại đơn vì có dấu hiệu.']).map(x => gv(x))); const q = d.parts[0].qs; assert.equal(q.length, 8); assert.equal(keys(d), 'BBBBBBBB'); assert.ok(q.every(z => !/Đáp án|hiện tại/.test(z.stem) && /hiện tại đơn/.test(z.exp))); });
test('GV: lời giải và chỗ tô lệch nhau thì báo', () => { const { d } = one(G8(n => [...GQ(n, 1), 'Đáp án: ' + (n === 4 ? 'C' : 'B')]).map(x => gv(x))); assert.deepEqual(d.parts[0].qs.filter(q => q.clash).map(q => [q.n, q.key, q.clash]), [[4, 'B', 'C']]); });
test('key một màu cuối file, không có chữ Key: ghép đúng đề mục, chỉ cho bài cuối', () => {
  const ex = (w, k) => ['A. Vocabulary', 'I. Choose the best answer A, B, C or D.', ...seq(1, 5, n => GQ(n, 9, w)).flat(), 'B. Grammar', 'I. Choose the best answer A, B, C or D.', ...seq(1, 6, n => GQ(n, 9, w + 'g')).flat()];
  const de = [...ex('p').map(x => x.replace('A. Vocabulary', 'A. Phonetics')), ...ex('r')].map(x => gv(x)), key = ['A. Vocabulary', 'I.', ...seq(1, 5, n => `${n}. C`), 'B. Grammar', 'I.', ...seq(1, 6, n => `${n}. D`)].map(x => gv(x, '0070c0')), { d } = one([...de, ...key]);
  assert.equal(d.parts.flatMap(P => P.qs).map(q => q.key || '-').join(''), '-----------CCCCCDDDDDD');
});
test('key điền ghi cả câu lạ thì bỏ trống', () => { const d = J(X.parse('gs', [FL, ...seq(1, 6, n => `${n}. She ______ (fake) it on day ${n}.`)].map(x => gv(x)), ['KEY', ...seq(1, 6, n => `${n}. People believe that climate zones keep changing ${n}.`)].map(x => gv(x)))); assert.ok(d.parts[0].qs.every(q => !q.ans)); });
test('key nhiều câu trên một dòng', () => { const d = J(X.parse('gs', [FL, ...seq(1, 6, n => `${n}. She ______ (fake) it on day ${n}.`)].map(x => gv(x)), ['KEY', '1. to go 2. going 3. went', '4 - goes; 5 - gone; 6 - go;'].map(x => gv(x)))); assert.equal(d.parts[0].qs.map(q => q.ans).join(), 'to go,going,went,goes,gone,go'); });
test('chữ xám, chữ đen, lựa chọn để trống không phải đáp án', () => { const ps = G8(n => GQ(n, 3, 'w', undefined, ['', ''])).map(x => gv(x)); ps.forEach(p => { p.m = [...p.t].map((c, i) => ['', i > p.t.indexOf('D.') && p.t.includes('D.') ? '0d0d0d' : '333333']); }); assert.equal(keys(J(X.parse('gs', ps, null))), ''); });

/* lựa chọn gõ dính, thiếu chấm, chữ thường, xếp cột, nhiều câu một dòng */
const pad0 = 'Filler words make this long enough. '.repeat(6);
const gsOf = lines => J(X.parse('gs', mk(['Exercise 1: Choose the best answer A, B, C or D.', ...lines]))).parts.flatMap(p => p.qs), optsOf = lines => gsOf(lines).map(z => z.opts);
test('lựa chọn dính nhau vẫn tách đủ', () => {
  const W = ['red', 'blue', 'green', 'pink'], tail = ['2. Fake two ______ here.', 'A. one\tB. two\tC. three\tD. four'], two = ['one', 'two', 'three', 'four'];
  for (const o of [['A. red\tB. blueC. green\tD. pink'], ['A. redB. blueC. greenD. pink'], ['A.red B.blue c. green D.pink'], ['A. red\tB. blue\tC green\tD. pink'], ['A. red   C. green', 'B. blue   D. pink'], ['A. redB. blue', 'C. greenD. pink'], ['A. red', 'C. green', 'B. blue', 'D. pink'], ['A. red\tB. blue', 'c. green', 'D. pink']]) assert.deepEqual(optsOf(['1. Fake one ______ here.', ...o, ...tail]), [W, two], o.join(' / '));
  assert.deepEqual(optsOf(['1. Fake one ______ here? A. red B. blue C. green D. pink', ...tail]), [W, two]);
  assert.deepEqual(optsOf(['1. A. red B. blue C. green D. pink2. A. one B. two C. three D. four']), [W, two]);
});
test('chữ có B., C. trong câu không bị cắt nhầm', () => {
  assert.deepEqual(optsOf(['1. Where is it?', 'A. Alaska\tB. Washington DC.\tC. Michigan\tD. New York']), [['Alaska', 'Washington DC.', 'Michigan', 'New York']]);
  assert.deepEqual(optsOf(['1. When was it?', 'A. In A.D. 476', 'B. Stuck in traffiC. This is long', 'C. In A.D. 330', 'D. Never']), [['In A.D. 476', 'Stuck in traffiC. This is long', 'In A.D. 330', 'Never']]);
  const z = gsOf(['1. Put in order.', 'a. Ann: Hello.', 'b. Bob: Hi.', 'c. Ann: Bye.', 'A. a – b – c\tB. b – a – c\tC. c – a – b\tD. a – c – b'])[0]; assert.equal(z.opts.length, 4); assert.match(z.stem, /a\. Ann: Hello\.<br>b\. Bob/);
});
test('chỗ trống (18) tới (22) mà câu hỏi đánh số 1 tới 5: không đẻ thêm câu', () => {
  const d = J(X.parse('gs', mk(['Exercise 7: Read the passage and mark the letter A, B, C or D to fill in each of the numbered blanks.', gaps(18, 22) + pad0, ...seq(1, 5, n => [`Question ${n}:`, ...[...L].map(l => `${l}. fake ${n}${l}`)])]))), p = d.parts[0]; assert.equal(p.qs.length, 5); assert.ok(p.qs.every(z => z.opts.length === 4)); assert.match(p.paras[0].h, /\(1\)/); assert.doesNotMatch(p.paras[0].h, /18/);
});
test('không cắt nhầm chữ thường cuối từ, không gom câu này sang câu kia', () => {
  assert.deepEqual(optsOf(['1. How old is she?', 'A. She is 11.', 'B. She is 15 years old.', 'C. She is 14 years old.', '2. Next?', 'A. x\tB. y\tC. z']), [['She is 11.', 'She is 15 years old.', 'She is 14 years old.'], ['x', 'y', 'z']]);
  assert.deepEqual(optsOf(['Question 1. Fake?\nA. one\tB. two\nC. three.\nQuestion 2. Fake too?\nA. red\tB. blue\nC. green\tD. pink']), [['one', 'two', 'three.'], ['red', 'blue', 'green', 'pink']]);
});
test('file có tô màu: tách lựa chọn dính không làm hỏng dấu tô', () => {
  const p = t => { const x = para(t); x.m = [...x.t].map(() => ['', '']); return x; }, a = p('1. Fake ______ here. A. redB. blueC. greenD. pink'); for (let i = a.t.indexOf('green'); i < a.t.indexOf('D.'); i++) a.m[i] = ['yellow', ''];
  const ps = [p('Exercise 1: Choose the best answer A, B, C or D.'), a, p('Fake line ______ 2'), p('2. Fake ______ two.'), p('A. xB. yC. zD. w'), p('x B. m')], P = X.kit.asked(ps); assert.ok(P >= 2);
});

/* dòng bị ngắt giữa câu */
test('nối dòng bị ngắt giữa câu, giữ chỗ xuống dòng có chủ ý', () => {
  const a = 'The fake poet wrote many old poems in a style of writing that people', b = 'still like today. She used it to offer sympathy and (2) ______ for others.', c = 'Women in the fake land had many strict rules to follow at that time in';
  assert.equal(X.flow([a, b, c, 'Vietnam and the rest of the area.'].join('<br>')), [a, b, c, 'Vietnam and the rest of the area.'].join(' '));
  assert.equal(X.flow(a + '<br>(3) ______ in society.'), a + ' (3) ______ in society.');
  for (const h of ['– Do not bring any food or drinks into the fake exhibit areas<br>– put your phones on silent.', '<b>a.</b> This is a long fake sentence that goes on and on for a while<br><b>b.</b> and another one', 'Dear Ann,<br>thank you for the letter.', 'Combine these two long fake sentences with the right word in brackets<br>______', 'Please call the fake office within five working days of the event<br>Tickets are free for all students', 'Which place in paragraph 1 is the best for this long fake sentence:<br>"it is so"'])
    assert.equal(X.flow(h), h);
  const d = J(X.parse('gs', mk(['Exercise 1: Read the passage and choose the best answer A, B, C or D.', a, 'still like today. ' + pad0, 'A new part starts here. ' + pad0, ...seq(1, 3, n => q(n, `Stem ${n}?`))]))), P = d.parts[0]; assert.equal(P.paras.length, 2); assert.ok(P.paras[0].h.startsWith(a + ' still like'));
});

/* bảng đáp án rồi lời giải chi tiết chép lại cả bốn lựa chọn */
const solved = (a, b, off = 0) => ['HƯỚNG DẪN GIẢI', 'Thực hiện: Ban giả lập', seq(a, b, n => `${n}. ${ans(n)}`).join('\t'), 'HƯỚNG DẪN GIẢI CHI TIẾT', 'Bài nghe:', '1. What is fake?', 'Ann: Fake talk.',
  ...seq(a, b, n => [`${n}. ${ans(n)}`, 'Giải thích:', `Nghĩa giả ${n}`, ...[...L].map(l => `${l}. giả ${n}${l}`), ...(n === 2 ? [`Vì thế ${n}. Đáp án: ${ans(n)}`] : [`Vì thế ${n}.`, `Đáp án: ${n === 3 ? 'A' : ans(n)}`]), ...(n === 4 ? ['Bài nghe:', 'Bob: Fake talk again.'] : [])])];
const plainQ = n => [`${n}. Fake stem ${n}?`, ...[...L].map(l => `${l}. fake ${n}${l}`)];
test('bảng đáp án kèm lời giải chi tiết chép lại lựa chọn: cắt đúng chỗ, đủ đáp án', () => {
  const ps = mk(['Choose the best answer A, B, C or D.', ...seq(1, 10, plainQ), ...solved(1, 10)]), r = X.split('gs', ps, 'de-so-2.pdf'); assert.ok(r.key); const d = J(X.parse('gs', r.de, r.key)), qs = d.parts.flatMap(p => p.qs);
  assert.equal(qs.length, 10); qs.forEach(x => assert.equal(x.key, ans(x.n))); assert.match(Q(d, 2).exp, /^Nghĩa giả 2\nA\. giả 2A[\s\S]*Vì thế 2\.$/); assert.equal(Q(d, 3).clash, 'A'); assert.ok(!qs.some(x => /Fake talk|Đáp án/.test(x.exp)));
});
test('file có hai đề, mỗi đề một bảng đáp án: không nuốt đề thứ hai vào key', () => {
  const one = ['Choose the best answer A, B, C or D.', ...seq(1, 10, plainQ), ...solved(1, 10)], r = X.split('gs', mk([...one, 'ĐỀ SỐ 3', ...one]), 'hai-de.pdf');
  assert.ok(!r.key || r.de.length > one.length);
});

/* ---- dẫn chứng ghi trong key, dòng Dạng bài (31/12/2026) ---- */
test('Dẫn chứng: tìm đúng câu trong bài đọc rồi tô, bỏ khỏi giải thích; không thấy thì giữ lại và nhắc', () => {
  const RD = mk(['Read the passage and choose the best answer.', 'Fake Tom lives in a <b>small</b> town. He has two dogs, a cat and one bird.', 'Every day he walks “the dogs” near the river before breakfast.', ...[1, 2, 3, 4, 5].flatMap(n => [`Question ${n}. Fake stem ${n}?`, `A. a${n}\tB. b${n}\tC. c${n}\tD. d${n}`])]);
  const K5 = mk(['ANSWER KEY', '1. A', 'Giải thích: vì vậy.', 'Dẫn chứng: fake tom lives in a small town', '2. B', 'Dẫn chứng: “He has two dogs ... one bird.”', '3. C', 'Dẫn chứng: This sentence is not in the text.', '4. D', "Thông tin: Every day he walks 'the dogs' near the river (Mỗi ngày...)", '5. A', 'Giải thích: không có gì.']);
  const d = J(X.parse('gs', RD, K5)), q = n => Q(d, n), h = d.parts[0].paras.map(p => p.h).join('\n');
  assert.equal(q(1).ev, 'Fake Tom lives in a small town.'); assert.equal(q(1).exp, 'vì vậy.'); assert.match(h, /<mark data-q="1">Fake Tom lives in a <\/mark><b><mark data-q="1">small<\/mark><\/b><mark data-q="1"> town\.<\/mark>/);
  assert.match(q(2).ev, /^He has two dogs.*one bird\.$/); assert.equal(q(3).ev, ''); assert.match(q(3).exp, /not in the text/); assert.ok(X.issues(d).some(z => z.n === 3 && /dẫn chứng/.test(z.text) && !z.block)); assert.match(q(4).ev, /^Every day he walks/); assert.equal(q(5).ev, '');
  assert.equal(h.replace(/<[^>]*>/g, ''), 'Fake Tom lives in a small town. He has two dogs, a cat and one bird.\nEvery day he walks “the dogs” near the river before breakfast.');
});
test('đề TN THPT: dòng Dẫn chứng dưới từng câu trong key cũng nhận', () => {
  const K2 = mk(seq(1, 40, n => [`Câu ${n}. ${ans(n)} – Vì thế ${n}.`, ...(n === 23 ? ['Dẫn chứng: Some word here.'] : [])])), d = J(X.parse('tn', DE, K2)); assert.equal(Q(d, 23).ev, 'Some word here.'); assert.equal(Q(d, 23).exp, 'Vì thế 23.'); assert.equal(Q(d, 24).ev, '');
});

test('IELTS có dòng Dạng bài và key riêng: không đứng, key giữ thuộc tính gắn thêm', () => {
  const c2 = vm.createContext({ console }); ['exam-import.js', 'exam-ielts.js'].forEach(f => vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), c2)); const X = c2.GBExamImport, p = t => ({ t, s: [...t].map(() => '') }), de = ['Reading Passage 1', 'The Brain', 'Human intelligence is an elusive quality that we all think we know.', 'Dạng bài: Yes/No/Not given (Đọc)', 'Questions 1–2. Do the following statements agree with the information?', '1. Malaria started among the ancient Greeks.', '2. Malaria has been eradicated.'].map(p), key = ['1. NO', '2. YES'].map(p); key.mark2 = 'x';
  const d = X.parse('ie', de, key, 'Reading'); assert.equal(d.parts.flatMap(P => P.qs.map(q => q.n + q.key)).join(), '1B,2A'); assert.ok(!JSON.stringify(d.parts).includes('Dạng bài'));
});
