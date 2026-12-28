/* Cửa sổ Thêm lớp, Sửa lớp, một bản dùng chung cho danh sách Lớp học (classes.html) và trang chi tiết lớp (class.html) (Bảo yêu cầu 28/12/2026).
   Nạp ngay trong <body>, sau lms.js, lms-fund.js, lms-game.js. Mở: GBClass.open(c, d, saved, gone); d = {all: các lớp, x: lớp đang sửa (trống là thêm lớp), state, program, page, ses, month, week, fund, game} */
(function () {
  const $ = id => document.getElementById(id);
  document.currentScript.insertAdjacentHTML('beforebegin', `<style>
  .fund-r{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px}.fund-add{min-height:36px;padding:0;border:0;background:none;color:#16181D;font:inherit;font-size:13px;font-weight:700;text-decoration:underline;text-underline-offset:4px;cursor:pointer}
  .dlg .fund-ck{display:flex!important;align-items:center;gap:10px;min-height:44px;margin:4px 0;font-size:15px;font-weight:600;cursor:pointer}.fund-ck input{width:20px;height:20px;accent-color:#16181D}
</style>
<div id="class-dlg" class="dlg" hidden role="dialog" aria-modal="true" aria-labelledby="class-dlg-title"><form id="class-form" class="card" novalidate><h2 id="class-dlg-title">Thêm lớp</h2><input type="hidden" id="class-eid"><label for="new-code">Mã lớp</label><input id="new-code" class="field" required><label for="new-name">Tên lớp</label><input id="new-name" class="field"><label for="new-group">Nhóm</label><input id="new-group" class="field" placeholder="Tùy chọn" autocomplete="off"><label for="new-program">Chương trình</label><select id="new-program" class="field"><option value="">Chưa gắn chương trình</option><option value="gs">Global Success</option><option value="ac12">V-ACT &amp; TN THPT</option><option value="ielts">IELTS</option><option value="toeic">TOEIC</option><option value="comm">Giao tiếp</option><option value="all">Tất cả</option></select><label for="new-state">Trạng thái</label><select id="new-state" class="field"><option value="active">Đang học</option><option value="archived">Lưu trữ</option></select><label for="new-fee">Học phí</label><select id="new-fee" class="field"><option value="monthly">Theo tháng</option><option value="session">Theo buổi</option></select><label for="new-month">Buổi/tháng</label><input id="new-month" class="field" type="number" min="1" max="31" inputmode="numeric" placeholder="Chỉ nhập một trong hai"><label for="new-week">Buổi/tuần</label><input id="new-week" class="field" type="number" min="1" max="7" inputmode="numeric" placeholder="Chỉ nhập một trong hai"><label class="fund-ck"><input type="checkbox" id="new-fund"><span>Có quỹ lớp</span></label><div id="fund-box" hidden><div id="fund-rates"></div><button type="button" id="fund-add" class="fund-add">+ Thêm mức góp</button></div><label class="fund-ck"><input type="checkbox" id="new-game"><span>Có điểm game</span></label><div class="err" id="class-err" role="alert"></div><div class="acts"><button class="btn-primary" type="submit">Lưu lớp</button><button class="btn-soft" type="button" id="class-cancel">Hủy</button><button class="btn-danger" type="button" id="class-del" hidden>Xóa lớp</button></div></form></div>`);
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
    if (x) { $('new-code').value = x.class_code; $('new-name').value = x.class_name || ''; $('new-group').value = x.group_code || ''; $('new-program').value = d.program || ''; $('new-state').value = d.state; $('new-fee').value = d.ses ? 'session' : 'monthly'; $('new-month').value = d.month || ''; $('new-week').value = d.week || ''; }
    const f = d.fund || {}; $('new-fund').checked = !!f.on; $('fund-rates').innerHTML = ''; (f.from ? GBFund.sorted(f) : FUND0).forEach(row); $('fund-box').hidden = !f.on; $('new-game').checked = !!(d.game || {}).on;
    sync(); const w = $('class-dlg'); w.hidden = false; LMS.modal(w, { onClose: () => { w.hidden = true; } }); $('new-code').focus();
  }
  async function save(e) {
    e.preventDefault(); err(''); const x = d.x, code = $('new-code').value.trim(), name = $('new-name').value.trim() || code, program = $('new-program').value, group = $('new-group').value.trim() || null;
    if (!code) return err('Nhập mã lớp.'); if (d.all.some(y => y.class_code.toLowerCase() === code.toLowerCase() && !(x && y.id === x.id))) return err('Mã lớp này đã có.');
    const fOn = $('new-fund').checked, fR = readFund(), bad = !fOn ? '' : !fR.length ? 'Nhập số tiền góp mỗi tuần.' : fR.some(r => !r.from) ? 'Chọn ngày bắt đầu của từng mức góp.' : new Set(fR.map(r => GBFund.monday(r.from))).size < fR.length ? 'Hai mức góp đang cùng một tuần.' : ''; if (bad) return err(bad);
    const num = (i, max) => { const z = $(i), n = Math.floor(Number(z.value)); return z.disabled || !(n > 0) ? 0 : Math.min(n, max); }, st = $('new-state').value, mode = $('new-fee').value, btn = $('class-form').querySelector('[type=submit]'), fresh = !x || d.fresh; btn.disabled = true;
    try {
      let id = x && x.id;
      if (id) { const u = await c.from('classes').update({ class_code: code, class_name: name, group_code: group }).eq('id', id); if (u.error) throw u.error; }
      else { const r = await c.from('classes').insert({ class_code: code, class_name: name, group_code: group, is_active: st === 'active' }).select('id').single(); if (r.error) throw r.error; id = r.data.id; d.x = { id, class_code: code }; d.fresh = true; /* bước sau lỗi thì bấm Lưu lại không tạo thêm lớp */ }
      /* chỉ ghi mục có thay đổi */
      if (fresh || st !== d.state) await setState(id, st, d.page);
      if ((d.program || '') !== program) await put('class_programs', id, program);
      if ((d.ses ? 'session' : 'monthly') !== mode) await fee(id, mode);
      if (mode !== 'session') { const m = num('new-month', 31), w = num('new-week', 7); if (m !== (Number(d.month) || 0)) await put('class_month_sessions', id, m); if (w !== (Number(d.week) || 0)) await put('class_week_sessions', id, w); }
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
      for (const k of ['class_programs', 'class_month_sessions', 'class_week_sessions', 'class_tuition_rules', PLAN, GBFund.KEY, GBGame.KEY]) try { await put(k, id, null); } catch (_) { /* bỏ qua */ }
      close(); LMS.toast('Đã xóa lớp ' + x.class_code + '.'); await gone();
    } catch (er) { err(LMS.friendlyError(er)); } finally { btn.disabled = false; }
  }
  $('class-form').addEventListener('submit', save); $('class-del').addEventListener('click', del); $('class-cancel').addEventListener('click', close); $('class-dlg').addEventListener('click', e => { if (e.target === $('class-dlg')) close(); });
  $('new-fund').addEventListener('change', e => { $('fund-box').hidden = !e.target.checked; }); $('fund-rates').addEventListener('input', e => { if (e.target.matches('.fr-a')) e.target.value = dots(e.target.value); }); $('fund-add').addEventListener('click', () => { row({ amount: 0, from: today() }); [...document.querySelectorAll('.fr-a')].pop().focus(); });
  ['new-fee', 'new-month', 'new-week'].forEach(i => $(i).addEventListener('input', sync));
  window.GBClass = { open };
})();
