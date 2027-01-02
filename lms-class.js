/* Cửa sổ Thêm lớp, Sửa lớp, một bản dùng chung cho danh sách Lớp học (classes.html) và trang chi tiết lớp (class.html) (Bảo yêu cầu 28/12/2026).
   Nạp ngay trong <body>, sau lms.js, lms-fund.js, lms-game.js. Mở: GBClass.open(c, d, saved, gone); d = {all: các lớp, x: lớp đang sửa (trống là thêm lớp), state, program, page, ses, month, week, fund, game} */
(function () {
  const $ = id => document.getElementById(id);
  document.currentScript.insertAdjacentHTML('beforebegin', `<style>
  .fund-r{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px}.fund-add{min-height:36px;padding:0;border:0;background:none;color:#16181D;font:inherit;font-size:13px;font-weight:700;text-decoration:underline;text-underline-offset:4px;cursor:pointer}
  .dlg .fund-ck{display:flex!important;align-items:center;gap:10px;min-height:44px;margin:4px 0;font-size:15px;font-weight:600;cursor:pointer}.fund-ck input{width:20px;height:20px;accent-color:#16181D}
  #new-program{appearance:none;text-align:left;cursor:pointer;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235B626E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right center/16px no-repeat!important}#new-program span{display:block;padding-right:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #np-list{display:grid;grid-template:repeat(6,44px)/minmax(0,1fr) minmax(0,1fr);grid-auto-flow:column;gap:0 12px;padding:4px 14px;border-top:1px solid #DDD9D0;border-radius:0 0 6px 6px;background:#F3F2EF}@media(max-width:640px){#np-list{grid-template:none/minmax(0,1fr);grid-auto-rows:44px;grid-auto-flow:row}}#np-list[hidden],#goal-on[hidden]{display:none}#goal-on{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-rows:44px;gap:0 12px;margin:-4px 0 10px;padding:4px 14px;background:#F3F2EF}@media(max-width:640px){#goal-on{gap:0 6px;padding:4px 10px}#goal-on .np-tk{gap:6px}}
  .np-tk{display:flex;align-items:center;gap:10px;min-width:0;height:44px;padding:0;border:0;background:none;color:#1B1D22;font:inherit;font-size:15px;font-weight:600;text-align:left;cursor:pointer}.np-tk span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .np-tk i{flex:none;box-sizing:border-box;width:20px;height:20px;border:1.5px solid #5F6B7A;background:#fff}.np-tk[aria-checked=true] i{border-color:#16181D;background:#16181D url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.5'%3E%3Cpath d='m5 12 5 5L19 7'/%3E%3C/svg%3E") center/14px no-repeat}.np-tk:disabled{opacity:.55;cursor:default}
</style>
<div id="class-dlg" class="dlg" hidden role="dialog" aria-modal="true" aria-labelledby="class-dlg-title"><form id="class-form" class="card" novalidate><h2 id="class-dlg-title">Thêm lớp</h2><input type="hidden" id="class-eid"><label for="new-code">Mã lớp</label><input id="new-code" class="field" required><label for="new-name">Tên lớp</label><input id="new-name" class="field"><label for="new-group">Nhóm</label><input id="new-group" class="field" placeholder="Tùy chọn" autocomplete="off"><div class="fc"><label for="new-program">Chương trình</label><button type="button" id="new-program" class="field" aria-expanded="false" aria-controls="np-list"><span></span></button></div><div id="np-list" role="group" aria-label="Chương trình" hidden></div><label for="new-state">Trạng thái</label><select id="new-state" class="field"><option value="active">Đang học</option><option value="archived">Lưu trữ</option></select><label for="new-fee">Học phí</label><select id="new-fee" class="field"><option value="monthly">Theo tháng</option><option value="session">Theo buổi</option></select><label for="new-month">Buổi/tháng</label><input id="new-month" class="field" type="number" min="1" max="31" inputmode="numeric" placeholder="Chỉ nhập một trong hai"><label for="new-week">Buổi/tuần</label><input id="new-week" class="field" type="number" min="1" max="7" inputmode="numeric" placeholder="Chỉ nhập một trong hai"><label for="new-goal">Bài làm/tuần</label><input id="new-goal" class="field" type="number" min="0" max="7" inputmode="numeric" placeholder="Số bài mỗi loại"><div id="goal-on" role="group" aria-label="Loại bài làm trong tuần" hidden></div><label class="fund-ck"><input type="checkbox" id="new-fund"><span>Có quỹ lớp</span></label><div id="fund-box" hidden><div id="fund-rates"></div><button type="button" id="fund-add" class="fund-add">+ Thêm mức góp</button></div><label class="fund-ck"><input type="checkbox" id="new-game"><span>Có điểm game</span></label><div class="err" id="class-err" role="alert"></div><div class="acts"><button class="btn-primary" type="submit">Lưu lớp</button><button class="btn-soft" type="button" id="class-cancel">Hủy</button><button class="btn-danger" type="button" id="class-del" hidden>Xóa lớp</button></div></form></div>`);
  /* Chương trình của lớp (Bảo yêu cầu 31/12/2026): tick được nhiều. Chương trình theo mã lớp luôn có, khóa tick, lưu ở class_programs như cũ;
     tick thêm lưu ở class_programs_more (mã kho), lớp tự nhận bài kho của chương trình đó (RPC class_more_set) */
  const MORE = 'class_programs_more', PL = [6, 7, 8, 9, 10, 11, 12].map(n => ({ c: ['GS' + n], t: 'Global Success ' + String(n).padStart(2, '0'), k: 'gs' })).concat([{ c: ['TN'], t: 'TN THPT', k: 'ac12' }, { c: ['DGNL'], t: 'V-ACT', k: 'ac12' }, { c: ['IE'], t: 'IELTS', k: 'ielts' }, { c: ['TO'], t: 'TOEIC', k: 'toeic' }, { c: ['GT'], t: 'Giao tiếp', k: 'comm' }]);
  const baseOf = code => { const u = String(code || '').trim().toUpperCase(), m = /^AC0*(\d+)/.exec(u); return m ? ['GS' + +m[1]].concat(+m[1] === 12 ? ['TN', 'DGNL'] : []) : /^IE/.test(u) ? ['IE'] : /^TO/.test(u) ? ['TO'] : /^GT/.test(u) ? ['GT'] : []; };
  /* Bài làm trong tuần (Bảo chốt 02/01/2027): một số chung cho các loại được tick, ví dụ 1 và tick TN THPT, V-ACT, IELTS Reading là mỗi tuần mỗi loại 1 bài. app_settings class_week_goal {lớp: {n, on}}, trống là không đặt;
     loại hiện theo chương trình của lớp, IELTS và TOEIC chia theo kỹ năng, ghi số rồi mới hiện ô tick; student_portal, parent_portal trả week_goal */
  const GOAL = 'class_week_goal', KINDS = [['IE:Listening', 'IELTS Listening'], ['IE:Reading', 'IELTS Reading'], ['IE:Writing', 'IELTS Writing'], ['IE:Speaking', 'IELTS Speaking'], ['TO:Listening', 'TOEIC Listening'], ['TO:Reading', 'TOEIC Reading'], ['TN', 'TN THPT'], ['DGNL', 'V-ACT']]; let goal0 = null, goalT = new Set();
  const goalOn = () => { const l = baseOf($('new-code').value).concat([...more]); return KINDS.filter(k => l.includes(k[0].split(':')[0])); };
  const goalRead = () => { const n = Math.min(7, Math.floor(Number($('new-goal').value)) || 0), on = goalOn().map(k => k[0]).filter(k => goalT.has(k)); return n > 0 && goalOn().length ? { n, on } : null; }, goalKey = g => g ? g.n + '|' + g.on.join() : '';
  const goalShow = () => { const l = goalOn(), y = l.length > 0; $('new-goal').style.display = y ? '' : 'none'; document.querySelector('label[for=new-goal]').style.cssText = y ? '' : 'display:none!important'; $('goal-on').hidden = !(y && Number($('new-goal').value) > 0);
    $('goal-on').innerHTML = l.map(([k, t]) => `<button type="button" class="np-tk" role="checkbox" data-goal="${k}" aria-checked="${goalT.has(k)}"><i aria-hidden="true"></i><span>${t}</span></button>`).join(''); };
  let more = new Set(), was = '';
  const extra = () => { const b = baseOf($('new-code').value); return PL.flatMap(p => p.c).filter(x => more.has(x) && !b.includes(x)); };
  const listOn = () => { const b = baseOf($('new-code').value); return PL.filter(p => p.c.some(x => b.includes(x) || more.has(x))).sort((x, y) => y.c.some(z => b.includes(z)) - x.c.some(z => b.includes(z))); };
  /* chương trình chính: theo mã lớp; mã lớp không nói được thì giữ cái đang có, chưa có thì lấy mục tick đầu tiên */
  const mainOf = () => { const b = baseOf($('new-code').value); if (d.program === 'all') return 'all'; if (b.length) return b.includes('TN') ? 'ac12' : PL.find(p => b.includes(p.c[0])) ? PL.find(p => b.includes(p.c[0])).k : 'gs'; const l = listOn(); return l.length ? (l.some(p => p.k === d.program) ? d.program : l[0].k) : d.program || ''; };
  function drawList() {
    const b = baseOf($('new-code').value), t = d.program === 'all' ? 'Tất cả' : listOn().map(p => p.t).join(', ') || 'Chưa chọn', x = $('new-program').firstChild; x.textContent = t; $('new-program').title = t; $('new-program').disabled = d.program === 'all';
    $('np-list').innerHTML = PL.map((p, i) => { const lock = p.c.some(x => b.includes(x)); return `<button type="button" class="np-tk" role="checkbox" data-np="${i}" aria-checked="${lock || p.c.some(x => more.has(x))}"${lock ? ' disabled title="Theo mã lớp"' : ''}><i aria-hidden="true"></i><span>${p.t.replace('&', '&amp;')}</span></button>`; }).join('');
  }
  const drawProg = () => { drawList(); goalShow(); };
  const openProg = on => { $('np-list').hidden = !on; $('new-program').setAttribute('aria-expanded', on); };
  const PLAN = 'class_plans', dots = v => { const n = Number(String(v).replace(/\D/g, '')); return n ? n.toLocaleString('vi-VN') : ''; };
  const today = () => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  /* mức góp theo mốc thời gian; lớp mới bật thì điền sẵn mức đang dùng: 20k từ tháng 10, 10k từ tháng 1 (Bảo chốt 27/12/2026) */
  const FUND0 = [{ from: '2026-10-01', amount: 20000 }, { from: '2027-01-04', amount: 10000 }]; let frN = 0, c = null, d = {}, saved = null, gone = null;
  const err = m => { $('class-err').textContent = m; };
  /* buổi/tháng và buổi/tuần chỉ dùng một; thu theo buổi thì không dùng cả hai */
  function sync() { const s = $('new-fee').value === 'session', m = $('new-month'), w = $('new-week'); m.disabled = s || (!!w.value && !m.value); w.disabled = s || !!m.value; }
  const row = r => { const n = ++frN; $('fund-rates').insertAdjacentHTML('beforeend', `<div class="fund-r"><label for="fr-a${n}">Mỗi tuần</label><input id="fr-a${n}" class="field fr-a" inputmode="numeric" autocomplete="off" placeholder="Để trống là bỏ" value="${dots(r.amount)}"><label for="fr-f${n}">Từ</label><input id="fr-f${n}" class="field fr-f" type="date" value="${r.from}"></div>`); };
  const readFund = () => [...document.querySelectorAll('.fund-r')].map(r => ({ amount: Number(r.querySelector('.fr-a').value.replace(/\D/g, '')) || 0, from: r.querySelector('.fr-f').value })).filter(r => r.amount);
  const close = () => { const w = $('class-dlg'); if (w._lmsModal) w._lmsModal.close(); w.hidden = true; };
  async function edit(key, fn) { const r = await c.from('app_settings').select('value').eq('key', key).maybeSingle(); if (r.error) throw r.error; const v = r.data && r.data.value && typeof r.data.value === 'object' ? r.data.value : {}; fn(v); const w = await c.from('app_settings').upsert({ key, value: v }); if (w.error) throw w.error; }
  const put = (key, id, x) => edit(key, v => { if (x) v[id] = x; else delete v[id]; });
  const fee = (id, mode) => edit('class_tuition_rules', v => { const o = v[id] || {}; if (mode === 'session') v[id] = Object.assign({}, o, { mode: 'session', rate: o.rate || 200000 }); else if (o.mode === 'session') v[id] = o.amount ? Object.assign({}, o, { mode: 'monthly' }) : { mode: 'monthly', rate: o.rate }; });
  async function setState(id, st, page) { let r = await c.from('classes').update({ is_active: st === 'active' }).eq('id', id); if (r.error) throw r.error; r = await c.from('class_settings').upsert({ class_id: id, is_archived: st === 'archived', page_url: page || null }, { onConflict: 'class_id' }); if (r.error) throw r.error; }

  function open(client, data, onSaved, onGone) {
    c = client; d = data; saved = onSaved; gone = onGone; const x = d.x; $('class-form').reset(); err(''); $('class-dlg-title').textContent = x ? 'Sửa lớp' : 'Thêm lớp'; $('class-del').hidden = !x;
    if (x) { $('new-code').value = x.class_code; $('new-name').value = x.class_name || ''; $('new-group').value = x.group_code || ''; $('new-state').value = d.state; $('new-fee').value = d.ses ? 'session' : 'monthly'; $('new-month').value = d.month || ''; $('new-week').value = d.week || ''; }
    more = new Set(); was = null; openProg(false); drawProg(); $('new-program').disabled = true; const my = d;
    c.from('app_settings').select('value').eq('key', MORE).maybeSingle().then(r => { if (my !== d) return; if (r.error) { err(LMS.friendlyError(r.error)); return; } const v = x && ((r.data || {}).value || {})[x.id]; more = new Set(Array.isArray(v) ? v : []); was = extra().join(); drawProg(); });
    goal0 = x ? undefined : null; goalT = new Set(); $('new-goal').disabled = !!x; /* chưa đọc được số cũ thì khóa, không ghi đè */
    if (x) c.from('app_settings').select('value').eq('key', GOAL).maybeSingle().then(r => { if (my !== d) return; if (r.error) { err(LMS.friendlyError(r.error)); return; } const g = ((r.data || {}).value || {})[x.id]; goal0 = g && g.n ? { n: g.n, on: g.on || [] } : null; goalT = new Set(goal0 ? goal0.on : []); $('new-goal').value = goal0 ? goal0.n : ''; $('new-goal').disabled = false; goalShow(); });
    const f = d.fund || {}; $('new-fund').checked = !!f.on; $('fund-rates').innerHTML = ''; (f.from ? GBFund.sorted(f) : FUND0).forEach(row); $('fund-box').hidden = !f.on; $('new-game').checked = !!(d.game || {}).on;
    sync(); const w = $('class-dlg'); w.hidden = false; LMS.modal(w, { onClose: () => { w.hidden = true; } }); $('new-code').focus();
  }
  async function save(e) {
    e.preventDefault(); err(''); const x = d.x, code = $('new-code').value.trim(), name = $('new-name').value.trim() || code, program = mainOf(), group = $('new-group').value.trim() || null;
    if (!code) return err('Nhập mã lớp.'); if (d.all.some(y => y.class_code.toLowerCase() === code.toLowerCase() && !(x && y.id === x.id))) return err('Mã lớp này đã có.');
    const fOn = $('new-fund').checked, fR = readFund(), bad = !fOn ? '' : !fR.length ? 'Nhập số tiền góp mỗi tuần.' : fR.some(r => !r.from) ? 'Chọn ngày bắt đầu của từng mức góp.' : new Set(fR.map(r => GBFund.monday(r.from))).size < fR.length ? 'Hai mức góp đang cùng một tuần.' : ''; if (bad) return err(bad);
    const goalNew = goalRead(); if (goalNew && !goalNew.on.length) return err('Tick ít nhất một loại bài làm trong tuần, hoặc xóa số bài.');
    const num = (i, max) => { const z = $(i), n = Math.floor(Number(z.value)); return z.disabled || !(n > 0) ? 0 : Math.min(n, max); }, st = $('new-state').value, mode = $('new-fee').value, btn = $('class-form').querySelector('[type=submit]'), fresh = !x || d.fresh; btn.disabled = true;
    try {
      let id = x && x.id;
      if (id) { const u = await c.from('classes').update({ class_code: code, class_name: name, group_code: group }).eq('id', id); if (u.error) throw u.error; }
      else { const r = await c.from('classes').insert({ class_code: code, class_name: name, group_code: group, is_active: st === 'active' }).select('id').single(); if (r.error) throw r.error; id = r.data.id; d.x = { id, class_code: code }; d.fresh = true; /* bước sau lỗi thì bấm Lưu lại không tạo thêm lớp */ }
      /* chỉ ghi mục có thay đổi */
      if (fresh || st !== d.state) await setState(id, st, d.page);
      if ((d.program || '') !== program) await put('class_programs', id, program);
      if (was != null && extra().join() !== was) { const r = await c.rpc('class_more_set', { p_class_id: id, p_codes: extra() }); if (r.error) throw r.error; was = extra().join(); }
      if ((d.ses ? 'session' : 'monthly') !== mode) await fee(id, mode);
      if (mode !== 'session') { const m = num('new-month', 31), w = num('new-week', 7); if (m !== (Number(d.month) || 0)) await put('class_month_sessions', id, m); if (w !== (Number(d.week) || 0)) await put('class_week_sessions', id, w); }
      if (goal0 !== undefined && goalKey(goalNew) !== goalKey(goal0)) { await edit(GOAL, v => { if (goalNew) v[id] = goalNew; else delete v[id]; }); goal0 = goalNew; }
      const f = d.fund || {}, next = GBFund.setup(f.from ? f : null, fOn, fR); if (fOn !== !!f.on || fOn && JSON.stringify(next.rates) !== JSON.stringify(GBFund.sorted(f))) await GBFund.save(c, id, z => GBFund.setup(z, fOn, fR));
      const g = $('new-game').checked; if (g !== !!(d.game || {}).on) await GBGame.save(c, id, z => GBGame.setup(z, g));
      close(); await saved(); LMS.toast(fresh ? 'Đã thêm lớp.' : 'Đã cập nhật lớp.');
    } catch (er) { err(LMS.friendlyError(er)); } finally { btn.disabled = false; }
  }
  /* Xóa lớp (Bảo chốt 25/12/2026): chỉ xóa được lớp chưa có dữ liệu thật; còn học viên, đã điểm danh, đã có bài thì chỉ Lưu trữ, giống deleteClass ở index.js */
  async function del() {
    const x = d.x, btn = $('class-del'); if (!x) return; const id = x.id; err(''); btn.disabled = true;
    try {
      const R = await Promise.all([c.from('students').select('id').eq('class_id', id), c.from('attendance').select('session_id,sessions!inner(class_id)').eq('sessions.class_id', id).limit(1), c.from('sessions').select('id').eq('class_id', id)]); for (const r of R) if (r.error) throw r.error; const [st, at, ss] = R;
      if (st.data.length) return err('Lớp còn ' + st.data.length + ' học viên (kể cả lưu trữ). Chuyển các em sang lớp khác, hoặc chọn Lưu trữ.');
      if (at.data.length) return err('Lớp đã có điểm danh, xóa sẽ mất lịch sử của học viên. Chọn Lưu trữ.');
      if (!(await LMS.confirm('Xóa hẳn lớp "' + x.class_code + '"' + (ss.data.length ? ' và ' + ss.data.length + ' buổi trên lịch' : '') + '? Không khôi phục được.', { ok: 'Xóa lớp', danger: true }))) return;
      const r = await c.from('classes').delete().eq('id', id); if (r.error) { if (r.error.code === '23503') return err('Lớp đã có bài tập hoặc bài nộp nên không xóa được. Chọn Lưu trữ.'); throw r.error; }
      /* dọn cài đặt riêng của lớp, không dọn được cũng không sao */
      for (const k of ['class_programs', MORE, 'class_month_sessions', 'class_week_sessions', GOAL, 'class_tuition_rules', PLAN, GBFund.KEY, GBGame.KEY]) try { await put(k, id, null); } catch (_) { /* bỏ qua */ }
      close(); LMS.toast('Đã xóa lớp ' + x.class_code + '.'); await gone();
    } catch (er) { err(LMS.friendlyError(er)); } finally { btn.disabled = false; }
  }
  $('class-form').addEventListener('submit', save); $('class-del').addEventListener('click', del); $('class-cancel').addEventListener('click', close); $('class-dlg').addEventListener('click', e => { if (e.target === $('class-dlg')) close(); });
  $('new-fund').addEventListener('change', e => { $('fund-box').hidden = !e.target.checked; }); $('fund-rates').addEventListener('input', e => { if (e.target.matches('.fr-a')) e.target.value = dots(e.target.value); }); $('fund-add').addEventListener('click', () => { row({ amount: 0, from: today() }); [...document.querySelectorAll('.fr-a')].pop().focus(); });
  $('new-code').addEventListener('input', drawProg); $('new-program').addEventListener('click', () => openProg($('np-list').hidden));
  $('np-list').addEventListener('click', e => { const b = e.target.closest('[data-np]'); if (!b || b.disabled) return; const i = b.dataset.np, on = b.getAttribute('aria-checked') !== 'true'; PL[i].c.forEach(x => more[on ? 'add' : 'delete'](x)); drawProg(); $('np-list').querySelector(`[data-np="${i}"]`).focus(); });
  $('new-goal').addEventListener('input', goalShow); $('goal-on').addEventListener('click', e => { const b = e.target.closest('[data-goal]'); if (!b) return; const k = b.dataset.goal; goalT[goalT.has(k) ? 'delete' : 'add'](k); goalShow(); $('goal-on').querySelector(`[data-goal="${k}"]`).focus(); });
  ['new-fee', 'new-month', 'new-week'].forEach(i => $(i).addEventListener('input', sync));
  /* Nhóm lớp ở danh sách Lớp học và cửa sổ Đổi lớp (Bảo chốt 01/01/2027): theo mã lớp, không theo chương trình vì một lớp học được nhiều chương trình; mã lớp không nói được thì theo chương trình chính */
  const GROUPS = [['Global Success THCS', '#1D5FBF'], ['Global Success THPT', '#B91C1C'], ['Luyện Thi IELTS', '#0F766E'], ['Luyện Thi TOEIC', '#C2410C'], ['Giao Tiếp', '#56700F'], ['Lớp khác', '#5F6B7A']];
  const groupOf = (code, program) => { const b = baseOf(code)[0] || '', g = /^GS(\d+)$/.exec(b); return g ? (+g[1] < 10 ? 'Global Success THCS' : 'Global Success THPT') : ({ IE: 'Luyện Thi IELTS', TO: 'Luyện Thi TOEIC', GT: 'Giao Tiếp' })[b] || ({ ac12: 'Global Success THPT', ielts: 'Luyện Thi IELTS', toeic: 'Luyện Thi TOEIC', comm: 'Giao Tiếp' })[program] || 'Lớp khác'; };
  const groups = l => GROUPS.map(([t, color]) => ({ t, color, list: l.filter(x => groupOf(x.class_code, x.program) === t) })).filter(g => g.list.length);
  /* chương trình học thêm ngoài chương trình của nhóm, ghi cạnh mã lớp ở danh sách Lớp học (Bảo chốt 01/01/2027): AC12 có sẵn TN THPT, V-ACT; lớp khác lấy theo ô tick ở Sửa lớp */
  const PC = { TN: '#BE3A6E', DGNL: '#0E7490', IE: '#0F766E', TO: '#C2410C', GT: '#56700F' };
  const extras = (code, more) => { const l = baseOf(code).concat(Array.isArray(more) ? more : []); return PL.filter(p => l.slice(1).some(x => p.c.includes(x) && x !== l[0])).map(p => ({ t: p.t.replace('Global Success', 'GS'), s: p.c[0] === 'TN' ? 'TN' : p.t.replace('Global Success', 'GS'), color: PC[p.c[0]] || '#1D5FBF' })); };
  window.GBClass = { open, groups, extras };
})();
