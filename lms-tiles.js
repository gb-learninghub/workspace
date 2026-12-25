/* Bấm ô tổng quan -> hiện danh sách, thao tác nhanh ngay trong danh sách.
   LMSTile.show(tiêu đề, rows, opt)
   row: { name, sub, val, href, acts: [{ icon | text, title, state, fn(row), close }] }
   opt: { unit, total, reload: () => ({ title, rows, opt }) }  (reload = vẽ lại sau khi thao tác) */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let box, cur = null;
  function build() {
    const st = document.createElement('style');
    st.textContent = `
#lms-tile-dlg{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(22,24,29,.35);animation:lmtFade .18s ease both}
#lms-tile-dlg[hidden]{display:none}
#lms-tile-dlg.out{animation:lmtFadeOut .16s ease both}
#lms-tile-dlg .lmt-card{width:min(560px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:#fff;border:1px solid #E6E4DF;border-radius:10px;padding:22px;animation:lmtPop .22s cubic-bezier(.2,.8,.2,1) both}
#lms-tile-dlg.out .lmt-card{animation:lmtPopOut .16s ease both}
#lms-tile-dlg h2{font-size:1rem;font-weight:800;color:#1B1D22;margin:0 0 10px}
#lms-tile-dlg .lmt-list{overflow:auto;flex:1;min-height:0;--c2:96px;--c3:112px;--c4:0px}
#lms-tile-dlg .lmt-row{display:grid;grid-template-columns:var(--cols,minmax(0,1fr) var(--c2) var(--c3) var(--c4));gap:10px;align-items:center;min-height:48px;padding:6px 4px;border:0;border-top:1px solid #eceef2;border-radius:0;box-shadow:none;background:transparent;font-size:.875rem;color:#1B1D22;text-decoration:none}
#lms-tile-dlg .lmt-list>.lmt-row:first-child{border-top:0}
#lms-tile-dlg .lmt-grp{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:18px 0 4px;padding:8px 12px;border-radius:6px;background:#F6F1E4;color:#1B1D22;font-size:.875rem;font-weight:700}#lms-tile-dlg .lmt-grp small{font-size:.75rem;font-weight:600;color:#8a6414}#lms-tile-dlg .lmt-list>.lmt-grp:first-child{margin-top:0}#lms-tile-dlg .lmt-slot{display:grid;grid-template-columns:64px minmax(0,1fr) 32px;column-gap:12px;align-items:center;padding:8px 4px;border-top:1px solid #eceef2}#lms-tile-dlg .lmt-slot.lmt-in{animation:lmtRow .28s ease both;animation-delay:calc(var(--i,0)*28ms)}#lms-tile-dlg .lmt-slot>.lmt-ld{justify-self:start;padding:4px 8px;border-radius:6px;background:#F3F2EF;color:#475569;font-size:.8125rem;font-weight:600;font-variant-numeric:tabular-nums}#lms-tile-dlg .lmt-cg{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 16px) / 3);gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}#lms-tile-dlg .lmt-cg::-webkit-scrollbar{display:none}#lms-tile-dlg .lmt-cg>.lmt-cls{scroll-snap-align:start}#lms-tile-dlg .lmt-nx{width:32px;height:32px;border:1px solid #E6E4DF;border-radius:9999px;background:#fff;color:#1B1D22;font-size:1.125rem;font-weight:700;line-height:1;cursor:pointer}#lms-tile-dlg .lmt-nx:hover{background:#F3F2EF}#lms-tile-dlg .lmt-act.lmt-cls{display:block;width:auto;max-width:100%;height:auto;min-width:0;box-shadow:none;min-height:36px;padding:6px 10px;border:0;border-radius:6px;background:transparent;font:inherit;font-size:.875rem;font-weight:700;color:#1B1D22;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}#lms-tile-dlg .lmt-act.lmt-cls:hover,#lms-tile-dlg .lmt-act.lmt-cls:focus-visible{background:#F3F2EF}#lms-tile-dlg .lmt-row.lmt-lead{grid-template-columns:52px minmax(0,1fr) auto auto!important;column-gap:16px}#lms-tile-dlg .lmt-slot>.lmt-row:not(.lmt-lead){grid-template-columns:minmax(0,1fr) auto auto!important}#lms-tile-dlg .lmt-slot>.lmt-row:not(.lmt-lead)>.lmt-sub:empty,#lms-tile-dlg .lmt-slot>.lmt-row:not(.lmt-lead)>.lmt-val:empty{display:none}#lms-tile-dlg .lmt-row.lmt-lead>.lmt-sub:empty,#lms-tile-dlg .lmt-row.lmt-lead>.lmt-val:empty{display:none}#lms-tile-dlg .lmt-ld{color:#1B1D22;font-size:.875rem;font-weight:700;font-variant-numeric:tabular-nums}#lms-tile-dlg .lmt-tog{justify-self:start;max-width:100%;padding:4px 10px;margin-left:-10px;border:0;border-radius:6px;background:transparent;font:inherit;font-weight:700;color:#1B1D22;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis}#lms-tile-dlg .lmt-tog:hover,#lms-tile-dlg .lmt-open .lmt-tog{background:#F3F2EF}#lms-tile-dlg .lmt-rev .lmt-acts-cell{visibility:hidden}#lms-tile-dlg .lmt-rev.lmt-open .lmt-acts-cell{visibility:visible}#lms-tile-dlg .lmt-grp+.lmt-slot,#lms-tile-dlg .lmt-grp+.lmt-row{border-top:0}
#lms-tile-dlg .lmt-row.lmt-in{animation:lmtRow .28s ease both;animation-delay:calc(var(--i,0)*28ms)}
#lms-tile-dlg .lmt-row>*{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lms-tile-dlg a.lmt-row{transition:background-color .15s ease}#lms-tile-dlg a.lmt-row:hover,#lms-tile-dlg .lmt-row:hover{background:#F7F6F3}
#lms-tile-dlg .lmt-name{font-weight:700;color:#1B1D22;text-decoration:none}#lms-tile-dlg a.lmt-name:hover{text-decoration:underline}
#lms-tile-dlg .lmt-sub{color:#778597;font-size:.8125rem}
#lms-tile-dlg .lmt-val{font-variant-numeric:tabular-nums;font-weight:700;text-align:right}
#lms-tile-dlg .lmt-acts-cell{display:flex;justify-content:flex-end;gap:6px;overflow:visible}
#lms-tile-dlg .lmt-act{width:36px;height:36px;flex:none;display:inline-flex;align-items:center;justify-content:center;border:1px solid #E6E4DF;border-radius:6px;background:#fff;color:#1B1D22;font-weight:800;cursor:pointer;transition:transform .12s ease,background-color .15s ease,border-color .15s ease}
#lms-tile-dlg .lmt-act:hover{background:#F3F2EF}#lms-tile-dlg .lmt-act:active{transform:scale(.88)}#lms-tile-dlg .lmt-act:disabled{opacity:.5;cursor:default}
#lms-tile-dlg .lmt-act svg{width:16px;height:16px}
#lms-tile-dlg .lmt-act.lmt-ic{border-color:transparent;border-radius:999px;background:transparent;color:#4A4E57}#lms-tile-dlg .lmt-act.lmt-ic:hover,#lms-tile-dlg .lmt-act.lmt-ic:focus-visible{background:#ECEAE4;color:#16181D}
#lms-tile-dlg .lmt-sel{height:36px;padding:0 10px;border:1px solid #E6E4DF;border-radius:6px;background:#fff;color:#1B1D22;font:inherit;font-size:.875rem;font-weight:700;cursor:pointer;appearance:none;-webkit-appearance:none}#lms-tile-dlg .lmt-sel:hover{background-color:#F3F2EF}#lms-tile-dlg .lmt-sel:disabled{opacity:.5}
#lms-tile-dlg .lmt-act[data-st=done]{background:#e7f6ec;border-color:#9bd3ad;color:#1d7a3e}#lms-tile-dlg .lmt-act[data-st=skip]{background:#F3F2EF;color:#6b7686}
#lms-tile-dlg .lmt-act.lmt-busy{animation:lmtPulse .7s ease infinite}
#lms-tile-dlg .lmt-total{font-weight:800;border-top:1px solid #d5d9e0!important}
#lms-tile-dlg .lmt-empty{padding:18px 4px;text-align:center;color:#8692a1;font-size:.875rem}
#lms-tile-dlg .lmt-foot{margin-top:16px;display:flex;gap:8px}#lms-tile-dlg .lmt-backb{min-height:44px;padding:0 18px;border:0;border-radius:6px;background:#F3F2EF;color:#1B1D22;font-weight:700;cursor:pointer}#lms-tile-dlg .lmt-backb[hidden]{display:none}#lms-tile-dlg .lmt-row[data-go]{cursor:pointer}
#lms-tile-dlg .lmt-act[data-st=present]{background:#e7f6ec;border-color:#9bd3ad;color:#1d7a3e}#lms-tile-dlg .lmt-act[data-st=late]{background:#fdf3dc;border-color:#e6c46f;color:#8a6410}#lms-tile-dlg .lmt-act[data-st=absent]{background:#fde8e6;border-color:#eba39d;color:#b42318}
#lms-tile-dlg .lmt-close{min-height:44px;padding:0 18px;border:0;border-radius:6px;background:#F3F2EF;color:#1B1D22;font-weight:700;cursor:pointer;transition:transform .12s ease}#lms-tile-dlg .lmt-close:active{transform:scale(.96)}
[data-tile-list]{cursor:pointer;transition:transform .15s ease,background-color .15s ease}[data-tile-list]:hover{transform:translateY(-1px)}[data-tile-list]:active{transform:scale(.97)}
@media(max-width:520px){#lms-tile-dlg .lmt-list{--c2:64px;--c3:84px}#lms-tile-dlg .lmt-card{padding:16px;border-radius:10px}#lms-tile-dlg .lmt-row:has(.lmt-acts-cell){grid-template-columns:minmax(0,1fr) auto var(--c4);grid-template-rows:auto auto;row-gap:0}#lms-tile-dlg .lmt-row:has(.lmt-acts-cell)>:nth-child(1){grid-column:1/3;grid-row:1}#lms-tile-dlg .lmt-row:has(.lmt-acts-cell)>:nth-child(2){grid-column:1;grid-row:2}#lms-tile-dlg .lmt-row:has(.lmt-acts-cell)>:nth-child(3){grid-column:2;grid-row:2}#lms-tile-dlg .lmt-row:has(.lmt-acts-cell)>.lmt-acts-cell{grid-column:3;grid-row:1/3}}
@keyframes lmtFade{from{opacity:0}to{opacity:1}}@keyframes lmtFadeOut{to{opacity:0}}
@keyframes lmtPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}@keyframes lmtPopOut{to{opacity:0;transform:translateY(8px) scale(.97)}}
@keyframes lmtRow{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes lmtPulse{50%{opacity:.45}}
@media(prefers-reduced-motion:reduce){#lms-tile-dlg,#lms-tile-dlg *{animation:none!important;transition:none!important}}`;
    document.head.appendChild(st);
    box = document.createElement('div'); box.id = 'lms-tile-dlg'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div class="lmt-card"><h2 id="lmt-title"></h2><div class="lmt-list" id="lmt-list"></div><div class="lmt-foot"><button type="button" class="lmt-backb" hidden>Quay lại</button><button type="button" class="lmt-close">Đóng</button></div></div>';
    document.body.appendChild(box);
    box.addEventListener('change', async e => { const s = e.target.closest('.lmt-sel'); if (!s || !cur) return; const r = cur.rows[+s.dataset.r], a = r && (r.acts || [])[+s.dataset.a]; if (!a) return; s.disabled = true; try { await a.fn(r, s.value); } catch (er) { console.error(er); } const re = cur.opt && cur.opt.reload; if (re) { const n = re(); if (n) return paint(n.title, n.rows, Object.assign({ reload: re }, n.opt), false); } s.disabled = false; });
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lmt-close')) hide(); if (e.target.closest('.lmt-backb')) { if (cur && cur.opt && cur.opt.back) cur.opt.back(); return; } const nx = e.target.closest('.lmt-nx'); if (nx) { const cg = nx.parentNode.querySelector('.lmt-cg'); if (cg.scrollLeft + cg.clientWidth >= cg.scrollWidth - 4) cg.scrollTo({ left: 0, behavior: 'smooth' }); else cg.scrollBy({ left: (cg.clientWidth + 8) / 3, behavior: 'smooth' }); return; } const b = e.target.closest('.lmt-act'); if (b) { run(b); return; } const tg = e.target.closest('.lmt-tog'); if (tg) { const rw0 = tg.closest('.lmt-row'), was = rw0.classList.contains('lmt-open'); box.querySelectorAll('.lmt-row.lmt-open').forEach(x => x.classList.remove('lmt-open')); if (!was) rw0.classList.add('lmt-open'); return; } const rw = e.target.closest('.lmt-row[data-go]'); if (rw && !e.target.closest('a,.lmt-sel') && cur) { const rr = cur.rows[+rw.dataset.i]; if (rr && rr.go) rr.go(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) hide(); });
  }
  let popped = false; const tileBack = () => { popped = true; hide(); };
  function hide() { if (!box || box.hidden) return; if (!popped && window.LMS && LMS.popBack) LMS.popBack(tileBack); popped = false; box.classList.add('out'); setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, 150); }
  function paint(title, rows, opt, animate) {
    cur = { title, rows, opt };
    const bb = box.querySelector('.lmt-backb'); if (bb) bb.hidden = !opt.back;
    document.getElementById('lmt-title').textContent = title;
    const list = document.getElementById('lmt-list'), widthOf = r => (r.acts || []).reduce((n, a, i) => n + (a.options ? (a.w || 96) : 44) + (i ? 6 : 0), 0), maxW = rows.reduce((n, r) => Math.max(n, widthOf(r)), 0), maxActs = maxW ? 1 : 0;
    if (opt.cols) list.style.setProperty('--cols', opt.cols); else list.style.removeProperty('--cols');
    list.style.setProperty('--c4', maxW + 'px');
    const scroll = list.scrollTop;
    const row = (r, i) => {
      if (r.head) return `<div class="lmt-grp"><span>${esc(r.head)}</span>${r.headR ? `<small>${esc(r.headR)}</small>` : ''}</div>`;
      const nm = r.reveal ? `<button type="button" class="lmt-name lmt-tog">${esc(r.name)}</button>` : r.href ? `<a class="lmt-name" href="${esc(r.href)}">${esc(r.name)}</a>` : `<b class="lmt-name">${esc(r.name)}</b>`;
      const acts = maxActs ? `<span class="lmt-acts-cell">${(r.acts || []).map((a, k) => a.options ? `<select class="lmt-sel" data-r="${i}" data-a="${k}" title="${esc(a.title || '')}" aria-label="${esc(a.title || '')}" style="width:${a.w || 96}px">${a.options.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(a.value) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>` : `<button type="button" class="lmt-act${a.icon ? ' lmt-ic' : ''}" data-r="${i}" data-a="${k}"${a.state != null ? ` data-st="${esc(a.state)}"` : ''} title="${esc(a.title || '')}" aria-label="${esc(a.title || '')}">${a.icon ? `<i data-lucide="${esc(a.icon)}"></i>` : esc(a.text || '')}</button>`).join('')}</span>` : '';
      return `<div class="lmt-row${animate ? ' lmt-in' : ''}${r.lead != null ? ' lmt-lead' : ''}${r.reveal ? ' lmt-rev' : ''}" style="--i:${Math.min(i, 14)}" data-i="${i}"${r.go ? ' data-go' : ''}>${r.lead != null ? `<span class="lmt-ld">${esc(r.lead)}</span>` : ''}${nm}<small class="lmt-sub">${esc(r.sub || '')}</small>${r.sub2 != null ? `<small class="lmt-sub">${esc(r.sub2)}</small>` : ''}<span class="lmt-val">${esc(r.val || '')}</span>${acts}</div>`;
    };
    let h = '';
    for (let i = 0; i < rows.length; i++) { const r = rows[i]; if (r.slot) { let j = i; const g = []; while (j < rows.length && rows[j].slot === r.slot) { g.push(`<button type="button" class="lmt-act lmt-cls" data-r="${j}" data-a="0" title="${esc(((rows[j].acts || [])[0] || {}).title || '')}">${esc(rows[j].name)}</button>`); j++; } h += `<div class="lmt-slot${animate ? ' lmt-in' : ''}" style="--i:${Math.min(i, 14)}"><span class="lmt-ld">${esc(r.lead || '')}</span><div class="lmt-cg">${g.join('')}</div>${g.length > 3 ? '<button type="button" class="lmt-nx" aria-label="Xem thêm lớp">›</button>' : ''}</div>`; i = j - 1; } else h += row(r, i); }
    if (!rows.length) h = '<div class="lmt-empty">Chưa có mục nào.</div>';
    if (rows.length && opt.total != null) h += `<div class="lmt-row lmt-total"><b>Tổng · ${rows.length} ${esc(opt.unit || 'mục')}</b><small></small><span class="lmt-val">${esc(opt.total)}</span>${maxActs ? '<span></span>' : ''}</div>`;
    list.innerHTML = h; list.scrollTop = scroll;
    if (window.lucide) lucide.createIcons();
  }
  async function run(b) {
    if (!cur || b.disabled) return;
    const r = cur.rows[+b.dataset.r], a = r && (r.acts || [])[+b.dataset.a]; if (!a) return;
    if (a.close) { hide(); try { await a.fn(r); } catch (e) { console.error(e); } return; }
    b.disabled = true; b.classList.add('lmt-busy');
    try { await a.fn(r); } catch (e) { console.error(e); }
    const re = cur.opt && cur.opt.reload;
    if (re) { const n = re(); if (n) return paint(n.title, n.rows, Object.assign({ reload: re }, n.opt), false); }
    b.disabled = false; b.classList.remove('lmt-busy');
  }
  window.LMSTile = {
    /* Bấm ô số ở dải đầu trang để lọc danh sách bên dưới. map: { id của số: khóa lọc }, khóa '' là ô Tổng (bỏ lọc).
       get() trả khóa đang lọc, set(khóa) đổi khóa rồi vẽ lại; bấm lại ô đang chọn là bỏ lọc. Trang gọi LMSTile.mark() mỗi lần vẽ. */
    filter(map, get, set) {
      const tiles = Object.keys(map).map(id => { const n = document.getElementById(id); return [n && n.closest('.stat-tile'), map[id]]; }).filter(x => x[0]);
      window.LMSTile.mark = () => tiles.forEach(([t, k]) => t.setAttribute('aria-pressed', String(!!k && get() === k)));
      tiles.forEach(([t, k]) => {
        t.setAttribute('data-tile-pick', k); t.setAttribute('role', 'button'); t.tabIndex = 0;
        const go = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); set(get() === k ? '' : k); window.LMSTile.mark(); };
        t.addEventListener('click', go); t.addEventListener('keydown', go);
      });
      window.LMSTile.mark();
    },
    mark() {},
    show(title, rows, opt) {
      if (!box) build();
      opt = opt || {};
      if (box.hidden) { if (window.LMS && LMS.pushBack) LMS.pushBack(tileBack); box.classList.remove('out'); box.hidden = false; box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; }
      paint(title, rows, opt, true);
    },
    bind(map) {
      Object.keys(map).forEach(id => {
        const n = document.getElementById(id), t = n && (n.closest('.stat-tile') || n.parentElement); if (!t) return;
        t.setAttribute('data-tile-list', id); t.setAttribute('role', 'button'); t.tabIndex = 0;
        const go = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); const r = map[id](); if (r) window.LMSTile.show(r.title, r.rows, Object.assign({ reload: map[id] }, r.opt)); };
        t.addEventListener('click', go); t.addEventListener('keydown', go);
      });
    }
  };
})();
