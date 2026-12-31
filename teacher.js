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
    const T = { cache: new Map(), icPick: {}, allStu: null, authed: false, nextAt: 0, subOpen: new Set(), matOpen: new Set(), icMenu: '', hw: null, hwU: {}, hwOpen: 0, icSel: '', icDe: {}, icL: {}, icPt: {}, subShut: (() => { try { return !!localStorage.getItem('gb_sub_shut'); } catch (e) { return false; } })(), dayClosed: new Set(), dayOpenM: new Set(), pick: null, slotOpen: new Set(), on: false, bound: false, view: 'day', monday: '', date: '', openFor: '', open: new Set(), sess: [], mats: [], asg: [], next: null, sub: null, stu: {}, icDone: {}, libPos: {}, icBusy: new Set() };
    const addDays = (k, n) => { const d = dOf(k); d.setDate(d.getDate() + n); return ymd(d); };
    const hhmm = t => String(t || '').slice(0, 5);
    const safeUrl = u => /^\s*javascript:/i.test(u || '') ? '#' : (u || '#');

    async function fetchWeek(monday) {
      const sun = addDays(monday, 6);
      const cols = 'id,class_id,session_no,session_date,start_time,end_time,status,lesson,homework,note,mode,classes(class_code,class_name)';
      const qs = c => S.c.from('sessions').select(c).gte('session_date', monday).lte('session_date', sun).order('session_date').order('start_time');
      const [a0, b, c, d] = await Promise.all([
        qs(cols),
        S.c.from('week_materials').select('id,kind,skill,title,url,class_ids,sort_order,session_dates').eq('week_start', monday).order('sort_order').order('id'),
        S.c.from('assignment_classes').select('assignment_id,class_id,due_at,session_dates,assignments(assignment_name,assignment_code,kind,page_path,skill,parts)').eq('week_start', monday).eq('is_active', true),
        S.c.from('attendance').select('session_id,student_id,sessions!inner(session_date)').gte('sessions.session_date', monday).lte('sessions.session_date', sun)
      ]);
      let a = a0;
      if (a.error && /homework/i.test(a.error.message || '')) a = await qs(cols.replace('homework,', ''));
      for (const r of [a, b, c]) if (r.error) throw r.error;
      /* không tải được điểm danh thì att là null: không gắn nhãn, tránh báo nhầm */
      let att = null; if (!d.error) { att = {}; (d.data || []).forEach(x => { (att[x.session_id] = att[x.session_id] || {})[x.student_id] = 1; }); }
      return { sess: a.data || [], mats: b.data || [], asg: c.data || [], att };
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
      T.monday = monday; T.sess = w.sess; T.mats = w.mats; T.asg = w.asg; T.att = w.att;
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
    const waitN = () => (T.wait || []).length + (T.owait || []).length;
    async function loadWait() {
      const r = await S.c.from('writing_submissions').select('assignment_id,student_id,part,submitted_at,assignments(assignment_name),students(student_name,is_active,classes(class_code,class_name))').is('reviewed_at', null).order('submitted_at', { ascending: false });
      if (r.error) throw r.error;
      const by = new Map();
      (r.data || []).forEach(w => { const st = w.students || {}, k = w.assignment_id + '|' + w.student_id; if (!st.is_active || /^00\./.test((st.classes || {}).class_code || '')) return; if (!by.has(k)) by.set(k, { ...w, parts: [] }); by.get(k).parts.push(w.part); });
      T.wait = [...by.values()];
      const o = await S.c.from('open_answers').select('assignment_id,student_id,q,kind,submitted_at,assignments(assignment_name),students(student_name,is_active,classes(class_code,class_name))').is('reviewed_at', null).not('submitted_at', 'is', null).order('submitted_at', { ascending: false }), ob = new Map();
      (o.data || []).forEach(w => { const st = w.students || {}, k = w.assignment_id + '|' + w.student_id; if (!st.is_active || /^00\./.test((st.classes || {}).class_code || '')) return; if (!ob.has(k)) ob.set(k, { ...w, L: [] }); ob.get(k).L.push(w.kind); });
      T.owait = [...ob.values()]; const nw = waitN();
      document.querySelectorAll('.t-wn').forEach(n => { n.textContent = nw; n.hidden = !nw; }); /* chỉ đổi số ở mục Bài nộp, không vẽ lại trang */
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
      const L = T.wait || [], O = T.owait || [], open = !O.length ? '' : `<section class="card t-wait"><h2>Bài dịch, thu âm chờ chấm<span class="tag bg-slate-100 text-slate-600">${O.length} bài</span></h2>${O.map(w => { const st = w.students, c = st.classes || {}, at = new Date(w.submitted_at), v = w.L.filter(k => k === 'voice').length, t = w.L.length - v;
        return `<div class="t-wait-r"><div><b>${esc(st.student_name)}</b><span>${esc(c.class_name || c.class_code || '')} · ${esc(String((w.assignments || {}).assignment_name || '').replace(/ · (?:Mock|Practice) test$/, ''))} · ${[v ? v + ' bản thu' : '', t ? t + ' bài viết' : ''].filter(Boolean).join(', ')} · nộp ${pad(at.getDate())}/${pad(at.getMonth() + 1)}</span></div><button type="button" class="btn-soft t-wait-go" data-t="open-mark" style="margin-left:0!important;padding-left:0!important" data-aid="${w.assignment_id}" data-stid="${w.student_id}">Chấm</button></div>`; }).join('')}</section>`;
      if (!L.length) return open;
      return `${open}<section class="card t-wait"><h2>Writing chờ chấm<span class="tag bg-slate-100 text-slate-600">${L.length} bài</span></h2>${L.map(w => { const st = w.students, c = st.classes || {}, d = `data-aid="${w.assignment_id}" data-stid="${w.student_id}"`, at = new Date(w.submitted_at);
        return `<div class="t-wait-r"><div><b>${esc(st.student_name)}</b><span>${esc(c.class_name || c.class_code || '')} · ${esc(String((w.assignments || {}).assignment_name || '').replace(/^IE · | · Mock test$/g, ''))} · nộp ${pad(at.getDate())}/${pad(at.getMonth() + 1)}</span></div><button type="button" class="btn-soft" data-t="wr-class" ${d}>Đã sửa trên lớp</button><button type="button" class="btn-soft t-wait-go" data-t="grade" ${d}>Chấm</button></div>`; }).join('')}</section>`;
    }
    /* Chấm câu mở của đề soạn trong Học liệu: bài dịch, viết đoạn so với bản mẫu, bản thu âm kèm lời máy chép (bảng open_answers, exam-open.js) */
    async function openMark(aid, stid) {
      const [r, d] = await Promise.all([S.c.from('open_answers').select('*,assignments(assignment_name),students(student_name)').eq('assignment_id', aid).eq('student_id', stid).not('submitted_at', 'is', null).order('q'), S.c.from('exam_docs').select('live_teacher').or(`mock_id.eq.${aid},practice_id.eq.${aid}`).limit(1)]);
      if (r.error) throw r.error; const L = r.data || []; if (!L.length) { LMS.toast('Bài này không còn câu nào để chấm.'); return; }
      const K = ((((d.data || [])[0] || {}).live_teacher || {}).open) || {}, X = window.GBExamOpen, url = {}, STT = { wait: 'Máy đang chép lời, mở lại sau ít giây.', perm: 'Chưa chép được lời: khóa ElevenLabs chưa bật quyền Speech to Text.', quota: 'Chưa chép được lời: ElevenLabs đã hết credit.', fail: 'Chưa chép được lời.' };
      await Promise.all(L.filter(w => w.path).map(async w => { const u = await S.c.storage.from('voice').createSignedUrl(w.path, 3600); url[w.id] = u.data ? u.data.signedUrl : ''; }));
      const old = document.getElementById('gm-modal'); if (old) old.remove(); const m = document.createElement('div'); m.id = 'gm-modal';
      const said = w => w.transcript ? esc(w.transcript) : w.tr_state === 'ok' ? 'Máy không nghe được lời nào.' : STT[w.tr_state] || STT.fail;
      m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true" aria-label="Chấm bài"><div class="gm-head"><span class="gm-title">${esc((L[0].students || {}).student_name || '')} · ${esc((L[0].assignments || {}).assignment_name || '')}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body gr-body">${L.map(w => { const k = K[w.q] || {}, f = w.kind === 'text' && k.s && X ? X.diff(w.body, k.s) : null;
        return `<section class="om" data-id="${w.id}"><h3>Câu ${w.q}<span>${esc(k.f || (w.kind === 'voice' ? 'Thu âm' : 'Bài viết'))}</span></h3>${k.stem ? `<p class="om-q">${esc(k.stem)}</p>` : ''}${w.kind === 'voice' ? `${url[w.id] ? `<audio controls preload="none" src="${esc(url[w.id])}"></audio>` : '<p>Không mở được bản thu.</p>'}<div class="om-t"><b>Lời máy chép</b><p data-said>${said(w)}</p>${w.tr_state === 'ok' ? '' : '<button type="button" class="btn-soft" data-redo>Chép lại</button>'}</div>` : `<div class="om-t"><b>Bài của em</b><p>${esc(w.body || '')}</p></div>`}${f ? `<div class="om-t"><b>So với bản mẫu, giống ${f.pct}%</b><p data-diff></p></div>` : k.s ? `<div class="om-t"><b>Gợi ý</b><p>${esc(k.s)}</p></div>` : ''}<div class="om-g"><label class="om-sc"><b>Điểm</b><input type="number" aria-label="Điểm trên 10" min="0" max="10" step="0.25" inputmode="decimal" data-sc value="${w.score == null ? '' : Number(w.score)}"><b>/10</b></label><label class="gr-f"><span>Nhận xét</span><textarea rows="2" data-fb>${esc(w.feedback || '')}</textarea></label></div></section>`; }).join('')}<div class="gr-act"><button type="button" class="btn-soft" data-om-save>Lưu điểm</button></div></div></div>`;
      L.forEach(w => { const k = K[w.q] || {}, p = m.querySelector(`[data-id="${w.id}"] [data-diff]`); if (p) p.append(X.show(X.diff(w.body, k.s))); });
      m.addEventListener('click', async e => {
        if (e.target === m || e.target.closest('[data-gm-close]')) { m.remove(); return; }
        const rd = e.target.closest('[data-redo]'), sv = e.target.closest('[data-om-save]');
        if (rd) { const box = rd.closest('.om'), w = L.find(z => String(z.id) === box.dataset.id); rd.disabled = true; let j = {}; try { j = (await S.c.functions.invoke('exam-voice', { body: { redo: w.id } })).data || {}; } catch (_) { } w.transcript = j.text || null; w.tr_state = j.state || 'fail'; box.querySelector('[data-said]').innerHTML = said(w); rd.disabled = false; if (w.tr_state === 'ok') rd.remove(); }
        if (sv) {
          const V = L.map(w => { const b = m.querySelector(`[data-id="${w.id}"]`), s = b.querySelector('[data-sc]').value; return { id: w.id, score: s === '' ? null : Number(s), feedback: b.querySelector('[data-fb]').value.trim() || null }; }); if (V.some(v => v.score != null && !(v.score >= 0 && v.score <= 10))) { LMS.toast('Điểm từ 0 đến 10'); return; }
          sv.disabled = true; const at = new Date().toISOString(), R = await Promise.all(V.map(v => S.c.from('open_answers').update({ score: v.score, feedback: v.feedback, reviewed_at: at }).eq('id', v.id).select('id'))), bad = R.find(z => z.error || !(z.data || []).length); if (bad) { sv.disabled = false; LMS.toast('Không lưu được' + (bad.error ? ': ' + bad.error.message : ', tải lại trang rồi thử lại')); return; }
          LMS.toast('Đã lưu điểm'); m.remove(); await afterWriting();
        }
      });
      document.body.appendChild(m); if (window.lucide) window.lucide.createIcons();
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
      S.c.from('open_answers').select('id').eq('assignment_id', aid).eq('student_id', stid).not('submitted_at', 'is', null).then(z => { if (!(z.data || []).length || !m.isConnected) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-soft'; b.textContent = 'Xem bài dịch, thu âm'; b.onclick = () => openMark(aid, stid).catch(e => LMS.toast('Không mở được: ' + e.message)); m.querySelector('.gr-body').prepend(b); });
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
          const nq = (a.parts || []).reduce((n, p) => n + (p.qids || []).length, 0); /* đề tách phần chưa đủ 40 câu thì không quy ra band */
          if (ielts && (skill === 'reading' || skill === 'listening') && (!nq || nq >= 39)) row.band = toBand(tot, skill === 'reading' ? BAND_R : BAND_L);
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
      const [a, b, cs, cl, as, sp] = await Promise.all([S.c.from('week_materials').select('title,url,week_start,class_ids').eq('kind', 'slide'), S.c.from('library_items').select('title,url,program,group_label,group_order,part,assignment_id'), S.c.from('class_settings').select('class_id,is_archived'), S.c.from('classes').select('id,is_active,class_code'), S.c.from('assignments').select('id,page_path,is_active'), S.c.from('app_settings').select('value').eq('key', 'ic_buoi').maybeSingle()]);
      if (!sp.error) T.icPick = (sp.data || {}).value || {};
      for (const r of [a, b]) if (r.error) throw r.error;
      /* Lớp lưu trữ (hoặc đã tắt) không có In-class: bỏ slide chỉ giao cho lớp lưu trữ */
      const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id).concat((cl.data || []).filter(x => x.is_active === false).map(x => x.id)));
      T.icDone = {}; T.icCode = {}; (cl.data || []).forEach(x => { if (!arch.has(x.id)) T.icCode[x.id] = x.class_code; });
      const seen = {}, out = [], soanId = u => (/soan\/de-\w+\.html\?d=(\d+)/.exec(String(u || '')) || [])[1], gone = new Set((as.data || []).filter(x => x.is_active === false).map(x => soanId(x.page_path)).filter(Boolean)), lib = (b.data || []).filter(x => !(x.url && gone.has(soanId(x.url)))); /* đề soạn đã gỡ thì ẩn luôn In-class */
      a.data = (a.data || []).filter(x => !(x.class_ids || []).length || (x.class_ids || []).some(id => !arch.has(id)));
      /* Bài thuộc Đề/Unit nào: theo kho; bài cũ chưa vào kho thì suy từ đường dẫn file */
      T.libPos = {}; (as.data || []).forEach(x => { const p = icPlace(String(x.page_path || ''), {}); if (p.prog !== 'Khác') T.libPos[x.id] = { prog: p.prog, group: p.group, sk: icSk(x.page_path, {}) }; });
      lib.forEach(x => { if (x.assignment_id) { const p = icPlace('', x); T.libPos[x.assignment_id] = { prog: p.prog, group: p.group, sk: icSk('', x) }; } });
      lib.filter(x => x.url).concat(a.data || []).forEach(x => { const u = String(x.url || ''); if (!u || seen[u]) return; seen[u] = 1; out.push(Object.assign({}, x, icPlace(u, x))); });
      /* Đề soạn trong Học liệu, cùng Đề NN thì mở chung một trang có tab (soan/gop-inclass.html): IELTS theo kỹ năng, AC12 gồm TN THPT và V-ACT (chỉ Đề thi, đề cương và bài tập để riêng) */
      const by = {}; out.forEach(x => { const d = soanId(x.url), k = !d ? '' : x.prog === 'IE' ? x.skill.toLowerCase() : x.part === 'In-class' ? { TN: 'tn', DGNL: 'dgnl' }[x.program] : ''; if (k) (by[x.prog + x.group] = by[x.prog + x.group] || {})[k] = { d, x }; });
      Object.values(by).forEach(g => { const L = ['reading', 'listening', 'writing', 'tn', 'dgnl'].filter(k => g[k]); if (L.length < 2) return; const f = g[L[0]].x, no = (/(\d+)$/.exec(f.group) || ['', ''])[1]; out.splice(out.indexOf(f), 1, Object.assign({}, f, { url: f.url.replace(/de-inclass\.html.*$/, '') + 'gop-inclass.html?n=' + no + L.map(k => '&' + k + '=' + g[k].d).join(''), title: g.tn ? 'AC12 ' + no + ' - In-class (TN THPT, V-ACT)' : 'Test ' + no + ' - In-class', part: '', skill: '' })); L.slice(1).forEach(k => out.splice(out.indexOf(g[k].x), 1)); });
      /* Global Success dạy bằng phiếu in: In-class là trang Lý thuyết của đề (Bảo yêu cầu 31/12/2026), đứng trước; In-class bài tập cũ vẫn ở Bài khác */
      const lyT = {}; (as.data || []).forEach(x => { const d = /[?&]ly=1/.test(x.page_path || '') && x.is_active !== false && soanId(x.page_path); if (d) lyT[x.id] = d; });
      const put1 = {}; lib.forEach(x => { const d = x.assignment_id && lyT[x.assignment_id]; if (!d || !/^GS\d+$/.test(x.program) || put1[d]) return; put1[d] = 1; const pt = String(x.part || '').replace(/ · (Mock|Practice)$/, ''); out.push(Object.assign({}, x, { url: new URL('soan/de-lesson.html?d=' + d, new URL('.', location.href)).href, title: 'Lý thuyết' }, icPlace('', x), { ly: 1, skill: '', part: 'Lý thuyết ' + pt })); });
      T.ic = out; if (window.GBHw) await hwLoad().catch(() => { T.hw = null; });
    }
    /* Đường dẫn In-class trong trang mình, không kèm tên miền; link ngoài thì trả rỗng (không gộp được) */
    function icKey(u) { try { const x = new URL(String(u || ''), new URL('.', location.href)); return (x.host === location.host || x.host === 'gb-learninghub.com') && /\.html$/.test(x.pathname) ? x.pathname.replace(/^\//, '') + x.search : ''; } catch (e) { return ''; } }
    /* Số học sinh của lớp đã làm bài (Mock hoặc Practice) thuộc từng Đề/Unit trong kho: để chọn đề dạy chưa ai làm */
    async function loadIcDone(cid) {
      const stu = (await loadStudents()).filter(x => x.class_id === cid), ids = stu.map(x => x.id), key = String(cid);
      if (!ids.length) { T.icDone[key] = { n: 0, g: {}, p: {} }; return; }
      const [a, b] = await Promise.all([S.c.from('submissions').select('assignment_id,student_id,part').in('student_id', ids), S.c.from('writing_submissions').select('assignment_id,student_id,part').in('student_id', ids)]);
      const g = {}, pt = {}, put = (o, k, id) => (o[k] = o[k] || new Set()).add(id), size = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.size]));
      (a.data || []).concat(b.data || []).forEach(r => { const p = T.libPos[r.assignment_id]; if (!p) return; const k = p.prog + '|' + p.group; put(g, k, r.student_id); put(pt, k + '|' + p.sk, r.student_id); put(pt, k + '|' + p.sk + '|' + r.part, r.student_id); });
      T.icDone[key] = { n: ids.length, g: size(g), p: size(pt) }; /* p: theo từng passage, part: "IE|Đề 12|Reading|2" */
    }
    const icProgsOf = code => { const c = String(code || '').toUpperCase(), m = /^AC0*(\d+)/.exec(c); return m ? ['GS' + +m[1]] : /^IE/.test(c) ? ['IE'] : /^TO/.test(c) ? ['TO'] : /^GT/.test(c) ? ['GT'] : []; };
    /* In-class: TN THPT và V-ACT nằm chung trong AC12, thẻ con "V-ACT & TN THPT" (sub 'TN'), cạnh thẻ "Global Success" (sub 'GS'); giống trang Học liệu và trang học viên */
    const IC_SUBS = [['GS', 'Global Success'], ['TN', 'V-ACT & TN THPT']];
    function icPlace(u, x) { const p = icPlaceRaw(u, x); return p.prog === 'TN' || p.prog === 'DGNL' ? Object.assign(p, { prog: 'GS12', order: p.order + 1000, sub: 'TN' }) : p.prog === 'GS12' ? Object.assign(p, { sub: 'GS' }) : p; }
    function icPlaceRaw(u, x) {
      const t = decodeURIComponent(u).toLowerCase(), p2 = n => String(+n).padStart(2, '0'); let m;
      const sk = (/(reading|listening|writing|speaking)/.exec(t) || /^(reading|listening|writing|speaking) · /.exec(String(x.part || '').toLowerCase()) || [])[1]; /* đề soạn trong Học liệu: link giống nhau, kỹ năng ghi ở part */
      const skill = sk ? sk[0].toUpperCase() + sk.slice(1) : '';
      if (x.program && x.group_label) return { prog: x.program, group: x.group_label, order: x.group_order || 0, skill };
      if ((m = /ielts0*(\d+)/.exec(t))) return { prog: 'IE', group: 'Đề ' + p2(m[1]), order: +m[1] * 10, skill };
      if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(t))) return { prog: m[1].toUpperCase(), group: 'Đề ' + p2(m[2]), order: +m[2] * 10, skill };
      if ((m = /ac12-0*(\d+)-cu-inclass/.exec(t))) return { prog: 'TN', group: 'Đề ' + p2(m[1]) + ' (cũ)', order: +m[1] * 10 - 1, skill };
      if (/ac12-ck1/.test(t)) return { prog: 'GS12', group: 'Review Cuối kì 1', order: 55, skill };
      if ((m = /toeic-hk1-\d+(?:-0*(\d+))?/.exec(t))) return { prog: 'TO', group: 'Ôn tập HK1', order: 900, skill: 'Đề ' + p2(m[1] || 1) };
      if ((m = /toeic0*(\d+)/.exec(t))) return { prog: 'TO', group: 'Đề ' + p2(m[1]), order: +m[1] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)\d?-u0*(\d+)/.exec(t))) return { prog: 'GS' + m[1], group: 'Unit ' + p2(m[2]), order: +m[2] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)-hk1/.exec(t))) return { prog: 'GS' + m[1], group: 'Review Cuối kì 1', order: 65, skill };
      if (/\/gt\//.test(t)) { m = /gt0*\d+-0*(\d+)/.exec(t); return { prog: 'GT', group: m ? 'Chủ đề ' + p2(m[1]) : 'Chủ đề', order: m ? +m[1] * 10 : 999, skill }; }
      return { prog: 'Khác', group: 'Khác', order: 0, skill };
    }
    /* tên cột của bài trong phần Chọn phần: Reading, Listening..., TN THPT, V-ACT, còn lại là Đề */
    function icSk(u, x) { const p = icPlaceRaw(String(u || ''), x); return ({ TN: 'TN THPT', DGNL: 'V-ACT' })[p.prog] || (p.prog === 'IE' ? p.skill : '') || 'Đề'; }
    /* In-class trong Lịch dạy */
    const icPS = () => window.GBLibPrograms ? window.GBLibPrograms.DEFAULT_PROGRAMS : [], icName = c => (icPS().find(x => x.code === c) || { name: c }).name;
    const dShort = d => { const n = dOf(d).getDay(); return n ? 'Thứ ' + (n + 1) : 'Chủ nhật'; };
    function link(x, alt) { const href = safeUrl(x.url) + (x.url.includes('?') ? '&' : '?') + 's=0000'; return `<a class="t-ic-file" href="${esc(href)}" target="_blank" rel="noopener"><i data-lucide="monitor-play"></i><span>${esc((x.skill || alt || (x.prog && x.prog !== 'Khác' ? icName(x.prog) : '') || x.title || 'In-class') + (x.days ? ' · ' + x.days : ''))}</span><small>${esc(x.title || '')}</small></a>`; }
    /* File In-class gắn với bài hoặc slide giao riêng trong tuần đang xem; list là các buổi của lớp */
    function icGiven(id, list) {
      const seen = {}, out = [], add = f => { if (f.url && !seen[f.url]) { seen[f.url] = 1; out.push(f); } };
      const pos = T.asg.filter(z => z.class_id === id && z.assignments && list.some(x => onDay(z, x.session_date))).map(z => Object.assign({ at: (z.session_dates || []).length > 0 }, T.libPos[z.assignment_id] || icPlace(String(z.assignments.page_path || ''), {}))).filter(p => p.prog !== 'Khác');
      (T.ic || []).forEach(f => { const m = pos.filter(p => p.prog === f.prog && p.group === f.group); if (m.length) add(Object.assign({}, f, { at: m.some(p => p.at) })); });
      T.mats.filter(m => m.kind === 'slide' && list.some(x => matFor(m, id, x.session_date))).forEach(m => { const u = String(m.url || ''), ds = (m.session_dates || []).filter(d => list.some(x => x.session_date === d)); add(Object.assign({ url: u, title: m.title, days: ds.map(dShort).join(', ') }, icPlace(u, {}))); });
      return out;
    }
    /* Mọi Đề/Unit có In-class thuộc chương trình của lớp, mới nhất ở trên */
    const icPacks = code => icProgsOf(code).flatMap(p => { const g = {}; (T.ic || []).filter(f => f.prog === p).forEach(f => { (g[f.group] = g[f.group] || { prog: p, sub: f.sub, label: f.group, order: f.order, list: [] }).list.push(f); }); return Object.values(g).sort((a, b) => b.order - a.order); });
    /* In-class theo buổi (Bảo yêu cầu 26/12/2026): các lớp học cùng giờ chung một khung, bài của mọi chương trình trong buổi.
       Bấm Gộp để chọn bài cho buổi, từ hai bài thì mở chung một link có tab. Lưu ở app_settings khoá ic_buoi { "<ngày>|<giờ>": [{ u, n }] } */
    const icShort = p => /^GS\d+$/.test(p) ? 'Lớp ' + p.slice(2).padStart(2, '0') : icName(p), icSlotKey = l => l[0].session_date + '|' + hhmm(l[0].start_time);
    const icSlot = el => [...el.querySelectorAll('.t-row[data-sid]')].map(r => T.sess.find(x => x.id === Number(r.dataset.sid))).filter(Boolean);
    const icProgsIn = l => [...new Set(l.flatMap(s => icProgsOf((s.classes || {}).class_code)))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    const icPicked = l => (T.icPick[icSlotKey(l)] || []).filter(t => t.sk || T.ic.some(x => icKey(x.url) === t.u));
    /* Chọn phần cho chương trình luyện đề (Bảo yêu cầu 31/12/2026): IELTS, TOEIC chọn từng passage, part; TN THPT, V-ACT lấy cả đề.
       Mục đã chọn nằm chung khoá ic_buoi: { u: file In-class của đúng kỹ năng, n: tên, p: [thứ tự tab, từ 0], sk, g: Đề NN, pr: chương trình, c: [mã lớp] }; mở bằng soan/gop-inclass.html?p= */
    const icExam = g => g.prog === 'IE' || g.prog === 'TO' || g.sub === 'TN', icWhole = sk => sk === 'TN THPT' || sk === 'V-ACT', SKS = ['Reading', 'Listening', 'Writing', 'Speaking', 'TN THPT', 'V-ACT', 'Đề'];
    /* file In-class từng kỹ năng của một Đề: tách từ trang gộp (cả trang gộp viết tay lẫn đề soạn trong Học liệu) */
    function icLeaf(g) {
      const k = g.prog + '|' + g.label; if (T.icL[k]) return T.icL[k];
      const NM = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking', tn: 'TN THPT', dgnl: 'V-ACT' };
      return T.icL[k] = Promise.all(g.list.map(async f => {
        const u = icKey(f.url); if (!u) return [];
        if (/gop-inclass\.html\?/.test(u)) return [...new URLSearchParams(u.split('?')[1])].filter(x => NM[x[0]]).map(x => ({ sk: NM[x[0]], u: 'soan/de-inclass.html?d=' + x[1] }));
        if (/de-inclass\.html\?/.test(u)) return [{ sk: icSk(f.url, f), u }];
        const r = await fetch(u); if (!r.ok) throw new Error('Không mở được ' + u);
        const t = await r.text(), m = /FILES = \{([^}]*)\}/.exec(t); if (!m) return [{ sk: icSk(f.url, f), u, t }];
        return [...m[1].matchAll(/(\w+): '([^']+)'/g)].map(x => ({ sk: NM[x[1]] || x[1], u: icKey(new URL(x[2], new URL(u, new URL('.', location.href)))) }));
      })).then(a => a.flat().sort((x, y) => SKS.indexOf(x.sk) - SKS.indexOf(y.sk)), e => { delete T.icL[k]; throw e; });
    }
    /* tên các phần của một file, đọc ngay trong file bài hoặc bản đăng của đề soạn */
    function icPart(f) {
      if (icWhole(f.sk)) return Promise.resolve([]); if (T.icPt[f.u]) return T.icPt[f.u];
      const d = (/soan\/de-inclass\.html\?d=(\d+)/.exec(f.u) || [])[1], names = D => (D.passages || D.parts || D.tasks || []).map((p, i) => f.sk === 'Reading' ? 'Passage ' + (i + 1) : String(p.label || p.name || 'Part ' + (i + 1))).filter((p, i) => !D.use || D.use.inclass.at.includes(i));
      return T.icPt[f.u] = (async () => {
        if (d) { const r = await S.c.from('exam_docs').select('live').eq('id', Number(d)).maybeSingle(); if (r.error) throw r.error; return names((r.data || {}).live || {}); }
        let t = f.t; if (!t) { const r = await fetch(f.u); if (!r.ok) throw new Error('Không mở được ' + f.u); t = await r.text(); }
        const a = t.indexOf('window.DATA='); return a < 0 ? [] : names(JSON.parse(t.slice(a + 12, t.indexOf('</script>', a)).trim().replace(/;$/, '')));
      })().catch(e => { delete T.icPt[f.u]; throw e; });
    }
    const icNo = (sk, nm, i) => (/(\d+)/.exec(nm) || [0, i + 1])[1], icGroups = (l, p) => { const s = l.find(z => icProgsOf((z.classes || {}).class_code).includes(p)); return s ? icPacks((s.classes || {}).class_code).filter(g => g.prog === p && icExam(g)) : []; };
    const icCls = (l, p) => [...new Set(l.filter(s => icProgsOf((s.classes || {}).class_code).includes(p)).map(s => s.class_id))];
    /* số em đã làm một phần, tính trên các lớp cùng chương trình trong buổi */
    function icNum(l, p, k) { const D = icCls(l, p).map(c => T.icDone[String(c)]); return D.some(d => !d) ? null : { n: D.reduce((t, d) => t + ((d.p || {})[k] || 0), 0), all: D.reduce((t, d) => t + d.n, 0) }; }
    async function icSelLoad(l, p) { const g = icGroups(l, p).find(x => x.label === T.icDe[T.icSel]); if (!g) return; const L = await icLeaf(g), N = await Promise.all(L.map(icPart)); L.forEach((f, i) => { f.pt = N[i]; }); T.icShow = Object.assign({}, T.icShow, { [p + '|' + g.label]: L }); }
    function icSelHtml(l, p, key, many) {
      const G = icGroups(l, p), lab = T.icDe[key], g = G.find(x => x.label === lab), L = (T.icShow || {})[p + '|' + lab], on = icPicked(l);
      const top = `<div class="t-sel-r"><b>Đề</b><select class="t-sel-de" data-icde aria-label="Chọn đề">${G.map(x => `<option${x.label === lab ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>${g ? `<a class="t-sel-all" href="${esc(safeUrl(g.list[0].url) + (g.list[0].url.includes('?') ? '&' : '?') + 's=0000')}" target="_blank" rel="noopener">Mở cả đề</a>` : ''}</div>`;
      if (T.icSelErr) return `<div class="t-sel" data-p="${esc(p)}">${top}<p class="t-none">Không tải được các phần của đề. Chọn lại đề để thử lại.</p></div>`;
      if (!L) return `<div class="t-sel" data-p="${esc(p)}">${top}<p class="t-none">Đang tải...</p></div>`;
      return `<div class="t-sel" data-p="${esc(p)}">${top}${L.map((f, fi) => {
        const cur = on.find(t => t.u === f.u), base = p + '|' + lab + '|' + f.sk, cnt = k => { const c = icNum(l, p, k); return c && c.all ? `<i title="${c.n} trên ${c.all} em đã làm">${c.n}/${c.all}</i>` : ''; };
        const b = (nm, i, k) => { const o = cur && (i < 0 || (cur.p || []).includes(i)), m = /^(?:Passage|Part) (\d+)$/.exec(nm); return `<button type="button" data-t="icpart" data-f="${fi}" data-i="${i}" aria-pressed="${!!o}" title="${esc(nm)}" aria-label="${esc(f.sk + ' ' + nm)}"><span>${m ? `<u>${nm.split(' ')[0]} </u><s aria-hidden="true">P</s>${m[1]}` : esc(nm)}</span>${cnt(k)}</button>`; };
        return `<div class="t-sel-r"><b>${f.sk === 'Đề' ? 'Phần' : esc(f.sk)}</b><div class="t-sel-p" style="--n:${Math.max(4, Math.min(6, f.pt.length))}">${f.pt.length ? f.pt.map((nm, i) => b(nm, i, p === 'IE' ? base + '|' + icNo(f.sk, nm, i) : base)).join('') : b('Cả đề', -1, base)}</div><button type="button" class="t-sel-auto" data-t="icauto" data-f="${fi}" title="${/Writing|Speaking/.test(f.sk) ? 'Lấy bài các em đã làm nhiều nhất' : 'Lấy bài các em chưa làm'}" aria-label="Chọn giúp ${esc(f.sk)}">Chọn giúp</button></div>`;
      }).join('')}</div>`;
    }
    const icEntry = (l, p, lab, f, P) => { const sh = P.map(i => f.pt[i]).filter(Boolean), one = sh.every(x => /^(Passage|Part|Task) \d+$/.test(x)) && sh.length > 1 ? sh[0].split(' ')[0] + ' ' + sh.map(x => x.split(' ')[1]).join(', ') : sh.join(', '); return { u: f.u, n: [icProgsIn(l).length > 1 ? icShort(p) : '', lab, f.sk === 'Đề' ? '' : f.sk, one].filter(Boolean).join(' · '), p: P, sk: f.sk, g: lab, pr: p, c: icCls(l, p) }; };
    function icPart1(el, b) {
      const l = icSlot(el), p = b.closest('.t-sel').dataset.p, lab = T.icDe[T.icSel], f = T.icShow[p + '|' + lab][+b.dataset.f], i = +b.dataset.i, L = icPicked(l), cur = L.find(t => t.u === f.u);
      const P = i < 0 ? [] : [...new Set(cur && (cur.p || []).includes(i) ? cur.p.filter(x => x !== i) : ((cur || {}).p || []).concat(i))].sort((a, z) => a - z), off = i < 0 ? !!cur : !P.length;
      return icPickSave(l, off ? L.filter(t => t.u !== f.u) : cur ? L.map(t => t.u === f.u ? icEntry(l, p, lab, f, P) : t) : L.concat(icEntry(l, p, lab, f, P)), `[data-t="icpart"][data-f="${b.dataset.f}"][data-i="${b.dataset.i}"]`);
    }
    /* Chọn giúp: Reading 1 passage, Listening 2 part liền nhau, TN THPT, V-ACT cả đề, lấy bài ít em làm nhất và lớp chưa dạy; Writing, Speaking lấy bài nhiều em đã làm nhất, mới nhất */
    async function icAuto(el, b) {
      const l = icSlot(el), key = T.icSel, p = b.closest('.t-sel').dataset.p, sk = T.icShow[p + '|' + T.icDe[key]][+b.dataset.f].sk, done = /Writing|Speaking/.test(sk), cls = icCls(l, p), slot = icSlotKey(l);
      const mine = Object.entries(T.icPick).flatMap(([k, v]) => v.filter(t => t.sk === sk && t.pr === p && (k === slot || (t.c || []).some(c => cls.includes(c)))));
      const used = (lab, i) => mine.some(t => t.g === lab && (i < 0 || (t.p || []).includes(i)));
      const all = (await Promise.all(icGroups(l, p).filter(g => !/cũ/.test(g.label)).map(async g => { const f = (await icLeaf(g)).find(x => x.sk === sk); return f && { g, f }; }))).filter(Boolean);
      const at = (lab, i) => (icNum(l, p, p + '|' + lab + '|' + sk + (i < 0 || p !== 'IE' ? '' : '|' + (i + 1))) || { n: 0 }).n, C = [];
      for (const x of all) {
        const lab = x.g.label;
        if (icWhole(sk) || sk === 'Đề' || done) C.push({ x, P: icWhole(sk) ? [] : null, n: at(lab, -1), u: used(lab, -1) });
        else if (sk === 'Listening') [[0, 1], [2, 3]].forEach(P => C.push({ x, P, n: at(lab, P[0]) + at(lab, P[1]), u: P.some(i => used(lab, i)) }));
        else [0, 1, 2].forEach(i => C.push({ x, P: [i], n: at(lab, i), u: used(lab, i) }));
      }
      let R = C.filter(c => !c.u); if (!R.length) R = C; if (done) R = R.filter(c => c.n);
      if (!R.length) { LMS.toast(done ? 'Các em chưa nộp bài ' + sk + ' nào' : 'Chưa có đề nào để chọn'); return; }
      const best = done ? Math.max(...R.map(c => c.n)) : Math.min(...R.map(c => c.n)); R = R.filter(c => c.n === best);
      const c = done ? R[0] : R[Math.floor(Math.random() * R.length)], f = c.x.f; f.pt = await icPart(f); /* icGroups xếp đề mới nhất ở trên */
      const P = (c.P || f.pt.map((_, i) => i).slice(0, done ? 9 : 1)).filter(i => i < f.pt.length); if (T.icSel !== key) return;
      T.icDe[key] = c.x.g.label; await icSelLoad(l, p);
      await icPickSave(l, icPicked(l).filter(t => !(t.sk === sk && t.pr === p)).concat(icEntry(l, p, c.x.g.label, f, P)), `[aria-label="Chọn giúp ${sk}"]`);
    }
    async function icSelOpen(el, k, p, lab) {
      const l = icSlot(el); T.icSel = k; T.icSelErr = false; if (lab) T.icDe[k] = lab; icDayPaint(l[0].class_id);
      try { await icSelLoad(l, p); } catch (e) { T.icSelErr = true; } if (T.icSel === k) icDayPaint(l[0].class_id);
    }
    /* Mỗi chương trình một hàng: bài nên mở (giao cho buổi, giao tuần này, bài mới nhất các em đã làm, không có thì bài mới nhất) kèm nút Bài khác xổ danh sách để mở hoặc gộp (Bảo yêu cầu 28/12/2026) */
    function icPanel(l, many, given) {
      const inLib = new Set(Object.values(T.libPos).map(p => p.prog + '|' + p.group)), on = new Set(icPicked(l).map(t => t.u));
      const html = icProgsIn(l).map(p => {
        const ss = l.filter(s => icProgsOf((s.classes || {}).class_code).includes(p)), code = (ss[0].classes || {}).class_code, ds = [...new Set(ss.map(s => s.class_id))].map(c => T.icDone[String(c)]), wait = ds.some(d => !d), tot = wait ? 0 : ds.reduce((t, d) => t + d.n, 0);
        const packs = icPacks(code).filter(g => g.prog === p), who = [...new Set(ss.map(s => (s.classes || {}).class_name || (s.classes || {}).class_code || ''))].join(', ');
        const row = (L, tail) => {
          const key = icSlotKey(l) + '|' + p + '|' + tail, name = ['In-class', many ? who : '', tail].filter(Boolean).join(' · '), lb = `<b class="t-ic-lb" title="${esc(name)}">${many || tail ? `<i class="w">In-class · </i>${esc([many ? who : '', tail].filter(Boolean).join(' · '))}` : 'In-class'}</b>`;
          const items = L.flatMap(g => { const k = g.prog + '|' + g.label, n = wait ? 0 : ds.reduce((t, d) => t + (d.g[k] || 0), 0); return [...g.list].sort((a, b) => (b.ly || 0) - (a.ly || 0) || String(a.skill).localeCompare(String(b.skill))).map(f => ({ f, n, count: !f.ly && inLib.has(k) && tot ? `${n}/${tot} đã làm` : '', at: given.has(f.url) ? (given.get(f.url) ? 'Buổi này' : 'Giao tuần này') : '', nm: g.label + (g.list.length > 1 ? ' · ' + (f.skill || String(f.part || '').replace(/ ?·? ?In-class$/, '') || f.title || '') : '') })); });
          if (!items.length) return `<div class="t-ic-r">${lb}<span class="t-ic-st">Chưa có</span></div>`;
          const best = (items.find(x => x.f.ly && x.at) || items.find(x => x.f.ly)) || items.find(x => x.at === 'Buổi này') || items.find(x => x.at) || items.find(x => x.n) || items[0], open = T.icMenu === key;
          const a = (x, c) => `<a class="${c}" href="${esc(safeUrl(x.f.url) + (x.f.url.includes('?') ? '&' : '?') + 's=0000')}" target="_blank" rel="noopener" title="Mở In-class ${esc(x.nm)}">${esc(x.nm)}</a>`, st = x => `<span class="t-ic-st">${x.at ? `<em>${x.at}</em>` : ''}${x.count ? `<i>${x.count}</i>` : ''}</span>`;
          const add = x => { const u = icKey(x.f.url), nm = (many ? icShort(p) + ' · ' : '') + x.nm; return u ? `<button type="button" class="t-ic-join" data-t="icpick" data-u="${esc(u)}" data-n="${esc(nm)}" aria-pressed="${on.has(u)}" aria-label="${esc((on.has(u) ? 'Bỏ ' : 'Gộp ') + nm)}">${on.has(u) ? 'Bỏ' : 'Gộp'}</button>` : ''; };
          if (icExam(L[0])) { const sel = T.icSel === key; if (!T.icDe[key]) T.icDe[key] = L.some(g => g.label === best.nm.split(' · ')[0]) ? best.nm.split(' · ')[0] : L[0].label; return `<div class="t-ic-r">${lb}${a(best, 't-ic-go1')}${st(best)}<button type="button" class="t-ic-more" data-t="icsel" data-k="${esc(key)}" data-p="${esc(p)}" aria-expanded="${sel}">${sel ? 'Thu gọn' : 'Chọn phần'}</button></div>${sel ? icSelHtml(l, p, key, many) : ''}`; }
          return `<div class="t-ic-r">${lb}${a(best, 't-ic-go1' + (best.f.ly ? ' is-ly' : ''))}${best.f.ly ? '' : st(best)}${items.length > 1 ? `<button type="button" class="t-ic-more" data-t="icmenu" data-k="${esc(key)}" aria-expanded="${open}">Bài khác<i data-lucide="chevron-down"></i></button>` : ''}${open ? `<ul class="t-ic-menu">${items.map(x => `<li>${a(x, '')}${st(x)}${add(x)}</li>`).join('')}</ul>` : ''}</div>`; };
        /* AC12: hai nhóm, mỗi nhóm một hàng */
        const subs = IC_SUBS.map(([k, n]) => [n, packs.filter(g => g.sub === k)]).filter(x => x[1].length);
        return subs.length ? subs.map(([n, L]) => row(L, n)).join('') : row(packs, '');
      }).join('');
      return `<div class="t-ic-pick">${html}</div>`;
    }
    function icPickBar(l) {
      const L = icPicked(l); if (!L.length) return '';
      const name = hhmm(l[0].start_time), url = L.length < 2 && !L[0].sk ? L[0].u : 'soan/gop-inclass.html?name=' + encodeURIComponent('Buổi ' + name) + L.map(t => '&t=' + encodeURIComponent(t.u) + '&l=' + encodeURIComponent(t.n) + '&p=' + (t.p || []).join('.')).join('');
      return `<div class="t-ic-bar"><div class="t-ic-bh"><b>Buổi này dạy</b><a class="t-ic-go" href="${esc(url + (url.includes('?') ? '&' : '?') + 's=0000')}" target="_blank" rel="noopener">${L.length < 2 ? 'Mở In-class' : 'Mở chung ' + L.length + ' bài'}</a></div>${L.map(t => `<div class="t-ic-one"><span title="${esc(t.n)}">${esc(t.n)}</span><button type="button" class="t-ic-join" data-t="icpick" data-u="${esc(t.u)}" data-n="${esc(t.n)}" aria-pressed="true" aria-label="${esc('Bỏ ' + t.n)}">Bỏ</button></div>`).join('')}</div>`;
    }
    async function icPickSet(el, u, n) {
      const l = icSlot(el), was = icPicked(l), p = icPickSave(l, was.some(t => t.u === u) ? was.filter(t => t.u !== u) : was.concat({ u, n }));
      const bt = [...el.querySelectorAll('.t-ic-pick [data-t="icpick"]')].find(b => b.dataset.u === u); if (bt) bt.focus({ preventScroll: true }); await p;
    }
    async function icPickSave(l, now, focus) {
      const k = icSlotKey(l), was = T.icPick[k] || [];
      T.icPick = Object.assign({}, T.icPick, { [k]: now }); icDayPaint(l[0].class_id);
      if (focus) { const bt = document.querySelector('.t-sel ' + focus); if (bt) bt.focus({ preventScroll: true }); }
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
    /* Lịch dạy: ô In-class. Chỉ thay đúng ô này, không vẽ lại trang để không mất ghi chú đang gõ */
    /* ---------- Hàng Bài tập về nhà của lớp Global Success (lms-hw.js): mở, đóng bài theo phần, trước, trong hay sau buổi học (Bảo yêu cầu 31/12/2026) ---------- */
    const hwProg = s => window.GBHw ? GBHw.prog((s.classes || {}).class_code) : '';
    async function hwLoad() {
      const cl = Object.entries(T.icCode || {}).filter(x => GBHw.prog(x[1])), rows = await GBHw.load(S.c, [...new Set(cl.map(x => GBHw.prog(x[1])))]), [gv, pl] = await Promise.all([GBHw.given(S.c, cl.map(x => Number(x[0])), rows), S.c.from('app_settings').select('value').eq('key', 'class_plans').maybeSingle()]);
      T.hw = { rows, given: gv, plan: (pl.data || {}).value || {} };
    }
    /* Unit đang xem: Bảo chọn; không thì theo ô Đang học; AC12 (học theo Đề) thì Unit mới nhất đã mở */
    function hwUnit(id, p) {
      const at = T.hwU[id]; if (at) return at; const g = T.hw.given[id] || {}, mine = T.hw.rows.filter(x => x.prog === p), a = p === 'GS12' ? 0 : Number((T.hw.plan[id] || {}).at) || 0;
      return a || mine.filter(x => (g[x.id] || {}).is_active).reduce((m, x) => Math.max(m, x.u), 0) || mine.reduce((m, x) => Math.max(m, x.u), 0) || 1;
    }
    function hwBox(l) {
      const L = l.filter(s => hwProg(s) && s.status !== 'cancel' && s.status !== 'cancel_free' && s.status !== 'holiday'); if (!L.length || !T.hw) return '';
      return `<div class="t-hw">${L.map(s => {
        const id = s.class_id, p = hwProg(s), g = T.hw.given[id] || {}, u = hwUnit(id, p), lb = 'Unit ' + pad(u), ps = GBHw.parts(T.hw.rows, p, u), key = s.id, open = T.hwOpen === key, st = ps.map(x => GBHw.state(GBHw.pick(T.hw.rows, p, u, x), g)), n = st.filter(x => x.on).length, all = GBHw.PARTS.concat(ps.filter(x => !GBHw.PARTS.includes(x)));
        const name = l.length > 1 ? 'Bài tập ' + ((s.classes || {}).class_code || '') : 'Bài tập về nhà';
        const sel = `<div class="t-sel-r"><b>Unit</b><select class="t-sel-de" data-hwu="${id}" aria-label="Chọn Unit">${Array.from({ length: Math.max(+p.slice(2) >= 10 ? 10 : 12, u) }, (_, i) => `<option value="${i + 1}"${i + 1 === u ? ' selected' : ''}>Unit ${pad(i + 1)}</option>`).join('')}</select><a class="t-sel-all" href="library.html">Học liệu</a></div>`;
        const row = x => { const i = ps.indexOf(x); return i < 0 ? `<div class="t-sel-r t-hw-no"><b>${esc(x)}</b><span>Chưa có bài</span></div>` : `<div class="t-sel-r"><b title="${esc(x)}">${esc(x)}</b><span class="t-hw-st${st[i].on ? ' on' : ''}">${st[i].tx}</span><button type="button" class="t-sel-auto" data-t="hwset" data-sid="${s.id}" data-part="${esc(x)}" aria-label="${st[i].on ? 'Đóng' : 'Mở'} bài ${esc(x)}">${st[i].on ? 'Đóng' : 'Mở'}</button></div>`; };
        return `<div class="t-ic-r"><b class="t-ic-lb" title="${esc(name)}">${esc(name)}</b><span class="t-hw-u">${lb}</span><span class="t-ic-st"><i>${!ps.length ? 'Chưa có bài' : n ? n + ' phần đang mở' : 'Chưa mở'}</i></span><button type="button" class="t-ic-more" data-t="hwopen" data-sid="${s.id}" aria-expanded="${open}">${open ? 'Thu gọn' : 'Mở bài tập'}</button></div>${open ? `<div class="t-sel t-hw-s">${sel}${all.map(row).join('')}</div>` : ''}`;
      }).join('')}</div>`;
    }
    async function hwSet(b) {
      const s = T.sess.find(x => x.id === Number(b.dataset.sid)), part = b.dataset.part, p = hwProg(s), id = s.class_id, u = hwUnit(id, p), L = GBHw.pick(T.hw.rows, p, u, part), on = GBHw.state(L, T.hw.given[id] || {}).on, code = (s.classes || {}).class_code;
      if (on && !await LMS.confirm('Đóng bài ' + part + ', Unit ' + pad(u) + ' của ' + code + '? Các em không thấy bài này nữa, bài đã nộp vẫn giữ.', { ok: 'Đóng bài' })) return;
      b.disabled = true;
      try {
        if (on) await GBHw.close(S.c, id, L.concat(T.hw.rows.filter(x => x.prog === p && x.u === u && x.part === part && !L.includes(x)))); else await GBHw.open(S.c, id, s.session_date, L);
        Object.assign(T.hw.given, await GBHw.given(S.c, [id], T.hw.rows.filter(x => x.prog === p))); LMS.toast(on ? 'Đã đóng bài.' : 'Đã mở ' + part + ', ' + GBHw.state(L, T.hw.given[id]).tx.toLowerCase() + '.');
      } catch (e) { LMS.toast(errText(e)); }
      icDayPaint(id); const x = [...document.querySelectorAll('[data-t="hwset"]')].find(z => z.dataset.sid === String(s.id) && z.dataset.part === part); if (x) x.focus({ preventScroll: true });
    }
    function icDayBox(l) { return icDayBox0(l) + hwBox(l); }
    function icDayBox0(l) {
      if (!T.ic) return '<p class="t-none">Đang tải In-class...</p>';
      if (T.icErr) return '<p class="t-none">Không tải được In-class. Tải lại trang để thử lại.</p>';
      const seen = {}, mine = l.flatMap(s => icGiven(s.class_id, [s])).filter(f => !seen[f.url] && (seen[f.url] = 1)), many = icProgsIn(l).length > 1, packs = l.some(s => icPacks((s.classes || {}).class_code).length);
      const lb = f => f.prog === 'Khác' || mine.some(z => z !== f && z.prog === f.prog && z.group === f.group) ? f.title : (many ? icShort(f.prog) + ' · ' : '') + f.group;
      /* Bài giao tuần này đã có ô bên dưới thì chỉ ghi nhãn ở ô đó, không lặp thêm một hàng */
      const shown = new Set(l.flatMap(s => icPacks((s.classes || {}).class_code)).flatMap(g => g.list.map(f => f.url))), given = new Map(mine.map(f => [f.url, f.at])), rest = mine.filter(f => !shown.has(f.url));
      return icPickBar(l) + (rest.length ? `<div class="t-ic-mine"><span>${rest.every(f => f.at) ? 'Buổi này' : 'Giao tuần này'}</span><div class="t-ic-files">${rest.map(f => link(f, lb(f))).join('')}</div></div>` : '') + (packs ? icPanel(l, many, given) : mine.length ? '' : '<p class="t-none">Chương trình của lớp chưa có file In-class.</p>');
    }
    function icDayPaint(cid) {
      $('app').querySelectorAll('.t-slot').forEach(c => { const l = icSlot(c); if (!l.length || (cid != null && !l.some(s => s.class_id === cid))) return; c.querySelector('.t-ic-box').innerHTML = icDayBox(l); });
      icons();
    }
    function icDayLoad() {
      if (T.view !== 'day' || T.loading || !T.authed) return;
      if (!T.ic) { ensureIc().then(() => { if (T.view === 'day') { icDayPaint(); icDayLoad(); } }); return; }
      if (T.icErr) return;
      new Set([...$('app').querySelectorAll('.t-slot')].filter(c => c.querySelector('.t-body:not([hidden])')).flatMap(c => icSlot(c).map(s => s.class_id))).forEach(cid => {
        if (T.icDone[String(cid)] || T.icBusy.has(cid)) return; T.icBusy.add(cid);
        loadIcDone(cid).catch(() => { T.icDone[String(cid)] = { n: 0, g: {}, p: {} }; }).then(() => { T.icBusy.delete(cid); if (T.view === 'day') icDayPaint(cid); });
      });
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
        return `<section class="card t-sub" data-aid="${aid}"><div class="t-sub-head" aria-expanded="${T.subOpen.has(String(aid))}"><div class="t-cls"><b>${esc(g.a.assignment_name)}</b><span>${sub}</span></div><div class="t-sum"><span class="tag sb-d ${done.length === all.length && all.length ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${done.length}/${all.length} đã nộp</span>${late ? `<span class="tag sb-l bg-rose-50 text-rose-700">${late} nộp trễ</span>` : ''}${avg != null ? `<span class="tag sb-a bg-slate-100 text-slate-600">Điểm TB ${num(avg)}</span>` : ''}</div></div>
          <div class="t-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="t-sub-body" ${T.subOpen.has(String(aid)) ? '' : 'hidden'}>${list}</div></section>`;
      });
      /* Writing chờ chấm nằm trên, phần Bài nộp trong tuần thu gọn được, nhớ theo máy (Bảo yêu cầu 28/12/2026) */
      const shut = T.subShut, sum = T.sub ? `${byA.size} bài` : '';
      return `${waitHtml()}<section class="card t-daybar t-sub-bar"><h2><span>Bài nộp<span class="t-wide"> trong tuần</span></span><small>${sum}</small></h2>${shut ? '' : '<button type="button" class="btn-soft" data-t="sub-approve">Duyệt điểm toàn bộ</button><button type="button" class="btn-soft" data-t="sub-refresh">Tải lại</button>'}<button type="button" class="btn-soft" data-t="subfold" aria-expanded="${!shut}">${shut ? 'Xem' : 'Thu gọn'}</button></section>${shut ? '' : cards.join('') || '<section class="card text-center text-sm text-slate-500">Tuần này chưa giao bài online nào.</section>'}`;
    }

    /* bài gắn vào buổi nào thì chỉ hiện ở buổi đó; chưa gắn buổi (giao kiểu cũ) thì hiện cả tuần */
    const onDay = (x, date) => !(x.session_dates || []).length || x.session_dates.includes(date);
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
      const asg = T.asg.filter(x => x.class_id === cid && x.assignments && onDay(x, s.session_date));
      /* Tài liệu, bài tập giao theo tuần (cách cũ): chỉ hiện khi tuần đó có */
      const oldM = mats('lesson').concat(mats('homework')), nOld = oldM.length + asg.length, old = oldM.map(m => tMat(m, cid, false)).join('') + asg.map(tAsg).join(''), n = (T.stu[cid] || []).length;
      return `<div class="t-row" data-sid="${s.id}" data-cid="${cid}">
        <div class="t-row-head" aria-expanded="${open}">
          <b class="t-cname">${esc(cl.class_name || cl.class_code || '')}</b>
          <div class="t-sum"><button type="button" class="t-chip" data-t="roster" data-cid="${cid}" data-sid="${s.id}" aria-label="Xem danh sách học viên"><i data-lucide="users"></i>${n} học viên</button><span class="tag t-mode bg-slate-100 text-slate-600">${s.mode === 'online' ? 'Online' : 'Trực tiếp'}</span><button type="button" class="t-chip t-att" data-t="att" data-sid="${s.id}" hidden></button></div></div>
        <div class="t-body" ${open ? '' : 'hidden'}>
          <div class="t-fields"><label class="t-wide"><span>Ghi chú</span><textarea class="field" data-f="note" rows="1" placeholder="Bấm để ghi">${esc(s.note || '')}</textarea></label></div>${LMS.score.programOf(cl.class_code) === 'ielts' ? `<div><button type="button" class="btn-soft" data-t="speak" data-sid="${s.id}">Chấm Speaking</button></div>` : ''}
        </div>${old ? `<div class="t-old"><div class="t-ic-r"><b class="t-ic-lb">${asg.length && asg.every(x => (x.session_dates || []).length) ? '<i class="w">Giao cho buổi này</i><i class="m">Giao buổi này</i>' : '<i class="w">Đã giao trong tuần</i><i class="m">Đã giao</i>'}</b><span class="t-ic-st">${nOld} bài</span><button type="button" class="t-ic-more" data-t="matfold" data-sid="${s.id}" aria-expanded="${T.matOpen.has(s.id)}">${T.matOpen.has(s.id) ? 'Thu gọn' : 'Xem'}</button></div><div class="t-old-l"${T.matOpen.has(s.id) ? '' : ' hidden'}>${old}</div></div>` : ''}</div>`;
    }
    /* Mỗi khung giờ là 1 thẻ: giờ + trạng thái ở trên, mỗi lớp trong khung giờ đó là 1 hàng */
    function tSlots(list) {
      const groups = [];
      list.forEach(s => { const key = hhmm(s.start_time) + '|' + hhmm(s.end_time); let g = groups.find(x => x.key === key); if (!g) { g = { key, s: [] }; groups.push(g); } g.s.push(s); });
      return groups.map(g => {
        const first = g.s[0], same = g.s.every(x => x.status === first.status);
        const label = hhmm(first.start_time) + (first.end_time ? ' – ' + hhmm(first.end_time) : '');
        const mUp = g.s.every(x => x.mode === first.mode);
        return `<section class="card t-slot${mUp ? ' mode-up' : ''}${T.slotOpen.has(g.key) ? ' is-open' : ''}" data-key="${g.key}" data-day="${first.session_date}"><div class="t-slot-head"><div class="t-time">${label}</div><select class="field t-status" data-st="${same ? first.status : 'mixed'}" data-f="status" data-sids="${g.s.map(x => x.id).join(',')}" aria-label="Trạng thái buổi">${same ? '' : '<option value="" selected disabled>Nhiều trạng thái</option>'}${Object.keys(STATUS).map(k => `<option value="${k}" ${same && k === first.status ? 'selected' : ''}>${STATUS[k][0]}</option>`).join('')}</select><span class="t-live" hidden></span><span class="t-miss" hidden></span>${mUp ? `<span class="tag t-mode-head">${first.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>` : ''}<button type="button" class="btn-primary t-save-btn" data-t="sess-save" aria-label="Lưu buổi học" title="Lưu trạng thái, ghi chú">Lưu</button></div>${g.s.map(tRow).join('')}<div class="t-day-ic t-ic-slot"><div class="t-ic-box">${icDayBox(g.s)}</div></div></section>`;
      }).join('');
    }
    /* ---- Lịch dạy theo giờ thật (Bảo yêu cầu 26/12/2026): hôm nay thì buổi đang học hoặc sắp tới nằm trên cùng và tô vàng, buổi đã qua xuống dưới;
       buổi đã qua mà chưa cập nhật, chưa điểm danh thì gắn nhãn cam. Chạy sau mỗi lần vẽ và mỗi 20 giây, chỉ dời thẻ và đổi chữ nên không mất ghi chú đang gõ ---- */
    const OFF = ['cancel', 'cancel_free', 'holiday'];
    const tAt = (s, end) => new Date(s.session_date + 'T' + (hhmm(end ? s.end_time || s.start_time : s.start_time) || '00:00') + ':00');
    /* cùng quy tắc với cửa sổ Việc hôm nay: chưa cập nhật là còn để Sắp tới; chưa điểm danh thì chỉ tính buổi trong 7 ngày qua */
    function tMiss(s, now) {
      if (OFF.includes(s.status) || tAt(s, true) > now) return '';
      const none = T.att && (T.stu[s.class_id] || []).length && !T.att[s.id];
      return none && (s.status === 'planned' || s.session_date >= addDays(ymd(now), -7)) ? 'Chưa điểm danh' : s.status === 'planned' ? 'Chưa cập nhật' : '';
    }
    function tLeft(ms) { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h >= 24 ? Math.round(h / 24) + ' ngày' : h ? h + ' giờ' + (m % 60 ? ' ' + m % 60 + ' phút' : '') : m + ' phút'; }
    const tShort = ms => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h' + String(m % 60).padStart(2, '0') : m + ' phút'; }; /* 6h23, dùng ở khung đen cho vừa chỗ */
    /* khung đen đầu trang: buổi đang học hoặc sắp tới, bấm vào là tới ngày đó */
    function tHero(now, today, put) {
      const e = $('app').querySelector('.t-hero'), n = T.next && T.next.s; if (!e) return; e.disabled = !n;
      const [l, t, c, k] = e.children, live = n && tAt(n) <= now, same = n ? T.sess.filter(s => s.session_date === n.session_date && hhmm(s.start_time) === hhmm(n.start_time) && !OFF.includes(s.status)) : [];
      const nm = s => (s.classes || {}).class_name || (s.classes || {}).class_code || '';
      l.textContent = live ? 'Đang học' : 'Buổi sắp tới'; k.textContent = !n ? '' : live ? 'Còn ' + tShort(tAt(n, true) - now) : n.session_date === today ? 'Còn ' + tShort(tAt(n) - now) : dShort(n.session_date) + ', ' + n.session_date.slice(8) + '/' + n.session_date.slice(5, 7);
      t.textContent = n ? hhmm(n.start_time) : T.nextAt ? 'Chưa có' : '–'; c.textContent = n ? (same.length ? same : [n]).map(nm).join(', ') : ''; c.title = c.textContent; if (n) { e.dataset.t = 'day'; e.dataset.date = n.session_date; }
    }
    function tLive() {
      if (!T.on || T.loading) return; const box = $('app').querySelector('.t-content'); if (!box) return;
      const now = new Date(), today = ymd(now), put = (e, x) => { if (e.textContent !== x) e.textContent = x; if (e.hidden === !!x) e.hidden = !x; };
      $('app').querySelectorAll('.t-dd[data-date]').forEach(b => b.classList.toggle('miss', T.sess.some(s => s.session_date === b.dataset.date && tMiss(s, now))));
      tHero(now, today, put);
      if (T.view !== 'day') return;
      const slots = [...box.querySelectorAll('.t-slot')].map(el => { const l = icSlot(el), a = l[0]; return { el, l, a, off: l.every(s => OFF.includes(s.status)), from: a ? tAt(a) : now, to: a ? tAt(a, true) : now }; }).filter(x => x.a);
      const byTime = (x, y) => x.from - y.from, go = slots.filter(x => !x.off && x.to > now).sort(byTime), n = T.next && T.next.s;
      /* buổi được tô: buổi đang học hoặc sắp tới gần nhất, chỉ khi đúng là gần nhất trong mọi ngày */
      const top = go[0] && (go[0].a.session_date === today || (n && n.session_date === go[0].a.session_date && hhmm(n.start_time) === hhmm(go[0].a.start_time))) ? go[0] : null;
      slots.forEach(x => {
        const live = !x.off && x.from <= now && x.to > now, past = x.to <= now, miss = x.l.map(s => tMiss(s, now)).filter(Boolean);
        x.el.classList.toggle('is-next', x === top); x.el.classList.toggle('is-past', past || x.off); x.el.classList.toggle('is-miss', !!miss.length);
        put(x.el.querySelector('.t-live'), live ? 'Còn ' + tLeft(x.to - now) : x === top ? 'Còn ' + tLeft(x.from - now) : '');
        put(x.el.querySelector('.t-miss'), miss.includes('Chưa điểm danh') ? 'Chưa điểm danh' : '');
        const sel = x.el.querySelector('.t-status'), o = sel.querySelector('option[value="planned"]'), t = past ? 'Chưa cập nhật' : live ? 'Đang học' : STATUS.planned[0]; if (o.textContent !== t) o.textContent = t; sel.classList.toggle('late', past && sel.value === 'planned');
        x.l.forEach(s => { const b = x.el.querySelector('.t-att[data-sid="' + s.id + '"]'); if (b) put(b, window.GBTodo && GBTodo.has && GBTodo.has(s.id) ? (tMiss(s, now) === 'Chưa cập nhật' ? 'Cập nhật' : 'Điểm danh') : ''); });
      });
      if (T.tile) return;
      const f = document.activeElement; if (f && box.contains(f) && /^(TEXTAREA|INPUT|SELECT)$/.test(f.tagName)) return; /* đang gõ thì khoan dời thẻ */
      const rest = slots.filter(x => !go.includes(x)).sort(byTime), day = T.date === today && go.length;
      let h = box.querySelector('.t-past-h');
      if (day && rest.length) { if (!h) { h = document.createElement('h3'); h.className = 't-wkday t-past-h'; h.textContent = 'Đã qua hôm nay'; } } else if (h) { h.remove(); h = null; }
      const want = [...(day ? go.map(x => x.el).concat(h || [], rest.map(x => x.el)) : slots.slice().sort(byTime).map(x => x.el))].filter(Boolean);
      const have = [...box.children].filter(e => want.includes(e)); if (have.length !== want.length || want.some((e, i) => e !== have[i])) { const other = [...box.children].filter(e => !want.includes(e)); want.forEach(e => box.appendChild(e)); if (slots.length) other.forEach(e => box.appendChild(e)); }
    }
    let liveDay = ymd(new Date());
    function tTick() {
      if (!T.on || T.loading || !T.authed || document.hidden) return; const now = new Date(), today = ymd(now), idle = !document.querySelector('.t-body:not([hidden]), .t-modal');
      if (today !== liveDay) { const was = liveDay; liveDay = today; if (T.date === was && idle && T.view === 'day') { location.hash = '#' + today; return; } }
      if (T.next && tAt(T.next.s, true) <= now && Date.now() - T.nextAt > 15000) { loadNext().then(() => { if (idle) drawTeacher(); else tLive(); }); return; }
      tLive();
    }
    setInterval(tTick, 20000); document.addEventListener('visibilitychange', tTick); document.addEventListener('gb-todo', () => tLive());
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
          if (T.att) { const m = T.att[sid] = T.att[sid] || {}; if (c.checked) m[stu] = 1; else delete m[stu]; if (!Object.keys(m).length) delete T.att[sid]; } tLive(); if (window.GBTodo) GBTodo.refresh();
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
    function drawTeacher() {
      const y = window.scrollY, today = ymd(new Date());
      restoreHeaderActions(); document.body.classList.add('student-dashboard-view');
      /* Lúc đang tải lần đầu (T.loading): vẽ khung và menu ngay theo tuần sắp tải, các ô dữ liệu hiện "Đang tải..." */
      const M = T.loading ? T.loadWk : T.monday, LD = '<div class="text-sm text-slate-500">Đang tải...</div>';
      const days = Array.from({ length: 7 }, (_, i) => addDays(M, i)), mon = dOf(M), sun = dOf(days[6]);
      const cnt = k => T.sess.filter(s => s.session_date === k).length;
      const list = T.sess.filter(s => s.session_date === T.date);
      if (T.openFor !== T.date) { T.openFor = T.date; T.open = new Set(); T.slotOpen = new Set(); }
      const wk = Math.floor((mon - BASE_MONDAY) / 6048e5) + 1;
      const range = `${pad(mon.getDate())}/${pad(mon.getMonth() + 1)} – ${pad(sun.getDate())}/${pad(sun.getMonth() + 1)}`;
      /* thanh tuần nằm ngay trên dãy ngày (Lịch dạy), trên danh sách (Bài nộp); Từ điển không có (Bảo yêu cầu 27/12/2026) */
      const wkBtn = (step, n) => `<button type="button" data-t="wk" data-step="${step}" aria-label="Tuần ${step < 0 ? 'trước' : 'sau'}">${step < 0 ? '<i data-lucide="chevron-left"></i>' : ''}<span>Tuần ${pad(n)}</span>${step > 0 ? '<i data-lucide="chevron-right"></i>' : ''}</button>`;
      const wkCtl = T.view === 'dict' ? '' : `<div class="t-wk" role="group" aria-label="Chọn tuần">${wkBtn(-7, wk - 1)}<div class="t-wk-c" aria-live="polite"><b>Tuần ${pad(wk)}</b><span>${range}</span>${M === mondayKey(new Date()) ? '' : '<button type="button" class="t-now" data-t="today">Tuần này</button>'}</div>${wkBtn(7, wk + 1)}</div>`;
      const titles = { day: 'Lịch dạy', lessons: 'Bài học tuần', submissions: 'Bài nộp', dict: 'Từ điển' };
      const nav = (k, label, icon, cls = '') => `<button type="button" class="${T.view === k ? 'active' : ''} ${cls}" data-t="view" data-view="${k}" ${T.view === k ? 'aria-current="page"' : ''}><i data-lucide="${icon}"></i><span>${label}</span></button>`;
      const pill = (k, label, icon, cls = '') => `<button type="button" class="t-pill ${T.view === k ? 'on' : ''} ${cls}" data-t="view" data-view="${k}" aria-pressed="${T.view === k}"><i data-lucide="${icon}"></i><span>${label}</span>${k === 'submissions' ? `<b class="t-wn" title="Bài chờ chấm"${waitN() ? '' : ' hidden'}>${waitN() || ''}</b>` : ''}</button>`;
      /* vẽ hai chỗ: máy tính nằm trong dải đầu trang, điện thoại nằm dưới dải; CSS ẩn một chỗ */
      const pills = `<div class="t-pills" role="group" aria-label="Chọn mục giảng dạy">${pill('day', 'Lịch dạy', 'calendar-days')}${pill('submissions', 'Bài nộp', 'inbox')}${pill('dict', 'Từ điển', 'book-a')}</div>`;
      const gnav = (window.LMS_NAV_ITEMS || []).map(([h, l, ic, pg]) => { const on = pg === 'teacher'; return `<button type="button" class="${on ? 'active' : ''}" data-t="go" data-href="${h}" ${on ? 'aria-current="page"' : ''}><i data-lucide="${ic}"></i><span>${l}</span></button>`; }).join('');
      /* đếm như Tổng quan và Lịch tuần: các lớp học cùng giờ là một buổi, bỏ buổi hủy, nghỉ */
      const live = T.sess.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)), nSlot = l => new Set(l.map(s => s.session_date + ' ' + s.start_time)).size, total = nSlot(live), left = nSlot(live.filter(s => s.status === 'planned')), done = total - left;
      const offs = T.sess.filter(s => !live.includes(s));
      /* dãy ngày nằm ngang trên danh sách, chỉ có ở Lịch dạy (Bảo chốt 26/12/2026); chấm cam (miss) do tLive gắn */
      const strip = T.view !== 'day' ? '' : `<div class="t-days" role="group" aria-label="Chọn ngày">${days.map((k, i) => { const c = nSlot(live.filter(s => s.session_date === k)), on = !T.tile && k === T.date; return `<button type="button" class="t-dd${on ? ' on' : ''}${k === today ? ' now' : ''}${c ? '' : ' off'}" data-t="day" data-date="${k}" aria-pressed="${on}" aria-label="${fmtDay(k)}, ${c} buổi"><b><i class="w">${dShort(k)}</i><i class="m">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i]}</i></b><span>${k.slice(8)}/${k.slice(5, 7)}</span><small>${T.loading ? '…' : c ? c + ' buổi' : 'Trống'}</small></button>`; }).join('')}</div>`;
      const top = `<section class="student-stat-strip hd-strip hd-t" aria-label="Mục giảng dạy và tổng kết tuần">${pills.replace('>', '><button type="button" class="t-hero" disabled><span>Buổi sắp tới</span><b>–</b><small></small><em></em></button>')}<div class="grid gap-3">${[[total, 'Buổi học', 'all'], [done, 'Đã dạy', 'done'], [left, 'Còn lại', 'left'], [nSlot(offs), 'Hủy, nghỉ', 'off']].map(x => `<button type="button" class="stat-tile" data-t="tile" data-k="${x[2]}" aria-pressed="${T.view === 'day' && T.tile === x[2]}" title="Xem các buổi trong tuần"><span class="stat-n">${T.loading ? '–' : x[0]}</span><span class="stat-l">${x[1]}</span></button>`).join('')}</div></section>`;
      /* bấm ô Buổi học, Đã dạy, Còn lại: hiện mọi buổi thuộc mục đó trong tuần, gom theo ngày; chọn ngày hoặc bấm lại ô là về một ngày */
      const pickL = T.tile === 'off' ? offs : T.tile ? live.filter(s => T.tile === 'all' || (s.status === 'planned') === (T.tile === 'left')) : [];
      const weekPick = () => `<section class="card t-daybar"><h2><i data-lucide="calendar-days"></i>${{ all: 'Buổi học', done: 'Đã dạy', left: 'Còn lại', off: 'Hủy, nghỉ' }[T.tile]} trong tuần</h2><span class="tag bg-slate-100 text-slate-600">${nSlot(pickL)} buổi</span></section>${days.map(k => { const l = pickL.filter(s => s.session_date === k); return l.length ? `<h3 class="t-wkday">${fmtDay(k)}</h3>${tSlots(l)}` : ''; }).join('') || '<section class="card text-center text-sm text-slate-500">Tuần này không có buổi nào.</section>'}`;
      const body = T.loading ? `<section class="card text-center text-sm text-slate-500">Đang tải...</section>`
        : T.view === 'lessons' ? tWeekList('lesson') : T.view === 'submissions' ? tSubView() : T.view === 'dict' ? '<section class="card" id="t-dict"></section>'
        : T.tile ? weekPick() : tSlots(list) || '<section class="card text-center text-sm text-slate-500">Không có lớp nào ngày này.</section>';
      const hm = body.match(/^<section class="card t-daybar">[\s\S]*?<\/section>/), head = hm ? hm[0] : '', rest = body.slice(head.length);
      const keepDict = T.view === 'dict' ? $('t-dict') : null; /* giữ nguyên khung Từ điển khi vẽ lại, không mất chữ đang gõ */
      $('app').innerHTML = `<div class="student-shell student-shell-inner-tabs"><div class="student-welcome"><div class="student-welcome-left"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img class="student-welcome-logo" src="logo-wordmark.png" alt="gblearninghub"></a><span class="student-welcome-brand-divider" aria-hidden="true"></span></div><div class="student-welcome-title"><h1>${titles[T.view]}</h1><p>Khu vực giảng dạy</p></div><div class="student-welcome-right"><div class="student-welcome-tools"></div></div></div>
        <aside class="student-sidebar" aria-label="Điều hướng giáo viên"><div class="student-brand"><a class="logo-home" href="index.html#overview"  aria-label="Về trang tổng quan"><img src="logo-wordmark.png" alt="gblearninghub"></a></div><nav class="student-nav t-gnav">${gnav}</nav></aside>
        <div class="student-workspace">${top}<section class="student-main" aria-label="Nội dung giảng dạy"><div class="t-stick">${pills}${wkCtl}${strip}${head}</div><div class="student-main-content t-content">${rest}</div></section></div></div>`;
      if (T.view === 'dict') { const ph = $('t-dict'); if (keepDict && ph && keepDict !== ph) ph.replaceWith(keepDict); if (window.GBTeacherDict) GBTeacherDict.mount($('t-dict'), S.c); }
      const tools = document.querySelector('.student-welcome-tools');
      if (tools) ['btn-home', 'btn-mode', 'btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); });
      { const th = $('btn-theme'); if (th) th.hidden = T.on; }
      tLive(); icons(); window.scrollTo(0, y); icDayLoad();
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
    document.addEventListener('gb-att', () => { if (T.hw) hwLoad().then(() => { if (T.view === 'day') icDayPaint(); }).catch(() => {});
      if (!T.on) return; if (!document.querySelector('.t-body:not([hidden])')) { tRefresh().catch(() => {}); return; }
      const m = T.monday; T.cache.delete(m); fetchWeek(m).then(w => {
        T.cache.set(m, w); if (T.monday !== m) return; T.att = w.att; T.sess.forEach(x => { const y = w.sess.find(z => z.id === x.id); if (y) x.status = y.status; }); w.sess = T.sess;
        $('app').querySelectorAll('.t-status[data-sids]').forEach(q => { const l = q.dataset.sids.split(',').map(i => T.sess.find(x => x.id === Number(i))).filter(Boolean); if (l.length && l.every(x => x.status === l[0].status)) { q.value = l[0].status; q.dataset.st = l[0].status; } });
        return loadNext().then(tLive);
      }).catch(() => {}); });
    async function tRefresh() { await Promise.all([loadTeacherWeek(T.monday, true), loadNext()]); if (T.view === 'submissions') await Promise.all([loadSubs(), loadWait()]); drawTeacher(); }
    function tToggle(sid) {
      const card = $('app').querySelector('.t-row[data-sid="' + sid + '"]'); if (!card) return;
      const body = card.querySelector('.t-body'), btn = card.querySelector('.t-row-head'), open = body.hidden;
      body.hidden = !open; btn.setAttribute('aria-expanded', String(open)); open ? T.open.add(Number(sid)) : T.open.delete(Number(sid)); icDayLoad();
    }
    function bindTeacher() {
      if (T.bound) return; T.bound = true;
      const app = $('app'), shut = () => { if (T.icMenu) { T.icMenu = ''; if (T.view === 'day') icDayPaint(); } };
      document.addEventListener('click', e => { if (T.icMenu && !e.target.closest('.t-ic-menu,.t-ic-more,.t-ic-bar')) shut(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
      app.addEventListener('change', e => { const h = e.target.closest('[data-hwu]'); if (h) { T.hwU[h.dataset.hwu] = Number(h.value); icDayPaint(); const x = app.querySelector(`[data-hwu="${h.dataset.hwu}"]`); if (x) x.focus({ preventScroll: true }); } });
      app.addEventListener('change', e => { if (e.target.matches('[data-icde]')) icSelOpen(e.target.closest('.t-slot'), T.icSel, e.target.closest('.t-sel').dataset.p, e.target.value).then(() => { const x = app.querySelector('[data-icde]'); if (x) x.focus({ preventScroll: true }); }); });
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
          else if (k === 'roster') tRoster(Number(b.dataset.cid), Number(b.dataset.sid));
          else if (k === 'att') GBTodo.edit(Number(b.dataset.sid));
          else if (k === 'matfold') { const id = Number(b.dataset.sid), on = !T.matOpen.has(id); on ? T.matOpen.add(id) : T.matOpen.delete(id); b.setAttribute('aria-expanded', String(on)); b.textContent = on ? 'Thu gọn' : 'Xem'; b.closest('.t-old').querySelector('.t-old-l').hidden = !on; }
          else if (k === 'icmenu') { T.icMenu = T.icMenu === b.dataset.k ? '' : b.dataset.k; icDayPaint(); const x = [...app.querySelectorAll('[data-t="icmenu"]')].find(z => z.dataset.k === b.dataset.k); if (x) { x.focus({ preventScroll: true }); const m = x.parentNode.querySelector('.t-ic-menu'); if (m) m.scrollIntoView({ block: 'nearest' }); } }
          else if (k === 'subfold') { T.subShut = !T.subShut; try { localStorage.setItem('gb_sub_shut', T.subShut ? '1' : ''); } catch (x) {} drawTeacher(); const x = app.querySelector('[data-t="subfold"]'); if (x) x.focus({ preventScroll: true }); }
          else if (k === 'icsel') { const el = b.closest('.t-slot'), key = b.dataset.k; if (T.icSel === key) { T.icSel = ''; icDayPaint(); } else await icSelOpen(el, key, b.dataset.p); const x = [...app.querySelectorAll('[data-t="icsel"]')].find(z => z.dataset.k === key); if (x) x.focus({ preventScroll: true }); }
          else if (k === 'hwopen') { const sid = Number(b.dataset.sid); T.hwOpen = T.hwOpen === sid ? 0 : sid; icDayPaint(); const x = app.querySelector(`[data-t="hwopen"][data-sid="${sid}"]`); if (x) x.focus({ preventScroll: true }); }
          else if (k === 'hwset') await hwSet(b);
          else if (k === 'icpart') await icPart1(b.closest('.t-slot'), b);
          else if (k === 'icauto') { b.disabled = true; try { await icAuto(b.closest('.t-slot'), b); } finally { b.disabled = false; } }
          else if (k === 'icpick') await icPickSet(b.closest('.t-slot'), b.dataset.u, b.dataset.n);
          else if (k === 'tile') { T.tile = T.view === 'day' && T.tile === b.dataset.k ? '' : b.dataset.k; T.view = 'day'; drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'view') { T.tile = ''; T.view = b.dataset.view; if (T.view === 'submissions') { drawTeacher(); await Promise.all([loadSubs(), loadWait()]); } drawTeacher(); window.scrollTo(0, 0); }
          else if (k === 'go') { document.documentElement.classList.add('lms-leaving'); location.href = b.dataset.href; }
          else if (k === 'grade') { await tGrade(Number(b.dataset.aid), Number(b.dataset.stid)); }
          else if (k === 'speak') { b.disabled = true; try { await tSpeak(Number(b.dataset.sid)); } finally { b.disabled = false; } }
          else if (k === 'sub-approve') await approveAll();
          else if (k === 'sub-refresh') { await Promise.all([loadSubs(), loadWait()]); drawTeacher(); LMS.toast('Đã tải lại bài nộp'); }
          else if (k === 'open-mark') { b.disabled = true; try { await openMark(Number(b.dataset.aid), Number(b.dataset.stid)); } catch (e2) { LMS.toast('Không mở được: ' + e2.message); } finally { b.disabled = false; } }
          else if (k === 'wr-class') { b.disabled = true; try { await markWriting(Number(b.dataset.aid), Number(b.dataset.stid)); LMS.toast('Đã đánh dấu sửa trên lớp'); await afterWriting(); } finally { b.disabled = false; } }
          else if (k === 'day') { T.tile = ''; const d = b.dataset.date; T.view = 'day'; if (mondayKey(dOf(d)) === T.monday) { T.date = d; history.replaceState(null, '', '#' + d); drawTeacher(); } else location.hash = '#' + d; }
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
          LMS.toast('Đã cập nhật trạng thái'); if (window.GBTodo) GBTodo.refresh(); await loadNext(); drawTeacher();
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
