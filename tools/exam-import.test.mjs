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
