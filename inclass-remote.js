/* Remote điện thoại cho file In-class (Reading, TN). Display = trang In-class như cũ; Remote = cùng file mở với #remote.
   Đồng bộ qua Supabase Realtime broadcast (không dùng bảng), cùng cách với bài GS. Không chứa khoá bí mật. */
(function () {
  "use strict";
  var SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  var ME = Math.random().toString(36).slice(2), SEQ = 0, SEEN = {}, ch = null, ok = 0, bc = null, onMsg = null, D0 = null, tries = 0;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function isRemote() { return location.hash === "#remote"; }

  /* ---------- transport ---------- */
  function send(m) {
    m.src = ME; m.id = ME + (++SEQ);
    try { if (bc) bc.postMessage(JSON.stringify(m)); } catch (e) { }
    try { if (ch && ok) ch.send({ type: "broadcast", event: "icr", payload: m }); } catch (e) { }
  }
  function recv(m) {
    if (!m || m.src === ME) return;
    if (m.id) { if (SEEN[m.id]) return; SEEN[m.id] = 1; var ks = Object.keys(SEEN); if (ks.length > 300) delete SEEN[ks[0]]; }
    if (onMsg) onMsg(m);
  }
  function connect(D, cb) {
    D0 = D;
    try { if (window.BroadcastChannel) { bc = new BroadcastChannel("icr-" + D.code); bc.onmessage = function (e) { try { recv(JSON.parse(e.data)); } catch (x) { } }; } } catch (e) { }
    function go() {
      try {
        var cli = window.supabase.createClient(D.sb.url, D.sb.key);
        ch = cli.channel("icr-" + D.code, { config: { broadcast: { self: false } } });
        ch.on("broadcast", { event: "icr" }, function (p) { if (p && p.payload) recv(p.payload); });
        ch.subscribe(function (s) {
          ok = s === "SUBSCRIBED" ? 1 : 0; if (cb) cb(ok);
          if (ok) send({ t: "hello" });
          else if ((s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") && tries++ < 20) setTimeout(function () { try { cli.removeChannel(ch); } catch (e) { } go(); }, 3000);
        });
      } catch (e) { if (cb) cb(0); }
    }
    if (window.supabase) go(); else { var s = document.createElement("script"); s.src = SB_JS; s.onload = go; s.onerror = function () { if (cb) cb(0); }; document.head.appendChild(s); }
  }

  /* ---------- Display ---------- */
  function mountDisplay(D, api) {
    var last = "";
    function push(force) { var o = api.get(), k = JSON.stringify(o); if (force || k !== last) { last = k; o.t = "st"; send(o); } }
    onMsg = function (m) {
      if (m.t === "hello") { push(true); return; }
      if (m.t !== "act") return;
      if (m.a === "part") api.part(m.i); else if (m.a === "chk") api.chk(m.n); else if (m.a === "ev") api.ev(m.n); else if (m.a === "unchk") api.unchk(m.n); else if (m.a === "go") api.go(m.n);
      push(true);
    };
    connect(D, function (s) { dot.style.background = s ? "#2e7d4f" : "#b9bec9"; });
    setInterval(function () { push(false); }, 400); setInterval(function () { push(true); }, 5000);
    var dot = el("span"); dot.style.cssText = "width:10px;height:10px;border-radius:50%;background:#b9bec9;display:inline-block";
    var pill = el("button"); pill.type = "button"; pill.appendChild(dot); pill.appendChild(document.createTextNode(" Remote"));
    pill.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:30;display:flex;gap:6px;align-items:center;font:600 13px system-ui,sans-serif;background:#fff;border:1.5px solid #d6dae3;border-radius:999px;padding:6px 12px;cursor:pointer;opacity:.85";
    pill.onclick = function () {
      var url = location.origin + location.pathname + "#remote";
      var c = el("div"); c.style.cssText = "position:fixed;left:10px;bottom:52px;z-index:31;background:#fff;border:1.5px solid #d6dae3;border-radius:12px;padding:12px;max-width:min(420px,92vw);font:14px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.15)";
      c.appendChild(el("div", "", "Mở link này trên điện thoại:")); var u = el("div", "", url); u.style.cssText = "margin:8px 0;word-break:break-all;font-weight:600;user-select:all";
      c.appendChild(u); var b = el("button", "", "Copy link"); b.type = "button"; b.style.cssText = "font:600 14px system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:0;background:#1B1D22;color:#fff;margin-right:8px";
      b.onclick = function () { try { navigator.clipboard.writeText(url); b.textContent = "Đã copy"; } catch (e) { } };
      var x = el("button", "", "Đóng"); x.type = "button"; x.style.cssText = "font:600 14px system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:1.5px solid #d6dae3;background:#fff";
      x.onclick = function () { c.remove(); }; c.appendChild(b); c.appendChild(x); document.body.appendChild(c);
    };
    document.body.appendChild(pill);
  }

  /* ---------- Remote ---------- */
  function mountRemote(D) {
    var S = null, sel = 0, RX = 0;
    var root = el("div"); root.style.cssText = "position:fixed;inset:0;z-index:9999;background:#f4f5f8;color:#1B1D22;font:16px system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;-webkit-user-select:none;user-select:none";
    var st = document.createElement("style");
    st.textContent = ".rm-top{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#1B1D22;color:#fff;font-weight:700;font-size:15px}.rm-top i{width:10px;height:10px;border-radius:50%;background:#b9bec9;display:inline-block}.rm-top i.on{background:#4cc27a}.rm-top span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
      + ".rm-tabs{display:flex;gap:8px;overflow-x:auto;padding:10px 12px}.rm-tab{flex:none;height:44px;padding:0 16px;border-radius:22px;border:1.5px solid #d6dae3;background:#fff;font:600 15px system-ui,sans-serif}.rm-tab.on{background:#1B1D22;color:#fff;border-color:#1B1D22}"
      + ".rm-grid{flex:1;overflow-y:auto;padding:4px 12px 12px;display:grid;grid-template-columns:repeat(5,1fr);gap:10px;align-content:start}.rm-q{height:56px;border-radius:12px;border:2px solid #d6dae3;background:#fff;font:700 18px system-ui,sans-serif;color:#1B1D22}"
      + ".rm-q.c{background:#e3f3e6;border-color:#2e7d4f}.rm-q.c.bad{background:#fbe6e6;border-color:#b42b2b}.rm-q.sel{box-shadow:0 0 0 3px #1B1D22}"
      + ".rm-bar{background:#fff;border-top:1.5px solid #d6dae3;padding:12px 12px calc(12px + env(safe-area-inset-bottom))}.rm-info{min-height:24px;font-size:16px;margin-bottom:10px}.rm-info b{font-weight:700}"
      + ".rm-act{display:flex;gap:10px}.rm-act button{flex:1;height:52px;border-radius:12px;border:1.5px solid #d6dae3;background:#fff;font:600 16px system-ui,sans-serif;color:#1B1D22}.rm-act button.main{background:#1B1D22;color:#fff;border-color:#1B1D22}.rm-act button.ev.on{background:#fff1dc;border-color:#e0a24a}.rm-act button:disabled{opacity:.4}";
    root.appendChild(st);
    var top = el("div", "rm-top"), dot = el("i"), ttl = el("span", "", D.title); top.appendChild(dot); top.appendChild(ttl); root.appendChild(top);
    var tabs = el("div", "rm-tabs"), grid = el("div", "rm-grid"), bar = el("div", "rm-bar"), info = el("div", "rm-info"), act = el("div", "rm-act");
    var bChk = el("button", "main", "Check"), bEv = el("button", "ev", "Evidence"), bUn = el("button", "", "Uncheck");
    [bChk, bEv, bUn].forEach(function (b) { b.type = "button"; act.appendChild(b); }); bar.appendChild(info); bar.appendChild(act);
    root.appendChild(tabs); root.appendChild(grid); root.appendChild(bar);
    D.passages.forEach(function (P, i) { var b = el("button", "rm-tab", P.short || P.label || ("Passage " + P.id)); b.type = "button"; b.onclick = function () { sel = 0; send({ t: "act", a: "part", i: i }); if (S) { S.p = i; S.qs = []; draw(); } }; tabs.appendChild(b); });
    function cur() { if (!S) return null; for (var i = 0; i < S.qs.length; i++) if (S.qs[i].n === sel) return S.qs[i]; return null; }
    function draw() {
      [].forEach.call(tabs.children, function (b, i) { b.classList.toggle("on", !!S && S.p === i); });
      grid.innerHTML = "";
      if (!S || !S.qs.length) { var w = el("div", "", ok0() ? "Đang chờ màn chiếu..." : "Đang kết nối..."); w.style.cssText = "grid-column:1/-1;padding:24px;text-align:center;color:#5d6679"; grid.appendChild(w); }
      else S.qs.forEach(function (q) {
        var b = el("button", "rm-q" + (q.c ? " c" + (q.s === "bad" ? " bad" : "") : "") + (q.n === sel ? " sel" : ""), String(q.n)); b.type = "button";
        b.onclick = function () { sel = q.n; send({ t: "act", a: "go", n: q.n }); draw(); }; grid.appendChild(b);
      });
      var q = cur();
      bChk.disabled = bEv.disabled = bUn.disabled = !q;
      bChk.textContent = q && q.c ? (S.pop === q.n ? "Hide answer" : "Show answer") : "Check";
      bEv.classList.toggle("on", !!(q && q.e)); bEv.disabled = !q || !q.c || !q.h; bUn.disabled = !q || !q.c;
      info.innerHTML = "";
      if (!q) info.textContent = "Chọn một câu";
      else { var a = el("b", "", "Q" + q.n); info.appendChild(a); info.appendChild(document.createTextNode(q.c ? "  Answer: " + (q.a || "") : "  chưa Check")); }
    }
    function ok0() { return RX > 0; }
    bChk.onclick = function () { var q = cur(); if (q) send({ t: "act", a: "chk", n: q.n }); };
    bEv.onclick = function () { var q = cur(); if (q) send({ t: "act", a: "ev", n: q.n }); };
    bUn.onclick = function () { var q = cur(); if (q) send({ t: "act", a: "unchk", n: q.n }); };
    onMsg = function (m) {
      if (m.t === "st") { RX = Date.now(); dot.className = "on"; var np = S && S.p !== m.p; S = m; if (np) sel = 0; draw(); }
      else if (m.t === "hello") send({ t: "hello" });
    };
    document.body.appendChild(root); document.body.style.overflow = "hidden"; draw();
    connect(D, function (s) { if (!s) dot.className = ""; }); send({ t: "hello" });
    setInterval(function () { if (!RX || Date.now() - RX > 8000) { dot.className = ""; send({ t: "hello" }); } }, 4000);
  }

  window.GBRemote = { isRemote: isRemote, mountRemote: mountRemote, mountDisplay: mountDisplay };
})();
