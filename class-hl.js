/* Highlight hai chiều giữa In-class (giáo viên) và Practice (học viên), áp dụng từ tuần 14.
   - Học viên -> giáo viên: highlight nằm trong bản nháp Practice (hl), trang In-class lấy qua teacher_review rồi vẽ bằng GBClassHl.paint.
   - Giáo viên -> học viên: trang In-class gửi state.hl qua Supabase Realtime broadcast kênh ichl-<mã bài> (chỉ có highlight, không có đáp án);
     trang Practice chỉ nghe, vẽ vùng tô của giáo viên bằng màu riêng, học viên không xóa được.
   Cấu trúc hl: hl[passage][đoạn] = [[đầu, cuối], ...] tính theo ký tự trong .pt của đoạn. */
(function () {
  "use strict";
  var SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  var COLORS = ["#ffd8a8", "#c3f0c8", "#f8c8e0", "#86dccb", "#c8eef0", "#ffc9c2", "#e2f0a8", "#f0d8b8"];
  var TEACHER = "#b9e3ff";

  (function () {
    var st = document.createElement("style");
    st.textContent = "mark.shl{color:inherit;border-radius:3px;padding:0 1px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}" +
      "mark.shl[data-n]::before{content:attr(data-n);font-size:12px;line-height:1;font-weight:700;color:#fff;background:#555;border-radius:6px;padding:1px 5px;margin:0 3px 0 0;vertical-align:super;white-space:nowrap;font-style:normal}" +
      "mark.shl.tch[data-n]::before{background:#1f6fb2}" +
      "#hd .tools .shleg{float:none;margin:0 0 0 8px;align-items:center}.ptag>.shleg{height:20px;align-items:center;flex-wrap:nowrap}.shleg{float:right;display:inline-flex;flex-wrap:wrap;gap:6px 12px;margin-left:auto;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;color:#333}.shlc{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:0;background:none;padding:2px 4px;margin:0;border-radius:6px;font:inherit;color:inherit;letter-spacing:0;text-transform:none;cursor:pointer}.shlc:hover{background:rgba(0,0,0,.06)}.shlc.off{opacity:.45;text-decoration:line-through}.shlc.off i{background:#fff!important;box-shadow:inset 0 0 0 1.5px #999}.shlc i{width:14px;height:14px;border-radius:4px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}" +
      ".shtip{position:fixed;z-index:80;display:none;pointer-events:none;background:#111;color:#fff;font-size:13px;font-weight:600;border-radius:8px;padding:4px 10px;white-space:nowrap}";
    document.head.appendChild(st);
  })();

  /* vẽ: pts = danh sách .pt theo thứ tự đoạn; list = [{name, color, H, cls}]; named = gắn tên ở đầu mỗi vùng tô */
  function paint(pts, list, named) {
    list.forEach(function (x) {
      Object.keys(x.H || {}).forEach(function (i) {
        if (!/^\d+$/.test(i)) return; var pt = pts[+i]; if (!pt) return;
        (x.H[i] || []).forEach(function (r) {
          var w = document.createTreeWalker(pt, NodeFilter.SHOW_TEXT), pos = 0, segs = [], nd;
          while ((nd = w.nextNode())) { var n = nd.nodeValue.length, a = Math.max(r[0], pos), b = Math.min(r[1], pos + n); if (a < b) segs.push([nd, a - pos, b - pos]); pos += n; }
          segs.forEach(function (y, j) {
            try {
              var rg = document.createRange(); rg.setStart(y[0], y[1]); rg.setEnd(y[0], y[2]);
              var mk = document.createElement("mark"); mk.className = "shl" + (x.cls ? " " + x.cls : ""); mk.style.background = x.color; mk.setAttribute("data-who", x.name);
              rg.surroundContents(mk);
              if (named && j === 0) mk.setAttribute("data-n", x.name);
            } catch (e) { }
          });
        });
      });
    });
  }
  /* khung câu hỏi: hai trang có khung câu hỏi khác nhau, nên không dùng vị trí ký tự mà dùng đoạn chữ được tô kèm 30 ký tự trước và sau để tìm lại.
     nodesFn() trả danh sách text node của khung theo thứ tự (mỗi trang tự lọc phần bỏ qua). */
  function qText(nodes) { return nodes.map(function (n) { return n.nodeValue; }).join(""); }
  function quotes(nodes, ranges) {
    var t = qText(nodes);
    return (ranges || []).map(function (r) { return { t: t.slice(r[0], r[1]), a: t.slice(Math.max(0, r[0] - 30), r[0]), b: t.slice(r[1], r[1] + 30) }; }).filter(function (q) { return q.t.trim(); });
  }
  function find(t, q) {
    var best = -1, score = -1, i = t.indexOf(q.t);
    while (i > -1) {
      var sc = 0, a = t.slice(0, i), b = t.slice(i + q.t.length), k;
      for (k = 1; k <= q.a.length && a.charAt(a.length - k) === q.a.charAt(q.a.length - k); k++) sc++;
      for (k = 0; k < q.b.length && b.charAt(k) === q.b.charAt(k); k++) sc++;
      if (sc > score) { score = sc; best = i; }
      i = t.indexOf(q.t, i + 1);
    }
    return best < 0 ? null : [best, best + q.t.length];
  }
  function wrap(nodes, s, e, x, label) {
    var pos = 0, segs = [];
    nodes.forEach(function (n) { var L = n.nodeValue.length, a = Math.max(s, pos), b = Math.min(e, pos + L); if (a < b) segs.push([n, a - pos, b - pos]); pos += L; });
    segs.forEach(function (y, j) {
      try {
        var rg = document.createRange(); rg.setStart(y[0], y[1]); rg.setEnd(y[0], y[2]);
        var mk = document.createElement("mark"); mk.className = "shl" + (x.cls ? " " + x.cls : ""); mk.style.background = x.color; mk.setAttribute("data-who", x.name);
        rg.surroundContents(mk); if (label && j === 0) mk.setAttribute("data-n", x.name);
      } catch (er) { }
    });
  }
  function unwrapQ(root) { [].forEach.call(root.querySelectorAll("mark.shl"), function (m) { var p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); }); }
  /* list = [{name, color, cls, Q: [quote]}]; mỗi vùng tô lấy lại text node mới vì lần bọc trước đã tách node */
  function qPaint(root, nodesFn, list, named) {
    unwrapQ(root); var n = 0;
    list.forEach(function (x) { (x.Q || []).forEach(function (q) { var nodes = nodesFn(), r = find(qText(nodes), q); if (r) { wrap(nodes, r[0], r[1], x, named); n++; } }); });
    return n;
  }
  /* giữ vùng tô khi khung câu hỏi vẽ lại: kiểm mỗi 700ms, vẽ lại khi danh sách đổi hoặc mark bị mất; không vẽ khi đang bôi đen chữ */
  function qKeep(sel, nodesFn, listFn, named) {
    var sig = "", want = 0;
    setInterval(function () {
      var root = document.querySelector(sel); if (!root) return;
      var sl = window.getSelection && window.getSelection(); if (sl && !sl.isCollapsed) return;
      var L = listFn() || [], k = JSON.stringify(L.map(function (x) { return [x.name, x.Q]; })), has = root.querySelectorAll("mark.shl").length;
      if (k === sig && (want === 0 || has > 0)) return;
      sig = k; want = qPaint(root, nodesFn, L, named === undefined ? L.length > 1 : named);
    }, 700);
  }
  /* chú thích màu ở dải tiêu đề: items = [[tên, màu]] */
  function legend(tag, items, onToggle) {
    var old = document.querySelector(".shleg"), k = JSON.stringify(items);
    if (old && old.parentNode === tag && old._k === k) return;
    if (old) old.remove(); if (!tag || !items.length) return;
    var w = document.createElement("span"); w.className = "shleg"; w._k = k;
    items.forEach(function (x) {
      var c = document.createElement("button"); c.type = "button"; c.className = "shlc" + (x[2] ? " off" : ""); c.title = x[2] ? "Hiện highlight của " + x[0] : "Ẩn highlight của " + x[0]; c.setAttribute("aria-pressed", x[2] ? "false" : "true");
      var d = document.createElement("i"); d.style.background = x[1]; c.appendChild(d); c.appendChild(document.createTextNode(x[0]));
      c.addEventListener("click", function (e) { e.stopPropagation(); if (onToggle) onToggle(x[3]); }); w.appendChild(c);
    });
    tag.appendChild(w);
  }
  /* rê chuột vào vùng tô thì hiện tên ngay (không đợi tooltip của trình duyệt) */
  (function () {
    var tip = null;
    document.addEventListener("mouseover", function (e) {
      var m = e.target && e.target.closest && e.target.closest("mark.shl"); if (!m) { if (tip) tip.style.display = "none"; return; }
      if (!tip) { tip = document.createElement("div"); tip.className = "shtip"; document.body.appendChild(tip); }
      tip.textContent = m.getAttribute("data-who") || ""; var r = m.getBoundingClientRect();
      tip.style.display = "block"; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + "px"; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 6) + "px";
    });
    document.addEventListener("scroll", function () { if (tip) tip.style.display = "none"; }, true);
  })();
  /* màu theo tên: cùng một học viên thì mọi máy (In-class, Practice của bạn khác) thấy cùng màu */
  function colorOf(name) { var h = 0, t = String(name || ""); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }
  function hasAny(H) { return !!H && Object.keys(H).some(function (i) { return /^\d+$/.test(i) && (H[i] || []).length; }); }

  function client(D, cb) {
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key);
        var tries = 0;
        (function sub() {
          var ch = cli.channel("ichl-" + D.code, { config: { broadcast: { self: false }, presence: { key: Math.random().toString(36).slice(2), enabled: true } } });
          ch.on("broadcast", { event: "hl" }, function (p) { if (p && p.payload) cb.recv(p.payload); });
          ch.on("presence", { event: "sync" }, function () { if (!cb.presence) return; var st = ch.presenceState(), L = []; Object.keys(st).forEach(function (k) { (st[k] || []).forEach(function (m) { L.push(m); }); }); cb.presence(L); });
          ch.subscribe(function (s) {
            if (s === "SUBSCRIBED") cb.ready(ch);
            else if ((s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") && tries++ < 20) setTimeout(function () { try { cli.removeChannel(ch); } catch (e) { } sub(); }, 3000);
          });
        })();
      } catch (e) { }
    }
    if (window.supabase) go(); else { var s = document.createElement("script"); s.src = SB_JS; s.onload = go; document.head.appendChild(s); }
  }

  /* giáo viên: get() trả state.hl; gửi khi đổi, trả lời máy mới vào, gửi lại mỗi 10 giây */
  /* opt.off(): true thì gửi rỗng (giáo viên tắt highlight của mình); opt.presence(L): danh sách học viên đang mở Practice [{n, c}] */
  function teacher(D, get, getQ, getCls, opt) {
    opt = opt || {};
    var ch = null, last = "", ts = 0;
    function snap() { if (opt.off && opt.off()) return { hl: {}, qq: {}, cls: [] }; var o = {}, H = get() || {}; Object.keys(H).forEach(function (p) { if (/^\d+$/.test(p) && hasAny(H[p])) o[p] = H[p]; }); return { hl: o, qq: getQ ? getQ() : {}, cls: getCls ? getCls() : [] }; }
    function send() { if (!ch) return; try { ch.send({ type: "broadcast", event: "hl", payload: { t: "hl", ts: ts, v: 2, hl: (JSON.parse(last || "{}").hl) || {}, qq: (JSON.parse(last || "{}").qq) || {}, cls: (JSON.parse(last || "{}").cls) || [] } }); } catch (e) { } }
    client(D, { ready: function (c) { ch = c; send(); }, recv: function (m) { if (m.t === "hello") send(); }, presence: opt.presence });
    setInterval(function () { var k = JSON.stringify(snap()); if (k !== last) { last = k; ts = Date.now(); send(); } }, 600);
    setInterval(send, 10000);
  }

  /* học viên: apply(hl) được gọi khi có highlight mới của giáo viên */
  /* myCls() trả mã lớp của học viên; giáo viên chọn lớp (cls) mà không có lớp này thì coi như không có highlight */
  /* meta(): {n: tên, c: lớp} của học viên để báo "đang online" cho In-class (null khi chưa biết) */
  function student(D, myCls, apply, meta, onPeers) {
    var chs = null, tracked = "";
    function track() { if (!chs || !meta) return; var m = meta(); if (!m) return; var k = JSON.stringify(m); if (k === tracked) return; tracked = k; try { chs.track(m); } catch (e) { } }
    setInterval(track, 2000);
    var ts = 0, last = "";
    client(D, {
      presence: onPeers,
      ready: function (c) { chs = c; tracked = ""; track(); try { c.send({ type: "broadcast", event: "hl", payload: { t: "hello" } }); } catch (e) { } },
      recv: function (m) {
        if (m.t !== "hl" || !m.hl || m.ts < ts) return; ts = m.ts;
        var hl = m.hl, qq = m.qq || {}, c = myCls ? myCls() : "";
        if (m.cls && m.cls.length && c && m.cls.indexOf(c) < 0) { hl = {}; qq = {}; }
        var k = JSON.stringify([hl, qq]); if (k === last) return; last = k; apply(hl, qq);
      }
    });
  }

  window.GBClassHl = { colorOf: colorOf, legend: legend, paint: paint, hasAny: hasAny, quotes: quotes, qKeep: qKeep, teacher: teacher, student: student, COLORS: COLORS, TEACHER: TEACHER };
})();
