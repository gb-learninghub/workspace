/* Ô điền từ tự co giãn theo chữ đang có trong ô, và chữ quanh ô chảy liền thành câu:
   số câu dính với ô điền, chữ chỉ xuống hàng khi hết chỗ. Nạp ở trang bài làm Reading (#qs), Listening (#pw).
   Ô trống luôn rộng như nhau nên không lộ độ dài đáp án. */
(function () {
  var MIN = 80, SEL = ":is(#qs,#pw) input.gap:not(.big)", cx = document.createElement("canvas").getContext("2d");
  var P = "html:not(#_):not(#_) :is(#qs,#pw) ", st = document.createElement("style");
  /* --gw: bề ngang ô, --gr: khoảng sau ô, --gk: chỗ chừa để dấu câu đứng sau ô không rớt một mình.
     Số câu giữ sẵn chỗ cho ô bằng margin phải, ô lùi vào chỗ đó, nên hai thứ luôn cùng một dòng. */
  st.textContent =
    P + ".gff{white-space:normal!important}" +
    P + ":is(.qi,.qcell).gff," + P + ".gff .qg{display:inline!important}" + P + ":is(td,.frm,.blk)>.qi.gff{display:block!important;line-height:30px!important}" +
    P + ".gff-s{display:block!important;text-align:left;line-height:34px!important}" + P + ".flow .gff-s{text-align:center}" +
    P + ":is(.gff,.gff-s) :is(.pre,.post){display:inline!important;max-width:none!important;margin:0!important;line-height:inherit!important}" + P + ":is(.gff,.gff-s) .pre{padding:0 5px 0 0!important}" + P + ".gff .post{padding:0!important}" +
    P + "td .gff :is(.pre,.post){white-space:pre-line!important}" +
    P + ":is(.gff .qn,.flowblank.gff>b){display:inline-flex!important;vertical-align:middle!important}" +
    P + ":is(.gff .qn,.flowblank.gff>b):has(+.gap,+.gw){margin:0 calc(var(--gw) + var(--gr) + var(--gk) + 6px) 0 0!important}" +
    P + ".gff :is(.gap,.gw){display:inline-block!important;box-sizing:border-box!important;vertical-align:middle!important;width:var(--gw)!important;min-width:0!important;max-width:none!important;margin:0 var(--gr) 0 6px!important}" +
    P + ":is(.gff .qn,.flowblank.gff>b)+:is(.gap,.gw){margin:0 var(--gr) 0 calc(-1*(var(--gw) + var(--gr) + var(--gk)))!important}" +
    P + ".gff .gw>.gap{display:block!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:none!important;margin:0!important}" +
    P + ".gff .gap{height:28px!important;line-height:1.3!important;padding:0 4px!important}" +
    P + ".gff-n.gff .qn:has(+*){margin:0 4px 0 0!important}" + P + ".gff-n.gff .qn+:is(.gap,.gw){margin:0!important}" +
    P + "table.tb td:only-child{width:100%!important;flex:1 1 100%!important;box-sizing:border-box}" +   // bảng một cột: ô rộng hết khung, không co theo chữ
    P + ".flowblank:is(.gff,:has(.gff)){display:inline!important}" +
    P + ".sentr.qa :is(.gap,.gw){box-sizing:border-box!important;width:var(--gw)!important;min-width:0!important;padding:0 4px!important}" + P + ".sentr.qa .gw>.gap{width:100%!important}";
  document.head.appendChild(st);
  function fit(g) {
    var s = getComputedStyle(g), qa = g.closest(".sentr.qa"), box = qa || g.closest(".qi,.qcell,.qt,.flowblank"), sr = g.closest(".sentr");
    if (!box || !s.fontSize) return;
    cx.font = s.fontStyle + " " + s.fontWeight + " " + s.fontSize + " " + s.fontFamily;
    var w = Math.max(MIN, Math.ceil(cx.measureText(g.value).width) + 16);   // lề hai bên 8px, chừa con trỏ
    var td = g.closest("td"), ts = td && getComputedStyle(td), cw = td && td.clientWidth ? td.clientWidth - parseFloat(ts.paddingLeft) - parseFloat(ts.paddingRight) : 999;
    var narrow = cw < 110; box.classList.toggle("gff-n", narrow);   // cột quá hẹp: ô điền nằm dưới số câu, rộng bằng cột
    box.style.setProperty("--gw", narrow ? "min(" + w + "px,100%)" : "min(" + w + "px,100% - 36px - var(--gr) - var(--gk))");
    if (qa) { box.style.setProperty("--gr", "0px"); box.style.setProperty("--gk", "0px"); return; }
    var e = g, t = ""; while (e && e !== box.parentNode && !t) { var n = e.nextSibling; while (n && !t) { if (!(n.nodeType === 1 && /\bicpr\b/.test(n.className))) t = n.textContent.trim(); n = n.nextSibling; } e = e.parentNode; }
    if (!t && /qcell|flowblank/.test(box.className) && box.nextSibling) t = box.nextSibling.textContent;
    var pun = /^\s*[.,;:!?)’”%]/.test(t);
    box.style.setProperty("--gr", pun ? "1px" : "6px"); box.style.setProperty("--gk", pun ? "8px" : "0px");
    box.classList.add("gff"); if (sr) sr.classList.add("gff-s");
  }
  function all(root) { root.querySelectorAll(SEL).forEach(fit); }
  document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches(SEL)) fit(e.target); });
  function start() {
    all(document);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType !== 1 || !n.isConnected) return; if (n.matches(SEL)) fit(n); else all(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    if (document.fonts) document.fonts.ready.then(function () { all(document); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { all(document); }); document.querySelectorAll("#qs,#pw").forEach(function (e) { ro.observe(e); }); }
    addEventListener("resize", function () { all(document); });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
