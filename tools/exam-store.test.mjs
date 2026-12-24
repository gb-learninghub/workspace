/* Chạy: node --test tools/exam-store.test.mjs   (Supabase giả trong bộ nhớ) */
import test, { mock } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const code = fs.readFileSync(new URL('../exam-store.js', import.meta.url), 'utf8');
const J = x => JSON.parse(JSON.stringify(x)), tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
/* client giả: đủ các lệnh exam-store.js dùng */
function fake(rows) {
  const S = { rows, log: [], down: false, hold: null };
  S.client = { from(table) {
    const q = { op: 'select', where: [], body: null, cols: '*' };
    const api = {
      select(c) { if (q.op === 'select') q.cols = c; return api; }, insert(b) { q.op = 'insert'; q.body = J(b); return api; }, update(b) { q.op = 'update'; q.body = J(b); return api; }, delete() { q.op = 'delete'; return api; },
      eq(k, v) { q.where.push([k, v]); return api; }, is(k, v) { q.where.push([k, v]); return api; }, order() { return api; }, single() { q.one = 1; return api; }, maybeSingle() { q.one = 1; return api; },
      async then(ok, no) { return run().then(ok, no); }
    };
    async function run() {
      S.log.push({ table, ...q });
      if (S.hold) await S.hold;
      if (S.down) return { data: null, error: { message: 'Failed to fetch' } };
      if (q.op === 'insert') { if (S.rows.some(r => ['program', 'group_label', 'part'].every(k => r[k] === q.body[k]))) return { data: null, error: { code: '23505', message: 'dup' } }; const r = { id: S.rows.length + 1, rev: 1, published_at: null, ...q.body }; S.rows.push(r); return { data: J(r), error: null }; }
      const hit = S.rows.filter(r => q.where.every(([k, v]) => (r[k] ?? null) === v));
      if (q.op === 'update') hit.forEach(r => Object.assign(r, q.body));
      if (q.op === 'delete') S.rows = S.rows.filter(r => !hit.includes(r));
      return { data: q.one ? J(hit[0] || null) : J(hit), error: null };
    }
    return api;
  } };
  S.updates = () => S.log.filter(x => x.op === 'update');
  return S;
}
const box = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; };
const row = (o = {}) => ({ id: 7, program: 'TN', group_label: 'Đề 16', group_order: 160, part: '', format: 'tn', draft: { v: 1, t: 'cũ' }, rev: 3, published_at: null, ...o });
function setup(t, rows = [row()], st = box()) {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] }); t.after(() => mock.timers.reset());
  const ctx = vm.createContext({ setTimeout: (...a) => setTimeout(...a), clearTimeout: x => clearTimeout(x), Date }); vm.runInContext(code, ctx);
  const s = fake(rows), store = ctx.GBExamStore.create(s.client, st), states = []; store.onState(x => states.push(x));
  return { s, st, store, states, go: async ms => { mock.timers.tick(ms); await tick(); } };
}
const KEY = 'gb_exam:7';

test('gõ liên tục chỉ gửi một lần sau 1200ms', async t => { const { s, store, go } = setup(t); await store.open(7); for (let i = 0; i < 5; i++) { store.save(7, { v: 1, t: 'a' + i }); await go(300); } assert.equal(s.updates().length, 0); await go(900); assert.equal(s.updates().length, 1); assert.equal(s.rows[0].draft.t, 'a4'); });
test('update kèm rev đang giữ và tăng rev', async t => { const { s, store, go } = setup(t); await store.open(7); store.save(7, { t: 'x' }); await go(1200); const u = s.updates()[0]; assert.deepEqual(u.where, [['id', 7], ['rev', 3]]); assert.equal(u.body.rev, 4); store.save(7, { t: 'y' }); await go(1200); assert.equal(s.rows[0].rev, 5); });
test('mất mạng: offline, giữ bản tạm, thử lại 4s, 8s, tối đa 30s', async t => { const { s, st, store, states, go } = setup(t); await store.open(7); s.down = true; store.save(7, { t: 'x' }); await go(1200); assert.equal(states.at(-1), 'offline'); assert.ok(st.m.has(KEY));
  for (const w of [4000, 8000, 16000, 30000, 30000]) { const n = s.updates().length; await go(w - 1); assert.equal(s.updates().length, n); await go(1); assert.equal(s.updates().length, n + 1); }
  s.down = false; await go(30000); assert.equal(states.at(-1), 'saved'); assert.equal(s.rows[0].draft.t, 'x'); assert.ok(!st.m.has(KEY)); });
