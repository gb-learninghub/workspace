/* Xem đáp án sau khi nộp ở trang làm bài của đề soạn trong Học liệu (Bảo yêu cầu 28/12/2026). Mặc định đề không hiện đáp án; Bảo bật ở cửa sổ Đăng hoặc Cài đặt.
   live.show: 'now' nộp phần nào xem được phần đó; 'due' chờ hết hạn làm (bài không có hạn thì như 'now').
   Đáp án lấy từ kết quả nộp mà Supabase vốn đã trả cho trang (get_progress, submit_assignment_part), không gọi thêm gì. Nạp ở soan/run.js, trước script của khung. */
window.GBExamAnswers = (function () {
  'use strict';
  let mode = '', due = null, got = {}, btn = null, box = null, css = null;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const CSS = '.xa-b{all:unset;box-sizing:border-box;cursor:pointer;font:700 14px/1.4 "Be Vietnam Pro",-apple-system,sans-serif;color:inherit;white-space:nowrap;padding:6px 0;margin-right:12px;text-decoration:underline;text-decoration-color:#E5C16B;text-decoration-thickness:2px;text-underline-offset:4px}.xa-b:hover{text-decoration-thickness:4px}.xa-b:focus-visible,.xa-x:focus-visible{outline:2px solid #2563eb;outline-offset:2px}'
    + '.xa-o{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(22,24,29,.42);font-family:"Be Vietnam Pro",-apple-system,sans-serif}.xa-w{display:flex;flex-direction:column;width:min(560px,100%);max-height:100%;background:#fff;color:#16181D}.xa-h{flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 20px;height:52px;background:#16181D;color:#fff;font-size:16px;font-weight:700}.xa-x{all:unset;cursor:pointer;width:36px;height:36px;font-size:20px;line-height:36px;text-align:center}'
    + '.xa-l{overflow-y:auto;overscroll-behavior:contain;padding:4px 20px 20px}.xa-p{margin:16px 0 0;padding-bottom:8px;border-bottom:1px solid #6B6F78;font-size:15px;font-weight:700}.xa-r{display:grid;grid-template-columns:44px minmax(0,1fr) minmax(0,1fr);gap:0 12px;padding:10px 0;border-bottom:1px solid #DDD9D0;font-size:15px;line-height:1.45;overflow-wrap:anywhere}.xa-r b{font-weight:700}.xa-r .ok{color:#15803D;font-weight:600}.xa-r .no{color:#B42318;font-weight:600}.xa-r p{grid-column:2/-1;margin:4px 0 0;font-size:14px;color:#5F6B7A}.xa-r.th{padding:12px 0 6px;font-size:13px;color:#5F6B7A}';
  /* chữ hiện trên màn hình của từng lựa chọn: Mock có xáo thì chữ em thấy (o[2]) khác chữ gốc (o[0]) */
  function shown() { const m = {}; ((window.DATA || {}).passages || []).forEach(P => (P.groups || []).forEach(g => (g.items || []).forEach(it => { if (g.kind === 'mcq' && Array.isArray(it[2])) m[it[0]] = Object.fromEntries(it[2].map(o => [o[0], o[2] || o[0]])); }))); return m; }
  const open = () => Object.keys(got).length > 0 && (mode === 'now' || !due || Date.now() > +new Date(due));
  function put() {
    if (!document.body) return; if (!open()) { if (btn) btn.remove(); return; }
    if (!css) { css = el('style', '', CSS); document.head.append(css); } if (!btn) { btn = el('button', 'xa-b', 'Xem đáp án'); btn.type = 'button'; btn.onclick = show; }
    const t = document.querySelector('#hd .tools'); if (t && btn.parentNode !== t) t.prepend(btn);
  }
  function show() {
    const M = shown(), L = el('div', 'xa-l'), w = el('div', 'xa-w'), h = el('div', 'xa-h'), x = el('button', 'xa-x', '×'), th = el('div', 'xa-r th'); shut(); box = el('div', 'xa-o'); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Đáp án'); x.setAttribute('aria-label', 'Đóng'); x.onclick = shut;
    th.append(el('span', '', 'Câu'), el('span', '', 'Em làm'), el('span', '', 'Đáp án')); L.append(th);
    const P = ((window.DATA || {}).passages || (window.DATA || {}).parts || []), rows = Object.values(got).flat().sort((a, b) => num(a) - num(b)); let at = null;
    rows.forEach(it => {
      const n = num(it), p = P.find(z => z.range && n >= z.range[0] && n <= z.range[1]), r = el('div', 'xa-r'), f = v => (M[n] && M[n][v]) || v, right = [].concat(it.answer == null ? '' : it.answer).map(f).join(' / ');
      if (P.length > 1 && p && p !== at) { at = p; L.append(el('div', 'xa-p', p.label || 'Part ' + (p.id || P.indexOf(p) + 1))); }
      r.append(el('b', '', String(n)), el('span', it.correct ? 'ok' : 'no', it.given ? f(it.given) : 'Bỏ trống'), el('b', '', right)); if (!it.correct && it.given && window.GBExamOpen && GBExamOpen.is(n)) { const s = r.children[1], d = GBExamOpen.diff(it.given, it.answer); s.className = ''; s.replaceChildren(GBExamOpen.show(d)); } if (it.explanation) r.append(el('p', '', plain(it.explanation))); L.append(r);
    });
    h.append(el('span', '', 'Đáp án, đúng ' + rows.filter(z => z.correct).length + '/' + rows.length + ' câu'), x); w.append(h, L); box.append(w); box.onclick = e => { if (e.target === box) shut(); }; document.body.append(box); x.focus();
  }
  const num = it => +String(it.id).replace(/\D/g, ''), plain = s => new DOMParser().parseFromString(String(s), 'text/html').body.textContent;
  function shut() { if (box) { box.remove(); box = null; if (btn && btn.isConnected) btn.focus(); } }
  function take(f, j) {
    if (!j) return; if (f === 'student_assignment') due = j.due_at || null;
    (f === 'get_progress' ? (j.parts || []).map(p => [p.part, p.latest && p.latest.items]) : f === 'submit_assignment_part' ? [[j.part, j.items]] : []).forEach(x => { if (Array.isArray(x[1]) && x[1].length) got[x[0]] = x[1]; }); put();
  }
  function start(m) {
    mode = m; const F = window.fetch;
    window.fetch = function (u) { const p = F.apply(this, arguments), k = /rpc\/(student_assignment|get_progress|submit_assignment_part)$/.exec(String(u)); if (k) p.then(r => r.ok ? r.clone().json() : null).then(j => take(k[1], j)).catch(() => { /* mất mạng: khung tự báo */ }); return p; };
    addEventListener('keydown', e => { if (box && e.key === 'Escape') { e.stopPropagation(); shut(); } }, true); setInterval(put, 1000); /* khung vẽ lại đầu trang, tới hạn trong lúc đang mở */
  }
  return { start };
})();
