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