test('tải lại khi còn bản tạm cùng rev', async t => { const st = box(); st.setItem(KEY, JSON.stringify({ rev: 3, doc: { t: 'tạm' } })); const { s, store, go } = setup(t, [row()], st); const r = await store.open(7); assert.equal(r.doc.t, 'tạm'); assert.equal(r.local, true); await go(1200); assert.equal(s.rows[0].draft.t, 'tạm'); });
test('bản tạm cũ rev hơn server: conflict, giữ cả hai', async t => { const st = box(); st.setItem(KEY, JSON.stringify({ rev: 2, doc: { t: 'tạm' } })); const { s, store, states, go } = setup(t, [row()], st); const r = await store.open(7); assert.equal(r.doc.t, 'tạm'); assert.equal(states.at(-1), 'conflict'); await go(60000); assert.equal(s.updates().length, 0); assert.ok(st.m.has(KEY)); });
test('bản tạm giống hệt server (đã gửi, chưa kịp nhận trả lời) thì không báo conflict', async t => { const st = box(); st.setItem(KEY, JSON.stringify({ rev: 2, doc: { t: 'cũ', v: 1 } })); const { store, states } = setup(t, [row()], st); const r = await store.open(7); assert.equal(r.local, false); assert.notEqual(states.at(-1), 'conflict'); assert.ok(!st.m.has(KEY)); });
test('máy khác đã lưu: conflict, ngừng tự gửi, vẫn giữ chữ mới gõ', async t => { const { s, st, store, states, go } = setup(t); await store.open(7); Object.assign(s.rows[0], { rev: 9, draft: { t: 'máy kia' } }); store.save(7, { t: 'máy này' }); await go(1200); assert.equal(states.at(-1), 'conflict'); store.save(7, { t: 'máy này 2' }); await go(60000); assert.equal(s.updates().length, 1); assert.equal(s.rows[0].draft.t, 'máy kia'); assert.equal(JSON.parse(st.getItem(KEY)).doc.t, 'máy này 2'); });
test('mất câu trả lời của lần lưu trước thì không báo conflict với chính mình', async t => { const { s, store, states, go } = setup(t); await store.open(7); store.save(7, { t: 'x' }); Object.assign(s.rows[0], { rev: 4, draft: { t: 'x' } }); await go(1200); assert.equal(states.at(-1), 'saved'); store.save(7, { t: 'y' }); await go(1200); assert.equal(s.rows[0].draft.t, 'y'); });
test('takeTheirs bỏ bản tạm; keepMine ghi đè bằng rev mới nhất', async t => { const { s, st, store, states, go } = setup(t); await store.open(7); const clash = async v => { Object.assign(s.rows[0], { rev: s.rows[0].rev + 5, draft: { t: 'kia ' + v } }); store.save(7, { t: 'này ' + v }); await go(1200); assert.equal(states.at(-1), 'conflict'); };
  await clash(1); assert.equal((await store.takeTheirs(7)).t, 'kia 1'); assert.ok(!st.m.has(KEY)); assert.equal(states.at(-1), 'saved');
  await clash(2); await store.keepMine(7); assert.equal(s.rows[0].draft.t, 'này 2'); assert.equal(states.at(-1), 'saved'); store.save(7, { t: 'tiếp' }); await go(1200); assert.equal(s.rows[0].draft.t, 'tiếp'); });
test('gõ thêm trong lúc đang gửi: không xóa bản tạm, gửi tiếp', async t => { const { s, st, store, go } = setup(t); await store.open(7); let free; s.hold = new Promise(r => { free = r; }); store.save(7, { t: 'a' }); await go(1200); store.save(7, { t: 'b' }); s.hold = null; free(); await tick(); assert.equal(JSON.parse(st.getItem(KEY)).doc.t, 'b'); assert.equal(JSON.parse(st.getItem(KEY)).rev, 4); await go(1200); assert.equal(s.rows[0].draft.t, 'b'); assert.ok(!st.m.has(KEY)); });
test('flush gửi ngay phần đang chờ', async t => { const { s, store } = setup(t); await store.open(7); store.save(7, { t: 'x' }); await store.flush(); assert.equal(s.rows[0].draft.t, 'x'); });
test('add: trả id, trùng chỗ ném slot_taken', async t => { const { store } = setup(t); const o = { program: 'TN', group_label: 'Đề 17', group_order: 170, part: '', format: 'tn', doc: { t: 1 } }; const r = await store.add(o); assert.ok(r.id && r.rev === 1); await assert.rejects(store.add(o), /slot_taken/); });
test('storage đầy hoặc bị chặn vẫn lưu lên server', async t => { const no = () => { throw new Error('quota'); }; const { s, store, go } = setup(t, [row()], { getItem: no, setItem: no, removeItem: no }); await store.open(7); store.save(7, { t: 'x' }); await go(1200); assert.equal(s.rows[0].draft.t, 'x'); });
test('list không kéo draft; remove xóa dòng và bản tạm, không gửi lại', async t => { const { s, st, store, go } = setup(t); await store.list(); assert.ok(!/draft/.test(s.log[0].cols)); await store.open(7); store.save(7, { t: 'x' }); await store.remove(7); await go(60000); assert.equal(s.rows.length, 0); assert.ok(!st.m.has(KEY)); assert.equal(s.updates().length, 0); });
test('đề không còn: open ném not_found', async t => { const { store } = setup(t, []); await assert.rejects(store.open(7), /not_found/); });
test('nháp bị xóa ở máy khác: báo gone, không gửi mãi', async t => { const { s, store, states, go } = setup(t); await store.open(7); s.rows = []; store.save(7, { t: 'x' }); await go(1200); assert.equal(states.at(-1), 'gone'); const n = s.log.length; await go(60000); assert.equal(s.log.length, n); });
test('mở lại khi lần trước còn chờ mạng: chỉ một luồng gửi', async t => { const { s, store, states, go } = setup(t); await store.open(7); s.down = true; store.save(7, { t: 'x' }); await go(1200); s.down = false; const r = await store.open(7); assert.equal(r.doc.t, 'x'); await go(60000); assert.equal(s.rows[0].draft.t, 'x'); assert.equal(s.rows[0].rev, 4); assert.equal(states.at(-1), 'saved'); });
