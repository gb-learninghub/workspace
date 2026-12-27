import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../lms-fund.js');
const s = (d, status = 'done') => ({ session_date: d, status });
const weeks = F.weeksOf([s('2026-12-01'), s('2026-12-03'), s('2026-12-09', 'cancel'), s('2026-12-15'), s('2026-12-27', 'planned')]);
const st = { id: 5, created_at: '2026-09-01T00:00:00Z' };
test('bỏ tuần nghỉ, Chủ nhật thuộc tuần trước đó', () => assert.deepEqual(weeks, ['2026-11-30', '2026-12-14', '2026-12-21']));
test('thiếu, góp dư', () => {
  const f = F.setup(null, true, 10000, '2026-12-02', '2026-12-27');
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 30000);
  f.pays[5] = { '2026-11-30': 50000 };
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 0);
  assert.equal(F.total(f), 50000);
});
test('em vào sau tính từ tuần bắt đầu học', () => {
  const f = F.setup(null, true, 10000, '2026-11-30', '2026-12-27');
  assert.equal(F.of(f, { id: 6, start_date: '2026-12-16' }, weeks, '2026-12-21').short, 20000);
});
test('đổi mức không đổi tuần cũ', () => {
  let f = F.setup(null, true, 10000, '2026-11-30', '2026-12-27'); f.pays[5] = { '2026-11-30': 10000 };
  f = F.setup(f, true, 20000, '2026-11-30', '2026-12-27');
  assert.equal(F.rate(f, '2026-12-14'), 10000); assert.equal(F.rate(f, '2026-12-21'), 20000);
  assert.equal(F.of(f, st, weeks, '2026-12-21').short, 30000);
});
test('tắt quỹ giữ số đã góp, chưa từng bật thì không lưu', () => {
  const f = F.setup(null, true, 10000, '2026-11-30', '2026-12-27'); f.pays[5] = { '2026-11-30': 10000 };
  const off = F.setup(f, false, 0, '', '2026-12-27');
  assert.equal(off.on, false); assert.equal(F.total(off), 10000);
  assert.equal(F.setup(null, false, 0, '', '2026-12-27'), null);
});
