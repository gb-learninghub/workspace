/* Dùng chung cho trang bài làm (không còn nút Save progress):
   1. GBSave: khi tự lưu lỗi (mất mạng) thì hiện dòng nhỏ và tự thử lại tới khi lưu xong.
      Trang gọi GBSave.fail(lỗi, hàm lưu lại) khi lưu lỗi và GBSave.ok() khi đã lưu.
   2. Điện thoại (<=700px): dời nút nộp bài (.sbar, hoặc #ft .fr ở Listening) lên thanh trên cùng, bớt một hàng ở cạnh dưới.
   4. Bài nộp một lần cả đề (nút Submit test): nút nộp chỉ hiện khi đã trả lời hết mọi phần; làm đủ phần đang mở mà còn phần khác thì hiện nút Next part (Bảo yêu cầu 02/01/2027). Hết giờ vẫn tự nộp như cũ.
      Phần nào đủ thì đọc ở ô số câu (#tiles .tg); Listening chỉ vẽ ô số của part đang mở nên trang tự báo bằng GBParts().
   3. Bấm "Mở trong đề" ở cửa sổ Xem lại (student.js) thì nhảy tới đúng câu đó, số câu nằm ở sessionStorage gb_cau. */
(function () {
  "use strict";
  var note = null, timer = 0, wait = 0, again = null;
  function hide() { if (note) note.hidden = true; }
  function ok() { clearTimeout(timer); timer = 0; wait = 0; again = null; hide(); }
  function retry() { clearTimeout(timer); timer = 0; if (again) again(); }
  function fail(e, fn) {
    /* lỗi do mã học viên hoặc bài chưa giao: thử lại cũng không được */
    if (/student_not_found|assignment_not_found|invalid_answers/.test(String(e && e.message || e))) { ok(); return; }
    again = fn;
    if (!note) { note = document.createElement("div"); note.id = "gbsave"; note.setAttribute("role", "status"); document.body.appendChild(note); }
    note.textContent = "Chưa lưu được, đang thử lại"; note.hidden = false;
    wait = Math.min(wait ? wait * 2 : 4000, 30000); clearTimeout(timer); timer = setTimeout(retry, wait);
  }
  window.addEventListener("online", function () { wait = 0; retry(); });
  window.GBSave = { ok: ok, fail: fail };

  var css = document.createElement("style");
  css.textContent = '.gbhide{display:none!important}.gbcau{outline:3px solid #E5A50A!important;outline-offset:3px}#gbsave{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:80;background:#111;color:#fff;font-size:14px;line-height:1.3;padding:8px 16px;border-radius:9999px;white-space:nowrap;pointer-events:none}#gbsave[hidden]{display:none}' +
    '#hd .sbar{position:static!important;display:flex;flex:none;gap:4px;margin:0!important;padding:0!important;border:0!important;background:none!important}' +
    '#hd .sbar .pill,#hd .fr .pill{height:38px;padding:0 14px;font-size:14px;white-space:nowrap}#hd .sbar .pill.gbs{font-size:0}#hd .sbar .pill.gbs:after{content:"Submit";font-size:14px}' +
    '#hd .fr{display:flex;align-items:center;gap:6px;margin-left:auto}#hd .fr #sv{display:none}' +
    'body.gbwait #hd .tools>.ib[title^="Submit"],body.gbsub #hd .tools>.ib[title^="Submit"]{display:none!important}' +
    '@media (max-width:700px){#hd .tools>.ib[title^="Submit"]{padding:0 14px}#hd .tools>.ib[title^="Submit"] svg{display:none}#hd .tools>.ib[title^="Submit"]:after{content:"Submit";font-size:14px;font-weight:600}}';
  document.head.appendChild(css);

  function gate() {
    [].forEach.call(document.querySelectorAll(".sbar,#ft .fr,#hd .fr"), function (bar) {
      var sub = [].filter.call(bar.querySelectorAll(".pill"), function (p) { return p.textContent.trim() === "Submit test"; })[0]; if (!sub) return;
      var tg = [].slice.call(document.querySelectorAll("#tiles .tg")), tabs = [].slice.call(document.querySelectorAll(".tab")), cur = tg.length ? tg.findIndex(function (g) { return g.classList.contains("cur"); }) : tabs.findIndex(function (t) { return t.classList.contains("on") || !!t.closest(".pcap"); });
      var ok = window.GBParts ? GBParts() : tg.map(function (g) { return [].every.call(g.querySelectorAll(".tile"), function (t) { return /(^| )(on|ok|bad)( |$)/.test(t.className); }); });
      var tm = document.getElementById("tm"); if (tm && /^0?0:00$/.test(tm.textContent.trim())) ok = ok.map(function () { return true; }); /* hết giờ mà máy tự nộp bị lỗi mạng: phải còn nút nộp */
      if (!ok.length) return; /* không đọc được thì để nút nộp như cũ */
      var left = ok.map(function (x, i) { return x ? -1 : i; }).filter(function (i) { return i >= 0; }), to = left.filter(function (i) { return i > cur; })[0]; if (to === undefined) to = left[0];
      var nx = bar.querySelector(".gbnext"); if (!nx) { nx = document.createElement("button"); nx.type = "button"; nx.className = "pill gbnext"; nx.textContent = "Next part"; nx.onclick = function () { var t = document.querySelectorAll(".tab")[+nx.getAttribute("data-to")]; if (t) t.click(); }; bar.insertBefore(nx, sub.nextSibling); }
      nx.setAttribute("data-to", to === undefined ? "" : to);
      sub.classList.toggle("gbhide", left.length > 0); nx.classList.toggle("gbhide", !(left.length && ok[cur] && tabs[to]));
      document.body.classList.toggle("gbwait", left.length > 0);
    });
  }
  ["input", "change", "click", "pointerup", "keyup"].forEach(function (e) { document.addEventListener(e, function () { setTimeout(gate, 0); setTimeout(gate, 200); }, true); });

  function place() {
    gate();
    if (window.innerWidth > 700) return;
    var hd = document.getElementById("hd"), tools = hd && hd.querySelector(".tools"); if (!tools) return;
    var bars = [].filter.call(document.querySelectorAll(".sbar,#ft .fr"), function (b) { return !hd.contains(b); });
    if (!bars.length) return;
    var bar = bars[bars.length - 1], old = hd.querySelector(".sbar,.fr");
    if (old) old.remove();
    var btn = bar.querySelector("button"), use = !!btn && getComputedStyle(bar).display !== "none" && !bar.querySelector(".sdone");
    document.body.classList.toggle("gbsub", use);
    if (!use) return; /* đã nộp: dòng kết quả ở nguyên chỗ cũ */
    [].forEach.call(bar.querySelectorAll(".pill"), function (p) { if (bar.classList.contains("sbar") && /^Submit/.test(p.textContent)) { p.setAttribute("aria-label", p.textContent); p.classList.add("gbs"); } });
    if (bar.classList.contains("fr")) tools.parentNode.insertBefore(bar, tools.nextSibling); else tools.appendChild(bar);
  }
  /* chờ tải xong bài và đóng các hộp mở đầu, rồi bấm số câu ở thanh dưới; Listening chỉ có số câu của part đang mở nên thử từng tab */
  var cau = 0;
  try { var gc = JSON.parse(sessionStorage.getItem("gb_cau") || "null"); if (gc) { sessionStorage.removeItem("gb_cau"); if (Date.now() - gc.t < 60000) cau = +gc.n || 0; } } catch (e) { }
  function tile() { return [].filter.call(document.querySelectorAll("#tiles button,#tl button,#ft .tile"), function (b) { return b.textContent.trim() === String(cau); })[0]; }
  function jump() {
    var n = 0, t = setInterval(function () {
      if (++n > 1200) { clearInterval(t); return; }
      var who = document.getElementById("who"); if (!who || !who.textContent.trim()) return;
      var ov = document.querySelector(".ov");
      if (ov) { var h3 = ov.querySelector("h3"), b = [].filter.call(ov.querySelectorAll("button"), function (x) { return /^(Đóng|Review|OK|Close|Xem)/.test(x.textContent.trim()); })[0]; if (b && h3 && /Kết quả|result/i.test(h3.textContent)) b.click(); return; }
      clearInterval(t);
      var x = tile(), tabs = document.querySelectorAll(".tab"); for (var i = 0; !x && i < tabs.length; i++) { tabs[i].click(); x = tile(); }
      if (!x) return; x.click();
      setTimeout(function () {
        var q = document.getElementById("q" + cau) || document.querySelector('#pw [data-q="' + cau + '"]') || [].filter.call(document.querySelectorAll("#pw .qn"), function (y) { return y.textContent.trim() === String(cau); })[0];
        if (!q) return; q.scrollIntoView({ block: "center" }); q.classList.add("gbcau"); setTimeout(function () { q.classList.remove("gbcau"); }, 3000);
      }, 350);
    }, 250);
  }
  function start() {
    if (cau) jump();
    place(); new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", place);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
