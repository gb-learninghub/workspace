/* Tiến độ chương trình của từng lớp (Bảo chốt mẫu 25/12/2026), dùng chung cho classes.html (cột, cửa sổ kế hoạch) và lms-todo.js (ô Đang học lúc điểm danh).
   Lưu ở app_settings khoá class_plans: { mã số lớp: { at: đang học Unit/Đề mấy, end: học tới, by: xong trước ngày, p0, from: chỗ đứng và ngày lúc đặt kế hoạch, t: chủ đề (lớp Giao tiếp) } } */
(function () {
  'use strict';
  var KEY = 'class_plans', WORD = { unit: 'Unit', de: 'Đề' };
  var pad = function (n) { return String(n).padStart(2, '0'); }, day = function (k) { return Date.parse(k + 'T00:00:00Z') / 864e5; };
  /* chương trình của lớp: gs đếm Unit (lớp 6 đến 9 có 12, lớp 10 đến 12 có 10); IELTS, TOEIC, V-ACT & TN THPT đếm Đề; còn lại ghi chủ đề */
  function kind(program, code) {
    var s = String(code || '').toUpperCase(), g = Number((/^(?:AC|GS)0*(\d+)/.exec(s) || [])[1]) || 0, p = program;
    if (!p || p === 'all') p = g === 12 ? 'ac12' : g ? 'gs' : /^IE/.test(s) ? 'ielts' : /^TO/.test(s) ? 'toeic' : 'comm';
    if (p === 'gs') return { k: 'unit', n: g >= 10 ? 10 : 12, lib: [] };
    if (p === 'comm') return { k: 'topic', n: 0, lib: [] };
    return { k: 'de', n: 30, lib: p === 'ielts' ? ['IE'] : p === 'toeic' ? ['TO'] : ['TN', 'DGNL'] };
  }
  function label(kd, v) { return WORD[kd.k] + ' ' + pad(v); }
  function opts(kd, v, none) {
    var h = '<option value="">' + none + '</option>';
    for (var i = 1; i <= Math.max(kd.n, Number(v) || 0); i++) h += '<option value="' + i + '"' + (i === Number(v) ? ' selected' : '') + '>' + label(kd, i) + '</option>';
    return h;
  }
  /* theo kế hoạch thì hôm nay nên ở đâu: chia đều số bài từ p0 tới end cho số ngày từ from tới by */
  function due(p, today) {
    if (!p || !p.end || !p.by || !p.p0 || !p.from) return 0;
    var all = day(p.by) - day(p.from) + 1, gone = Math.max(0, day(today) - day(p.from));
    return Math.min(p.end, p.p0 + Math.floor(gone / Math.max(1, all) * (p.end - p.p0 + 1)));
  }
  /* chữ ở cột: t đang học, of tổng, s dòng dưới, late có chậm không */
  function view(kd, p, today) {
    if (kd.k === 'topic') return p && p.t ? { t: p.t, of: '', s: '', late: false } : null;
    if (!p || !p.at) return null;
    var d = due(p, today), n = d - p.at;
    return { t: label(kd, p.at), of: p.end ? '/' + Math.max(p.end, p.at) : '', s: !d ? 'Đặt kế hoạch' : n > 0 ? 'Chậm ' + n + ' ' + WORD[kd.k] : 'Kịp kế hoạch', late: n > 0 };
  }
  /* đổi chỗ đang học; lùi về trước chỗ lúc đặt kế hoạch là sửa nhầm, tính lại từ hôm nay */
  function move(p, v, today) {
    p = Object.assign({}, p, { at: v });
    if (p.p0 && v < p.p0) { p.p0 = v; p.from = today; }
    return p;
  }
  /* lưu từ cửa sổ kế hoạch; kế hoạch cũ đã xong hoặc hết hạn mà đặt tiếp thì tính lại từ hôm nay */
  function plan(old, at, end, by, today) {
    var p = move(old || {}, at, today), done = old && old.end && (old.at >= old.end || old.by < today) && (old.end !== end || old.by !== by);
    if (!end) { delete p.end; delete p.by; delete p.p0; delete p.from; return p; }
    if (!p.p0 || done) { p.p0 = at; p.from = today; }
    p.end = end; p.by = by; return p;
  }
  /* đọc bản mới nhất rồi chỉ sửa đúng lớp này, để hai máy không đè nhau; fn trả về null là xóa */
  async function save(c, id, fn) {
    var r = await c.from('app_settings').select('value').eq('key', KEY).maybeSingle(); if (r.error) throw r.error;
    var all = r.data && r.data.value && typeof r.data.value === 'object' ? r.data.value : {}, p = fn(all[id] || null);
    if (p) all[id] = p; else delete all[id];
    var w = await c.from('app_settings').upsert({ key: KEY, value: all }); if (w.error) throw w.error;
    return all;
  }
  /* Đề mới nhất các em trong lớp đã nộp (0 là chưa có) */
  async function latest(c, kd, stu) {
    if (!kd.lib.length || !stu.length) return 0;
    var a = await c.from('library_items').select('assignment_id,group_label').in('program', kd.lib).not('assignment_id', 'is', null); if (a.error) throw a.error;
    var no = {}; (a.data || []).forEach(function (x) { var m = /^Đề 0*(\d+)$/.exec(x.group_label || ''); if (m) no[x.assignment_id] = Number(m[1]); });
    if (!Object.keys(no).length) return 0;
    var s = await c.from('submissions').select('assignment_id').in('student_id', stu).order('submitted_at', { ascending: false }).limit(300); if (s.error) throw s.error;
    return (s.data || []).reduce(function (m, x) { return Math.max(m, no[x.assignment_id] || 0); }, 0);
  }
  window.GBPlan = { KEY: KEY, kind: kind, label: label, opts: opts, due: due, view: view, move: move, plan: plan, save: save, latest: latest };
})();
