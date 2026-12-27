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
  function inTerm(r, spent, m) {
    if (r.term && ky(r, spent, m) + (skipped(r, spent, m) ? 1 : 0) > r.term) return false;
    /* khoản tính lãi đã trả hết vốn trước hạn thì các kỳ sau không còn gì để trả */
    var x = r.calc && row(r, spent, m);
    return !x || x.due > 0 || x.paid != null;
  }
  /* Khoản vay tính lãi (r.calc = { how, rates: [{ from: 'YYYY-MM' hoặc '' là từ đầu, pct, per: 'y' | 'm' }] }), vốn là r.loan.amount.
     how: int chỉ trả lãi, kỳ cuối trả vốn; even trả đều mỗi tháng; equal vốn chia đều, lãi theo vốn còn lại; flat vốn chia đều, lãi trên số vay ban đầu.
     Trả bớt vốn là khoản chi có pre = r.id, trừ vào vốn từ kỳ có hạn sau ngày đó. r.over[tháng]: số tiền Bảo sửa tay của kỳ đó, phần lệch tính vào lãi.
     Trả danh sách kỳ: { n, month, prin vốn, int lãi, due phải trả, paid số đã trả (null là chưa), left vốn còn sau kỳ }; khoản không tính lãi thì null */
  function shift(m, n) { var k = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return Math.floor(k / 12) + '-' + pad(k % 12 + 1); }
  function plan(r, spent) {
    var c = r.calc, base = r.loan && Number(r.loan.amount);
    if (!c || !r.term || !base) return null;
    spent = spent || [];
    var bal = base, out = [], was = '', part = 0, before = r.before || 0, k = r.from, guard = 0,
      pres = spent.filter(function (x) { return x.pre === r.id; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }),
      rates = (c.rates || []).slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; });
    for (var n = 1; n <= r.term && guard < 1200; guard++) {
      var old = n <= before, m = old ? shift(r.from, n - 1 - before) : k;
      if (!old) { k = next(k); if (skipped(r, spent, m)) continue; }
      var day = dayIn(m, r.day), cut = false, left = r.term - n + 1, rt = rates.filter(function (x) { return x.from <= m; }).pop() || rates[0] || { pct: 0 };
      while (pres.length && pres[0].date < day) { bal = Math.max(0, bal - Number(pres.shift().amount)); cut = true; }
      var i = Number(rt.pct) / (rt.per === 'm' ? 100 : 1200), key = rt.from + '|' + rt.pct + '|' + rt.per;
      /* phần trả mỗi kỳ chỉ tính lại khi đổi lãi hoặc trả bớt vốn, để các kỳ giống nhau không lệch 1 đồng */
      if (n === 1 || cut || key !== was) { was = key; part = c.how === 'int' ? 0 : c.how === 'even' && i ? Math.round(bal * i / (1 - Math.pow(1 + i, -left))) : Math.round(bal / left); }
      var int = !bal ? 0 : Math.round((c.how === 'flat' ? base : bal) * i), prin = left === 1 ? bal : Math.min(bal, Math.max(0, c.how === 'even' && i ? part - int : part));
      var e = old ? null : spent.filter(function (x) { return x.rid === r.id && x.month === m; })[0], due = prin + int, over = !old && r.over && r.over[m];
      if (over != null && over !== false && due) { due = Number(over); int = Math.max(0, due - prin); }
      if (e) int = Math.max(0, Number(e.amount) - prin);
      bal -= prin;
      out.push({ n: n, month: m, prin: prin, int: int, due: due, paid: old ? due : e ? Number(e.amount) : null, left: bal });
      n++;
    }
    return out;
  }
  function row(r, spent, m) { return (plan(r, spent) || []).filter(function (x) { return x.month === m; })[0] || null; }
  /* còn phải trả: owe vốn, int lãi, left số kỳ, next tháng của kỳ kế */
  function owing(r, spent) {
    var l = (plan(r, spent) || []).filter(function (x) { return x.paid == null && x.due > 0; }), add = function (k) { return l.reduce(function (a, x) { return a + x[k]; }, 0); };
    return { left: l.length, owe: add('prin'), int: add('int'), sum: add('due'), next: l.length ? l[0].month : '' };
  }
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
  return { status: status, dayIn: dayIn, count: count, list: list, next: next, skipped: skipped, ky: ky, inTerm: inTerm, plan: plan, row: row, owing: owing };
})();
