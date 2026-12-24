/* Soạn tài liệu trong Học liệu: cửa sổ thả file đề và key; màn hình sửa chữ, đáp án, giải thích, dẫn chứng; tự lưu nháp.
   library.js nạp file này khi mở #soan. Đọc Word: exam-import.js; lưu: exam-store.js.
   Mọi chữ có định dạng đều qua cleanHtml trước khi hiện và trước khi lưu. */
window.GBExamEditor = (() => {
  'use strict';
  const X = window.GBExamImport, clean = X.cleanHtml, plain = X.plain, KEYS = ['A', 'B', 'C', 'D'];
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, x, f) => { const b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; };
  const str = x => typeof x === 'string' ? x : '';
  const TYPES = ['Đề thi', 'Đề cương', 'Bài tập'], pad = n => String(n).padStart(2, '0'), numOf = q => q.no || q.n;
  /* đưa nháp về đúng khuôn, bỏ mọi thẻ lạ */
  const scrub = d => ({ v: 1, format: str(d && d.format), type: TYPES.includes(d && d.type) ? d.type : TYPES[0], ...(d && d.nokey ? { nokey: true } : {}), ...(d && d.ui && typeof d.ui === 'object' ? { ui: { own: !!d.ui.own, set: window.GBExamPhone.norm(d.ui.set) } } : {}), notes: (Array.isArray(d && d.notes) ? d.notes : []).map(str).filter(Boolean), files: { de: str(d && d.files && d.files.de), key: str(d && d.files && d.files.key) }, parts: (Array.isArray(d && d.parts) ? d.parts : []).map(P => ({
    label: str(P.label), kind: str(P.kind), lead: clean(str(P.lead)), title: clean(str(P.title)), mode: /^(cloze|order|read|list)$/.test(P.mode) ? P.mode : 'cloze', ...(P.chk ? { chk: true } : {}), ...(P.img ? { img: true } : {}),
    paras: (P.paras || []).map(p => ({ h: clean(str(p.h)), src: !!p.src })),
    qs: (P.qs || []).map(q => ({ n: +q.n || 0, ...(+q.no ? { no: +q.no } : {}), stem: clean(str(q.stem)), opts: (d.format === 'gs' ? (q.opts || []).slice(0, 4) : KEYS.map((_, i) => (q.opts || [])[i])).map(x => clean(str(x))), key: KEYS.includes(q.key) ? q.key : '', ans: str(q.ans), exp: str(q.exp), ev: str(q.ev), clash: KEYS.includes(q.clash) ? q.clash : '', note: str(q.note), ...(q.img ? { img: true } : {}) })) })) });
  const ERR = { de_empty: () => 'Không thấy câu hỏi nào trong file đề.', key_empty: () => 'Không thấy đáp án nào trong file key.', many: () => 'File này có nhiều đề, tách từng đề ra rồi thả.' };
  const STATE = { saving: 'Đang lưu', saved: 'Đã lưu', offline: 'Chưa lưu, chờ mạng', conflict: 'Đề đã sửa ở máy khác', gone: 'Nháp đã bị xóa ở máy khác' };

  /* o: { client, programs, defaultProgram(), groups(program) -> [[nhãn, thứ tự]] hoặc null (xếp theo Đề NN), nameOf(slot), nextNo(program, group, type), taken(slot), go(id | null | 'new') }
     slot: chỗ của bài trong kho { program, group_label, group_order, part } */
  function mount(root, o) {
    let storage = null; try { storage = window.localStorage; } catch (e) { /* bị chặn: chỉ lưu trên server */ }
    const store = window.GBExamStore.create(o.client, storage);
    let S = null, row = null, now = 'saved', cur = 0, ask = null, askT = 0, pick = null, last = null, seq = 0, pas, qbox, bar, stateEl;
    const err = e => ERR[e.message] ? ERR[e.message]('') : e.message === 'not_found' ? 'Không tìm thấy nháp này.' : LMS.friendlyError(e);
    const changed = () => { store.save(row.id, S); head(); if (view) view.touch(); };
    let view = null; const sharedUi = window.GBExamPreview.shared(o.client);
    /* lms-fit.js thu nhỏ trang khi cửa sổ hẹp: số đo trên màn hình phải chia lại theo tỉ lệ đó */
    const zoom = () => parseFloat(document.documentElement.style.zoom) || 1;
    const fit = () => { if (!root.hidden) document.documentElement.style.setProperty('--sd-top', Math.ceil((root.getBoundingClientRect().top + window.scrollY) / zoom() + 20) + 'px'); };
    let ft; addEventListener('resize', () => { fit(); clearTimeout(ft); ft = setTimeout(fit, 160); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
    addEventListener('pagehide', () => { store.flush(); });

    /* ---- cửa sổ; gone: việc cần làm khi người dùng tự đóng (nút, X, Esc, bấm ra ngoài) ---- */
    function win(title, body, acts, gone) {
      closeWin(); const d = el('div', 'dlg'), w = el('div', 'card'), a = el('div', 'acts'); d.id = 'sd-dlg'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', title);
      a.append(...acts); w.append(el('h2', '', title), body, a); d.append(w); let down = false;
      d.addEventListener('pointerdown', e => { down = e.target === d; }); d.addEventListener('click', e => { if ((down && e.target === d) || e.target.closest('[data-close]')) shut(); });
      const shut = () => { if (!d.isConnected) return; closeWin(); if (gone) gone(); };
      new MutationObserver(() => { if (d.hidden) shut(); }).observe(d, { attributes: true, attributeFilter: ['hidden'] }); /* library.js: Esc ẩn mọi .dlg */
      ['dragover', 'drop'].forEach(t => d.addEventListener(t, e => e.preventDefault())); /* thả trượt ra ngoài ô thì trình duyệt không mở file */
      if (bar) bar.hidden = true; w.tabIndex = -1; w.style.outline = 'none'; document.body.append(d); (w.querySelector('.sd-it,.btn-primary:not(:disabled)') || w).focus(); return d;
    }
    const closeWin = () => { const d = document.getElementById('sd-dlg'); if (d) d.remove(); };
    const closer = t => { const b = btn('btn-soft', t, null); b.dataset.close = ''; return b; };

    /* ---- trạng thái lưu ---- */
    store.onState(s => {
      now = s; if (!stateEl) return;
      state(s);
      if (s === 'conflict' && !document.getElementById('sd-dlg')) askConflict();
    });
    function askConflict() {
      const id = row.id, p = el('p', '', 'Lấy bản máy kia thì mất phần vừa sửa ở máy này. Giữ bản máy này thì mất phần máy kia đã lưu.'); p.style.margin = '0';
      const run = f => async () => { try { await f(); closeWin(); } catch (e) { LMS.toast(err(e)); } };
      win('Đề đã sửa ở máy khác', p, [closer('Để sau'), btn('btn-soft', 'Lấy bản máy kia', run(async () => { S = scrub(await store.takeTheirs(id)); pick = null; cur = Math.min(cur, S.parts.length - 1); draw(); if (view) view.touch(true); })), btn('btn-primary', 'Giữ bản máy này', run(() => store.keepMine(id)))]);
    }

    /* ---- chương trình, loại, chỗ trong kho; only: chỉ cho đổi giữa các chương trình cùng kiểu đề ---- */
    function placer(init, only) {
      const f = el('div', 'sd-f'), sel = el('select'), type = el('select'), grp = el('select'), no = el('input'), cell = (t, x, c) => { const l = el('label', 'sd-fc' + (c || '')); l.append(el('b', '', t), x); return l; };
      const opt = (s, v, t, off) => { const z = el('option', '', t); z.value = v; z.disabled = !!off; s.append(z); };
      o.programs.filter(p => !only || X.FORMATS[p.code] === only).forEach(p => opt(sel, p.code, p.name + (X.FORMATS[p.code] ? '' : ' (Chưa mở)'), !X.FORMATS[p.code])); TYPES.forEach(t => opt(type, t, t));
      no.inputMode = 'numeric'; no.maxLength = 3; const gc = cell('Thuộc:', grp, ' is-grp'), nc = cell('Số:', no, ' is-no'), hand = {};
      const groups = () => { const L = o.groups(sel.value), was = grp.value; gc.hidden = !L; nc.firstChild.textContent = L ? 'Số:' : 'Đề:'; grp.replaceChildren(); (L || []).forEach(g => opt(grp, g[0], g[0])); if (L && L.some(g => g[0] === was)) grp.value = was; };
      const next = () => { if (!hand.no) no.value = o.nextNo(sel.value, gc.hidden ? '' : grp.value, type.value); };
      const at = g => { if (g.program && X.FORMATS[g.program] && !hand.program) sel.value = g.program; groups(); if (g.type && !hand.type) type.value = g.type; if (g.group && !hand.grp && [...grp.options].some(z => z.value === g.group)) grp.value = g.group; hand.no = hand.no || 0; next(); if (g.no && !hand.no) { const was = no.value; no.value = pad(g.no); if (o.taken(slot()) && !g.keep) no.value = was; } };
      const slot = () => { const n = /^\d+$/.test(no.value.trim()) ? parseInt(no.value, 10) : 0, L = o.groups(sel.value), g = L && L.find(x => x[0] === grp.value); if (!n) return null;
        return L ? { program: sel.value, group_label: g[0], group_order: g[1], part: type.value + ' ' + pad(n) } : { program: sel.value, group_label: 'Đề ' + pad(n), group_order: n * 10, part: type.value === TYPES[0] ? '' : type.value }; };
      f.append(cell('Chương trình:', sel, ' is-prog'), cell('Loại:', type), gc, nc); sel.value = init.program; at(init);
      const api = { node: f, slot, type: () => type.value, program: () => sel.value, guess: at, onProgram: null };
      sel.onchange = () => { hand.program = 1; groups(); next(); if (api.onProgram) api.onProgram(); }; type.onchange = () => { hand.type = 1; next(); }; grp.onchange = () => { hand.grp = 1; next(); }; no.oninput = () => { hand.no = 1; };
      return api;
    }
    /* đổi loại, chỗ của nháp đang soạn */
    function relocate() {
      const m = /(\d+)$/.exec(row.part || row.group_label), er = el('p', 'sd-err'), b = el('div', 'sd-new'), pl = placer({ program: row.program, type: S.type, group: row.group_label, no: m ? +m[1] : 0, keep: true }, X.FORMATS[row.program]); er.setAttribute('role', 'alert'); b.append(pl.node, er);
      const ok = btn('btn-primary', 'Lưu', async () => {
        const s = pl.slot(); er.textContent = ''; if (!s) { er.textContent = 'Nhập số đề.'; return; }
        const same = ['program', 'group_label', 'part'].every(k => s[k] === (row[k] || '')); if (!same && o.taken(s)) { er.textContent = o.nameOf(s) + ' đã có, chọn số khác.'; return; }
        ok.disabled = true; try { if (!same) { await store.move(row.id, s); Object.assign(row, s); } S.type = pl.type(); closeWin(); edit(1); store.save(row.id, S); } catch (e) { ok.disabled = false; er.textContent = e.message === 'slot_taken' ? o.nameOf(s) + ' đã có, chọn số khác.' : err(e); }
      });
      win('Đổi loại, chỗ', b, [closer('Hủy'), ok]);
    }

    /* ---- cửa sổ thả file; rep = đang đổi file của nháp row ---- */
    function start(rep) {
      if (!rep) { seq++; pick = null; stateEl = null; S = null; row = null; root.classList.remove('is-edit'); root.replaceChildren(); }
      let F = {}; const drops = [], card = el('div', 'sd-new'), dz = el('div', 'sd-dz'), er = el('p', 'sd-err'); er.setAttribute('role', 'alert');
      const want = o.defaultProgram(), pl = rep ? null : placer({ program: X.FORMATS[want] ? want : Object.keys(X.FORMATS)[0] }), progOf = () => rep ? row.program : pl.program(); if (pl) pl.onProgram = () => sort();
      const read = btn('btn-primary', 'Đọc file', run); read.disabled = true;
      /* một ô cho cả đề và key: một file chung hoặc hai file, thả cùng lúc hay lần lượt; trang tự nhận file nào là gì */
      const d = el('label', 'sd-drop'), i = el('input'), info = el('div', 'sd-got'); i.type = 'file'; i.accept = '.docx'; i.multiple = true; d.append(i, info); dz.append(d);
      const show = () => {
        const line = (k, t) => { const r = el('span', F[k] ? '' : 'no'); r.append(el('b', '', t + ': '), F[k] ? F[k].name : k === 'key' ? 'chưa có, thả thêm hoặc tick đáp án khi soạn' : 'chưa có, thả thêm vào đây'); return r; };
        d.classList.toggle('ok', !!F.de); read.disabled = !F.de;
        info.replaceChildren(...!F.de && !F.key ? [el('b', '', 'File đề và key'), el('small', '', 'Kéo thả hoặc bấm để chọn'), el('small', '', 'Chung một file, hai file, hay chỉ có đề đều được')] : F.de && F.key && F.de.file === F.key.file ? [line('de', 'Đề và key')] : [line('de', 'Đề'), line('key', 'Key')]);
      };
      const set = async list => {
        const raw = [], bad = []; er.textContent = '';
        for (const file of list) { try { raw.push({ file, ps: await X.readDocx(await file.arrayBuffer()) }); } catch (e) { bad.push(file.name + ' không phải file Word (.docx).'); } }
        /* đoán chương trình, loại, chỗ từ tên file và mấy dòng đầu; ô nào Bảo đã tự chọn thì giữ */
        if (pl) { const all = raw.map(x => X.guess(x.file.name, x.ps)), g = {}; ['program', 'type', 'group', 'no'].forEach(k => { const hit = all.find(x => x[k]); if (hit) g[k] = hit[k]; }); const shut = g.program && !X.FORMATS[g.program] && o.programs.find(p => p.code === g.program); if (shut) { er.textContent = 'Đề ' + shut.name + ' chưa soạn được ở đây.'; return; } if (raw.length) pl.guess(g); }
        if (raw.length) drops.push(raw); sort(bad);
      };
      /* xếp mọi file đã thả thành đề, key theo chương trình đang chọn; lần thả sau thay lần trước */
      const sort = (bad = []) => {
        F = {}; er.textContent = ''; const fmt = X.FORMATS[progOf()]; drops.forEach((raw, k) => { const now = k === drops.length - 1 ? bad : [], got = [];
        raw.forEach(({ file, ps }) => { const r = X.split(fmt, ps, file.name); if (r.de || r.key) got.push({ file, r }); else now.push(file.name + ' không có câu hỏi hay đáp án nào đọc được.'); });
        const two = k => got.filter(g => g.r[k] && !(g.r.de && g.r.key)).length > 1;
        if (two('de') || two('key') || got.filter(g => g.r.de && g.r.key).length > 1) now.push(two('key') ? 'Các file này đều là key.' : 'Mỗi lần chỉ thả một đề.');
        /* file chung xếp trước, file riêng thả cùng lúc thì thay phần của nó */
        else got.sort((a, b) => !!(b.r.de && b.r.key) - !!(a.r.de && a.r.key)).forEach(g => ['de', 'key'].forEach(k => { if (g.r[k]) F[k] = { ps: g.r[k], name: g.file.name, file: g.file }; })); });
        er.textContent = bad.join(' '); show();
      };
      i.onchange = async () => { const l = [...i.files]; i.value = ''; await set(l); }; d.ondragover = e => { e.preventDefault(); d.classList.add('ov'); }; d.ondragleave = () => d.classList.remove('ov'); d.ondrop = e => { e.preventDefault(); d.classList.remove('ov'); set([...e.dataTransfer.files]); }; show();
      async function run() {
        er.textContent = ''; const p = progOf(), s = rep ? null : pl.slot(); if (!rep && !s) { er.textContent = 'Nhập số đề.'; return; }
        const used = () => { er.textContent = o.nameOf(s) + ' đã có, chọn số khác.'; };
        if (!rep && o.taken(s)) return used();
        let doc; try { doc = X.parse(X.FORMATS[p], F.de.ps, F.key ? F.key.ps : null); } catch (e) { er.textContent = err(e); return; }
        doc.files = { de: F.de.name, key: F.key ? F.key.name : '' }; doc.type = rep ? S.type : pl.type(); if (rep && S.ui) doc.ui = S.ui; doc = scrub(doc);
        if (rep) { if (!await LMS.confirm('Đổi file sẽ mất mọi chỗ đã sửa trong nháp này.')) return; closeWin(); pick = null; S = doc; cur = 0; edit(); store.save(row.id, S); return; }
        read.disabled = true;
        try { const r = await store.add({ ...s, format: doc.format, doc }); o.go(r.id); }
        catch (e) { read.disabled = false; if (e.message === 'slot_taken') used(); else er.textContent = err(e); }
      }
      card.append(dz, ...(pl ? [pl.node] : []), er);
      win(rep ? 'Đổi file ' + o.nameOf(row) : 'Soạn tài liệu', card, [closer('Hủy'), read], rep ? null : () => o.go(null));
    }

    /* ---- màn hình soạn ---- */
    async function open(id) {
      if (view) { view.close(); view = null; } const my = ++seq; pick = null; stateEl = null; closeWin(); root.classList.remove('is-edit'); root.replaceChildren(el('p', 'kho-empty', 'Đang tải…'));
      let clash = false, r; const see = s => { if (s === 'conflict') clash = true; }; watch = see;
      try { r = await store.open(id); } catch (e) {
        if (my !== seq) return; const t = el('div', 'sd-top'); t.append(btn('btn-soft', '‹ Học liệu', () => o.go(null)), el('p', 'sd-err', err(e))); root.replaceChildren(t); return;
      } finally { watch = null; }
      if (my !== seq) return;
      row = r.row; S = scrub(r.doc); cur = 0; now = clash ? 'conflict' : r.local ? 'saving' : 'saved'; edit(); if (clash) askConflict();
    }
    let watch = null; store.onState(s => { if (watch) watch(s); });
    const state = s => { stateEl.textContent = STATE[s]; stateEl.dataset.s = s; stateEl.classList.toggle('is-bad', s !== 'saved' && s !== 'saving'); stateEl.disabled = s !== 'conflict'; };
    let cnt, rev, tabs, cols;

    /* ---- đổi vị trí: kéo tab để đổi chỗ các phần, kéo số câu để đổi chỗ câu trong phần. Số câu tự đánh lại theo chỗ mới ---- */
    const spread = (qs, k) => { const v = qs.map(q => q[k]).sort((a, b) => a - b); return i => v[i]; };
    /* old -> mới (n, số ghi trong đề): dẫn chứng, chỗ trống trong bài đọc và lời dẫn "from 7 to 12" đi theo */
    function follow(P, mark, shown) {
      const olds = Object.keys(shown).map(Number).sort((a, b) => a - b), a = olds[0], b = olds[olds.length - 1], news = Object.values(shown).sort((x, y) => x - y);
      P.paras.forEach(p => { p.h = p.h.replace(/data-q="(\d+)"/g, (m, d) => 'data-q="' + (mark[d] || d) + '"'); if (P.mode === 'cloze') p.h = p.h.replace(/\((\d+)\)/g, (m, d) => shown[d] ? '(' + shown[d] + ')' : m); });
      if (b > a) P.lead = P.lead.replace(new RegExp('(^|\\D)' + a + '(\\D{1,12})' + b + '(?!\\d)', 'g'), (m, x, y) => x + news[0] + y + news[news.length - 1]);
    }
    function movePart(from, to) {
      const stay = S.parts[cur], at = spread(S.parts.flatMap(P => P.qs), 'n'); S.parts.splice(to, 0, S.parts.splice(from, 1)[0]); let i = 0;
      S.parts.forEach(P => { const mark = {}, shown = {}; P.qs.forEach(q => { const n = at(i++); mark[q.n] = n; if (!q.no) shown[q.n] = n; q.n = n; }); follow(P, mark, shown); });
      if (S.format === 'gs') X.relabel(S.parts); else { const base = P => P.label.replace(/\s+\d+$/, ''), all = {}, k = {}; S.parts.forEach(P => { all[base(P)] = (all[base(P)] || 0) + 1; }); S.parts.forEach(P => { const l = base(P); if (all[l] > 1) P.label = l + ' ' + (k[l] = (k[l] || 0) + 1); }); }
      pick = null; cur = S.parts.indexOf(stay); draw(1); changed(); if (view) { view.part(cur); view.touch(true); }
    }
    function moveQ(from, to) {
      const P = S.parts[cur], n = spread(P.qs, 'n'), no = P.qs.every(q => q.no) ? spread(P.qs, 'no') : null, mark = {}; P.qs.splice(to, 0, P.qs.splice(from, 1)[0]);
      P.qs.forEach((q, i) => { mark[q.n] = n(i); q.n = n(i); if (no) q.no = no(i); }); follow(P, mark, {}); pick = null; draw(1); changed(); if (view) view.touch(true);
      const q = qbox.querySelectorAll('.sd-q')[to]; if (q) { q.scrollIntoView({ block: 'nearest' }); q.classList.add('fl'); }
    }
    /* chuột kéo ngay; cảm ứng: hold thì giữ 0,35 giây rồi kéo (để còn vuốt ngang được); bàn phím: Alt + mũi tên */
    function sortable(box, item, grip, across, hold, move) {
      let d = null; const list = () => [...box.querySelectorAll(item)], tidy = () => box.querySelectorAll('.dr,.bf,.af').forEach(z => z.classList.remove('dr', 'bf', 'af'));
      const place = () => { const L = list(), o = L.filter(z => z !== d.it), at = across ? d.x : d.y; let k = o.findIndex(z => { const r = z.getBoundingClientRect(); return at < (across ? r.left + r.width / 2 : r.top + r.height / 2); }); if (k < 0) k = o.length; tidy(); d.it.classList.add('dr'); d.to = k; if (k !== d.from) { if (o[k]) o[k].classList.add('bf'); else o[o.length - 1].classList.add('af'); } };
      const begin = () => { d.on = true; box.classList.add('drag'); getSelection().removeAllRanges(); d.roll = setInterval(() => { let sc = box; while (sc && !across && sc !== document.documentElement && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; sc = sc || document.documentElement; const r = sc === document.documentElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect(), v = across ? (d.x < r.left + 40 ? -8 : d.x > r.right - 40 ? 8 : 0) : (d.y < r.top + 50 ? -12 : d.y > r.bottom - 50 ? 12 : 0); if (v) { sc[across ? 'scrollLeft' : 'scrollTop'] += v; place(); } }, 16); place(); };
      const end = ok => { if (!d) return; const z = d; clearTimeout(z.t); clearInterval(z.roll); d = null; box.classList.remove('drag'); tidy(); if (!z.on) return; const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); if (ok && z.to !== z.from) move(z.from, z.to); };
      box.addEventListener('pointerdown', e => { const g = e.target.closest(grip), it = g && g.closest(item); if (!it || e.button || list().length < 2) return; end(false); d = { it, from: list().indexOf(it), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; if (d.touch && hold) d.t = setTimeout(begin, 350); });
      addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; d.x = e.clientX; d.y = e.clientY; const far = Math.hypot(d.x - d.x0, d.y - d.y0); if (d.on) { e.preventDefault(); place(); } else if (d.touch && hold) { if (far > 8) end(false); } else if (far > 5) begin(); });
      addEventListener('pointerup', e => { if (d && e.pointerId === d.id) end(true); }); addEventListener('pointercancel', () => end(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && d && d.on) { e.stopPropagation(); end(false); } }, true);
      box.addEventListener('touchmove', e => { if (d && d.on) e.preventDefault(); }, { passive: false }); box.addEventListener('contextmenu', e => { if (d && d.on) e.preventDefault(); });
      box.addEventListener('keydown', e => { const g = e.altKey && e.target.closest(grip), v = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!g || !v) return; const L = list(), i = L.indexOf(g.closest(item)), to = i + v; if (to < 0 || to >= L.length) return; e.preventDefault(); move(i, to); const n = list()[to], f = n && (n.matches(grip) ? n : n.querySelector(grip)); if (f) f.focus(); });
    }
    /* câu đang bấm trong khung thiết bị thì hiện ở khung bên cạnh: đáp án, giải thích, dẫn chứng */
    const mine = () => { const P = S.parts[cur]; if (!P) return; [...qbox.querySelectorAll('.sd-q')].forEach((r, i) => r.classList.toggle('now', P.qs[i] === ask)); };
    function edited(P, q, k) { store.save(row.id, S); if (k === 'para') { const d = pas.scrollTop; syncEv(P); pas.scrollTop = d; } head(); clearTimeout(askT); askT = setTimeout(() => { if (S && !qbox.contains(document.activeElement)) draw(1); }, 250); }
    function edit(keep) {
      const top = el('div', 'sd-top'), name = o.nameOf(row), h = el('h2'), nm = btn('sd-name', name, relocate), box = el('div', 'sd-edit');
      nm.title = 'Đổi loại, chỗ'; h.append(nm); cnt = el('span', 'tag'); stateEl = btn('tag', '', askConflict); stateEl.setAttribute('aria-live', 'polite'); state(now);
      rev = btn('btn-soft sd-warn', '', showIssues);
      const was = view && view.state; if (view) view.close(); ask = null;
      view = window.GBExamPreview.create({ shared: sharedUi, init: was, part: () => cur, onEdit: edited, onAsk: q => { ask = q; mine(); }, onUi: () => store.save(row.id, S), onPanel: v => root.classList.toggle('is-ui', v), doc: () => S, title: () => o.nameOf(row), onPart: i => { cur = i; pick = null; draw(); }, onMode: (d, wide) => { pick = null; root.classList.toggle('is-view', d !== 'edit'); root.classList.toggle('is-wide', wide); root.classList.toggle('is-half', d === 'pad'); if (qbox && qbox.isConnected) draw(1); fit(); } });
      top.append(btn('btn-soft', '‹ Học liệu', () => o.go(null)), h, cnt, stateEl, el('span', 'sp'), rev, btn('btn-soft', 'Đổi file', () => start(true)),
        btn('btn-soft', 'Xóa nháp', async () => { if (!await LMS.confirm('Xóa nháp ' + name + '? Mọi chỗ đã sửa sẽ mất, không lấy lại được.')) return; try { await store.remove(row.id); o.go(null); } catch (e) { LMS.toast(err(e)); } }));
      tabs = el('div', 'kho-sub'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Các phần'); cols = el('div', 'sd-cols'); pas = el('div', 'sd-card sd-pane'); qbox = el('div', 'sd-card sd-pane'); pas.id = 'sd-pas'; qbox.id = 'sd-qs';
      cols.append(pas, qbox); box.append(tabs, cols); const work = el('div', 'sd-work'); work.append(box, view.panel, view.node); root.replaceChildren(top, view.bar, work); root.classList.add('is-edit'); draw(keep); fit();
      sortable(tabs, '[role=tab]', '[role=tab]', true, true, movePart); sortable(qbox, '.sd-q', '.sd-n.mv', false, false, moveQ); if (was && was.dev !== 'edit') view.set(was.dev);
    }
    function ed(cls, h, set, ph) {
      const e = el('div', cls); e.contentEditable = 'true'; e.spellcheck = false; e.innerHTML = clean(h); e.dataset.ph = ph; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', ph);
      e.addEventListener('input', () => { if (!e.textContent.trim() && !e.querySelector('br + *')) e.innerHTML = ''; set(clean(e.innerHTML).replace(/&nbsp;/g, ' ')); changed(); });
      e.addEventListener('paste', v => { v.preventDefault(); document.execCommand('insertText', false, v.clipboardData.getData('text/plain')); });
      e.addEventListener('drop', v => v.preventDefault()); return e;
    }
    function head() {
      const L = X.issues(S), qs = S.parts.flatMap(P => P.qs); cnt.textContent = qs.length + ' câu, ' + qs.filter(q => q.key || q.ans.trim()).length + ' đáp án'; rev.hidden = !L.length; rev.textContent = L.length + ' chỗ nên xem';
      tabs.replaceChildren(...S.parts.map((P, i) => { const b = btn('', P.label, () => { pick = null; cur = i; draw(); if (view) view.part(i); }), n = L.filter(x => x.part === i).length; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === cur); if (S.parts.length > 1) b.title = 'Kéo để đổi vị trí'; if (n) b.append(el('i', '', n)); return b; }));
      const on = tabs.children[cur]; if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
    }
    function draw(keep) {
      const y = [pas.scrollTop, qbox.scrollTop, cols.scrollTop]; bar.hidden = true; if (!S.parts[cur]) { cur = 0; if (!S.parts.length) { head(); return; } }
      drawPas(); drawQs(); head(); [pas.scrollTop, qbox.scrollTop, cols.scrollTop] = keep ? y : [0, 0, 0];
    }
    function drawPas() {
      const P = S.parts[cur]; pas.replaceChildren(); pas.hidden = P.mode === 'order' || P.mode === 'list'; cols.classList.toggle('one', pas.hidden); if (pas.hidden) return;
      if (pick) { const b = el('div', 'sd-pick'), g = btn('btn-soft sd-mini', 'Gắn', () => tag(last)); g.id = 'sd-set'; g.hidden = !matchMedia('(pointer:coarse)').matches; b.append(el('span', '', 'Bôi đen câu làm dẫn chứng cho câu ' + numOf(pick)), g, btn('btn-soft sd-mini', 'Thôi', () => { pick = null; draw(1); })); b.addEventListener('pointerdown', e => e.preventDefault()); pas.append(b); }
      pas.append(ed('sd-ttl', P.title, h => { P.title = h; }, 'Gõ tiêu đề bài đọc')); let k = 0;
      P.paras.forEach((p, i) => { const num = P.mode === 'read' && !p.src && (S.format !== 'gs' || /^Đọc/.test(P.kind)), r = el('div', 'sd-p' + (num ? '' : ' no')); r.dataset.i = i; if (num) r.append(el('span', '', ++k)); r.append(ed(p.src ? 'sd-src' : '', p.h, h => { p.h = h; syncEv(P); }, 'Đoạn trống')); pas.append(r); });
    }
    /* sửa bài đọc chạm vào câu dẫn chứng thì lời trích đổi theo, xóa mất thì bỏ */
    function syncEv(P) {
      const t = {}; P.paras.forEach(p => { const d = el('div'); d.innerHTML = clean(p.h); d.querySelectorAll('mark').forEach(m => { t[m.dataset.q] = (t[m.dataset.q] || '') + m.textContent; }); });
      let ch = false; P.qs.forEach(q => { const v = (t[q.n] || '').replace(/\s+/g, ' ').trim(); if (q.ev !== v) { q.ev = v; ch = true; } }); if (ch) { const y = qbox.scrollTop; drawQs(); qbox.scrollTop = y; }
    }
    function drawQs() {
      const P = S.parts[cur], gs = S.format === 'gs'; qbox.replaceChildren();
      if (gs) {
        const bar = el('div', 'sd-kind'), l = el('label', 'sd-fc'), s = el('select'); [''].concat(X.KINDS).forEach(k => { if (!k && P.kind) return; const z = el('option', '', k || 'Chưa rõ dạng'); z.value = k; s.append(z); }); s.value = P.kind; l.classList.toggle('is-bad', !P.kind); l.append(el('b', '', 'Dạng bài:'), s);
        s.onchange = () => { P.kind = s.value; if (!P.paras.length && !P.title) P.mode = P.kind === 'Sắp xếp' ? 'order' : 'list'; X.relabel(S.parts); draw(1); changed(); };
        bar.append(l, btn('btn-soft sd-mini', 'Xóa phần', async () => { if (!await LMS.confirm('Xóa phần ' + P.label + (P.qs.length ? '? Mất ' + P.qs.length + ' câu trong phần này.' : '?'))) return; S.parts.splice(S.parts.indexOf(P), 1); X.relabel(S.parts); pick = null; cur = Math.max(0, Math.min(cur, S.parts.length - 1)); draw(); changed(); })); qbox.append(bar);
      }
      qbox.append(gs ? ed('sd-lead', P.lead, h => { P.lead = h; }, 'Gõ lời dẫn') : el('p', 'sd-lead', plain(P.lead)));
      if (!P.qs.length) qbox.append(el('p', 'sd-none', 'Phần này không có câu hỏi.'));
      if (!P.qs.includes(ask)) ask = P.qs[0] || null;
      P.qs.forEach(q => {
        const r = el('div', 'sd-q' + (q.key || q.ans.trim() || (!q.opts.length && P.kind === 'Viết đoạn') ? '' : ' nk')), b = el('div'), os = el('div', 'sd-os' + (q.opts.some(x => plain(x).length > 34) ? ' w' : '')); r.id = 'sd-q' + q.n; r.classList.toggle('now', q === ask); const nb = el('div', 'sd-n', numOf(q)); if (P.mode !== 'cloze' && P.qs.length > 1) { nb.classList.add('mv'); nb.tabIndex = 0; nb.title = 'Kéo để đổi vị trí'; nb.setAttribute('role', 'button'); nb.setAttribute('aria-label', 'Câu ' + numOf(q) + ', kéo hoặc Alt và mũi tên để đổi vị trí'); } r.append(nb, b);
        if (P.mode !== 'cloze') b.append(ed('sd-st' + (P.mode === 'order' ? ' lite' : ''), q.stem, h => { q.stem = h; }, 'Gõ câu hỏi'));
        q.opts.forEach((x, i) => {
          const L = KEYS[i], w = el('div', 'sd-o' + (q.key === L ? ' y' : '')), c = btn('', L, () => { q.key = L; q.clash = ''; q.note = ''; r.classList.remove('nk'); [...os.children].forEach((z, j) => { z.classList.toggle('y', j === i); z.firstChild.setAttribute('aria-pressed', j === i); }); changed(); });
          c.title = 'Chọn ' + L + ' làm đáp án đúng'; c.setAttribute('aria-label', 'Câu ' + numOf(q) + ', đáp án ' + L); c.setAttribute('aria-pressed', q.key === L); w.append(c, ed('', x, h => { q.opts[i] = h; }, 'Đáp án ' + L)); os.append(w);
        });
        if (!q.opts.length && P.kind !== 'Viết đoạn') { const w = el('div', 'sd-an'), a = ed('', '', () => {}, 'Gõ đáp án, nhiều đáp án cách bằng " / "'); a.textContent = q.ans; a.setAttribute('aria-label', 'Đáp án câu ' + numOf(q)); a.addEventListener('input', () => { q.ans = plain(clean(a.innerHTML)).trim(); q.note = ''; r.classList.toggle('nk', !q.ans); changed(); }); w.append(el('b', '', 'Đáp án'), a); os.append(w); os.classList.add('w'); }
        const x = el('div', 'sd-ex'), g = el('div', 'r'), t = ed('', '', () => {}, 'Chưa có'); t.textContent = q.exp; t.addEventListener('input', () => { q.exp = t.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); changed(); }); g.append(el('b', '', 'Giải thích'), t); x.append(g);
        if (P.mode === 'read') {
          const v = el('div', 'r'), d = el('div'); v.append(el('b', '', 'Dẫn chứng'), d);
          d.append(btn('sd-lk' + (q.ev ? ' ev' : ''), q.ev ? '“' + q.ev + '”' : 'Gắn câu trong bài đọc', () => {
            if (view && view.on) view.set('edit'); /* gắn dẫn chứng cần bài đọc ở Khung soạn */
            if (!q.ev) { pick = q; last = null; draw(1); pas.scrollTop = 0; if (innerWidth < 1024) pas.scrollIntoView({ block: 'start' }); return; }
            const m = pas.querySelector('mark[data-q="' + q.n + '"]'); if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); m.classList.add('hot'); setTimeout(() => m.classList.remove('hot'), 1500); }
          }));
          if (q.ev) v.append(btn('sd-lk', 'Bỏ', () => { q.ev = ''; P.paras.forEach(p => { const z = el('div'); z.innerHTML = clean(p.h); z.querySelectorAll('mark[data-q="' + q.n + '"]').forEach(m => m.replaceWith(...m.childNodes)); p.h = clean(z.innerHTML); }); draw(1); changed(); }));
          x.append(v);
        }
        b.append(os, x); qbox.append(r);
      });
    }

    /* ---- bôi đen: gắn dẫn chứng, hoặc hiện thanh B I U ---- */
    bar = el('div'); bar.id = 'sd-bar'; bar.hidden = true; [['bold', 'In đậm', 'b', 'B'], ['italic', 'In nghiêng', 'i', 'I'], ['underline', 'Gạch chân', 'u', 'U']].forEach(([c, t, g, x]) => { const b = btn('', null, null); b.title = t; b.setAttribute('aria-label', t); b.dataset.c = c; b.append(el(g, '', x)); bar.append(b); });
    bar.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('button'); if (b) document.execCommand(b.dataset.c); }); document.body.append(bar);
    document.addEventListener('scroll', () => { bar.hidden = true; }, true);
    const area = () => { const s = getSelection(); if (!S || root.hidden || !s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0), up = n => (n.nodeType === 1 ? n : n.parentNode).closest('.sd-pane [contenteditable]'), a = up(r.startContainer); return a && a === up(r.endContainer) ? { a, r } : null; };
    document.addEventListener('selectionchange', () => { const z = pick && area(); if (z && z.a.closest('.sd-p')) last = { a: z.a, r: z.r.cloneRange() }; });
    document.addEventListener('pointerup', e => { if (e.target.closest && e.target.closest('#sd-bar,.sd-pick')) return; setTimeout(() => {
      const z = area(); if (!z) { bar.hidden = true; return; }
      if (pick) { if (e.pointerType === 'mouse' && z.a.closest('.sd-p')) tag(z); return; }
      const b = z.r.getBoundingClientRect(), k = zoom(); bar.hidden = false; bar.style.left = Math.min(innerWidth / k - 116, Math.max(8, (b.left + b.width / 2) / k - 54)) + 'px'; bar.style.top = Math.max(8, b.top / k - 46) + 'px';
    }, 0); });
    function tag(z) {
      if (!pick || !z || !z.a.isConnected) return;
      /* nới ra cho trọn chữ, bỏ khoảng trắng hai đầu */
      const { a, r } = z, w = /[\p{L}\p{N}'’-]/u, c = r.startContainer, e = r.endContainer; let i = r.startOffset, j = r.endOffset;
      if (c.nodeType === 3) { while (i < c.data.length && /\s/.test(c.data[i])) i++; while (i > 0 && w.test(c.data[i - 1]) && w.test(c.data[i] || '')) i--; r.setStart(c, i); }
      if (e.nodeType === 3) { while (j > 0 && /\s/.test(e.data[j - 1])) j--; while (j < e.data.length && w.test(e.data[j]) && w.test(e.data[j - 1] || '')) j++; r.setEnd(e, j); }
      if (r.toString().trim().length < 3) return;
      const m = el('mark'), P = S.parts[cur]; m.dataset.q = pick.n; m.append(r.extractContents()); r.insertNode(m); P.paras[+a.closest('.sd-p').dataset.i].h = clean(a.innerHTML); pick = null; last = null; getSelection().removeAllRanges(); syncEv(P); draw(1); changed();
    }

    function showIssues() {
      const b = el('div'), L = X.issues(S); [['Phải sửa', L.filter(x => x.block)], ['Nên xem', L.filter(x => !x.block)]].forEach(([t, list]) => {
        if (!list.length) return; b.append(el('p', 'sd-gh', t + ' (' + list.length + ')'));
        list.forEach(x => { const r = btn('sd-it', null, () => { closeWin(); if (view) view.set('edit'); pick = null; cur = x.part; draw(); const q = x.n && document.getElementById('sd-q' + x.n); if (q) { q.scrollIntoView({ block: 'center' }); q.classList.add('fl'); } else if (x.field === 'title') pas.querySelector('.sd-ttl').focus(); else if (x.field === 'kind') qbox.querySelector('select').focus(); }); const q = x.n && S.parts[x.part].qs.find(z => z.n === x.n); r.append(el('b', '', q ? 'Câu ' + numOf(q) : x.field === 'count' ? 'Cả đề' : S.parts[x.part].label), el('span', '', x.text)); b.append(r); });
      }); win('Chỗ nên xem', b, [closer('Đóng')]);
    }
    return { start: () => start(false), open, async leave() { seq++; pick = null; if (view) { view.close(); view = null; } root.classList.remove('is-view', 'is-wide', 'is-half'); bar.hidden = true; closeWin(); stateEl = null; root.classList.remove('is-edit'); root.replaceChildren(); await store.flush(); S = null; row = null; } };
  }
  return { mount };
})();
