/* Writing Mock/Practice trên điện thoại: đề và ô viết chung một màn hình, đề luôn thấy khi gõ (kể cả khi bàn phím bật) */
(function () {
  var css = '#task .tp:not(.hint):not(.q){font-weight:700}#task .tp.q{font-weight:400;font-style:italic}' + /* mọi khổ màn hình: câu hỏi đậm, yêu cầu nghiêng */
    '@media (max-width:700px){' +
    '#hd .mv,#hd .tabs:has(.tab:only-child){display:none!important}' +
    '#app{position:fixed;left:0;right:0;top:0}' +
    '#main[data-v] #task,#main[data-v] #work{display:block!important}' +
    '#main[data-v] #work{display:flex!important;flex:1 1 0;min-height:0;overflow:auto;padding:10px 12px 8px}' +
    '#main[data-v] #task{flex:0 0 auto;height:auto;max-height:50%;overflow:auto;padding:10px 16px;border-bottom:1px solid var(--cl)}' +
    '#task .ptag,#work .ptag,#task .ptag~.hint{display:none}' +
    '#task .tp{text-align:left;margin:0 0 6px;line-height:1.45;font-size:min(var(--fs),20px)}#task .tp:last-child{margin:0}' +
    '#task .tp.q{padding:8px 12px}' +
    '#ta{min-height:120px;padding:12px 14px;line-height:1.6;font-size:max(var(--fs),16px)}' +
    'body.kb #work .banner,body.kb #tn{display:none}' +
    '}';
  var st = document.createElement("style"); st.id = "wphone"; st.textContent = css;
  document.addEventListener("DOMContentLoaded", function () {
    document.head.appendChild(st);
    var vv = window.visualViewport, app = document.getElementById("app"), full = 0, w = 0;
    if (!vv || !app) return;
    function fit() {
      if (window.innerWidth > 700) { app.style.height = app.style.top = ""; document.body.classList.remove("kb"); return; }
      if (vv.scale > 1.05) return; /* đang phóng to bằng hai ngón */
      if (w !== window.innerWidth) { w = window.innerWidth; full = 0; }
      full = Math.max(full, vv.height);
      app.style.height = vv.height + "px"; app.style.top = vv.offsetTop + "px";
      document.body.classList.toggle("kb", full - vv.height > 140);
    }
    vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); fit();
  });
})();
