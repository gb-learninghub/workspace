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
      "#hd .tools .shleg{float:none;margin:0 0 0 8px;align-items:center}.is-ie #hd .tools>.shleg:first-child{flex-wrap:nowrap;margin:0 12px 0 0}#hd .shgom{height:44px;padding:0 2px;border:0;background:none;font:inherit;font-size:14px;font-weight:700;color:#16181D;white-space:nowrap;cursor:pointer;text-decoration:underline;text-decoration-color:#E0AE3E;text-decoration-thickness:2px;text-underline-offset:6px}.shmenu{position:fixed;z-index:70;display:block;min-width:200px;max-width:320px;max-height:60vh;overflow-y:auto;background:#fff;border:1px solid #16181D}.shmenu[hidden]{display:none}#hd:has(.shgom[aria-expanded=true]){position:relative;z-index:60}@media(min-width:701px) and (max-width:900px){.is-ie #hd .tools:has(>.shleg)>.who2,.shgom>span{display:none}.is-ie #hd .tools>.shleg:first-child{margin-right:4px}}.shmenu .shlc{display:flex;width:100%;height:44px;padding:0 12px;font-size:14px;border-bottom:1px solid #DDD9D0}.shmenu .shlc:last-child{border-bottom:0}.ptag>.shleg{height:20px;align-items:center;flex-wrap:nowrap}.shleg{float:right;display:inline-flex;flex-wrap:wrap;gap:6px 12px;margin-left:auto;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;color:#333}.shlc{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:0;background:none;padding:2px 4px;margin:0;border-radius:6px;font:inherit;color:inherit;letter-spacing:0;text-transform:none;cursor:pointer}.shlc:hover{background:rgba(0,0,0,.06)}.shlc.off{opacity:.45;text-decoration:line-through}.shlc.off i{background:#fff!important;box-shadow:inset 0 0 0 1.5px #999}.shlc i{width:14px;height:14px;border-radius:4px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}" +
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
  /* chú thích màu: items = [[tên, màu, đang tắt, mã]]. IELTS giao diện cứng không còn hàng Reading passage, Questions nên chú thích nằm đầu cụm nút ở thanh trên;
     quá 3 tên hoặc thanh trên chật thì gom vào nút Màu highlight, bấm mới xổ tên (Bảo chốt 01/01/2027) */
  var LG = null, lgOpen = false;
  function legend(tag, items, onToggle) {
    var up = document.documentElement.classList.contains("is-ie") && document.querySelector('link[href*="phang.css"]') ? document.querySelector("#hd .tools") : null; if (up) tag = up;
    LG = [tag, items, onToggle];
    var old = document.querySelector(".shleg"), k = JSON.stringify(items);
    if (old && old.parentNode === tag && old._k === k && old._w === innerWidth) return;
    var foc = old && old.contains(document.activeElement) ? document.activeElement.textContent : null;
    if (old) old.remove(); if (!tag || !items.length) return;
    var w = document.createElement("span"); w.className = "shleg"; w._k = k; w._w = innerWidth;
    items.forEach(function (x) {
      var c = document.createElement("button"); c.type = "button"; c.className = "shlc" + (x[2] ? " off" : ""); c.title = x[2] ? "Hiện highlight của " + x[0] : "Ẩn highlight của " + x[0]; c.setAttribute("aria-pressed", x[2] ? "false" : "true");
      var d = document.createElement("i"); d.style.background = x[1]; c.appendChild(d); c.appendChild(document.createTextNode(x[0]));
      c.addEventListener("click", function (e) { e.stopPropagation(); if (onToggle) onToggle(x[3]); }); w.appendChild(c);
    });
    if (!up) { tag.appendChild(w); return; }
    var hd = document.getElementById("hd"); tag.insertBefore(w, tag.firstChild);
    var nm = hd.querySelector(".brand>span") || hd.querySelector(".brand"), a = tag.getBoundingClientRect(), t = hd.querySelector(".tabs"), b = t && t.getBoundingClientRect();
    if (items.length > 3 || hd.scrollWidth > hd.clientWidth + 1 || hd.offsetHeight > 62 || (nm && nm.scrollWidth > nm.clientWidth + 1) || (b && b.right > a.left - 12)) {
      var m = document.createElement("span"); m.className = "shmenu"; while (w.firstChild) m.appendChild(w.firstChild);
      var g = document.createElement("button"); g.type = "button"; g.className = "shgom"; g.innerHTML = "Màu<span> highlight</span>"; g.setAttribute("aria-label", "Màu highlight"); w.appendChild(g); w.appendChild(m);
      var put = function () { m.hidden = !lgOpen; g.setAttribute("aria-expanded", lgOpen ? "true" : "false"); if (lgOpen) { var r = g.getBoundingClientRect(); m.style.top = hd.getBoundingClientRect().bottom + "px"; m.style.left = Math.max(8, Math.min(r.left - 12, innerWidth - m.offsetWidth - 8)) + "px"; } };
      g.addEventListener("click", function (e) { e.stopPropagation(); lgOpen = !lgOpen; put(); }); w._put = put; put();
    }
    if (foc) [].some.call(w.querySelectorAll("button"), function (x) { if (x.textContent === foc) { x.focus({ preventScroll: true }); return true; } return false; });
  }
  function lgShut() { var w = document.querySelector(".shleg"); lgOpen = false; if (w && w._put) w._put(); }
  document.addEventListener("pointerdown", function (e) { if (lgOpen && !(e.target.closest && e.target.closest(".shleg"))) lgShut(); });
  document.addEventListener("keydown", function (e) { if (lgOpen && e.key === "Escape") { lgShut(); var g = document.querySelector(".shgom"); if (g) g.focus(); } });
  window.addEventListener("resize", function () { if (LG) legend(LG[0], LG[1], LG[2]); });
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

  /* In-class báo mình đang mở bằng presence {ic: 1}; Practice chỉ hiện kết quả Check khi In-class đang mở (mất kết nối dưới 2 phút vẫn tính là mở) */
  var icNow = false, icOff = 0, icX = [];
  function icOpen() { return icNow || Date.now() - icOff < 120000; }
  function client(D, cb) {
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key);
        var tries = 0;
        (function sub() {
          var ch = cli.channel("ichl-" + D.code, { config: { broadcast: { self: false }, presence: { key: Math.random().toString(36).slice(2), enabled: true } } });
          ch.on("broadcast", { event: "hl" }, function (p) { if (p && p.payload) cb.recv(p.payload); });
          ch.on("presence", { event: "sync" }, function () { var st = ch.presenceState(), L = [], ic = false, X = []; Object.keys(st).forEach(function (k) { (st[k] || []).forEach(function (m) { if (m && m.ic) { ic = true; X = X.concat(m.x || []); } else L.push(m); }); }); if (icNow && !ic) icOff = Date.now(); icNow = ic; if (ic) icX = X; if (cb.presence) cb.presence(L); });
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
    client(D, { ready: function (c) { ch = c; ckSay = function () { try { ch.send({ type: "broadcast", event: "hl", payload: { t: "ck" } }); } catch (e) { } }; xs = null; say(); send(); }, recv: function (m) { if (m.t === "hello") send(); }, presence: opt.presence });
    setInterval(function () { var k = JSON.stringify(snap()); if (k !== last) { last = k; ts = Date.now(); send(); } }, 600);
    /* báo đang mở, kèm các phần đã bấm Xong (GBXong do inclass.html gắn): máy em tắt màu các phần đó */
    var xs = null; function say() { var k = JSON.stringify(window.GBXong || []); if (!ch || k === xs) return; xs = k; try { ch.track({ ic: 1, x: JSON.parse(k) }); } catch (e) { } }
    setInterval(say, 500);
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
        if (m.t === "ck") { clearTimeout(ckT); ckT = setTimeout(function () { if (ckGet) ckGet(); }, 200); return; }
        if (m.t !== "hl" || !m.hl || m.ts < ts) return; ts = m.ts;
        var hl = m.hl, qq = m.qq || {}, c = myCls ? myCls() : "";
        if (m.cls && m.cls.length && c && m.cls.indexOf(c) < 0) { hl = {}; qq = {}; }
        var k = JSON.stringify([hl, qq]); if (k === last) return; last = k; apply(hl, qq);
      }
    });
  }

  /* ---- In-class: câu đã Check thì em chọn lại là tự chấm lại, không cần bấm Check lần nữa; đếm em trả lời lần thứ mấy, chỉ remote điện thoại hiện (Bảo chốt 01/01/2027) ----
     go(sent, k, q, v, now, need): có gửi kết quả câu q cho em k không; sent nhớ câu trả lời đã gửi. now: câu chọn một đáp án thì chấm ngay, câu điền thì chờ em gõ xong (chữ đứng yên 1,8 giây).
     need: số chữ phải chọn đủ mới tính một lần. Các máy cùng mở bài báo nhau số lần qua Room (không gửi câu trả lời, tên em), nhớ trên máy trong ngày. */
  window.GBLan = (function () {
    var L = null, W = {}, ver = 0;
    function hash(t) { var h = 5381, i; t = String(t).toLowerCase().trim(); for (i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
    function day() { return Math.floor((Date.now() + 7 * 36e5) / 864e5); }
    function key() { return 'gblan_' + ((window.DATA || {}).code || location.pathname); }
    function all() { if (!L) { try { var o = JSON.parse(localStorage.getItem(key()) || 'null'); L = o && o.d === day() && o.L || {}; } catch (e) { L = {}; } } return L; }
    function keep() { ver++; try { localStorage.setItem(key(), JSON.stringify({ d: day(), L: L })); } catch (e) { } }
    function tell(o) { if (window.GBRoom && GBRoom.send) GBRoom.send({ t: 'lan', v: o }); }
    function add(k, q, v) { var i = q + '|' + hash(k), x = all()[i], h = hash(v), o = {}; if (x && x[1] === h) return; L[i] = [x ? x[0] + 1 : 1, h]; keep(); o[i] = L[i]; tell(o); }
    function done(q) { var X = window.GBXong || [], m = window.GBIC && GBIC.q && GBIC.q[q]; return X.indexOf(-1) >= 0 || !!m && X.indexOf(m.pi) >= 0; }
    function go(sent, k, q, v, now, need) {
      v = String(v == null ? '' : v).trim(); var w = q + '|' + k, first = sent[k] === undefined; if (sent[k] === v) { delete W[w]; return false; } if (!first && done(q)) return false;
      if (!first && !now && v) { if (!W[w] || W[w][0] !== v) { W[w] = [v, Date.now()]; return false; } if (Date.now() - W[w][1] < 1800) return false; }
      delete W[w]; sent[k] = v; if (v && (!need || v.split(' ').length >= need)) add(k, q, v); return true;
    }
    function take(o) { var n = 0; Object.keys(o || {}).slice(0, 3000).forEach(function (i) { var x = o[i], y = all()[i]; if (!/^\d+\|\w+$/.test(i) || !Array.isArray(x) || !(x[0] > 0 && x[0] < 1000)) return; if (!y || x[0] > y[0]) { L[i] = [Math.floor(x[0]), String(x[1]).slice(0, 10)]; n = 1; } }); if (n) keep(); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && window.GBRoom && GBRoom.send) GBRoom.send({ t: 'lan?' }); });
    return { go: go, take: take, tell: function () { if (Object.keys(all()).length) tell(L); }, ver: function () { return ver; }, n: function (q, k) { var x = all()[q + '|' + hash(k)]; return x ? x[0] : 0; } };
  })();
  /* vừa gửi kết quả thì báo trang Practice lấy liền, khỏi chờ lượt 5 giây */
  var ckSay = null, ckGet = null, ckT = 0;

  window.GBClassHl = { colorOf: colorOf, legend: legend, paint: paint, hasAny: hasAny, quotes: quotes, qKeep: qKeep, teacher: teacher, student: student, COLORS: COLORS, TEACHER: TEACHER };

  /* ---- In-class: bài mới của buổi, bài cũ chỉ hiện khi bấm Xem bài cũ (Bảo chốt 01/01/2027) ----
     Bản nháp của em có moi (phần đã mở trống) và cu (bài cũ), do gb-code.js ở trang Practice ghi. inclass.html gắn window.GBMoi = thứ tự các phần của buổi đang dạy ([] là cả đề):
     em chưa mở Practice hôm nay thì bài cũ ở các phần đó cũng ẩn, trừ khi bài vừa đổi trong lúc đang mở trang này. */
  if (/-inclass\.html$/.test(location.pathname)) (function () {
    var NET = window.fetch, old = false, has = false, FIRST = {}, cbs = [];
    function today() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }
    function inQ(k, q) { var m = /^[a-z]*(\d+)/i.exec(k); return !!m && +m[1] >= q[0] && +m[1] <= q[1]; }
    function drop(o, q) { var n = 0; Object.keys(o || {}).forEach(function (k) { if (inQ(k, q)) { if (o[k] && String(o[k])) n++; delete o[k]; } }); return n; }
    function pick(o, q) { var z = {}; Object.keys(o || {}).forEach(function (k) { if (inQ(k, q)) z[k] = o[k]; }); return JSON.stringify(z); }
    function range(i) { var D = window.DATA || {}, P = (D.passages || D.parts || [])[i]; return P && P.range; }
    function one(s) {
      var d = s.draft || {}, ld = s.lesson_draft || {}, moi = d.moi || {}, cu = d.cu || {}, S = s.submissions || [], now = [];
      Object.keys(moi).forEach(function (i) {
        var m = moi[i], q = m.q; if (!q) return; if (m.d === today()) now.push(q[0]); if (m.k) return; var was = (cu[i] || []).slice(-1)[0], a = m.a || {}; if (was || Object.keys(a).length) has = true;
        S.forEach(function (x) { if (x.answers && (x.attempt_no <= (a[x.part] || 0)) !== old) drop(x.answers, q); });
        if (old) { drop(d.ans, q); if (was) { d.ans = d.ans || {}; Object.keys(was.ans || {}).forEach(function (k) { d.ans[k] = was.ans[k]; }); } } else drop(ld.ans, q);
      });
      var P = window.GBMoi; if (Array.isArray(P)) { var D = window.DATA || {}; (P.length ? P : (D.passages || D.parts || []).map(function (x, i) { return i; })).forEach(function (i) {
        var q = range(i); if (!q || now.indexOf(q[0]) >= 0) return; var k = s.student_name + '|' + s.class_code + '|' + q[0], v = pick(d.ans, q); if (!(k in FIRST)) FIRST[k] = v; if (FIRST[k] !== v) return;
        if (old) return; var n = drop(d.ans, q) + drop(ld.ans, q); S.forEach(function (x) { n += drop(x.answers, q); }); if (n) has = true;
      }); }
      if (s.draft) { delete d.moi; delete d.cu; }
    }
    /* kết quả Check gửi cho em kèm giờ Check, KHÔNG kèm đáp án đúng (Bảo chốt 01/01/2027): "em trả lời | phần đúng của câu chọn nhiều đáp án | mili giây" (trang Practice đọc ở khối dưới) */
    function stamp(o) {
      try { var b = JSON.parse(o.body); (b.p_results || []).forEach(function (r) { var g = String(r.given || '').split(' | '); r.given = g[0].slice(0, 300) + ' | ' + (g[1] || '').slice(0, 170) + ' | ' + Date.now(); }); return Object.assign({}, o, { body: JSON.stringify(b) }); } catch (e) { return o; }
    }
    window.fetch = function (u, o) {
      if (/rpc\/teacher_check_release$/.test(String(u))) return NET.call(this, u, stamp(o)).then(function (r) { if (r.ok && ckSay) ckSay(); return r; });
      var p = NET.apply(this, arguments); if (!/rpc\/teacher_review$/.test(String(u))) return p;
      return p.then(function (r) { return r.ok ? r.clone().json().then(function (j) { var h = has; has = false; ((j && j.students) || []).forEach(one); if (h !== has) tell(); return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); }) : r; });
    };
    function tell() { cbs.forEach(function (f) { f(); }); }
    function set(v, far) { if (old === !!v) return; old = !!v; tell(); if (!far && window.GBRoom && GBRoom.send) GBRoom.send({ t: 'old', v: old }); }
    /* nút gạch chân; trang tải bài mỗi 2 giây nên đổi xong chờ nhiều nhất 2 giây */
    function button() {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gho'; b.addEventListener('click', function () { set(!old); });
      function draw() { b.textContent = old ? 'Về bài mới' : 'Xem bài cũ'; b.hidden = !has && !old; b.setAttribute('aria-pressed', old ? 'true' : 'false'); } cbs.push(draw); draw(); return b;
    }
    window.GBOld = { on: function () { return old; }, set: set, button: button };
  })();

  /* ---- Practice trong giờ học: câu giáo viên vừa Check thì tô như In-class, em làm đúng thì xanh, sai thì đỏ, không hiện đáp án đúng (Bảo chốt 01/01/2027) ----
     Chỉ hiện khi em mở bài cùng lúc In-class đang mở, chỉ câu Check trong ngày; In-class đóng thì hết màu, hết dấu đúng sai. Chỉ gắn class và thuộc tính, không thêm thẻ, kẻo trang vẽ lại liên tục. */
  if (/-practice\.html$/.test(location.pathname)) (function () {
    var NET = window.fetch, C = {}, day = function (t) { return Math.floor((t + 7 * 36e5) / 864e5); }, st = document.createElement('style');
    st.textContent = ':is(#a#a#a#a#a,html) .gbk-ok{background:#E3F3E6!important;border-color:#2E7D4F!important;color:#14502E!important}:is(#a#a#a#a#a,html) .gbk-no{background:#FBE6E6!important;border-color:#B42B2B!important;color:#8E1F1F!important}' +
      ':is(#a#a#a#a#a#a,.gbk-p) :is(.gbk-ok,.gbk-no):not(.pic){border:0!important;border-bottom:2px solid #2E7D4F!important}:is(#a#a#a#a#a#a,.gbk-p) .gbk-no:not(.pic){border-bottom-color:#B42B2B!important}' +
      ':is(#a#a#a#a,html) .opt.pic.gbk-ok{outline:2px solid #2E7D4F!important}:is(#a#a#a#a,html) .opt.pic.gbk-no{outline:2px solid #B42B2B!important}';
    document.head.appendChild(st);
    window.fetch = function (u, o) {
      var p = NET.apply(this, arguments); if (!/rpc\/student_checks$/.test(String(u))) return p; ckGet = function () { window.fetch(u, o).catch(function () { }); };
      return p.then(function (r) {
        return r.ok ? r.clone().json().then(function (L) {
          var N = {}, M = window.GBMarks ? window.GBMarks() : {};
          L = (L || []).filter(function (x) {
            var g = String(x.given || '').split(' | '), t = g.length === 3 ? +g[2] : 0;
            if (!icOpen() || day(t) !== day(Date.now())) return false;
            if (icX.some(function (i) { if (i < 0) return true; if (window.GBPart) i = window.GBPart(i); var D = window.DATA || {}, p = (D.passages || D.parts || [])[i]; return !!p && !!p.range && x.q >= p.range[0] && x.q <= p.range[1]; })) return false;
            if (Object.keys(M).some(function (i) { var m = M[i]; return m.q && !m.k && x.q >= m.q[0] && x.q <= m.q[1] && t < (m.t || 0); })) return false;
            N[x.q] = { g: g[0], a: g[1], ok: x.correct }; x.given = g[0]; return true;
          });
          C = N; setTimeout(paint2, 0); return new Response(JSON.stringify(L), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }) : r;
      });
    };
    function can(x) { var t = String(x).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014-]/g, ' ').replace(/[.,;:!?]+$/g, '').replace(/\s+/g, ' ').trim(); return { t: 'true', f: 'false', ng: 'not given' }[t] || t; }
    /* "A / C" là nhiều đáp án, "A B" là câu chọn được nhiều chữ */
    function setOf(a) { var o = []; a.split(' / ').forEach(function (x) { if (/^[A-Z]( [A-Z])+$/.test(x.trim())) x.trim().split(' ').forEach(function (y) { o.push(can(y)); }); else o.push(can(x)); }); return o; }
    function label(e) { var b = e.querySelector('b'); return can((b ? b.textContent : e.textContent).trim().split(/\s\s/)[0]); }
    function mark(e, v) { if (e.classList.contains('gbk-ok') !== (v === true)) e.classList.toggle('gbk-ok', v === true); if (e.classList.contains('gbk-no') !== (v === false)) e.classList.toggle('gbk-no', v === false); }
    function paint2() {
      var R = document.querySelector('#qs') || document.querySelector('#pw'); if (!R) return; document.documentElement.classList.toggle('gbk-p', !!document.querySelector('link[href*="phang.css"]'));
      var keep = [], put = function (e, v) { keep.push(e); mark(e, v); };
      [].forEach.call(R.querySelectorAll('.qn'), function (t) {
        var n = parseInt(t.textContent, 10) || parseInt((t.id || '').slice(1), 10), c = C[n]; if (!c) return;
        var host = t.closest('.qt,.hrow,.qcell') || t.parentElement, root = t.closest('.mq,.mrow,.hrow,.qi') || host.parentNode, gap = host.querySelector('input.gap,textarea.gap'), slot = host.querySelector('.hslot');
        /* em sửa đáp án sau khi Check thì hết màu, không dò ra được đáp án đúng */
        if (gap || slot) { var b = slot && slot.querySelector('b'), now = gap ? gap.value.trim() : slot.classList.contains('fill') ? (b || slot).textContent.trim() : ''; if (now && c.ok !== null && can(now) === can(c.g)) put(gap || slot, c.ok === true); return; }
        var Q = [].map.call(root.querySelectorAll('.qn'), function (x) { return parseInt(x.textContent, 10); }).filter(Boolean), S = [], all = true; if (Q.length < 2) Q = [n];
        Q.forEach(function (q) { if (!C[q]) all = false; else if (C[q].a) S = S.concat(setOf(C[q].a)); });
        [].forEach.call(root.querySelectorAll('.opt.sel,.chip.sel,.cb.sel'), function (o) {
          var v = label(o), had = setOf(c.g).concat(can(c.g).split(' ')).indexOf(v) >= 0; if (!had) return;
          if (c.a) { if (S.indexOf(v) >= 0) put(o, true); else if (all) put(o, false); } else if (c.ok !== null && (Q.length < 2 || c.ok)) put(o, c.ok === true);
        });
      });
      [].forEach.call(R.querySelectorAll('.gbk-ok,.gbk-no'), function (e) { if (keep.indexOf(e) < 0) mark(e, null); });
    }
    setInterval(paint2, 300);
  })();
})();
