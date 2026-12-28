/* Dạng kéo thả của đề soạn IELTS Reading (Bảo yêu cầu 28/12/2026): mọi ô kéo và ô thả trong một bài bằng cỡ nhau, thả chữ vào cũng không co giãn.
   Bề rộng lấy theo ô dài nhất trong danh sách (chừa sẵn chỗ cho dấu ×), chiều cao lấy theo ô nhiều dòng nhất. Ô thả đứng cuối dòng thì thẳng một cột.
   Chỉ đo rồi đặt cỡ, không đổi chữ. Nạp ở soan/run.js và exam-preview.js, sửa thì tăng ?v= ở cả hai chỗ (exam-preview.js lấy theo mảng SOAN). */
(function () {
  'use strict';
  const H = ':root:root:root body', CSS = H + ' .gd-b.gd-b{display:grid!important;grid-template-columns:repeat(var(--gd-c),var(--gd-w));grid-auto-rows:1fr;gap:8px;justify-content:start}'
    + H + ' .gd-b.gd-b>.hchip{box-sizing:border-box;width:auto;min-width:0;max-width:none;min-height:44px;align-items:center;margin:0}' + H + ' .gd-b.gd-b.gd-m{display:block!important}' + H + ' .gd-b.gd-b.gd-m>.hchip{display:inline-flex;width:max-content}'
    + H + ' .hslot.gd-s{box-sizing:border-box;width:var(--gd-w);min-width:0;max-width:calc(100% - 8px);min-height:var(--gd-h,44px);flex:0 0 auto}' + H + ' .hslot.gd-s.fill>:is(b,span){font-size:var(--gd-f)!important}' + H + ' :is(.gd-b>.hchip,.hslot.gd-s)>b{flex:none;min-width:var(--gd-l,22px)}' + H + ' .hslot.gd-s.gd-r{display:flex;margin:4px 0;max-width:100%}' + H + ' :is(.hps,.hphone) .hslot.gd-s{width:auto;flex:1 1 0}@media(max-width:700px){' + H + ' .hphone .hslot.gd-s{flex:1 0 100%}}'
    + H + ' .hslot.gd-s>span:not(.muted){min-width:0;overflow-wrap:anywhere}';
  const all = (s, r) => [...(r || document).querySelectorAll(s)], set = (e, k, v) => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); };
  let mo = null, ro = null, due = 0, W0 = '';
  /* chiều cao ô thả khi chứa chữ dài nhất, đo bằng một ô thử đặt cạnh ô thật */
  function tall(slot, chips) {
    const t = slot.cloneNode(false), T = chips.reduce((a, b) => b.textContent.length > a.textContent.length ? b : a), x = document.createElement('button'); t.removeAttribute('style'); t.className = 'hslot gd-s fill' + (slot.classList.contains('gd-r') ? ' gd-r' : '') + (slot.classList.contains('hin') ? ' hin' : ''); set(t, '--gd-h', '0px'); ['--gd-f', '--gd-l'].forEach(k => set(t, k, slot.style.getPropertyValue(k)));
    [...T.children].forEach(c => t.append(c.cloneNode(true))); x.className = 'hx'; x.textContent = '×'; t.append(x); t.style.visibility = 'hidden'; if (slot.parentNode.matches('.htx')) set(t, 'position', 'absolute'); set(t, 'width', slot.offsetWidth + 'px'); if (!slot.parentNode.matches('.htx')) set(t, 'flex', '0 0 auto'); slot.after(t); const h = t.offsetHeight; t.remove(); return h;
  }
  function size() {
    due = 0; if (!document.body) return;
    all('#qs .bank').forEach(B => {
      const chips = all('.hchip', B), box = B.closest('.qi'), w0 = B.style.getPropertyValue('--gd-w'); if (!chips.length || !box || !B.clientWidth) return; B.classList.add('gd-b'); B.style.setProperty('--gd-w', '0px'); const W = B.clientWidth /* đo lúc ô kéo không đẩy khung rộng ra */, F = getComputedStyle(chips[0]).fontSize; B.style.setProperty('--gd-w', w0); B.classList.add('gd-m'); const N = chips.some(c => c.firstElementChild && c.firstElementChild.textContent.length > 2) ? '36px' : '22px'; set(B, '--gd-l', N);
      const w = Math.min(W, Math.max(176, ...chips.map(c => Math.ceil(c.getBoundingClientRect().width))) + 32), c = Math.max(1, Math.floor((W + 8) / (w + 8))); B.classList.remove('gd-m'); set(B, '--gd-w', w + 'px'); set(B, '--gd-c', String(c));
      const own = all('.hslot', box), far = box.querySelector('.hphone') ? all('#passage .hps .hslot') : []; own.concat(far).forEach(s => { s.classList.add('gd-s'); set(s, '--gd-w', w + 'px'); set(s, '--gd-f', F); set(s, '--gd-l', N); s.classList.remove('gd-r'); s.style.marginLeft = ''; });
      /* mọi câu đều kết thúc bằng ô thả: đủ chỗ thì các ô thẳng một cột ngay sau câu, không đủ thì mọi ô cùng nằm hàng dưới, thẳng mép chữ */
      const rows = all('.hrow.tx>.htx', box), end = rows.length && rows.every(r => { const s = all('.hslot', r); return s.length === 1 && !(s[0].nextSibling && s[0].nextSibling.textContent.trim()); });
      if (end) { const pre = rows.map(r => { const g = document.createRange(); g.setStart(r, 0); g.setEndBefore(r.querySelector('.hslot')); const q = [...g.getClientRects()].filter(z => z.width); return q.length && q.every(z => Math.abs(z.top - q[0].top) < 6) ? Math.max(...q.map(z => z.right)) - r.getBoundingClientRect().left : q.length ? 1e4 : 0; }), m = Math.max(...pre), left = Math.min(...rows.map(r => r.clientWidth)) - m - 22, fit = left >= w; rows.forEach((r, i) => { const s = r.querySelector('.hslot'); if (!fit) { s.classList.add('gd-r'); return; } set(s, '--gd-w', w + 'px'); s.style.marginLeft = Math.round(m - pre[i] + 8) + 'px'; }); }
      [own, far].forEach(L => { const v = L.filter(s => s.offsetWidth); if (!v.length) return; const h = Math.max(44, ...(L === far ? v : v.slice(0, 1)).map(s => tall(s, chips)), ...(L === own ? [chips[0].offsetHeight] : [])) + 'px'; L.forEach(s => set(s, '--gd-h', h)); });
    });
    if (mo) mo.takeRecords();
  }
  const soon = () => { if (!due) due = requestAnimationFrame(size); };
  const go = () => {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); mo = new MutationObserver(soon); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-lk-fs', 'data-lk-gap'] });
    ro = new ResizeObserver(() => { const w = all('#qs,#passage').map(e => e.clientWidth).join(); if (w !== W0) { W0 = w; soon(); } }); const see = () => { const L = all('#qs,#passage'); if (!L.length) return setTimeout(see, 200); L.forEach(e => ro.observe(e)); }; see();
    document.addEventListener('input', soon, true); if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon); soon();
  };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
