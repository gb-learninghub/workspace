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
    const T = { cache: new Map(), icPick: {}, allStu: null, authed: false, nextAt: 0, subOpen: new Set(), dayClosed: new Set(), dayOpenM: new Set(), pick: null, slotOpen: new Set(), on: false, bound: false, view: 'day', monday: '', date: '', openFor: '', open: new Set(), sess: [], mats: [], asg: [], next: null, sub: null, stu: {}, icDone: {}, libPos: {}, icBusy: new Set() };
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
      } catch (e) { T.next = null; T.nextAt = T.nextAt || 1; }
    }

    /* Bài Writing chưa chấm của mọi tuần: chấm hoặc đánh dấu Đã sửa trên lớp xong thì có reviewed_at nên tự ra khỏi danh sách */
    async function loadWait() {
      const r = await S.c.from('writing_submissions').select('assignment_id,student_id,part,submitted_at,assignments(assignment_name),students(student_name,is_active,classes(class_code,class_name))').is('reviewed_at', null).order('submitted_at', { ascending: false });
      if (r.error) throw r.error;
      const by = new Map();
      (r.data || []).forEach(w => { const st = w.students || {}, k = w.assignment_id + '|' + w.student_id; if (!st.is_active || /^00\./.test((st.classes || {}).class_code || '')) return; if (!by.has(k)) by.set(k, { ...w, parts: [] }); by.get(k).parts.push(w.part); });
      T.wait = [...by.values()];
      document.querySelectorAll('.t-wn').forEach(n => { n.textContent = T.wait.length; n.hidden = !T.wait.length; }); /* chỉ đổi số ở mục Bài nộp, không vẽ lại trang */
    }
    /* Ghi kết quả vào chính bài viết: trang học viên đọc nhận xét ở đây, không đọc ở bảng grades. v trống là Đã sửa trên lớp */
    async function markWriting(aid, stid, v, on) {
      let q = S.c.from('writing_submissions').update({ ...v, reviewed_at: on === false ? null : new Date().toISOString() }).eq('assignment_id', aid).eq('student_id', stid);
      if (!v && on !== false) q = q.is('reviewed_at', null); /* chỉ đánh dấu Task chưa chấm, giữ nguyên nhận xét của Task đã chấm */
      const r = await q.select('id');
      if (r.error) throw r.error;
      if (!(r.data || []).length) throw new Error('Không tìm thấy bài viết của học viên.');
    }
    async function afterWriting() { if (window.GBTodo) GBTodo.refresh(); await Promise.all([loadWait(), T.sub ? loadSubs() : null]).catch(() => {}); if (T.view === 'submissions') drawTeacher(); }
    function waitHtml() {
      const L = T.wait || []; if (!L.length) return '';
      return `<section class="card t-wait"><h2>Writing chờ chấm<span class="tag bg-slate-100 text-slate-600">${L.length} bài</span></h2>${L.map(w => { const st = w.students, c = st.classes || {}, d = `data-aid="${w.assignment_id}" data-stid="${w.student_id}"`, at = new Date(w.submitted_at);
        return `<div class="t-wait-r"><div><b>${esc(st.student_name)}</b><span>${esc(c.class_name || c.class_code || '')} · ${esc(String((w.assignments || {}).assignment_name || '').replace(/^IE · | · Mock test$/g, ''))} · nộp ${pad(at.getDate())}/${pad(at.getMonth() + 1)}</span></div><button type="button" class="btn-soft" data-t="wr-class" ${d}>Đã sửa trên lớp</button><button type="button" class="btn-soft t-wait-go" data-t="grade" ${d}>Chấm</button></div>`; }).join('')}</section>`;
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
    /* Ô điểm theo band descriptor IELTS: khoá lưu trong grades.criteria, tên ô */
    const CRIT = { writing: [['tr', 'Task response'], ['cc', 'Coherence and cohesion'], ['lr', 'Lexical resource'], ['gra', 'Grammatical range and accuracy']],
      speaking: [['fc', 'Fluency and coherence'], ['lr', 'Lexical resource'], ['gra', 'Grammatical range and accuracy'], ['pr', 'Pronunciation']] };
    const grInp = (id, label, val, extra) => `<label class="gr-f"><span>${label}</span><input id="${id}" type="number" inputmode="decimal" value="${val == null ? '' : val}" ${extra || ''}></label>`;
    const BANDS = 'step="0.5" min="0" max="9"';
    const bandForm = (l, cr, band) => `<div class="gr-bands">${l.map(([k, n]) => grInp('gr-' + k, n, cr[k], BANDS)).join('')}</div>${grInp('gr-band', 'Overall band', band, BANDS)}`;
    /* Đủ bốn tiêu chí thì tự tính Overall, làm tròn 0.5 như cũ */
    const bindBands = (m, l) => { const el = k => m.querySelector('#gr-' + k); l.forEach(([k]) => { if (el(k)) el(k).addEventListener('input', () => { const v = l.map(([x]) => el(x).value); if (v.every(x => x !== '')) el('band').value = Math.round(v.reduce((p, q) => p + Number(q), 0) / l.length * 2) / 2; }); }); };
    const badBand = v => v != null && (Number.isNaN(v) || v < 0 || v > 9 || v * 2 % 1);
    /* Chấm Speaking ngay trong buổi học, không cần bài đã giao: mỗi em mỗi ngày một dòng trong grades (assignment_id để trống) */
    async function tSpeak(sid) {
      const s = T.sess.find(x => x.id === sid); if (!s) return;
      const list = T.stu[s.class_id] || []; if (!list.length) { LMS.toast('Lớp chưa có học viên.'); return; }
      const now = ymd(new Date()), day = s.session_date > now ? now : s.session_date, L = CRIT.speaking, at = day === now ? null : new Date(day + 'T' + (hhmm(s.start_time) || '12:00') + ':00+07:00').toISOString();
      const r0 = await S.c.from('grades').select('id,student_id,band,criteria,feedback').in('student_id', list.map(x => x.id)).eq('skill', 'speaking').is('assignment_id', null).gte('graded_at', day + 'T00:00:00+07:00').lt('graded_at', addDays(day, 1) + 'T00:00:00+07:00').order('graded_at');
      if (r0.error) throw r0.error;
      const saved = {}, draft = {}; (r0.data || []).forEach(g => { saved[g.student_id] = g; });
      const old = document.getElementById('gm-modal'); if (old) old.remove();
      const m = document.createElement('div'); m.id = 'gm-modal'; let cur = (list.find(x => !saved[x.id]) || list[0]).id;
      m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true" aria-label="Chấm Speaking"><div class="gm-head"><span class="gm-title">Speaking · ${esc((s.classes || {}).class_name || (s.classes || {}).class_code || '')} · ${fmtDay(day)}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body gr-body"><label class="gr-f"><span>Học viên</span><select class="field" id="gr-st"></select></label>${bandForm(L, {}, null)}<label class="gr-f"><span>Nhận xét</span><textarea id="gr-fb" rows="3"></textarea></label><div class="gr-act"><button type="button" class="btn-soft" id="gr-save">Lưu điểm</button></div></div></div>`;
      const $g = id => m.querySelector('#' + id), ids = L.map(x => x[0]), num0 = id => $g(id).value === '' ? null : Number($g(id).value);
      const read = () => ({ criteria: Object.fromEntries(ids.map(k => [k, num0('gr-' + k)])), band: num0('gr-band'), feedback: $g('gr-fb').value.trim() || null });
      const put = () => {
        const g = draft[cur] || saved[cur] || {}, cr = g.criteria || {}; ids.forEach(k => { $g('gr-' + k).value = cr[k] == null ? '' : cr[k]; }); $g('gr-band').value = g.band == null ? '' : g.band; $g('gr-fb').value = g.feedback || '';
        $g('gr-st').innerHTML = list.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(x.student_name)}${saved[x.id] ? ' ✓' : ''}</option>`).join('');
      };
      put(); bindBands(m, L);
      m.addEventListener('input', e => { if (e.target.id !== 'gr-st') draft[cur] = read(); });
      const close = async () => { if (Object.keys(draft).length && !await LMS.confirm('Có điểm chưa lưu. Đóng và bỏ các điểm này?')) return; m.remove(); };
      m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-gm-close]')) close(); });
      $g('gr-st').addEventListener('change', () => { cur = Number($g('gr-st').value); put(); });
      $g('gr-save').onclick = async () => {
        const v = read(), id = cur, b = $g('gr-save'); if (v.band == null) { LMS.toast('Nhập đủ bốn tiêu chí hoặc Overall band.'); return; }
        if ([...Object.values(v.criteria), v.band].some(badBand)) { LMS.toast('Band từ 0 đến 9, bước 0.5.'); return; }
        if (ids.every(k => v.criteria[k] == null)) v.criteria = null;
        b.disabled = true;
        try {
          const r = saved[id] ? await S.c.from('grades').update(v).eq('id', saved[id].id).select('id').single()
            : await S.c.from('grades').insert({ ...v, student_id: id, week_start: mondayKey(dOf(day)), skill: 'speaking', source: 'manual', graded_at: at || new Date().toISOString() }).select('id').single();
          if (r.error) { LMS.toast('Không lưu được: ' + r.error.message); return; }
          saved[id] = { ...v, id: r.data.id }; delete draft[id];
          const next = list.find(x => !saved[x.id]); LMS.toast('Đã lưu điểm ' + ((list.find(x => x.id === id) || {}).student_name || ''));
          if (next) { cur = next.id; put(); } else if (!Object.keys(draft).length) m.remove(); else put();
        } finally { b.disabled = false; }
      };
      document.body.appendChild(m); if (window.lucide) window.lucide.createIcons();
    }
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
      const skill = /writing/.test(nm) ? 'writing' : /speaking/.test(nm) ? 'speaking' : /listening/.test(nm) ? 'listening' : /reading/.test(nm) ? 'reading' : (a.skill || '');
      const tot0 = sumFirst(D.subs.filter(r => r.assignment_id === aid && r.student_id === stid)), first = tot0 != null ? { score: tot0 } : null;
      const [old, ws] = await Promise.all([S.c.from('grades').select('*').eq('student_id', stid).eq('assignment_id', aid).maybeSingle(), S.c.from('writing_submissions').select('part,body,word_count,reviewed_at,band,feedback').eq('student_id', stid).eq('assignment_id', aid).order('part')]);
      const W = (ws && ws.data) || [], inClass = W.length > 0 && W.every(w => w.reviewed_at && w.band == null && !w.feedback);
      const g = (old && old.data) || {}, cr = g.criteria || {};
      const inp = grInp;
      let body = '';
      if (prog === 'ielts' && skill === 'writing') {
        body = W.map(w => `<div class="gr-essay"><b>Task ${esc(w.part)} · ${w.word_count || 0} từ</b><div tabindex="0" role="region" aria-label="Bài viết Task ${esc(w.part)}">${esc(w.body || '')}</div></div>`).join('') + bandForm(CRIT.writing, cr, g.band);
      } else if (prog === 'ielts' && skill === 'speaking') {
        body = bandForm(CRIT.speaking, cr, g.band);
      } else if (prog === 'ielts') {
        body = `<div class="gr-grid">${inp('gr-score', 'Số câu đúng (/40)', g.score != null ? g.score : (first ? first.score : ''), 'step="1" min="0" max="40"')}${inp('gr-band', 'Band', g.band, 'step="0.5" min="0" max="9"')}</div><button type="button" class="btn-soft" id="gr-conv">Quy đổi sang band${skill === 'reading' ? ' (Academic)' : ''}</button>`;
      } else if (prog === 'gs') {
        body = `<div class="gr-grid">${inp('gr-score', 'Điểm (thang 10)', g.score, 'disabled')}</div><p class="gr-note">Chưa có thang điểm GS, ô đang khóa.</p>`;
      } else {
        body = `<div class="gr-grid">${inp('gr-score', 'Số câu đúng', g.score != null ? g.score : (first ? first.score : ''), 'step="1" min="0"')}${inp('gr-total', 'Tổng số câu', g.total, 'step="1" min="0"')}</div>`;
      }
      /* Cách làm bài (mock-track.js): chỉ để giáo viên xem, học viên không thấy */
      if (!CRIT[skill] && window.GBTrack) {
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
      body += `<label class="gr-f"><span>Nhận xét</span><textarea id="gr-fb" rows="4">${esc(g.feedback || '')}</textarea></label><div class="gr-act">${W.length && (inClass || W.some(w => !w.reviewed_at)) ? `<button type="button" class="btn-soft" id="gr-class">${inClass ? 'Bỏ đánh dấu đã sửa' : 'Đã sửa trên lớp'}</button>` : ''}<button type="button" class="btn-soft" id="gr-save">Lưu điểm</button></div>`;
      const old2 = document.getElementById('gm-modal'); if (old2) old2.remove();
      const m = document.createElement('div'); m.id = 'gm-modal';
      m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true"><div class="gm-head"><span class="gm-title"><i data-lucide="pencil-line"></i>${esc(st.student_name)} · ${esc(a.assignment_name)}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body gr-body">${body}</div></div>`;
      m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-gm-close]')) m.remove(); });
      document.body.appendChild(m); if (window.lucide) window.lucide.createIcons();
      const $g = id => m.querySelector('#' + id), val = id => { const el = $g(id); return el && el.value !== '' ? Number(el.value) : null; };
      if ($g('gr-conv')) $g('gr-conv').onclick = () => { const n = val('gr-score'); if (n == null) return; $g('gr-band').value = toBand(n, skill === 'reading' ? BAND_R : BAND_L); };
      if (CRIT[skill] && $g('gr-lr')) bindBands(m, CRIT[skill]);
      if ($g('gr-class')) $g('gr-class').onclick = async () => {
        if (!inClass && [...m.querySelectorAll('.gr-f input,.gr-f textarea')].some(x => x.value.trim())) { LMS.toast('Đã nhập điểm hoặc nhận xét thì bấm Lưu điểm'); return; }
        const b = $g('gr-class'); b.disabled = true;
        try { await markWriting(aid, stid, null, !inClass); LMS.toast(inClass ? 'Đã bỏ đánh dấu' : 'Đã đánh dấu sửa trên lớp'); m.remove(); await afterWriting(); } catch (e) { b.disabled = false; LMS.toast('Không lưu được: ' + e.message); }
      };
      $g('gr-save').onclick = async () => {
        if (W.length && ![...m.querySelectorAll('.gr-f input,.gr-f textarea')].some(x => x.value.trim())) { LMS.toast('Nhập điểm hoặc nhận xét trước khi lưu'); return; }
        if (W.length && [...m.querySelectorAll('.gr-bands input,#gr-band')].some(x => badBand(x.value === '' ? null : Number(x.value)))) { LMS.toast('Band từ 0 đến 9, bước 0.5'); return; }
        const row = { student_id: stid, assignment_id: aid, week_start: wk, skill: skill || null, source: 'manual', feedback: ($g('gr-fb').value || '').trim() || null, graded_at: new Date().toISOString() };
        if ($g('gr-score')) row.score = val('gr-score'); if ($g('gr-total')) row.total = val('gr-total'); if ($g('gr-band')) row.band = val('gr-band');
        if ($g('gr-lr')) row.criteria = Object.fromEntries(CRIT[skill].map(([k]) => [k, val('gr-' + k)]));
        const r = await S.c.from('grades').upsert(row, { onConflict: 'student_id,assignment_id' });
        if (r.error) { LMS.toast('Không lưu được: ' + r.error.message); return; }
        if (W.length) { try { await markWriting(aid, stid, { band: row.band, feedback: row.feedback }); } catch (e) { LMS.toast('Đã lưu điểm nhưng chưa gửi được nhận xét. Bấm Lưu lại.'); return; } }
        LMS.toast('Đã lưu điểm'); m.remove(); if (W.length) await afterWriting();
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
      const [a, b, cs, cl, as, mg, sp] = await Promise.all([S.c.from('week_materials').select('title,url,week_start,class_ids').eq('kind', 'slide'), S.c.from('library_items').select('title,url,program,group_label,group_order,part,assignment_id'), S.c.from('class_settings').select('class_id,is_archived'), S.c.from('classes').select('id,is_active,class_code'), S.c.from('assignments').select('id,page_path,is_active'), S.c.from('app_settings').select('value').eq('key', 'ic_merge').maybeSingle(), S.c.from('app_settings').select('value').eq('key', 'ic_buoi').maybeSingle()]);
      if (!sp.error) T.icPick = (sp.data || {}).value || {};
      for (const r of [a, b, mg]) if (r.error) throw r.error;
      /* Lớp lưu trữ (hoặc đã tắt) không có In-class: bỏ slide chỉ giao cho lớp lưu trữ */
      const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id).concat((cl.data || []).filter(x => x.is_active === false).map(x => x.id)));
      T.icDone = {}; T.icTot = null; T.icCode = {}; (cl.data || []).forEach(x => { if (!arch.has(x.id)) T.icCode[x.id] = x.class_code; });
      const seen = {}, out = [], soanId = u => (/soan\/de-\w+\.html\?d=(\d+)/.exec(String(u || '')) || [])[1], gone = new Set((as.data || []).filter(x => x.is_active === false).map(x => soanId(x.page_path)).filter(Boolean)), lib = (b.data || []).filter(x => !(x.url && gone.has(soanId(x.url)))); /* đề soạn đã gỡ thì ẩn luôn In-class */
      a.data = (a.data || []).filter(x => !(x.class_ids || []).length || (x.class_ids || []).some(id => !arch.has(id)));
      /* Bài thuộc Đề/Unit nào: theo kho; bài cũ chưa vào kho thì suy từ đường dẫn file */
      T.libPos = {}; (as.data || []).forEach(x => { const p = icPlace(String(x.page_path || ''), {}); if (p.prog !== 'Khác') T.libPos[x.id] = { prog: p.prog, group: p.group }; });
      lib.forEach(x => { if (x.assignment_id) { const p = icPlace('', x); T.libPos[x.assignment_id] = { prog: p.prog, group: p.group }; } });
      lib.filter(x => x.url).concat(a.data || []).forEach(x => { const u = String(x.url || ''); if (!u || seen[u]) return; seen[u] = 1; out.push(Object.assign({}, x, icPlace(u, x))); });
      /* Bảo tự gộp (nút Gộp): thay các bài đã chọn trong Đề/Unit đó bằng một link có tab; bài lấy từ Unit khác vẫn còn ở Unit của nó. Làm trước phần tự gộp bên dưới */
      T.icRaw = out.slice(); T.icMg = ((mg.data || {}).value || {}).items || [];
      T.icMg.forEach(g => {
        const L = g.tabs.map(t => ({ t, x: T.icRaw.find(x => icKey(x.url) === t.u) })).filter(z => z.x); if (!L.length) return;
        L.forEach(z => { const i = out.indexOf(z.x); if (i >= 0 && z.x.prog === g.prog && z.x.group === g.group) out.splice(i, 1); });
        out.push({ mid: g.id, prog: g.prog, sub: g.sub, group: g.group, order: g.order, title: g.name, part: '', skill: '', url: 'soan/gop-inclass.html?name=' + encodeURIComponent(g.name) + L.map(z => '&t=' + encodeURIComponent(z.t.u) + '&l=' + encodeURIComponent(z.t.n)).join('') });
      });
      /* Đề soạn trong Học liệu, cùng Đề NN thì mở chung một trang có tab (soan/gop-inclass.html): IELTS theo kỹ năng, AC12 gồm TN THPT và V-ACT (chỉ Đề thi, đề cương và bài tập để riêng) */
      const by = {}; out.forEach(x => { const d = soanId(x.url), k = !d ? '' : x.prog === 'IE' ? x.skill.toLowerCase() : x.part === 'In-class' ? { TN: 'tn', DGNL: 'dgnl' }[x.program] : ''; if (k) (by[x.prog + x.group] = by[x.prog + x.group] || {})[k] = { d, x }; });
      Object.values(by).forEach(g => { const L = ['reading', 'listening', 'writing', 'tn', 'dgnl'].filter(k => g[k]); if (L.length < 2) return; const f = g[L[0]].x, no = (/(\d+)$/.exec(f.group) || ['', ''])[1]; out.splice(out.indexOf(f), 1, Object.assign({}, f, { url: f.url.replace(/de-inclass\.html.*$/, '') + 'gop-inclass.html?n=' + no + L.map(k => '&' + k + '=' + g[k].d).join(''), title: g.tn ? 'AC12 ' + no + ' - In-class (TN THPT, V-ACT)' : 'Test ' + no + ' - In-class', part: '', skill: '' })); L.slice(1).forEach(k => out.splice(out.indexOf(g[k].x), 1)); });
      T.ic = out;
    }
    /* Đường dẫn In-class trong trang mình, không kèm tên miền; link ngoài thì trả rỗng (không gộp được) */
    function icKey(u) { try { const x = new URL(String(u || ''), new URL('.', location.href)); return (x.host === location.host || x.host === 'gb-learninghub.com') && /\.html$/.test(x.pathname) ? x.pathname.replace(/^\//, '') + x.search : ''; } catch (e) { return ''; } }
    /* Cửa sổ Gộp In-class: tick bài nào thì bài đó thành một tab, thứ tự tick là thứ tự tab. id có thì là sửa lần gộp cũ. Lưu ở app_settings khoá ic_merge { items: [{ id, prog, sub, group, order, name, tabs: [{ u, n }] }] } */
    function icJoin(prog, group, id) {
      const old = T.icMg.find(g => g.id === id), seen = {}, sub = (T.ic.find(x => x.prog === prog && x.group === group && (!id || x.mid === id)) || {}).sub;
      const raw = T.icRaw.filter(x => { const k = icKey(x.url); return x.prog === prog && x.sub === sub && k && !seen[k] && (seen[k] = 1); }), at = raw.find(x => x.group === group) || old || {};
      const taken = new Set(T.icMg.filter(g => g !== old && g.prog === prog && g.group === group).flatMap(g => g.tabs.map(t => t.u)));
      const RANK = ['Lý thuyết', 'Từ vựng', 'Ngữ âm', 'Ngữ pháp', 'Nghe', 'Nói', 'Đọc', 'Viết', 'Bài tập'], rk = x => { const i = RANK.findIndex(n => String(x.part || '').startsWith(n)); return i < 0 ? 99 : i; };
      const nameOf = x => String(x.part || '').replace(/ ?·? ?In-class$/, '') || String(x.title || '').replace(/ · In-class$/, '').replace(/^\S+ · /, '') || x.skill || 'Bài';
      const here = raw.filter(x => x.group === group && !taken.has(icKey(x.url))).sort((a, b) => rk(a) - rk(b)), rest = raw.filter(x => x.group !== group).sort((a, b) => b.order - a.order || rk(a) - rk(b));
      const names = {}; (old ? old.tabs : []).forEach(t => { names[t.u] = t.n; });
      const lost = old ? old.tabs.filter(t => !raw.some(x => icKey(x.url) === t.u)) : [];
      let pick = old ? old.tabs.filter(t => !lost.includes(t)).map(t => t.u) : here.map(x => icKey(x.url));
      const row = (x, far) => { const u = icKey(x.url), n = names[u] || nameOf(x), t = (far ? x.group + ' · ' : '') + nameOf(x); return `<div class="t-jn" data-u="${esc(u)}"><button type="button" class="t-jn-b" aria-pressed="false" aria-label="${esc('Chọn ' + t)}"><i></i><span>${esc(t)}</span></button><input class="field" maxlength="40" value="${esc(n)}" aria-label="${esc('Tên tab của ' + t)}" placeholder="Tên tab"></div>`; };
      const was = document.getElementById('gm-modal'); if (was) was.remove();
      const m = document.createElement('div'); m.id = 'gm-modal';
      m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true" aria-label="Gộp In-class"><div class="gm-head"><span class="gm-title">Gộp In-class · ${esc(group)}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body gr-body"><label class="gr-f"><span>Tên</span><input class="field" id="jn-name" maxlength="60" value="${esc(old ? old.name : group)}"></label><p class="t-jn-h">Bấm chọn bài. Số là thứ tự tab.</p>${here.map(x => row(x)).join('')}${rest.length ? `<details class="t-jn-more"${rest.some(x => pick.includes(icKey(x.url))) ? ' open' : ''}><summary>Lấy thêm từ chỗ khác (${rest.length})</summary>${rest.map(x => row(x, 1)).join('')}</details>` : ''}<div class="gr-act">${old ? '<button type="button" class="btn-soft" id="jn-del">Bỏ gộp</button>' : ''}<button type="button" class="btn-soft" data-gm-close>Hủy</button><button type="button" class="btn-primary" id="jn-save">${old ? 'Lưu' : 'Gộp'}</button></div></div></div>`;
      document.body.appendChild(m); if (window.lucide) lucide.createIcons();
      const paint = () => { m.querySelectorAll('.t-jn').forEach(r => { const i = pick.indexOf(r.dataset.u); r.classList.toggle('on', i >= 0); r.querySelector('i').textContent = i < 0 ? '' : i + 1; r.querySelector('button').setAttribute('aria-pressed', String(i >= 0)); }); m.querySelector('#jn-save').disabled = pick.length < 2; };
      paint();
      const save = async (item, msg) => {
        const bs = m.querySelectorAll('.gr-act button'); bs.forEach(b => { b.disabled = true; });
        try {
          const r = await S.c.from('app_settings').select('value').eq('key', 'ic_merge').maybeSingle(); if (r.error) throw r.error;
          const L = ((r.data || {}).value || {}).items || [], i = old ? L.findIndex(g => g.id === old.id) : -1; if (i >= 0) { if (item) L[i] = item; else L.splice(i, 1); } else if (item) L.push(item);
          const w = await S.c.from('app_settings').upsert({ key: 'ic_merge', value: { items: L } }); if (w.error) throw w.error;
          m.remove(); LMS.toast(msg); await loadInclass(); drawTeacher();
        } catch (e) { LMS.toast('Không lưu được: ' + errText(e)); bs.forEach(b => { b.disabled = false; }); paint(); }
      };
      m.addEventListener('click', e => {
        if (e.target === m || e.target.closest('[data-gm-close]')) return m.remove();
        const b = e.target.closest('.t-jn-b'); if (b) { const u = b.parentNode.dataset.u; pick = pick.includes(u) ? pick.filter(x => x !== u) : pick.concat(u); return paint(); }
        if (e.target.closest('#jn-del')) return save(null, 'Đã bỏ gộp');
        if (e.target.closest('#jn-save')) { const nm = u => { const q = [...m.querySelectorAll('.t-jn')].find(r => r.dataset.u === u).querySelector('input'); return q.value.trim() || q.defaultValue; }; save({ id: old ? old.id : Date.now().toString(36), prog, sub, group, order: at.order || 0, name: m.querySelector('#jn-name').value.trim() || group, tabs: pick.map(u => ({ u, n: nm(u) })).concat(lost) }, old ? 'Đã lưu' : 'Đã gộp ' + pick.length + ' bài'); }
      });
    }
    /* Số học sinh của lớp đã làm bài (Mock hoặc Practice) thuộc từng Đề/Unit trong kho: để chọn đề dạy chưa ai làm */
    async function loadIcDone(cid) {
      const stu = (await loadStudents()).filter(x => x.class_id === cid), ids = stu.map(x => x.id), key = String(cid);
      if (!ids.length) { T.icDone[key] = { n: 0, g: {} }; return; }
      const [a, b] = await Promise.all([S.c.from('submissions').select('assignment_id,student_id').in('student_id', ids), S.c.from('writing_submissions').select('assignment_id,student_id').in('student_id', ids)]);
      const g = {}; (a.data || []).concat(b.data || []).forEach(r => { const p = T.libPos[r.assignment_id]; if (!p) return; const k = p.prog + '|' + p.group; (g[k] = g[k] || new Set()).add(r.student_id); });
      T.icDone[key] = { n: ids.length, g: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.size])) };
    }
    /* Kho In-class: tổng số học sinh đã làm từng Đề/Unit, gộp mọi lớp đang học cùng chương trình. n: số học sinh theo chương trình; g: số em đã làm theo Đề/Unit */
    async function loadIcTotal() {
      const all = async t => { const out = []; for (let i = 0; ; i += 1000) { const r = await S.c.from(t).select('assignment_id,student_id').order('id').range(i, i + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if ((r.data || []).length < 1000) return out; } };
      const [stu, a, b] = await Promise.all([loadStudents(), all('submissions'), all('writing_submissions')]);
      const progs = {}, n = {}, g = {};
      stu.forEach(x => { progs[x.id] = icProgsOf(T.icCode[x.class_id]); progs[x.id].forEach(p => { n[p] = (n[p] || 0) + 1; }); });
      a.concat(b).forEach(r => { const p = T.libPos[r.assignment_id]; if (!p || !(progs[r.student_id] || []).includes(p.prog)) return; const k = p.prog + '|' + p.group; (g[k] = g[k] || new Set()).add(r.student_id); });
      T.icTot = { n, g: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.size])) };
    }
    const icProgsOf = code => { const c = String(code || '').toUpperCase(), m = /^AC0*(\d+)/.exec(c); return m ? ['GS' + +m[1]] : /^IE/.test(c) ? ['IE'] : /^TO/.test(c) ? ['TO'] : /^GT/.test(c) ? ['GT'] : []; };
    /* Mục In-class: TN THPT và V-ACT nằm chung trong AC12, thẻ con "V-ACT & TN THPT" (sub 'TN'), cạnh thẻ "Global Success" (sub 'GS'); giống trang Học liệu và trang học viên */
    const IC_SUBS = [['GS', 'Global Success'], ['TN', 'V-ACT & TN THPT']];
    function icPlace(u, x) { const p = icPlaceRaw(u, x); return p.prog === 'TN' || p.prog === 'DGNL' ? Object.assign(p, { prog: 'GS12', order: p.order + 1000, sub: 'TN' }) : p.prog === 'GS12' ? Object.assign(p, { sub: 'GS' }) : p; }
    function icPlaceRaw(u, x) {
      const t = decodeURIComponent(u).toLowerCase(), p2 = n => String(+n).padStart(2, '0'); let m;
      const sk = (/(reading|listening|writing|speaking)/.exec(t) || /^(reading|listening|writing|speaking) · /.exec(String(x.part || '').toLowerCase()) || [])[1]; /* đề soạn trong Học liệu: link giống nhau, kỹ năng ghi ở part */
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
    /* Phần In-class dùng chung cho mục In-class và Lịch dạy */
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
    /* Mọi Đề/Unit có In-class thuộc chương trình của lớp, mới nhất ở trên */
    const icPacks = code => icProgsOf(code).flatMap(p => { const g = {}; (T.ic || []).filter(f => f.prog === p).forEach(f => { (g[f.group] = g[f.group] || { prog: p, sub: f.sub, label: f.group, order: f.order, list: [] }).list.push(f); }); return Object.values(g).sort((a, b) => b.order - a.order); });
    /* In-class theo buổi (Bảo yêu cầu 26/12/2026): các lớp học cùng giờ chung một khung, bài của mọi chương trình trong buổi.
       Bấm Thêm để chọn bài cho buổi, từ hai bài thì mở chung một link có tab. Lưu ở app_settings khoá ic_buoi { "<ngày>|<giờ>": [{ u, n }] } */
    const icShort = p => /^GS\d+$/.test(p) ? 'Lớp ' + p.slice(2) : icName(p), icSlotKey = l => l[0].session_date + '|' + hhmm(l[0].start_time);
    const icSlot = el => [...el.querySelectorAll('.t-row[data-sid]')].map(r => T.sess.find(x => x.id === Number(r.dataset.sid))).filter(Boolean);
    const icProgsIn = l => [...new Set(l.flatMap(s => icProgsOf((s.classes || {}).class_code)))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    const icPicked = l => (T.icPick[icSlotKey(l)] || []).filter(t => T.ic.concat(T.icRaw || []).some(x => icKey(x.url) === t.u));
    function icPanel(l, many) {
      const inLib = new Set(Object.values(T.libPos).map(p => p.prog + '|' + p.group)), on = new Set(icPicked(l).map(t => t.u));
      const html = icProgsIn(l).map(p => {
        const ss = l.filter(s => icProgsOf((s.classes || {}).class_code).includes(p)), code = (ss[0].classes || {}).class_code, ds = [...new Set(ss.map(s => s.class_id))].map(c => T.icDone[String(c)]), wait = ds.some(d => !d), tot = wait ? 0 : ds.reduce((t, d) => t + d.n, 0);
        const packs = icPacks(code).filter(g => g.prog === p), who = [...new Set(ss.map(s => (s.classes || {}).class_name || (s.classes || {}).class_code || ''))].join(', ');
        const one = g => { const k = g.prog + '|' + g.label, n = wait ? 0 : ds.reduce((t, d) => t + (d.g[k] || 0), 0), multi = g.list.length > 1;
          const add = f => { const u = icKey(f.url), nm = (many ? icShort(p) + ' · ' : '') + g.label + (multi ? ' · ' + (f.skill || String(f.part || '').replace(/ ?·? ?In-class$/, '') || f.title || '') : ''); return u ? `<button type="button" class="t-ic-join" data-t="icpick" data-u="${esc(u)}" data-n="${esc(nm)}" aria-pressed="${on.has(u)}" aria-label="${esc((on.has(u) ? 'Bỏ ' : 'Thêm ') + nm)}">${on.has(u) ? 'Bỏ' : 'Thêm'}</button>` : ''; };
          return `<div class="t-ic-opt${multi ? ' multi' : ''}"><b>${esc(g.label)}</b><span class="t-ic-ph">${!inLib.has(k) ? '' : wait ? 'Đang đếm...' : tot ? `<em class="${n ? 'has' : 'none'}">${n}/${tot} em đã làm</em>` : ''}</span><div class="t-ic-files">${[...g.list].sort((a, b) => String(a.skill).localeCompare(String(b.skill))).map(f => link(f, multi ? f.title : 'Mở In-class') + add(f)).join('')}</div></div>`; };
        /* AC12: hai nhóm có tiêu đề; buổi có nhiều chương trình thì mỗi chương trình một tiêu đề kèm tên lớp */
        const subs = IC_SUBS.map(([k, n]) => [n, packs.filter(g => g.sub === k)]).filter(x => x[1].length), h = t => `<h4 class="t-ic-sub">${esc(t)}</h4>`;
        return subs.length ? subs.map(([n, L]) => h((many ? who + ' · ' : '') + n) + L.map(one).join('')).join('') : (many ? h(icShort(p) + ' · ' + who) + (packs.length ? '' : '<p class="t-none">Chưa có file In-class.</p>') : '') + packs.map(one).join('');
      }).join('');
      return `<div class="t-ic-pick">${html}</div>`;
    }
    function icPickBar(l) {
      const L = icPicked(l); if (!L.length) return '';
      const name = hhmm(l[0].start_time), url = L.length < 2 ? L[0].u : 'soan/gop-inclass.html?name=' + encodeURIComponent('Buổi ' + name) + L.map(t => '&t=' + encodeURIComponent(t.u) + '&l=' + encodeURIComponent(t.n)).join('');
      return `<div class="t-ic-mine t-ic-bar"><span>Buổi này</span>${L.map(t => `<span class="t-ic-one">${esc(t.n)}<button type="button" class="t-ic-join" data-t="icpick" data-u="${esc(t.u)}" data-n="${esc(t.n)}" aria-pressed="true" aria-label="${esc('Bỏ ' + t.n)}">Bỏ</button></span>`).join('')}<a class="btn-primary t-ic-go" href="${esc(url + (url.includes('?') ? '&' : '?') + 's=0000')}" target="_blank" rel="noopener">${L.length < 2 ? 'Mở In-class' : 'Mở chung ' + L.length + ' bài'}</a></div>`;
    }
    async function icPickSet(el, u, n) {
      const l = icSlot(el), k = icSlotKey(l), was = T.icPick[k] || [], now = was.some(t => t.u === u) ? was.filter(t => t.u !== u) : icPicked(l).concat({ u, n });
      T.icPick = Object.assign({}, T.icPick, { [k]: now }); icDayPaint(l[0].class_id);
      const bt = [...el.querySelectorAll('.t-ic-pick [data-t="icpick"]')].find(b => b.dataset.u === u); if (bt) bt.focus({ preventScroll: true });
      /* Lưu lần lượt; đọc bản mới nhất trước khi ghi để không đè buổi khác, bỏ buổi cũ hơn 60 ngày */
      T.icPickP = (T.icPickP || Promise.resolve()).then(async () => {
        const r = await S.c.from('app_settings').select('value').eq('key', 'ic_buoi').maybeSingle(); if (r.error) throw r.error;
        const v = Object.assign({}, (r.data || {}).value, { [k]: now }), old = ymd(new Date(Date.now() - 60 * 864e5)); Object.keys(v).forEach(x => { if (x < old || !v[x].length) delete v[x]; });
        const w = await S.c.from('app_settings').upsert({ key: 'ic_buoi', value: v }); if (w.error) throw w.error;
      }).catch(e => { T.icPick = Object.assign({}, T.icPick, { [k]: was }); icDayPaint(l[0].class_id); LMS.toast('Không lưu được: ' + errText(e)); });
      await T.icPickP;
    }
    /* Tải danh sách In-class một lần, dùng chung; lỗi thì lần gọi sau tải lại */
    function ensureIc() {
      if (T.ic && !T.icErr) return Promise.resolve();
      if (!T.icP) T.icP = loadInclass().then(() => { T.icErr = false; }, () => { T.ic = []; T.icErr = true; }).then(() => { T.icP = null; });
      return T.icP;
    }
    /* Lịch dạy: ô In-class và nhãn đếm trên từng hàng lớp. Chỉ thay đúng ô này, không vẽ lại trang để không mất ghi chú đang gõ */
    function icDayTag(s) { if (!T.ic || T.icErr) return ''; const n = icPacks((s.classes || {}).class_code).reduce((t, g) => t + g.list.length, 0); return `<span class="tag ${n ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}">${n ? n + ' In-class' : 'Chưa có In-class'}</span>`; }
    function icDayBox(l) {
      if (!T.ic) return '<p class="t-none">Đang tải In-class...</p>';
      if (T.icErr) return '<p class="t-none">Không tải được In-class. Tải lại trang để thử lại.</p>';
      const seen = {}, mine = l.flatMap(s => icGiven(s.class_id, [s])).filter(f => !seen[f.url] && (seen[f.url] = 1)), many = icProgsIn(l).length > 1, packs = l.some(s => icPacks((s.classes || {}).class_code).length);
      const lb = f => f.prog === 'Khác' || mine.some(z => z !== f && z.prog === f.prog && z.group === f.group) ? f.title : (many ? icShort(f.prog) + ' · ' : '') + f.group;
      return icPickBar(l) + (mine.length ? `<div class="t-ic-mine"><span>Giao tuần này</span><div class="t-ic-files">${mine.map(f => link(f, lb(f))).join('')}</div></div>` : '') + (packs ? icPanel(l, many) : mine.length ? '' : '<p class="t-none">Chương trình của lớp chưa có file In-class.</p>');
    }
    function icDayPaint(cid) {
      $('app').querySelectorAll('.t-slot').forEach(c => { const l = icSlot(c); if (!l.length || (cid != null && !l.some(s => s.class_id === cid))) return; c.querySelectorAll('.t-row[data-sid]').forEach(r => { const s = l.find(x => x.id === Number(r.dataset.sid)); if (s) r.querySelector('.t-ic-tag').innerHTML = icDayTag(s); }); c.querySelector('.t-ic-box').innerHTML = icDayBox(l); });
      icons();
    }
    function icDayLoad() {
      if (T.view !== 'day' || T.loading || !T.authed) return;
      if (!T.ic) { ensureIc().then(() => { if (T.view === 'day') { icDayPaint(); icDayLoad(); } }); return; }
      if (T.icErr) return;
      new Set([...$('app').querySelectorAll('.t-slot')].filter(c => c.querySelector('.t-body:not([hidden])')).flatMap(c => icSlot(c).map(s => s.class_id))).forEach(cid => {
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
      const inPc = T.ic.filter(x => x.prog === pc), subs = IC_SUBS.filter(([k]) => inPc.some(x => x.sub === k)), sub = subs.length ? (subs.find(([k]) => k === T.icSub) || subs[0])[0] : null;
      const groups = {}; inPc.filter(x => !sub || x.sub === sub).forEach(x => { (groups[x.group] = groups[x.group] || { label: x.group, order: x.order, list: [] }).list.push(x); });
      const gs = Object.values(groups).sort((a, b) => b.order - a.order);
      const tot = T.icTot, known = new Set(Object.values(T.libPos).map(p => p.prog + '|' + p.group));
      if (!tot && !T.icErr && !T.icTotP) T.icTotP = loadIcTotal().catch(() => { T.icTot = { n: {}, g: {} }; }).then(() => { T.icTotP = null; if (T.view === 'inclass') drawTeacher(); });
      const count = g => { const k = pc + '|' + g.label, d = tot ? tot.g[k] || 0 : 0; return !known.has(k) ? '' : !tot ? 'Đang đếm...' : tot.n[pc] ? `<em class="${d ? 'has' : 'none'}">${d}/${tot.n[pc]} em đã làm</em>` : ''; };
      const join = (g, tx, f) => `<button type="button" class="t-ic-join" data-t="icjoin" data-prog="${esc(pc)}" data-group="${esc(g.label)}"${f ? ` data-id="${esc(f.mid)}"` : ''} aria-label="${esc(tx + (f ? ' ' + f.title : ' In-class ' + g.label))}">${tx}</button>`;
      return `<section class="card t-ic-head"><div class="t-ic-progs" role="tablist">${progs.map(c => `<button type="button" role="tab" class="${c === pc ? 'on' : ''}" aria-selected="${c === pc}" data-t="icprog" data-prog="${esc(c)}">${esc(nameOf(c))}</button>`).join('')}</div>${subs.length ? `<div class="t-ic-progs t-ic-subs" role="tablist" aria-label="Phần của AC12">${subs.map(([k, n]) => `<button type="button" role="tab" class="${k === sub ? 'on' : ''}" aria-selected="${k === sub}" data-t="icsub" data-sub="${k}">${esc(n)}</button>`).join('')}</div>` : ''}</section>
        <section class="card t-ic-list">${gs.map(g => { const one = g.list.length === 1, t = one ? String(g.list[0].title || '') : '';
          return `<div class="t-ic-pack${one ? '' : ' multi'}"><b>${esc(g.label)}</b>${one ? `<span>${/· In-class$/.test(t) ? '' : esc(t)}</span>` : ''}<span class="t-ic-n">${count(g)}</span><div class="t-ic-files">${g.list.sort((a, b) => String(a.skill).localeCompare(String(b.skill))).map(f => link(f, one ? 'Mở In-class' : f.title) + (f.mid ? join(g, 'Sửa', f) : '')).join('')}${g.list.filter(f => !f.mid && icKey(f.url)).length > 1 ? join(g, 'Gộp') : ''}</div></div>`; }).join('')}</section>`;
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
        const line = r => { const res = [r.score != null ? '<b>' + num(r.score) + '</b>' : '', r.band != null ? '<b>B' + num(r.band) + '</b>' : ''].filter(Boolean).join(' · '), tr = r.done && r.tries > 1 ? '<span class="tag bg-slate-100 text-slate-600">Lần ' + r.tries + '</span>' : '', stt = !r.done ? '<span class="tag bg-amber-50 text-amber-700">Chưa nộp</span>' : r.late ? '<span class="tag bg-rose-50 text-rose-700">Trễ</span>' : '<span class="tag bg-emerald-50 text-emerald-700">Đã nộp</span>', bt = r.done ? `<button type="button" class="t-ic is-tx" data-t="grade" data-aid="${aid}" data-stid="${r.st.id}" aria-label="Chấm điểm" title="Chấm điểm">Chấm</button>` : ''; return `<div class="t-sub-row"><span class="t-sr-name">${esc(r.st.student_name)}</span><span class="t-sr-cls">${name(r.cls)}${dues.length > 1 ? `<small>${esc(fmtDue(r.due))}</small>` : ''}</span><span class="t-sr-code">${esc(r.st.student_code || '')}</span><span class="t-sub-meta"><i class="sl sl-res">${res}</i><i class="sl sl-try">${tr}</i><i class="sl sl-st">${stt}</i><i class="sl sl-bt">${bt}</i></span></div>`; };
        const list = flat.length ? '<div class="t-sub-row t-sub-cap"><span>Học viên</span><span>Lớp</span><span>MSHS</span><span class="t-sub-meta">Trạng thái</span></div>' + flat.map(line).join('') : '<div class="t-none">Lớp chưa có học viên.</div>';
        return `<section class="card t-sub" data-aid="${aid}"><div class="t-sub-head" aria-expanded="${T.subOpen.has(String(aid))}"><div class="t-cls"><b>${esc(g.a.assignment_name)}</b><span>${sub}</span></div><div class="t-sum"><span class="tag ${done.length === all.length && all.length ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${done.length}/${all.length} đã nộp</span>${late ? `<span class="tag bg-rose-50 text-rose-700">${late} nộp trễ</span>` : ''}${avg != null ? `<span class="tag bg-slate-100 text-slate-600">Điểm TB ${num(avg)}</span>` : ''}</div></div>
          <div class="t-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="t-sub-body" ${T.subOpen.has(String(aid)) ? '' : 'hidden'}>${list}</div></section>`;
      });
      return `<section class="card t-daybar"><h2><i data-lucide="inbox"></i><span>Bài nộp<span class="t-wide"> trong tuần</span></span></h2><button type="button" class="btn-soft" data-t="sub-approve"><i data-lucide="check-check"></i> Duyệt điểm toàn bộ</button><button type="button" class="t-ic" data-t="sub-refresh" aria-label="Tải lại bài nộp" title="Tải lại"><i data-lucide="refresh-cw"></i></button></section>${waitHtml()}${cards.join('') || '<section class="card text-center text-sm text-slate-500">Tuần này chưa giao bài online nào.</section>'}`;
    }

    const matFor = (m, cid, date) => (m.class_ids || []).includes(cid) && (!(m.session_dates || []).length || m.session_dates.includes(date));
    function tMat(m, cid, edit) {
      const shared = (m.class_ids || []).length > 1;
      return `<div class="t-mat"><a class="t-open" href="${esc(safeUrl(m.url))}"><i data-lucide="external-link"></i><span>${esc(m.title)}</span></a>${shared ? '<span class="tag bg-slate-100 text-slate-600">Dùng chung</span>' : ''}${edit ? `<button type="button" class="t-ic is-tx" data-t="mat-edit" data-id="${m.id}" aria-label="Sửa tài liệu">Sửa</button><button type="button" class="t-ic" data-t="mat-del" data-id="${m.id}" data-cid="${cid}" aria-label="Xóa khỏi lớp này"><i data-lucide="trash-2"></i></button>` : ''}</div>`;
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
          ${old ? `<div class="t-grid t-day-ic"><div><h3><i data-lucide="file-check-2"></i>Đã giao trong tuần</h3>${old}</div></div>` : ''}
          <div class="t-fields"><label class="t-wide">Ghi chú<textarea class="field" data-f="note" rows="2">${esc(s.note || '')}</textarea></label></div>${LMS.score.programOf(cl.class_code) === 'ielts' ? `<div><button type="button" class="btn-soft" data-t="speak" data-sid="${s.id}">Chấm Speaking</button></div>` : ''}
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
        return `<section class="card t-slot${mUp ? ' mode-up' : ''}${T.slotOpen.has(g.key) ? ' is-open' : ''}" data-key="${g.key}"><div class="t-slot-head"><div class="t-time">${label}</div>${mUp ? `<span class="tag t-mode-head">${first.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>` : ''}<select class="field t-status" data-st="${same ? first.status : 'mixed'}" data-f="status" data-sids="${g.s.map(x => x.id).join(',')}" aria-label="Trạng thái buổi">${same ? '' : '<option value="" selected disabled>Nhiều trạng thái</option>'}${Object.keys(STATUS).map(k => `<option value="${k}" ${same && k === first.status ? 'selected' : ''}>${STATUS[k][0]}</option>`).join('')}</select><button type="button" class="btn-primary t-save-btn" data-t="sess-save" aria-label="Lưu buổi học" title="Lưu buổi học"><i data-lucide="save" class="w-4 h-4"></i></button></div><div class="t-day-ic t-ic-slot"><h3><i data-lucide="monitor-play"></i>In-class</h3><div class="t-ic-box">${icDayBox(g.s)}</div></div>${g.s.map(tRow).join('')}</section>`;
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
        if (e.target.closest('[data-t="pick-open"]')) { close(); T.tile = ''; T.view = 'day'; T.slotOpen.add(key); T.sess.filter(x => x.session_date === T.date && hhmm(x.start_time) === key).forEach(x => T.open.add(x.id)); drawTeacher(); window.scrollTo(0, 0); }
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
      /* In-class nằm chung trong Lịch dạy (Bảo chốt 26/12/2026): chữ Tất cả In-class ở thanh ngày mở danh sách mọi bài, có nút Gộp */
      const swap = (v, tx) => `<button type="button" class="t-ic-join t-ic-all" data-t="view" data-view="${v}">${tx}</button>`, onP = k => T.view === k || (k === 'day' && T.view === 'inclass');
      const pill = (k, label, icon, cls = '') => `<button type="button" class="t-pill ${onP(k) ? 'on' : ''} ${cls}" data-t="view" data-view="${k}" aria-pressed="${onP(k)}"><i data-lucide="${icon}"></i><span>${label}</span>${k === 'submissions' ? `<b class="t-wn" title="Writing chờ chấm"${T.wait && T.wait.length ? '' : ' hidden'}>${T.wait ? T.wait.length : ''}</b>` : ''}</button>`;
      /* vẽ hai chỗ: máy tính nằm trong dải đầu trang, điện thoại nằm dưới dải; CSS ẩn một chỗ */
      const pills = `<div class="t-pills" role="group" aria-label="Chọn mục giảng dạy">${pill('day', 'Lịch dạy', 'calendar-days')}${pill('submissions', 'Bài nộp', 'inbox')}${pill('dict', 'Từ điển', 'book-a')}</div>`;
      const gnav = (window.LMS_NAV_ITEMS || []).map(([h, l, ic, pg]) => { const on = pg === 'teacher'; return `<button type="button" class="${on ? 'active' : ''}" data-t="go" data-href="${h}" ${on ? 'aria-current="page"' : ''}><i data-lucide="${ic}"></i><span>${l}</span></button>`; }).join('');
      const cal = days.map((k, i) => `<button type="button" class="week-calendar-day${cnt(k) ? ' has-session' : ''}${k === today ? ' today' : ''}${k === T.date ? ' selected' : ''}${T.next && T.next.s && T.next.s.session_date === k ? ' next-day' : ''}" data-t="day" data-date="${k}" aria-label="${fmtDay(k)}, ${cnt(k)} lớp" title="${fmtDay(k)} · ${cnt(k)} lớp"><span>${['T2','T3','T4','T5','T6','T7','CN'][i]}</span><b>${pad(dOf(k).getDate())}</b></button>`).join('');
      const slots = []; list.forEach(x => { const key = hhmm(x.start_time); let g = slots.find(z => z.key === key); if (!g) { g = { key, all: [] }; slots.push(g); } g.all.push(x); });
      const tt = T.loading ? LD : slots.length ?`<div class="t-tt-title">${fmtDay(T.date)}</div>${slots.map(g => `<button type="button" class="t-tt-slot${g.all.every(x => x.status === 'done') ? ' done' : ''}${T.pick === g.key ? ' picked' : ''}" data-t="pick" data-key="${g.key}" aria-pressed="${T.pick === g.key}">${g.key}<span class="t-tt-cls">${g.all.map(x => esc((x.classes && (x.classes.class_name || x.classes.class_code)) || '')).join(' · ')}</span></button>`).join('')}` : `<div class="text-sm text-slate-500">${fmtDay(T.date)}: không có buổi học.</div>`;
      /* đếm như Tổng quan và Lịch tuần: các lớp học cùng giờ là một buổi, bỏ buổi hủy, nghỉ */
      const live = T.sess.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)), nSlot = l => new Set(l.map(s => s.session_date + ' ' + s.start_time)).size, total = nSlot(live), left = nSlot(live.filter(s => s.status === 'planned')), done = total - left;
      const top = `<section class="student-stat-strip hd-strip hd-t" aria-label="Mục giảng dạy và tổng kết tuần">${pills}<div class="grid gap-3">${[[total, 'Buổi học', 'all'], [done, 'Đã dạy', 'done'], [left, 'Còn lại', 'left']].map(x => `<button type="button" class="stat-tile" data-t="tile" data-k="${x[2]}" aria-pressed="${T.view === 'day' && T.tile === x[2]}" title="Xem các buổi trong tuần"><span class="stat-n">${T.loading ? '–' : x[0]}</span><span class="stat-l">${x[1]}</span></button>`).join('')}</div></section>`;
      /* bấm ô Buổi học, Đã dạy, Còn lại: hiện mọi buổi thuộc mục đó trong tuần, gom theo ngày; chọn ngày hoặc bấm lại ô là về một ngày */
      const pickL = T.tile ? live.filter(s => T.tile === 'all' || (s.status === 'planned') === (T.tile === 'left')) : [];
      const weekPick = () => `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${{ all: 'Buổi học', done: 'Đã dạy', left: 'Còn lại' }[T.tile]} trong tuần</h2><span class="tag bg-slate-100 text-slate-600">${nSlot(pickL)} buổi</span>${swap('inclass', 'Tất cả In-class')}</section>${days.map(k => { const l = pickL.filter(s => s.session_date === k); return l.length ? `<h3 class="t-wkday">${fmtDay(k)}</h3>${tSlots(l)}` : ''; }).join('') || '<section class="card text-center text-sm text-slate-500">Tuần này không có buổi nào.</section>'}`;
      const body = T.loading ? `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${fmtDay(T.date)}</h2><span class="tag bg-slate-100 text-slate-600">…</span></section><section class="card text-center text-sm text-slate-500">Đang tải...</section>`
        : T.view === 'rail' ? '' : T.view === 'inclass' ? `<section class="card t-daybar"><h2><i data-lucide="monitor-play"></i>Tất cả In-class</h2>${swap('day', 'Về lịch dạy')}</section>` + tInclassView() : T.view === 'lessons' ? tWeekList('lesson') : T.view === 'submissions' ? tSubView() : T.view === 'dict' ? '<section class="card" id="t-dict"></section>'
        : T.tile ? weekPick() : `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${fmtDay(T.date)}</h2><span class="tag bg-slate-100 text-slate-600">${list.length} lớp</span>${swap('inclass', 'Tất cả In-class')}</section>${tSlots(list) || '<section class="card text-center text-sm text-slate-500">Không có lớp nào ngày này.</section>'}`;
      const hm = body.match(/^<section class="card t-daybar">[\s\S]*?<\/section>/), head = hm ? hm[0] : '', rest = body.slice(head.length);
      const railBase = `<section class="card t-sum"><h2><i data-lucide="bar-chart-3"></i>Tổng kết tuần</h2><div class="t-stats"><div class="t-stat c-all"><b>${T.loading ? '–' : total}</b><span>Buổi</span></div><div class="t-stat c-done"><b>${T.loading ? '–' : done}</b><span>Đã dạy</span></div><div class="t-stat c-left"><b>${T.loading ? '–' : left}</b><span>Còn lại</span></div></div></section>
        <section class="card"><div class="week-calendar-head"><span class="week-calendar-title"><i data-lucide="calendar-days"></i>Thời khóa biểu tuần ${wk}</span><span class="week-calendar-range">${range}</span></div><div class="week-calendar" role="grid" aria-label="Chọn ngày">${cal}</div><div class="t-tt">${tt}</div></section>
        `;
      const rail = railBase + (T.loading || !T.nextAt && !T.pick ? `<section class="card"><h2><i data-lucide="bell"></i>Lớp sắp tới</h2>${LD}</section>` : T.pick &&slots.find(g => g.key === T.pick) ? tPickCard(slots.find(g => g.key === T.pick).all) : tNextCard());
      const keepDict = T.view === 'dict' ? $('t-dict') : null; /* giữ nguyên khung Từ điển khi vẽ lại, không mất chữ đang gõ */
      $('app').innerHTML = `<div class="student-shell student-shell-inner-tabs"><div class="student-welcome"><div class="student-welcome-left"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img class="student-welcome-logo" src="logo-wordmark.png" alt="gblearninghub"></a><span class="student-welcome-brand-divider" aria-hidden="true"></span></div><div class="student-welcome-title"><h1>${titles[T.view]}</h1><p>Khu vực giảng dạy</p></div><div class="student-welcome-right"><div class="student-welcome-actions">${wkCtl}</div><div class="student-welcome-tools"></div></div></div>
        <aside class="student-sidebar" aria-label="Điều hướng giáo viên"><div class="student-brand"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img src="logo-wordmark.png" alt="gblearninghub"></a></div><nav class="student-nav t-gnav">${gnav}</nav></aside>
        <div class="student-workspace">${top}<section class="student-main" aria-label="Nội dung giảng dạy"><div class="t-stick">${pills}${head}<div class="m-week">${wkCtl}</div></div><div class="student-main-content t-content">${T.view === 'rail' ? `<div class="t-rail t-rail-m">${railBase}</div>` : rest}</div></section><aside class="student-rail t-rail" aria-label="Tổng kết và lịch tuần">${rail}</aside></div></div>`;
      if (T.view === 'dict') { const ph = $('t-dict'); if (keepDict && ph && keepDict !== ph) ph.replaceWith(keepDict); if (window.GBTeacherDict) GBTeacherDict.mount($('t-dict'), S.c); }
      const tools = document.querySelector('.student-welcome-tools');
      if (tools) ['btn-home', 'btn-mode', 'btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); });
      { const th = $('btn-theme'); if (th) th.hidden = T.on; }
      icons(); window.scrollTo(0, y); icDayLoad();
      { const g = document.querySelector('.t-gnav'), ac = g && g.querySelector('.active'); if (g && window.LMS_NAV_BIND) LMS_NAV_BIND(g); /* kéo thả đổi vị trí mục */ if (g && ac) g.scrollLeft = ac.offsetLeft - (g.clientWidth - ac.offsetWidth) / 2; }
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
        if (T.view === 'submissions') await Promise.all([loadSubs(), loadWait()]);
        else if (!T.wait) loadWait().catch(() => {});
        T.loading = false; bindTeacher(); drawTeacher(); prefetchWeeks(T.monday);
        /* Thẻ "lớp sắp tới" tải sau, xong thì vẽ lại, không giữ chậm cả trang */
        if (Date.now() - T.nextAt >= 60000) loadNext().then(() => { if (T.on && $('app').querySelector('.t-content')) drawTeacher(); });
      } catch (e) { T.loading = false; showError(errText(e)); }
    }
    /* vừa điểm danh ở cửa sổ Việc hôm nay; đang mở một buổi thì không vẽ lại, tránh mất ghi chú đang gõ */
    document.addEventListener('gb-att', () => { if (T.on && !document.querySelector('.t-body:not([hidden])')) tRefresh().catch(() => {}); });
    async function tRefresh() { await Promise.all([loadTeacherWeek(T.monday, true), loadNext()]); if (T.view === 'submissions') await Promise.all([loadSubs(), loadWait()]); drawTeacher(); }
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
          else if (k === 'pick-open') { T.tile = ''; T.view = 'day'; T.slotOpen.add(b.dataset.key); T.sess.filter(x => x.session_date === T.date && hhmm(x.start_time) === b.dataset.key).forEach(x => T.open.add(x.id)); drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'roster') tRoster(Number(b.dataset.cid), Number(b.dataset.sid));
          else if (k === 'icsub') { T.icSub = b.dataset.sub; drawTeacher(); }
          else if (k === 'icpick') await icPickSet(b.closest('.t-slot'), b.dataset.u, b.dataset.n);
          else if (k === 'icjoin') icJoin(b.dataset.prog, b.dataset.group, b.dataset.id);
          else if (k === 'icprog') { T.icProg = b.dataset.prog; drawTeacher(); }
          else if (k === 'tile') { T.tile = T.view === 'day' && T.tile === b.dataset.k ? '' : b.dataset.k; T.view = 'day'; drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'view') { T.tile = ''; T.view = b.dataset.view; if (T.view === 'inclass' && (!T.ic || T.icErr)) { drawTeacher(); await ensureIc(); } if (T.view === 'submissions') { drawTeacher(); await Promise.all([loadSubs(), loadWait()]); } drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'go') { document.documentElement.classList.add('lms-leaving'); location.href = b.dataset.href; }
          else if (k === 'grade') { await tGrade(Number(b.dataset.aid), Number(b.dataset.stid)); }
          else if (k === 'speak') { b.disabled = true; try { await tSpeak(Number(b.dataset.sid)); } finally { b.disabled = false; } }
          else if (k === 'sub-approve') await approveAll();
          else if (k === 'sub-refresh') { await Promise.all([loadSubs(), loadWait()]); drawTeacher(); LMS.toast('Đã tải lại bài nộp'); }
          else if (k === 'wr-class') { b.disabled = true; try { await markWriting(Number(b.dataset.aid), Number(b.dataset.stid)); LMS.toast('Đã đánh dấu sửa trên lớp'); await afterWriting(); } finally { b.disabled = false; } }
          else if (k === 'day') { T.tile = ''; const d = b.dataset.date; if (T.view !== 'rail') T.view = 'day'; if (mondayKey(dOf(d)) === T.monday) { T.date = d; history.replaceState(null, '', '#' + d); drawTeacher(); } else location.hash = '#' + d; }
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
      if (parts[0] === 'bai-nop') { /* từ cửa sổ Việc hôm nay: mở thẳng mục Bài nộp */
        history.replaceState(null, '', location.pathname); T.view = 'submissions';
        return renderTeacher('');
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
