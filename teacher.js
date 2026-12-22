(function () {
    'use strict';
    const $ = id => document.getElementById(id), esc = LMS.esc, icons = () => { if (window.lucide) lucide.createIcons(); };
    const DAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const BASE_MONDAY = new Date(2026, 8, 7);
    const STATUS = { planned: ['Sắp tới', 'bg-slate-100 text-slate-600'], done: ['Đã học', 'bg-emerald-50 text-emerald-700'], cancel: ['Hủy', 'bg-rose-50 text-rose-700'],
      makeup: ['Học bù', 'bg-sky-50 text-sky-700'], holiday: ['Nghỉ lễ', 'bg-slate-100 text-slate-600'], cancel_free: ['Hủy', 'bg-slate-100 text-slate-600'] };
    const pad = n => String(n).padStart(2, '0');
    const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const dOf = k => new Date(k + 'T00:00:00');
    const fmtDay = k => { const d = dOf(k); return DAY[d.getDay()] + ', ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
    function mondayKey(d) { const dow = d.getDay() === 0 ? 6 : d.getDay() - 1; return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow)); }
    function errText(e) {
      const m = (e && e.message) || '';
      if (/student_not_found/.test(m)) return 'Mã học viên chưa đúng hoặc đã bị tạm ngưng. Hỏi lại giáo viên để lấy link mới.';
      if (/assignment_not_found/.test(m)) return 'Bài này hiện không mở.';
      return LMS.friendlyError(e);
    }
    function restoreHeaderActions() { const tools = document.querySelector('.header-tools'); if (tools) ['btn-home','btn-class','btn-mode','btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); }); document.body.classList.remove('student-dashboard-view'); }
    function showError(msg) { restoreHeaderActions(); $('app').innerHTML = `<div class="narrow"><div class="card text-center"><p class="text-sm text-rose-700">${esc(msg)}</p></div></div>`; $('hello').textContent = 'gblearning'; $('hello-sub').textContent = ''; }
    const S = { c: null };

    /* ---------- Giáo viên: lịch dạy theo ngày (teacher.html/YYYY-MM-DD) ---------- */
    const T = { cache: new Map(), allStu: null, authed: false, nextAt: 0, subOpen: new Set(), dayClosed: new Set(), dayOpenM: new Set(), pick: null, slotOpen: new Set(), on: false, bound: false, view: 'day', monday: '', date: '', openFor: '', open: new Set(), sess: [], mats: [], asg: [], next: null, sub: null, stu: {}, icDone: {}, libPos: {}, icBusy: new Set() };
    const addDays = (k, n) => { const d = dOf(k); d.setDate(d.getDate() + n); return ymd(d); };
    const hhmm = t => String(t || '').slice(0, 5);
    const safeUrl = u => /^\s*javascript:/i.test(u || '') ? '#' : (u || '#');

    async function fetchWeek(monday) {
      const sun = addDays(monday, 6);
      const cols = 'id,class_id,session_no,session_date,start_time,end_time,status,lesson,homework,note,mode,classes(class_code,class_name)';
      const qs = c => S.c.from('sessions').select(c).gte('session_date', monday).lte('session_date', sun).order('session_date').order('start_time');
      const [a0, b, c] = await Promise.all([
        qs(cols),
        S.c.from('week_materials').select('id,kind,skill,title,url,class_ids,sort_order,session_dates').eq('week_start', monday).order('sort_order').order('id'),
        S.c.from('assignment_classes').select('assignment_id,class_id,due_at,assignments(assignment_name,assignment_code,kind,page_path,skill)').eq('week_start', monday).eq('is_active', true)
      ]);
      let a = a0;
      if (a.error && /homework/i.test(a.error.message || '')) a = await qs(cols.replace('homework,', ''));
      for (const r of [a, b, c]) if (r.error) throw r.error;
      return { sess: a.data || [], mats: b.data || [], asg: c.data || [] };
    }
    function loadStudents(force) {
      if (!force && T.allStu) return T.allStu;
      T.allStu = Promise.resolve(S.c.from('students').select('id,student_name,class_id').eq('is_active', true).neq('student_code', '0000').order('student_name')).then(r => { if (r.error) { T.allStu = null; throw r.error; } return r.data || []; });
      return T.allStu;
    }
    async function loadTeacherWeek(monday, force) {
      if (!force && T.monday === monday) return;
      if (force) T.cache.delete(monday);
      const [w, stu] = await Promise.all([T.cache.has(monday) ? T.cache.get(monday) : fetchWeek(monday), loadStudents(force)]);
      T.cache.set(monday, w);
      T.stu = {}; const cids = new Set(w.sess.map(x => x.class_id));
      stu.forEach(x => { if (cids.has(x.class_id)) (T.stu[x.class_id] = T.stu[x.class_id] || []).push(x); });
      T.monday = monday; T.sess = w.sess; T.mats = w.mats; T.asg = w.asg;
    }
    function prefetchWeeks(monday) {
      [addDays(monday, -7), addDays(monday, 7)].forEach(m => { if (!T.cache.has(m)) fetchWeek(m).then(w => { if (!T.cache.has(m)) T.cache.set(m, w); }).catch(() => {}); });
    }
    /* Lớp gần nhất sắp tới (xuyên các tuần) */
    async function loadNext() {
      try {
        const now = new Date(), k = ymd(now), h = pad(now.getHours()) + ':' + pad(now.getMinutes());
        const r = await S.c.from('sessions').select('id,class_id,session_date,start_time,end_time,status,classes(class_code,class_name)').gte('session_date', k).in('status', ['planned', 'makeup']).order('session_date').order('start_time').limit(12);
        if (r.error) throw r.error;
        const n = (r.data || []).find(s => s.session_date > k || hhmm(s.end_time) > h);
        if (!n) { T.next = null; T.nextAt = Date.now(); return; }
        T.next = { s: n }; T.nextAt = Date.now();
      } catch (e) { T.next = null; }
    }

    /* Bài nộp: ai đã nộp / chưa nộp các bài online được giao trong tuần */
    async function loadSubs() {
      const ids = [...new Set(T.asg.map(x => x.assignment_id))], cids = [...new Set(T.asg.map(x => x.class_id))];
      if (!ids.length) { T.sub = { students: [], subs: [], writing: [], classes: [] }; return; }
      const [st, sb, wr, cl] = await Promise.all([
        S.c.from('students').select('id,student_name,student_code,class_id').in('class_id', cids).eq('is_active', true).order('student_name'),
        S.c.from('submissions').select('assignment_id,student_id,score,submitted_at,is_late,attempt_no,counts_for_score,part').in('assignment_id', ids),
        S.c.from('writing_submissions').select('assignment_id,student_id,part,is_late,band,submitted_at').in('assignment_id', ids),
        S.c.from('classes').select('id,class_code,class_name').in('id', cids)
      ]);
      for (const r of [st, sb, wr, cl]) if (r.error) throw r.error;
      T.sub = { students: st.data || [], subs: sb.data || [], writing: wr.data || [], classes: cl.data || [] };
    }
    /* Chấm điểm: lưu vào bảng grades (mỗi học viên một dòng cho mỗi bài) */
    const BAND_L = [[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5]];
    const BAND_R = [[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5]];
    const toBand = (n, tb) => { for (const [m, b] of tb) if (n >= m) return b; return n >= 1 ? 2 : 0; };
    /* Tổng điểm = lần nộp đầu tiên của từng part cộng lại */
    const sumFirst = rows => { const m = new Map(); rows.filter(r => r.score != null).forEach(r => { const k = r.part == null ? 0 : r.part, o = m.get(k); if (!o || (r.attempt_no || 1) < (o.attempt_no || 1)) m.set(k, r); }); return m.size ? [...m.values()].reduce((t, r) => t + Number(r.score), 0) : null; };
    async function tGrade(aid, stid) {
      const xs = T.asg.find(x => x.assignment_id === aid);
      let a = xs && xs.assignments, D = T.sub, st = D && D.students.find(z => z.id === stid), wk = T.monday || null;
      /* Mở từ link Telegram (teacher.html#grade/<bài>/<học viên>): bài có thể không thuộc tuần đang xem, nên tự tải */
      if (!a || !st) {
        const [ra, rs, rb] = await Promise.all([
          S.c.from('assignments').select('assignment_name,assignment_code,kind,page_path,skill').eq('id', aid).maybeSingle(),
          S.c.from('students').select('id,student_name,student_code,class_id').eq('id', stid).maybeSingle(),
          S.c.from('submissions').select('assignment_id,student_id,score,submitted_at,is_late,attempt_no,counts_for_score,part').eq('assignment_id', aid).eq('student_id', stid)
        ]);
        if (!ra.data || !rs.data) { LMS.toast('Không tìm thấy bài hoặc học viên.'); return; }
        a = ra.data; st = rs.data;
        const [rc, rw] = await Promise.all([
          S.c.from('classes').select('id,class_code,class_name').eq('id', st.class_id).maybeSingle(),
          S.c.from('assignment_classes').select('week_start').eq('assignment_id', aid).eq('class_id', st.class_id).order('week_start', { ascending: false }).limit(1)
        ]);
        D = { students: [st], subs: rb.data || [], writing: [], classes: rc.data ? [rc.data] : [] };
        if (rw.data && rw.data[0]) wk = rw.data[0].week_start;
      }
      const cls = D.classes.find(c => c.id === st.class_id) || {}, code = cls.class_code || '';
      const nm = ((a.skill || '') + ' ' + (a.assignment_name || '')).toLowerCase();
      const prog = /^IE/i.test(code) ? 'ielts' : /^AC12/i.test(code) ? 'ac12' : /^TO/i.test(code) ? 'toeic' : 'gs';
      const skill = /writing/.test(nm) ? 'writing' : /listening/.test(nm) ? 'listening' : /reading/.test(nm) ? 'reading' : (a.skill || '');
      const tot0 = sumFirst(D.subs.filter(r => r.assignment_id === aid && r.student_id === stid)), first = tot0 != null ? { score: tot0 } : null;
      const old = await S.c.from('grades').select('*').eq('student_id', stid).eq('assignment_id', aid).maybeSingle();
      const g = (old && old.data) || {}, cr = g.criteria || {};
      const inp = (id, label, val, extra) => `<label class="gr-f"><span>${label}</span><input id="${id}" type="number" inputmode="decimal" value="${val == null ? '' : val}" ${extra || ''}></label>`;
      let body = '';
      if (prog === 'ielts' && skill === 'writing') {
        body = `<div class="gr-grid">${inp('gr-tr', 'Task response', cr.tr, 'step="0.5" min="0" max="9"')}${inp('gr-cc', 'Coherence and cohesion', cr.cc, 'step="0.5" min="0" max="9"')}${inp('gr-lr', 'Lexical resource', cr.lr, 'step="0.5" min="0" max="9"')}${inp('gr-gra', 'Grammatical range and accuracy', cr.gra, 'step="0.5" min="0" max="9"')}</div>${inp('gr-band', 'Overall band', g.band, 'step="0.5" min="0" max="9"')}`;
      } else if (prog === 'ielts') {
        body = `<div class="gr-grid">${inp('gr-score', 'Số câu đúng (/40)', g.score != null ? g.score : (first ? first.score : ''), 'step="1" min="0" max="40"')}${inp('gr-band', 'Band', g.band, 'step="0.5" min="0" max="9"')}</div><button type="button" class="btn-soft" id="gr-conv">Quy đổi sang band${skill === 'reading' ? ' (Academic)' : ''}</button>`;
      } else if (prog === 'gs') {
        body = `<div class="gr-grid">${inp('gr-score', 'Điểm (thang 10)', g.score, 'disabled')}</div><p class="gr-note">Thang điểm Global Success chưa chốt nên ô này đang khóa.</p>`;
      } else {
        body = `<div class="gr-grid">${inp('gr-score', 'Số câu đúng', g.score != null ? g.score : (first ? first.score : ''), 'step="1" min="0"')}${inp('gr-total', 'Tổng số câu', g.total, 'step="1" min="0"')}</div>`;
      }
      /* Cách làm bài (mock-track.js): chỉ để giáo viên xem, học viên không thấy */
      if (skill !== 'writing' && window.GBTrack) {
        try {
          const rt = await S.c.from('submissions').select('part,attempt_no,duration_seconds,trk:answers->trk').eq('student_id', stid).eq('assignment_id', aid).eq('counts_for_score', true);
          const rows = (rt && rt.data) || [];
          if (rows.length) {
            const q = {}, ev = []; let secs = 0, tab = 0, away = 0, notes = 0, hl = 0, any = false;
            rows.forEach(x => { secs += x.duration_seconds || 0; const t = x.trk; if (!t) return; any = true; Object.assign(q, t.q || {}); ev.push(...(t.ev || [])); tab = Math.max(tab, t.tab || 0); away = Math.max(away, t.away || 0); notes = Math.max(notes, t.notes || 0); hl = Math.max(hl, t.hl || 0); });
            const v = window.GBTrack.review(any ? { q, ev, tab, away, notes, hl, secs } : null, secs);
            const lab = { ok: 'Bình thường', watch: 'Cần xem', warn: 'Nghi ngờ', none: 'Chưa có số liệu' }[v.level] || '';
            const fl = v.flags.length ? '<ul>' + v.flags.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
            const nums = v.mins == null ? '' : `<p>${v.mins} phút làm bài${v.avg != null ? ' · ' + v.avg + ' giây mỗi câu' : ''}${v.changes != null ? ' · đổi đáp án ' + v.changes + ' lần' : ''}${v.tabs != null ? ' · rời tab ' + v.tabs + ' lần' : ''}${v.notes != null ? ' · ' + v.notes + ' ghi chú' : ''}</p>`;
            body += `<div class="gr-trk gr-trk-${v.level}"><b>Cách làm bài: ${lab}</b>${nums}${fl}</div>`;
          }
        } catch (e) { /* không có số liệu thì bỏ qua */ }
      }
      body += `<label class="gr-f"><span>Nhận xét</span><textarea id="gr-fb" rows="4">${esc(g.feedback || '')}</textarea></label><div class="gr-act"><button type="button" class="btn-soft" id="gr-save">Lưu điểm</button></div>`;
      const old2 = document.getElementById('gm-modal'); if (old2) old2.remove();
      const m = document.createElement('div'); m.id = 'gm-modal';
      m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true"><div class="gm-head"><span class="gm-title"><i data-lucide="pencil-line"></i>${esc(st.student_name)} · ${esc(a.assignment_name)}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body gr-body">${body}</div></div>`;
      m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-gm-close]')) m.remove(); });
      document.body.appendChild(m); if (window.lucide) window.lucide.createIcons();
      const $g = id => m.querySelector('#' + id), val = id => { const el = $g(id); return el && el.value !== '' ? Number(el.value) : null; };
      if ($g('gr-conv')) $g('gr-conv').onclick = () => { const n = val('gr-score'); if (n == null) return; $g('gr-band').value = toBand(n, skill === 'reading' ? BAND_R : BAND_L); };
      ['gr-tr', 'gr-cc', 'gr-lr', 'gr-gra'].forEach(id => { if ($g(id)) $g(id).oninput = () => { const v = ['gr-tr', 'gr-cc', 'gr-lr', 'gr-gra'].map(val); if (v.every(x => x != null)) $g('gr-band').value = Math.round(v.reduce((p, q) => p + q, 0) / 4 * 2) / 2; }; });
      $g('gr-save').onclick = async () => {
        const row = { student_id: stid, assignment_id: aid, week_start: wk, skill: skill || null, source: 'manual', feedback: ($g('gr-fb').value || '').trim() || null, graded_at: new Date().toISOString() };
        if ($g('gr-score')) row.score = val('gr-score'); if ($g('gr-total')) row.total = val('gr-total'); if ($g('gr-band')) row.band = val('gr-band');
        if ($g('gr-tr')) row.criteria = { tr: val('gr-tr'), cc: val('gr-cc'), lr: val('gr-lr'), gra: val('gr-gra') };
        const r = await S.c.from('grades').upsert(row, { onConflict: 'student_id,assignment_id' });
        if (r.error) { LMS.toast('Không lưu được: ' + r.error.message); return; }
        LMS.toast('Đã lưu điểm'); m.remove();
      };
    }
    /* Duyệt toàn bộ: ghi điểm tự chấm vào grades cho mọi học viên đã nộp mà chưa có điểm. Không đè điểm đã chấm tay. Writing bỏ qua (cần chấm band). */
    async function approveAll() {
      const D = T.sub; if (!D) return;
      const ids = [...new Set(T.asg.map(x => x.assignment_id))];
      const ex = await S.c.from('grades').select('student_id,assignment_id').in('assignment_id', ids);
      if (ex.error) { LMS.toast('Không đọc được điểm: ' + ex.error.message); return; }
      const have = new Set((ex.data || []).map(r => r.assignment_id + '|' + r.student_id)), rows = [], seen = new Set();
      for (const x of T.asg) {
        const a = x.assignments; if (!a) continue;
        const cls = D.classes.find(c => c.id === x.class_id) || {}, code = cls.class_code || '';
        if (code.includes('Teacher')) continue;
        const nm = ((a.skill || '') + ' ' + (a.assignment_name || '')).toLowerCase();
        if (/writing/.test(nm)) continue;
        const ac12 = /^AC12/i.test(code), skill = ac12 ? (/dgnl|đgnl|v-act/.test(nm) ? 'dgnl' : /thpt|tn /.test(nm) ? 'thpt' : (a.skill || '')) : /listening/.test(nm) ? 'listening' : /reading/.test(nm) ? 'reading' : (a.skill || '');
        const ielts = /^IE/i.test(code);
        for (const st of D.students.filter(z => z.class_id === x.class_id)) {
          const k = x.assignment_id + '|' + st.id; if (have.has(k) || seen.has(k)) continue;
          const tot = sumFirst(D.subs.filter(r => r.assignment_id === x.assignment_id && r.student_id === st.id)); if (tot == null) continue;
          seen.add(k);
          const row = { student_id: st.id, assignment_id: x.assignment_id, week_start: (T.monday || null), skill: skill || null, source: 'manual', score: tot, graded_at: new Date().toISOString() };
          if (ielts && (skill === 'reading' || skill === 'listening')) row.band = toBand(tot, skill === 'reading' ? BAND_R : BAND_L);
          rows.push(row);
        }
      }
      if (!rows.length) { LMS.toast('Không có bài nào cần duyệt thêm'); return; }
      if (!(await LMS.confirm('Duyệt điểm cho ' + rows.length + ' bài nộp chưa có điểm? Điểm đã chấm tay được giữ nguyên.', { ok: 'Duyệt toàn bộ' }))) return;
      const r = await S.c.from('grades').upsert(rows, { onConflict: 'student_id,assignment_id' });
      if (r.error) { LMS.toast('Không duyệt được: ' + r.error.message); return; }
      LMS.toast('Đã duyệt điểm ' + rows.length + ' bài');
    }
    const num = v => Number.isInteger(v) ? String(v) : v.toFixed(1);
    /* In-class: file dạy trên lớp (chỉ giáo viên), gom theo chương trình và Đề/Unit; lấy từ week_materials kind slide và kho (library_items có url) */
    async function loadInclass() {
      const [a, b, cs, cl] = await Promise.all([S.c.from('week_materials').select('title,url,week_start,class_ids').eq('kind', 'slide'), S.c.from('library_items').select('title,url,program,group_label,group_order,assignment_id'), S.c.from('class_settings').select('class_id,is_archived'), S.c.from('classes').select('id,is_active,class_code')]);
      for (const r of [a, b]) if (r.error) throw r.error;
      /* Lớp lưu trữ (hoặc đã tắt) không có In-class: bỏ slide chỉ giao cho lớp lưu trữ, bỏ buổi của lớp lưu trữ ở tab Dạy tuần này */
      const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id).concat((cl.data || []).filter(x => x.is_active === false).map(x => x.id)));
      T.icArch = arch;
      T.icDone = {}; T.icAllCls = (cl.data || []).filter(x => x.is_active && !arch.has(x.id)).map(x => ({ class_id: x.id, classes: { class_code: x.class_code } }));
      const seen = {}, out = [], lib = b.data || [];
      a.data = (a.data || []).filter(x => !(x.class_ids || []).length || (x.class_ids || []).some(id => !arch.has(id)));
      T.libPos = {}; lib.forEach(x => { if (x.assignment_id) T.libPos[x.assignment_id] = { prog: x.program, group: x.group_label }; });
      lib.filter(x => x.url).concat(a.data || []).forEach(x => { const u = String(x.url || ''); if (!u || seen[u]) return; seen[u] = 1; out.push(Object.assign({}, x, icPlace(u, x))); });
      T.ic = out;
    }
    /* Số học sinh của lớp đã làm bài (Mock hoặc Practice) thuộc từng Đề/Unit trong kho: để chọn đề dạy chưa ai làm */
    async function loadIcDone(cid) {
      const stu = (await loadStudents()).filter(x => x.class_id === cid), ids = stu.map(x => x.id), key = String(cid);
      if (!ids.length) { T.icDone[key] = { n: 0, g: {} }; return; }
      const [a, b] = await Promise.all([S.c.from('submissions').select('assignment_id,student_id').in('student_id', ids), S.c.from('writing_submissions').select('assignment_id,student_id').in('student_id', ids)]);
      const g = {}; (a.data || []).concat(b.data || []).forEach(r => { const p = T.libPos[r.assignment_id]; if (!p) return; const k = p.prog + '|' + p.group; (g[k] = g[k] || new Set()).add(r.student_id); });
      T.icDone[key] = { n: ids.length, g: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.size])) };
    }
    const icProgsOf = code => { const c = String(code || '').toUpperCase(), m = /^AC0*(\d+)/.exec(c); return m ? (+m[1] === 12 ? ['GS12', 'TN', 'DGNL'] : ['GS' + +m[1]]) : /^IE/.test(c) ? ['IE'] : /^TO/.test(c) ? ['TO'] : /^GT/.test(c) ? ['GT'] : []; };
    function icPlace(u, x) {
      const t = decodeURIComponent(u).toLowerCase(), p2 = n => String(+n).padStart(2, '0'); let m;
      const sk = (/(reading|listening|writing|speaking)/.exec(t) || [])[1];
      const skill = sk ? sk[0].toUpperCase() + sk.slice(1) : '';
      if (x.program && x.group_label) return { prog: x.program, group: x.group_label, order: x.group_order || 0, skill };
      if ((m = /ielts0*(\d+)/.exec(t))) return { prog: 'IE', group: 'Đề ' + p2(m[1]), order: +m[1] * 10, skill };
      if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(t))) return { prog: m[1].toUpperCase(), group: 'Đề ' + p2(m[2]), order: +m[2] * 10, skill };
      if (/ac12-ck1/.test(t)) return { prog: 'GS12', group: 'Review Cuối kì 1', order: 55, skill };
      if ((m = /toeic-hk1-\d+(?:-0*(\d+))?/.exec(t))) return { prog: 'TO', group: 'Ôn tập HK1', order: 900, skill: 'Đề ' + p2(m[1] || 1) };
      if ((m = /toeic0*(\d+)/.exec(t))) return { prog: 'TO', group: 'Đề ' + p2(m[1]), order: +m[1] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)\d?-u0*(\d+)/.exec(t))) return { prog: 'GS' + m[1], group: 'Unit ' + p2(m[2]), order: +m[2] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)-hk1/.exec(t))) return { prog: 'GS' + m[1], group: 'Review Cuối kì 1', order: 65, skill };
      if (/\/gt\//.test(t)) { m = /gt0*\d+-0*(\d+)/.exec(t); return { prog: 'GT', group: m ? 'Chủ đề ' + p2(m[1]) : 'Chủ đề', order: m ? +m[1] * 10 : 999, skill }; }
      return { prog: 'Khác', group: 'Khác', order: 0, skill };
    }
    /* Phần In-class dùng chung cho tab In-class và Lịch dạy */
    const icPS = () => window.GBLibPrograms ? window.GBLibPrograms.DEFAULT_PROGRAMS : [], icName = c => (icPS().find(x => x.code === c) || { name: c }).name;
    const dShort = d => { const n = dOf(d).getDay(); return n ? 'T' + (n + 1) : 'CN'; };
    function link(x, alt) { const href = safeUrl(x.url) + (x.url.includes('?') ? '&' : '?') + 's=0000'; return `<a class="t-ic-file" href="${esc(href)}" target="_blank" rel="noopener"><i data-lucide="monitor-play"></i><span>${esc((x.skill || alt || (x.prog && x.prog !== 'Khác' ? icName(x.prog) : '') || x.title || 'In-class') + (x.days ? ' · ' + x.days : ''))}</span><small>${esc(x.title || '')}</small></a>`; }
    /* File In-class gắn với bài hoặc slide giao riêng trong tuần đang xem; list là các buổi của lớp */
    function icGiven(id, list) {
      const seen = {}, out = [], add = f => { if (f.url && !seen[f.url]) { seen[f.url] = 1; out.push(f); } };
      const pos = T.asg.filter(z => z.class_id === id && z.assignments).map(z => T.libPos[z.assignment_id] || icPlace(String(z.assignments.page_path || ''), {})).filter(p => p.prog !== 'Khác');
      (T.ic || []).filter(f => pos.some(p => p.prog === f.prog && p.group === f.group)).forEach(add);
      T.mats.filter(m => m.kind === 'slide' && list.some(x => matFor(m, id, x.session_date))).forEach(m => { const u = String(m.url || ''), ds = (m.session_dates || []).filter(d => list.some(x => x.session_date === d)); add(Object.assign({ url: u, title: m.title, days: ds.map(dShort).join(', ') }, icPlace(u, {}))); });
      return out;
    }
    const icGivenHtml = mine => mine.map(f => link(f, f.prog === 'Khác' || mine.some(z => z !== f && z.group === f.group) ? f.title : f.group)).join('');
    /* Mọi Đề/Unit có In-class thuộc chương trình của lớp, mới nhất ở trên */
    const icPacks = code => icProgsOf(code).flatMap(p => { const g = {}; (T.ic || []).filter(f => f.prog === p).forEach(f => { (g[f.group] = g[f.group] || { prog: p, label: f.group, order: f.order, list: [] }).list.push(f); }); return Object.values(g).sort((a, b) => b.order - a.order); });
    function icPanel(cid, packs, attr) {
      const d = T.icDone[String(cid)], many = new Set(packs.map(g => g.prog)).size > 1, inLib = new Set(Object.values(T.libPos).map(p => p.prog + '|' + p.group));
      return `<div class="t-ic-pick"${attr || ''}>${packs.map(g => { const k = g.prog + '|' + g.label, n = d ? d.g[k] || 0 : 0;
        return `<div class="t-ic-opt${g.list.length > 1 ? ' multi' : ''}"><b>${esc((many ? icName(g.prog) + ' · ' : '') + g.label)}</b><span class="t-ic-ph">${!inLib.has(k) ? '' : !d ? 'Đang đếm...' : d.n ? `<em class="${n ? 'has' : 'none'}">${n}/${d.n} em đã làm</em>` : ''}</span><div class="t-ic-files">${[...g.list].sort((a, b) => String(a.skill).localeCompare(String(b.skill))).map(f => link(f, g.list.length > 1 ? f.title : 'Mở In-class')).join('')}</div></div>`; }).join('')}</div>`;
    }
    /* Tải danh sách In-class một lần, dùng chung; lỗi thì lần gọi sau tải lại */
    function ensureIc() {
      if (T.ic && !T.icErr) return Promise.resolve();
      if (!T.icP) T.icP = loadInclass().then(() => { T.icErr = false; }, () => { T.ic = []; T.icErr = true; }).then(() => { T.icP = null; });
      return T.icP;
    }
    /* Lịch dạy: ô In-class và nhãn đếm trên từng hàng lớp. Chỉ thay đúng ô này, không vẽ lại trang để không mất ghi chú đang gõ */
    function icDayTag(s) { if (!T.ic || T.icErr) return ''; const n = icPacks((s.classes || {}).class_code).reduce((t, g) => t + g.list.length, 0); return `<span class="tag ${n ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}">${n ? n + ' In-class' : 'Chưa có In-class'}</span>`; }
    function icDayBox(s) {
      if (!T.ic) return '<p class="t-none">Đang tải In-class...</p>';
      if (T.icErr) return '<p class="t-none">Không tải được In-class. Tải lại trang để thử lại.</p>';
      const mine = icGiven(s.class_id, [s]), packs = icPacks((s.classes || {}).class_code);
      return (mine.length ? `<div class="t-ic-mine"><span>Giao tuần này</span><div class="t-ic-files">${icGivenHtml(mine)}</div></div>` : '') + (packs.length ? icPanel(s.class_id, packs) : mine.length ? '' : '<p class="t-none">Chương trình của lớp chưa có file In-class.</p>');
    }
    function icDayPaint(cid) {
      $('app').querySelectorAll('.t-row[data-sid]').forEach(r => { if (cid != null && Number(r.dataset.cid) !== cid) return; const s = T.sess.find(x => x.id === Number(r.dataset.sid)); if (!s) return; r.querySelector('.t-ic-tag').innerHTML = icDayTag(s); r.querySelector('.t-ic-box').innerHTML = icDayBox(s); });
      icons();
    }
    function icDayLoad() {
      if (T.view !== 'day' || T.loading || !T.authed) return;
      if (!T.ic) { ensureIc().then(() => { if (T.view === 'day') { icDayPaint(); icDayLoad(); } }); return; }
      if (T.icErr) return;
      new Set([...$('app').querySelectorAll('.t-row[data-sid]')].filter(r => !r.querySelector('.t-body').hidden).map(r => Number(r.dataset.cid))).forEach(cid => {
        if (T.icDone[String(cid)] || T.icBusy.has(cid)) return; T.icBusy.add(cid);
        loadIcDone(cid).catch(() => { T.icDone[String(cid)] = { n: 0, g: {} }; }).then(() => { T.icBusy.delete(cid); if (T.view === 'day') icDayPaint(cid); });
      });
    }
    function tInclassView() {
      if (!T.ic) return '<section class="card text-center text-sm text-slate-500">Đang tải In-class...</section>';
      const PS = icPS(), nameOf = icName;
      const progs = [...new Set(T.ic.map(x => x.prog))].sort((a, b) => { const i = c => { const k = PS.findIndex(x => x.code === c); return k < 0 ? 99 : k; }; return i(a) - i(b); });
      if (!progs.length) return '<section class="card text-center text-sm text-slate-500">Chưa có file In-class nào.</section>';
      const pc = progs.includes(T.icProg) ? T.icProg : progs[0];
      const groups = {}; T.ic.filter(x => x.prog === pc).forEach(x => { (groups[x.group] = groups[x.group] || { label: x.group, order: x.order, list: [] }).list.push(x); });
      const gs = Object.values(groups).sort((a, b) => b.order - a.order);
      /* Lớp đang xem (đúng chương trình, không lưu trữ) để đếm số em đã làm từng đề */
      const arch2 = T.icArch || new Set(), clsOf = [...new Map(T.sess.concat(T.icAllCls || []).filter(x => x.classes && !arch2.has(x.class_id)).map(x => [x.class_id, x.classes.class_code])).entries()].filter(([, code]) => icProgsOf(code).includes(pc));
      const cid = clsOf.some(([id]) => String(id) === String(T.icCls)) ? T.icCls : (clsOf[0] ? clsOf[0][0] : null), dn = cid != null ? T.icDone[String(cid)] : null;
      const doneOf = g => dn ? (dn.g[pc + '|' + g.label] || 0) : null;
      const clsBar = clsOf.length ? `<div class="t-ic-clsbar"><label>Lớp <select data-t="iccls">${clsOf.map(([id, code]) => `<option value="${id}" ${String(id) === String(cid) ? 'selected' : ''}>${esc(code)}</option>`).join('')}</select></label><button type="button" class="t-ic-rand" data-t="icrand"><i data-lucide="shuffle"></i>Chọn ngẫu nhiên đề chưa ai làm</button>${dn ? '' : '<span class="t-none">Đang đếm...</span>'}</div>` : '';
      if (cid != null && !dn && !T.icLoading) { T.icLoading = true; loadIcDone(cid).catch(() => { T.icDone[String(cid)] = { n: 0, g: {} }; }).then(() => { T.icLoading = false; drawTeacher(); }); }
      /* Dạy tuần này: mỗi lớp một hàng (các buổi trong tuần gom chung, lớp dạy gần nhất ở trên). File đã giao riêng tuần này mở ngay trên hàng; nút Chọn đề sổ mọi In-class thuộc chương trình của lớp, không phụ thuộc tuần giao */
      const now = new Date(), tdy = ymd(now), nowK = tdy + pad(now.getHours()) + ':' + pad(now.getMinutes()), arch = T.icArch || new Set();
      const sess = [...T.sess].filter(x => !['cancel', 'cancel_free', 'holiday'].includes(x.status) && !arch.has(x.class_id)).sort((a, b) => (a.session_date + hhmm(a.start_time)).localeCompare(b.session_date + hhmm(b.start_time)));
      const past = x => x.session_date + (hhmm(x.end_time) || '24:00') < nowK;
      const rows = [...new Set(sess.map(x => x.class_id))].map(id => { const list = sess.filter(x => x.class_id === id); return { id, cl: list[0].classes || {}, list, next: list.find(x => !past(x)) }; });
      const rowKey = r => { const x = r.next || r.list[0]; return (r.next ? '0' : '1') + x.session_date + hhmm(x.start_time); };
      rows.sort((a, b) => rowKey(a).localeCompare(rowKey(b)));
      const openId = T.icTab !== 'all' && rows.some(r => r.id === T.icOpen) ? T.icOpen : null;
      if (openId != null && !T.icDone[String(openId)] && !T.icLoading) { T.icLoading = true; loadIcDone(openId).catch(() => { T.icDone[String(openId)] = { n: 0, g: {} }; }).then(() => { T.icLoading = false; drawTeacher(); }); }
      const weekHtml = `<section class="card t-ic-week">${rows.length ? rows.map(r => { const mine = icGiven(r.id, r.list), packs = icPacks(r.cl.class_code), on = r.id === openId, nm = esc(r.cl.class_name || r.cl.class_code || '');
        return `<div class="t-ic-cls"><b class="t-ic-cname">${nm}</b><div class="t-ic-times">${r.list.map(x => `<span class="${x.session_date === tdy ? 'now' : past(x) ? 'past' : ''}">${x.session_date === tdy ? 'Hôm nay' : dShort(x.session_date)} ${hhmm(x.start_time)}</span>`).join('')}</div><div class="t-ic-files">${icGivenHtml(mine)}${packs.length ? `<button type="button" class="t-ic-choose" data-t="icopen" data-cid="${r.id}" aria-expanded="${on}"${on ? ` aria-controls="t-ic-pick-${r.id}"` : ''} aria-label="Chọn đề cho ${nm}">Chọn đề<i data-lucide="chevron-down"></i></button>` : mine.length ? '' : '<span class="t-none">Chưa có file</span>'}</div>${on ? icPanel(r.id, packs, ` id="t-ic-pick-${r.id}"`) : ''}</div>`; }).join('') : '<p class="t-none">Tuần này chưa có buổi học nào.</p>'}</section>`;
      const tabs = `<div class="t-ic-tabs" role="tablist"><button type="button" role="tab" class="${T.icTab !== 'all' ? 'on' : ''}" aria-selected="${T.icTab !== 'all'}" data-t="ictab" data-tab="week"><i data-lucide="calendar-days"></i>Dạy tuần này</button><button type="button" role="tab" class="${T.icTab === 'all' ? 'on' : ''}" aria-selected="${T.icTab === 'all'}" data-t="ictab" data-tab="all"><i data-lucide="library"></i>Tất cả In-class</button></div>`;
      if (T.icTab !== 'all') return tabs + weekHtml;
      return tabs + `<section class="card t-ic-head"><div class="t-ic-progs" role="tablist">${progs.map(c => `<button type="button" role="tab" class="${c === pc ? 'on' : ''}" aria-selected="${c === pc}" data-t="icprog" data-prog="${esc(c)}">${esc(nameOf(c))}</button>`).join('')}</div></section>
        <section class="card t-ic-list">${clsBar}${gs.map(g => `<div class="t-ic-pack${T.icPick === pc + '|' + g.label ? ' picked' : ''}" data-ic-g="${esc(pc + '|' + g.label)}"><div class="t-ic-ph"><b>${esc(g.label)}</b><span>${dn ? `<em class="${doneOf(g) ? 'has' : 'none'}">${doneOf(g)}/${dn.n} em đã làm</em> · ` : ''}${g.list.length} file</span></div><div class="t-ic-files">${g.list.sort((a, b) => String(a.skill).localeCompare(String(b.skill))).map(f => link(f)).join('')}</div></div>`).join('')}</section>`;
    }
    function tSubView() {
      const D = T.sub || { students: [], subs: [], writing: [], classes: [] };
      const fmtDue = d => d ? 'Hạn ' + new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : 'Không có hạn';
      const byA = new Map();
      T.asg.filter(x => x.assignments && !((D.classes.find(c => c.id === x.class_id) || {}).class_code || '').includes('Teacher')).forEach(x => { if (!byA.has(x.assignment_id)) byA.set(x.assignment_id, { a: x.assignments, parts: [] }); byA.get(x.assignment_id).parts.push(x); });
      const cards = [...byA.entries()].map(([aid, g]) => {
        const groups = g.parts.map(x => {
          const cls = D.classes.find(c => c.id === x.class_id) || {}, roster = D.students.filter(st => st.class_id === x.class_id);
          const rows = roster.map(st => {
            const sb = D.subs.filter(r => r.assignment_id === aid && r.student_id === st.id), wr = D.writing.filter(r => r.assignment_id === aid && r.student_id === st.id);
            if (!sb.length && !wr.length) return { st, done: false };
            const tot = sumFirst(sb);
            const bands = wr.filter(r => r.band != null).map(r => Number(r.band));
            return { st, done: true, late: sb.some(r => r.is_late) || wr.some(r => r.is_late), score: tot, band: bands.length ? bands.reduce((p, q) => p + q, 0) / bands.length : null, tries: sb.length ? Math.max(...sb.map(r => r.attempt_no || 1)) : 0 };
          }).sort((p, q) => p.done - q.done);
          return { x, cls, rows };
        });
        const all = groups.flatMap(z => z.rows), done = all.filter(r => r.done), late = done.filter(r => r.late).length, sc = done.filter(r => r.score != null);
        const avg = sc.length ? sc.reduce((p, r) => p + r.score, 0) / sc.length : null, pct = all.length ? Math.round(done.length / all.length * 100) : 0;
        const name = c => esc(c.class_name || c.class_code || ''), dues = [...new Set(groups.map(z => z.x.due_at || ''))];
        const sub = dues.length === 1 ? esc(fmtDue(dues[0])) : 'Hạn nộp khác nhau theo lớp';
        const flat = groups.flatMap(z => z.rows.map(r => ({ ...r, cls: z.cls, due: z.x.due_at }))).sort((p, q) => p.done - q.done);
        const line = r => { const res = [r.score != null ? '<b>' + num(r.score) + '</b>' : '', r.band != null ? '<b>B' + num(r.band) + '</b>' : ''].filter(Boolean).join(' · '), tr = r.done && r.tries > 1 ? '<span class="tag bg-slate-100 text-slate-600">Lần ' + r.tries + '</span>' : '', stt = !r.done ? '<span class="tag bg-amber-50 text-amber-700">Chưa nộp</span>' : r.late ? '<span class="tag bg-rose-50 text-rose-700">Trễ</span>' : '<span class="tag bg-emerald-50 text-emerald-700">Đã nộp</span>', bt = r.done ? `<button type="button" class="t-ic" data-t="grade" data-aid="${aid}" data-stid="${r.st.id}" aria-label="Chấm điểm" title="Chấm điểm"><i data-lucide="pencil-line"></i></button>` : ''; return `<div class="t-sub-row"><span class="t-sr-name">${esc(r.st.student_name)}</span><span class="t-sr-cls">${name(r.cls)}${dues.length > 1 ? `<small>${esc(fmtDue(r.due))}</small>` : ''}</span><span class="t-sr-code">${esc(r.st.student_code || '')}</span><span class="t-sub-meta"><i class="sl sl-res">${res}</i><i class="sl sl-try">${tr}</i><i class="sl sl-st">${stt}</i><i class="sl sl-bt">${bt}</i></span></div>`; };
        const list = flat.length ? '<div class="t-sub-row t-sub-cap"><span>Học viên</span><span>Lớp</span><span>MSHS</span><span class="t-sub-meta">Trạng thái</span></div>' + flat.map(line).join('') : '<div class="t-none">Lớp chưa có học viên.</div>';
        return `<section class="card t-sub" data-aid="${aid}"><div class="t-sub-head" aria-expanded="${T.subOpen.has(String(aid))}"><div class="t-cls"><b>${esc(g.a.assignment_name)}</b><span>${sub}</span></div><div class="t-sum"><span class="tag ${done.length === all.length && all.length ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${done.length}/${all.length} đã nộp</span>${late ? `<span class="tag bg-rose-50 text-rose-700">${late} nộp trễ</span>` : ''}${avg != null ? `<span class="tag bg-slate-100 text-slate-600">Điểm TB ${num(avg)}</span>` : ''}</div></div>
          <div class="t-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="t-sub-body" ${T.subOpen.has(String(aid)) ? '' : 'hidden'}>${list}</div></section>`;
      });
      return `<section class="card t-daybar"><h2><i data-lucide="inbox"></i>Bài nộp trong tuần</h2><button type="button" class="btn-soft" data-t="sub-approve"><i data-lucide="check-check"></i> Duyệt điểm toàn bộ</button><button type="button" class="t-ic" data-t="sub-refresh" aria-label="Tải lại bài nộp" title="Tải lại"><i data-lucide="refresh-cw"></i></button></section>${cards.join('') || '<section class="card text-center text-sm text-slate-500">Tuần này chưa giao bài online nào.</section>'}`;
    }

    const matFor = (m, cid, date) => (m.class_ids || []).includes(cid) && (!(m.session_dates || []).length || m.session_dates.includes(date));
    function tMat(m, cid, edit) {
      const shared = (m.class_ids || []).length > 1;
      return `<div class="t-mat"><a class="t-open" href="${esc(safeUrl(m.url))}"><i data-lucide="external-link"></i><span>${esc(m.title)}</span></a>${shared ? '<span class="tag bg-slate-100 text-slate-600">Dùng chung</span>' : ''}${edit ? `<button type="button" class="t-ic" data-t="mat-edit" data-id="${m.id}" aria-label="Sửa tài liệu"><i data-lucide="pencil"></i></button><button type="button" class="t-ic" data-t="mat-del" data-id="${m.id}" data-cid="${cid}" aria-label="Xóa khỏi lớp này"><i data-lucide="trash-2"></i></button>` : ''}</div>`;
    }
    function tAsg(x) {
      const a = x.assignments, due = x.due_at ? 'Hạn ' + new Date(x.due_at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '';
      let href = ''; if (a.page_path) { try { const u = new URL(a.page_path, location.href); u.searchParams.set('s', '0000'); href = u.href; } catch (e) { href = ''; } }
      const inner = `<i data-lucide="clipboard-list"></i><span class="t-name">${esc(a.assignment_name)}</span>`;
      return `<div class="t-mat">${href ? `<a class="t-open" href="${esc(href)}">${inner}</a>` : `<span class="t-open">${inner}</span>`}<span class="t-due">${due}</span><span class="tag bg-blue-50 text-blue-700">Bài online</span></div>`;
    }
    function tRow(s) {
      const cid = s.class_id, cl = s.classes || {}, open = T.open.has(s.id);
      const mats = k => T.mats.filter(m => m.kind === k && matFor(m, cid, s.session_date));
      const asg = T.asg.filter(x => x.class_id === cid && x.assignments);
      /* Tài liệu, bài tập giao theo tuần (cách cũ): chỉ hiện khi tuần đó có */
      const old = mats('lesson').concat(mats('homework')).map(m => tMat(m, cid, false)).join('') + asg.map(tAsg).join(''), n = (T.stu[cid] || []).length;
      return `<div class="t-row" data-sid="${s.id}" data-cid="${cid}">
        <div class="t-row-head" aria-expanded="${open}">
          <b class="t-cname">${esc(cl.class_name || cl.class_code || '')}</b>
          <div class="t-sum"><button type="button" class="t-chip" data-t="roster" data-cid="${cid}" data-sid="${s.id}" aria-label="Xem danh sách học viên"><i data-lucide="users"></i>${n} học viên</button><span class="tag t-mode bg-slate-100 text-slate-600">${s.mode === 'online' ? 'Online' : 'Trực tiếp'}</span><span class="t-ic-tag">${icDayTag(s)}</span></div></div>
        <div class="t-body" ${open ? '' : 'hidden'}>
          <div class="t-grid t-day-ic"><div><h3><i data-lucide="monitor-play"></i>In-class</h3><div class="t-ic-box">${icDayBox(s)}</div></div>${old ? `<div><h3><i data-lucide="file-check-2"></i>Đã giao trong tuần</h3>${old}</div>` : ''}</div>
          <div class="t-fields"><label class="t-wide">Ghi chú<textarea class="field" data-f="note" rows="2">${esc(s.note || '')}</textarea></label></div>
        </div></div>`;
    }
    /* Mỗi khung giờ là 1 thẻ: giờ + trạng thái ở trên, mỗi lớp trong khung giờ đó là 1 hàng */
    function tSlots(list) {
      const groups = [];
      list.forEach(s => { const key = hhmm(s.start_time) + '|' + hhmm(s.end_time); let g = groups.find(x => x.key === key); if (!g) { g = { key, s: [] }; groups.push(g); } g.s.push(s); });
      return groups.map(g => {
        const first = g.s[0], same = g.s.every(x => x.status === first.status);
        const label = hhmm(first.start_time) + (first.end_time ? ' – ' + hhmm(first.end_time) : '');
        const mUp = g.s.every(x => x.mode === first.mode);
        return `<section class="card t-slot${mUp ? ' mode-up' : ''}${T.slotOpen.has(g.key) ? ' is-open' : ''}" data-key="${g.key}"><div class="t-slot-head"><div class="t-time">${label}</div>${mUp ? `<span class="tag t-mode-head">${first.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>` : ''}<select class="field t-status" data-st="${same ? first.status : 'mixed'}" data-f="status" data-sids="${g.s.map(x => x.id).join(',')}" aria-label="Trạng thái buổi">${same ? '' : '<option value="" selected disabled>Nhiều trạng thái</option>'}${Object.keys(STATUS).map(k => `<option value="${k}" ${same && k === first.status ? 'selected' : ''}>${STATUS[k][0]}</option>`).join('')}</select><button type="button" class="btn-primary t-save-btn" data-t="sess-save" aria-label="Lưu buổi học" title="Lưu buổi học"><i data-lucide="save" class="w-4 h-4"></i></button></div>${g.s.map(tRow).join('')}</section>`;
      }).join('');
    }
    async function tRoster(cid, sid) {
      const cl = (T.sess.find(s => s.class_id === cid) || {}).classes || {}, list = T.stu[cid] || [];
      const o = document.createElement('div'); o.className = 't-modal';
      o.innerHTML = `<div class="t-modal-box" role="dialog" aria-modal="true" aria-label="Danh sách học viên"><div class="t-modal-head"><h3>${esc(cl.class_name || cl.class_code || '')} · ${list.length} học viên</h3><button type="button" class="t-ic" data-x aria-label="Đóng"><i data-lucide="x"></i></button></div>${list.length ? '<div class="t-roster-cap"><span>Học viên</span><span>Điểm danh</span></div>' : ''}<div class="t-roster">${list.map(x => `<label class="t-ros-row"><span>${esc(x.student_name)}</span><input type="checkbox" class="t-ros-chk" data-stu="${x.id}" aria-label="Điểm danh ${esc(x.student_name)}"></label>`).join('') || '<p class="t-none">Lớp chưa có học viên.</p>'}</div></div>`;
      const key = e => { if (e.key === 'Escape') close(); }, close = () => { document.removeEventListener('keydown', key); o.remove(); };
      o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) close(); });
      o.addEventListener('change', async e => {
        const c = e.target.closest('.t-ros-chk'); if (!c) return;
        const stu = Number(c.dataset.stu); c.disabled = true;
        try {
          const r = c.checked ? await S.c.from('attendance').upsert({ session_id: sid, student_id: stu, status: 'present', updated_at: new Date().toISOString() }) : await S.c.from('attendance').delete().eq('session_id', sid).eq('student_id', stu);
          if (r.error) throw r.error;
        } catch (err) { c.checked = !c.checked; LMS.toast('Không lưu được điểm danh'); }
        c.disabled = false;
      });
      document.addEventListener('keydown', key); document.body.appendChild(o); icons();
      if (list.length) { const r = await S.c.from('attendance').select('student_id,status').eq('session_id', sid); (r.data || []).forEach(a => { const c = o.querySelector('.t-ros-chk[data-stu="' + a.student_id + '"]'); if (c && a.status === 'present') c.checked = true; }); }
    }
    function tWeekList(kind) {
      const list = [...T.sess].sort((a, b) => (a.session_date + hhmm(a.start_time)).localeCompare(b.session_date + hhmm(b.start_time)));
      const tdy = ymd(new Date()), days = [...new Set(list.map(s => s.session_date))].sort();
      const icon = kind === 'lesson' ? 'presentation' : 'file-check-2', title = kind === 'lesson' ? 'Bài học' : 'Bài tập';
      const cards = days.map(d => {
        const day = list.filter(s => s.session_date === d), key = kind + d, closed = !T.dayOpenM.has(key);
        const rows = day.map(s => {
          const id = s.class_id, cl = s.classes || {};
          const ms = T.mats.filter(m => (m.kind === kind || (kind === 'lesson' && m.kind === 'slide')) && matFor(m, id, s.session_date));
          const asg = kind === 'homework' ? T.asg.filter(x => x.class_id === id && x.assignments) : [];
          const empty = !ms.length && !asg.length;
          return `<div class="t-class${empty ? ' is-empty' : ''}"><div class="t-class-name"><b>${esc(cl.class_name || cl.class_code || '')}</b><span>${hhmm(s.start_time)}</span></div><div>${empty ? '<p class="t-none">Chưa có.</p>' : ms.map(m => tMat(m, id, false)).join('') + asg.map(tAsg).join('')}</div></div>`;
        }).join('');
        return `<section class="card t-dayc${d === tdy ? ' is-today' : ''}" data-dkey="${key}"><div class="t-dayc-head" aria-expanded="${!closed}"><h2><i data-lucide="calendar-days"></i>${d === tdy ? 'Hôm nay - ' : ''}${fmtDay(d)}</h2><span class="tag bg-slate-100 text-slate-600">${day.length} lớp</span></div><div class="t-dayc-body" ${closed ? 'hidden' : ''}>${rows}</div></section>`;
      }).join('');
      return `<section class="card t-daybar"><h2><i data-lucide="${icon}"></i>${title} các lớp trong tuần</h2></section>${cards || '<section class="card text-center text-sm text-slate-500">Tuần này chưa có buổi học nào.</section>'}`;
    }
    function tPickCard(list) {
      const one = s => {
        const cid = s.class_id, cl = s.classes || {};
        return `<div class="t-pick"><div class="t-next"><b>${esc(cl.class_name || cl.class_code || '')}</b><span>${fmtDay(s.session_date)} · ${hhmm(s.start_time)}</span><span class="t-when">${esc((STATUS[s.status] || [s.status])[0])} · ${s.mode === 'online' ? 'Online' : 'Trực tiếp'} · ${(T.stu[cid] || []).length} học viên</span></div></div>`;
      };
      return `<section class="card"><div class="t-card-head"><h2><i data-lucide="info"></i>Thông tin buổi học</h2><button type="button" class="t-ic" data-t="pick-clear" aria-label="Xem lớp sắp tới" title="Lớp sắp tới"><i data-lucide="bell"></i></button></div>${list.map(one).join('')}<button type="button" class="t-btn" data-t="pick-open" data-key="${T.pick}">Xem buổi học</button></section>`;
    }
    function tPickModal(key) {
      const list = T.sess.filter(x => x.session_date === T.date && hhmm(x.start_time) === key); if (!list.length) return;
      const keep = T.pick; T.pick = key; let card = tPickCard(list); T.pick = keep;
      card = card.replace(/^<section class="card">/, '').replace(/<\/section>$/, '').replace(/<div class="t-card-head">[\s\S]*?<\/button><\/div>/, '');
      const o = document.createElement('div'); o.className = 't-modal';
      o.innerHTML = `<div class="t-modal-box" role="dialog" aria-modal="true" aria-label="Thông tin buổi học"><div class="t-modal-head"><h3>Thông tin buổi học · ${esc(key)}</h3><button type="button" class="t-ic" data-x aria-label="Đóng"><i data-lucide="x"></i></button></div>${card}</div>`;
      document.body.appendChild(o); icons();
      const kd = e => { if (e.key === 'Escape') close(); }, close = () => { document.removeEventListener('keydown', kd); o.remove(); };
      document.addEventListener('keydown', kd);
      o.addEventListener('click', e => {
        if (e.target === o || e.target.closest('[data-x]')) return close();
        if (e.target.closest('[data-t="pick-open"]')) { close(); T.view = 'day'; T.slotOpen.add(key); T.sess.filter(x => x.session_date === T.date && hhmm(x.start_time) === key).forEach(x => T.open.add(x.id)); drawTeacher(); window.scrollTo(0, 0); }
      });
    }
    function tNextCard() {
      const n = T.next; if (!n) return `<section class="card"><h2><i data-lucide="bell"></i>Lớp sắp tới</h2><div class="text-sm text-slate-500">Chưa có buổi học nào sắp tới.</div></section>`;
      const s = n.s, cl = s.classes || {}, now = new Date(), start = new Date(s.session_date + 'T' + hhmm(s.start_time) + ':00');
      const mins = Math.round((start - now) / 60000), days = Math.round((dOf(s.session_date) - dOf(ymd(now))) / 864e5);
      const when = mins <= 0 ? 'Đang diễn ra' : days === 0 ? 'Hôm nay, còn ' + (mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60 ? mins % 60 + ' phút' : '') : mins + ' phút') : days === 1 ? 'Ngày mai' : 'Còn ' + days + ' ngày';
      return `<section class="card"><h2><i data-lucide="bell"></i>Lớp sắp tới</h2><div class="t-next"><b>${esc(cl.class_name || cl.class_code || '')}</b><span>${fmtDay(s.session_date)} · ${hhmm(s.start_time)}</span><span class="t-when">${esc(when)}</span></div><button type="button" class="t-btn" data-t="day" data-date="${s.session_date}">Xem buổi học</button></section>`;
    }
    function drawTeacher() {
      const y = window.scrollY, today = ymd(new Date());
      restoreHeaderActions(); document.body.classList.add('student-dashboard-view');
      /* Lúc đang tải lần đầu (T.loading): vẽ khung và menu ngay theo tuần sắp tải, các ô dữ liệu hiện "Đang tải..." */
      const M = T.loading ? T.loadWk : T.monday, LD = '<div class="text-sm text-slate-500">Đang tải...</div>';
      const days = Array.from({ length: 7 }, (_, i) => addDays(M, i)), mon = dOf(M), sun = dOf(days[6]);
      const cnt = k => T.sess.filter(s => s.session_date === k).length;
      const list = T.sess.filter(s => s.session_date === T.date);
      if (T.openFor !== T.date) { T.openFor = T.date; T.open = new Set(); T.slotOpen = new Set(); T.pick = null; }
      const wk = Math.floor((mon - BASE_MONDAY) / 6048e5) + 1;
      const range = `${pad(mon.getDate())}.${pad(mon.getMonth() + 1)} – ${pad(sun.getDate())}.${pad(sun.getMonth() + 1)}.${sun.getFullYear()}`;
      const wkCtl = `<div class="overview-week-controls" role="group" aria-label="Chọn tuần"><button type="button" class="icon-btn" data-t="wk" data-step="-7" aria-label="Tuần trước"><i data-lucide="chevron-left" class="w-4 h-4"></i></button><span class="overview-week-label"><b>Tuần ${pad(wk)}</b><span>${range}</span></span><button type="button" class="icon-btn" data-t="wk" data-step="7" aria-label="Tuần sau"><i data-lucide="chevron-right" class="w-4 h-4"></i></button><button type="button" class="t-thisweek${M === mondayKey(new Date()) ? ' on' : ''}" data-t="today" aria-label="Về tuần hiện tại" title="Tuần hiện tại">Tuần này</button></div>`;
      const titles = { day: 'Lịch dạy', inclass: 'In-class', lessons: 'Bài học tuần', submissions: 'Bài nộp', dict: 'Từ điển', rail: 'Tổng quan' };
      const nav = (k, label, icon, cls = '') => `<button type="button" class="${T.view === k ? 'active' : ''} ${cls}" data-t="view" data-view="${k}" ${T.view === k ? 'aria-current="page"' : ''}><i data-lucide="${icon}"></i><span>${label}</span></button>`;
      const pill = (k, label, icon, cls = '') => `<button type="button" class="t-pill ${T.view === k ? 'on' : ''} ${cls}" data-t="view" data-view="${k}" aria-pressed="${T.view === k}"><i data-lucide="${icon}"></i><span>${label}</span></button>`;
      const pills = `<div class="t-pills" role="group" aria-label="Chọn mục giảng dạy">${pill('day', 'Lịch dạy', 'calendar-days')}${pill('inclass', 'In-class', 'monitor-play')}${pill('submissions', 'Bài nộp', 'inbox')}${pill('dict', 'Từ điển', 'book-a')}</div>`;
      const gnav = (window.LMS_NAV_ITEMS || []).map(([h, l, ic, pg]) => { const on = pg === 'teacher'; return `<button type="button" class="${on ? 'active' : ''}" data-t="go" data-href="${h}" ${on ? 'aria-current="page"' : ''}><i data-lucide="${ic}"></i><span>${l}</span></button>`; }).join('');
      const cal = days.map((k, i) => `<button type="button" class="week-calendar-day${cnt(k) ? ' has-session' : ''}${k === today ? ' today' : ''}${k === T.date ? ' selected' : ''}${T.next && T.next.s && T.next.s.session_date === k ? ' next-day' : ''}" data-t="day" data-date="${k}" aria-label="${fmtDay(k)}, ${cnt(k)} lớp" title="${fmtDay(k)} · ${cnt(k)} lớp"><span>${['T2','T3','T4','T5','T6','T7','CN'][i]}</span><b>${pad(dOf(k).getDate())}</b></button>`).join('');
      const slots = []; list.forEach(x => { const key = hhmm(x.start_time); let g = slots.find(z => z.key === key); if (!g) { g = { key, all: [] }; slots.push(g); } g.all.push(x); });
      const tt = T.loading ? LD : slots.length ?`<div class="t-tt-title">${fmtDay(T.date)}</div>${slots.map(g => `<button type="button" class="t-tt-slot${g.all.every(x => x.status === 'done') ? ' done' : ''}${T.pick === g.key ? ' picked' : ''}" data-t="pick" data-key="${g.key}" aria-pressed="${T.pick === g.key}">${g.key}<span class="t-tt-cls">${g.all.map(x => esc((x.classes && (x.classes.class_name || x.classes.class_code)) || '')).join(' · ')}</span></button>`).join('')}` : `<div class="text-sm text-slate-500">${fmtDay(T.date)}: không có buổi học.</div>`;
      const done = T.sess.filter(s => s.status === 'done').length, left = T.sess.filter(s => s.status === 'planned' || s.status === 'makeup').length;
      const body = T.loading ? `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${fmtDay(T.date)}</h2><span class="tag bg-slate-100 text-slate-600">…</span></section><section class="card text-center text-sm text-slate-500">Đang tải...</section>`
        : T.view === 'rail' ? '' : T.view === 'inclass' ? tInclassView() : T.view === 'lessons' ? tWeekList('lesson') : T.view === 'submissions' ? tSubView() : T.view === 'dict' ? '<section class="card" id="t-dict"></section>'
        : `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${fmtDay(T.date)}</h2><span class="tag bg-slate-100 text-slate-600">${list.length} lớp</span></section>${tSlots(list) || '<section class="card text-center text-sm text-slate-500">Không có lớp nào ngày này.</section>'}`;
      const hm = body.match(/^<section class="card t-daybar">[\s\S]*?<\/section>/), head = hm ? hm[0] : '', rest = body.slice(head.length);
      const railBase = `<section class="card"><h2><i data-lucide="bar-chart-3"></i>Tổng kết tuần</h2><div class="t-stats"><div class="t-stat c-all"><b>${T.loading ? '–' : T.sess.length}</b><span>Buổi</span></div><div class="t-stat c-done"><b>${T.loading ? '–' : done}</b><span>Đã dạy</span></div><div class="t-stat c-left"><b>${T.loading ? '–' : left}</b><span>Sắp tới</span></div></div></section>
        <section class="card"><div class="week-calendar-head"><span class="week-calendar-title"><i data-lucide="calendar-days"></i>Thời khóa biểu tuần ${wk}</span><span class="week-calendar-range">${range}</span></div><div class="week-calendar" role="grid" aria-label="Chọn ngày">${cal}</div><div class="t-tt">${tt}</div></section>
        `;
      const rail = railBase + (T.loading ? `<section class="card"><h2><i data-lucide="bell"></i>Lớp sắp tới</h2>${LD}</section>` : T.pick &&slots.find(g => g.key === T.pick) ? tPickCard(slots.find(g => g.key === T.pick).all) : tNextCard());
      const keepDict = T.view === 'dict' ? $('t-dict') : null; /* giữ nguyên khung Từ điển khi vẽ lại, không mất chữ đang gõ */
      $('app').innerHTML = `<div class="student-shell student-shell-inner-tabs"><div class="student-welcome"><div class="student-welcome-left"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img class="student-welcome-logo" src="logo-wordmark.png" alt="gblearninghub"></a><span class="student-welcome-brand-divider" aria-hidden="true"></span></div><div class="student-welcome-title"><h1>${titles[T.view]}</h1><p>Khu vực giảng dạy</p></div><div class="student-welcome-right"><div class="student-welcome-actions">${wkCtl}</div><div class="student-welcome-tools"></div></div></div>
        <aside class="student-sidebar" aria-label="Điều hướng giáo viên"><div class="student-brand"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img src="logo-wordmark.png" alt="gblearninghub"></a></div><nav class="student-nav t-gnav">${gnav}</nav></aside>
        <div class="student-workspace"><section class="student-main" aria-label="Nội dung giảng dạy"><div class="t-stick">${pills}${head}<div class="m-week">${wkCtl}</div></div><div class="student-main-content t-content">${T.view === 'rail' ? `<div class="t-rail t-rail-m">${railBase}</div>` : rest}</div></section><aside class="student-rail t-rail" aria-label="Tổng kết và lịch tuần">${rail}</aside></div></div>`;
      if (T.view === 'dict') { const ph = $('t-dict'); if (keepDict && ph && keepDict !== ph) ph.replaceWith(keepDict); if (window.GBTeacherDict) GBTeacherDict.mount($('t-dict'), S.c); }
      const tools = document.querySelector('.student-welcome-tools');
      if (tools) ['btn-home', 'btn-mode', 'btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); });
      { const th = $('btn-theme'); if (th) th.hidden = T.on; }
      icons(); window.scrollTo(0, y); icDayLoad();
      { const g = document.querySelector('.t-gnav'), ac = g && g.querySelector('.active'); if (g && ac) g.scrollLeft = ac.offsetLeft - (g.clientWidth - ac.offsetWidth) / 2; }
    }
    async function renderTeacher(dateArg) {
      const redraw = !!$('app').querySelector('.t-content'); T.on = true; if (!redraw) restoreHeaderActions();
      $('hello').textContent = 'Giáo viên'; $('hello-sub').textContent = 'Khu vực giảng dạy'; document.title = 'Giáo viên | gblearning';
      ['btn-class', 'btn-back'].forEach(id => $(id).classList.add('hidden')); $('btn-home').classList.remove('hidden');
      try {
        T.date = /^\d{4}-\d{2}-\d{2}$/.test(dateArg || '') ? dateArg : ymd(new Date());
        const wk = mondayKey(dOf(T.date));
        /* Lần mở đầu: hiện ngay menu và khung trang như các trang quản lý, dữ liệu điền vào khi tải xong */
        if (!$('app').querySelector('.t-content')) { T.loading = true; T.loadWk = wk; bindTeacher(); drawTeacher(); }
        /* Tải lịch tuần song song với kiểm tra quyền, không chờ nhau */
        let pre = null;
        if (!T.authed) { pre = loadTeacherWeek(wk).catch(() => {}); await LMS.requireTeacher(); T.authed = true; }
        await (pre || loadTeacherWeek(wk));
        if (T.monday !== wk) await loadTeacherWeek(wk);
        if (T.view === 'submissions') await loadSubs();
        T.loading = false; bindTeacher(); drawTeacher(); prefetchWeeks(T.monday);
        /* Thẻ "lớp sắp tới" tải sau, xong thì vẽ lại, không giữ chậm cả trang */
        if (Date.now() - T.nextAt >= 60000) loadNext().then(() => { if (T.on && $('app').querySelector('.t-content')) drawTeacher(); });
      } catch (e) { T.loading = false; showError(errText(e)); }
    }
    async function tRefresh() { await Promise.all([loadTeacherWeek(T.monday, true), loadNext()]); if (T.view === 'submissions') await loadSubs(); drawTeacher(); }
    function tToggle(sid) {
      const card = $('app').querySelector('.t-row[data-sid="' + sid + '"]'); if (!card) return;
      const body = card.querySelector('.t-body'), btn = card.querySelector('.t-row-head'), open = body.hidden;
      body.hidden = !open; btn.setAttribute('aria-expanded', String(open)); open ? T.open.add(Number(sid)) : T.open.delete(Number(sid)); icDayLoad();
    }
    function bindTeacher() {
      if (T.bound) return; T.bound = true;
      const app = $('app');
      app.addEventListener('click', async e => {
        if (!T.on) return;
        const sx = e.target.closest('.t-sub-head, .t-bar');
        if (sx) { const c = sx.closest('.t-sub'), body = c.querySelector('.t-sub-body'), open = body.hidden, k = c.dataset.aid; body.hidden = !open; c.querySelector('.t-sub-head').setAttribute('aria-expanded', String(open)); open ? T.subOpen.add(k) : T.subOpen.delete(k); return; }
        const dh = e.target.closest('.t-dayc-head');
        if (dh) { const c = dh.closest('.t-dayc'), body = c.querySelector('.t-dayc-body'), open = body.hidden; body.hidden = !open; dh.setAttribute('aria-expanded', String(open)); open ? (T.dayClosed.delete(c.dataset.dkey), T.dayOpenM.add(c.dataset.dkey)) : (T.dayClosed.add(c.dataset.dkey), T.dayOpenM.delete(c.dataset.dkey)); return; }
        const sh = e.target.closest('.t-slot-head');
        if (sh && !e.target.closest('select, a, input, textarea, button')) { const rows = [...sh.closest('.t-slot').querySelectorAll('.t-row')], anyOpen = rows.some(r => !r.querySelector('.t-body').hidden); rows.forEach(r => { const open = !r.querySelector('.t-body').hidden; if (open === anyOpen) tToggle(r.dataset.sid); }); return; }
        const head = e.target.closest('.t-row-head');
        if (head && !e.target.closest('select, a, input, textarea, [data-t]:not([data-t="toggle"])')) { tToggle(head.closest('.t-row').dataset.sid); return; }
        const b = e.target.closest('[data-t]'); if (!b || b.tagName === 'FORM' || b.tagName === 'INPUT') return;
        const k = b.dataset.t;
        if (T.loading && k !== 'go') return; /* đang tải lần đầu: chỉ cho bấm menu chuyển trang */
        try {
          if (k === 'toggle') tToggle(b.dataset.sid);
          else if (k === 'pick') { if (matchMedia('(max-width:780px)').matches) tPickModal(b.dataset.key); else { T.pick = T.pick === b.dataset.key ? null : b.dataset.key; drawTeacher(); } }
          else if (k === 'pick-clear') { T.pick = null; drawTeacher(); }
          else if (k === 'pick-open') { T.view = 'day'; T.slotOpen.add(b.dataset.key); T.sess.filter(x => x.session_date === T.date && hhmm(x.start_time) === b.dataset.key).forEach(x => T.open.add(x.id)); drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'roster') tRoster(Number(b.dataset.cid), Number(b.dataset.sid));
          else if (k === 'ictab') { T.icTab = b.dataset.tab; drawTeacher(); }
          else if (k === 'icopen') { const id = Number(b.dataset.cid); T.icOpen = T.icOpen === id ? null : id; drawTeacher(); const nb = document.querySelector(`[data-t="icopen"][data-cid="${id}"]`); if (nb) nb.focus({ preventScroll: true }); }
          else if (k === 'icrand') {
            const box = b.closest('.t-ic-list'), packs = [...box.querySelectorAll('.t-ic-pack')].filter(el => el.querySelector('em.none'));
            if (!packs.length) { LMS.toast('Lớp này đã làm hết các đề có In-class.'); }
            else { T.icPick = packs[Math.floor(Math.random() * packs.length)].dataset.icG; drawTeacher(); const el = document.querySelector('.t-ic-pack.picked'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
          }
          else if (k === 'icprog') { T.icProg = b.dataset.prog; drawTeacher(); }
          else if (k === 'view') { T.view = b.dataset.view; if (T.view === 'inclass' && (!T.ic || T.icErr)) { drawTeacher(); await ensureIc(); } if (T.view === 'submissions') { drawTeacher(); await loadSubs(); } drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'go') { document.documentElement.classList.add('lms-leaving'); location.href = b.dataset.href; }
          else if (k === 'grade') { await tGrade(Number(b.dataset.aid), Number(b.dataset.stid)); }
          else if (k === 'sub-approve') await approveAll();
          else if (k === 'sub-refresh') { await loadSubs(); drawTeacher(); LMS.toast('Đã tải lại bài nộp'); }
          else if (k === 'day') { const d = b.dataset.date; if (T.view !== 'rail') T.view = 'day'; if (mondayKey(dOf(d)) === T.monday) { T.date = d; history.replaceState(null, '', '#' + d); drawTeacher(); } else location.hash = '#' + d; }
          else if (k === 'wk') { location.hash = '#' + addDays(T.date, Number(b.dataset.step)); }
          else if (k === 'today') { location.hash = '#' + ymd(new Date()); }
          else if (k === 'sess-save') {
            for (const row of b.closest('.t-slot').querySelectorAll('.t-row')) {
              const id = Number(row.dataset.sid), patch = { note: row.querySelector('[data-f="note"]').value.trim() || null };
              const r = await S.c.from('sessions').update(patch).eq('id', id); if (r.error) throw r.error;
              const x = T.sess.find(y => y.id === id); if (x) Object.assign(x, patch);
            }
            LMS.toast('Đã lưu buổi học');
          }
          else if (k === 'mat-edit') {
            const m = T.mats.find(x => x.id === Number(b.dataset.id)); if (!m) return;
            const q = b.closest('.t-grid > div').querySelector('.t-form').elements;
            q.id.value = m.id; q.title.value = m.title; q.url.value = m.url; q.title.focus();
          }
          else if (k === 'mat-del') {
            const m = T.mats.find(x => x.id === Number(b.dataset.id)), cid = Number(b.dataset.cid); if (!m) return;
            if (!await LMS.confirm('Xóa "' + m.title + '" khỏi lớp này?')) return;
            const rest = (m.class_ids || []).filter(x => x !== cid);
            const r = rest.length ? await S.c.from('week_materials').update({ class_ids: rest }).eq('id', m.id) : await S.c.from('week_materials').delete().eq('id', m.id);
            if (r.error) throw r.error; await tRefresh();
          }
        } catch (err) { LMS.alert(errText(err)); }
      });
      app.addEventListener('change', async e => {
        const icc = e.target.closest('[data-t="iccls"]'); if (icc) { T.icCls = icc.value; T.icPick = null; drawTeacher(); return; }
        const sel = T.on && e.target.closest('select[data-f="status"]'); if (!sel) return;
        try {
          if (!sel.value) return;
          const ids = sel.dataset.sids.split(',').map(Number), r = await S.c.from('sessions').update({ status: sel.value }).in('id', ids); if (r.error) throw r.error;
          T.sess.forEach(x => { if (ids.includes(x.id)) x.status = sel.value; });
          LMS.toast('Đã cập nhật trạng thái'); await loadNext(); drawTeacher();
        } catch (err) { LMS.alert(errText(err)); }
      });
      app.addEventListener('submit', async e => {
        const f = e.target.closest('[data-t="mat-form"]'); if (!T.on || !f) return; e.preventDefault();
        try {
          const q = f.elements, id = q.id.value ? Number(q.id.value) : null, title = q.title.value.trim(), url = q.url.value.trim(); if (!title || !url) return;
          let r;
          if (id) r = await S.c.from('week_materials').update({ title, url }).eq('id', id);
          else r = await S.c.from('week_materials').insert({ week_start: T.monday, kind: f.dataset.kind, title, url, class_ids: [Number(f.dataset.cid)], sort_order: T.mats.reduce((n, m) => Math.max(n, m.sort_order || 0), 0) + 1 });
          if (r.error) throw r.error; await tRefresh();
        } catch (err) { LMS.alert(errText(err)); }
      });
    }

    async function route() {
      const parts = location.hash.replace(/^#/, '').split('/').map(decodeURIComponent);
      if (parts[0] === 'grade') {
        /* Link "Xem bài làm" trong tin Telegram: mở trang giáo viên rồi bật hộp chấm điểm của bài đó */
        const aid = Number(parts[1]), stid = Number(parts[2]);
        history.replaceState(null, '', location.pathname);
        await renderTeacher('');
        if (T.authed && aid && stid) { try { await tGrade(aid, stid); } catch (e) { LMS.toast(errText(e)); } }
        return;
      }
      return renderTeacher(parts[0] === 'teacher' ? parts[1] : parts[0]);
    }
    function boot() {
      icons(); S.c = LMS.client();
      if (!S.c) return showError('Không tải được thư viện kết nối. Kiểm tra mạng rồi tải lại trang.');
      window.addEventListener('hashchange', route);
      route();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
