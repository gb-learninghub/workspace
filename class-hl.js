/* Highlight hai chiều giữa In-class (giáo viên) và Practice (học viên), áp dụng từ tuần 14.
   - Học viên -> giáo viên: highlight nằm trong bản nháp Practice (hl), trang In-class lấy qua teacher_review rồi vẽ bằng GBClassHl.paint.
   - Giáo viên -> học viên: trang In-class gửi state.hl qua Supabase Realtime broadcast kênh ichl-<mã bài> (chỉ có highlight, không có đáp án);
     trang Practice chỉ nghe, vẽ vùng tô của giáo viên bằng màu riêng, học viên không xóa được.
   Cấu trúc hl: hl[passage][đoạn] = [[đầu, cuối], ...] tính theo ký tự trong .pt của đoạn. */
(function () {
  "use strict";
  var SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  var COLORS = ["#ffd8a8", "#c3f0c8", "#f8c8e0", "#cfd8ff", "#c8eef0", "#e8d8ff"];
  var TEACHER = "#b9e3ff";

  (function () {
    var st = document.createElement("style");
    st.textContent = "mark.shl{color:inherit;border-radius:3px;padding:0 1px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}" +
      "mark.shl[data-n]::before{content:attr(data-n);font-size:12px;line-height:1;font-weight:700;color:#fff;background:#555;border-radius:6px;padding:1px 5px;margin:0 3px 0 0;vertical-align:super;white-space:nowrap;font-style:normal}" +
      "mark.shl.tch[data-n]::before{background:#1f6fb2}";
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
              var mk = document.createElement("mark"); mk.className = "shl" + (x.cls ? " " + x.cls : ""); mk.style.background = x.color; mk.title = x.name;
              rg.surroundContents(mk);
              if (named && j === 0) mk.setAttribute("data-n", x.name);
            } catch (e) { }
          });
        });
      });
    });
  }
  function hasAny(H) { return !!H && Object.keys(H).some(function (i) { return /^\d+$/.test(i) && (H[i] || []).length; }); }

  function client(D, cb) {
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key);
        var tries = 0;
        (function sub() {
          var ch = cli.channel("ichl-" + D.code, { config: { broadcast: { self: false } } });
          ch.on("broadcast", { event: "hl" }, function (p) { if (p && p.payload) cb.recv(p.payload); });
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
  function teacher(D, get) {
    var ch = null, last = "", ts = 0;
    function snap() { var o = {}, H = get() || {}; Object.keys(H).forEach(function (p) { if (/^\d+$/.test(p) && hasAny(H[p])) o[p] = H[p]; }); return o; }
    function send() { if (!ch) return; try { ch.send({ type: "broadcast", event: "hl", payload: { t: "hl", ts: ts, hl: JSON.parse(last || "{}") } }); } catch (e) { } }
    client(D, { ready: function (c) { ch = c; send(); }, recv: function (m) { if (m.t === "hello") send(); } });
    setInterval(function () { var k = JSON.stringify(snap()); if (k !== last) { last = k; ts = Date.now(); send(); } }, 600);
    setInterval(send, 10000);
  }

  /* học viên: apply(hl) được gọi khi có highlight mới của giáo viên */
  function student(D, apply) {
    var ts = 0, last = "";
    client(D, {
      ready: function (c) { try { c.send({ type: "broadcast", event: "hl", payload: { t: "hello" } }); } catch (e) { } },
      recv: function (m) {
        if (m.t !== "hl" || !m.hl || m.ts < ts) return; ts = m.ts;
        var k = JSON.stringify(m.hl); if (k === last) return; last = k; apply(m.hl);
      }
    });
  }

  window.GBClassHl = { paint: paint, hasAny: hasAny, teacher: teacher, student: student, COLORS: COLORS, TEACHER: TEACHER };
})();
