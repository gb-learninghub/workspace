/* Vị trí các nút trong trang làm bài của đề soạn trong Học liệu: kéo thả ở chế độ Sửa (exam-preview.js), áp lại lúc mở trang.
   Mỗi hàng nút giữ thứ tự riêng, ghi bằng thuộc tính CSS order nên trang bài vẽ lại cũng không mất: tools (nút trên thanh đầu trang), hd (các cụm của thanh đầu trang, chỉ màn hình rộng),
   mv (Passage, Questions trên điện thoại), fl (câu trước, câu sau ở Listening), npt (thẻ dọc mép phải, chỉ lên xuống).
   Lưu: app_settings khoá exam_btn_pos = { phone | pc: { mock | practice | inclass: { tools: [tên nút], hd, mv, fl, npt: 0..1 } } }, chung cho mọi đề. Nút nào đề không có thì bỏ qua. */
window.GBExamPos = (() => {
  'use strict';
  const ROWS = { tools: '#hd .tools', mv: '#hd .mv', fl: '#ft .fl', hd: '#hd' }, VERS = ['mock', 'practice', 'inclass'];
  function norm(p) {
    const r = {}; ['phone', 'pc'].forEach(d => VERS.forEach(v => {
      const z = p && p[d] && p[d][v]; if (!z) return; const o = {};
      Object.keys(ROWS).forEach(k => { if (Array.isArray(z[k])) o[k] = [...new Set(z[k].filter(x => typeof x === 'string' && x.length < 60))].slice(0, 40); });
      if (z.npt >= 0 && z.npt <= 1) o.npt = z.npt; if (Object.keys(o).length) (r[d] = r[d] || {})[v] = o;
    })); return r;
  }
  /* thêm vào a những tên chỉ có ở b, mỗi tên đứng sau đúng tên đứng trước nó trong b */
  const weave = (a, b) => { const r = [...a]; b.forEach((k, i) => { if (!r.includes(k)) r.splice(i ? r.indexOf(b[i - 1]) + 1 : 0, 0, k); }); return r; };
  const dev = () => innerWidth <= 700 ? 'phone' : 'pc', $ = s => document.querySelector(s);
  const name = e => e.id || e.dataset.v || e.title || [...e.classList].find(c => c !== 'on' && c !== 'two') || e.tagName.toLowerCase();
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  let P = {}, O = {}, ready = false, drag = null, mute = false;
  const mine = () => (P[dev()] || {})[O.ver] || {};
  const kids = box => [...box.children].filter(e => e.tagName !== 'STYLE' && e.tagName !== 'SCRIPT');
  /* thứ tự gốc của trang, nhớ trước khi áp */
  const base = box => { const L = kids(box); L.forEach(e => { if (e._o == null) e._o = +getComputedStyle(e).order || 0; }); return L.map((e, i) => [e, i]).sort((a, b) => a[0]._o - b[0]._o || a[1] - b[1]).map(x => x[0]); };
  const line = (row, box) => { const L = base(box), s = mine()[row]; if (!s) return L; const T = L.map(name), W = weave(s.filter(k => T.includes(k)), T); return L.sort((a, b) => W.indexOf(name(a)) - W.indexOf(name(b))); };
  const lay = (L, on) => L.forEach((e, i) => { const v = on ? String(i + 1) : ''; if (e.style.order !== v) e.style.order = v; });
  function apply() {
    if (drag) return; Object.keys(ROWS).forEach(k => { const b = $(ROWS[k]); if (b && !(k === 'hd' && dev() === 'phone')) lay(line(k, b), !!mine()[k]); else if (b) lay(base(b), false); });
    const n = $('#npt'), y = mine().npt; if (n) { n.style.top = y == null ? '' : 'calc(' + y + ' * (100% - ' + n.offsetHeight + 'px))'; n.style.bottom = y == null ? '' : 'auto'; n.style.transform = y == null ? '' : 'none'; }
  }
  /* bấm trúng cái gì thì kéo cái đó: nút trong hàng nút, không thì cả cụm của thanh đầu trang */
  function pick(t) {
    if (!O.edit || !t.closest) return null; const n = t.closest('#npt'); if (n) return { row: 'npt', el: n };
    for (const row of ['tools', 'mv', 'fl', 'hd']) { const b = $(ROWS[row]); if (!b || !b.contains(t) || t === b || (row === 'hd' && dev() === 'phone')) continue; const el = kids(b).find(e => e.contains(t)); if (el && base(b).filter(seen).length > 1) return { row, el, box: b }; }
    return null;
  }
  function send(row, v) { const d = dev(), q = P[d] = P[d] || {}, z = q[O.ver] = q[O.ver] || {}; z[row] = Array.isArray(v) ? weave(v, z[row] || []) : v; O.tell({ pos: { d, v: O.ver, row, val: z[row] } }); }
  function start() {
    ready = true; const mo = new MutationObserver(apply); ['#hd', '#ft'].forEach(s => { const e = $(s); if (e) mo.observe(e, { childList: true, subtree: true }); }); addEventListener('resize', apply);
    edit(O.edit); if (!O.tell) return; /* trang học sinh: không kéo */
    const st = document.createElement('style'); st.textContent = ':is(#hd .tools>*,#hd .mv>*,#hd .tabs,#hd .fr,#ft .fl>button,#npt):is(.pos-ed *){cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none}.pos-drag{position:relative;z-index:50;opacity:.9;cursor:grabbing!important;box-shadow:0 6px 18px rgba(0,0,0,.25);transition:none!important}#npt.pos-drag{position:fixed}'; document.head.append(st);
    addEventListener('pointerdown', e => { mute = false; if (e.button || drag) return; const p = pick(e.target); if (p) drag = { ...p, x: e.clientX, y: e.clientY, id: e.pointerId, on: false }; }, true);
    addEventListener('pointermove', e => {
      const g = drag; if (!g || e.pointerId !== g.id) return;
      if (!g.on) {
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return; g.on = true; g.el.classList.add('pos-drag'); try { g.el.setPointerCapture(g.id); } catch (x) { /* con trỏ đã nhả */ }
        const r = g.el.getBoundingClientRect(); g.dx = g.x - r.left; g.dy = g.y - r.top; if (g.box) { g.L = line(g.row, g.box); g.was = g.L.map(name).join('|'); lay(g.L, true); }
      }
      e.preventDefault();
      if (g.row === 'npt') { const max = innerHeight - g.el.offsetHeight, y = Math.max(0, Math.min(max, e.clientY - g.dy)); g.val = Math.round(y / max * 1000) / 1000; g.el.style.transform = 'none'; g.el.style.bottom = 'auto'; g.el.style.top = y + 'px'; return; }
      g.el.style.transform = ''; const x0 = e.clientX - g.dx, x1 = x0 + g.el.offsetWidth, me = g.L.indexOf(g.el), rest = g.L.filter(z => z !== g.el); /* mép đi trước vượt giữa nút bên cạnh thì đổi chỗ */
      const next = rest.find(z => { if (!seen(z)) return false; const r = z.getBoundingClientRect(); return (g.L.indexOf(z) < me ? x0 : x1) < r.left + r.width / 2; });
      const N = [...rest]; N.splice(next ? rest.indexOf(next) : rest.length, 0, g.el); if (N.some((z, i) => z !== g.L[i])) { g.L = N; lay(N, true); }
      const r = g.el.getBoundingClientRect(); g.el.style.transform = 'translate(' + (e.clientX - g.dx - r.left) + 'px,' + Math.max(-14, Math.min(14, e.clientY - g.dy - r.top)) + 'px)';
    }, true);
    const end = keep => { const g = drag; drag = null; if (!g || !g.on) return; g.el.classList.remove('pos-drag'); g.el.style.transform = ''; mute = true; setTimeout(() => { mute = false; }, 300); if (keep) { if (g.row === 'npt') send('npt', g.val); else if (g.L.map(name).join('|') !== g.was) send(g.row, g.L.map(name)); } apply(); };
    addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) end(true); }, true); addEventListener('pointercancel', () => end(false), true);
    addEventListener('click', e => { if (mute) { mute = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true); addEventListener('dragstart', e => { if (pick(e.target)) e.preventDefault(); }, true);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && drag) { end(false); return; } if (!e.altKey || !/^Arrow/.test(e.key)) return; const g = pick(e.target); if (!g) return;
      const d = /Left|Up/.test(e.key) ? -1 : 1; e.preventDefault(); e.stopImmediatePropagation();
      if (g.row === 'npt') { const max = innerHeight - g.el.offsetHeight; send('npt', Math.max(0, Math.min(1, Math.round((g.el.getBoundingClientRect().top + d * 24) / max * 1000) / 1000))); apply(); return; }
      const L = line(g.row, g.box), V = L.filter(seen), to = V[V.indexOf(g.el) + d]; if (!to) return; const N = L.filter(z => z !== g.el); N.splice(N.indexOf(to) + (d > 0 ? 1 : 0), 0, g.el); send(g.row, N.map(name)); apply(); e.target.focus();
    }, true);
  }
  /* bật, tắt kéo nút: lúc Sửa, và lúc Làm thử khi đang mở Bố cục */
  function edit(v) { O.edit = !!v; document.documentElement.classList.toggle('pos-ed', O.edit); }
  /* o: { ver, edit, tell } */
  function set(p, o) { P = norm(p); if (o) O = o; if (!ready) start(); apply(); }
  return { norm, set, edit, weave };
})();
