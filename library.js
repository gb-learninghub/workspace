/* Trang Học liệu: kho bài theo Chương trình → Nhóm (Unit / Đề / Chủ đề) → Bài.
   Dữ liệu ở bảng library_items: mỗi dòng trỏ tới assignments (assignment_id) hoặc giữ url cho In-class (slide).
   Giao bài: bài có assignment_id gọi RPC assign_assignment_bulk rồi lưu ngày học từng lớp (saveClassDates, giống index-lib.js);
   In-class (url) thì ghi week_materials kind 'slide' như hộp "Giao theo khối". */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), esc = LMS.esc;
  const PROGRAMS = [['GS6', 'Global Success 6'], ['GS7', 'Global Success 7'], ['GS8', 'Global Success 8'], ['GS9', 'Global Success 9'], ['GS10', 'Global Success 10'], ['GS11', 'Global Success 11'], ['GS12', 'Global Success 12'], ['TN', 'TN THPT'], ['DGNL', 'V-ACT'], ['IE', 'IELTS'], ['TO', 'TOEIC'], ['GT', 'Giao tiếp']];
  const PNAME = Object.fromEntries(PROGRAMS);
  const GS_PARTS = ['Từ vựng', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Bài tập tăng cường'];
  const MPI = ['Mock', 'Practice', 'In-class'];
  const PARTS = { IE: ['Reading', 'Listening', 'Writing'].flatMap(s => MPI.map(t => s + ' · ' + t)), TO: MPI, TN: MPI, DGNL: MPI, GT: [] };
  const partsOf = p => PARTS[p] || GS_PARTS;
  const GROUP_WORD = p => /^GS/.test(p) ? 'Unit' : p === 'GT' ? 'Chủ đề' : 'Đề';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const monOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const weekDays = k => { const [y, m, d] = k.split('-').map(Number); return Array.from({ length: 7 }, (_, i) => new Date(y, m - 1, d + i)); };
  const DAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  let c, items = [], asgs = [], classes = [], prog = '', open = new Set(), busy = false;

  /* ---------- đọc dữ liệu ---------- */
  async function loadKho() {
    const r = await c.from('library_items').select('id,program,group_label,group_order,part,part_order,assignment_id,url,title,assignments(assignment_code,assignment_name,kind,page_path,is_active)').order('group_order').order('part_order').order('id');
    if (r.error) throw r.error;
    return (r.data || []).map(x => Object.assign(x, { asg: x.assignments || null })).filter(x => !x.asg || x.asg.is_active);
  }
  function groupKho(list) {
    const out = {};
    list.forEach(x => {
      const g = (out[x.program] = out[x.program] || {});
      (g[x.group_label] = g[x.group_label] || { label: x.group_label, order: x.group_order, items: [] }).items.push(x);
      g[x.group_label].order = Math.min(g[x.group_label].order, x.group_order);
    });
    Object.keys(out).forEach(p => { out[p] = Object.values(out[p]).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'vi', { numeric: true })); out[p].forEach(g => g.items.sort((a, b) => a.part_order - b.part_order || a.id - b.id)); });
    return out;
  }
  async function load() {
    const [k, a, cl, cs] = await Promise.all([
      loadKho(),
      c.from('assignments').select('id,assignment_code,assignment_name,kind,page_path').eq('is_active', true).order('id', { ascending: false }),
      c.from('classes').select('id,class_code,class_name,is_active').eq('is_active', true),
      c.from('class_settings').select('class_id,is_archived')
    ]);
    for (const r of [a, cl, cs]) if (r.error) throw r.error;
    items = k; asgs = a.data || [];
    const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id));
    classes = (cl.data || []).filter(x => !arch.has(x.id)).sort((x, y) => x.class_code.localeCompare(y.class_code, 'vi', { numeric: true }));
    renderKho();
  }

  /* ---------- hiển thị ---------- */
  const nameOf = x => x.asg ? (x.asg.assignment_name || x.asg.assignment_code) : (x.title || x.url);
  const linkOf = x => x.asg ? (x.asg.page_path ? x.asg.page_path + (x.asg.page_path.includes('?') ? '&' : '?') + 's=0000' : '') : x.url;
  const kindOf = x => x.asg ? (x.asg.kind === 'homework' ? 'Bài tập' : 'Bài học') : 'In-class';
  /* Khung sẵn: GS có Unit 01–10, mỗi nhóm hiện đủ phần mặc định của chương trình; ô chưa có bài có nút + điền sẵn */
  const UNITS = p => ({ GS6: 12, GS7: 12, GS8: 12, GS9: 12 })[p] || 10; /* lớp 6–9: 12 unit, lớp 10–12: 10 unit */
  /* GS: Unit xếp theo số; Review Giữa kì / Cuối kì chen đúng chỗ trong học kì (HK1 là nửa đầu số unit) */
  const REVIEW_PARTS = ['Đề cương', 'Đề ôn tập'];
  const isReview = l => /^Review /.test(l);
  function gsGroups(p) {
    const n = UNITS(p), h = n / 2, mid = Math.ceil(h / 2), out = [];
    for (let i = 1; i <= n; i++) out.push(['Unit ' + pad(i), i * 10]);
    out.push(['Review Giữa kì 1', mid * 10 + 5], ['Review Cuối kì 1', h * 10 + 5], ['Review Giữa kì 2', (h + mid) * 10 + 5], ['Review Cuối kì 2', n * 10 + 5]);
    return out;
  }
  function skeleton(p, have) {
    const byLabel = Object.fromEntries((have || []).map(g => [g.label, g]));
    if (/^GS/.test(p)) {
      const def = Object.fromEntries(gsGroups(p));
      Object.keys(def).forEach(l => { if (!byLabel[l]) byLabel[l] = { label: l, order: def[l], items: [] }; });
      Object.values(byLabel).forEach(g => { const m = /^Unit 0*(\d+)$/.exec(g.label); g.order = def[g.label] != null ? def[g.label] : m ? +m[1] * 10 : 10000 + g.order; });
    }
    return Object.values(byLabel).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'vi', { numeric: true }));
  }
  function slotsOf(p, g) {
    const def = isReview(g.label) ? REVIEW_PARTS : partsOf(p), rows = def.map((part, i) => ({ part, order: i + 1, list: g.items.filter(x => x.part === part) }));
    g.items.filter(x => !def.includes(x.part)).forEach(x => rows.push({ part: x.part, order: x.part_order, list: [x] }));
    return rows;
  }
  function renderKho() {
    const G = groupKho(items);
    if (!prog) prog = (PROGRAMS.find(p => G[p[0]]) || PROGRAMS[0])[0];
    const cnt = p => (G[p] || []).reduce((n, g) => n + g.items.length, 0);
    $('kho-tabs').innerHTML = PROGRAMS.map(p => `<button type="button" role="tab" data-prog="${p[0]}" aria-selected="${p[0] === prog}">${esc(p[1])} <span>${cnt(p[0])}</span></button>`).join('');
    const gs = skeleton(prog, G[prog]), word = GROUP_WORD(prog);
    const next = gs.reduce((m, g) => Math.max(m, g.order), 0) + 1;
    const nextLabel = word === 'Chủ đề' ? '' : word + ' ' + pad(next);
    const row = (g, r) => r.list.length ? r.list.map(x => `<li><span class="kho-part">${esc(r.part)}</span><span class="kho-name">${esc(nameOf(x))}<small>${kindOf(x)}</small></span>
          ${linkOf(x) ? `<a class="icon-btn" href="${esc(linkOf(x))}" target="_blank" rel="noopener" aria-label="Xem trước" title="Xem trước"><i data-lucide="eye" class="w-4 h-4"></i></a>` : '<span></span>'}
          <button type="button" class="icon-btn" data-edit="${x.id}" aria-label="Sửa trong kho" title="Sửa trong kho"><i data-lucide="pencil" class="w-4 h-4"></i></button></li>`).join('')
      : `<li class="is-empty"><span class="kho-part">${esc(r.part)}</span><span class="kho-name">Chưa có bài</span><span></span>
          <button type="button" class="icon-btn" data-slot="${esc(JSON.stringify([g.label, g.order, r.part, r.order]))}" aria-label="Thêm bài cho ${esc(r.part)}" title="Thêm bài"><i data-lucide="plus" class="w-4 h-4"></i></button></li>`;
    $('kho-list').innerHTML = gs.map(g => {
      const key = prog + '|' + g.label, on = open.has(key), slots = slotsOf(prog, g), filled = slots.filter(r => r.list.length).length;
      return `<section class="kho-group${on ? ' is-open' : ''}${g.items.length ? '' : ' is-blank'}">
        <div class="kho-ghead"><button type="button" class="kho-toggle" data-key="${esc(key)}" aria-expanded="${on}"><i data-lucide="chevron-right" class="w-4 h-4"></i><span class="kho-gname">${esc(g.label)}</span><span class="kho-count">${slots.length ? filled + '/' + slots.length + ' phần' : 'Chưa có bài'}</span></button>
        <button type="button" class="btn-soft kho-assign" data-assign="${esc(key)}"${g.items.length ? '' : ' disabled'}><i data-lucide="send" class="w-4 h-4"></i><span>Giao</span></button></div>
        ${on ? `<ul class="kho-items">${slots.map(r => row(g, r)).join('')}
          <li class="is-empty"><span class="kho-part"></span><span class="kho-name">Thêm phần khác</span><span></span><button type="button" class="icon-btn" data-slot="${esc(JSON.stringify([g.label, g.order, '', '']))}" aria-label="Thêm phần khác" title="Thêm phần khác"><i data-lucide="plus" class="w-4 h-4"></i></button></li></ul>` : ''}
      </section>`;
    }).join('') + (/^GS/.test(prog) ? '' : `<button type="button" class="btn-soft kho-newgroup" data-slot="${esc(JSON.stringify([nextLabel, next, '', '']))}"><i data-lucide="plus" class="w-4 h-4"></i><span>Thêm ${word.toLowerCase()}</span></button>`);
    lucide.createIcons(); fitList();
  }

  /* ---------- thêm / sửa trong kho ---------- */
  function suggestFor(s) {
    s = String(s || '').toLowerCase(); let m;
    const mpi = /-mock\b|mock/.test(s) ? 'Mock' : /-practice\b|practice/.test(s) ? 'Practice' : /inclass|in-class/.test(s) ? 'In-class' : '';
    if ((m = /ielts0*(\d+)-(reading|listening|writing)/.exec(s))) return { program: 'IE', group_label: 'Đề ' + pad(m[1]), group_order: +m[1], part: m[2][0].toUpperCase() + m[2].slice(1) + (mpi ? ' · ' + mpi : '') };
    if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(s))) return { program: m[1].toUpperCase(), group_label: 'Đề ' + pad(m[2]), group_order: +m[2], part: mpi };
    if ((m = /toeic0*(\d+)/.exec(s))) return { program: 'TO', group_label: 'Đề ' + pad(m[1]), group_order: +m[1], part: mpi };
    if ((m = /gs(6|7|8|9|10|11|12)\D*u(?:nit)?0*(\d+)/.exec(s))) return { program: 'GS' + m[1], group_label: 'Unit ' + pad(m[2]), group_order: +m[2], part: '' };
    return {};
  }
  function fillLists() {
    const p = $('ad-prog').value, have = new Set(items.map(x => x.assignment_id).filter(Boolean)), cur = Number($('ad-form').dataset.asg || 0);
    $('ad-asg-list').innerHTML = asgs.filter(a => !have.has(a.id) || a.id === cur).map(a => `<option value="${esc(a.assignment_code)}">${esc(a.assignment_name || '')}</option>`).join('');
    $('ad-group-list').innerHTML = [...new Set(items.filter(x => x.program === p).map(x => x.group_label))].map(g => `<option value="${esc(g)}">`).join('');
    $('ad-part-list').innerHTML = partsOf(p).map(x => `<option value="${esc(x)}">`).join('');
    $('ad-group').placeholder = GROUP_WORD(p) + ' 01';
  }
  function setSrc(v) { $('ad-form').dataset.src = v; $('ad-src-asg').hidden = v !== 'asg'; $('ad-src-url').hidden = v !== 'url'; document.querySelectorAll('[name=ad-src]').forEach(r => { r.checked = r.value === v; }); }
  function openAdd(id, pre) {
    const f = $('ad-form'), x = id ? items.find(y => y.id === id) : null;
    f.reset(); $('ad-err').textContent = ''; f.dataset.id = x ? x.id : ''; f.dataset.asg = x && x.assignment_id ? x.assignment_id : '';
    $('ad-title').textContent = x ? 'Sửa bài trong kho' : 'Thêm vào kho'; $('ad-del').hidden = !x;
    $('ad-prog').value = x ? x.program : (prog || 'IE');
    setSrc(x && x.url ? 'url' : 'asg');
    if (x) {
      $('ad-code').value = x.asg ? x.asg.assignment_code : ''; $('ad-url').value = x.url || ''; $('ad-utitle').value = x.title || '';
      $('ad-group').value = x.group_label; $('ad-gorder').value = x.group_order; $('ad-part').value = x.part; $('ad-porder').value = x.part_order;
    } else if (pre) {
      $('ad-group').value = pre[0]; $('ad-gorder').value = pre[1]; $('ad-part').value = pre[2]; $('ad-porder').value = pre[3];
      if (/In-class$/.test(pre[2])) setSrc('url');
    }
    fillLists(); $('dlg-add').hidden = false; $('ad-code').focus();
  }
  function applySuggest(src) {
    const s = suggestFor(src); if (!s.program) return;
    $('ad-prog').value = s.program; fillLists();
    if (!$('ad-group').value) { $('ad-group').value = s.group_label; $('ad-gorder').value = s.group_order; }
    if (!$('ad-part').value && s.part) { $('ad-part').value = s.part; const i = partsOf(s.program).indexOf(s.part); if (i >= 0) $('ad-porder').value = i + 1; }
  }
  async function addToKho(row, id) {
    const r = id ? await c.from('library_items').update(row).eq('id', id) : await c.from('library_items').insert(row);
    if (r.error && r.error.code === '23505') return { error: { message: 'Bài này đã có trong kho.' } };
    return r;
  }
  async function saveAdd(ev) {
    ev.preventDefault(); if (busy) return;
    const f = $('ad-form'), err = $('ad-err'), src = f.dataset.src, id = Number(f.dataset.id || 0) || null;
    const row = { program: $('ad-prog').value, group_label: $('ad-group').value.trim(), group_order: Number($('ad-gorder').value || 0), part: $('ad-part').value.trim(), part_order: Number($('ad-porder').value || 0), assignment_id: null, url: null, title: null };
    if (!row.group_label || !row.part) { err.textContent = 'Điền nhóm và phần.'; return; }
    if (src === 'asg') {
      const a = asgs.find(x => x.assignment_code === $('ad-code').value.trim());
      if (!a) { err.textContent = 'Không tìm thấy bài có mã này (bài phải đăng ký trước và đang bật).'; return; }
      row.assignment_id = a.id;
    } else {
      row.url = $('ad-url').value.trim(); row.title = $('ad-utitle').value.trim() || null;
      if (!row.url) { err.textContent = 'Dán link In-class.'; return; }
    }
    busy = true; err.textContent = '';
    try { const r = await addToKho(row, id); if (r.error) { err.textContent = LMS.friendlyError(r.error); return; } } finally { busy = false; }
    prog = row.program; open.add(row.program + '|' + row.group_label);
    $('dlg-add').hidden = true; await load(); LMS.toast(id ? 'Đã sửa trong kho.' : 'Đã thêm vào kho.');
  }
  async function delAdd() {
    const id = Number($('ad-form').dataset.id || 0); if (!id) return;
    if (!await LMS.confirm('Bỏ bài này khỏi kho? Bài và kết quả của học viên vẫn giữ nguyên.')) return;
    const r = await c.from('library_items').delete().eq('id', id);
    if (r.error) { $('ad-err').textContent = LMS.friendlyError(r.error); return; }
    $('dlg-add').hidden = true; await load(); LMS.toast('Đã bỏ khỏi kho.');
  }

  /* ---------- giao bài ---------- */
  let asgGroup = null;
  function renderAsgDays() {
    const k = $('as-week').value;
    $('as-days').innerHTML = k ? weekDays(k).map(d => `<label class="kho-chip"><input type="checkbox" value="${ymd(d)}"><span>${DAY[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}</span></label>`).join('') : '';
  }
  function openAssign(key) {
    const i = key.indexOf('|'), p = key.slice(0, i), label = key.slice(i + 1), g = (groupKho(items)[p] || []).find(x => x.label === label); if (!g) return;
    asgGroup = g; $('as-err').textContent = '';
    $('as-title').textContent = 'Giao ' + PNAME[p] + ' · ' + g.label;
    $('as-items').innerHTML = g.items.map(x => `<label class="kho-row"><input type="checkbox" checked value="${x.id}"><span><b>${esc(x.part)}</b> ${esc(nameOf(x))}</span></label>`).join('');
    $('as-classes').innerHTML = classes.map(x => `<label class="kho-chip"><input type="checkbox" value="${x.id}" data-code="${esc(x.class_code)}"><span>${esc(x.class_code)}</span></label>`).join('');
    const m0 = monOf(new Date());
    $('as-week').innerHTML = [-1, 0, 1, 2, 3, 4].map(n => { const d = new Date(m0); d.setDate(d.getDate() + 7 * n); const k = ymd(d); return `<option value="${k}"${n === 0 ? ' selected' : ''}>Tuần ${pad(d.getDate())}/${pad(d.getMonth() + 1)}${n === 0 ? ' (tuần này)' : ''}</option>`; }).join('');
    renderAsgDays(); $('as-due').value = '';
    $('as-due-wrap').hidden = !g.items.some(x => x.asg && x.asg.kind === 'homework');
    $('dlg-assign').hidden = false;
  }
  /* Mỗi lớp chỉ lưu những ngày trùng buổi học thật của lớp (chép từ index-lib.js saveClassDates) */
  async function saveClassDates(assignmentId, ids, dts) {
    const per = {}; ids.forEach(id => { per[id] = []; });
    if (dts.length && ids.length) {
      const r = await c.from('sessions').select('class_id,session_date').in('class_id', ids).in('session_date', dts);
      if (r.error) return r;
      (r.data || []).forEach(x => { const a = per[x.class_id]; if (a && !a.includes(x.session_date)) a.push(x.session_date); });
    }
    for (const id of ids) {
      const u = await c.from('assignment_classes').update({ session_dates: per[id].sort() }).eq('assignment_id', assignmentId).eq('class_id', id);
      if (u.error) return u;
    }
    return {};
  }
  async function assignGroup({ list, classIds, codes, weekStart, dates, dueAt }) {
    let given = 0;
    for (const x of list) {
      if (x.asg) {
        const rs = await c.rpc('assign_assignment_bulk', { p_assignment_code: x.asg.assignment_code, p_class_codes: codes, p_class_prefix: null, p_week_start: weekStart, p_due_at: x.asg.kind === 'homework' ? dueAt : null });
        if (rs.error) return { error: rs.error, given };
        const ud = await saveClassDates(x.assignment_id, classIds, dates);
        if (ud.error) return { error: ud.error, given };
      } else {
        const r = await c.from('week_materials').insert({ kind: 'slide', skill: null, title: nameOf(x), url: x.url, week_start: weekStart, class_ids: classIds, session_dates: dates });
        if (r.error) return { error: r.error, given };
      }
      given++;
    }
    return { given };
  }
  async function saveAssign(ev) {
    ev.preventDefault(); if (busy || !asgGroup) return;
    const err = $('as-err'), pick = sel => [...document.querySelectorAll(sel + ' input:checked')];
    const ids = new Set(pick('#as-items').map(i => Number(i.value))), list = asgGroup.items.filter(x => ids.has(x.id));
    const cls = pick('#as-classes'), classIds = cls.map(i => Number(i.value)), codes = cls.map(i => i.dataset.code);
    if (!list.length) { err.textContent = 'Chọn ít nhất một bài.'; return; }
    if (!classIds.length) { err.textContent = 'Chọn ít nhất một lớp.'; return; }
    const weekStart = $('as-week').value, dates = pick('#as-days').map(i => i.value), due = $('as-due').value;
    busy = true; err.textContent = ''; $('as-save').disabled = true;
    try {
      const r = await assignGroup({ list, classIds, codes, weekStart, dates, dueAt: due ? new Date(due).toISOString() : null });
      if (r.error) { err.textContent = (r.given ? 'Đã giao ' + r.given + ' bài, dừng ở bài kế tiếp: ' : '') + LMS.friendlyError(r.error); return; }
      $('dlg-assign').hidden = true; LMS.toast('Đã giao ' + r.given + ' bài cho ' + classIds.length + ' lớp.');
    } finally { busy = false; $('as-save').disabled = false; }
  }

  /* ---------- sự kiện ---------- */
  function wire() {
    $('kho-tabs').addEventListener('click', e => { const b = e.target.closest('[data-prog]'); if (b) { prog = b.dataset.prog; renderKho(); } });
    $('kho-list').addEventListener('click', e => {
      const t = e.target.closest('[data-key]'), a = e.target.closest('[data-assign]'), ed = e.target.closest('[data-edit]'), sl = e.target.closest('[data-slot]');
      if (sl) return openAdd(null, JSON.parse(sl.dataset.slot));
      if (t) { const k = t.dataset.key; open.has(k) ? open.delete(k) : open.add(k); renderKho(); }
      else if (a) openAssign(a.dataset.assign);
      else if (ed) openAdd(Number(ed.dataset.edit));
    });
    $('btn-add').addEventListener('click', () => openAdd(null));
    $('ad-form').addEventListener('submit', saveAdd);
    $('ad-del').addEventListener('click', delAdd);
    $('ad-prog').addEventListener('change', fillLists);
    document.querySelectorAll('[name=ad-src]').forEach(r => r.addEventListener('change', () => setSrc(r.value)));
    $('ad-code').addEventListener('change', () => { const a = asgs.find(x => x.assignment_code === $('ad-code').value.trim()); if (a) applySuggest((a.page_path || '') + ' ' + a.assignment_code); });
    $('ad-url').addEventListener('change', () => applySuggest($('ad-url').value));
    $('ad-part').addEventListener('change', () => { const i = partsOf($('ad-prog').value).indexOf($('ad-part').value.trim()); if (i >= 0) $('ad-porder').value = i + 1; });
    $('as-week').addEventListener('change', renderAsgDays);
    $('as-form').addEventListener('submit', saveAssign);
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { b.closest('.dlg').hidden = true; }));
    addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.dlg').forEach(d => { d.hidden = true; }); });
    $('btn-logout').addEventListener('click', () => LMS.signOut());
  }
  /* Desktop: chỉ vùng dữ liệu cuộn; chiều cao = màn hình trừ phần phía trên danh sách và lề dưới của khung */
  function fitList() {
    const l = $('kho-list'), sec = l.closest('section'); if (!sec) return;
    const below = sec.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom + 24;
    document.documentElement.style.setProperty('--kho-top', Math.round(l.getBoundingClientRect().top + window.scrollY + below) + 'px');
  }
  async function boot() {
    lucide.createIcons(); wire(); fitList(); addEventListener('resize', fitList);
    try { const a = await LMS.requireTeacher(); c = a.client; await load(); }
    catch (e) { $('msg').textContent = LMS.friendlyError(e); }
  }
  boot();
})();
