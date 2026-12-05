/* Room cho file In-class: mọi thiết bị mở cùng một file (laptop/TV, iPad, điện thoại) đồng bộ hai chiều passage/part đang xem,
   đáp án đã chọn, câu đã Check, Evidence và hộp đáp án đang mở. Qua Supabase Realtime broadcast kênh icr-<mã bài>, không dùng bảng. */
(function () {
  "use strict";
  var SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  var ME = Math.random().toString(36).slice(2), SEQ = 0, SEEN = {}, ch = null, ok = 0, bc = null, tries = 0;
  var api = null, last = "", ts = 0, pend = null, dot = null;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }

  function send(m) {
    m.src = ME; m.id = ME + (++SEQ);
    try { if (bc) bc.postMessage(JSON.stringify(m)); } catch (e) { }
    try { if (ch && ok) ch.send({ type: "broadcast", event: "icr", payload: m }); } catch (e) { }
  }
  function typing() { var a = document.activeElement; return !!(a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && /^(text|search|)$/.test(a.type || "")))); }
  function tryApply() {
    if (!pend || typing()) return;
    var s = pend; pend = null;
    try { api.apply(s); } catch (e) { }
    last = JSON.stringify(api.get());
  }
  function recv(m) {
    if (!m || m.src === ME) return;
    if (m.id) { if (SEEN[m.id]) return; SEEN[m.id] = 1; var ks = Object.keys(SEEN); if (ks.length > 300) delete SEEN[ks[0]]; }
    if (m.t === "hello") { if (ts > 0) send({ t: "st", ts: ts, s: JSON.parse(last) }); return; }
    if (m.t === "st" && m.s && m.ts > ts) { ts = m.ts; pend = m.s; tryApply(); }
  }
  function connect(D) {
    try { if (window.BroadcastChannel) { bc = new BroadcastChannel("icr-" + D.code); bc.onmessage = function (e) { try { recv(JSON.parse(e.data)); } catch (x) { } }; } } catch (e) { }
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key);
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
    p.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:30;display:flex;gap:6px;align-items:center;font:600 13px system-ui,sans-serif;background:#fff;border:1.5px solid #d6dae3;border-radius:999px;padding:6px 12px;cursor:pointer;opacity:.85";
    p.onclick = function () {
      var url = location.origin + location.pathname + "?s=0000";
      var c = el("div"); c.style.cssText = "position:fixed;left:10px;bottom:52px;z-index:31;background:#fff;border:1.5px solid #d6dae3;border-radius:12px;padding:12px;max-width:min(420px,92vw);font:14px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.15)";
      c.appendChild(el("div", "", "Mở link này trên thiết bị khác, hai máy sẽ đồng bộ:"));
      var u = el("div", "", url); u.style.cssText = "margin:8px 0;word-break:break-all;font-weight:600;user-select:all"; c.appendChild(u);
      var b = el("button", "", "Copy link"); b.type = "button"; b.style.cssText = "font:600 14px system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:0;background:#1B1D22;color:#fff;margin-right:8px";
      b.onclick = function () { try { navigator.clipboard.writeText(url); b.textContent = "Đã copy"; } catch (e) { } };
      var x = el("button", "", "Đóng"); x.type = "button"; x.style.cssText = "font:600 14px system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:1.5px solid #d6dae3;background:#fff";
      x.onclick = function () { c.remove(); }; c.appendChild(b); c.appendChild(x); document.body.appendChild(c);
    };
    document.body.appendChild(p);
  }
  /* api.get() trả trạng thái dùng chung (object thuần); api.apply(s) áp trạng thái đó lên trang */
  function mount(D, a) {
    api = a; last = JSON.stringify(api.get()); pill(); connect(D);
    setInterval(function () {
      if (pend) tryApply();
      var k = JSON.stringify(api.get());
      if (k !== last) { last = k; ts = Date.now(); send({ t: "st", ts: ts, s: JSON.parse(k) }); }
    }, 400);
    setInterval(function () { if (ts > 0) send({ t: "st", ts: ts, s: JSON.parse(last) }); }, 6000);
  }
  window.GBRoom = { mount: mount };
})();
