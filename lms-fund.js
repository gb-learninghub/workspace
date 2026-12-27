/* Quỹ lớp (Bảo chốt 27/12/2026), dùng chung cho classes.html (ô Có quỹ lớp trong cửa sổ Sửa lớp) và class.html (mục Quỹ).
   Lưu ở app_settings khoá class_funds: { mã số lớp: { on, from: thứ Hai bắt đầu, rates: [{ from, amount }], pays: { mã số em: { thứ Hai của tuần: số tiền } }, spends: [{ id, date, amount, note }], off: [thứ Hai của tuần cả lớp không đóng], free: { mã số em: [thứ Hai của tuần riêng em không đóng] }, extra: [{ id, name, from }] là người góp không có trong lớp } }.
   Cách tính phải giống hàm student_fund ở Supabase (docs/superpowers/sql/2026-12-27-student-fund.sql). Quỹ không tính vào Tài chính. */
(function () {
  'use strict';
  var KEY = 'class_funds', OFF = ['cancel', 'cancel_free', 'holiday'], line = Promise.resolve(), MOVED = '2026-11-10';
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function monday(k) {
    var d = new Date(k + 'T00:00:00');
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return ymd(d);
  }
  function sorted(f) { return ((f && f.rates) || []).slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }); }
  /* mức góp của tuần m */
  function rate(f, m) {
    var v = 0;
    sorted(f).forEach(function (r) { if (r.from <= m) v = Number(r.amount) || 0; });
    return v;
  }
  /* tuần không đóng: của cả lớp, hoặc của riêng người sid */
  function isOff(f, m, sid) { return (f.off || []).indexOf(m) >= 0 || sid != null && ((f.free || {})[sid] || []).indexOf(m) >= 0; }
  /* tiền phải góp của tuần m: tuần không đóng là 0 */
  function due(f, m, sid) { return isOff(f, m, sid) ? 0 : rate(f, m); }
  /* người góp không có trong lớp, cùng dạng với học viên */
  function extras(f) { return (f.extra || []).map(function (x) { return { id: x.id, student_name: x.name, start_date: x.from, extra: true }; }); }
  /* các tuần lớp có buổi học, bỏ buổi hủy, nghỉ */
  function weeksOf(sessions) {
    var o = {};
    (sessions || []).forEach(function (s) { if (OFF.indexOf(s.status) < 0) o[monday(s.session_date)] = 1; });
    return Object.keys(o).sort();
  }
  /* tuần này tới hết tháng sau, để nhận tiền đóng trước; tuần mà mọi buổi đều hủy, nghỉ thì bỏ */
  function nextWeeks(sessions, now) {
    var d = new Date(now + 'T00:00:00'), e = ymd(new Date(d.getFullYear(), d.getMonth() + 2, 0)), on = weeksOf(sessions), all = {}, r = [];
    (sessions || []).forEach(function (s) { all[monday(s.session_date)] = 1; });
    for (var k = now; k <= e; d.setDate(d.getDate() + 7), k = ymd(d)) if (!all[k] || on.indexOf(k) >= 0) r.push(k);
    return r;
  }
  /* em vào lớp sau thì tính từ tuần em bắt đầu học; em được nhập lên web đợt đầu (09/11/2026) mà chưa ghi ngày bắt đầu là học từ trước, tính từ đầu quỹ */
  function since(f, st) {
    var c = st.created_at ? ymd(new Date(st.created_at)) : '', d = st.start_date || (c > MOVED ? c : ''), m = d ? monday(d) : '';
    return m > f.from ? m : f.from;
  }
  function sum(o) { return Object.keys(o || {}).reduce(function (a, k) { return a + (Number(o[k]) || 0); }, 0); }
  /* số của một em, tính tới tuần end */
  function of(f, st, weeks, end) {
    var mine = (f.pays || {})[st.id] || {}, a = since(f, st), paid = sum(mine), need = 0;
    weeks.forEach(function (m) { if (m >= a && m <= end) need += due(f, m, st.id); });
    /* tiền đóng trước cho tuần chưa tới để dành cho tuần đó, không bù vào tuần đang thiếu */
    var ahead = Object.keys(mine).reduce(function (n, m) { return m > end ? n + Math.min(Number(mine[m]) || 0, due(f, m, st.id)) : n; }, 0);
    return { paid: paid, due: need, short: Math.max(0, need - paid + ahead), since: a, pays: mine };
  }
  function total(f) { return Object.keys(f.pays || {}).reduce(function (a, id) { return a + sum(f.pays[id]); }, 0); }
  function spent(f) { return (f.spends || []).reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0); }
  /* bật, tắt, các mức góp theo mốc thời gian (rates: [{ from: ngày bất kỳ trong tuần, amount }]); quỹ bắt đầu ở mốc đầu tiên; tắt quỹ vẫn giữ số đã góp, đã chi */
  function setup(f, on, rates) {
    f = Object.assign({ pays: {}, rates: [] }, f);
    if (!on) return f.from ? Object.assign(f, { on: false }) : null;
    var o = {};
    rates.forEach(function (r) { o[monday(r.from)] = Number(r.amount) || 0; });
    var was = { rates: f.rates }, ps = {};
    f.rates = Object.keys(o).sort().map(function (k) { return { from: k, amount: o[k] }; });
    /* tuần đã tick đủ mức cũ thì theo mức mới, để đổi mức xong không lệch */
    Object.keys(f.pays || {}).forEach(function (id) {
      ps[id] = {};
      Object.keys(f.pays[id]).forEach(function (m) { var v = Number(f.pays[id][m]) || 0; ps[id][m] = v === rate(was, m) && rate(f, m) || v; });
    });
    f.pays = ps;
    return Object.assign(f, { on: true, from: f.rates[0].from });
  }
  /* đọc bản mới nhất, đổi rồi ghi; các lần bấm xếp hàng để không ghi đè nhau */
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
  /* tick, bỏ tick theo tuần: list = [{ sid, week, amount }], amount 0 là bỏ */
  function put(f, list) {
    var ps = f.pays = f.pays || {};
    list.forEach(function (x) {
      var mine = ps[x.sid] = ps[x.sid] || {};
      if (x.amount > 0) {
        /* số góp gộp ghi dồn vào một tuần sau đó: tick tuần trước là chia ra từ số gộp, không cộng thêm tiền */
        var big = mine[x.week] ? '' : Object.keys(mine).sort().filter(function (m) { return m > x.week && rate(f, m) && mine[m] - x.amount >= rate(f, m); })[0];
        if (big) mine[big] -= x.amount;
        mine[x.week] = x.amount;
      } else delete mine[x.week];
      if (!Object.keys(mine).length) delete ps[x.sid];
    });
    return f;
  }
  /* các tuần còn thiếu của một người tới tuần end, cũ trước; số góp gộp thì chia vào các tuần cũ nhất trước (đổi thẳng trên f, tổng không đổi) */
  function owed(f, st, weeks, end) {
    var a = since(f, st), get = function () { return (f.pays || {})[st.id] || {}; };
    return weeks.filter(function (m) { return m >= a && m <= end && due(f, m, st.id) > 0 && !get()[m]; }).filter(function (m) {
      var v = rate(f, m);
      if (!Object.keys(get()).some(function (k) { return k > m && rate(f, k) && get()[k] - v >= rate(f, k); })) return true;
      put(f, [{ sid: st.id, week: m, amount: v }]);
      return false;
    });
  }
  /* đặt tuần m cho từng người: list = [{ sid, st: 'paid' | 'none' | 'free' }]; đã góp rồi mà chọn lại Đã đóng thì giữ nguyên số tiền */
  function mark(f, m, list) {
    var v = rate(f, m), fr = f.free = f.free || {};
    put(f, list.filter(function (x) { return x.st !== 'paid' || !((f.pays || {})[x.sid] || {})[m]; }).map(function (x) { return { sid: x.sid, week: m, amount: x.st === 'paid' ? v : 0 }; }));
    list.forEach(function (x) {
      var l = (fr[x.sid] || []).filter(function (y) { return y !== m; }).concat(x.st === 'free' ? [m] : []).sort();
      if (l.length) fr[x.sid] = l; else delete fr[x.sid];
    });
    return f;
  }
  /* cả lớp không đóng tuần m, hoặc đóng lại; số đã góp của tuần đó giữ nguyên */
  function skip(f, m, on) {
    f.off = (f.off || []).filter(function (x) { return x !== m; }).concat(on ? [m] : []).sort();
    return f;
  }
  function change(c, id, fn) {
    return save(c, id, function (f) {
      if (!f) throw new Error('Lớp này chưa bật quỹ.');
      return fn(f);
    });
  }
  /* thêm, sửa một lần chi; x = null là xóa */
  function spend(c, id, sid, x) {
    return save(c, id, function (f) {
      if (!f) throw new Error('Lớp này chưa bật quỹ.');
      f.spends = (f.spends || []).filter(function (y) { return y.id !== sid; });
      if (x) f.spends.push(Object.assign({ id: sid }, x));
      return f;
    });
  }
  /* thêm, sửa người góp ngoài lớp; x = null là xóa, kèm số đã góp */
  function member(c, id, mid, x) {
    return save(c, id, function (f) {
      if (!f) throw new Error('Lớp này chưa bật quỹ.');
      var l = f.extra = f.extra || [], i = l.findIndex(function (y) { return y.id === mid; });
      if (!x) { if (i >= 0) l.splice(i, 1); if (f.pays) delete f.pays[mid]; if (f.free) delete f.free[mid]; }
      else if (i >= 0) l[i] = Object.assign({ id: mid }, x);
      else l.push(Object.assign({ id: mid }, x));
      return f;
    });
  }
  var api = { KEY: KEY, monday: monday, rate: rate, weeksOf: weeksOf, nextWeeks: nextWeeks, of: of, total: total, spent: spent, spend: spend, sorted: sorted, setup: setup, save: save, put: put, mark: mark, owed: owed, change: change, isOff: isOff, due: due, extras: extras, skip: skip, member: member };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.GBFund = api;
})();
