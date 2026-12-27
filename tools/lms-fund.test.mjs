import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../lms-fund.js');
const s = (d, status = 'done') => ({ session_date: d, status });
const weeks = F.weeksOf([s('2026-12-01'), s('2026-12-03'), s('2026-12-09', 'cancel'), s('2026-12-15'), s('2026-12-27', 'planned')]);
const st = { id: 5, created_at: '2026-09-01T00:00:00Z' };
test('bỏ tuần nghỉ, Chủ nhật thuộc tuần trước đó', () => assert.deepEqual(weeks, ['2026-11-30', '2026-12-14', '2026-12-21']));
test('thiếu, góp dư', () => {
  const f = F.setup(null, true, [{ from: '2026-12-02', amount: 10000 }]);
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 30000);
  f.pays[5] = { '2026-11-30': 50000 };
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 0);
  assert.equal(F.total(f), 50000);
});
test('em vào sau tính từ tuần bắt đầu học', () => {
  const f = F.setup(null, true, [{ from: '2026-11-30', amount: 10000 }]);
  assert.equal(F.of(f, { id: 6, start_date: '2026-12-16' }, weeks, '2026-12-21').short, 20000);
});
test('đổi mức không đổi tuần cũ', () => {
  let f = F.setup(null, true, [{ from: '2026-11-30', amount: 10000 }]); f.pays[5] = { '2026-11-30': 10000 };
  f = F.setup(f, true, [{ from: '2026-12-22', amount: 20000 }, { from: '2026-11-30', amount: 10000 }]);
  assert.equal(F.rate(f, '2026-12-14'), 10000); assert.equal(F.rate(f, '2026-12-21'), 20000);
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 30000);
});
test('tắt quỹ giữ số đã góp, chưa từng bật thì không lưu', () => {
  const f = F.setup(null, true, [{ from: '2026-11-30', amount: 10000 }]); f.pays[5] = { '2026-11-30': 10000 };
  const off = F.setup(f, false, []);
  assert.equal(off.on, false); assert.equal(F.total(off), 10000);
  assert.equal(F.setup(null, false, []), null);
});
test('20k từ tháng 10, 10k từ tháng 1; em nhập web đợt đầu tính từ đầu quỹ, em mới tính từ lúc vào', () => {
  const f = F.setup(null, true, [{ from: '2027-01-04', amount: 10000 }, { from: '2026-10-01', amount: 20000 }]);
  const w = F.weeksOf([s('2026-10-02'), s('2026-10-09'), s('2026-12-30'), s('2027-01-05')]);
  assert.equal(f.from, '2026-09-28');
  assert.equal(F.of(f, { id: 1, created_at: '2026-11-09T05:00:00Z' }, w, '2027-01-04').due, 70000);
  assert.equal(F.of(f, { id: 2, created_at: '2026-12-12T05:00:00Z' }, w, '2027-01-04').due, 30000);
});
test('đã chi', () => assert.equal(F.spent({ spends: [{ amount: 5000 }, { amount: 7000 }] }), 12000));
test('tick nhiều tuần, bỏ tick; đổi mức thì tuần đã tick theo mức mới', () => {
  let f = F.setup(null, true, [{ from: '2026-12-14', amount: 20000 }]);
  F.put(f, [{ sid: 5, week: '2026-12-14', amount: 20000 }, { sid: 5, week: '2026-12-21', amount: 20000 }, { sid: 6, week: '2026-12-21', amount: 20000 }]);
  F.put(f, [{ sid: 6, week: '2026-12-21', amount: 0 }]);
  assert.deepEqual(Object.keys(f.pays), ['5']);
  const g = F.setup(f, true, [{ from: '2026-12-14', amount: 20000 }, { from: '2026-12-21', amount: 10000 }]);
  assert.equal(F.total(g), 30000); assert.equal(F.total(f), 40000);
  assert.equal(F.of(g, { id: 5 }, ['2026-12-14', '2026-12-21'], '2026-12-21').short, 0);
});
test('tuần nghỉ đóng không tính thiếu, số đã góp vẫn giữ', () => {
  const f = { on: true, from: '2026-12-07', rates: [{ from: '2026-12-07', amount: 20000 }], off: ['2026-12-14'], pays: { 5: { '2026-12-14': 20000 } } }, w = ['2026-12-07', '2026-12-14', '2026-12-21'];
  assert.equal(F.of(f, { id: 6 }, w, '2026-12-21').short, 40000);
  assert.equal(F.of(f, { id: 5 }, w, '2026-12-21').short, 20000);
  assert.equal(F.total(f), 20000);
});
test('thêm, sửa, xóa thành viên ngoài lớp', async () => {
  let v = { 5: { on: true, from: '2026-12-07', rates: [{ from: '2026-12-07', amount: 20000 }], pays: { ma: { '2026-12-21': 20000 }, 5: { '2026-12-21': 20000 } } } };
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { value: structuredClone(v) } }), upsert: async x => { v = x.value; return {}; } }, c = { from: () => q };
  await F.member(c, 5, 'ma', { name: 'Lan', from: '2026-12-16' });
  const f = await F.member(c, 5, 'ma', { name: 'Lan Anh', from: '2026-12-16' });
  assert.equal(f.extra.length, 1);
  const [x] = F.extras(f);
  assert.equal(x.student_name, 'Lan Anh');
  assert.equal(F.of(f, x, ['2026-12-07', '2026-12-14', '2026-12-21'], '2026-12-21').due, 40000);
  for (let i = 0; i < 2; i++) await F.change(c, 5, g => F.skip(g, '2026-12-14', true));
  assert.deepEqual(v[5].off, ['2026-12-14']);
  await F.change(c, 5, g => F.skip(g, '2026-12-14', false)); await F.member(c, 5, 'ma', null);
  assert.deepEqual([v[5].off, v[5].extra, Object.keys(v[5].pays)], [[], [], ['5']]);
});
test('số góp gộp: tick tuần trước thì chia ra, tick tuần sau là góp thêm', () => {
  const f = { rates: [{ from: '2026-12-07', amount: 20000 }], pays: { 5: { '2026-12-21': 60000 } } }, t = w => F.put(f, [{ sid: 5, week: w, amount: 20000 }]);
  t('2026-12-07'); t('2026-12-14');
  assert.deepEqual(f.pays[5], { '2026-12-07': 20000, '2026-12-14': 20000, '2026-12-21': 20000 });
  t('2026-11-30'); assert.equal(F.total(f), 80000);
  f.pays[5]['2026-12-21'] = 60000; t('2026-12-28'); assert.equal(f.pays[5]['2026-12-21'], 60000);
});
test('không đóng riêng từng người: chỉ người đó không tính thiếu', () => {
  const w = ['2026-12-14', '2026-12-21'], f = { from: w[0], rates: [{ from: w[0], amount: 20000 }], pays: { 5: { [w[1]]: 60000 }, 6: { [w[0]]: 20000 } } };
  F.mark(f, w[0], [{ sid: 6, st: 'free' }]);
  assert.equal(F.of(f, { id: 6 }, w, w[1]).short, 20000); assert.equal(F.of(f, { id: 7 }, w, w[1]).short, 40000);
  assert.equal(F.total(f), 60000);
  F.mark(f, w[1], [{ sid: 5, st: 'paid' }]); assert.equal(f.pays[5][w[1]], 60000);
  F.mark(f, w[0], [{ sid: 6, st: 'paid' }]); assert.deepEqual([f.free, f.pays[6]], [{}, { [w[0]]: 20000 }]);
});
test('đóng trước: không báo thiếu tuần chưa tới, không bù vào tuần đang thiếu', () => {
  const w = ['2026-12-14', '2026-12-21'], f = { from: w[0], rates: [{ from: w[0], amount: 20000 }, { from: '2026-12-28', amount: 10000 }], pays: { 5: { [w[0]]: 20000, '2026-12-28': 10000 } } };
  assert.equal(F.of(f, { id: 5 }, w, w[1]).short, 20000);
  assert.equal(F.of(f, { id: 5 }, w.concat('2026-12-28'), '2026-12-28').short, 20000);
  f.pays[5][w[1]] = 20000; assert.equal(F.of(f, { id: 5 }, w, w[1]).short, 0);
  f.off = ['2026-12-28']; delete f.pays[5][w[1]]; assert.equal(F.of(f, { id: 5 }, w, w[1]).short, 10000);
  assert.deepEqual(F.nextWeeks([{ session_date: '2027-01-05', status: 'holiday' }, { session_date: '2027-01-12', status: 'planned' }], w[1]), [w[1], '2026-12-28', '2027-01-11', '2027-01-18', '2027-01-25']);
});
test('các tuần còn thiếu: cũ trước, bỏ tuần không đóng, số gộp chia vào tuần cũ', () => {
  const w = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'], f = { from: w[0], rates: [{ from: w[0], amount: 20000 }], off: [w[1]], pays: { 5: { [w[2]]: 40000 } } };
  assert.deepEqual(F.owed(f, { id: 6 }, w, w[3]), [w[0], w[2], w[3]]);
  assert.deepEqual(F.owed(f, { id: 5 }, w, w[3]), [w[3]]);
  assert.deepEqual(f.pays[5], { [w[2]]: 20000, [w[0]]: 20000 });
  F.owed(f, { id: 5 }, w, w[3]).forEach(m => F.mark(f, m, [{ sid: 5, st: 'paid' }]));
  assert.equal(F.of(f, { id: 5 }, w, w[3]).short, 0);
});
