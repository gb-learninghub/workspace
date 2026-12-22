/* Writing trên điện thoại. Mock/Practice: đề và ô viết chung một màn hình, đề luôn thấy khi gõ (kể cả khi bàn phím bật).
   Mọi trang (cả In-class): ảnh Task 1 (#fig) thu nhỏ cạnh đề, chạm để phóng to. */
(function () {
  var css = '#task .tp:not(.hint):not(.q){font-weight:700}#task .tp.q{font-weight:400;font-style:italic;border:0;border-radius:0;padding:0}' + /* mọi khổ màn hình: câu hỏi đậm, yêu cầu nghiêng */
    '@media (max-width:700px){' +
    '#hd .mv,#hd .tabs:has(.tab:only-child){display:none!important}' +
    '#app{position:fixed;left:0;right:0;top:0}' +
    '#main[data-v] #task,#main[data-v] #work{display:block!important}' +
    '#main[data-v] #work{display:flex!important;flex:1 1 0;min-height:0;overflow:auto;padding:10px 12px 8px}' +
    '#main[data-v] #task{flex:0 0 auto;height:auto;max-height:50%;overflow:auto;padding:10px 16px;border-bottom:1px solid var(--cl)}' +
    '#task .ptag,#work .ptag,#task .ptag~.hint{display:none}' +
    '#task .tp{text-align:left;margin:0 0 6px;line-height:1.45;font-size:min(var(--fs),20px)}#task .tp:last-child{margin:0}' +
    '#ta{min-height:120px;padding:12px 14px;line-height:1.6;font-size:max(var(--fs),16px)}' +
    'html,body{overflow:hidden;overscroll-behavior:none}' +
    '#task,#work,#ta{overscroll-behavior:contain}' +
    /* bàn phím đang bật: chỉ còn ô viết (và đề nếu quá dài) cuộn được */
    'body.kb #work .banner,body.kb #tn{display:none}' +
    'body.kb #main[data-v] #work{overflow:hidden;padding:6px 10px 4px}' +
    'body.kb #main[data-v] #task{padding:6px 14px}' +
    'body.kb #task .tp{font-size:min(var(--fs),16px);line-height:1.35;margin-bottom:4px}' +
    'body.kb #ta{min-height:0;padding:8px 12px;line-height:1.5}' +
    'body.kb #bar{margin-top:0;padding-top:4px;font-size:13px}' +
    '}';
  /* ảnh Task 1: máy tính và iPad giữ nguyên, điện thoại thành ảnh nhỏ bên phải đề */
  var figcss = '.figb{display:block;width:100%;border:0;padding:0;background:none;cursor:default}.figb span{display:none}' +
    '#figz{position:fixed;inset:0;z-index:80;background:#fff;display:flex;flex-direction:column}' +
    '#figz .fzb{flex:none;display:flex;justify-content:flex-end;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;border-bottom:1px solid var(--line)}' +
    '#figz .fzb button{height:44px;min-width:44px;padding:0 18px;border:0;border-radius:22px;background:var(--soft);font-size:15px;font-weight:600}#figz .fzb .x{background:#111;color:#fff}' +
    '#figz .fzs{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex}#figz img{display:block;width:100%;height:auto;margin:auto;flex:none}#figz.big img{width:230%;max-width:none}' +
    '@media (max-width:700px){#task .figb{float:right;width:38%;margin:2px 0 6px 12px;cursor:zoom-in}' +
    '#task .figb #fig{width:100%;height:auto;max-height:130px;object-fit:contain;margin:0;border-radius:8px;background:#fff}' +
    '#task .figb span{display:block;margin-top:2px;font-size:12px;line-height:1.3;color:var(--mut);text-align:center}#task:has(.figb):after{content:"";display:block;clear:both}' +
    '#task:has(.figb) .tp{font-size:min(var(--fs),16px)}body.kb #task .figb{width:30%}body.kb #task .figb #fig{max-height:84px}}';
  function wrapFig() {
    var im = document.getElementById("fig"), box = document.getElementById("task");
    if (!im || !box || im.parentElement !== box) return;
    var b = document.createElement("button"), t = document.createElement("span"), next = im.nextSibling, first = box.querySelector(".tp");
    b.type = "button"; b.className = "figb"; b.setAttribute("aria-label", "Phóng to biểu đồ"); t.textContent = "Chạm để phóng to";
    /* điện thoại: ảnh đứng trước chữ để chữ chạy bên trái; màn hình rộng: giữ đúng chỗ cũ dưới đề */
    if (window.innerWidth <= 700 && first) box.insertBefore(b, first); else box.insertBefore(b, next);
    b.appendChild(im); b.appendChild(t);
    b.addEventListener("click", function () { if (window.innerWidth <= 700) zoomFig(im.src, b); });
  }
  function zoomFig(src, from) {
    if (document.activeElement) document.activeElement.blur(); /* đóng bàn phím */
    var z = document.createElement("div"), bar = document.createElement("div"), s = document.createElement("div"), im = new Image(), g = document.createElement("button"), x = document.createElement("button");
    z.id = "figz"; z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", "Biểu đồ Task 1");
    bar.className = "fzb"; s.className = "fzs"; x.className = "x"; g.type = x.type = "button"; g.textContent = "Phóng to"; x.textContent = "Đóng"; im.src = src; im.alt = "Task 1 chart";
    function big() { var on = z.classList.toggle("big"); g.textContent = on ? "Thu nhỏ" : "Phóng to"; }
    function esc(e) { if (e.key === "Escape") close(); }
    function close() { z.remove(); document.removeEventListener("keydown", esc); from.focus({ preventScroll: true }); }
    g.addEventListener("click", big); im.addEventListener("click", big); x.addEventListener("click", close); document.addEventListener("keydown", esc);
    bar.appendChild(g); bar.appendChild(x); s.appendChild(im); z.appendChild(bar); z.appendChild(s); document.body.appendChild(z); x.focus();
  }
  var st = document.createElement("style"); st.id = "wphone";
  document.addEventListener("DOMContentLoaded", function () {
    var work = document.getElementById("work"), task = document.getElementById("task");
    st.textContent = (work ? css : "") + figcss; document.head.appendChild(st);
    if (task) { wrapFig(); new MutationObserver(wrapFig).observe(task, { childList: true }); }
    if (!work) return; /* In-class có cách cuộn riêng trong trang */
    var vv = window.visualViewport, app = document.getElementById("app"), full = 0, w = 0, tm = 0;
    if (!vv || !app) return;
    function phone() { return window.innerWidth <= 700; }
    function fit() {
      if (!phone()) { app.style.height = app.style.top = ""; document.body.classList.remove("kb"); return; }
      if (vv.scale > 1.05) return; /* đang phóng to bằng hai ngón */
      if (w !== window.innerWidth) { w = window.innerWidth; full = 0; }
      full = Math.max(full, vv.height);
      app.style.height = vv.height + "px";
      document.body.classList.toggle("kb", full - vv.height > 140);
      settle();
    }
    /* iOS tự đẩy trang lên khi bật bàn phím: đợi yên rồi kéo về đầu một lần, không chạy đuổi theo từng nhịp cuộn */
    function settle() {
      clearTimeout(tm);
      tm = setTimeout(function () {
        if (!phone() || vv.scale > 1.05) return;
        if (window.scrollY || vv.offsetTop > 1) window.scrollTo(0, 0);
        requestAnimationFrame(function () { app.style.top = (vv.offsetTop > 1 ? vv.offsetTop : 0) + "px"; });
      }, 120);
    }
    vv.addEventListener("resize", fit); vv.addEventListener("scroll", settle); fit();
    /* vuốt ở chỗ không cuộn được, hoặc đã tới mép, thì trang đứng yên */
    var x0 = 0, y0 = 0;
    app.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    app.addEventListener("touchmove", function (e) {
      if (!phone() || !e.cancelable || e.touches.length > 1 || vv.scale > 1.05) return;
      var ta = document.getElementById("ta");
      if (ta && document.activeElement === ta && ta.selectionStart !== ta.selectionEnd) return; /* đang kéo vùng chọn chữ */
      var dy = e.touches[0].clientY - y0, n = e.target;
      if (Math.abs(e.touches[0].clientX - x0) > Math.abs(dy)) return;
      for (; n && n !== app; n = n.parentElement) {
        if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
        if (dy > 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1) return;
      }
      e.preventDefault();
    }, { passive: false });
  });
})();
