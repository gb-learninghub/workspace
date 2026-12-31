/* Điền dạng đúng của từ (Bảo yêu cầu 31/12/2026): từ gốc nằm ở ô riêng, tách khỏi câu, sát lề phải, thẳng một cột từ trên xuống; điện thoại thì cùng hàng với Question N.
   Trong nháp là q.root, bản đăng là g.root = { số câu: từ } của nhóm câu điền. Chữ vẽ bằng CSS (data-w) nên vị trí highlight không lệch.
   Chạy trong khung bài của học sinh (soan/run.js) và bản xem lúc soạn (exam-preview.js, edit: true thì là ô gõ được). Sửa thì tăng ?v= ở hai chỗ đó và SOAN trong library.js. */
window.GBExamRoot = (function () {
  'use strict';
  var CSS = '#qs .qi.has-root>.qt{position:relative;padding-right:184px!important}'
    + '#qs .gbroot{box-sizing:border-box;float:right;width:160px;margin:0 -184px 0 0;padding:4px 10px;min-height:32px;border:1px solid #6B6F78;border-radius:0;background:#fff;color:#16181D;font:700 15px/22px "Be Vietnam Pro",Arial,sans-serif;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;outline:0}'
    + '#qs span.gbroot::before{content:attr(data-w)}#qs input.gbroot:focus{border-color:#16181D;box-shadow:0 0 0 1px #16181D}#qs input.gbroot::placeholder{color:#5F6B7A;font-weight:400}'
    + 'html.is-ic #qs .qi.has-root>.qt{padding-right:0!important}html.is-ic #qs .gbroot{margin:0 0 0 24px;width:auto;min-width:160px;font-size:inherit;line-height:1.3}' /* In-class: chừa chỗ cho nút Check ở mép phải, chữ to theo câu đang chữa */
    + '@media(max-width:700px){#qs .qi.has-root>.qt{padding-right:0!important}#qs .gbroot{float:none;position:absolute;top:0;right:0;margin:0;width:150px}#qs .qi.has-root>.qt>.qn{min-height:32px}}';
  function start(o) {
    var W = {}, E = !!(o && o.edit); (window.DATA.passages || []).forEach(function (p) { (p.groups || []).forEach(function (g) { Object.keys(g.root || {}).forEach(function (n) { W[n] = g.root[n]; }); }); }); if (!Object.keys(W).length) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    function go() {
      document.querySelectorAll('#qs .qi').forEach(function (q) {
        var no = q.querySelector('.qn[id]'), n = no && no.id.slice(1), t = q.querySelector('.qt'), b = q.querySelector('.gbroot'), w = W[n]; if (!t || w == null || (!w && !E) || b) return;
        b = document.createElement(E ? 'input' : 'span'); b.className = 'gbroot'; q.classList.add('has-root');
        if (E) { b.type = 'text'; b.value = w; b.placeholder = 'Từ gốc'; b.spellcheck = false; b.maxLength = 40; b._ed = { k: 'root', n: +n }; b.setAttribute('aria-label', 'Từ gốc câu ' + n); b.addEventListener('input', function () { W[n] = b.value; }); }
        else { b.dataset.w = w; b.setAttribute('role', 'img'); b.setAttribute('aria-label', 'Word: ' + w); var g = q.querySelector('.gap'); if (g) g.setAttribute('aria-label', 'Answer ' + n + ', word given: ' + w); }
        no.after(b);
      });
    }
    var k = 0, t = setInterval(function () { var q = document.querySelector('#qs'); if (!q) { if (++k > 6000) clearInterval(t); return; } clearInterval(t); new MutationObserver(go).observe(q, { childList: true, subtree: true }); go(); }, 40);
  }
  return { start: start };
})();
