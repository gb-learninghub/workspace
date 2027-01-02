/* Room cho file In-class: mọi thiết bị mở cùng một file (laptop/TV, iPad, điện thoại) đồng bộ hai chiều passage/part đang xem,
   đáp án đã chọn, câu đã Check, Evidence và hộp đáp án đang mở. Qua Supabase Realtime broadcast kênh icr-<mã bài>, không dùng bảng. */
(function () {
  "use strict";
  var SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  var ME = Math.random().toString(36).slice(2), SEQ = 0, SEEN = {}, ch = null, ok = 0, bc = null, tries = 0;
  var DD = null, armed = false, KEEP_MS = 24 * 3600 * 1000;
  var api = null, last = "", ts = 0, pend = null, dot = null, muteUntil = 0, pendAt = 0, scMsgs = {}, scL = {}, scT = {}, scD = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }

  function send(m) {
    m.src = ME; m.id = ME + (++SEQ);
    try { if (bc) bc.postMessage(JSON.stringify(m)); } catch (e) { }
    try { if (ch && ok) ch.send({ type: "broadcast", event: "icr", payload: m }); } catch (e) { }
  }
  /* đang gõ = con trỏ ở ô chữ VÀ vừa bấm phím trong 2,5 giây (trang Listening tự focus ô điền nên chỉ focus thì không tính) */
  var lastKey = 0; document.addEventListener("keydown", function () { lastKey = Date.now(); }, true); document.addEventListener("input", function () { lastKey = Date.now(); }, true);
  function typing() { var a = document.activeElement; return Date.now() - lastKey < 2500 && !!(a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && /^(text|search|)$/.test(a.type || "")))); }
  function tryApply() {
    if (!pend || typing()) return;
    /* đang bôi đen chữ (giữ để chọn): hoãn tối đa 3 giây để không làm mất vùng chọn */
    try { var sl = window.getSelection(); if (sl && sl.rangeCount && !sl.isCollapsed && Date.now() - pendAt < 3000) return; } catch (e) { }
    var s = pend; pend = null;
    try { api.apply(s); } catch (e) { }
    last = JSON.stringify(api.get()); muteUntil = Date.now() + 900;
    [0, 150, 700].forEach(function (d) { setTimeout(function () { for (var k in scMsgs) applySc(+k); }, d); });
  }
  function recv(m) {
    if (!m || m.src === ME) return;
    if (m.id) { if (SEEN[m.id]) return; SEEN[m.id] = 1; var ks = Object.keys(SEEN); if (ks.length > 300) delete SEEN[ks[0]]; }
    if (m.t === "hello") { if (ts > 0) send({ t: "st", ts: ts, s: JSON.parse(last) }); sc().forEach(function (x, k) { sendSc(k); }); if (window.GBOld && GBOld.on()) send({ t: "old", v: true }); if (window.GBLan) GBLan.tell(); return; }
    if (m.t === "old") { if (window.GBOld) GBOld.set(m.v === true, true); return; } /* nút Xem bài cũ (class-hl.js) */
    if (m.t === "lan" || m.t === "lan?") { if (window.GBLan) { if (m.t === "lan") GBLan.take(m.v); else GBLan.tell(); } return; } /* em trả lời lần thứ mấy (class-hl.js) */
    if (m.t === "tab") { var tb = tabs()[m.i]; if (tb && tb.getAttribute("aria-selected") !== "true") tb.click(); return; }
    if (m.t === "say" || m.t === "said" || m.t === "au" || m.t === "aus") { if (window.GBRoom.on) window.GBRoom.on(m); return; }
    if (m.t === "sc") { scL[m.k] = scMsgs[m.k] = m; applySc(m.k); return; }
    if (m.t === "st" && m.s && m.ts > ts) { ts = m.ts; pend = m.s; pendAt = Date.now(); tryApply(); }
  }
  function connect(D) {
    try { if (window.BroadcastChannel) { bc = new BroadcastChannel("icr-" + D.code); bc.onmessage = function (e) { try { recv(JSON.parse(e.data)); } catch (x) { } }; } } catch (e) { }
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key, { realtime: { params: { eventsPerSecond: 30 } } });
        ch = cli.channel("icr-" + D.code, { config: { broadcast: { self: false } } });
        ch.on("broadcast", { event: "icr" }, function (p) { if (p && p.payload) recv(p.payload); });
        ch.subscribe(function (s) {
          ok = s === "SUBSCRIBED" ? 1 : 0; if (dot) dot.style.background = ok ? "#2e7d4f" : "#b9bec9";
          if (ok) send({ t: "hello" });
          else if ((s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") && tries++ < 20) setTimeout(function () { try { cli.removeChannel(ch); } catch (e) { } go(); }, 3000);
        });
      } catch (e) { }
    }
    if (window.supabase) go(); else { var s = document.createElement("script"); s.src = SB_JS; s.onload = go; document.head.appendChild(s); }
    send({ t: "hello" });
  }
  function pill() {
    dot = el("span"); dot.style.cssText = "width:10px;height:10px;border-radius:50%;background:#b9bec9;display:inline-block";
    var p = el("button"); p.type = "button"; p.appendChild(dot); p.appendChild(document.createTextNode(" Room"));
    p.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:30;display:flex;gap:6px;align-items:center;font:600 13px Be Vietnam Pro,system-ui,sans-serif;background:#fff;border:1.5px solid #d6dae3;border-radius:999px;padding:6px 12px;cursor:pointer;opacity:.85";
    p.onclick = function () {
      var nd = new URLSearchParams(location.search).get("d"), url = location.origin + location.pathname + (nd ? "?d=" + nd + "&s=0000" : "?s=0000"); /* đề soạn trong Học liệu: giữ số đề */
      var c = el("div"); c.style.cssText = "position:fixed;left:10px;bottom:52px;z-index:31;background:#fff;border:1.5px solid #d6dae3;border-radius:12px;padding:12px;max-width:min(420px,92vw);font:14px Be Vietnam Pro,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.15)";
      c.appendChild(el("div", "", "Mở link này trên thiết bị khác, hai máy sẽ đồng bộ:"));
      var u = el("div", "", url); u.style.cssText = "margin:8px 0;word-break:break-all;font-weight:600;user-select:all"; c.appendChild(u);
      var b = el("button", "", "Copy link"); b.type = "button"; b.style.cssText = "font:600 14px Be Vietnam Pro,system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:0;background:#1B1D22;color:#fff;margin-right:8px";
      b.onclick = function () { try { navigator.clipboard.writeText(url); b.textContent = "Đã copy"; } catch (e) { } };
      var x = el("button", "", "Đóng"); x.type = "button"; x.style.cssText = "font:600 14px Be Vietnam Pro,system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:1.5px solid #d6dae3;background:#fff";
      x.onclick = function () { c.remove(); }; c.appendChild(b); c.appendChild(x); document.body.appendChild(c);
    };
    /* điện thoại: chỉ còn chấm tròn, nằm ở lề trái trống để không che ô số câu */
    if (window.innerWidth <= 700) { p.style.left = "6px"; p.style.bottom = "70px"; p.style.padding = "7px"; p.lastChild.textContent = ""; p.setAttribute("aria-label", "Room"); }
    document.body.appendChild(p);
  }
  /* cuộn: neo theo phần tử đầu tiên đang thấy (chỉ số + tỉ lệ), nên TV và điện thoại khác cỡ màn hình vẫn tới đúng câu/đoạn */
  function sc() { return api && api.scrollers || []; }
  function box(k) { return document.querySelector(sc()[k].el); }
  function anchors(k) { return [].slice.call(document.querySelectorAll(sc()[k].at)); }
  function putSc(m) { scL[m.k] = m; send(m); }
  function sendSc(k) {
    var c = box(k); if (!c || !c.clientHeight) return; /* khung đang ẩn (remote trên điện thoại) thì không gửi chỗ cuộn */ var cr = c.getBoundingClientRect(), A = anchors(k), i, r;
    /* sát đầu hoặc sát cuối thì gửi "đầu"/"cuối" để máy kia cũng về đúng mép, dù cỡ màn hình khác nhau */
    if (c.scrollTop <= 2) { putSc({ t: "sc", k: k, p: api.get().p, top: 1 }); return; }
    if (c.scrollTop + c.clientHeight >= c.scrollHeight - 2) { putSc({ t: "sc", k: k, p: api.get().p, bot: 1 }); return; }
    for (i = 0; i < A.length; i++) { r = A[i].getBoundingClientRect(); if (r.bottom > cr.top + 2) break; }
    if (i >= A.length) return; r = A[i].getBoundingClientRect();
    putSc({ t: "sc", k: k, p: api.get().p, i: i, f: Math.max(0, Math.min(1, (cr.top - r.top) / Math.max(1, r.height))) });
  }
  function applySc(k, own) {
    var m = own ? scL[k] : scMsgs[k]; if (!m || !sc()[k] || m.p !== api.get().p) return;
    var c = box(k), A = anchors(k); if (!c) return;
    if (m.top || m.bot) { muteUntil = Date.now() + 250; c.scrollTop = m.top ? 0 : c.scrollHeight; return; }
    if (!A[m.i]) return;
    var cr = c.getBoundingClientRect(), r = A[m.i].getBoundingClientRect();
    muteUntil = Date.now() + 250; c.scrollTop += (r.top - cr.top) + m.f * r.height;
  }
  /* khung đang ẩn (điện thoại chỉ hiện Passage hoặc Questions) không cuộn được: khi đổi khung thì áp lại vị trí cuối cùng máy kia gửi */
  document.addEventListener("click", function (e) {
    if (!api || !e.target || !e.target.closest || !e.target.closest(".mvb")) return;
    [60, 250].forEach(function (d) { setTimeout(function () { for (var k in scMsgs) applySc(+k); }, d); });
  }, true);
  document.addEventListener("scroll", function (e) {
    if (!api || Date.now() < muteUntil || !e.target || !e.target.matches) return;
    sc().forEach(function (x, k) {
      if (!e.target.matches(x.el)) return;
      /* gửi ngay lần đầu, rồi tối đa mỗi 50ms; cú cuộn cuối luôn được gửi */
      if (scT[k]) { scD[k] = 1; return; }
      sendSc(k); scT[k] = setTimeout(function tick() { if (scD[k]) { scD[k] = 0; sendSc(k); scT[k] = setTimeout(tick, 50); } else scT[k] = 0; }, 50);
    });
  }, true);
  /* trang gộp nhiều bài: bấm tab ở máy này thì máy kia đổi tab theo. Trang này là iframe bên trong, nghe thẳng hàng tab của trang gộp; bấm bằng code thì không gửi lại */
  function tabs() { try { return window.parent === window ? [] : [].slice.call(window.parent.document.querySelectorAll('#bar [role="tab"]')); } catch (e) { return []; } }
  /* api.get() trả trạng thái dùng chung (object thuần); api.apply(s) áp trạng thái đó lên trang */
  /* a.persist = true: nhớ trạng thái trên máy này (localStorage, 24 giờ) để mở lại không bị reset.
     Trang gọi GBRoom.restore() khi đã tải xong dữ liệu ban đầu; chưa gọi thì chờ tối đa 5 giây rồi mới bắt đầu lưu. */
  function skey() { return "icst_" + DD.code; }
  function restore() {
    if (armed || !api || !api.persist) return; armed = true;
    try {
      var o = JSON.parse(localStorage.getItem(skey()) || "null");
      if (o && o.s && Date.now() - o.at < KEEP_MS && ts === 0 && !pend) { api.apply(o.s); ts = o.at; last = JSON.stringify(api.get()); }
    } catch (e) { }
  }
  function mount(D, a) {
    api = a; DD = D; last = JSON.stringify(api.get()); pill(); connect(D);
    tabs().forEach(function (b, i) { b.addEventListener("click", function (e) { if (e.isTrusted) send({ t: "tab", i: i }); }); });
    if (api.persist) setTimeout(restore, 5000);
    setInterval(function () {
      if (pend) tryApply();
      var k = JSON.stringify(api.get());
      if (k !== last) { last = k; ts = Date.now(); send({ t: "st", ts: ts, s: JSON.parse(k) }); }
      if (api.persist && armed) { try { localStorage.setItem(skey(), JSON.stringify({ at: ts || Date.now(), s: JSON.parse(k) })); } catch (e) { } }
    }, 400);
    setInterval(function () { if (ts > 0) send({ t: "st", ts: ts, s: JSON.parse(last) }); }, 6000);
  }
  window.GBRoom = { me: ME, mount: mount, restore: restore, ok: function () { return !!ok; }, send: send,
    /* khung vừa hiện lại (remote mở bài đọc): về đúng chỗ cuộn gần nhất, của máy này hay máy kia */
    resc: function () { for (var k in scL) applySc(+k, true); } };
})();
