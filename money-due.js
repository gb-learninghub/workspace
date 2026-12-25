/* Nhắc hạn cho mục Tài chính, dùng chung ở tuition.html (từng dòng) và index.js (dòng nhắc ở Tổng quan).
   Gần hạn: còn 3 ngày trở lại. Ngày dạng YYYY-MM-DD, ledger là app_settings khoá tuition_ledger. */
window.GBDue = (function () {
  var SOON = 3;
  function pad(n) { return String(n).padStart(2, '0'); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function utc(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
  /* { late, soon, text } hoặc null khi còn xa hạn */
  function status(date) {
    if (!date) return null;
    var now = today(), n = Math.round((utc(date) - utc(now)) / 864e5);
    if (n > SOON) return null;
    var d = date.slice(8, 10) + '/' + date.slice(5, 7) + (date.slice(0, 4) === now.slice(0, 4) ? '' : '/' + date.slice(0, 4));
    return { late: n < 0, soon: n >= 0, text: d + ' · ' + (n < 0 ? 'trễ ' + -n + ' ngày' : n ? 'còn ' + n + ' ngày' : 'hôm nay') };
  }
  /* ngày tới hạn của khoản cố định trong tháng m; tháng thiếu ngày thì lấy ngày cuối tháng; không có ngày trả (thẻ, thấu chi) thì trả '' để không nhắc hạn */
  function dayIn(m, day) { return !day ? '' : m + '-' + pad(Math.min(day, new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate())); }
  function next(m) { var y = +m.slice(0, 4), k = +m.slice(5, 7); return k === 12 ? (y + 1) + '-01' : y + '-' + pad(k + 1); }
  /* Trả góp: r.term số kỳ, r.before số kỳ đã trả trước tháng r.from. Mỗi tháng từ r.from là một kỳ, tháng bỏ qua không tính (nên kéo dài thêm).
     ky: tháng m là kỳ mấy; inTerm: tháng m còn trong thời hạn (không có term thì luôn còn) */
  function skipped(r, spent, m) { return (r.skip || []).indexOf(m) >= 0 && !(spent || []).some(function (x) { return x.rid === r.id && x.month === m; }); }
  function ky(r, spent, m) { var n = r.before || 0; for (var k = r.from; k <= m; k = next(k)) if (!skipped(r, spent, k)) n++; return n; }
  function inTerm(r, spent, m) { return !r.term || ky(r, spent, m) + (skipped(r, spent, m) ? 1 : 0) <= r.term; }
  /* các khoản chưa trả, chưa nhận có ngày hẹn: chi cố định, thu cố định, vay, cho mượn. out: tiền ra; red: trễ thì tô đỏ */
  function list(ledger) {
    var out = [], now = today().slice(0, 7);
    function add(date, name, isOut, red) { if (date) out.push({ date: date, name: name || '', out: isOut, red: red }); }
    [['recurring', 'expenses', true], ['recIn', 'incomes', false]].forEach(function (k) {
      (ledger[k[0]] || []).forEach(function (r) {
        for (var m = r.from; m <= now && (!r.end || m < r.end); m = next(m)) {
          if (inTerm(r, ledger[k[1]], m) && (r.skip || []).indexOf(m) < 0 && !(ledger[k[1]] || []).some(function (x) { return x.rid === r.id && x.month === m; })) add(dayIn(m, r.day), r.name, k[2], k[2]);
        }
      });
    });
    (ledger.loans || []).forEach(function (l) {
      var left = Number(l.amount) - (l.pays || []).reduce(function (a, p) { return a + Number(p.amount); }, 0);
      if (l.due && left > 0) add(l.due, l.name, l.kind !== 'lend', true);
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  /* đếm khoản quá hạn, sắp tới hạn cho dòng nhắc ở Tổng quan */
  function count(ledger) {
    var out = { late: 0, soon: 0, red: false };
    list(ledger).forEach(function (x) { var s = status(x.date); if (!s) return; if (s.late) { out.late++; if (x.red) out.red = true; } else out.soon++; });
    return out;
  }
  return { status: status, dayIn: dayIn, count: count, list: list, next: next, skipped: skipped, ky: ky, inTerm: inTerm };
})();
