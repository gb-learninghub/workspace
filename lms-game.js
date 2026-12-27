/* Điểm game theo tháng (Bảo duyệt mẫu 27/12/2026), dùng chung cho classes.html (ô Có điểm game trong cửa sổ Sửa lớp) và class.html (mục Điểm game).
   Lưu ở app_settings khoá class_games: { mã số lớp: { on, plays: [{ id, date, name, pts: { mã số em: điểm } }] } }; em không chơi thì không có trong pts.
   Cách cộng, xếp hạng phải giống hàm student_game ở Supabase (docs/superpowers/sql/2026-12-27-student-game.sql). Không trộn vào điểm bài tập. */
(function () {
  'use strict';
  var KEY = 'class_games', line = Promise.resolve();
  /* các lần chơi của tháng mo (YYYY-MM), cũ trước */
  function of(g, mo) {
    return ((g && g.plays) || []).filter(function (x) { return x.date.slice(0, 7) === mo; })
      .sort(function (a, b) { return a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.id < b.id ? -1 : 1; });
  }
  /* xếp hạng: điểm cao trước, bằng điểm thì cùng hạng */
  function rank(g, students, mo) {
    var l = of(g, mo), r = students.map(function (st) {
      return { st: st, total: l.reduce(function (a, x) { return a + (Number(x.pts[st.id]) || 0); }, 0) };
    }).sort(function (a, b) { return b.total - a.total || a.st.student_name.localeCompare(b.st.student_name, 'vi'); });
    r.forEach(function (x) { x.rank = r.filter(function (y) { return y.total > x.total; }).length + 1; });
    return r;
  }
  /* tháng có chơi và tháng này, mới trước */
  function months(g, now) {
    var o = {}; o[now] = 1;
    ((g && g.plays) || []).forEach(function (x) { o[x.date.slice(0, 7)] = 1; });
    return Object.keys(o).sort().reverse();
  }
  /* tắt vẫn giữ điểm đã ghi */
  function setup(g, on) {
    if (!g && !on) return null;
    return Object.assign({ plays: [] }, g, { on: !!on });
  }
  /* thêm, sửa một lần chơi; x = null là xóa. Em đã chuyển lớp thì giữ điểm cũ: keep là mã số các em đang có trong lớp */
  function put(g, id, x, keep) {
    var l = g.plays = g.plays || [], i = l.findIndex(function (y) { return y.id === id; });
    if (!x) { if (i >= 0) l.splice(i, 1); return g; }
    var pts = {}, old = i >= 0 ? l[i].pts : {}, on = (keep || []).map(String);
    Object.keys(old).forEach(function (k) { if (on.indexOf(k) < 0) pts[k] = old[k]; });
    var v = { id: id, date: x.date, name: x.name, pts: Object.assign(pts, x.pts) };
    if (i >= 0) l[i] = v; else l.push(v);
    return g;
  }
  /* đọc bản mới nhất, đổi rồi ghi; các lần lưu xếp hàng để không ghi đè nhau */
  function save(c, id, fn) {
    var run = async function () {
      var r = await c.from('app_settings').select('value').eq('key', KEY).maybeSingle();
      if (r.error) throw r.error;
      var all = r.data && r.data.value && typeof r.data.value === 'object' ? r.data.value : {}, v = fn(all[id] || null);
      if (v) all[id] = v; else delete all[id];
      var w = await c.from('app_settings').upsert({ key: KEY, value: all });
      if (w.error) throw w.error;
      return v;
    };
    var p = line.then(run, run);
    line = p.catch(function () {});
    return p;
  }
  function play(c, id, pid, x, keep) {
    return save(c, id, function (g) {
      if (!g || !g.on) throw new Error('Lớp này chưa bật điểm game.');
      return put(g, pid, x, keep);
    });
  }
  var api = { KEY: KEY, of: of, rank: rank, months: months, setup: setup, put: put, save: save, play: play };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.GBGame = api;
})();
