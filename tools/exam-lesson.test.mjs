/* Chạy: node --test tools/exam-lesson.test.mjs   (dữ liệu giả, không có tài liệu thật) */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const ctx = vm.createContext({ console }); ctx.window = ctx; vm.runInContext(fs.readFileSync(new URL('../exam-lesson.js', import.meta.url), 'utf8'), ctx);
const L = ctx.GBLesson, plain = x => JSON.parse(JSON.stringify(x)), row = (...c) => c.map(h => ({ h })), id = x => x, P = h => ({ h });
const HEAD = row('STT', 'TỪ VỰNG', 'PHIÊN ÂM', 'TỪ LOẠI', 'NGHĨA');
test('bảng từ có hàng ngang STRUCTURES: thành hai mục Từ vựng; ô gộp nhiều từ thì tách', () => {
  const G = plain(L.many('Từ vựng', [{ th: true, tb: [HEAD, row('<b>1</b>', '<b>fakea</b><br><b>fakeb</b>', '/a/<br>/b/', 'n<br>v', 'giả a<br>giả b'), row('2', 'fakec', '/c/', 'n', 'giả c<br>còn gọi là c'), row('<b>STRUCTURES</b>'), row('STT', 'CẤU TRÚC', 'NGHĨA', '', ''), row('1', 'fake with sb', 'giả với ai', '', '')] }]));
  assert.deepEqual(G.map(s => [s.k, s.t]), [['voc', 'Từ vựng'], ['voc', 'Structures']]); assert.deepEqual(G[0].r.map(r => [r.w, r.i, r.p, r.m].join('|')), ['fakea|/a/|n|giả a', 'fakeb|/b/|v|giả b', 'fakec|/c/|n|giả c còn gọi là c']); assert.equal(G[1].r[0].w + '|' + G[1].r[0].m, 'fake with sb|giả với ai');
});
test('trên 30 từ thì mỗi trang 20 từ; bảng có hình giữ là Ghi chú nhưng vẫn có loa', () => {
  const T = n => [{ th: true, tb: [row('Word', 'Meaning'), ...Array.from({ length: n }, (_, i) => row('fake' + 'abcdefghij'[i % 10], 'giả'))] }]; assert.equal(L.many('x', T(31))[0].n, 20); assert.equal(L.many('x', T(30))[0].n, undefined); assert.equal(L.clean(L.many('x', T(31)), id)[0].n, 20);
  const N = L.many('Từ vựng', [{ th: true, tb: [row('New words', 'Meaning', 'Picture'), [{ h: 'fakeone' }, { h: 'giả' }, { h: '', pic: [{ src: 'https://x/y.png', w: 9, h: 9 }] }]] }]); assert.equal(N[0].k, 'nt'); const K = L.pack([{ label: 'a', ly: L.clean(N, id, x => x.pic ? { pic: x.pic } : {}) }]); assert.deepEqual(plain(L.words(K)), ['fakeone']); L.voice(K, { fakeone: 'https://x/a.mp3' }); assert.equal(K[0].ly[0].b[0].tb[1][0].a, 'https://x/a.mp3');
});
test('ngữ pháp trong ô khung: tách theo tiêu đề đậm, có công thức, ví dụ kèm nghĩa, không mất chữ', () => {
  const src = [{ tb: [row('<b>FAKE AND REAL FORMS</b>'), row('<b>Fake forms</b>'), row('–  Dùng khi giả.<br>–  Ta có cấu trúc:')] }, { tb: [row('<b>HAVE + SOMEONE + BARE</b><br><b>GET + SOMEONE + TO</b>')] }, { tb: [row('<b>Ví dụ:</b><br>–  We <b>faked</b> it.<br>(Chúng tôi giả vờ.)'), row('<b>Real forms</b>'), row('–  Dùng khi thật.')] }, { tb: [row('<b>HAVE/GET + THING + DONE</b>')] }];
  const G = plain(L.many('Ngữ pháp', src)); assert.deepEqual(G.map(s => [s.k, s.t, s.f.length]), [['gr', 'Fake forms', 2], ['gr', 'Real forms', 1]]); assert.deepEqual([G[0].x[0].h, G[0].x[0].v], ['We <b>faked</b> it.', 'Chúng tôi giả vờ.']); assert.match(G[0].u, /FAKE AND REAL FORMS.*Dùng khi giả/);
});
test('chữ không có công thức thì để nguyên Ghi chú', () => { const G = L.many('a', [P('<b>One</b>'), P('Fake note.'), P('<b>Two</b>'), P('Fake note two.')]); assert.equal(G.length, 1); assert.equal(G[0].k, 'nt'); assert.equal(G[0].b.length, 4); });
test('tách, gộp mục, số từ mỗi trang', () => {
  const p = { ly: [{ ...L.blank('voc', 'Từ vựng'), r: ['a', 'b', 'c'].map(w => ({ w, p: '', i: '', m: '', e: '' })) }] }, A = m => plain(L.apply(p, m, id, id));
  assert.deepEqual(A({ op: 'cut', s: 0, path: ['r', 1] }), { s: 1, path: ['t'] }); assert.deepEqual(p.ly.map(s => [s.t, s.r.map(x => x.w).join('')]), [['Từ vựng', 'a'], ['Từ vựng 02', 'bc']]); assert.equal(A({ op: 'cut', s: 0, path: ['r', 0] }), null);
  A({ op: 'join', s: 1, path: [] }); assert.equal(p.ly.length, 1); assert.equal(p.ly[0].r.map(x => x.w).join(''), 'abc'); A({ op: 'n', s: 0, v: 20, path: [] }); assert.equal(p.ly[0].n, 20); A({ op: 'n', s: 0, v: 0, path: [] }); assert.equal('n' in p.ly[0], false);
});
test('Phát âm: mỗi ký hiệu âm một cột, có dấu hiệu, cách đọc, từ ví dụ; lưu ý không mất', () => {
  const G = plain(L.many('Phonetics', [P('<b>Fake endings</b>'), P('/t/: sau âm vô thanh. Ví dụ: faked, stopt'), P('Cách đọc: bật hơi nhẹ'), P('/ɪd/: sau âm /t/, /d/'), P('wanted /ˈwɒntɪd/, needed'), P('Lưu ý: naked đọc /ɪd/')])); assert.equal(G.length, 1); const g = G[0];
  assert.deepEqual([g.k, g.t, g.a.map(x => x.h).join(), g.a[0].d, g.a[0].c, g.a[0].w.map(w => w.w).join(), g.a[1].d, g.a[1].w[0].i, g.l], ['ph', 'Fake endings', '/t/,/ɪd/', 'sau âm vô thanh', 'bật hơi nhẹ', 'faked,stopt', 'sau âm /t/, /d/', '/ˈwɒntɪd/', 'Lưu ý: naked đọc /ɪd/']);
  const K = L.pack([{ label: 'a', ly: L.clean(G, id) }]); assert.deepEqual(plain(L.words(K)), ['faked', 'stopt', 'wanted', 'needed']); L.voice(K, { wanted: 'https://x/a.mp3' }); assert.equal(K[0].ly[0].a[1].w[0].a, 'https://x/a.mp3'); assert.ok(!/"(key|ans|exp|answer|explanation|eloc|ev|keys)" ?:/.test(JSON.stringify(K)));
  const T = plain(L.many('Phát âm', [{ tb: [row('/ɪ/', '/iː/'), row('ship', 'sheep'), row('sit', 'seat')] }])); assert.deepEqual([T[0].k, T[0].a[1].w.map(w => w.w).join()], ['ph', 'sheep,seat']);
  assert.equal(L.many('a', [P('Fake note /t/ here.'), P('Another /d/ note.')])[0].k, 'nt');
});
test('Phát âm: thêm, xóa, dời, dán từ; mẫu trống thì học sinh không thấy', () => {
  const p = { ly: [L.blank('ph', '')] }, A = m => plain(L.apply(p, m, id, id)), a = () => p.ly[0].a; assert.equal(L.pack([{ label: 'a', ly: p.ly }]).length, 0);
  A({ op: 'text', s: 0, path: ['a', 0, 'h'], v: '/t/' }); A({ op: 'text', s: 0, path: ['a', 0, 'w', 1, 'w'], v: 'fak<b>ed</b>' }); assert.equal(a()[0].w[1].w, 'fak<b>ed</b>'); assert.deepEqual(A({ op: 'wup', s: 0, path: ['a', 0, 'w', 1] }), { s: 0, path: ['a', 0, 'w', 0, 'w'] }); assert.deepEqual(A({ op: 'w+', s: 0, path: ['a', 0, 'w', 0] }).path, ['a', 0, 'w', 1, 'w']); A({ op: 'w-', s: 0, path: ['a', 0, 'w', 1] });
  A({ op: 'wmany', s: 0, path: ['a', 1, 'w', 0], v: 'one /wʌn/, two\nthree' }); assert.deepEqual(plain(a()[1].w.map(w => w.w + w.i)), ['one/wʌn/', 'two', 'three']); A({ op: 'del', s: 0, path: ['a', 2] }); assert.equal(a().length, 2); assert.equal(L.pack([{ label: 'a', ly: p.ly }])[0].ly[0].a[0].w[0].w, 'fak<b>ed</b>');
});
test('mẫu Khác: tự nhận kỹ năng theo tên, tiêu đề, phần; Bảo chọn thì theo Bảo', () => {
  const s = (t, ...b) => ({ ...L.blank('nt', t), b: b.map(P) }); assert.equal(L.aim(s('Reading tips')), 'Đọc'); assert.equal(L.aim(s('Cách viết email')), 'Viết'); assert.equal(L.aim(s('', '<b>Kỹ năng nghe</b>', 'x')), 'Nghe'); assert.equal(L.aim(s('Fake'), { nd: 'Nói' }), 'Nói'); assert.equal(L.aim(s('Fake'), { nd: 'Từ vựng' }), ''); assert.equal(L.aim({ ...s('Reading'), c: 'Viết' }), 'Viết'); assert.equal(L.aim({ ...s('Reading'), c: '-' }), '');
  assert.equal(L.pack([{ label: 'a', ly: L.clean([s('Reading tips', 'x')], id) }])[0].ly[0].c, 'Đọc'); const p = { ly: [s('a', 'Fake <i>head</i>')] }; L.apply(p, { op: 'head', s: 0, path: ['b', 0] }, id, id); assert.equal(p.ly[0].b[0].h, '<b>Fake head</b>'); L.apply(p, { op: 'head', s: 0, path: ['b', 0] }, id, id); assert.equal(p.ly[0].b[0].h, 'Fake head');
});
test('tô từ đang học trong ví dụ: dạng chia, bất quy tắc, cụm bị tách, không tô nhầm', () => {
  const t = (w, e, want) => assert.equal(L.lit(w, e).replace(/<b class="hw">/g, '[').replace(/<\/b>/g, ']'), want);
  t('tackle', 'We are tackling the homework.', 'We are [tackling] the homework.'); t('catastrophe', 'Two catastrophes.', 'Two [catastrophes].'); t('carry', 'She carried it.', 'She [carried] it.'); t('stop', 'He stopped.', 'He [stopped].'); t('take responsibility for', 'I took responsibility for it.', 'I [took responsibility for] it.');
  t('look sth up', 'Look the word up.', '[Look] the word [up].'); t('rise', 'Prices rose fast. They rise.', 'Prices [rose] fast. They [rise].'); t('art', 'I start the party.', 'I start the party.'); t('change one\u2019s mind', 'She changed her mind.', 'She [changed her mind].'); t('a < b', 'x < y & z', 'x &lt; y &amp; z'); t('', 'Hi.', 'Hi.');
});
test('CEFR: chọn được, mức lạ thì bỏ, đọc được cột CEFR trong bảng Word', () => {
  const Z = { ly: L.clean([{ k: 'voc', t: '', r: [{ w: 'a', lv: 'B1' }, { w: 'b', lv: 'x' }] }], id) }; assert.deepEqual(plain(Z.ly[0].r.map(x => x.lv || '')), ['B1', '']);
  L.apply(Z, { op: 'lv', s: 0, path: ['r', 1], v: 'C2' }, id, id); L.apply(Z, { op: 'lv', s: 0, path: ['r', 0], v: '' }, id, id); assert.deepEqual(plain(Z.ly[0].r.map(x => x.lv || '')), ['', 'C2']);
  const G = plain(L.many('Từ vựng', [{ th: true, tb: [row('STT', 'TỪ VỰNG', 'TỪ LOẠI', 'CEFR', 'NGHĨA'), row('1', 'fakea', 'n', 'b2', 'giả a'), row('2', 'fakeb', 'n', '?', 'giả b')] }])); assert.deepEqual(G[0].r.map(x => x.lv || ''), ['B2', '']);
});
test('collocation: gõ mỗi dòng một cụm, xóa trống thì bỏ, tách cụm và nghĩa, tối đa năm', () => {
  const Z = { ly: L.clean([{ k: 'voc', t: '', r: [{ w: 'a' }] }], id) }; L.apply(Z, { op: 'text', s: 0, path: ['r', 0, 'co'], v: 'well-known fact - sự thật<br>do it: làm &amp; xong<br>' }, id, id); assert.equal(Z.ly[0].r[0].co, 'well-known fact - sự thật\ndo it: làm & xong'); assert.deepEqual(plain(L.colls(Z.ly[0].r[0].co)), [{ c: 'well-known fact', m: 'sự thật' }, { c: 'do it', m: 'làm & xong' }]); assert.equal(L.colls('a b\n'.repeat(9)).length, 5);
  L.apply(Z, { op: 'tp', s: 0, path: ['r', 0], v: 'Law' }, id, id); assert.equal(L.clean(plain(Z.ly), id)[0].r[0].tp, 'Law'); L.apply(Z, { op: 'text', s: 0, path: ['r', 0, 'co'], v: '' }, id, id); assert.ok(!('co' in Z.ly[0].r[0]));
});
test('ví dụ nhiều câu: xuống dòng giữ nguyên, dòng trống bỏ', () => {
  const Z = { ly: L.clean([{ k: 'voc', t: '', r: [{ w: 'a' }] }], id) }; L.apply(Z, { op: 'text', s: 0, path: ['r', 0, 'e'], v: 'Câu  một.<br><br>Câu hai.<br>' }, id, id); assert.equal(Z.ly[0].r[0].e, 'Câu một.\nCâu hai.'); assert.equal(L.clean(plain(Z.ly), id)[0].r[0].e, 'Câu một.\nCâu hai.');
});
