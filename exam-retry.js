/* Cho làm lại Mock của đề soạn trong Học liệu (Bảo đồng ý 28/12/2026). Mặc định Mock chỉ làm 1 lần; Bảo chọn 2, 3 lần hoặc không giới hạn ở cửa sổ Đăng, Cài đặt (live.tries: '2', '3', '0' là không giới hạn).
   Nộp đủ các phần rồi mới hiện nút Làm lại. Lần làm mới nhớ trong bản nháp ở khóa rt = số lần đã nộp trước đó: phần nào chưa nộp thêm thì trang coi như chưa làm, nên đổi máy vẫn làm tiếp được.
   Điểm tính vẫn là lần đầu (Supabase đánh dấu counts_for_score). Nạp ở soan/run.js, trước exam-answers.js để đang làm lại thì không xem được đáp án cũ. */
window.GBExamRetry = (function () {
  'use strict';
  let max = 0, parts = [1], rt = 0, last = null, done = {}, notes = {}, gone = false, btn = null, box = null, css = null;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const CSS = '.xr-b,.xr-a button{all:unset;box-sizing:border-box;cursor:pointer;font:700 14px/1.4 "Be Vietnam Pro",-apple-system,sans-serif;color:inherit;white-space:nowrap;padding:6px 0;text-decoration:underline;text-decoration-color:#E5C16B;text-decoration-thickness:2px;text-underline-offset:4px}.xr-b{margin-right:12px}.xr-b:hover,.xr-a button:hover{text-decoration-thickness:4px}.xr-b:focus-visible,.xr-a button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}'
    + '.xr-o{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(22,24,29,.42);font-family:"Be Vietnam Pro",-apple-system,sans-serif}.xr-w{width:min(420px,100%);background:#fff;color:#16181D}.xr-h{padding:0 20px;height:52px;line-height:52px;background:#16181D;color:#fff;font-size:16px;font-weight:700}.xr-w p{margin:0;padding:16px 20px 0;font-size:15px;line-height:1.5}.xr-w p.er{color:#B42318}.xr-a{display:flex;justify-content:flex-end;gap:24px;padding:12px 20px 16px}.xr-a button{font-size:15px}';
  const used = () => Math.min(...parts.map(i => done[i] || 0)); /* số lần đã nộp đủ cả bài */
  const can = () => !!last && !gone && !rt && used() > 0 && (!max || used() < max);
  function put() {
    if (!document.body) return; if (!can()) { if (btn) btn.remove(); return; }
    if (!css) { css = el('style', '', CSS); document.head.append(css); } if (!btn) { btn = el('button', 'xr-b', 'Làm lại'); btn.type = 'button'; btn.onclick = ask; }
    const t = document.querySelector('#hd .tools'); if (t && btn.parentNode !== t) t.prepend(btn);
  }
  const shut = () => { if (box) { box.remove(); box = null; if (btn && btn.isConnected) btn.focus(); } };
  function ask() {
    shut(); box = el('div', 'xr-o'); const w = el('div', 'xr-w'), a = el('div', 'xr-a'), er = el('p', 'er'), no = el('button', '', 'Để sau'), ok = el('button', '', 'Làm lại từ đầu'); er.hidden = true; no.type = ok.type = 'button'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Làm lại');
    no.onclick = shut; ok.onclick = async () => { ok.disabled = true; try { await fresh(); location.reload(); } catch (e) { gone = false; ok.disabled = false; er.hidden = false; er.textContent = 'Chưa làm lại được. Kiểm tra mạng rồi thử lại.'; } };
    a.append(no, ok); w.append(el('div', 'xr-h', 'Làm lại bài này?'), el('p', '', 'Câu trả lời cũ được xóa để làm lại từ đầu. Điểm vẫn tính ở lần đầu.' + (max ? ' Còn ' + (max - used()) + ' lần.' : '')), er, a); box.append(w); box.onclick = e => { if (e.target === box) shut(); }; document.body.append(box); no.focus();
  }
  const F = window.fetch;
  /* bản nháp trắng, chỉ giữ ghi chú của em; từ lúc này trang không được lưu đè bản nháp cũ */
  async function fresh() {
    gone = true; const r = await F.call(window, last.url.replace(/get_progress$/, 'save_draft'), { method: 'POST', headers: last.headers, body: JSON.stringify({ ...last.who, p_answers: { rt: used(), notes } }) }); if (!r.ok) throw Error('save');
  }
  function progress(j) {
    const L = j.parts || [], d = j.answers || {}; done = {}; L.forEach(p => { done[p.part] = p.attempts || 1; }); notes = d.notes || {}; rt = 0;
    if (+d.rt > 0 && used() === +d.rt) rt = +d.rt; /* đang làm lại dở: có phần chưa nộp thêm */
    /* các phần đã nộp lại thì trang hiện điểm của lần đó */
    j.parts = L.filter(p => !rt || p.attempts > rt).map(p => p.attempts > 1 && p.latest ? { ...p, first_score: p.latest.score, first_total: p.latest.total } : p); return j;
  }
  const json = (j, r) => new Response(JSON.stringify(j), { status: r ? r.status : 200, headers: { 'Content-Type': 'application/json' } });
  function start(o) {
    max = +o.max || 0; parts = o.parts || [1]; /* mã các phần của bản này */
    window.fetch = function (u, i) {
      const k = (/rpc\/(get_progress|save_draft|submit_assignment_part)$/.exec(String(u)) || [])[1]; if (!k || !i || typeof i.body !== 'string') return F.apply(this, arguments);
      if (k === 'save_draft') { if (gone) return Promise.resolve(json({})); if (rt) { const b = JSON.parse(i.body); b.p_answers = { ...b.p_answers, rt }; i = { ...i, body: JSON.stringify(b) }; } return F.call(this, u, i); }
      const b = JSON.parse(i.body), p = F.call(this, u, i);
      return p.then(async r => {
        if (!r.ok) return r; const j = await r.clone().json();
        if (k === 'get_progress') { last = { url: String(u), headers: i.headers, who: { p_student_code: b.p_student_code, p_assignment_code: b.p_assignment_code } }; const z = progress(j); put(); return json(z, r); }
        done[j.part] = j.attempt_no; if (rt && used() > rt) rt = 0; put(); return r;
      });
    };
    addEventListener('keydown', e => { if (box && e.key === 'Escape') { e.stopPropagation(); shut(); } }, true); setInterval(put, 1000); /* khung vẽ lại đầu trang */
  }
  return { start };
})();
