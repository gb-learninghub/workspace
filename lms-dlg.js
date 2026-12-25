/* Khung chung cho mọi cửa sổ (Bảo chốt 23/12/2026): đầu đen sát mép có nút X, chân Hủy rồi Lưu bên phải, tên ô nằm trong ô nhập ("Ngày: 24/12").
   Cửa sổ mới chỉ cần viết như cũ (.dlg > .card > h2 ... .acts); file này tự gắn khung. Thêm loại hộp mới thì thêm vào BOX. */
(function () {
  'use strict';
  var EX = 'contrast(1.1628) hue-rotate(180deg) invert(1)';
  /* [hộp, đầu có sẵn hoặc tiêu đề, S/M/L/'' (cỡ rộng), 1 = hộp tự chia đầu, thân cuộn, chân] */
  var BOX = [
    ['.dlg .card', '.loan-head,.roster-head,h2', 'M', 0], ['.edlg .edlg-card', 'h3', 'M', 0], ['#class-fee-dlg>div', 'h3', '', 1],
    ['#lms-cf .cf-card', 'h2', 'S', 0], ['#lms-tile-dlg .lmt-card', 'h2', 'M', 0], ['#lms-att .att-card', 'h2', 'L', 0],
    ['#g-pop .m-pop-card', 'b', 'S', 0], ['.gm-box', '.gm-head', 'M', 1], ['.t-modal-box', '.t-modal-head', 'S', 0], ['#res-modal .res-box', '.res-head', 'M', 0],
    ['.rp-box', '.rp-top', 'S', 1], ['.mp-box', '.mp-h', 'S', 0], ['#modal .sheet', '.mhd', 'M', 1]];
  var SMALL = '#dlg-att,#dlg-atts,#dlg-state,#dlg-arrange,#dlg-meet,#dlg-roster', LARGE = '#dlg-mat:has(.dm-grid)', FLAT = '#dlg-asg';
  var FOOT = '.acts,.cf-acts,.sw-foot,.lmt-foot,.att-foot,.gr-act,.cf-foot';
  var CLOSE = '[data-close],[data-close-card],[data-close-loan],[data-gm-close],[data-res-close],#tg-cancel,#class-cancel,#pl-cancel,#btn-cancel,#tg-close,#ph-cancel,#cf-cancel,#sw-later,.lmt-close,.att-close,.mp-x,.m-pop-ok,.cf-no,.cf-ok';
  var XI = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var ALL = BOX.map(function (b) { return b[0]; }).join(',');
  var N = ':not(#_):not(#_)', D = '.dw' + N;

  var ARROW = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%235B626E%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")';

  var css = '.dw-bg:not(#_):not([hidden]){background:rgba(22,24,29,.42)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}#class-fee-dlg::backdrop{background:rgba(22,24,29,.42)}' +
    D + '{--dp:24px;box-sizing:border-box;max-width:none!important;border:0!important;border-radius:10px!important;background:#fff!important;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 6px rgba(22,24,29,.08),0 24px 64px rgba(22,24,29,.22)!important;padding:0 var(--dp)!important}' +
    D + ':not(.dw-hasf){padding-bottom:20px!important}' + D + '.dw-flat{padding:0!important}' +
    D + '.dw-S{width:min(420px,100%)!important}' + D + '.dw-M{width:min(560px,100%)!important}' + D + '.dw-L{width:min(1000px,100%)!important}' +
    /* đầu */
    D + ' .dw-h{position:sticky;top:0;z-index:20;flex:none;display:flex!important;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;min-height:50px;margin:0 calc(-1*var(--dp)) 18px!important;padding:6px 8px 6px var(--dp)!important;border:0!important;border-radius:0!important;background:#16181D!important;color:#fff!important}' +
    D + '.dw-flat>.dw-h{margin:0!important}' +
    D + ' .dw-h :is(h1,h2,h3,b,.gm-title,.mp-h){flex:1 1 auto;min-width:0;margin:0!important;padding:0!important;background:none!important;color:#fff!important;font-size:16px!important;font-weight:600!important;line-height:1.35!important;text-align:left!important;overflow-wrap:anywhere}' +
    D + ' .dw-h h3>svg,' + D + ' .dw-h h3>i,' + D + ' .dw-h .gm-title>svg,' + D + ' .dw-h .gm-title>i{display:none!important}' +
    D + ' .dw-h p{margin:0!important;color:#B4B9C3!important;font-size:13px!important}' + D + ' .dw-h>div{flex:1 1 auto;min-width:0}' +
    D + ' .dw-x{flex:none;display:inline-flex!important;align-items:center;justify-content:center;width:40px!important;height:38px!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:9999px!important;background:transparent!important;box-shadow:none!important;color:#B4B9C3!important;cursor:pointer}' +
    D + ' .dw-x svg{width:18px!important;height:18px!important}@media(hover:hover){' + D + ' .dw-x:hover{background:#2B2F37!important;color:#fff!important}}' + D + ' .dw-x:focus-visible{outline:2px solid #E5C16B!important;outline-offset:-2px}' +
    D + ' #loan-back{margin:0 0 0 -14px;color:#fff}' +
    /* chân */
    D + ' .dw-f{position:sticky;bottom:0;z-index:15;flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:6px;box-sizing:border-box;margin:8px calc(-1*var(--dp)) 0!important;padding:12px var(--dp) 18px!important;border:0!important;background:#fff!important}' +
    D + '.dw-flat .dw-f{position:static;margin:0!important}' +
    D + ' .dw-f.dw-none{display:none!important}' + D + ':has(.dw-f.dw-none){padding-bottom:20px!important}' +
    D + ' .dw-f>.sp,' + D + ' .dw-f:not(:has(button:not([hidden]))):not(:has(.sum)){display:none}' + D + ':has(.dw-f):not(:has(.dw-f button:not([hidden]),.dw-f .sum)){padding-bottom:20px!important}' +
    D + ' .dw-f button{order:1;margin:0!important;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px!important;height:auto!important;width:auto!important;padding:0 16px!important;border:0!important;border-radius:9999px!important;background:transparent!important;box-shadow:none!important;color:#3B414C!important;font-size:15px!important;font-weight:600!important;white-space:nowrap}' +
    D + ' .dw-f button[hidden]{display:none!important}@media(hover:hover){' + D + ' .dw-f button:hover{background:#F3F2EF!important}}' +
    D + ' .dw-f .dw-del{order:0;color:#BE123C!important}' + D + ' .dw-f>.dw-lead:is(.dw-del,.dw-alt){margin-left:-16px!important}' +
    D + ' .dw-f .dw-no{order:8;margin-left:auto!important}' + D + ' .dw-f .dw-ok{order:9;padding:0 24px!important;background:#16181D!important;color:#fff!important}' + D + ' .dw-f .dw-ok:hover{background:#2B2F37!important}' +
    D + ' .dw-f:not(:has(.dw-no:not([hidden]))) .dw-ok{margin-left:auto!important}' +
    D + ' .dw-f .dw-ok.danger{background:#BE123C!important}' + D + ' .dw-f button:disabled{opacity:.5}' +
    D + ' .dw-f [role=alert]{order:-1;flex:1 0 100%;min-height:0!important;margin:0 0 4px!important;color:#BE123C;font-size:14px;text-align:left}' + D + ' .dw-f [role=alert]:empty{display:none}' +
    D + ' .dw-f svg{display:none}' + D + ' .dw-f .icon-btn svg{display:block}' +
    '#dlg-asg' + N + ' .dlg-foot{padding:0;border:0}' + D + '>.gm-body,' + D + '>.mbd{padding:18px var(--dp) 20px}' + D + ' #date-row{align-items:center}' + D + ' #date-row .fc{margin-top:0}' + D + '>.gm-body .dw-f{margin:4px calc(-1*var(--dp)) -20px!important}' +
    /* tên ô nằm trong ô nhập */
    '.fc{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}.fc[hidden],.fc.hidden,.fc:has(>.field[hidden]),#dlg-asg.blk-nodue .fc:has(#da-due){display:none}' +
    D + ' .fc{flex-flow:row wrap;align-items:center;justify-content:flex-start;gap:0 8px;box-sizing:border-box;min-width:0;min-height:46px;margin:10px 0 0;padding:0 14px;border:0;border-radius:6px;background:#F3F2EF;cursor:text}' +
    D + ' .fc:focus-within{box-shadow:inset 0 0 0 1.5px #16181D}' +
    D + ' .fc>:is(label,.fc-l){flex:0 1 auto;display:block;max-width:100%;margin:0!important;padding:0!important;color:#5B626E!important;font-size:14px!important;font-weight:500!important;line-height:1.4;white-space:normal;text-align:left}' + D + ' .fc>:is(label,.fc-l)::after{content:":"}' +
    D + ' .fc :is(.field,input,select,textarea):not([type=checkbox]){flex:1 1 40px;width:auto!important;min-width:0!important;min-height:44px!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background-color:transparent!important;box-shadow:none!important;outline:0!important;color:#1B1D22!important;font-size:16px!important;font-weight:500!important}' +
    D + ' select.field{-webkit-appearance:none!important;appearance:none!important;background-image:'+ARROW+'!important;background-repeat:no-repeat!important;background-size:16px!important;background-position:right 10px center!important;padding-right:32px!important;text-overflow:ellipsis}' + D + ' .fc select.field{padding-right:22px!important;background-position:right center!important}' +
    D + ' .fc .money-in{flex:1 1 110px;min-width:0}' + D + ' .fc .money-in .field{width:100%!important}' +
    D + ' .fc:has(textarea){align-items:flex-start;padding:10px 14px}' + D + ' .fc.fc.fc textarea{flex:1 0 100%;min-height:72px!important;padding:4px 0 0!important;line-height:1.5}' +
    D + ' .fc:has([type=file]){padding:8px 14px}' + D + ' .fc.fc.fc [type=file]{flex:1 0 100%;min-height:36px!important;padding-top:4px!important;font-size:14px!important}' +
    D + ' .fc ::placeholder{color:#8A909C;font-weight:400}' + D + ' .fc:has(:disabled){opacity:.6}' +
    D + ' :is(.row2,.card-cells,.grid,.gr-grid)>.fc,' + D + ' :is(.row2,.card-cells,.grid,.gr-grid)>div>.fc:first-child{margin-top:0}' + D + '>.dw-h>:is(h1,h2,h3,b,strong,span,div,p):first-child{display:block!important;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + D + ' .row2{gap:10px;margin-top:10px}' + D + ' .row2>*{min-width:0}' + D + ' .att-btn{white-space:nowrap}' + D + '>.dlg-body{padding:14px var(--dp) 12px}' +
    /* ô nhập đứng một mình (ô tìm kiếm) cùng nền với ô có tên */
    D + ' .field:not(.fc *){min-height:46px;border-color:transparent!important;border-radius:6px!important;background-color:#F3F2EF!important;font-weight:500}' + D + ' .field:not(.fc *):focus{box-shadow:inset 0 0 0 1.5px #16181D!important;outline:0!important}' +
    D + ' .card-cells .fc{margin-top:0}' + D + ' .gr-f.fc{display:flex}' + D + ':is(.dw-flat,.att-card,.lmt-card){overflow:hidden!important}' + D + ' .cf-msg{padding:4px 0 6px;font-size:15px!important;line-height:1.6!important}' +
    /* từ vựng, từ điển */
    '.vm' + N + '{padding:0 20px 20px;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 24px 64px rgba(22,24,29,.22)}.vm' + N + ' .vm-x{top:6px;right:8px;z-index:21;width:40px;height:38px;background:transparent;color:#B4B9C3}' +
    '.vm' + N + ' .vm-hd,.vm' + N + ':not(:has(.vm-hd))::before{box-sizing:border-box;min-height:50px;display:flex;align-items:center;padding:6px 56px 6px 20px;background:#16181D;color:#fff}' +
    '.vm' + N + ':not(:has(.vm-hd))::before{content:"Từ vựng";position:sticky;top:0;z-index:20;margin:0 -20px 16px;font-size:16px;font-weight:600}' +
    '.vm' + N + ' .vm-hd>*{color:#fff;font-size:16px;font-weight:600;padding:0}.vm' + N + '.form,.vm' + N + ':has(.vm-hd){padding:0;display:flex;flex-direction:column;overflow:hidden}.vm' + N + ' .vm-head{padding-right:0}' +
    '.vm' + N + ' .vm-sc{padding-top:18px}.vm' + N + ' .vm-hd~.td-ed:not(.td-ed-form){padding:18px 20px 20px;overflow-y:auto}.vm' + N + ' .vm-hd~.td-err{padding:18px 20px}.vm' + N + ' .vm-ft{border-top:0}' +
    '.vm' + N + ' :is(.vm-ft,.vm-hd~.td-ed) :is(.td-acts,.vnb-pa) button:not(.pri){border-color:transparent;background:transparent;box-shadow:none}' +
    '.vm' + N + ' .fc{margin-top:0}' +
    '@media(max-width:640px){' + D + '{--dp:18px}' + D + ' .fc{padding-left:12px;padding-right:12px}' + D + ' #date-row{flex-wrap:wrap}' + D + ' #date-row #date-cell{order:9;flex:1 0 100%}' + D + ' #date-row #date-cell label{display:block!important}' + D + ' #date-row #term-cell{flex:1 1 130px}}' +
    '@media(max-width:640px){.dw-bg:not(#_):not([hidden]){padding-left:12px!important;padding-right:12px!important}}' +
    'html[data-mode="dark"] .dw-bg:not(#_):not([hidden]),html[data-mode="dark"] .vm-back{background:rgba(255,255,255,.6)!important}' +
    'html[data-mode="dark"] ' + D + ' .dw-h,html[data-mode="dark"] .vm .vm-hd,html[data-mode="dark"] .vm:not(:has(.vm-hd))::before{filter:' + EX + '}html[data-mode="dark"] .vm' + N + ' .vm-x{color:#2B2822}html[data-mode="dark"] :is(.dw,.vm)' + N + '{box-shadow:0 0 0 1px rgba(22,24,29,.16)!important}';
  var st = document.createElement('style'); st.id = 'lms-dlg-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
  css = css.split(D).join('.vm' + N);
  /* ô nhập trong cửa sổ từ vựng dùng cùng kiểu */
  var fcv = css.match(/\.vm:not\(#_\):not\(#_\) \.fc[^{}]*\{[^}]*\}/g); if (fcv) st.textContent += fcv.join('');

  function own(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  /* Gộp tên ô vào ô nhập */
  function cells(root) {
    own(root, 'label').forEach(function (l) {
      if (l.closest('.fc,.pill-cell,#term-cell,#date-cell')) return;
      var id = l.htmlFor && l.getAttribute('for'), f;
      if (id) {
        var n = l.nextElementSibling; if (!n || l.style.position === 'absolute') return;
        f = n.id === id ? n : n.classList.contains('money-in') ? n.querySelector('input') : null;
        if (!f || f.id !== id || !/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) || /^(checkbox|radio|hidden|color)$/.test(f.type)) return;
        var w = document.createElement('div'); w.className = 'fc';
        ['rs-hide', 'sgl'].forEach(function (c) { if (f.classList.contains(c)) w.classList.add(c); });
        l.parentNode.insertBefore(w, l); w.appendChild(l); w.appendChild(n);
        w.addEventListener('click', function (e) { if (e.target === w) f.focus(); });
        return;
      }
      f = l.querySelector(':scope>:is(input,select,textarea)'); if (!f || /^(checkbox|radio|hidden|color|file)$/.test(f.type)) return;
      var t = l.firstChild; if (!t) return;
      if (t.nodeType === 3 && t.nodeValue.trim()) { var s = document.createElement('span'); s.className = 'fc-l'; s.textContent = t.nodeValue.trim(); l.replaceChild(s, t); }
      else if (t.nodeType === 1 && t.tagName === 'SPAN') t.classList.add('fc-l'); else return;
      l.classList.add('fc');
    });
    own(root, '.pill-cell,#term-cell,#date-cell').forEach(function (p) { p.classList.add('fc'); });
  }
  function foot(f, card) {
    if (!f || f.classList.contains('dw-f')) return;
    var bs = own(f, 'button'); if (!bs.length) return;
    f.classList.add('dw-f'); card.classList.add('dw-hasf');
    var err = f.previousElementSibling; if (err && err.getAttribute('role') === 'alert') f.insertBefore(err, f.firstChild);
    bs.forEach(function (b, i) {
      var t = b.textContent.trim();
      if (/^Đóng$/.test(t)) { b.hidden = true; b.style.display = 'none'; return; }
      b.classList.add(b.matches('.btn-primary,.cf-ok,.sw-primary,.m-pop-ok,[type=submit],#gr-save,#cf-save') ? 'dw-ok' : /^(Hủy|Huỷ|Để sau)$/.test(t) || b.matches('.cf-no:first-child') ? 'dw-no' : /^(Xóa|Xoá|Bỏ khỏi|Ngừng)/.test(t) || b.matches('.btn-danger') ? 'dw-del' : 'dw-alt');
    });
    var lead = f.querySelector('.dw-del') || f.querySelector('.dw-alt'); if (lead) lead.classList.add('dw-lead');
    if (!bs.some(function (b) { return !b.hidden || b.className.indexOf('dw-') > -1; }) && !f.querySelector('.mt-acts,.sum')) f.classList.add('dw-none');
  }
  function dress(card) {
    if (card.classList.contains('dw')) return;
    var b = BOX.filter(function (x) { return card.matches(x[0]); })[0]; if (!b) return;
    var h = card.querySelector(b[1]); if (!h) return;
    var bg = card.parentNode, flat = b[3] || bg.matches(FLAT), size = bg.matches(SMALL) ? 'S' : bg.matches(LARGE) ? 'L' : b[2];
    card.classList.add('dw'); if (flat) card.classList.add('dw-flat'); if (size) card.classList.add('dw-' + size);
    if (bg.id !== 'class-fee-dlg' && !bg.matches('#lms-login,#lms-newpass')) bg.classList.add('dw-bg');
    var head = h;
    if (/^(H1|H2|H3|B)$/.test(h.tagName) || h.matches('.mp-h')) { head = document.createElement('div'); head.appendChild(h); }
    head.classList.add('dw-h'); card.insertBefore(head, card.firstChild);
    var x = head.querySelector('button:not(#loan-back)');
    if (!x && !bg.matches('#lms-login,#lms-newpass')) {
      x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Đóng'); head.appendChild(x);
      x.addEventListener('click', function () { var c = own(card, CLOSE).filter(function (n) { return n !== x; })[0]; if (c) c.click(); });
    }
    if (x) { x.classList.add('dw-x'); x.innerHTML = XI; }
    var fs = own(card, FOOT).filter(function (f) { return f.querySelector(CLOSE + ',[type=submit],#gr-save'); });
    var e = card.querySelector('#btn-save,#tg-save,#ph-save'); if (e) fs.push(e.parentNode);
    if (card.matches('.m-pop-card')) { var w = document.createElement('div'); card.appendChild(w); w.appendChild(card.querySelector('.m-pop-ok')); fs.push(w); }
    fs.forEach(function (f) { foot(f, card); });
    if (card.matches('.mp-box')) card.querySelector('.mp-x').style.display = 'none';
  }
  function scan(n) {
    if (n.nodeType !== 1) return;
    var a = own(n, ALL); if (n.matches(ALL)) a.unshift(n);
    a.forEach(function (c) { dress(c); cells(c); });
    var v = n.closest('.dw,.vm'); if (v) cells(v); else own(n, '.vm').forEach(cells);
  }
  function start() {
    scan(document.body);
    new MutationObserver(function (ms) { ms.forEach(function (m) { for (var i = 0; i < m.addedNodes.length; i++) if (m.addedNodes[i].isConnected) scan(m.addedNodes[i]); }); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
