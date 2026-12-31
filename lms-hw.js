/* Mở bài tập về nhà theo phần đã dạy (Bảo yêu cầu 31/12/2026), lớp Global Success (AC06 đến AC12). Dùng chung cho lms-todo.js (ô ở phần điểm danh) và teacher.js (hàng Bài tập về nhà ở Lịch dạy).
   Bài lấy trong kho Học liệu (library_items) theo Unit và phần; mở là ghi assignment_classes, hạn 7 ngày. Bài nào đã có hạn thì giữ hạn cũ.
   Unit Test chỉ mở bản Mock (thi thử), không mở bản Luyện tập để các em không xem trước đề. */
(function () {
  'use strict';
  var UT = 'Unit Test', DAYS = 7, PARTS = ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Bài tập tăng cường', UT];
  var pad = function (n) { return String(n).padStart(2, '0'); }, ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }, at = function (k) { return new Date(k + 'T00:00:00'); };
  /* AC10 là GS10; lớp khác trả rỗng */
  function prog(code) { var m = /^AC0*(\d+)/i.exec(String(code || '')); return m ? 'GS' + (+m[1]) : ''; }
  /* "Từ vựng 02 · Mock" thuộc phần Từ vựng */
  function base(p) { return String(p || '').replace(/ · (?:Mock|Practice|In-class)$/, '').replace(/ \d+$/, ''); }
  async function load(c, progs) {
    if (!progs.length) return [];
    var r = await c.from('library_items').select('program,group_label,part,assignment_id,assignments(kind,is_active)').in('program', progs).not('assignment_id', 'is', null); if (r.error) throw r.error;
    return (r.data || []).filter(function (x) { return x.assignments && x.assignments.is_active && /^Unit \d+$/.test(x.group_label || ''); }).map(function (x) { return { id: x.assignment_id, prog: x.program, u: +x.group_label.slice(5), part: base(x.part), full: String(x.part || '').replace(/ · (?:Mock|Practice)$/, ''), kind: x.assignments.kind }; });
  }
  /* bài đang mở cho các lớp: { mã lớp: { mã bài: dòng assignment_classes } } */
  async function given(c, cids, rows) {
    var out = {}; cids.forEach(function (k) { out[k] = {}; }); if (!cids.length || !rows.length) return out;
    var r = await c.from('assignment_classes').select('assignment_id,class_id,week_start,due_at,open_at,session_dates,is_active').in('class_id', cids).in('assignment_id', rows.map(function (x) { return x.id; })); if (r.error) throw r.error;
    (r.data || []).forEach(function (x) { if (out[x.class_id]) out[x.class_id][x.assignment_id] = x; }); return out;
  }
  function pick(rows, pg, u, part) {
    var l = rows.filter(function (x) { return x.prog === pg && x.u === Number(u) && x.part === part; });
    return part === UT && l.some(function (x) { return x.kind === 'homework'; }) ? l.filter(function (x) { return x.kind === 'homework'; }) : l;
  }
  /* các phần có bài của một Unit, đúng thứ tự học; phần lạ (Đề thi 01) xếp sau */
  function parts(rows, pg, u) { var has = []; rows.forEach(function (x) { if (x.prog === pg && x.u === Number(u) && has.indexOf(x.part) < 0) has.push(x.part); }); var i = function (p) { var k = PARTS.indexOf(p); return k < 0 ? 99 : k; }; return has.sort(function (a, b) { return i(a) - i(b); }); }
  /* đang mở chưa, hạn nào (hạn xa nhất) */
  function state(L, g) {
    var on = L.filter(function (x) { return g[x.id] && g[x.id].is_active; }), due = on.map(function (x) { return g[x.id].due_at || ''; }).sort().pop() || '';
    return { on: on.length > 0, due: due, tx: due ? 'Hạn ' + dm(due) : on.length ? 'Đã mở' : 'Chưa mở' };
  }
  function dm(iso) { var d = new Date(iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  /* hạn: cuối ngày, 7 ngày sau buổi học; điểm danh trễ thì tính từ hôm nay để các em vẫn đủ một tuần */
  function due(date) { var k = ymd(new Date()), d = at(date > k ? date : k); d.setDate(d.getDate() + DAYS); d.setHours(23, 59, 0, 0); return d.toISOString(); }
  async function open(c, cid, date, L) {
    if (!L.length) return; var g = (await given(c, [cid], L))[cid], w = at(date); w.setDate(w.getDate() - (w.getDay() + 6) % 7); var week = ymd(w), end = due(date), now = Date.now();
    /* hạn chỉ đặt cho bản Mock; phần nào chỉ có bản Luyện tập thì đặt cho bản đó */
    var rows = L.map(function (x) {
      var o = g[x.id], live = o && o.is_active, hw = x.kind === 'homework' || !L.some(function (y) { return y.kind === 'homework' && y.full === x.full && y.u === x.u; });
      return { assignment_id: x.id, class_id: cid, is_active: true, due_at: live && o.due_at ? o.due_at : hw ? end : null, open_at: live && o.open_at && new Date(o.open_at) <= now ? o.open_at : null, week_start: live && o.week_start ? o.week_start : week, session_dates: live && (o.session_dates || []).length ? o.session_dates : [date] };
    });
    var r = await c.from('assignment_classes').upsert(rows, { onConflict: 'assignment_id,class_id' }); if (r.error) throw r.error;
  }
  async function close(c, cid, L) { var r = await c.from('assignment_classes').update({ is_active: false }).eq('class_id', cid).in('assignment_id', L.map(function (x) { return x.id; })); if (r.error) throw r.error; }
  window.GBHw = { UT: UT, PARTS: PARTS, prog: prog, load: load, given: given, pick: pick, parts: parts, state: state, dm: dm, due: due, open: open, close: close };
})();
