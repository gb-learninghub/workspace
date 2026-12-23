/* Nhắc hạn cho mục Tài chính, dùng chung ở tuition.html (từng dòng) và index.js (dòng nhắc ở Tổng quan).
   Gần hạn: còn 3 ngày trở lại. Ngày dạng YYYY-MM-DD, ledger là app_settings khoá tuition_ledger. */
window.GBDue = (function () {
  var SOON = 3;
  function pad(n) { return String(n).padStart(2, '0'); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function utc(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
  /* { late, soon, text } hoặc null khi còn xa hạn */
  function status(date) {
    var now = today(), n = Math.round((utc(date) - utc(now)) / 864e5);
    if (n > SOON) return null;
    var d = date.slice(8, 10) + '/' + date.slice(5, 7) + (date.slice(0, 4) === now.slice(0, 4) ? '' : '/' + date.slice(0, 4));
    return { late: n < 0, soon: n >= 0, text: d + ' · ' + (n < 0 ? 'trễ ' + -n + ' ngày' : n ? 'còn ' + n + ' ngày' : 'hôm nay') };
  }
  /* ngày tới hạn của khoản cố định trong tháng m; tháng thiếu ngày thì lấy ngày cuối tháng */
  function dayIn(m, day) { return m + '-' + pad(Math.min(day, new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate())); }
  function next(m) { var y = +m.slice(0, 4), k = +m.slice(5, 7); return k === 12 ? (y + 1) + '-01' : y + '-' + pad(k + 1); }
  /* đếm khoản quá hạn, sắp tới hạn: chi cố định, thu cố định, vay, cho mượn */
  function count(ledger) {
    var out = { late: 0, soon: 0, red: false }, now = today().slice(0, 7);
    function add(date, red) { var s = status(date); if (!s) return; if (s.late) { out.late++; if (red) out.red = true; } else out.soon++; }
    [['recurring', 'expenses', true], ['recIn', 'incomes', false]].forEach(function (k) {
      (ledger[k[0]] || []).forEach(function (r) {
        for (var m = r.from; m <= now && (!r.end || m < r.end); m = next(m)) {
          if ((r.skip || []).indexOf(m) < 0 && !(ledger[k[1]] || []).some(function (x) { return x.rid === r.id && x.month === m; })) add(dayIn(m, r.day), k[2]);
        }
      });
    });
    (ledger.loans || []).forEach(function (l) {
      var left = Number(l.amount) - (l.pays || []).reduce(function (a, p) { return a + Number(p.amount); }, 0);
      if (l.due && left > 0) add(l.due, true);
    });
    return out;
  }
  return { status: status, dayIn: dayIn, count: count };
})();
