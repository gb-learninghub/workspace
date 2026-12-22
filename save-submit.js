/* Dùng chung cho trang bài làm (không còn nút Save progress):
   1. GBSave: khi tự lưu lỗi (mất mạng) thì hiện dòng nhỏ và tự thử lại tới khi lưu xong.
      Trang gọi GBSave.fail(lỗi, hàm lưu lại) khi lưu lỗi và GBSave.ok() khi đã lưu.
   2. Điện thoại (<=700px): dời nút nộp bài (.sbar, hoặc #ft .fr ở Listening) lên thanh trên cùng, bớt một hàng ở cạnh dưới. */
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
  css.textContent = '#gbsave{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:80;background:#111;color:#fff;font-size:14px;line-height:1.3;padding:8px 16px;border-radius:9999px;white-space:nowrap;pointer-events:none}#gbsave[hidden]{display:none}' +
    '#hd .sbar{position:static!important;display:flex;flex:none;gap:4px;margin:0!important;padding:0!important;border:0!important;background:none!important}' +
    '#hd .sbar .pill,#hd .fr .pill{height:38px;padding:0 14px;font-size:14px;white-space:nowrap}#hd .sbar .pill.gbs{font-size:0}#hd .sbar .pill.gbs:after{content:"Submit";font-size:14px}' +
    '#hd .fr{display:flex;align-items:center;gap:6px;margin-left:auto}#hd .fr #sv{display:none}' +
    'body.gbsub #hd .tools>.ib[title^="Submit"]{display:none!important}' +
    '@media (max-width:700px){#hd .tools>.ib[title^="Submit"]{padding:0 14px}#hd .tools>.ib[title^="Submit"] svg{display:none}#hd .tools>.ib[title^="Submit"]:after{content:"Submit";font-size:14px;font-weight:600}}';
  document.head.appendChild(css);

  function place() {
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
  function start() {
    place(); new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", place);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
