/* Chạy: node --test tools/exam-frame.test.mjs   (sách giả, không có nội dung sách thật) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console }); vm.runInContext(fs.readFileSync(new URL('../exam-frame.js', import.meta.url), 'utf8'), ctx); const F = ctx.GBExamFrame, J = x => JSON.parse(JSON.stringify(x));
const z = (t, x, y, w = 100) => [t, x, y, w, 16], W = { 1: ['zorble', 'quindle', 'flimmer'], 2: ['blenthic', 'crumbix', 'drovale'] };
const open = (n, g, head = 'Unit ' + n) => ({ l: [z(head, 90, 60), z('THIS UNIT INCLUDES:', 90, 150), z('Vocabulary', 90, 180), z('• Fake topic', 90, 200), z('Pronunciation', 90, 230), z('Stress in words ending in', 90, 250), z('-al and -ous', 90, 270), z('Grammar', 90, 290), ...g.map((t, i) => z(t, 90, 310 + i * 20)), z('GETTING STARTED', 90, 450), z('Skills', 420, 180), z('• Reading about fakes', 420, 200)] });
const drill = n => ({ l: [z('GRAMMAR', 90, 80), z('1 Rewrite the fake statements using the grey pattern below.', 90, 120), ...W[n].map((w, i) => z('A ' + w + ' text', 90, 200 + i * 30))] });
const gloss = { l: [z('GLOSSARY', 90, 40), z('Unit 1', 90, 70), ...W[1].flatMap((w, i) => [z(w + ' (n)', 90, 110 + i * 60), z('/x/', 240, 110 + i * 60)]), z('fake river', 90, 300), z('walker (n)', 90, 320), z('/x/', 240, 300), z('hìnhUnit 2G', 40, 380, 200), ...W[2].flatMap((w, i) => [z(w + ' (adj)', 90, 420 + i * 60), z('/x/', 240, 420 + i * 60)])] };
const book = [{ l: [z('UNIT 1: FAKE HOBBY', 90, 60), z('UNIT 2: FAKE RIVER 18', 90, 90)] }, open(1, ['• Fake present vs.', 'fake past']), drill(1), open(2, ['Reported fakes']), drill(2), gloss], f = F.read(book, 'SB.pdf');

test('rút tên Unit, từ vựng, ngữ pháp, ngữ âm', () => {
  assert.deepEqual(J(f.units.map(u => [u.n, u.title, u.vocab, u.grammar, u.sound])), [[1, 'Fake hobby', [...W[1], 'fake river walker'], ['Fake present vs. fake past'], ['Stress in words ending in -al and -ous']], [2, 'Fake river', W[2], ['Reported fakes'], ['Stress in words ending in -al and -ous']]]);
  assert.deepEqual(J(f.leads), { 'Ngữ pháp': ['Rewrite the fake statements using the grey pattern below.'] }); assert.equal(F.read([{ l: [z('Nothing here', 1, 1)] }], ''), null);
});
test('đoán Unit khi chắc, không chắc thì trả 0', () => {
  const g = F.norm({ units: [1, 2].map(n => ({ n, vocab: [...W[n], ...W[n].map(w => w + 'ish'), 'shared'] })) });
  assert.equal(F.unitOf(g, W[2].join(' ') + ' ' + W[2].map(w => w + 'ish').join(' ')), 2); assert.equal(F.unitOf(g, W[1].join(' ') + ' ' + W[2].join(' ')), 0); assert.equal(F.unitOf(g, 'shared words only'), 0); assert.equal(F.unitOf(null, 'x'), 0);
});
test('đoán phần theo lời dẫn, theo đáp án', () => {
  assert.equal(F.partOf(f, 'Rewrite the fake statements using the grey pattern.', []), 'Ngữ pháp'); assert.equal(F.partOf(f, 'Do it.', W[1]), 'Từ vựng'); assert.equal(F.partOf(f, 'Do it.', ['pen', 'cup', 'zorble']), ''); assert.equal(F.partOf(null, 'x', []), '');
  assert.equal(F.partOf(F.norm({ units: [{ n: 1 }], leads: { 'Ngữ pháp': ['Choose the correct answer A, B, C, or D.'] } }), 'Choose the correct answer A, B, C, or D.', []), '');
});
test('lớp theo tên file; dữ liệu lạ được dọn', () => {
  assert.equal(F.gradeOf('Global Success 11 SB.pdf'), 11); assert.equal(F.gradeOf('SGK_Tiếng Anh 8.pdf'), 8); assert.equal(F.gradeOf('book.pdf', [{ l: [z('Tiếng Anh 9', 1, 1)] }]), 9); assert.equal(F.gradeOf('book.pdf', []), 0);
  assert.deepEqual(J(F.norm({ units: [{ n: '3', vocab: ['a b', 'A b', 5, null] }, { n: 99 }, null], leads: { lạ: ['x'] } })), { v: 1, from: '', units: [{ n: 3, title: '', vocab: ['a b'], keys: [], grammar: [], sound: [], topic: [] }], leads: {} });
});

test('nhận chương trình, Unit: tên Unit, tên file, từ trong bài, dạng đề', () => {
  const V = { GS7: ['zorble', 'quindle', 'flimmer', 'gradnip', 'sproket', 'plonder'], GS8: ['kravin', 'moltep', 'sundrix', 'pelquo', 'harnik', 'vostle'] }, frames = { GS7: F.norm({ units: [{ n: 1, title: 'Fake music', vocab: ['aab'] }, { n: 2, title: 'Fake river', vocab: V.GS7 }] }), GS8: F.norm({ units: [{ n: 2, title: 'Fake desert', vocab: V.GS8 }, { n: 3, title: 'Fake market', vocab: ['aac'] }] }) };
  const at = (name, lines, x = {}) => { const w = F.where({ frames, name, lines, inName: '', inHead: '', group: '', nameAt: '', ...x }); return [w.p, w.u, w.sure]; }, body = V.GS8.map(w => 'The ' + w + ' is here.');
  assert.deepEqual(at('Unit 2.docx', ['UNIT 2: FAKE DESERT', ...body], { group: 'Unit 02', nameAt: 'Unit 02' }), ['GS8', 2, true]);
  assert.deepEqual(at('x.docx', body), ['GS8', 2, false]); assert.deepEqual(at('x.docx', ['Nothing here.']), ['', 0, false]);
  assert.deepEqual(at('GS07 Unit 2.docx', ['UNIT 2: FAKE DESERT'], { inName: 'GS7', group: 'Unit 02', nameAt: 'Unit 02' }), ['GS8', 2, false]); assert.deepEqual(at('GS07.docx', body, { inName: 'GS7' }).slice(0, 1).concat(at('GS07.docx', body, { inName: 'GS7' })[2]), ['GS7', false]);
  assert.deepEqual(at('IELTS 14.docx', body, { inName: 'IE' }), ['IE', 0, true]); const tn = ['Read the following advertisement.', 'the best arrangement of sentences', ...Array.from({ length: 40 }, (_, i) => 'Question ' + (i + 1) + '.')];
  assert.deepEqual(at('de 5.docx', tn), ['TN', 0, true]); assert.equal(at('Unit 2 test 1.docx', [...tn, ...body], { group: 'Unit 02', nameAt: 'Unit 02' })[0], 'GS8'); assert.deepEqual(J(F.where({ frames: {}, name: 'x', lines: ['a'] })).p, '');
});

test('khung từ tài liệu thường: đề mục đánh số, tên lấy ở dòng dưới, bỏ số trang', () => {
  const o = F.outline(['CONTENTS', 'Module 1: Fake sun ..... 4', 'Module 2 – FAKE MOON 9', 'Module 3', 'Fake stars', 'Test 1', 'Module 1: Fake sun', 'glorp (n) /x/', 'Listening', 'Module 2', 'Listening'], 'a.pdf');
  assert.deepEqual(J([o.kind, o.count, o.parts, o.units.map(u => u.title), o.units[0].vocab]), ['unit', 3, ['Nghe'], ['Fake sun', 'Fake moon', 'Fake stars'], ['glorp']]);
  assert.equal(F.outline(['Test 1', 'Test 2', 'Test 3'], '').kind, 'de'); assert.equal(F.outline(['Chuyên đề 1', 'Chuyên đề 2'], '').kind, 'unit'); assert.equal(F.outline(['Unit 7: only', 'x'], ''), null);
  assert.deepEqual(J(F.outline([1, 2, 3, 4].flatMap(n => ['Unit ' + n, 'www.fake.vn 04 35', 'Fake school page ' + n, ['Red', 'Blue', 'Green', 'Pink'][n - 1] + ' things']), '').units.map(u => u.title)), ['Red things', 'Blue things', 'Green things', 'Pink things']);
  assert.deepEqual(J(F.rowsOf([{ l: [z('Food', 200, 100), z('Unit 1', 90, 102), z('x', 90, 140)] }])), ['Unit 1 Food', 'x']);
});
