/* Ô điền từ tự co giãn theo chữ đang có trong ô. Nạp ở trang bài làm, tự chạy với mọi input.gap (trừ .big).
   Ô trống luôn rộng như nhau nên không lộ độ dài đáp án. */
(function () {
  var MIN = 80, cx = document.createElement("canvas").getContext("2d");
  function fit(g) {
    var s = getComputedStyle(g), px = parseFloat;
    if (!s.fontSize) return;
    cx.font = s.fontStyle + " " + s.fontWeight + " " + s.fontSize + " " + s.fontFamily;
    var side = px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth);
    var w = Math.max(MIN, Math.ceil(cx.measureText(g.value).width + side + 6));   // 6px chừa con trỏ
    g.style.minWidth = "0"; g.style.width = (s.boxSizing === "border-box" ? w : w - side) + "px";
  }
  function all(root) { root.querySelectorAll("input.gap:not(.big)").forEach(fit); }
  document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches("input.gap:not(.big)")) fit(e.target); });
  function start() {
    all(document);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType !== 1 || !n.isConnected) return; if (n.matches("input.gap:not(.big)")) fit(n); else all(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    if (document.fonts) document.fonts.ready.then(function () { all(document); });
    addEventListener("resize", function () { all(document); });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
