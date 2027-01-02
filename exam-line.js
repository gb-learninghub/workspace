/* Viết câu, viết lại câu (Bảo yêu cầu 02/01/2027): chữ mở đầu cho sẵn ("Laura wondered") và chữ theo sau ô nằm chung trong khung viết.
   Chạy ở Mock, Practice (soan/run.js) và Làm thử (exam-preview.js). In-class đã có dòng viết riêng ở inclass-focus.js, lúc Sửa giữ nguyên để gõ được câu hỏi.
   Bản đăng có g.line ở nhóm câu điền; đề đăng trước đó thì nhận theo dấu → đứng đầu dòng. Chỉ dời thẻ, thứ tự chữ giữ nguyên nên highlight không lệch; ô nhập vẫn là ô cũ nên lưu, nộp, chấm như cũ.
   Sửa thì tăng ?v= ở hai chỗ đó. */
window.GBExamLine = (function () {
  'use strict';
  var CSS = '#qs .gbln{display:flex;flex-wrap:wrap;align-items:center;gap:0 6px;box-sizing:border-box;width:100%;min-height:48px;margin:8px 0 0;padding:4px 12px;border:1px solid #6B6F78;background:#fff;cursor:text}#qs .gbln:focus-within{border-color:#16181D;box-shadow:0 0 0 1px #16181D}'
    + '#qs .gbln>span{flex:0 1 auto;white-space:normal;font-weight:600;color:#16181D}#qs .gbln>span:empty,#qs .gbln .gbln-a{display:none!important}'
    + 'html:root:root:root #qs .gbln>.gap{display:block!important;flex:1 1 180px;width:auto!important;min-width:0!important;max-width:none!important;height:38px;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;outline:0!important;text-align:left}';
  /* chỗ bắt đầu dòng cuối trong đoạn chữ trước ô: sau <br> hoặc dấu xuống dòng cuối cùng */
  function last(a) {
    var r = document.createRange(), w = document.createTreeWalker(a, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), e, k, at = null;
    while ((e = w.nextNode())) { if (e.tagName === 'BR') at = [e, -1]; else if (e.nodeType === 3 && (k = e.data.lastIndexOf('\n')) >= 0) at = [e, k + 1]; }
    r.selectNodeContents(a); if (!at) return null; if (at[1] < 0) r.setStartAfter(at[0]); else r.setStart(at[0], at[1]); return r;
  }
  function put(g, sure) {
    var t = g.parentNode, a = g.previousElementSibling, z = g.nextElementSibling; if (g.tagName !== 'INPUT' || !t || !t.matches('.qt') || t.querySelectorAll('.gap').length > 1 || !a || a.matches('.qn')) return;
    var r = last(a), s = r ? r.toString() : '', arrow = /^\s*(?:→|➔|⇒|=>)/.exec(s), all = a.textContent.trim(); if (!sure && !arrow) return;
    if (!r) { if (!/[.?!:)”"]$/.test(all) || z && /[^\s.…?!]/.test(z.textContent)) return; r = document.createRange(); r.selectNodeContents(a); r.collapse(false); }
    if (s.trim().length > 90 || z && /\n/.test(z.textContent.trim()) || z && z.querySelector('br')) return;
    var b = document.createElement('div'), p = document.createElement('span'); b.className = 'gbln'; p.appendChild(r.extractContents());
    if (arrow) { var w = document.createTreeWalker(p, 4), n; while ((n = w.nextNode())) { var m = /^\s*(?:→|➔|⇒|=>)\s*/.exec(n.data); if (m) { n.splitText(m[0].length); var h = document.createElement('span'); h.className = 'gbln-a'; n.before(h); h.append(n); break; } if (n.data.trim()) break; } }
    if (!p.textContent.replace(/→|➔|⇒|=>/g, '').trim()) p.classList.add('gbln-a'); b.append(p); a.after(b); b.append(g); if (z && z.tagName === 'SPAN') b.append(z);
    var say = p.classList.contains('gbln-a') ? '' : p.textContent.replace(/→|➔|⇒|=>/g, '').trim(); if (say) g.setAttribute('aria-label', (g.getAttribute('aria-label') || 'Answer') + ', after: ' + say);
    b.addEventListener('click', function (e) { if (e.target === b && !g.disabled) g.focus(); });
  }
  function start() {
    var W = {}; (window.DATA.passages || []).forEach(function (p) { (p.groups || []).forEach(function (g) { if (g.line) g.items.forEach(function (it) { W[it[0]] = 1; }); }); });
    var st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    /* chờ khung chữ có đậm, nghiêng vẽ xong trong cùng lượt rồi mới dời */
    var wait = 0, go = function () { if (wait) return; wait = requestAnimationFrame(function () { wait = 0; document.querySelectorAll('#qs .qi>.qt>.gap:not(.big)').forEach(function (g) { var n = g.parentNode.querySelector('.qn[id]'); if (n) put(g, !!W[n.id.slice(1)]); }); }); };
    var k = 0, t = setInterval(function () { var q = document.querySelector('#qs'); if (!q) { if (++k > 6000) clearInterval(t); return; } clearInterval(t); new MutationObserver(go).observe(q, { childList: true, subtree: true }); go(); }, 40);
  }
  return { start: start, on: function (P) { return (P || []).some(function (p) { return (p.groups || []).some(function (g) { return g.kind === 'fill' && (g.line || (g.items || []).some(function (it) { return /(?:→|➔|⇒|=>)[^\n]*\{\}/.test(it[1]); })); }); }); } };
})();
