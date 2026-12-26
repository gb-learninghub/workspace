  (function () {
    'use strict';
    const $ = id => document.getElementById(id), esc = LMS.esc, icons = () => { if (window.lucide) lucide.createIcons(); };
    /* tên bài chỉ hiện chữ: "GS11 · Đề cương HK1 01 · Practice test" → "Đề cương HK1 01" (bỏ mã chương trình, loại bài, dấu chấm, gạch) */
    const cleanName = s => { const a = String(s || '').split(/\s+[·•|]\s+/); const m = a.length >= 3 ? a.slice(1, -1) : a.length === 2 ? a.slice(1) : a; return m.join(' ').replace(/\s+[-–—:]\s+/g, ' ').trim(); };
    const DAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const BASE_MONDAY = new Date(2026, 8, 7);
    const tuiTone = st => st === 'Đã đóng' ? 'bg-emerald-50 text-emerald-700' : st === 'Chưa đóng' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600';
    const STATUS = { planned: ['Sắp tới', 'bg-slate-100 text-slate-600'], done: ['Hoàn thành', 'bg-emerald-50 text-emerald-700'], cancel: ['Hủy', 'bg-rose-50 text-rose-700'],
      makeup: ['Học bù', 'bg-sky-50 text-sky-700'], holiday: ['Nghỉ lễ', 'bg-slate-100 text-slate-600'], cancel_free: ['Hủy', 'bg-slate-100 text-slate-600'] };
    const pad = n => String(n).padStart(2, '0');
    const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const dOf = k => new Date(k + 'T00:00:00');
    const dayCols = k => { const d = dOf(k); return '<strong class="c-day">' + DAY[d.getDay()] + '</strong><strong class="c-date">' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '</strong>'; };
    const fmtDay = k => { const d = dOf(k); return DAY[d.getDay()] + ', ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
    const isHttp = u => /^https?:\/\//i.test(u || '');
    const tmr = s => (matchMedia('(min-width:1200px)').matches && s.end) ? s.start + ' – ' + s.end : s.start;
    const sessState = (s, n) => { const k = ymd(n), h = pad(n.getHours()) + ':' + pad(n.getMinutes()); if (s.date < k || (s.date === k && h >= s.end)) return 'past'; if (s.date === k && h >= s.start) return 'live'; return 'soon'; };
    const S = { c: null, code: '', data: null, a: null, answers: {}, t0: 0, busy: false, materialWeek: '', materialWeeks: [], calendarMonth: '', calendarDate: '', calWeek: '', view: 'overview', historyLimit: 10, histF: '', tuitionHistory: null, tuitionHistoryLoading: false };

    function mondayKey(d) { const dow = d.getDay() === 0 ? 6 : d.getDay() - 1; return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow)); }
    function errText(e) {
      const m = (e && e.message) || '';
      if (/student_not_found/.test(m)) return 'Mã học viên chưa đúng hoặc đã bị tạm ngưng. Hỏi lại giáo viên để lấy link mới.';
      if (/assignment_not_found/.test(m)) return 'Bài này hiện không mở.';
      return LMS.friendlyError(e);
    }
    function restoreHeaderActions() { const tools = document.querySelector('.header-tools'); if (tools) ['btn-home','btn-class','btn-mode','btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); }); document.body.classList.remove('student-dashboard-view'); }
    function showError(msg) { restoreHeaderActions(); $('app').innerHTML = `<div class="narrow"><div class="card text-center"><p class="text-sm text-rose-700">${esc(msg)}</p></div></div>`; $('hello').textContent = 'gblearning'; $('hello-sub').textContent = ''; }

    /* ---------- Trang chính ---------- */
    const dayTag = ds => { const l = (ds || []).slice().sort().map(k => { const d = dOf(k); return (d.getDay() === 0 ? 'CN' : 'T' + (d.getDay() + 1)) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }); return l.length ? `<span class="tag bg-slate-100 text-slate-600" style="margin-left:auto;flex:none">${l.join(', ')}</span>` : ''; };
    function linksBlock(items, label, icon) {
      const list = (items || []).filter(x => x && (x.url || x.title));
      if (!list.length) return '';
      return list.map((x, i) => isHttp(x.url)
        ? `<a class="row" href="${esc(LMS.withStudent(x.url, S.code))}" style="text-decoration:none;color:var(--t-primary);font-weight:700;min-height:48px"><i data-lucide="${icon}" class="w-4 h-4"></i><span style="overflow-wrap:anywhere">${esc(x.title || label + ' ' + (i + 1))}</span>${dayTag(x.dates)}<i data-lucide="arrow-up-right" class="w-4 h-4" style="margin-left:${(x.dates || []).length ? '6px' : 'auto'}"></i></a>`
        : `<div class="row"><span>${esc(x.title || label + ' ' + (i + 1))}</span></div>`).join('');
    }

    const toMin = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
    const hm = n => { n = Math.max(0, n); return pad(Math.floor(n / 60)) + ':' + pad(n % 60); };
    function renderHome() {
      const d = S.data, cls = d.class, now = new Date(), todayKey = ymd(now), nowHM = pad(now.getHours()) + ':' + pad(now.getMinutes());
      document.body.classList.add('student-dashboard-view');
      $('hello').textContent = 'Xin chào, ' + d.student_name; document.title = 'Student Portal - ' + d.student_name; $('hello-sub').textContent = cls ? 'Lớp ' + cls.name : 'Chưa xếp lớp';
      $('btn-back').classList.add('hidden');
      if (!cls) { restoreHeaderActions(); $('app').innerHTML = '<div class="card text-sm text-slate-600">Bạn chưa được xếp lớp. Hỏi giáo viên nhé.</div>'; return; }
      const sess = d.sessions || [];
      const joinOpen = s => s.mode === 'online' && isHttp(d.meet_url) && s.status !== 'cancel' && s.status !== 'holiday' && s.status !== 'cancel_free' && s.date === todayKey
        && nowHM >= hm(toMin(s.start) - 15) && nowHM < s.end;
      const joinBtn = k => k === 'solid'
        ? `<a class="hero-btn solid" href="${esc(d.meet_url)}" target="_blank" rel="noopener" aria-label="Mở Google Meet" title="Vào lớp online"><i data-lucide="video" class="w-4 h-4"></i><span>Meet</span></a>`
        : `<a class="tag bg-sky-600 text-white" href="${esc(d.meet_url)}" target="_blank" rel="noopener" aria-label="Mở Google Meet" style="text-decoration:none;min-height:36px;display:inline-flex;align-items:center;gap:6px;font-weight:700"><i data-lucide="video" class="w-3.5 h-3.5"></i><span>Meet</span></a>`;
      const next = sess.find(s => (s.status === 'planned' || s.status === 'makeup') && (s.date > todayKey || (s.date === todayKey && s.end > nowHM)));
      if (!S.calendarMonth) S.calendarMonth = `${now.getFullYear()}-${pad(now.getMonth()+1)}`;
      if (!S.calendarDate) S.calendarDate = todayKey;
      const done = sess.filter(s => s.status === 'done' || s.status === 'makeup'), absent = sess.filter(s => s.attendance === 'absent' || s.attendance === 'excused').length;
      const past = sess.filter(s => s.date <= todayKey && s.status !== 'planned').slice().reverse();
      const weeks = (d.week_links || []).filter(w => (w.lessons || []).length || (w.homeworks || []).length).slice().reverse();

      const isAll = /^00\./.test((cls && (cls.code || cls.class_code)) || ''), prog = isAll ? (S.demoProg || 'gs') : (d.program || 'gs');
      window.__demoProg = v => { S.demoProg = v; renderHome(); };
      const titleCaseName = value => String(value || '').toLocaleLowerCase('vi').replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toLocaleUpperCase('vi'));
      const attP = sess.filter(x => x.attendance === 'present' || x.attendance === 'late').length, attA = sess.filter(x => x.attendance === 'absent').length, attRate = (attP + attA) ? Math.round(attP * 100 / (attP + attA)) : null;
      const attTag = x => x.attendance === 'present' ? '<span class="tag att-tag bg-emerald-50 text-emerald-700 inline-flex items-center gap-1"><i data-lucide="check" class="w-3.5 h-3.5"></i><span>Có mặt</span></span>' : x.attendance === 'late' ? '<span class="tag att-tag bg-amber-50 text-amber-700 inline-flex items-center gap-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i><span>Trễ</span></span>' : x.attendance === 'absent' ? '<span class="tag att-tag bg-rose-50 text-rose-700 inline-flex items-center gap-1"><i data-lucide="x" class="w-3.5 h-3.5"></i><span>Không phép</span></span>' : x.attendance === 'excused' ? '<span class="tag att-tag bg-sky-50 text-sky-700 inline-flex items-center gap-1"><i data-lucide="x" class="w-3.5 h-3.5"></i><span>Có phép</span></span>' : '';
      const miniProfile = `<div class="m-profile"><span class="m-av" aria-hidden="true"><i data-lucide="user-round"></i></span><span class="m-pi"><b>${esc(titleCaseName(d.student_name))}</b><span><em>${esc(cls.name)}</em><i>${esc(S.code)}</i></span></span></div>`;
      const profileHtml = `<section class="card profile-card g-profile"><div class="profile-avatar" aria-hidden="true"><i data-lucide="user-round"></i></div><div class="profile-info"><span class="profile-class">${esc(cls.name)}</span><h2 class="profile-name" data-student-name="${esc(titleCaseName(d.student_name))}">${esc(d.student_name)}</h2><div class="profile-meta"><span class="profile-code">${esc(S.code)}</span></div></div></section>`;
      const heroHtml = `<section class="card hero-card g-hero" style="color:#fff">
        <div class="hero-lab"><i data-lucide="calendar-days" class="w-4 h-4"></i>Buổi học tiếp theo</div>
        <div class="hero-next-time"><div class="text-xl font-extrabold">${next ? fmtDay(next.date) : 'Chưa có lịch'}</div>
        <div class="text-sm mt-2" style="opacity:.9;display:flex;align-items:center;gap:6px">${next ? '<i data-lucide="clock" class="w-4 h-4"></i>' + tmr(next) : ''}</div></div>
        <div class="hero-actions">
          ${next ? (next.mode === 'online' ? (joinOpen(next) ? joinBtn('solid') : `<span class="hero-btn ghost" title="Link mở trước 15 phút" style="opacity:.9;white-space:nowrap"><i data-lucide="video" class="w-4 h-4"></i><span>Meet</span></span>`) : `<span class="hero-btn ghost" style="opacity:.9" title="Học trực tiếp" aria-label="Học trực tiếp"><i data-lucide="map-pin" class="w-4 h-4"></i><span>Học trực tiếp</span></span>`) : ''}
          ${isHttp(cls.drive_url) ? `<a class="hero-btn ghost" href="${esc(cls.drive_url)}" target="_blank" rel="noopener" title="Drive bài giảng" aria-label="Drive bài giảng"><i data-lucide="folder" class="w-4 h-4"></i><span>Drive</span></a>` : ''}
        </div></section>`;

      const selWk = S.materialWeek || mondayKey(now), selWkEnd = (() => { const x = dOf(selWk); x.setDate(x.getDate() + 6); return ymd(x); })(), selMonth = todayKey.slice(0, 7);
      const sessUp = sess.filter(x => x.date <= selWkEnd), doneUp = sessUp.filter(x => x.status === 'done' || x.status === 'makeup').length, absentUp = sessUp.filter(x => x.attendance === 'absent' || x.attendance === 'excused').length;
      const mInfo = d.month_info || {}, monthTotal = Number(mInfo.total) > 0 ? Number(mInfo.total) : 0, bySession = d.tuition_mode === 'session', perWeek = Number(mInfo.per_week) > 0 ? Number(mInfo.per_week) : 0, newRule = (monthTotal > 0 || perWeek > 0) && !bySession, RULE_FROM = '2026-12';
      /* Quy tắc mức theo tháng (từ tháng 12/2026): mức tháng = Buổi/tháng nếu lớp có nhập; không thì Buổi/tuần × số thứ Năm trong tháng, trừ buổi nghỉ lễ và hủy không bù. Tháng đã qua: mức trừ số buổi đã học, tháng dư thì bù trừ; tháng đầu của lớp bỏ qua. Các tháng trước đó vẫn tính hủy trừ bù. */
      const thuIn = (y, m0) => { let n = 0; for (let i = 1, dim = new Date(y, m0 + 1, 0).getDate(); i <= dim; i++) if (new Date(y, m0, i).getDay() === 4) n++; return n; };
      const monthStat = mk => { let held = 0, exempt = 0; sess.forEach(x => { if (x.date.slice(0, 7) !== mk) return; if (x.status === 'done' || x.status === 'makeup') held++; else if (x.status === 'holiday' || x.status === 'cancel_free') exempt++; }); return { held, need: Math.max(0, (monthTotal > 0 ? monthTotal : perWeek * thuIn(Number(mk.slice(0, 4)), Number(mk.slice(5)) - 1)) - exempt) }; };
      const nextMonth = mk => { let y = Number(mk.slice(0, 4)), m = Number(mk.slice(5)) + 1; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); };
      const ruleCur = todayKey.slice(0, 7);
      let owedBase;
      if (bySession) owedBase = 0;
      else if (newRule) {
        const oldPart = sess.filter(x => x.date < RULE_FROM + '-01'), firstMonth = sess.length ? sess.map(x => x.date.slice(0, 7)).sort()[0] : '';
        let net = Math.max(0, oldPart.filter(x => x.status === 'cancel').length - oldPart.filter(x => x.status === 'makeup').length);
        for (let mk = RULE_FROM; mk < ruleCur; mk = nextMonth(mk)) { if (mk === firstMonth) continue; const o = monthStat(mk); net += o.need - o.held; }
        owedBase = Math.max(0, net);
      } else owedBase = Math.max(0, sessUp.filter(x => x.status === 'cancel').length - sessUp.filter(x => x.status === 'makeup').length);
      const curList = sess.filter(x => x.date.startsWith(todayKey.slice(0, 7)) && x.status !== 'holiday' && x.status !== 'cancel_free'), curDone = curList.filter(x => x.status === 'done' || x.status === 'makeup').length, curLeft = newRule ? (ruleCur >= RULE_FROM ? Math.max(0, monthStat(ruleCur).need - monthStat(ruleCur).held) : 0) : monthTotal ? Math.max(0, monthTotal - curDone) : curList.filter(x => x.status === 'planned').length, showRem = (monthTotal || newRule) && !bySession;
      const owedUp = owedBase + (showRem ? curLeft : 0);
      const asgAll = (d.assignments || []).filter(a => !isRead(a) && (a.week_start ? mondayKey(dOf(a.week_start)) : mondayKey(now)) <= selWk), asgDone = asgAll.filter(a => a.attempts).length;
      const gmRow = (s, tag) => { const fd = fmtDay(s.date).split(', '); return `<div class="gm-row gm-3"><span class="gm-d">${fd[0]}</span><span class="gm-dt">${fd[1]}</span><span class="gm-t">${tmr(s)}</span><span class="gm-x">${tag}</span></div>`; };
      const gmEmpty = t => `<p class="gm-empty">${t}</p>`;
      const doneList = sessUp.filter(x => (x.status === 'done' || x.status === 'makeup') && x.attendance !== 'absent' && x.attendance !== 'excused').slice().reverse();
      const monthList = sessUp.filter(x => (x.status === 'done' || x.status === 'makeup') && String(x.date).startsWith(selMonth)).slice().reverse();
      const owedList = sessUp.filter(x => x.status === 'cancel').slice().reverse();
      const absList = sessUp.filter(x => x.attendance === 'absent' || x.attendance === 'excused').slice().reverse();
      const allList = doneList.concat(absList).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
      const pills = on => `<div class="gm-pills">${[['all', 'Tổng', allList.length, 'gm-pill-all'], ['done', 'Hoàn thành', doneList.length, 'gm-pill-ok'], ['absent', 'Vắng', absList.length, 'gm-pill-bad']].map(p => `<button type="button" class="gm-pill ${p[3]}${on === p[0] ? ' is-on' : ''}" data-stat="${p[0]}">${p[1]}: ${p[2]}</button>`).join('')}</div>`;
      S.statLists = {
        all: ['Buổi đã học', pills('all') + (allList.length ? allList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa có buổi học nào.'))],
        done: ['Buổi đã học', pills('done') + (doneList.length ? doneList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa có buổi học nào.'))],
        absent: ['Buổi đã học', pills('absent') + (absList.length ? absList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa vắng buổi nào.'))],
        month: ['Hoàn thành tháng ' + Number(selMonth.slice(5)), `<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Còn lại</span><span class="gm-x" style="text-align:right;font-weight:700">${curLeft} buổi</span></div>` + (monthList.length ? monthList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Tháng này chưa có buổi hoàn thành.'))],
        owed: ['Còn lại tháng ' + Number(selMonth.slice(5)), `<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Nợ</span><span class="gm-x" style="text-align:right;font-weight:700">${owedBase} buổi</span></div>` + (showRem ? `<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Còn lại trong tháng ${Number(todayKey.slice(5, 7))}</span><span class="gm-x" style="text-align:right;font-weight:700">${curLeft} buổi</span></div>` : '')],
        asg: ['Bài đã làm', asgAll.length ? asgAll.map(a => `<div class="gm-row gm-asg"><span class="gm-n">${esc(cleanName(a.name))}</span><span class="gm-x"><span class="tag ${a.attempts ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${a.attempts ? 'Đã làm' : 'Chưa làm'}</span></span></div>`).join('') : gmEmpty('Chưa có bài nào được giao.')]
      };
      const p2 = n => Number(n) === 0 ? '0' : String(n).padStart(2, '0');
      const numB = (raw, pad) => `<b><span class="n-raw">${raw}</span><span class="n-pad" aria-hidden="true">${pad}</span></b>`;
      const infoHtml = `<section class="card g-info"><h2><i data-lucide="bar-chart-3"></i>Thông tin học tập</h2>
        <div class="stat-grid">
          <button type="button" class="stat s0" data-stat="done"><i data-lucide="calendar-check"></i><div>${numB(doneUp, p2(doneUp))}<span class="l-full">Buổi đã học</span><span class="l-short" aria-hidden="true">Đã học</span></div></button>
          <button type="button" class="stat s1${Number(owedBase) ? '' : ' is-zero'}" data-stat="owed"><i data-lucide="calendar-x"></i><div>${numB(owedBase, p2(owedBase))}<span class="l-full">Nợ</span><span class="l-short" aria-hidden="true">Nợ</span></div></button>
          <button type="button" class="stat s3" data-stat="asg"><i data-lucide="clipboard-list"></i><div>${numB(asgDone + '/' + asgAll.length, p2(asgDone) + '/' + p2(asgAll.length))}<span class="l-full">Bài đã làm</span><span class="l-short" aria-hidden="true">Bài làm</span></div></button>
          <div class="stat-mo"><span class="mo-t">Số buổi tháng ${Number(selMonth.slice(5))}</span><div class="mo-r">
            <button type="button" class="stat s2" data-stat="month"><i data-lucide="calendar-check"></i><div>${numB(monthList.length, p2(monthList.length))}<span class="l-full">Buổi hoàn thành</span><span class="l-short" aria-hidden="true">Hoàn thành</span></div></button>
            <button type="button" class="stat s4${Number(curLeft) ? '' : ' is-zero'}" data-stat="owed"><i data-lucide="calendar-clock"></i><div>${numB(curLeft, p2(curLeft))}<span class="l-full">Buổi còn lại</span><span class="l-short" aria-hidden="true">Còn lại</span></div></button>
          </div></div>
        </div></section>`;

      const [calYear, calMonth] = S.calendarMonth.split('-').map(Number), monthKey = S.calendarMonth;
      const firstDay = new Date(calYear, calMonth - 1, 1), gridStart = new Date(calYear, calMonth - 1, 1 - ((firstDay.getDay() + 6) % 7));
      const monthSessions = sess.filter(s => s.date.startsWith(monthKey) && !['cancel', 'holiday', 'cancel_free'].includes(s.status));
      const sessionsByDay = {}; monthSessions.forEach(s => (sessionsByDay[s.date] = sessionsByDay[s.date] || []).push(s));
      Object.values(sessionsByDay).forEach(a => a.sort((x, y) => x.start.localeCompare(y.start)));
      const calendarDays = Array.from({ length: 42 }, (_, i) => { const date = new Date(gridStart); date.setDate(gridStart.getDate() + i); const key = ymd(date), daySessions = sessionsByDay[key] || [], inMonth = date.getMonth() === calMonth - 1, selected = key === S.calendarDate, today = key === todayKey; const tip = daySessions.map(s => `${tmr(s)}${s.lesson ? ' · ' + s.lesson : ''}`).join(' | '); return `<button type="button" class="month-day${inMonth ? '' : ' outside'}${daySessions.length ? ' has-session' : ''}${today ? ' today' : ''}${selected ? ' selected' : ''}" data-calendar-day="${key}" ${!inMonth ? 'disabled' : ''} aria-label="${key}${daySessions.length ? ', có buổi học' : ''}" title="${esc(tip || key)}">${date.getDate()}</button>`; }).join('');
      const selectedSessions = sessionsByDay[S.calendarDate] || [];
      const sessionDetails = daySessions => daySessions.length ? daySessions.map(s => { const st = STATUS[s.status] || STATUS.planned; const lesson = String(s.lesson || '').trim(); return `<div class="month-session"><div class="month-session-top"><strong class="text-xs text-slate-700">${tmr(s)}</strong>${lesson ? `<span class="text-xs text-slate-600" style="overflow-wrap:anywhere">${esc(lesson)}</span>` : ''}</div><div class="month-session-meta"><span class="tag ${st[1]}">${st[0]}</span>${attTag(s)}${s.mode === 'online' ? (joinOpen(s) ? joinBtn('row') : '<span class="tag bg-sky-50 text-sky-700 inline-flex items-center gap-1"><i data-lucide="video" class="w-3.5 h-3.5"></i><span>Meet</span></span>') : '<span class="tag bg-slate-100 text-slate-600">Trực tiếp</span>'}</div></div>`; }).join('') : '<div class="text-sm text-slate-500">Ngày này không có buổi học.</div>';
      const monthDetails = sessionDetails(selectedSessions);
      const schedHtml = `<section class="card g-sched" id="student-calendar"><div class="month-head"><div class="month-caption">Lịch học tháng</div><div class="month-controls"><button type="button" class="month-nav" data-calendar-step="-1" aria-label="Tháng trước"><i data-lucide="chevron-left" class="w-5 h-5"></i></button><span class="month-title">Tháng ${firstDay.getMonth() + 1}/${firstDay.getFullYear()}</span><button type="button" class="month-nav" data-calendar-step="1" aria-label="Tháng sau"><i data-lucide="chevron-right" class="w-5 h-5"></i></button></div></div><div class="month-calendar" role="grid" aria-label="Lịch học tháng ${pad(calMonth)}/${calYear}">${['T2','T3','T4','T5','T6','T7','CN'].map(x => `<div class="month-weekday" role="columnheader">${x}</div>`).join('')}${calendarDays}</div><div class="month-detail"><div class="text-xs font-bold text-slate-700 mb-2">${fmtDay(S.calendarDate)}</div>${monthDetails}</div></section>`;
      const curWeekKey = mondayKey(now), weekStartKey = S.calWeek || curWeekKey, weekStartDate = dOf(weekStartKey), weekDays = Array.from({length:7}, (_, i) => { const date = new Date(weekStartDate); date.setDate(date.getDate() + i); return ymd(date); });
      const weekSessionsByDay = {}; sess.filter(s => weekDays[0] <= s.date && s.date <= weekDays[6] && !['cancel','holiday','cancel_free'].includes(s.status)).forEach(s => (weekSessionsByDay[s.date] = weekSessionsByDay[s.date] || []).push(s));
      Object.values(weekSessionsByDay).forEach(a => a.sort((x, y) => x.start.localeCompare(y.start)));
      const weekSelectedDate = weekDays.includes(S.calendarDate) ? S.calendarDate : (weekDays.includes(todayKey) ? todayKey : (weekDays.find(k => (weekSessionsByDay[k] || []).length) || weekDays[0]));
      const weekCalendarDays = weekDays.map((key, i) => { const date = dOf(key), has = (weekSessionsByDay[key] || []).length > 0, selected = key === weekSelectedDate, today = key === todayKey; return `<button type="button" class="week-calendar-day${has ? ' has-session' : ''}${today ? ' today' : ''}${selected ? ' selected' : ''}" data-calendar-day="${key}" aria-label="${fmtDay(key)}${has ? ', có buổi học' : ''}" title="${fmtDay(key)}"><span>${['T2','T3','T4','T5','T6','T7','CN'][i]}</span><b>${pad(date.getDate())}</b></button>`; }).join('');
      const weekEndDate = dOf(weekDays[6]), weekRange = `${pad(weekStartDate.getDate())}.${pad(weekStartDate.getMonth()+1)} – ${pad(weekEndDate.getDate())}.${pad(weekEndDate.getMonth()+1)}.${weekEndDate.getFullYear()}`;
      const sessKeys = sess.map(x => mondayKey(dOf(x.date))).concat(curWeekKey), minWk = sessKeys.reduce((a, b) => a < b ? a : b), maxWk = sessKeys.reduce((a, b) => a > b ? a : b), isCurWk = weekStartKey === curWeekKey;
      const weekSchedHtml = `<section class="card g-week-sched"><div class="week-calendar-head"><span class="week-calendar-title"><i data-lucide="calendar-days"></i>Lịch tuần</span><span class="overview-week-controls" style="margin:0"><button type="button" class="icon-btn" data-cal-week="-1" aria-label="Tuần trước" ${weekStartKey <= minWk ? 'disabled' : ''}><i data-lucide="chevron-left" class="w-4 h-4"></i></button><span class="week-calendar-range" title="${weekRange}">Tuần ${pad(1 + Math.round((new Date(weekStartDate.getFullYear(), weekStartDate.getMonth(), weekStartDate.getDate()) - BASE_MONDAY) / (7 * 864e5)))}</span><button type="button" class="icon-btn" data-cal-week="1" aria-label="Tuần sau" ${weekStartKey >= maxWk ? 'disabled' : ''}><i data-lucide="chevron-right" class="w-4 h-4"></i></button><button type="button" class="t-thisweek${isCurWk ? ' on' : ''}" data-cal-week="0" aria-label="Về tuần hiện tại" ${isCurWk ? 'disabled aria-current="true"' : ''}>Tuần này</button></span></div><div class="week-calendar" role="grid" aria-label="Lịch học tuần này">${weekCalendarDays}</div><div class="month-detail"><div class="text-xs font-bold text-slate-700 mb-2">${fmtDay(weekSelectedDate)}</div>${sessionDetails(weekSessionsByDay[weekSelectedDate] || [])}</div></section>`;

      const asg = (d.assignments || []).filter(a => !isAll || !a.prog || a.prog === prog); /* Student Demo: chỉ hiện bài của chương trình đang xem (server gắn prog theo lớp thật) */
      const resBtn = a => (a.kind === 'homework' && a.attempts) ? `<button type="button" class="icon-btn" data-res="${esc(a.code)}" aria-label="Kết quả" title="Kết quả"><i data-lucide="clipboard-check" class="w-4 h-4"></i></button>` : '';
      if (!window.__gbModal) {
        const close = () => { const m = document.getElementById('gm-modal'); if (m) m.remove(); };
        window.__gbModal = (title, html, icon) => {
          close();
          const m = document.createElement('div'); m.id = 'gm-modal';
          m.innerHTML = `<div class="gm-box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="gm-head"><span class="gm-title"><i data-lucide="${icon || 'list'}"></i>${esc(title)}</span><button type="button" class="icon-btn" data-gm-close aria-label="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="gm-body">${html}</div></div>`;
          m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-gm-close]')) close(); });
          document.body.appendChild(m); if (window.lucide) window.lucide.createIcons();
        };
        document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
        document.addEventListener('click', e => {
          const st = e.target.closest('[data-stat]');
          if (st && S.statLists && S.statLists[st.dataset.stat]) { const [t, h] = S.statLists[st.dataset.stat]; window.__gbModal(t, h, 'list'); return; }
          const pv = e.target.closest('[data-prev]'); if (!pv) return;
          const a = (window.__gbAsg || {})[pv.dataset.prev]; if (!a) return;
          const due = a.due_at ? new Date(a.due_at) : null, multi = a.kind === 'homework' && a.parts_total > 1;
          const days = (a.session_dates || []).slice().sort().map(k => { const x = dOf(k); return (x.getDay() === 0 ? 'CN' : 'T' + (x.getDay() + 1)) + ' ' + pad(x.getDate()) + '/' + pad(x.getMonth() + 1); }).join(', ');
          const line = (l, v) => v ? `<div class="gm-kv"><span>${l}</span><b>${v}</b></div>` : '';
          const locked = a.is_open === false;
          const href = a.page_path ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(a.code)}`;
          window.__gbModal(cleanName(a.name), line('Loại', a.kind === 'lesson' ? 'Bài học' : 'Bài tập về nhà') + line('Kỹ năng', a.skill ? esc(a.skill) : '') + line('Nội dung', multi ? `${a.parts_total} phần` : (a.question_count ? `${a.question_count} câu` : '')) + line('Ngày học', esc(days)) + line('Hạn nộp', due ? esc(due.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })) : '') + line('Trạng thái', a.attempts ? (multi ? `Đã làm ${a.parts_done || 0}/${a.parts_total} phần` : `Đã làm ${a.attempts} lần`) : 'Chưa làm') + line('Điểm lần đầu', a.first_score != null ? `${a.first_score}/${a.first_total || a.question_count}` : '')
            + (locked ? '<p class="gm-note">Bài này mở sau khi bạn hoàn thành bài học Writing của tuần.</p>' : `<div class="gm-foot"><a class="gm-go" href="${esc(href)}">${isRead(a) ? 'Đọc bài' : a.attempts ? 'Làm lại' : 'Bắt đầu làm'}</a></div>`), 'eye');
        });
      }
      if (!window.__resBind) {
        window.__resBind = 1;
        const gm = d2 => { const x = new Date(d2); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + ' ' + String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
        const closeRes = () => { const m = document.getElementById('res-modal'); if (m) m.remove(); };
        const showRes = html => {
          closeRes();
          const m = document.createElement('div'); m.id = 'res-modal';
          m.style.cssText = 'position:fixed;inset:0;z-index:1001;background:rgba(22,24,29,.5);display:flex;align-items:center;justify-content:center;padding:16px';
          m.innerHTML = `<div class="res-box" role="dialog" aria-modal="true" style="background:#fff;border:1px solid #E6E4DF;border-radius:10px;width:min(560px,100%);max-height:85dvh;overflow:auto;color:#1B1D22">${html}</div>`;
          m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-res-close]')) closeRes(); });
          document.body.appendChild(m);
          if (window.lucide) window.lucide.createIcons();
        };
        const head = (t, sub) => `<div class="res-head"><b>${esc(t)}</b><button type="button" data-res-close class="icon-btn" aria-label="Đóng" title="Đóng"><i data-lucide="x" class="w-4 h-4"></i></button></div>${sub ? `<div style="font-size:13px;color:#5F6B7A;margin-bottom:10px">${sub}</div>` : ''}`;
        /* Một câu trong cửa sổ Xem lại: câu hỏi và các đáp án lấy từ đề (GBPaper), không đọc được đề thì vẫn hiện chữ cái như thường */
        const resItem = (q, P, href) => {
          const n = String(q.id || '').replace(/^q/, ''), p = P[n] || {}, list = v => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map(String), A = list(q.answer), G = list(q.given), has = o => o && A.length && A.every(v => o.some(y => y[0] === v));
          const only = q.answer === 'Correct', none = !G.join('').trim(), name = v => p.bank && p.bank[v] ? `${esc(v)}. ${p.bank[v]}` : esc(v); /* bài GS cũ chỉ lưu Correct, Wrong */
          let body = '';
          if (has(p.o)) {
            const mine = G.length === 1 && !p.o.some(y => y[0] === G[0]) ? G[0].split(/[\s,/]+/) : G, long = p.o.length > 5;
            body = `<ul class="rs-o">${p.o.filter(y => !long || A.includes(y[0]) || mine.includes(y[0])).map(y => { const a = A.includes(y[0]), g = mine.includes(y[0]); return `<li class="${a ? 'ok' : g ? 'no' : ''}"><b>${esc(y[0])}</b><span>${y[1]}</span>${a || g ? `<em>${a && g ? 'Bạn chọn đúng' : a ? 'Đáp án đúng' : 'Bạn chọn'}</em>` : ''}</li>`; }).join('')}</ul>`;
          } else if (!only) body = `<div class="rs-a">${none ? '' : `<div>Bạn trả lời: <b class="${q.correct ? 'ok' : 'no'}">${G.map(name).join(', ')}</b></div>`}${q.correct ? '' : `<div>Đáp án: <b class="ok">${A.map(name).join(' / ')}</b></div>`}</div>`;
          const ex = q.explanation ? GBPaper.clean(q.explanation, location.href) : '';
          return `<div class="rs-q"><div class="rs-h"><b>Câu ${esc(n)}</b><span class="rs-s ${q.correct ? 'ok' : 'no'}">${q.correct ? 'Đúng' : none ? 'Bỏ trống' : 'Sai'}</span>${href && P[n] ? `<a class="lp-btn" href="${esc(href)}" data-cau="${esc(n)}" aria-label="Mở câu ${esc(n)} trong đề">Mở trong đề</a>` : ''}</div>${p.how ? `<div class="rs-w">${p.how}</div>` : ''}${p.q ? `<div class="rs-t">${p.q}</div>` : ''}${body}${ex ? `<div class="rs-x">${ex}</div>` : ''}</div>`;
        };
        document.addEventListener('click', async ev => {
          /* Mở trong đề: nhớ số câu, save-submit.js trong trang bài đọc rồi nhảy tới đúng câu */
          const c = ev.target.closest('[data-cau]'); if (c) { try { sessionStorage.setItem('gb_cau', JSON.stringify({ n: +c.dataset.cau, t: Date.now() })); } catch (_) { } return; }
          const b = ev.target.closest('[data-res]'); if (!b) return;
          const code = b.getAttribute('data-res');
          showRes(head('Kết quả', 'Đang tải...'));
          try {
            const path = (((window.__gbAsg || {})[code] || ((S.data || {}).assignments || []).find(y => y.code === code)) || {}).page_path || '', pg = /soan\/de-(mock|practice)\.html\?d=(\d+)/.exec(path);
            /* chữ câu hỏi: đề soạn lấy từ bản đăng, đề thường đọc trong file bài; quá 5 giây thì hiện kết quả trước */
            const paper = !path ? Promise.resolve({}) : pg ? S.c.rpc('student_exam', { p_student_code: S.code, p_exam: +pg[2], p_kind: pg[1] }).then(e => { const V = !e.error && e.data && e.data.live; return !V ? {} : GBPaper.of(path, V.frame === 'listening' ? { parts: V.passages } : { passages: V.passages }).then(m => { Object.defineProperty(m, 'mix', { value: !!(V.mix || []).length }); return m; }); }) : GBPaper.of(path);
            const [r, P] = await Promise.all([S.c.rpc('student_results', { p_student_code: S.code, p_assignment_code: code }), Promise.race([Promise.resolve(paper).catch(() => ({})), new Promise(ok => setTimeout(() => ok({}), 5000))])]);
            if (r.error) throw r.error;
            if (!document.getElementById('res-modal')) return; /* đã đóng trong lúc tải */
            const x = r.data || {};
            if (!x.ok) { showRes(head('Kết quả', 'Bài này chưa có kết quả để xem.')); return; }
            const href = path ? LMS.withStudent(new URL(path, location.href).href, S.code) : '';
            let h = head(cleanName(x.name) || 'Kết quả', x.due_at ? 'Hạn nộp ' + gm(x.due_at) : '');
            if (P.mix) h += '<div class="rs-w">Chữ A, B, C, D ở đây theo đề gốc, có thể khác lúc bạn làm bài.</div>';
            if (x.locked) h += `<div style="background:#F3F2EF;border-radius:6px;padding:12px 14px;font-size:14px">Đáp án và giải thích sẽ hiện sau hạn nộp (${gm(x.due_at)}).</div>`;
            else (x.parts || []).forEach(pt => {
              const it = (pt.results && pt.results.items) || [], bad = it.filter(q => !q.correct), good = it.filter(q => q.correct);
              h += `<h3 class="rs-p">${esc(pt.name || ('Part ' + pt.part))}<span>${pt.results ? `Đúng ${pt.results.correct}/${pt.results.total}` : ''}${pt.late ? ', nộp trễ' : ''}</span></h3>`;
              h += bad.map(q => resItem(q, P, href)).join('');
              if (good.length) h += `<details class="rs-d"><summary>${good.length} câu đúng</summary>${good.map(q => resItem(q, P, href)).join('')}</details>`;
            });
            /* Hai Task chấm chung một nhận xét thì chỉ hiện một lần ở trên */
            const WR = x.writing || [], one = WR.length > 1 && WR.every(w => w.reviewed && w.band === WR[0].band && w.feedback === WR[0].feedback);
            const note = w => !w.reviewed ? '<div class="wr-no">Giáo viên chưa chấm bài này.</div>' : w.band == null && !w.feedback ? '<div class="wr-no">Giáo viên đã sửa bài này trên lớp.</div>' : `<div class="wr-nx">${w.band != null ? `<b>Band ${esc(Number(w.band))}</b>` : ''}${w.feedback ? `<div>${esc(w.feedback)}</div>` : ''}</div>`;
            if (one) h += note(WR[0]);
            WR.forEach(w => {
              h += `<h3 class="rs-p">Task ${esc(w.part)}<span>${esc(w.word_count || 0)} từ${w.late ? ', nộp trễ' : ''}</span></h3>${one ? '' : note(w)}<details class="rs-d wr-b"><summary>Bài viết của bạn</summary><div>${esc(w.body || '')}</div></details>`;
            });
            wrSee(code, WR);
            if (!x.locked && !(x.parts || []).length && !(x.writing || []).length) h += '<div style="font-size:14px;color:#5F6B7A">Chưa có bài nộp.</div>';
            showRes(h);
          } catch (e) { showRes(head('Kết quả', 'Không tải được kết quả. Thử lại sau.')); }
        });
      }
      window.__gbAsg = window.__gbAsg || {};
      const asgRow = (a, ie) => {
        window.__gbAsg[a.code] = a;
        const due = a.due_at ? new Date(a.due_at) : null, late = due && due < now, notYet = a.is_open === false, locked = notYet;
        const multi = a.kind === 'homework' && a.parts_total > 1, partsDone = a.parts_done || 0;
        const state = isRead(a) ? 'Để đọc' : a.attempts ? ((multi && partsDone < a.parts_total) ? 'Đang làm' : 'Đã làm') : (notYet ? 'Chưa mở' : draftOf(a) ? 'Đang làm dở' : 'Chưa làm');
        const bits = [`<span class="asg-st${a.attempts ? ' on' : ''}">${state}</span>`];
        if (draftOf(a)) bits.push(`<span>${draftTx(a)}</span>`); else if (multi) bits.push(`<span>${partsDone}/${a.parts_total} phần</span>`); else if (a.question_count) bits.push(`<span>${a.question_count} câu</span>`);
        if (a.first_score != null) bits.push(`<span>Điểm <b>${a.first_score}/${a.first_total || a.question_count}</b></span>`);
        if (wrOf(a)) bits.push(`<span>${wrTx(wrOf(a))}</span>`);
        if (due) bits.push(`<span>Hạn <b>${pad(due.getDate())}/${pad(due.getMonth() + 1)}</b>${late ? ' <i class="asg-late">quá hạn</i>' : ''}</span>`);
        const href = a.page_path ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(a.code)}`;
        const open = locked
          ? `<span class="icon-btn asg-lock" role="img" aria-label="Chưa mở" title="${notYet ? 'Mở sau khi hoàn thành Mock test hoặc trong giờ học' : 'Hoàn thành bài học trước để mở'}"><i data-lucide="lock" class="w-4 h-4"></i></span>`
          : `<a class="icon-btn" href="${esc(href)}" aria-label="${isRead(a) ? 'Đọc bài' : a.attempts ? 'Làm lại' : draftOf(a) ? 'Làm tiếp' : 'Làm bài'}" title="${isRead(a) ? 'Đọc bài' : a.attempts ? 'Làm lại' : draftOf(a) ? 'Làm tiếp' : 'Làm bài'}"><i data-lucide="external-link" class="w-4 h-4"></i></a>`;
        const prev = notYet ? '' : `<button type="button" class="icon-btn" data-prev="${esc(a.code)}" aria-label="Xem nhanh" title="Xem nhanh"><i data-lucide="eye" class="w-4 h-4"></i></button>`;
        return `<div class="row asg-row${locked ? ' asg-locked' : ''}"><div class="asg-top"><div class="asg-name${typeof ie === 'string' ? ' has-ic' : ''}">${typeof ie === 'string' ? `<i data-lucide="${ie}"></i>` : ''}<span>${esc(cleanName(ie ? String(a.name || '').replace(/^\s*Tuần\s*\d+\s*[-–—:]\s*/i, '') : a.name))}</span></div>${dayTag(a.session_dates)}</div>
          <div class="asg-line"><div class="asg-bits">${bits.join('<i class="asg-dot"></i>')}</div><div class="asg-act"><span class="asg-slot">${prev}</span><span class="asg-slot">${resBtn(a)}</span><span class="asg-slot">${open}</span></div></div>${ie ? '' : notYet ? '<div class="asg-lock-note">Mở để luyện tập sau khi hoàn thành Mock test hoặc trong giờ học.</div>' : locked ? '<div class="asg-lock-note">Hoàn thành bài học Writing của tuần này để mở bài tập.</div>' : ''}${!ie && multi && partsDone < a.parts_total ? '<div class="asg-lock-note">Làm đủ các phần để quy đổi band.</div>' : ''}</div>`;
      };
      /* Kho theo chương trình (library_items): một khung "Đang học" thay hai khung tuần; mỗi phần một nút tự dẫn tới bài cần làm */
      let libPc = '';
      const libBox = (() => {
        const L = S.lib, byCode = {}; asg.forEach(a => { byCode[a.code] = a; });
        let items = ((L && L.items) || []).filter(x => byCode[x.code]);
        if (!items.length) items = asg.map(a => { /* kho chưa có bài thì dựng vị trí tạm từ đường dẫn file (Unit/Đề trong tên file) */
          const t = String(a.page_path || '').toLowerCase(), o = a.kind === 'homework' ? 1 : 2, G = (pc, w, n) => ({ code: a.code, program: pc, group: w + ' ' + pad(+n), group_order: +n * 10, part_order: o }); let m;
          if ((m = /ielts0*(\d+)-(reading|listening|writing|speaking)/.exec(t))) return Object.assign(G('IE', 'Đề', m[1]), { part: m[2][0].toUpperCase() + m[2].slice(1) + ' · ' + (o === 1 ? 'Mock' : 'Practice') });
          if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(t))) return Object.assign(G(m[1].toUpperCase(), 'Đề', m[2]), { part: o === 1 ? 'Mock' : 'Practice' });
          if ((m = /toeic(?:-hk1-)?0*(\d+)/.exec(t))) return Object.assign(G('TO', 'Đề', m[1]), { part: o === 1 ? 'Mock' : 'Practice' });
          if ((m = /gs(6|7|8|9|10|11|12)\D*u(?:nit)?0*(\d+)/.exec(t.replace(/gs0(\d)/, 'gs$1')))) { const k = [['vocab', 'Từ vựng'], ['grammar', 'Ngữ pháp'], ['listen', 'Nghe'], ['speak', 'Nói'], ['read', 'Đọc'], ['writ', 'Viết']].find(z => t.includes(z[0])); return Object.assign(G('GS' + m[1], 'Unit', m[2]), { part: k ? k[1] : 'Bài tập tăng cường' }); }
          if ((m = /(?:gs|ac)0*(6|7|8|9|10|11)-hk1/.exec(t))) return { code: a.code, program: 'GS' + m[1], group: 'Review Cuối kì 1', group_order: (+m[1] <= 9 ? 6 : 5) * 10 + 5, part: o === 1 ? 'Đề ôn tập' : 'Đề cương', part_order: o };
          if ((m = /gt0*\d+-0*(\d+)/.exec(t))) return Object.assign(G('GT', 'Chủ đề', m[1]), { part: 'Bài học' });
          return null; }).filter(Boolean);
        const PRX = { ielts: /^IE$/, toeic: /^TO$/, ac12: /^(TN|DGNL|GS12)$/, gs: /^GS([6-9]|1[01])X?$/, comm: /^GT$/ }[prog];
        if (PRX) items = items.filter(x => PRX.test(x.program));
        const cc = String((cls && (cls.code || cls.class_code)) || '').toUpperCase(), cm = /^AC0*(\d+)/.exec(cc);
        const clsP = isAll ? [] : cm ? (+cm[1] === 12 ? ['GS12', 'TN'] : ['GS' + +cm[1], 'GS' + +cm[1] + 'X']) : /^IE/.test(cc) ? ['IE'] : /^TO/.test(cc) ? ['TO'] : /^GT/.test(cc) ? ['GT'] : []; /* chương trình theo mã lớp: ACNN → GSNN, AC12 gồm GS12 và TN (đã gộp V-ACT) */
        if (!items.length && !isAll && !clsP.length) return null;
        const LP = window.GBLibPrograms, DEF = LP.DEFAULT_PROGRAMS; /* dùng chung với trang Học liệu (library-programs.js) */
        const ALLP = ((L && Array.isArray(L.programs)) ? L.programs : []).concat(DEF).filter((x, i, a) => a.findIndex(y => y.code === x.code) === i);
        [6, 7, 8, 9, 10, 11].forEach(n => { if (!ALLP.some(x => x.code === 'GS' + n + 'X')) ALLP.push({ code: 'GS' + n + 'X', name: 'Extra Exercises', kind: 'ex', count: 0, parts: [] }); }); /* thẻ Extra Exercises AC06–AC11, giống trang Học liệu */
        /* AC12: V-ACT và TN THPT chung một thẻ (mã TN), mỗi Đề NN gồm cả hai loại cùng số, giống trang Học liệu; phần thành "TN THPT · Mock", "V-ACT · Mock" để mỗi loại một hàng */
        const DUO = ['TN', 'DGNL'], duoPart = (c, part) => /^(Mock|Practice)$/.test(part) ? ALLP.find(x => x.code === c).name + ' · ' + part : part;
        items = items.map(x => DUO.includes(x.program) ? Object.assign({}, x, { program: 'TN', part: duoPart(x.program, x.part) }) : x);
        const duo = DUO.map(c => ALLP.find(x => x.code === c));
        ALLP.splice(ALLP.indexOf(duo[0]), 1, Object.assign({}, duo[0], { name: 'V-ACT & TN THPT', count: Math.max(...duo.map(x => Number(x.count) || 0)), parts: duo.flatMap(x => (x.parts || []).map(t => duoPart(x.code, t))), titles: Object.assign({}, duo[1].titles, duo[0].titles) }));
        ALLP.splice(ALLP.indexOf(duo[1]), 1);
        const cnt = {}; items.forEach(x => { cnt[x.program] = (cnt[x.program] || 0) + 1; });
        /* Student Demo: hiện mọi chương trình (chọn chương trình thì cả trang đổi theo khối đó); lớp thật: chỉ chương trình có bài */
        let pcs = isAll ? ALLP.map(x => x.code).filter(c => !PRX || PRX.test(c)) : clsP.length ? clsP.concat(Object.keys(cnt).filter(c => !clsP.includes(c))) : Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b));
        if (isAll && prog === 'gs') { const b = String(S.libProg || 'GS6').replace(/X$/, ''); pcs = [b, b + 'X']; } /* Demo khối GS: chỉ hai thẻ của khối đang xem */
        const pc = (S.libProg && pcs.includes(S.libProg) && (!PRX || PRX.test(S.libProg))) ? S.libProg : (pcs.find(c => cnt[c] && (!PRX || PRX.test(c))) || pcs.find(c => !PRX || PRX.test(c)) || pcs[0]);
        libPc = pc;
        const P = ALLP.find(x => x.code === pc) || { code: pc, name: pc, kind: 'topic', count: 0, parts: [] };
        const W = LP.WORD[P.kind] || 'Nhóm';
        const base = part => { const s = String(part || ''); if (s.includes(' · ')) return s.split(' · ')[0]; return /^(Mock|Practice)$/.test(s) ? P.name : s; };
        const mine = items.filter(x => x.program === pc), groups = {};
        mine.forEach(x => { (groups[x.group] = groups[x.group] || { label: x.group, order: x.group_order, list: [] }).list.push(x); });
        LP.defGroups(P).forEach(([l, o]) => { if (!groups[l]) groups[l] = { label: l, order: o, list: [] }; });
        const gs = Object.values(groups).sort((a, b) => a.order - b.order);
        const wkMax = g => g.list.reduce((m, x) => { const w = byCode[x.code].week_start || ''; return w > m ? w : m; }, '');
        const latest = gs.filter(g => g.list.length).sort((a, b) => wkMax(b).localeCompare(wkMax(a)) || b.order - a.order)[0];
        const cur = gs.find(g => g.label === S.libGroup && g.list.length) || latest || gs[0] || (gs[0] = { label: W + ' 01', order: 10, list: [] });
        const work = g => g.list.filter(x => !isRead(byCode[x.code])), isDone = g => work(g).length && work(g).every(x => byCode[x.code].attempts);
        const short = l => l.replace(/^(Unit|Đề|Chủ đề|Bài tập) /, '').replace(/^Review (Giữa|Cuối) kì (\d)$/, (m, a, b) => (a === 'Giữa' ? 'GK' : 'CK') + b);
        const strip = gs.map(g => { const st = g === cur ? 'cur' : isDone(g) ? 'done' : g.list.length ? 'has' : 'off';
          return `<button type="button" class="lp-chip ${st}" ${g.list.length ? `data-lib-group="${esc(g.label)}"` : 'disabled'} aria-current="${g === cur}" title="${esc(g.label)}">${st === 'done' ? '<i data-lucide="check"></i>' : ''}${esc(short(g.label))}</button>`; }).join('');
        const rowsOf = g => { const out = g.list.some(x => base(x.part) === 'Lý thuyết') ? ['Lý thuyết'] : [], dp = /^Review/.test(g.label) ? LP.REVIEW_PARTS : (P.parts || []).map(base); dp.concat(g.list.map(x => base(x.part))).forEach(n => { if (n && n !== 'In-class' && !out.includes(n)) out.push(n); }); return out; };
        const rowsN = rowsOf(cur);
        /* Hàng mang tên chương trình (TN THPT, V-ACT, TOEIC) thì kèm số đề, giống trang Học liệu: "TN THPT 13" */
        const numbered = (n, g) => { const m = /^Đề 0*(\d+)$/.exec(g.label); return m && (pc === 'TN' ? duo.some(x => x.name === n) : P.name === n) ? n + ' ' + pad(+m[1]) : n; };
        const rowHtml = (n, g = cur, only) => {
          const nm = numbered(n, g);
          let list = g.list.filter(x => base(x.part) === n).sort((a, b) => a.part_order - b.part_order).map(x => byCode[x.code]);
          /* Đề cương có nhiều bài (Bài số 01, 02...): mỗi bài một hàng, không phải làm xong bài trước mới thấy bài sau */
          if (!only && n === 'Đề cương' && list.length > 1) return list.map((x, i) => rowHtml(n, g, x.code).replace(`<span class="lp-name">${esc(n)}</span>`, `<span class="lp-name">${esc(n)} · Bài số ${pad(i + 1)}</span>`)).join('');
          if (only) list = list.filter(x => x.code === only);
          if (!list.length) return `<div class="lp-row off"><span class="lp-name">${esc(nm)}</span><span class="lp-off">Chưa mở</span></div>`;
          if (isRead(list[0])) return list.map(x => `<div class="lp-row"><span class="lp-name">${esc(nm)}</span><span class="lp-bits"></span><a class="lp-btn" href="${esc(LMS.withStudent(new URL(x.page_path, location.href).href, S.code))}">Đọc bài</a></div>`).join('');
          const todo = list.find(a => !a.attempts), a = todo || list[list.length - 1], locked = todo && todo.is_open === false;
          const due = a.due_at ? new Date(a.due_at) : null, late = todo && due && due < now;
          const bits = []; list.forEach(x => { window.__gbAsg[x.code] = x; if (draftOf(x)) bits.push(draftTx(x)); if (x.first_score != null) { const sc = `Điểm <b>${x.first_score}/${x.first_total || x.question_count}</b>`; bits.push(x.kind === 'homework' ? `<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Xem lại bài đã nộp">${sc}</button>` : sc); } else if (wrOf(x)) bits.push(`<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Xem bài viết và nhận xét">${wrTx(wrOf(x))}</button>`); });
          if (todo && due) bits.push(`Hạn <b>${pad(due.getDate())}/${pad(due.getMonth() + 1)}</b>${late ? ' <i class="asg-late">quá hạn</i>' : ''}`);
          const href = a.page_path ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(a.code)}`;
          const label = !todo ? 'Làm lại' : a.kind === 'lesson' ? (list.length > 1 && list[0] !== a ? 'Luyện tập' : 'Học bài') : draftOf(a) ? 'Làm tiếp' : 'Làm bài';
          window.__gbAsg[a.code] = a;
          const mk = list.find(x => x.kind !== 'lesson'), pr = list.find(x => x.kind === 'lesson');
          if (mk && pr && !locked) { /* một file hai chế độ: bấm thì chọn Thi thử / Luyện tập */
            const hr = x => x.page_path ? LMS.withStudent(new URL(x.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(x.code)}`;
            (window.__gbMode = window.__gbMode || {})[mk.code] = { n: nm, mock: hr(mk), prac: hr(pr), mDone: mockDone(mk), mPart: mockPart(mk), mDraft: draftTx(mk), code: mk.code, pDone: !!pr.attempts };
            return `<div class="lp-row${todo ? '' : ' done'}"><span class="lp-name">${esc(nm)}</span><span class="lp-bits">${bits.join('<i class="asg-dot"></i>')}</span><button type="button" class="lp-btn${todo ? ' go' : ''}" data-mode-pick="${esc(mk.code)}">${todo ? '' : '<i data-lucide="check"></i>'}${!todo ? 'Làm lại' : draftOf(mk) ? 'Làm tiếp' : 'Làm bài'}</button></div>`;
          }
          const btn = locked ? `<span class="lp-btn lock" title="Mở sau khi hoàn thành bài trước hoặc trong giờ học"><i data-lucide="lock"></i>Chưa mở</span>`
            : `<a class="lp-btn${todo ? ' go' : ''}" href="${esc(href)}">${todo ? '' : '<i data-lucide="check"></i>'}${label}</a>`;
          return `<div class="lp-row${todo ? '' : ' done'}"><span class="lp-name">${esc(nm)}</span><span class="lp-bits">${bits.join('<i class="asg-dot"></i>')}</span>${btn}</div>`;
        };
        const pName = c => /^GS\d+$/.test(c) ? 'Global Success' : /^GS\d+X$/.test(c) ? 'Extra Exercises' : (ALLP.find(x => x.code === c) || { name: c }).name;
        const head = pcs.length > 1 && (!isAll || prog === 'ac12' || prog === 'gs') ? `<div class="lp-progs" role="tablist">${pcs.map(c => `<button type="button" role="tab" aria-selected="${c === pc}" class="${c === pc ? 'on' : ''}" data-lib-prog="${esc(c)}">${/^GS\d+$/.test(c) ? '<span class="pn-full">Global Success</span><span class="pn-short">GS</span>' : esc(pName(c))}</button>`).join('')}</div>` : `<h2><i data-lucide="map"></i>${esc(P.name)}</h2>`;
        const placed = new Set(items.map(x => x.code)), thisWk = mondayKey(now); let other = asg.filter(a => !placed.has(a.code) && (a.week_start ? mondayKey(dOf(a.week_start)) : thisWk) === thisWk);
        const gn = /^GS(\d+)$/.exec(pc); if (isAll && gn) { const re = new RegExp('(?:gs|ac)0?' + gn[1] + '(?!\\d)'); other = other.filter(a => re.test(String(a.page_path || '').toLowerCase())); } /* Demo: chỉ bài của khối đang xem */
        const otherHtml = other.length ? `<div class="lp-other"><div class="lp-other-h">Bài khác tuần này</div>${other.map(a => asgRow(a)).join('')}</div>` : '';
        /* Bài đang làm dở của Unit, Đề khác đưa lên đầu; bài của Unit, Đề đang xem thì hàng của nó đã ghi Làm tiếp */
        const here = new Set(cur.list.map(x => x.code)), dft = draftList(asg).filter(a => !here.has(a.code)).slice(0, 3).map(a => `<div class="lp-row dft"><span class="lp-name">${esc(shortName(a))}</span><span class="lp-bits">${draftTx(a)}</span><a class="lp-btn go" href="${esc(LMS.withStudent(new URL(a.page_path, location.href).href, S.code))}">Làm tiếp</a></div>`).join('');
        const card = `<section class="card g-mat student-lib-path"><div class="lp-head">${head}<span>${cur.list.length ? `Đang học: <b>${esc(cur.label)}</b>` : 'Chưa có bài'}</span></div><div class="lp-strip" role="group" aria-label="Chọn ${W}"><span class="lp-strip-lb">${W}:</span>${strip}</div><div class="lp-rows">${dft ? `<div class="lp-dft"><h3>Đang làm dở</h3>${dft}</div>` : ''}${rowsN.map(n => rowHtml(n)).join('') || '<div class="lp-row off"><span class="lp-name">Chưa có bài</span></div>'}</div>${otherHtml}</section>`;
        /* Trang Học liệu: chương trình làm tiêu đề, mỗi Unit/Đề là một gói bấm để mở ra từng phần/kỹ năng; tên bài lấy từ cấu hình chương trình (titles) */
        const titles = P.titles || {}, opened = S.libPack || (S.libPack = {}), isOpen = g => opened[pc + '|' + g.label] != null ? opened[pc + '|' + g.label] : g === cur;
        const packs = gs.map(g => { const st = isDone(g) ? 'done' : g === cur && g.list.length ? 'cur' : g.list.length ? 'has' : 'off', n = work(g).length, d = work(g).filter(x => byCode[x.code].attempts).length, op = isOpen(g);
          return `<div class="lb-pack ${st}${op ? ' open' : ''}"><button type="button" class="lb-ph" data-lib-pack="${esc(pc + '|' + g.label)}" aria-expanded="${op}"><span class="lb-pl">${esc(g.label)}</span><span class="lb-pt">${esc(titles[g.label] || '')}</span><span class="lb-ps">${(() => { const ds = g.list.map(x => byCode[x.code]).filter(x => x.due_at && !x.attempts).map(x => new Date(x.due_at)).sort((p, q) => p - q); if (!ds.length) return ''; const d0 = ds[0]; return `<span class="lb-due${d0 < now ? ' late' : ''}">Hạn ${pad(d0.getDate())}/${pad(d0.getMonth() + 1)}${d0 < now ? ' · quá hạn' : ''}</span>`; })()}${n ? (d === n ? '<i data-lucide="check"></i>Đã xong' : `${d}/${n} bài`) : g.list.length ? 'Có lý thuyết' : 'Chưa có bài'}</span><i data-lucide="chevron-down" class="lb-chev"></i></button>${op ? `<div class="lb-pb">${rowsOf(g).map(x => rowHtml(x, g)).join('') || '<div class="lp-row off"><span class="lp-name">Chưa có bài</span></div>'}</div>` : ''}</div>`; }).join('');
        const page = `<div class="student-lib-page"><section class="card lb-head">${head.replace('<h2>', '<h2 class="lb-title">')}${cur.list.length ? `<button type="button" class="lb-goto" data-lib-goto="${esc(pc + '|' + cur.label)}" title="Tới bài đang học">Đang học: <b>${esc(cur.label)}</b><i data-lucide="arrow-down"></i></button>` : '<span>Chưa có bài</span>'}</section>${otherHtml ? `<section class="card">${otherHtml}</section>` : ''}<section class="card lb-list">${packs}</section></div>`;
        return { card, page };
      })();
      const wkOf = a => a.week_start ? mondayKey(dOf(a.week_start)) : mondayKey(now);
      const materialMap = {};
      weeks.forEach(w => { const k = mondayKey(dOf(w.week_start)); materialMap[k] = materialMap[k] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] }; materialMap[k].lessons = w.lessons || []; materialMap[k].homeworks = w.homeworks || []; });
      asg.forEach(a => { const k = wkOf(a), row = materialMap[k] = materialMap[k] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] }; row[a.kind === 'lesson' ? 'lessonAsg' : 'homeworkAsg'].push(a); });
      const currentMaterialWeek = mondayKey(now);
      const populatedWeeks = Object.keys(materialMap).filter(k => k && (materialMap[k].lessonAsg.length || materialMap[k].homeworkAsg.length || materialMap[k].lessons.some(x => x && (x.url || x.title)) || materialMap[k].homeworks.some(x => x && (x.url || x.title))));
      const sessWeeks = sess.map(x => mondayKey(dOf(x.date))), bounds = [...populatedWeeks, currentMaterialWeek, ...sessWeeks].sort();
      const materialWeeks = [];
      for (let cursor = dOf(bounds[0]), last = dOf(bounds[bounds.length - 1]); cursor <= last; cursor.setDate(cursor.getDate() + 7)) materialWeeks.push(ymd(cursor));
      materialWeeks.reverse();
      S.materialWeeks = materialWeeks;
      if (!materialWeeks.includes(S.materialWeek)) S.materialWeek = currentMaterialWeek;
      const weekOption = k => { const s = dOf(k), e = new Date(s); e.setDate(e.getDate() + 6); const n = 1 + Math.round((new Date(s.getFullYear(), s.getMonth(), s.getDate()) - BASE_MONDAY) / (7 * 864e5)); return `<span class="week-name">Tuần ${pad(n)}</span><span class="week-dates">${pad(s.getDate())}.${pad(s.getMonth()+1)} – ${pad(e.getDate())}.${pad(e.getMonth()+1)}.${e.getFullYear()}</span>`; };
      const materialWeekIndex = materialWeeks.indexOf(S.materialWeek);
      const overviewWeekToolbar = `<div class="overview-week-controls" role="group" aria-label="Chọn tuần tổng quan"><button type="button" class="icon-btn" data-material-week-step="1" aria-label="Tuần trước" ${materialWeekIndex < 0 || materialWeekIndex >= materialWeeks.length - 1 ? 'disabled' : ''}><i data-lucide="chevron-left" class="w-4 h-4"></i></button><span class="overview-week-label">${weekOption(S.materialWeek)}</span><button type="button" class="icon-btn" data-material-week-step="-1" aria-label="Tuần sau" ${materialWeekIndex <= 0 ? 'disabled' : ''}><i data-lucide="chevron-right" class="w-4 h-4"></i></button><button type="button" class="t-thisweek${S.materialWeek === currentMaterialWeek ? ' on' : ''}" data-material-week-current aria-label="Về tuần hiện tại" title="Tuần hiện tại">Tuần này</button></div>`;
      const materialsToolbar = `<div class="week-materials-toolbar"><div class="materials-week-nav" role="group" aria-label="Chọn tuần học liệu"><button type="button" class="icon-btn" data-material-week-step="1" aria-label="Tuần trước" ${materialWeekIndex < 0 || materialWeekIndex >= materialWeeks.length - 1 ? 'disabled' : ''}><i data-lucide="chevron-left" class="w-4 h-4"></i></button><div class="materials-week-current"><div class="materials-week-label">${weekOption(S.materialWeek)}</div></div><button type="button" class="icon-btn" data-material-week-step="-1" aria-label="Tuần sau" ${materialWeekIndex <= 0 ? 'disabled' : ''}><i data-lucide="chevron-right" class="w-4 h-4"></i></button></div><button type="button" class="materials-week-now" data-material-week-current>Tuần hiện tại</button></div>`;
      /* IELTS / TOEIC / AC12: ghi chú cố định dưới tiêu đề khung tuần + các hàng cố định theo kỹ năng hoặc loại đề (nhận từ trường skill, đường dẫn hoặc tên bài) */
      const WK_ROWS = {
        ielts: [['Reading', 'book-open', /reading/], ['Listening', 'headphones', /listening/], ['Writing', 'pencil-line', /writing/]],
        toeic: [['Listening', 'headphones', /listening/], ['Reading', 'book-open', /reading/]],
        ac12: [['TN THPT', 'graduation-cap', /-tn-|tn thpt/], ['ĐGNL V-ACT', 'clipboard-check', /dgnl|đgnl|v-act/], ['Ôn thi Học kì', 'notebook-pen', /-(ck|gk|hk)\d|học k[ìỳ]|hoc ki|cuối k[ìỳ]|giữa k[ìỳ]|ôn thi/]],
        gs: [['Ôn thi Học kì', 'notebook-pen', /-(ck|gk|hk)\d|học k[ìỳ]|hoc ki|cuối k[ìỳ]|giữa k[ìỳ]|ôn thi/]]
      };
      const rowsOf = a => { const t = ((a.skill || '') + ' ' + (a.page_path || '') + ' ' + (a.name || '')).toLowerCase(); const rs = WK_ROWS[prog] || [], last = rs.length - 1; /* AC12: hàng Ôn thi Học kì ưu tiên trước, vì tên bài ôn thi có thể chứa TN/ĐGNL */ if (last >= 0 && rs[last][0] === 'Ôn thi Học kì' && rs[last][2].test(t)) return last; return rs.findIndex(r => r[2].test(t)); };
      const weekNote = isLesson => !WK_ROWS[prog] || prog === 'gs' ? '' : `<p class="week-note">${isLesson ? 'Mở sau khi xong Mock test hoặc trong giờ học.' : 'Làm đủ các phần để quy đổi band.'}</p>`;
      const weekBody = (isLesson, assignments, links, emptyHtml) => {
        const linkHtml = linksBlock(links, isLesson ? 'Bài học' : 'Bài tập', isLesson ? 'presentation' : 'file-check-2');
        /* GT: một vùng Chủ đề chứa toàn bộ bài và link của tuần */
        if (prog === 'comm') return `<div class="skill-slot"><div class="asg-name has-ic skill-empty"><i data-lucide="message-circle"></i><span>Chủ đề</span></div>${assignments.length || links.length ? assignments.map(a => asgRow(a)).join('') + linkHtml : '<div class="skill-slot-empty">Chưa có bài</div>'}</div>`;
        if (!WK_ROWS[prog]) return assignments.length || links.length ? `${assignments.map(a => asgRow(a)).join('')}${linkHtml}` : emptyHtml;
        const slots = WK_ROWS[prog].map(([name, icon], i) => { const list = (name === 'Ôn thi Học kì' ? asg.filter(a => (a.kind === 'lesson') === isLesson) : assignments).filter(a => rowsOf(a) === i); /* Ôn thi Học kì: lấy mọi tuần, hiện xuyên suốt học kì */ return `<div class="skill-slot">${list.length ? list.map(a => asgRow(a, icon)).join('') : `<div class="asg-name has-ic skill-empty"><i data-lucide="${icon}"></i><span>${name}</span></div><div class="skill-slot-empty">Chưa có bài</div>`}</div>`; }).join('');
        const rest = assignments.filter(a => rowsOf(a) < 0).map(a => asgRow(a, prog === 'gs' ? undefined : true)).join('');
        /* GS: ô Ôn thi Học kì trước, dưới là vùng Bài học theo tuần (bài thường và link) */
        if (prog === 'gs') return `${slots}<div class="skill-slot"><div class="asg-name has-ic skill-empty"><i data-lucide="calendar-days"></i><span>Bài học theo tuần</span></div>${rest || linkHtml ? rest + linkHtml : '<div class="skill-slot-empty">Chưa có bài</div>'}</div>`;
        return `${slots}${rest}${linkHtml}`;
      };
      const byKind = (kind, label, icon, title, ic, empty, allWeeks = false) => {
        const isLesson = kind === 'lesson', linkKey = isLesson ? 'lessons' : 'homeworks', asgKey = isLesson ? 'lessonAsg' : 'homeworkAsg';
        let content = '';
        if (allWeeks) {
          if (!S.libOpen) S.libOpen = new Set();
          const groups = materialWeeks.map(k => {
            const row = materialMap[k]; if (!row || k === currentMaterialWeek) return '';
            const links = (row[linkKey] || []).filter(x => x && (x.url || x.title)), assignments = row[asgKey] || [];
            if (!links.length && !assignments.length) return '';
            const start = dOf(k), end = new Date(start); end.setDate(end.getDate() + 6);
            const weekNo = 1 + Math.round((new Date(start.getFullYear(), start.getMonth(), start.getDate()) - BASE_MONDAY) / (7 * 864e5));
            const lk = kind + k, isOpen = S.libOpen.has(lk);
            return `<div class="student-library-week"><h3 role="button" tabindex="0" data-lib-wk="${lk}" aria-expanded="${isOpen}"><i data-lucide="calendar-days"></i>Tuần ${pad(weekNo)} <span>${pad(start.getDate())}.${pad(start.getMonth()+1)} – ${pad(end.getDate())}.${pad(end.getMonth()+1)}.${end.getFullYear()}</span><i data-lucide="chevron-down" class="lib-chev"></i></h3><div class="space-y-2" ${isOpen ? '' : 'hidden'}>${assignments.map(a => asgRow(a, true)).join('')}${linksBlock(links, label, isLesson ? 'presentation' : 'file-check-2')}</div></div>`;
          }).filter(Boolean);
          content = groups.join('') || `<div class="text-sm text-slate-500">${empty}</div>`;
        } else {
          const row = materialMap[S.materialWeek] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] };
          const links = row[linkKey], assignments = row[asgKey], hasContent = assignments.length || links.some(x => x && (x.url || x.title));
          content = hasContent ? `${assignments.map(asgRow).join('')}${linksBlock(links, label, isLesson ? 'presentation' : 'file-check-2')}` : `<div class="text-sm text-slate-500">${empty}</div>`;
        }
        if (allWeeks) {
          const thisWeekRow = materialMap[currentMaterialWeek] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] };
          const thisWeekLinks = (thisWeekRow[linkKey] || []).filter(x => x && (x.url || x.title)), thisWeekAssignments = thisWeekRow[asgKey] || [];
          const thisWeekContent = weekBody(isLesson, thisWeekAssignments, thisWeekLinks, `<p class="student-week-preview-empty">Tuần này chưa có ${isLesson ? 'bài học' : 'bài tập'}.</p>`);
          return `<div class="student-library-page"><section class="card student-week-preview"><div class="student-week-preview-head"><h2><i data-lucide="${icon}"></i>${isLesson ? 'Bài học' : 'Bài tập'} tuần này</h2><span>${weekOption(currentMaterialWeek)}</span></div>${weekNote(isLesson)}<div class="student-week-preview-list">${thisWeekContent}</div></section><section class="card ${ic} student-library-card" id="${isLesson ? 'student-lessons' : 'student-homework'}"><h2><i data-lucide="${icon}"></i>Kho ${isLesson ? 'bài học' : 'bài tập'}</h2><div class="student-library-list">${content}</div></section></div>`;
        }
        return `<section class="card ${ic}" id="${isLesson ? 'student-lessons' : 'student-homework'}"><h2><i data-lucide="${icon}"></i>${title}</h2><div class="student-library-list">${content}</div></section>`;
      };
      const hwHtml = byKind('homework', 'Bài tập', 'pencil-line', 'Kho bài tập', 'g-asg', 'Chưa có bài tập về nhà.', true);
      const matHtml = byKind('lesson', 'Bài học', 'book-open', 'Kho bài học', 'g-mat', 'Chưa có bài học trên lớp.', true);
      const weekOnlyPreview = (kind, label, icon, ic) => {
        const isLesson = kind === 'lesson', row = materialMap[currentMaterialWeek] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] };
        const links = (row[isLesson ? 'lessons' : 'homeworks'] || []).filter(x => x && (x.url || x.title)), assignments = row[isLesson ? 'lessonAsg' : 'homeworkAsg'] || [];
        const start = dOf(currentMaterialWeek), end = new Date(start); end.setDate(end.getDate() + 6);
        const weekNo = 1 + Math.round((new Date(start.getFullYear(), start.getMonth(), start.getDate()) - BASE_MONDAY) / (7 * 864e5));
        const body = weekBody(isLesson, assignments, links, `<div class="text-sm text-slate-500">Tuần này chưa có ${isLesson ? 'bài học' : 'bài tập'}.</div>`);
        return `<section class="card ${ic} student-week-only"><div class="student-week-only-head"><h2><i data-lucide="${icon}"></i>${isLesson ? 'Bài học' : 'Bài tập'} tuần này</h2><div class="student-week-only-date"><b>Tuần ${pad(weekNo)}</b><span>${pad(start.getDate())}.${pad(start.getMonth()+1)} – ${pad(end.getDate())}.${pad(end.getMonth()+1)}.${end.getFullYear()}</span></div></div>${weekNote(isLesson)}<div class="student-week-only-body">${body}</div></section>`;
      };
      const matWeekHtml = weekOnlyPreview('lesson', 'Bài học', 'book-open', 'g-mat');
      const hwWeekHtml = weekOnlyPreview('homework', 'Bài tập', 'pencil-line', 'g-asg');


      /* Lịch sử buổi học: thu gọn mặc định, buổi mới nhất trước, không có buổi tương lai */
      const HF = { done: x => x.status === 'done' || x.status === 'makeup', present: x => x.attendance === 'present' || x.attendance === 'late', absent: x => x.attendance === 'absent' }, pastF = HF[S.histF] ? past.filter(HF[S.histF]) : past;
      const historyRows = pastF.slice(0, S.historyLimit).map(s => { const st = STATUS[s.status] || STATUS.planned;
        return `<div class="hrow student-history-row" data-sid="${s.id || ''}" data-att="${s.attendance || ''}">${dayCols(s.date)}<span class="text-xs font-semibold text-sky-700">${tmr(s)}</span><span class="hr-tags"><span class="tag ${st[1]}">${st[0]}</span>${attTag(s)}</span></div>`; }).join('');
      const histHtml = `<section class="card g-hist" id="student-history"><h2><i data-lucide="history"></i>Lịch sử buổi học</h2><p class="text-sm text-slate-600" style="margin:0 0 10px">Tháng ${todayKey.slice(5, 7)}: <b>${done.filter(x => x.date.slice(0, 7) === todayKey.slice(0, 7)).length}${monthTotal ? '/' + monthTotal : ''}</b> buổi đã học</p><div class="att-strip"><button type="button" data-hist-f="done" aria-pressed="${S.histF === 'done'}"><b>${done.length}</b><span>Hoàn thành</span></button><button type="button" data-hist-f="present" aria-pressed="${S.histF === 'present'}"><b class="pos">${attP}</b><span>Có mặt</span></button><button type="button" data-hist-f="absent" aria-pressed="${S.histF === 'absent'}"><b class="${attA ? 'neg' : ''}">${attA}</b><span>Vắng</span></button><div><b>${attRate !== null ? attRate + '%' : '–'}</b><span>Chuyên cần</span></div></div><div class="student-history-list">${historyRows ? '<div class="hrow student-history-row hr-head" aria-hidden="true"><strong class="c-day">Thứ</strong><strong class="c-date">Ngày</strong><span>Giờ học</span><span class="hr-tags"><span class="tag">Buổi học</span><span class="tag att-tag"><i class="hh-ic"></i><span>Điểm danh</span></span></span></div>' : ''}${historyRows || '<div class="text-sm text-slate-500">Chưa có buổi học nào.</div>'}</div>${pastF.length > S.historyLimit ? `<div class="student-history-more"><button type="button" data-history-more>Xem thêm ${Math.min(10, pastF.length - S.historyLimit)} buổi</button></div>` : ''}</section>`;

      const tuitionHtml = `<section class="card g-tuition" id="student-tuition" data-m="${selMonth}"><div class="tuition-head"><h2 class="font-bold flex items-center gap-2"><i data-lucide="wallet"></i>Học phí tháng ${selMonth.slice(5, 7)}/${selMonth.slice(0, 4)}</h2><span id="tuition-tag"></span></div><div class="text-sm text-slate-500 mt-2" id="tuition-status-text">Đang tải tình trạng…</div></section>`;
      const tuitionHistoryContent = () => S.tuitionHistory === null
        ? '<div class="text-sm text-slate-500">Đang tải lịch sử học phí…</div>'
        : S.tuitionHistory.length
          ? `<div class="tuition-history-list">${S.tuitionHistory.slice().reverse().map(row => { const monthDate = new Date(Number(row.month.slice(0,4)), Number(row.month.slice(5,7))-1, 1); const monthLabel = 'Tháng ' + (monthDate.getMonth() + 1) + '/' + monthDate.getFullYear(); const paidDate = row.paid_on ? new Date(row.paid_on + 'T00:00:00').toLocaleDateString('vi-VN') : ''; const paid = row.status === 'Đã đóng'; return `<div class="tuition-history-row"><div><b>${esc(monthLabel)}</b>${paidDate ? `<span>Ngày đóng ${esc(paidDate)}</span>` : ''}</div>${row.fee != null ? `<span class="th-amt"><small>Học phí</small>${Number(row.fee).toLocaleString('vi-VN')}đ</span><span class="th-amt"><small>Đã đóng</small>${Number(row.paid || 0).toLocaleString('vi-VN')}đ</span><span class="th-amt ${row.paid < row.fee ? 'neg' : 'pos'}"><small>Còn lại</small>${Math.max(row.fee - row.paid, 0).toLocaleString('vi-VN')}đ</span>` : '<span></span><span></span><span></span>'}<span class="tag ${tuiTone(row.status)}">${esc(row.status || 'Chưa có thông tin')}</span></div>`; }).join('')}</div>`
          : '<div class="text-sm text-slate-500">Chưa có lịch sử đóng học phí.</div>';
      const tuitionHistoryHtml = `<section class="card g-tuition-history"><h2><i data-lucide="wallet"></i>Lịch sử đóng học phí</h2><p class="text-xs text-slate-500 mb-3">Theo dõi trạng thái và ngày đóng theo từng tháng.</p><div id="tuition-history-list">${tuitionHistoryContent()}</div></section>`;
      const views = {
        overview: `<div class="student-week-materials"><div class="student-materials${libBox ? ' has-lib' : ''}">${libBox ? libBox.card : matWeekHtml + hwWeekHtml}${KD_TABS[prog] ? `<section class="card g-kind" id="kind-box" data-prog="${prog}" hidden></section>` : ''}</div></div>`,
        library: libBox ? libBox.page + `<details class="lb-old"><summary>Bài theo tuần (cũ)</summary>${matHtml}${hwHtml}</details>` : '',
        lessons: matHtml,
        homework: hwHtml,
        vocab: '<section class="card g-vocab"><div id="vocab-root"></div></section>',
        calendar: schedHtml,
        tuition: tuitionHistoryHtml,
        history: histHtml
      };
      const view = views[S.view] ? S.view : 'overview';
      const viewTitle = { overview:'<span class="t-desk">Hello, ' + esc(titleCaseName(d.student_name)) + '!</span><span class="t-mob">Tổng quan</span>', library:'Học liệu', lessons:'Bài học', homework:'Bài tập về nhà', vocab:'Sổ từ vựng', calendar:'Lịch học', tuition:'Học phí', history:'Lịch sử học tập' }[view] || 'Tổng quan';
      const navItem = (key, label, icon) => `<button type="button" class="${view === key ? 'active' : ''}" data-student-view="${key}" ${view === key ? 'aria-current="page"' : ''}>${icon ? `<i data-lucide="${icon}"></i>` : ''}<span>${label}</span></button>`;
      const isOverview = view === 'overview';
      const railHtml = `${profileHtml}${weekSchedHtml}${heroHtml}${tuitionHtml}${infoHtml}`;
      /* Vẽ lại #app sẽ xoá các nút đang nằm trong thanh trên: giữ lại để gắn vào thanh mới */
      const barBtns = S.barBtns || (S.barBtns = {}); ['btn-home','btn-mode','btn-theme'].forEach(id => { barBtns[id] = $(id) || barBtns[id]; });
      const demoBar = isAll ? `<div class="demo-prog" role="tablist" aria-label="Xem thử theo chương trình"><span>Xem thử:</span>${window.GBLibPrograms.DEFAULT_PROGRAMS.filter(x => !/^(TN|DGNL)$/.test(x.code)).map(x => { const k = x.code, on = k === libPc || libPc === k + 'X' || (k === 'GS12' && prog === 'ac12'); /* GS12 gồm cả TN THPT và V-ACT: chọn trong khung kho */ return `<button type="button" role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-lib-prog="${k}">${k.replace(/^GS(\d+)$/, (m, n) => 'AC' + String(n).padStart(2, '0'))}</button>`; }).join('')}</div>` : ''; /* mã 0001: máy tính nằm trên thanh đầu trang, điện thoại là hàng riêng dưới menu (.m-demo) */
      $('app').innerHTML = `<div class="student-shell ${isOverview ? '' : 'student-shell-inner-tabs'}"><div class="student-welcome"><div class="student-welcome-left"><a class="logo-home" href="#" data-student-home aria-label="Về trang tổng quan"><img class="student-welcome-logo" src="logo-wordmark.png" alt="gblearninghub"></a><span class="student-welcome-brand-divider" aria-hidden="true"></span></div><div class="student-welcome-title"><h1>${viewTitle}</h1>${demoBar}<p>Khu vực học tập của bạn</p></div><div class="student-welcome-right"><div class="student-welcome-actions">${isOverview ? overviewWeekToolbar : ''}</div><div class="student-welcome-tools"></div></div></div><aside class="student-sidebar" aria-label="Điều hướng học viên"><div class="student-brand"><a class="logo-home" href="#" data-student-home aria-label="Về trang tổng quan"><img src="logo-wordmark.png" alt="gblearninghub"></a></div><nav class="student-nav">${navItem('overview','Tổng quan','layout-dashboard')}${libBox ? navItem('library','Học liệu','library') : navItem('lessons','Bài học','book-open') + navItem('homework','Bài tập','pencil-line')}${navItem('vocab','<span class="t-desk">Sổ từ vựng</span><span class="t-mob">Từ vựng</span>','notebook-pen')}${navItem('calendar','Lịch học','calendar-days')}${navItem('tuition','Học phí','wallet')}${navItem('history','Lịch sử','history')}</nav></aside><div class="student-workspace ${isOverview ? 'student-workspace-overview' : ''}"><div class="m-stick">${demoBar && `<div class="m-demo">${demoBar}</div>`}${miniProfile.replace(/<\/div>$/, (isOverview ? `<div class="m-week">${overviewWeekToolbar}</div>` : '') + '</div>')}</div><section class="student-main ${isOverview ? 'student-overview-view' : ''}" aria-label="Nội dung học tập"><div class="student-main-content ${isOverview ? 'student-overview-content' : ''} ${view === 'lessons' || view === 'homework' ? 'student-library-content' : ''}">${isOverview ? `<div class="student-overview-top">${profileHtml}${infoHtml}${heroHtml}</div><div class="student-overview-highlight">${weekSchedHtml}${tuitionHtml}</div>` : ''}<div class="student-main-section ${view === 'lessons' || view === 'homework' ? 'student-library-view' : ''}">${views[view]}</div></div></section>${isOverview ? '' : `<aside class="student-rail" aria-label="Hồ sơ và thông tin học tập">${railHtml}</aside>`}</div></div>`; icons(); drawKinds();
      midStrip();
      const tools = document.querySelector('.student-welcome-tools');
      if (tools) ['btn-home','btn-mode','btn-theme'].forEach(id => { const el = barBtns[id]; if (el) tools.appendChild(el); });
      { const th = $('btn-theme'); if (th) th.hidden = false; }
      const curMonth = selMonth, vnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
      const amtLines = (old, fee, paidNow, rest, date) => {
        if (!(Number(fee) > 0 || Number(old) > 0)) return '';
        const compact = !!document.querySelector('.student-rail #student-tuition');
        if (compact) { const owe = Number(rest) > 0; return `<div class="tuition-amts compact"><b class="${owe ? 'neg' : 'pos'}">${vnd(owe ? rest : paidNow)}</b>${!owe && date ? `<span class="ta-date">${esc(date)}</span>` : ''}</div>`; }
        const pct = Number(fee) > 0 ? Math.min(100, Math.round(Number(paidNow) / Number(fee) * 100)) : 0;
        return `<div class="tuition-amts"><span>Tháng cũ</span><b class="${Number(old) > 0 ? 'neg' : ''}">${vnd(old)}</b><span>Tháng này</span><b>${vnd(fee)}</b><span>Đã đóng</span><b class="${Number(paidNow) > 0 ? 'pos' : ''}">${vnd(paidNow)}</b><span>Còn lại</span><b class="${Number(rest) > 0 ? 'neg' : 'pos'}">${vnd(rest)}</b></div><div class="tuition-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>${date ? `<div class="tuition-bar-cap"><span>Ngày đóng: ${esc(date)}</span></div>` : ''}`;
      };
      const firstM = sess.map(x => String(x.date || '').slice(0,7)).filter(m => /^\d{4}-\d{2}$/.test(m) && m <= curMonth).sort()[0] || curMonth, monthsAll = [];
      for (let c = new Date(Number(firstM.slice(0,4)), Number(firstM.slice(5,7)) - 1, 1), e = new Date(Number(curMonth.slice(0,4)), Number(curMonth.slice(5,7)) - 1, 1); c <= e && monthsAll.length < 36; c.setMonth(c.getMonth() + 1)) monthsAll.push(`${c.getFullYear()}-${pad(c.getMonth()+1)}`);
      Promise.all([S.c.rpc('student_tuition_status', { p_student_code: S.code, p_month: curMonth }), Promise.all(monthsAll.map(m => S.c.rpc('student_tuition_amounts', { p_student_code: S.code, p_month: m }).then(x => ({ m, row: Array.isArray(x.data) ? x.data[0] : x.data, err: x.error }))))]).then(([r, ams]) => {
        const el = $('tuition-status-text'); if (!el || S.data !== d || ($('student-tuition') || {}).dataset?.m !== curMonth) return;
        const row = Array.isArray(r.data) ? r.data[0] : r.data;
        if (r.error || !row) { el.textContent = 'Chưa có thông tin học phí tháng này.'; popTuition({ code: S.code, none: true }); return; }
        const date = row.paid_on ? new Date(row.paid_on + 'T00:00:00').toLocaleDateString('vi-VN') : '';
        const good = row.status === 'Đã đóng';
        const money = ams.filter(x => x.row && !x.err), cur = money.find(x => x.m === curMonth), old = money.filter(x => x.m < curMonth).reduce((a, x) => a + Math.max(Number(x.row.fee) - Number(x.row.paid), 0), 0);
        const fee = cur ? Number(cur.row.fee) : 0, rest = old + (cur ? Math.max(fee - Number(cur.row.paid), 0) : 0);
        const tg = $('tuition-tag'); if (tg) tg.innerHTML = `<span class="tag ${tuiTone(row.status)}">${esc(row.status || 'Chưa có thông tin')}</span>`;
        const paidNow = cur ? Number(cur.row.paid) : 0;
        popTuition({ code: S.code, month: curMonth, status: row.status, date, old, rest });
        el.innerHTML = money.length ? amtLines(old, fee, paidNow, rest, date) : (good && date ? (document.querySelector('.student-rail #student-tuition') ? `<div class="tuition-amts compact"><span class="ta-date" style="grid-row:1">${esc(date)}</span></div>` : `<div class="tuition-bar-cap"><span>Ngày đóng: ${esc(date)}</span></div>`) : '');
      }).catch(() => { const el = $('tuition-status-text'); if (el) el.textContent = 'Chưa có thông tin học phí tháng này.'; if (S.data === d) popTuition({ code: S.code, none: true }); });
      if (S.view === 'vocab' && window.GBVocabTab) GBVocabTab.mount($('vocab-root'), { c: S.c, code: S.code });
      if (S.view === 'tuition' && S.tuitionHistory === null && !S.tuitionHistoryLoading) {
        const codeAtRequest = S.code, currentMonth = `${now.getFullYear()}-${pad(now.getMonth()+1)}`;
        const firstMonth = sess.map(s => String(s.date || '').slice(0,7)).filter(m => /^\d{4}-\d{2}$/.test(m) && m <= currentMonth).sort()[0] || currentMonth;
        const [startY, startM] = firstMonth.split('-').map(Number), tuitionMonths = [];
        for (let cursor = new Date(startY, startM - 1, 1), end = new Date(now.getFullYear(), now.getMonth(), 1); cursor <= end && tuitionMonths.length < 36; cursor.setMonth(cursor.getMonth() + 1)) tuitionMonths.push(`${cursor.getFullYear()}-${pad(cursor.getMonth()+1)}`);
        S.tuitionHistoryLoading = true;
        Promise.all(tuitionMonths.map(async month => {
          const [result, ra] = await Promise.all([S.c.rpc('student_tuition_status', { p_student_code: codeAtRequest, p_month: month }), S.c.rpc('student_tuition_amounts', { p_student_code: codeAtRequest, p_month: month })]);
          const row = Array.isArray(result.data) ? result.data[0] : result.data, am = Array.isArray(ra.data) ? ra.data[0] : ra.data;
          return result.error || !row ? null : { month, status: row.status || 'Chưa có thông tin', paid_on: row.paid_on || '', fee: am && !ra.error ? Number(am.fee) : null, paid: am && !ra.error ? Number(am.paid) : null };
        })).then(rows => {
          if (S.code !== codeAtRequest || S.data !== d) return;
          S.tuitionHistory = rows.filter(Boolean); S.tuitionHistoryLoading = false;
          const list = $('tuition-history-list'); if (list) list.innerHTML = tuitionHistoryContent();
        }).catch(() => {
          if (S.code !== codeAtRequest || S.data !== d) return;
          S.tuitionHistory = []; S.tuitionHistoryLoading = false;
          const list = $('tuition-history-list'); if (list) list.innerHTML = tuitionHistoryContent();
        });
      }
      (LMS.isTeacherNow ? LMS.isTeacherNow() : Promise.resolve(false)).then(ok => { const b = $('btn-class'); if (ok && b && S.data === d) { b.href = 'class.html?class=' + encodeURIComponent(cls.code); b.classList.remove('hidden'); const bh = $('btn-home'); if (bh) { bh.classList.remove('hidden'); bh.href = 'index.html#overview'; } document.querySelectorAll('a.logo-home[data-student-home]').forEach(l => { l.href = 'index.html#overview'; l.removeAttribute('data-student-home'); l.setAttribute('aria-label', 'Về trang tổng quan'); }); } });
    }

    /* ---------- Dạng bài cần luyện: tỉ lệ đúng 14 ngày qua của từng dạng, so với 6 tuần trước đó; chỉ bài của chính em ---------- */
    const KD_TABS = GBKinds.TABS, KD_CR = GBKinds.CR;
    async function loadKinds(code) {
      if (!KD_TABS[(S.data || {}).program] && code !== '0001') return;
      try {
        const r = await S.c.rpc('student_skills', { p_student_code: code }); if (r.error) throw r.error;
        if (!S.grades || S.gCode !== code) { const g = await S.c.rpc('student_grades', { p_student_code: code }); if (S.code !== code) return; S.grades = g.error ? [] : (g.data || []); S.gCode = code; }
        /* Mock và Practice cùng bài: có Mock thì chỉ lấy Mock, như bảng điểm của giáo viên */
        const papers = {}, from = Date.now() - 14 * 864e5, tabs = {}; let last = '';
        (r.data || []).forEach(x => {
          const path = LMS.paperPath(x.path), nm = String(x.name || '').split('·').map(y => y.trim()), key = path.replace(/-(mock|practice)(?=\.html$)/, '');
          const c = papers[key] = papers[key] || { path, t: (nm[1] || nm[0]).replace(/^ĐGNL/, 'V-ACT'), mock: [], prac: [] }; (x.kind === 'lesson' ? c.prac : c.mock).push(x);
        });
        const list = Object.values(papers), kd = await Promise.all(list.map(c => GBKinds.of(c, true).catch(() => null)));
        if (S.code !== code) return;
        list.forEach((c, i) => {
          const f = kd[i]; if (!f) return;
          (c.mock.length ? c.mock : c.prac).forEach(x => String(x.q || '').split(',').forEach((y, _, all) => {
            const [q, v] = y.split(':').map(Number), k = f(q); if (!k || (k.sk === 'GS' && all.every(z => /:2$/.test(z)))) return; /* đề Global Success nộp trắng cả bài thì không tính */
            const tab = GBKinds.tabOf(k, c.t), m = tabs[tab] = tabs[tab] || {};
            const d = m[k.t] = m[k.t] || { t: k.t, n: 0, ok: 0, no: 0, n0: 0, ok0: 0, p: {} };
            if (new Date(x.at) < from) { d.n0++; if (v === 1) d.ok0++; return; }
            d.n++; if (v === 1) d.ok++; if (v === 2) d.no++;
            const z = d.p[c.t] = d.p[c.t] || { t: c.t, code: x.code, at: x.at, n: 0, ok: 0 }; z.n++; if (v === 1) z.ok++;
          }));
        });
        const out = {};
        Object.keys(tabs).forEach(t => {
          const l = Object.values(tabs[t]).filter(d => d.n).map(d => ({ ...d, v: Math.round(100 * d.ok / d.n), o: d.n0 ? Math.round(100 * d.ok0 / d.n0) : null, p: Object.values(d.p).sort((x, y) => y.at.localeCompare(x.at)) })).sort((x, y) => x.v - y.v || y.n - x.n);
          if (l.length) { out[t] = l; const at = l.map(d => d.p[0].at).sort().pop(); if (at > last) { last = at; S.kdTab = t; } }
        });
        /* Writing, Speaking: band từng tiêu chí của bài chấm mới nhất, so với bài chấm trước */
        ['Writing', 'Speaking'].forEach(t => {
          const g = S.grades.filter(x => x.skill === t.toLowerCase() && (x.criteria || x.band != null)).sort((x, y) => String(y.graded_at).localeCompare(String(x.graded_at))); if (!g.length) return;
          const b = (x, k) => x && (k ? (x.criteria || {})[k] : x.band) != null ? Number(k ? x.criteria[k] : x.band) : null, cr = KD_CR[t].filter(([k]) => b(g[0], k) != null);
          const l = (cr.length ? cr : [['', 'Band chung']]).map(([k, n]) => ({ t: n, band: b(g[0], k), o: b(g[1], k), src: cleanName(g[0].name) || 'Chấm ngày ' + new Date(g[0].graded_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) })).filter(x => x.band != null).sort((x, y) => x.band - y.band); if (l.length) out[t] = l;
        });
        S.kd = out; if (!out[S.kdTab]) S.kdTab = Object.keys(out)[0] || ''; S.kdOpen = ''; drawKinds();
      } catch (e) { /* không lấy được thì ẩn khung, các phần khác vẫn chạy */ }
    }
    /* đưa Unit, Đề đang xem vào giữa dãy; gọi lại khi khung Dạng bài hiện ra vì dãy hẹp đi */
    function midStrip() { const sp = document.querySelector('.lp-strip'), cu = sp && sp.querySelector('.lp-chip.cur'); if (cu) sp.scrollLeft += cu.getBoundingClientRect().left - sp.getBoundingClientRect().left - (sp.clientWidth - cu.offsetWidth) / 2; }
    function drawKinds() {
      const box = $('kind-box'); if (!box) return;
      const tabs = KD_TABS[box.dataset.prog] || [], kd = S.kd || {}, was = box.hidden; box.hidden = !tabs.some(t => kd[t]); if (box.hidden) return; if (was) midStrip();
      const cur = tabs.includes(S.kdTab) ? S.kdTab : tabs.find(t => kd[t]), l = kd[cur] || [], isBand = l.some(d => d.band != null), asg = (S.data && S.data.assignments) || [];
      const row = d => {
        const w = isBand ? d.band / 9 * 100 : d.v, o = d.o == null ? null : isBand ? d.o / 9 * 100 : d.o, k = d.o == null ? null : isBand ? d.band - d.o : d.v - d.o, u = isBand ? '' : '%', open = S.kdOpen === cur + '|' + d.t, tag = isBand ? 'div' : 'button';
        return `<div class="kd${!isBand && d.v < 50 ? ' low' : ''}"><${tag} class="kd-b"${isBand ? '' : ` type="button" data-kd="${esc(cur + '|' + d.t)}" aria-expanded="${open}"`}><b>${esc(d.t)}</b><b>${isBand ? d.band.toFixed(1) : d.v + '%'}</b><span class="kd-t" aria-hidden="true"><i class="kd-f" style="width:${w}%"></i>${o == null ? '' : `<i class="kd-o" style="left:${o}%"></i>`}<i class="kd-k" style="left:clamp(9px,${w}%,calc(100% - 9px))"></i></span><small>${isBand ? esc(d.src) : `Đúng ${d.ok}/${d.n} câu${d.no ? ', bỏ trống ' + d.no : ''}`}</small><small>${k == null ? '' : k > 0 ? `Tăng ${k}${u}` : k < 0 ? `Giảm ${-k}${u}` : 'Không đổi'}</small></${tag}>${open ? `<div class="kd-q">${d.p.map(z => {
          const a = asg.find(x => x.code === z.code), href = a && a.page_path && a.is_open !== false ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : '';
          return `<div><span><b>${esc(z.t)}</b><small>Đúng ${z.ok}/${z.n} câu</small></span>${!a ? '' : a.kind === 'homework' ? `<button type="button" class="lp-btn" data-res="${esc(a.code)}">Xem lại</button>` : href ? `<a class="lp-btn" href="${esc(href)}">Mở bài</a>` : ''}</div>`; }).join('')}</div>` : ''}</div>`;
      };
      /* liệt kê đủ mọi dạng của phần đang xem (Bảo chốt 24/12/2026); dạng chưa có số thì nằm dưới cùng, thanh trống */
      const none = (GBKinds.LIST[cur] || []).filter(t => !l.some(d => d.t === t || d.t === 'Band chung')), mark = /^(Writing|Speaking)$/.test(cur);
      const all = l.map(row).concat(none.map(t => `<div class="kd is-0"><div class="kd-b"><b>${esc(t)}</b><b></b><span class="kd-t" aria-hidden="true"></span><small>${mark ? 'Chưa có bài được chấm' : 'Chưa có bài trong 14 ngày qua'}</small><small></small></div></div>`));
      const h = Math.ceil(all.length / 2), old = l.some(d => d.o != null);
      const sc = box.querySelector('.kd-g'), top = sc && box.dataset.cur === cur ? sc.scrollTop : 0; box.dataset.cur = cur; /* mở một dạng thì danh sách không nhảy về đầu */
      box.innerHTML = `<div class="kd-h${tabs.length < 2 ? '' : ' has-tabs'}"><h2><i data-lucide="target"></i>Dạng bài cần luyện</h2>${l.length ? `<span class="kd-l">${isBand ? 'Bài mới nhất' : '02 tuần gần nhất'}${old ? `<i></i>${isBand ? 'Bài trước' : 'Trước đó'}` : ''}</span>` : ''}
        ${tabs.length < 2 ? '' : `<div class="lp-progs kd-tabs" role="tablist" aria-label="Chọn phần">${tabs.map(t => `<button type="button" role="tab" aria-selected="${t === cur}" class="${t === cur ? 'on' : ''}" data-kd-tab="${esc(t)}">${t === 'Global Success' ? '<span class="t-desk">Global Success</span><span class="t-mob">GS</span>' : esc(t)}</button>`).join('')}</div>`}</div>
        <div class="kd-g"><div>${all.slice(0, h).join('')}</div><div>${all.slice(h).join('')}</div></div>`;
      icons(); if (top) box.querySelector('.kd-g').scrollTop = top;
    }

    /* ---------- Làm bài ---------- */
    const letterOf = (opt, i) => { const m = /^\s*([A-Za-z])[.)]\s*/.exec(opt); return m ? m[1].toUpperCase() : String.fromCharCode(65 + i); };
    const textOf = opt => String(opt).replace(/^\s*[A-Za-z][.)]\s*/, '');

    function renderAssignment() {
      restoreHeaderActions();
      const a = S.a; $('btn-class').classList.add('hidden'); $('btn-home').classList.add('hidden'); $('btn-back').classList.remove('hidden'); $('btn-back').href = '#' + encodeURIComponent(S.code);
      $('hello').textContent = a.name; $('hello-sub').textContent = a.student_name; document.title = 'Student Portal - ' + a.student_name;
      const qs = a.questions || [];
      $('app').innerHTML = `<div class="narrow"><section class="card"><div class="text-xs text-slate-500 mb-1">${qs.length} câu${a.due_at ? ' · Hạn ' + new Date(a.due_at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : ''}. Điểm chỉ tính lần làm đầu tiên; nộp muộn vẫn được nhận nhưng có đánh dấu.</div>
        <div id="qs">${qs.map((q, i) => `<div class="qbox" data-q="${esc(q.id)}"><div class="text-sm font-bold text-slate-800 mb-2" style="overflow-wrap:anywhere">Câu ${i + 1}. ${esc(q.text)}</div>
          ${q.type === 'mcq' && Array.isArray(q.options) ? `<div class="space-y-2">${q.options.map((o, j) => `<button type="button" class="opt" data-o="${letterOf(o, j)}" aria-pressed="false"><strong>${letterOf(o, j)}.</strong><span>${esc(textOf(o))}</span></button>`).join('')}</div>`
            : `<input type="text" class="field w-full" data-fill autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Câu trả lời câu ${i + 1}">`}
          <div class="fb text-sm mt-2 hidden"></div></div>`).join('')}</div>
        <div class="flex flex-wrap items-center gap-3 mt-4"><button type="button" id="btn-submit" class="btn-primary"><i data-lucide="send" class="w-4 h-4"></i><span>Nộp bài</span></button><span id="sub-msg" class="text-sm text-rose-700" role="alert"></span></div>
        <div id="result" class="mt-4 hidden"></div></section></div>`;
      S.answers = {}; S.t0 = Date.now(); icons();
    }

    async function submit() {
      if (S.busy) return;
      const qs = S.a.questions || [], empty = qs.filter(q => !(S.answers[q.id] || '').trim()).length;
      if (empty && !(await LMS.confirm('Còn ' + empty + ' câu chưa trả lời. Vẫn nộp bài?', { ok: 'Vẫn nộp' }))) return;
      S.busy = true; $('btn-submit').disabled = true; $('sub-msg').textContent = '';
      const r = await S.c.rpc('submit_assignment', { p_student_code: S.code, p_assignment_code: S.a.code, p_answers: S.answers, p_duration_seconds: Math.round((Date.now() - S.t0) / 1000) });
      S.busy = false;
      if (r.error) { $('btn-submit').disabled = false; $('sub-msg').textContent = errText(r.error); return; }
      showResult(r.data);
    }

    function showResult(res) {
      const by = {}; (res.items || []).forEach(it => { by[it.id] = it; });
      document.querySelectorAll('#qs .qbox').forEach(box => {
        const it = by[box.dataset.q], fb = box.querySelector('.fb'); if (!it) return;
        box.querySelectorAll('.opt').forEach(b => { b.disabled = true; const l = b.dataset.o, ans = [].concat(it.answer).map(x => String(x).toUpperCase());
          if (ans.includes(l)) b.classList.add('good'); else if (b.getAttribute('aria-pressed') === 'true') b.classList.add('bad'); });
        const inp = box.querySelector('[data-fill]'); if (inp) inp.disabled = true;
        const ans = [].concat(it.answer).join(' / ');
        fb.className = 'fb text-sm mt-2 ' + (it.correct ? 'text-emerald-700' : 'text-rose-700');
        fb.innerHTML = (it.correct ? '<strong>Đúng.</strong> ' : '<strong>Chưa đúng.</strong> Đáp án: ' + esc(ans) + '. ') + (it.explanation ? `<span class="text-slate-600">${esc(it.explanation)}</span>` : '');
      });
      $('btn-submit').classList.add('hidden');
      const rs = $('result'); rs.classList.remove('hidden');
      rs.innerHTML = `<div class="stat-tile" style="background:var(--t-tint)"><div class="stat-n">${res.score}/${res.total}</div>
        <div class="stat-l">${res.counts_for_score ? 'Lần làm đầu tiên: điểm này được ghi nhận.' : 'Lần làm lại: điểm không thay đổi, bạn vẫn xem được đáp án.'}${res.is_late ? ' Nộp muộn.' : ''}</div></div>
        <a class="btn-soft mt-3" href="#${encodeURIComponent(S.code)}" style="text-decoration:none">Về trang chính</a>`;
      rs.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    /* Mỗi lần mở trang (tải lại trang mới hiện lại): cửa sổ Thông báo gồm lịch học 7 ngày tới, bài tập chưa làm, học phí tháng này */
    function popTuition(t) { if (t) S.popTui = t; const el = $('rp-tui'); if (el) el.innerHTML = popTuitionHtml(); }
    function popTuitionHtml() {
      const t = S.popTui && S.popTui.code === S.code ? S.popTui : null, vnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
      if (!t) return '<p class="rp-none">Đang tải học phí...</p>';
      if (t.none) return '<p class="rp-none">Chưa có thông tin học phí tháng này.</p>';
      const owe = Number(t.rest) > 0, main = owe ? `Còn lại <b>${vnd(t.rest)}</b>` : t.date ? 'Ngày đóng: ' + esc(t.date) : 'Chưa có mức học phí', old = owe && Number(t.old) > 0 ? `<small>Gồm tháng cũ ${vnd(t.old)}</small>` : '';
      return `<button type="button" class="rp-row rp-tuirow" data-rp-tui><span class="rp-n">${main}</span><span class="tag ${tuiTone(t.status)}">${esc(t.status || 'Chưa có thông tin')}</span><span class="rp-go">›</span>${old}</button>`;
    }
    function popSchedHtml(d, now) {
      const today = ymd(now), hmNow = pad(now.getHours()) + ':' + pad(now.getMinutes()), lim = new Date(now); lim.setDate(lim.getDate() + 7);
      const up = (d.sessions || []).filter(x => x.status !== 'done' && (x.date > today || (x.date === today && x.end > hmNow)));
      let list = up.filter(x => x.date <= ymd(lim)); if (!list.some(x => x.status === 'planned' || x.status === 'makeup')) { const n = up.find(x => x.status === 'planned' || x.status === 'makeup'); if (n) list = list.concat(n); }
      if (!list.length) return '<p class="rp-none">Chưa có lịch học sắp tới.</p>';
      return list.slice(0, 4).map(x => { const off = x.status === 'cancel' || x.status === 'cancel_free' || x.status === 'holiday', st = STATUS[x.status] || STATUS.planned;
        const tag = x.status === 'planned' ? `<span class="rp-t">${x.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>` : `<span class="tag ${st[1]}">${st[0]}</span>`;
        return `<div class="rp-row rp-srow${off ? ' off' : ''}"><span class="rp-n rp-day">${x.date === today ? '<em>Hôm nay</em>' : `<b>${DAY[dOf(x.date).getDay()]}</b>`}<i>${x.date.slice(8)}/${x.date.slice(5, 7)}</i></span><span class="rp-time"><span>${esc(x.start)}</span><span>–</span><span>${esc(x.end)}</span></span>${tag}</div>`; }).join('');
    }
    /* Bài tập đang làm dở (RPC student_drafts): có bản nháp, chưa nộp phần nào */
    function draftOf(a) { return a && a.kind === 'homework' && !a.attempts && !(a.parts_done > 0) && a.is_open !== false && a.page_path && (S.drafts || {})[a.code] || null; }
    function draftTx(a) { const x = draftOf(a); return !x ? '' : x.n ? `Đã làm ${x.n} câu` : 'Đang viết dở'; }
    function draftList(l) { return l.filter(a => { const x = draftOf(a); return x && Date.now() - new Date(x.at) < 30 * 864e5; }).sort((p, q) => String(draftOf(q).at).localeCompare(String(draftOf(p).at))); }
    function shortName(a) { return String(a.name || a.assignment_name || a.code).replace(/^[A-Z0-9]+\s*·\s*/, '').replace(/\s*·\s*(Practice|Mock) test$/i, ''); }
    /* Writing đã nộp: giáo viên chấm chưa, lấy bằng student_results của từng bài (tối đa 6 bài mới nhất) */
    async function loadWr(code, d) {
      const l = (d.assignments || []).filter(a => a.kind === 'homework' && a.attempts && /writing/i.test((a.skill || '') + (a.name || '') + (a.page_path || ''))).slice(0, code === '0001' ? 0 : 6), out = {};
      await Promise.all(l.map(async a => { try { const r = await S.c.rpc('student_results', { p_student_code: code, p_assignment_code: a.code }), w = (r.data && r.data.writing) || []; if (w.length) out[a.code] = w; } catch (_) { } }));
      return out;
    }
    const wrOf = a => (a && (S.wr || {})[a.code]) || null, wrBand = w => { const b = w.find(x => x.reviewed && x.band != null); return b ? Number(b.band) : null; };
    const wrNote = w => w.some(x => x.reviewed && (x.band != null || x.feedback)); /* có điểm hoặc nhận xét, không chỉ là Đã sửa trên lớp */
    const wrTx = w => wrBand(w) != null ? 'Band ' + wrBand(w) : wrNote(w) ? 'Có nhận xét' : w.every(x => x.reviewed) ? 'Đã sửa trên lớp' : 'Chờ chấm';
    /* Nhận xét mới: chưa mở xem trên máy này */
    const wrSig = w => w.map(x => [x.part, x.band, x.feedback].join('|')).join('/'), wrKey = () => 'gb_nx:' + S.code;
    const wrSeen = () => { try { return JSON.parse(localStorage.getItem(wrKey())) || {}; } catch (_) { return {}; } };
    const wrNew = a => { const w = wrOf(a); return !!w && wrNote(w) && wrSeen()[a.code] !== wrSig(w); };
    const wrSee = (code, w) => { if (w && w.length && wrNote(w)) try { localStorage.setItem(wrKey(), JSON.stringify({ ...wrSeen(), [code]: wrSig(w) })); } catch (_) { } };
    let todoPopShown = false;
    function revPopup(d) {
      try {
        if (todoPopShown || document.getElementById('rev-pop') || !d.class) return;
        const now = new Date();
        const isDC = a => /đề cương|first-sem-revision|-hk1-/i.test((a.name || a.assignment_name || '') + ' ' + (a.page_path || ''));
        const wk0 = mondayKey(now), list = (d.assignments || []).filter(a => a.page_path && a.is_open !== false && (S.code !== '0001' || a.prog === (S.demoProg || 'gs')) /* mã xem thử có bài của mọi lớp: chỉ lấy chương trình đang xem */ && (a.week_start ? mondayKey(dOf(a.week_start)) : wk0) === wk0 && (
          (a.kind === 'homework' && (!a.attempts || (a.parts_total > 1 && (a.parts_done || 0) < a.parts_total))) || (isDC(a) && !a.attempts && !isRead(a))));
        todoPopShown = true;
        const isDone = a => !!a.attempts && !(a.parts_total > 1 && (a.parts_done || 0) < a.parts_total);
        const dueOf = a => a.due_at ? new Date(a.due_at).getTime() : Infinity;
        list.sort((x, y) => dueOf(x) - dueOf(y) || String(x.page_path).localeCompare(String(y.page_path)));
        const nm = shortName;
        const row = (a, btn) => {
          const go = btn ? `<span class="rp-do${isDone(a) ? ' again' : ''}">${isDone(a) ? 'Làm lại' : (a.parts_done || 0) > 0 || draftOf(a) ? 'Làm tiếp' : isRead(a) ? 'Đọc bài' : a.kind === 'lesson' ? 'Học bài' : 'Làm bài'}</span>` : '<span class="rp-go">›</span>';
          const due = a.due_at ? new Date(a.due_at) : null, late = due && due < now;
          const tag = isDone(a) ? 'Đã làm' : [draftTx(a), a.parts_total > 1 && (a.parts_done || 0) > 0 ? `${a.parts_done}/${a.parts_total} phần` : '', due && !late ? `Hạn ${pad(due.getDate())}/${pad(due.getMonth() + 1)}` : ''].filter(Boolean).join(' · ');
          const key = x => LMS.paperPath(x.page_path).replace(/-(mock|practice|lesson)(?=\.html)/i, ''), pr = a.kind !== 'lesson' ? (d.assignments || []).find(x => x.kind === 'lesson' && x.page_path && key(x) === key(a)) : null;
          if (pr && !draftOf(a)) { /* đang làm dở thì mở thẳng bài đó */
            const hr = x => LMS.withStudent(new URL(x.page_path, location.href).href, S.code);
            (window.__gbMode = window.__gbMode || {})[a.code] = { n: nm(a), mock: hr(a), prac: hr(pr), mDone: mockDone(a), mPart: mockPart(a), mDraft: draftTx(a), code: a.code, pDone: !!pr.attempts };
            return `<a class="rp-row" href="#" data-rp-mode="${esc(a.code)}"><span class="rp-n">${esc(nm(a))}</span>${tag ? `<span class="rp-t${isDone(a) ? ' ok' : ''}">${esc(tag)}</span>` : ''}${go}</a>`;
          }
          return `<a class="rp-row" href="${esc(LMS.withStudent(new URL(a.page_path, location.href).href, S.code))}"><span class="rp-n">${esc(nm(a))}</span>${tag ? `<span class="rp-t${isDone(a) ? ' ok' : ''}">${esc(tag)}</span>` : ''}${go}</a>`;
        };
        /* Bài được giao trong tuần: giáo viên bấm Giao thì có week_start; bài kho tự giao để trống week_start nên chỉ nằm ở danh sách bài chưa làm */
        const pathKey = a => LMS.paperPath(a.page_path).replace(/-(mock|practice|lesson)(?=\.html)/i, '');
        const inWeek = (d.assignments || []).filter(a => a.page_path && a.is_open !== false && a.week_start && mondayKey(dOf(a.week_start)) === wk0 && (S.code !== '0001' || a.prog === (S.demoProg || 'gs')));
        const hwKeys = new Set(inWeek.filter(a => a.kind === 'homework').map(pathKey));
        const fresh = (d.assignments || []).filter(wrNew);
        const doing = draftList((d.assignments || []).filter(a => S.code !== '0001' || a.prog === (S.demoProg || 'gs'))).slice(0, 3), dk = new Set(doing.map(pathKey)); /* bài đang làm dở đứng riêng ở trên, không lặp lại bên dưới */
        const week = inWeek.filter(a => !dk.has(pathKey(a))).filter(a => a.kind === 'homework' || !hwKeys.has(pathKey(a))).sort((x, y) => isDone(x) - isDone(y) || dueOf(x) - dueOf(y) || String(x.page_path).localeCompare(String(y.page_path)));
        const shown = new Set(week.map(pathKey)), others = list.filter(a => !shown.has(pathKey(a)) && !dk.has(pathKey(a))); /* bài đã hiện ở tuần này thì không lặp lại */
        const dc = others.filter(isDC), bt = others.filter(a => !isDC(a));
        const sec = (t, arr) => arr.length ? (t ? `<div class="rp-h2">${t}</div>` : '') + arr.map(a => row(a)).join('') : '';
        const openPop = () => {
        if (document.getElementById('rev-pop')) return;
        const ov = document.createElement('div'); ov.id = 'rev-pop';
        const hiName = String(d.student_name || '').toLocaleLowerCase('vi').replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toLocaleUpperCase('vi'));
        const head = (ic, t, c) => `<h4 class="rp-h ${c}"><i data-lucide="${ic}"></i>${t}</h4>`;
        ov.innerHTML = `<div class="rp-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="rev-pop-t"><div class="rp-top"><h3 id="rev-pop-t"><i data-lucide="bell"></i><span>Hello, ${esc(hiName)}!</span></h3><button type="button" class="rp-x" data-x aria-label="Đóng"><i data-lucide="x"></i></button></div>
          <div class="rp-body"><section>${head('calendar-days', 'Lịch học', 'c-sch')}${popSchedHtml(d, new Date())}</section>
          ${fresh.length ? `<section>${head('message-circle', 'Nhận xét Writing', 'c-dft')}${fresh.map(a => `<button type="button" class="rp-row" data-res="${esc(a.code)}"><span class="rp-n">${esc(nm(a))}</span>${wrBand(wrOf(a)) != null ? `<span class="rp-t">${wrTx(wrOf(a))}</span>` : ''}<span class="rp-do">Xem</span></button>`).join('')}</section>` : ''}
          ${doing.length ? `<section>${head('clock', 'Bài đang làm dở', 'c-dft')}${doing.map(a => row(a, true)).join('')}</section>` : ''}
          <section><div class="rp-hr">${head('clipboard-list', 'Bài tập tuần này', 'c-hw')}${others.length ? `<button type="button" class="rp-cnt" data-rp-todo aria-controls="rp-todo" aria-expanded="false">${others.length} bài khác<i data-lucide="chevron-down"></i></button>` : ''}</div>${week.length ? week.map(a => row(a, true)).join('') : `<p class="rp-none">${inWeek.length ? 'Không còn bài nào khác.' : 'Tuần này chưa có bài được giao.'}</p>`}${others.length ? `<div id="rp-todo" hidden><h4 class="rp-h c-oth"><i data-lucide="list-todo"></i>Bài khác chưa làm</h4>${sec(dc.length && bt.length ? 'Đề cương' : '', dc)}${sec(dc.length && bt.length ? 'Bài về nhà' : '', bt)}</div>` : ''}</section>
          <section><div class="rp-hr">${head('wallet', 'Học phí', 'c-tui')}<span class="rp-mon">Tháng ${pad(new Date().getMonth() + 1)}/${new Date().getFullYear()}</span></div><div id="rp-tui">${popTuitionHtml()}</div></section></div></div>`;
        const esck = e => { if (e.key === 'Escape' && !document.querySelector('.mp-wrap')) shut(); }, shut = () => { document.removeEventListener('keydown', esck); ov.remove(); };
        ov.addEventListener('click', e => { const td = e.target.closest('[data-rp-todo]'); if (td) { const bx = $('rp-todo'); bx.hidden = !bx.hidden; td.setAttribute('aria-expanded', String(!bx.hidden)); if (!bx.hidden) td.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; } const mp = e.target.closest('[data-rp-mode]'); if (mp) { e.preventDefault(); modePick(window.__gbMode[mp.dataset.rpMode]); return; } if (e.target.closest('[data-rp-tui]')) { shut(); S.view = 'tuition'; renderHome(); window.scrollTo(0, 0); return; } if (e.target === ov || e.target.closest('[data-x]')) shut(); });
        document.addEventListener('keydown', esck);
        document.body.appendChild(ov); icons(); ov.querySelector('.rp-box').focus({ preventScroll: true });
        };
        openPop();
      } catch (_) {}
    }

    /* Ghi lượt vào trang (âm thầm, học viên không thấy). Giáo viên mở trang học viên thì không ghi. */
    let visitLogged = '';
    /* Link "Xem bài làm" trong tin Telegram có ?tv=1: giáo viên mở từ Telegram, cả phiên này không ghi lượt vào */
    try { if (/[?&]tv=1\b/.test(location.search)) { sessionStorage.setItem('gb_tv', '1'); const u = new URL(location.href); u.searchParams.delete('tv'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (_) { }
    function logVisit(code) {
      try { if (sessionStorage.getItem('gb_tv') === '1') return; } catch (_) { }
      if (!code || visitLogged === code) return; visitLogged = code;
      const ua = navigator.userAgent || '', touch = (navigator.maxTouchPoints || 0) > 1;
      const dev = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Điện thoại Android' : 'Máy tính bảng Android') : /Windows/.test(ua) ? 'Máy tính Windows' : /Macintosh/.test(ua) ? 'Máy Mac' : 'Thiết bị khác';
      (LMS.isTeacherNow ? LMS.isTeacherNow() : Promise.resolve(false)).then(t => { if (!t) return S.c.rpc('log_portal_visit', { p_student_code: code, p_device: dev }); }).catch(() => {});
    }

    /* ---------- Điều hướng bằng # ---------- */
    async function route() {
      const parts = location.hash.replace(/^#/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch (_) { return x; } });
      /* Link gửi qua Zalo dạng student.html?s=mã (Zalo có thể bỏ qua phần sau #). Không có #mã thì lấy mã từ ?s=. */
      const qs = (new URLSearchParams(location.search).get('s') || '').trim(), inHash = (parts[0] || '').trim();
      if (inHash !== 'teacher' && !GBCode.clean(inHash) && (qs || !inHash)) parts.splice(0, parts.length, qs); /* phần sau # không phải mã (app chat gắn thêm) thì lấy ?s= */
      parts[0] = GBCode.clean(parts[0]) || parts[0];
      const nextCode = (parts[0] || '').trim();
      if (nextCode === 'teacher' || nextCode === '0000') { location.replace('teacher.html' + (parts[1] ? '#' + parts[1] : '')); return; }
      if (S.code && nextCode && S.code !== nextCode) { S.data = null; todoPopShown = false; S.view = 'overview'; S.historyLimit = 10; S.histF = ''; S.tuitionHistory = null; S.tuitionHistoryLoading = false; S.materialWeek = ''; S.materialWeeks = []; S.calendarMonth = ''; S.calendarDate = ''; S.calWeek = ''; }
      S.code = nextCode;
      if (!S.code) return showError('Thiếu mã học viên. Mở lại link giáo viên đã gửi.');
      const myCode = S.code, myHash = location.hash; /* kết quả về chậm của mã/bài khác thì bỏ, không vẽ đè */
      const stale = () => S.code !== myCode || location.hash !== myHash;
      try {
        if (parts[1]) {
          $('app').innerHTML = '<div class="card text-center text-sm text-slate-500">Đang tải bài...</div>';
          const r = await S.c.rpc('student_assignment', { p_student_code: myCode, p_assignment_code: parts[1] });
          if (stale()) return;
          if (r.error) throw r.error; S.a = r.data; renderAssignment(); logVisit(myCode);
        } else {
          $('app').innerHTML = '<div class="card text-center text-sm text-slate-500">Đang tải...</div>';
          const [r, mi] = await Promise.all([S.c.rpc('student_portal', { p_student_code: myCode }), Promise.resolve(S.c.rpc('student_month_info', { p_student_code: myCode })).catch(() => ({ error: 1 }))]);
          if (stale()) return;
          if (r.error) throw r.error;
          const data = r.data; data.month_info = mi.error ? null : mi.data;
          $('app').innerHTML = `<div class="card text-center" style="font-size:16px;padding:28px 16px">Xin chào <strong>${esc(data.student_name)}</strong>, đang mở trang của em…</div>`;
          const [lb, df, wr] = await Promise.all(['student_library', 'student_drafts'].map(f => Promise.resolve(S.c.rpc(f, { p_student_code: myCode })).catch(() => ({ error: 1 }))).concat(loadWr(myCode, data)));
          if (stale()) return;
          S.lib = lb.error ? null : lb.data; S.wr = wr; S.drafts = {}; ((!df.error && df.data) || []).forEach(x => { S.drafts[x.code] = x; });
          S.data = data;
          S.kd = null; renderHome(); logVisit(myCode); revPopup(data); loadKinds(myCode);
        }
      } catch (e) { if (!stale()) showError(errText(e)); }
      window.scrollTo(0, 0);
    }

    /* Keep scroll positions (window and inner scrollers such as .student-workspace) when the dashboard re-renders in place. */
    (function () {
      const rh = renderHome;
      const keyOf = (el, root) => { const cls = el.className && el.className.baseVal === undefined ? String(el.className).trim() : ''; if (!cls) return null; const same = [...root.querySelectorAll('.' + cls.split(/\s+/).map(c => CSS.escape(c)).join('.'))]; return cls + '|' + same.indexOf(el); };
      const find = (k, root) => { const [cls, i] = [k.slice(0, k.lastIndexOf('|')), Number(k.slice(k.lastIndexOf('|') + 1))]; return [...root.querySelectorAll('.' + cls.split(/\s+/).map(c => CSS.escape(c)).join('.'))][i] || null; };
      renderHome = function () {
        const app = document.getElementById('app');
        const was = !!(app && app.querySelector('.student-shell'));
        const wy = window.scrollY || document.documentElement.scrollTop || 0;
        const saved = [];
        if (was) app.querySelectorAll('*').forEach(el => {
          if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight) { const oy = getComputedStyle(el).overflowY; if (oy === 'auto' || oy === 'scroll') { const k = keyOf(el, app); if (k) saved.push([k, el.scrollTop]); } }
        });
        const r = rh.apply(this, arguments);
        if (was) {
          const apply = () => {
            if (wy > 0) window.scrollTo(0, wy);
            saved.forEach(([k, t]) => { const el = find(k, app); if (el) el.scrollTop = t; });
          };
          apply();
          requestAnimationFrame(apply);
        }
        return r;
      };
    })();

    function bind() {
      $('app').addEventListener('click', e => {
        if (e.target.closest('[data-student-home]')) { e.preventDefault(); if (S.view !== 'overview') { S.view = 'overview'; window.scrollTo(0, 0); renderHome(); } window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        const nav = e.target.closest('[data-student-view]');
        if (nav) { if (nav.dataset.studentView !== S.view) { S.view = nav.dataset.studentView; window.scrollTo(0, 0); renderHome(); } return; }
        const hfb = e.target.closest('[data-hist-f]'); if (hfb) { S.histF = S.histF === hfb.dataset.histF ? '' : hfb.dataset.histF; S.historyLimit = 10; renderHome(); return; }
        if (e.target.closest('[data-history-more]')) { S.historyLimit += 10; renderHome(); return; }
      });
      $('app').addEventListener('click', e => {
        const o = e.target.closest('.opt');
        if (o && !o.disabled) { const box = o.closest('.qbox'); box.querySelectorAll('.opt').forEach(b => b.setAttribute('aria-pressed', b === o ? 'true' : 'false')); S.answers[box.dataset.q] = o.dataset.o; return; }
        if (e.target.closest('#btn-submit')) submit();
      });
      $('app').addEventListener('input', e => { const i = e.target.closest('[data-fill]'); if (i) S.answers[i.closest('.qbox').dataset.q] = i.value; });
      $('app').addEventListener('keydown', e => { const h = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-lib-wk]'); if (h) { e.preventDefault(); h.click(); } });
      $('app').addEventListener('click', e => {
        const lw = e.target.closest('[data-lib-wk]');
        if (lw) { const body = lw.nextElementSibling, open = body.hidden; body.hidden = !open; lw.setAttribute('aria-expanded', String(open)); open ? S.libOpen.add(lw.dataset.libWk) : S.libOpen.delete(lw.dataset.libWk); return; }
        const step = e.target.closest('[data-material-week-step]');
        if (step) { const i = S.materialWeeks.indexOf(S.materialWeek), next = i + Number(step.dataset.materialWeekStep); if (S.materialWeeks[next]) { S.materialWeek = S.materialWeeks[next]; renderHome(); } return; }
        const gt = e.target.closest('[data-lib-goto]'); if (gt) { const k = gt.dataset.libGoto; (S.libPack || (S.libPack = {}))[k] = true; renderHome(); requestAnimationFrame(() => { const el = [...document.querySelectorAll('[data-lib-pack]')].find(x => x.dataset.libPack === k); if (el) { const h = document.querySelector('.lb-head'); const sc = el.closest('.lb-pack'); sc.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { sc.classList.add('flash'); setTimeout(() => sc.classList.remove('flash'), 1200); }, 300); void h; } }); return; }
        const pk = e.target.closest('[data-lib-pack]'); if (pk) { const k = pk.dataset.libPack, o = S.libPack || (S.libPack = {}); o[k] = pk.getAttribute('aria-expanded') !== 'true'; renderHome(); return; }
        const lpr = e.target.closest('[data-lib-prog]'); if (lpr) { const c = lpr.dataset.libProg; S.libProg = c; S.libGroup = null; S.demoProg = c === 'IE' ? 'ielts' : c === 'TO' ? 'toeic' : /^(TN|DGNL|GS12)$/.test(c) ? 'ac12' : c === 'GT' ? 'comm' : 'gs'; renderHome(); return; }
        const kt = e.target.closest('[data-kd-tab]'); if (kt) { S.kdTab = kt.dataset.kdTab; S.kdOpen = ''; drawKinds(); const x = document.querySelector('.kd-tabs .on'); if (x) x.focus({ preventScroll: true }); return; }
        const kb = e.target.closest('[data-kd]'); if (kb) { const k = kb.dataset.kd; S.kdOpen = S.kdOpen === k ? '' : k; drawKinds(); const x = [...document.querySelectorAll('[data-kd]')].find(y => y.dataset.kd === k); if (x) x.focus({ preventScroll: true }); return; }
        const mp = e.target.closest('[data-mode-pick]'); if (mp) { modePick(window.__gbMode[mp.dataset.modePick]); return; }
        const lg = e.target.closest('[data-lib-group]'); if (lg) { S.libGroup = lg.dataset.libGroup; renderHome(); return; }
        if (e.target.closest('[data-material-week-current]')) { S.materialWeek = mondayKey(new Date()); renderHome(); return; }
        const cw = e.target.closest('[data-cal-week]');
        if (cw && !cw.disabled) { const st = Number(cw.dataset.calWeek), base = S.calWeek || mondayKey(new Date()); if (st === 0) S.calWeek = ''; else { const x = dOf(base); x.setDate(x.getDate() + 7 * st); S.calWeek = ymd(x); } renderHome(); return; }
        const calStep = e.target.closest('[data-calendar-step]');
        if (calStep) { const [y,m] = S.calendarMonth.split('-').map(Number), next = new Date(y, m - 1 + Number(calStep.dataset.calendarStep), 1); S.calendarMonth = `${next.getFullYear()}-${pad(next.getMonth()+1)}`; S.calendarDate = ymd(next); renderHome(); return; }
        const calDay = e.target.closest('[data-calendar-day]');
        if (calDay && !calDay.disabled) { S.calendarDate = calDay.dataset.calendarDay; renderHome(); }
      });
      window.addEventListener('hashchange', route);
      const sig = () => { const d = S.data; if (!d) return ''; const n = new Date(), k = ymd(n), h = pad(n.getHours()) + ':' + pad(n.getMinutes());
        return (d.sessions || []).map(s => (s.mode === 'online' && s.date === k && h >= hm(toMin(s.start) - 15) && h < s.end ? 1 : 0) + sessState(s, n)).join(''); };
      let last = null;
      setInterval(() => { if (!S.data || $('btn-back').classList.contains('hidden') === false) return; const g = sig(); if (last === null) { last = g; return; } if (g !== last) { last = g; renderHome(); } }, 30000);
      matchMedia('(min-width:1200px)').addEventListener('change', () => { if (S.data && $('btn-back').classList.contains('hidden')) renderHome(); });
    }

    function boot() {
      icons(); bind(); S.c = LMS.client();
      if (!S.c) return showError('Không tải được thư viện kết nối. Kiểm tra mạng rồi tải lại trang.');
      route();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  })();
  

/* Thi thử chỉ khoá khi đã nộp đủ các phần; nộp dở thì vào làm tiếp được */
/* bài Lý thuyết (soan/doc-lesson.html) chỉ để đọc: không tính xong hay chưa làm */
function isRead(a) { return /soan\/doc-lesson\.html/.test((a && a.page_path) || ''); }
function mockDone(a) { return !!a.attempts && !(a.parts_total > 1 && (a.parts_done || 0) < a.parts_total); }
function mockPart(a) { return !mockDone(a) && (a.parts_done || 0) > 0 ? a.parts_done + '/' + a.parts_total : ''; }
function modePick(m) { /* hộp chọn chế độ cho bài một file hai chế độ */
  if (!m) return; document.querySelector('.mp-wrap')?.remove();
  const w = document.createElement('div'); w.className = 'mp-wrap';
  const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const prac = `<a class="mp-opt" href="${e(m.prac)}"><b>Luyện tập</b><span>Không tính điểm, làm lại thoải mái${m.pDone ? ' · đã làm' : ''}</span></a>`;
  const mock = m.mDone ? `<button type="button" class="mp-opt" data-res="${e(m.code)}"><b>Xem lại bài thi thử</b><span>Câu sai và đáp án. Chỉ được thi một lần</span></button>` : `<a class="mp-opt" href="${e(m.mock)}"><b>Thi thử</b><span>${m.mDraft ? 'Làm tiếp. ' + e(m.mDraft) : m.mPart ? 'Làm tiếp, đã nộp ' + m.mPart + ' phần' : 'Tính điểm, làm như thi thật'}</span></a>`;
  w.innerHTML = `<div class="mp-box" role="dialog" aria-modal="true" aria-label="Chọn chế độ"><div class="mp-h">${e(m.n)}</div><div class="mp-sub">Chọn chế độ làm bài</div>
${m.mDraft ? mock + prac : prac + mock}
<button type="button" class="mp-x">Đóng</button></div>`;
  w.addEventListener('click', ev => { if (ev.target === w || ev.target.closest('.mp-x,[data-res]')) w.remove(); });
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { w.remove(); document.removeEventListener('keydown', k); } });
  document.body.appendChild(w); window.lucide?.createIcons?.(); w.querySelector('.mp-opt').focus();
}
