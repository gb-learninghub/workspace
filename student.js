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
    const S = { c: null, code: '', data: null, a: null, answers: {}, t0: 0, busy: false, materialWeek: '', materialWeeks: [], calendarMonth: '', calendarDate: '', calWeek: '', view: 'overview', nextI: 0, todoI: 0, histM: '', feeM: '', kdAll: false, tuitionHistory: null, tuitionHistoryLoading: false };

    function mondayKey(d) { const dow = d.getDay() === 0 ? 6 : d.getDay() - 1; return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow)); }
    function errText(e) {
      const m = (e && e.message) || '';
      if (/student_not_found/.test(m)) return 'Mã học viên chưa đúng hoặc đã bị tạm ngưng. Hỏi lại giáo viên để lấy link mới.';
      if (/assignment_not_found/.test(m)) return 'Bài này hiện không mở.';
      return LMS.friendlyError(e);
    }
    function restoreHeaderActions() { const tools = document.querySelector('.header-tools'); if (tools) ['btn-class','btn-mode','btn-theme'].forEach(id => { const el = $(id); if (el) tools.appendChild(el); }); document.body.classList.remove('student-dashboard-view'); }
    function showError(msg) { restoreHeaderActions(); $('app').innerHTML = `<div class="narrow"><div class="card text-center"><p class="text-sm text-rose-700">${esc(msg)}</p></div></div>`; $('hello').textContent = 'gblearning'; $('hello-sub').textContent = ''; }

    /* ---------- Trang chính ---------- */
    const dayTag = ds => { const l = (ds || []).slice().sort().map(k => { const d = dOf(k); return DAY[d.getDay()] + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }); return l.length ? `<span class="tag bg-slate-100 text-slate-600" style="margin-left:auto;flex:none">${l.join(', ')}</span>` : ''; };
    function linksBlock(items, label, icon) {
      const list = (items || []).filter(x => x && (x.url || x.title));
      if (!list.length) return '';
      return list.map((x, i) => isHttp(x.url)
        ? `<a class="row" href="${esc(LMS.withStudent(x.url, S.code))}" style="text-decoration:none;color:var(--t-primary);font-weight:700;min-height:48px"><i data-lucide="${icon}" class="w-4 h-4"></i><span style="overflow-wrap:anywhere">${esc(x.title || label + ' ' + (i + 1))}</span>${dayTag(x.dates)}<i data-lucide="arrow-up-right" class="w-4 h-4" style="margin-left:${(x.dates || []).length ? '6px' : 'auto'}"></i></a>`
        : `<div class="row"><span>${esc(x.title || label + ' ' + (i + 1))}</span></div>`).join('');
    }

    /* Nút qua lại ‹ › dùng chung cho mọi khối: k là tên khối, i là vị trí đang xem, n là số mục */
    /* Tên kỹ năng, chương trình cùng một màu ở mọi chỗ: gắn data-sk, màu ở cuối student-flat.css */
    const skA = n => { const m = /^(Reading|Listening|Writing|Speaking|TN THPT|V-ACT|ĐGNL)(?![\p{L}])/u.exec(String(n || '').trim()); return m ? ` data-sk="${m[1] === 'ĐGNL' ? 'V-ACT' : m[1]}"` : ''; };
    const pager = (k, what, i, n, tx) => n < 2 ? '' : `<div class="fx-pg">${[[-1, 'chevron-left', 'trước'], [1, 'chevron-right', 'sau']].map(([by, ic, t]) => `<button type="button" data-pg="${k}" data-by="${by}" aria-label="${what} ${t}" title="${what} ${t}" ${i + by < 0 || i + by >= n ? 'disabled' : ''}><i data-lucide="${ic}"></i>${tx && tx[i + by] ? `<span>${tx[i + by]}</span>` : ''}</button>`).join('')}</div>`;
    /* buổi đang học: từ 10 phút trước tới 5 phút sau, khớp hàm student_buoi */
    const liveS = () => { const n = new Date(), k = ymd(n), m = n.getHours() * 60 + n.getMinutes(); return ((S.data || {}).sessions || []).find(s => s.date === k && !/^(cancel|cancel_free|holiday)$/.test(s.status) && m >= toMin(s.start) - 10 && m <= toMin(s.end) + 5); };
    /* Practice của bài luyện đề khóa ngoài giờ học (is_open từ practice_open); trang mở từ trước mà nay vào giờ thì coi như mở */
    const pLock = a => () => !!a && a.is_open === false && !liveS();
    async function loadBuoi(code) { if (!liveS()) { S.buoi = []; return; } try { const r = await S.c.rpc('student_buoi', { p_student_code: code }); if (!r.error && S.code === code) S.buoi = r.data || []; } catch (e) { /* mất mạng: giữ bản đang có */ } }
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
      const joinBtn = () => `<a class="tag bg-sky-600 text-white" href="${esc(d.meet_url)}" target="_blank" rel="noopener" aria-label="Mở Google Meet" style="text-decoration:none;min-height:36px;display:inline-flex;align-items:center;gap:6px;font-weight:700"><i data-lucide="video" class="w-3.5 h-3.5"></i><span>Meet</span></a>`;
      const nexts = sess.filter(s => (s.status === 'planned' || s.status === 'makeup') && (s.date > todayKey || (s.date === todayKey && s.end > nowHM))).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 12);
      if (!S.calendarMonth) S.calendarMonth = `${now.getFullYear()}-${pad(now.getMonth()+1)}`;
      if (!S.calendarDate) S.calendarDate = todayKey;
      const past = sess.filter(s => s.date <= todayKey && s.status !== 'planned').slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).reverse();
      const weeks = (d.week_links || []).filter(w => (w.lessons || []).length || (w.homeworks || []).length).slice().reverse();

      const isAll = /^00\./.test((cls && (cls.code || cls.class_code)) || ''), prog = isAll ? (S.demoProg || 'gs') : (d.program || 'gs');
      window.__demoProg = v => { S.demoProg = v; renderHome(); };
      const titleCaseName = value => String(value || '').toLocaleLowerCase('vi').replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toLocaleUpperCase('vi'));
      const attP = sess.filter(x => x.attendance === 'present' || x.attendance === 'late').length, attA = sess.filter(x => x.attendance === 'absent').length, attRate = (attP + attA) ? Math.round(attP * 100 / (attP + attA)) : null;
      const attTag = x => x.attendance === 'present' ? '<span class="tag att-tag bg-emerald-50 text-emerald-700 inline-flex items-center gap-1"><i data-lucide="check" class="w-3.5 h-3.5"></i><span>Có mặt</span></span>' : x.attendance === 'late' ? '<span class="tag att-tag bg-amber-50 text-amber-700 inline-flex items-center gap-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i><span>Trễ</span></span>' : x.attendance === 'absent' ? '<span class="tag att-tag bg-rose-50 text-rose-700 inline-flex items-center gap-1"><i data-lucide="x" class="w-3.5 h-3.5"></i><span>Không phép</span></span>' : x.attendance === 'excused' ? '<span class="tag att-tag bg-sky-50 text-sky-700 inline-flex items-center gap-1"><i data-lucide="x" class="w-3.5 h-3.5"></i><span>Có phép</span></span>' : '';
      /* Tổng quan: buổi học tới, bấm ‹ › để xem các buổi sau */
      S.nextI = Math.min(S.nextI, Math.max(0, nexts.length - 1));
      const nx = S.nx = nexts[S.nextI], live = nx && nx.date === todayKey && nx.start <= nowHM;
      const nextHtml = `<section class="fx-box fx-next" aria-label="Buổi học tới"><div class="fx-bh"><span>${live ? 'Đang học,' : S.nextI ? 'Buổi sau đó' : 'Buổi học tới'}${nx ? ` <b data-left>${leftTx(nx)}</b>` : ''}</span>${pager('nextI', 'Buổi', S.nextI, nexts.length)}</div><div class="fx-bb"><div>${nx ? `<div class="fx-nt"><b>${esc(nx.start)}</b></div>` : '<b>Chưa có lịch</b>'}${nx ? `<p>${nx.date === todayKey ? 'Hôm nay, ' + fmtDay(nx.date).split(', ')[1] : fmtDay(nx.date)}</p>` : ''}</div>${!nx ? '' : joinOpen(nx) ? `<a class="fx-btn" href="${esc(d.meet_url)}" target="_blank" rel="noopener">Vào lớp</a>` : `<span class="fx-mode"${nx.mode === 'online' ? ' title="Nút vào lớp hiện trước giờ học 15 phút"' : ''}>${nx.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>`}</div></section>`;

      const selWk = S.materialWeek || mondayKey(now), selWkEnd = (() => { const x = dOf(selWk); x.setDate(x.getDate() + 6); return ymd(x); })(), selMonth = todayKey.slice(0, 7);
      const sessUp = sess.filter(x => x.date <= selWkEnd), doneUp = sessUp.filter(x => x.status === 'done' || x.status === 'makeup').length;
      const mInfo = d.month_info || {}, monthTotal = Number(mInfo.total) > 0 ? Number(mInfo.total) : 0, bySession = d.tuition_mode === 'session', perWeek = Number(mInfo.per_week) > 0 ? Number(mInfo.per_week) : 0, newRule = (monthTotal > 0 || perWeek > 0) && !bySession, RULE_FROM = '2026-12';
      /* Quy tắc mức theo tháng (từ tháng 12/2026): mức tháng = Buổi/tháng nếu lớp có nhập; không thì Buổi/tuần × số thứ Năm trong tháng, trừ buổi nghỉ lễ và hủy không bù. Tháng đã qua: mức trừ số buổi đã học, tháng dư thì bù trừ; tháng đầu của lớp bỏ qua. Các tháng trước đó vẫn tính hủy trừ bù. */
      const thuIn = (y, m0) => { let n = 0; for (let i = 1, dim = new Date(y, m0 + 1, 0).getDate(); i <= dim; i++) if (new Date(y, m0, i).getDay() === 4) n++; return n; };
      const pj = d.pre_join || {}; /* em vào học giữa tháng: buổi lớp đã dạy trước đó chỉ trừ vào mức tháng, để Còn lại không bị dư */
      /* xét số buổi của tháng trước, nghỉ lễ chỉ bớt phần còn thiếu của tháng đã qua, dạy dư không bù qua tháng khác trừ buổi ghi Bù (Bảo chốt 28/12/2026; giống countOf trong class.html) */
      const monthStat = mk => { let held = 0, exempt = 0, mkup = 0; const pre = pj.month === mk ? pj : {}; sess.forEach(x => { if (x.date.slice(0, 7) !== mk) return; if (x.status === 'makeup') mkup++; if (x.status === 'done' || x.status === 'makeup') held++; else if (x.status === 'holiday' || x.status === 'cancel_free') exempt++; }); return { held, mkup, need: Math.max(0, (monthTotal > 0 ? monthTotal : perWeek * thuIn(Number(mk.slice(0, 4)), Number(mk.slice(5)) - 1)) - (Number(pre.held) || 0)), exempt: exempt + (Number(pre.exempt) || 0) }; };
      const nextMonth = mk => { let y = Number(mk.slice(0, 4)), m = Number(mk.slice(5)) + 1; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); };
      const ruleCur = todayKey.slice(0, 7);
      /* tháng Không thu học phí (02/01/2027): trừ nợ cũ đúng mức tháng, không tính nợ trong tháng; giống _owed_sessions trên Supabase */
      const freeMon = new Set(d.free_months || []), lack = mk => { const o = monthStat(mk), x = o.need - o.held; if (freeMon.has(mk)) return -o.need - Math.min(Math.max(0, -x), o.mkup); return x > 0 ? Math.max(0, x - o.exempt) : -Math.min(-x, o.mkup); };
      let owedBase;
      if (bySession) owedBase = 0;
      else if (newRule) {
        const oldPart = sess.filter(x => x.date < RULE_FROM + '-01'), firstMonth = sess.length ? sess.map(x => x.date.slice(0, 7)).sort()[0] : '';
        let net = Math.max(0, oldPart.filter(x => x.status === 'cancel').length - oldPart.filter(x => x.status === 'makeup').length);
        for (let mk = RULE_FROM; mk < ruleCur; mk = nextMonth(mk)) { if (mk === firstMonth) continue; net = Math.max(0, net + lack(mk)); } net = Math.max(0, net + Math.min(0, lack(ruleCur)));
        owedBase = Math.max(0, net);
      } else {
        let net = 0; const cnt = (l, ...v) => l.filter(x => v.includes(x.status)).length;
        [...new Set(sessUp.map(x => x.date.slice(0, 7)))].sort().forEach(mk => { const l = sessUp.filter(x => x.date.slice(0, 7) === mk); net = freeMon.has(mk) ? Math.max(0, Math.max(0, net) - cnt(l, 'done', 'makeup')) : net + cnt(l, 'cancel') - cnt(l, 'makeup'); });
        owedBase = Math.max(0, net);
      }
      const curList = sess.filter(x => x.date.startsWith(todayKey.slice(0, 7)) && x.status !== 'holiday' && x.status !== 'cancel_free'), curDone = curList.filter(x => x.status === 'done' || x.status === 'makeup').length, curLeft = newRule ? (ruleCur >= RULE_FROM ? Math.max(0, monthStat(ruleCur).need - monthStat(ruleCur).held) : 0) : monthTotal ? Math.max(0, monthTotal - curDone - (pj.month === ruleCur ? Number(pj.held) || 0 : 0)) : curList.filter(x => x.status === 'planned').length;
      const asgAll = (d.assignments || []).filter(a => !isRead(a) && (a.week_start ? mondayKey(dOf(a.week_start)) : mondayKey(now)) <= selWk), asgDone = asgAll.filter(a => a.attempts).length;
      const gmRow = (s, tag) => { const fd = fmtDay(s.date).split(', '); return `<div class="gm-row gm-3"><span class="gm-d">${fd[0]}</span><span class="gm-dt">${fd[1]}</span><span class="gm-t">${tmr(s)}</span><span class="gm-x">${tag}</span></div>`; };
      const gmEmpty = t => `<p class="gm-empty">${t}</p>`;
      const doneList = sessUp.filter(x => (x.status === 'done' || x.status === 'makeup') && x.attendance !== 'absent' && x.attendance !== 'excused').slice().reverse();
      const monthList = sessUp.filter(x => (x.status === 'done' || x.status === 'makeup') && String(x.date).startsWith(selMonth)).slice().reverse();
      const owedList = sessUp.filter(x => x.status === 'cancel').slice().reverse();
      const absList = sessUp.filter(x => x.attendance === 'absent' || x.attendance === 'excused').slice().reverse();
      const allList = doneList.concat(absList).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
      const pills = on => `<div class="gm-pills">${[['all', 'Tổng', allList.length, 'gm-pill-all'], ['done', 'Hoàn thành', doneList.length, 'gm-pill-ok'], ['absent', 'Vắng', absList.length, 'gm-pill-bad']].map(p => `<button type="button" class="gm-pill ${p[3]}${on === p[0] ? ' is-on' : ''}" data-stat="${p[0]}">${p[1]}: ${p[2]}</button>`).join('')}</div>${attRate == null ? '' : `<p class="gm-rate">Chuyên cần <b>${attRate}%</b></p>`}`;
      S.statLists = {
        all: ['Buổi đã học', pills('all') + (allList.length ? allList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa có buổi học nào.'))],
        done: ['Buổi đã học', pills('done') + (doneList.length ? doneList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa có buổi học nào.'))],
        absent: ['Buổi đã học', pills('absent') + (absList.length ? absList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Chưa vắng buổi nào.'))],
        month: ['Đã học tháng ' + selMonth.slice(5), `<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Còn lại</span><span class="gm-x" style="text-align:right;font-weight:700">${curLeft} buổi</span></div>` + (monthList.length ? monthList.map(x => gmRow(x, attTag(x))).join('') : gmEmpty('Tháng này chưa học buổi nào.'))],
        owed: ['Buổi học tháng ' + selMonth.slice(5), `<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Chưa học bù</span><span class="gm-x" style="text-align:right;font-weight:700">${owedBase} buổi</span></div>` + (`<div class="gm-row" style="grid-template-columns:minmax(0,1fr) auto"><span class="gm-d">Còn lại trong tháng ${todayKey.slice(5, 7)}</span><span class="gm-x" style="text-align:right;font-weight:700">${curLeft} buổi</span></div>`)],
        asg: ['Bài đã làm', asgAll.length ? asgAll.map(a => `<div class="gm-row gm-asg"><span class="gm-n"${skA(cleanName(a.name))}>${esc(cleanName(a.name))}</span><span class="gm-x"><span class="tag ${a.attempts ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${a.attempts ? 'Đã làm' : 'Chưa làm'}</span></span></div>`).join('') : gmEmpty('Chưa có bài nào được giao.')]
      };
      const tile = (k, n, l) => `<button type="button" class="fx-n" data-stat="${k}"><b>${n}</b><span>${l}</span></button>`;
      /* Tổng quan: số buổi của tháng này (đã học cộng còn lại), đã hoàn thành, còn nợ; cùng cách đếm với Lịch sử */
      const mN = selMonth.slice(5), owN = Number(owedBase) || 0;
      /* Tên số phải tự hiểu được (Bảo yêu cầu 27/12/2026): đã học trên tổng buổi của tháng, còn lại, chưa học bù; cùng màu với lịch */
      const monthNums = `<div class="fx-nums fx-mon">${tile('month', `${monthList.length}<i>/${monthList.length + curLeft}</i>`, 'Đã học tháng ' + mN).replace('fx-n"', 'fx-n c-ok"')}${tile('owed', curLeft, 'Còn lại').replace('fx-n"', 'fx-n c-nx"')}${tile('owed', owN, 'Chưa học bù').replace('fx-n"', owN ? 'fx-n c-mk"' : 'fx-n"')}</div>`;
      /* Quỹ lớp, Điểm game: mỗi mục một phần riêng như phần Đề, tiêu đề kèm một điều cần biết, nút Xem, Thu gọn mở nội dung ngay tại trang (Bảo yêu cầu 27/12/2026); đang mở hay thu nhớ trên máy */
      const isOpen = k => !!(S.fo && S.fo[k]); /* mở trang là thu gọn hết, chỉ nhớ trong lúc đang xem (Bảo yêu cầu 27/12/2026) */
      const fr = (l, v, c) => `<div class="fx-lr${c ? ' ' + c : ''}"><span>${l}</span><b>${v}</b></div>`, dm = x => x.slice(8, 10) + '/' + x.slice(5, 7);
      const foldBtn = S.foldBtn = (k, name) => `<span class="fx-tg"><button type="button" class="fx-link" aria-expanded="${isOpen(k)}" aria-controls="fold-${k}" aria-label="${name}: xem hoặc thu gọn">${isOpen(k) ? 'Thu gọn' : 'Xem'}</button></span>`;
      const isOpenF = S.foldOpen = isOpen; /* bên trong khung kho có isOpen khác (gói Unit, Đề) */
      const fold = (k, name, sum, neg, body) => `<section class="fx-sec fx-fold"><div class="fx-hd" data-fold="${k}"><h2>${name}</h2><span${neg ? ' class="neg"' : ''}>${sum}</span><button type="button" class="fx-link" aria-expanded="${isOpen(k)}" aria-controls="fold-${k}" aria-label="${name}: xem hoặc thu gọn">${isOpen(k) ? 'Thu gọn' : 'Xem'}</button></div><div id="fold-${k}"${isOpen(k) ? '' : ' hidden'}>${body}</div></section>`;
      /* Quỹ lớp: chỉ lớp được tick Có quỹ lớp mới có (RPC student_fund trả null thì không hiện) */
      const fund = S.fund, fvnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
      let fundBox = '';
      if (fund) {
        const short = Number(fund.short || 0), out = (fund.spends || []).reduce((a, x) => a + Number(x.amount || 0), 0);
        /* tiền góp gộp bù cho tuần cũ trước, nên tuần còn thiếu là các tuần gần nhất */
        let rest = short; const miss = (fund.weeks || []).filter(w => { const k = Number(w.due) - Number(w.paid); if (rest <= 0 || w.off || k <= 0) return false; rest -= k; return true; }).map(w => dm(w.week)).reverse();
        fundBox = fold('fund', 'Quỹ lớp', short ? 'Còn thiếu ' + fvnd(short) : 'Đã góp đủ', short, `${fr('Em đã góp', fvnd(fund.total))}${fr('Em còn thiếu', fvnd(short), short ? 'neg' : '')}${miss.length ? fr('Tuần chưa góp', miss.join(', ')) : ''}${fr('Cả lớp đã góp', fvnd(fund.class_total))}${fr('Lớp đã chi', fvnd(out))}${fr('Quỹ còn lại', fvnd(fund.class_total - out))}${(fund.spends || []).length ? `<h3>Các lần chi</h3>${fund.spends.map(x => fr(`${dm(x.date)} ${esc(x.note || 'Chi quỹ')}`, fvnd(x.amount))).join('')}` : ''}`);
      }
      /* Điểm game: chỉ lớp được tick Có điểm game và tháng này đã chơi (RPC student_game); chỉ có điểm của em và top 3, không ghi hạng của em */
      const gm = S.game && S.game.class_plays ? S.game : null;
      const gameBox = gm ? fold('game', 'Điểm game', Number(gm.plays) ? `Tháng ${gm.month.slice(5)}: ${Number(gm.mine)} điểm` : 'Em chưa chơi', false, `${fr('Điểm của em', Number(gm.mine))}${fr('Lần chơi', Number(gm.plays))}${fr('Lần gần nhất', gm.last == null ? '–' : (Number(gm.last) > 0 ? '+' : '') + Number(gm.last))}${gm.top.length ? `<h3>Top 3 của lớp</h3>${gm.top.map(x => fr(`${Number(x.rank)}. ${esc(x.name)}`, Number(x.total), x.me ? 'me' : '')).join('')}` : ''}`) : '';
      const foldBox = fundBox || gameBox ? `<div class="fx-two fx-low">${fundBox}${gameBox}</div>` : '';
      const numsHtml = `<div class="fx-nums">${tile('done', doneUp, 'Tổng buổi')}${tile('month', monthList.length, 'Tháng ' + mN)}${tile('owed', owN, 'Chưa học bù')}${tile('asg', asgDone + '/' + asgAll.length, 'Bài đã làm')}</div>`;

      const [calYear, calMonth] = S.calendarMonth.split('-').map(Number), monthKey = S.calendarMonth;
      const firstDay = new Date(calYear, calMonth - 1, 1), gridStart = new Date(calYear, calMonth - 1, 1 - ((firstDay.getDay() + 6) % 7));
      const monthSessions = sess.filter(s => s.date.startsWith(monthKey) && !['cancel', 'holiday', 'cancel_free'].includes(s.status));
      const sessionsByDay = {}; monthSessions.forEach(s => (sessionsByDay[s.date] = sessionsByDay[s.date] || []).push(s));
      Object.values(sessionsByDay).forEach(a => a.sort((x, y) => x.start.localeCompare(y.start)));
      if (!S.calendarDate.startsWith(monthKey)) S.calendarDate = Object.keys(sessionsByDay).sort()[0] || monthKey + '-01'; /* đổi tháng: chọn sẵn buổi đầu tiên của tháng đó */
      /* Mỗi loại buổi một màu, ô ngày và ô chi tiết dùng chung; chú thích chỉ ghi loại có trong tháng (Bảo yêu cầu 27/12/2026) */
      const KINDS = { done: 'Đã học', off: 'Vắng', next: 'Sắp tới', mk: 'Học bù', wait: 'Chờ điểm danh' };
      const kindOf = s => s.attendance === 'absent' || s.attendance === 'excused' ? 'off' : s.status === 'makeup' ? 'mk' : s.status === 'done' ? 'done' : s.date < todayKey ? 'wait' : 'next';
      const calendarDays = Array.from({ length: Math.ceil(((firstDay.getDay() + 6) % 7 + new Date(calYear, calMonth, 0).getDate()) / 7) * 7 }, (_, i) => {
        const date = new Date(gridStart); date.setDate(gridStart.getDate() + i); if (date.getMonth() !== calMonth - 1) return '<span></span>';
        const key = ymd(date), l = sessionsByDay[key] || [], on = key === S.calendarDate;
        return `<button type="button" class="fx-cd${l.length ? ' k-' + kindOf(l[0]) : ''}${key === todayKey ? ' today' : ''}" data-calendar-day="${key}" aria-pressed="${on}" aria-label="${fmtDay(key)}${key === todayKey ? ', hôm nay' : ''}${l.map(s => ', ' + KINDS[kindOf(s)] + ' ' + s.start).join('')}"><b>${date.getDate()}</b>${l.slice(0, 2).map(s => `<small>${s.start}</small>`).join('')}</button>`;
      }).join('');
      const daySess = sessionsByDay[S.calendarDate] || [], legend = Object.keys(KINDS).filter(k => monthSessions.some(s => kindOf(s) === k));
      const dayHtml = daySess.length ? daySess.map(s => { const k = kindOf(s), at = s.attendance === 'present' ? ', có mặt' : s.attendance === 'late' ? ', đến trễ' : s.attendance === 'excused' ? ' có phép' : s.attendance === 'absent' ? ' không phép' : ''; return `<div class="fx-ds k-${k}"><b>${esc(s.start)}${s.end ? ' – ' + esc(s.end) : ''}</b><em>${KINDS[k]}${at}</em><span>${s.mode === 'online' ? 'Online' : 'Trực tiếp'}</span>${String(s.lesson || '').trim() ? `<p>${esc(s.lesson)}</p>` : ''}${joinOpen(s) ? joinBtn() : ''}</div>`; }).join('') : `<p class="fx-none">Không có buổi học.${nexts[0] ? ` Buổi tới: ${fmtDay(nexts[0].date)}, ${esc(nexts[0].start)}.` : ''}</p>`;
      const schedHtml = `<section class="fx-sec" id="student-calendar"><div class="fx-hd"><h2>Tháng ${pad(calMonth)}/${calYear}</h2><div class="fx-pg"><button type="button" data-calendar-step="-1" aria-label="Tháng trước" title="Tháng trước"><i data-lucide="chevron-left"></i><span>Tháng ${pad(calMonth === 1 ? 12 : calMonth - 1)}</span></button><button type="button" data-calendar-step="1" aria-label="Tháng sau" title="Tháng sau"><i data-lucide="chevron-right"></i><span>Tháng ${pad(calMonth === 12 ? 1 : calMonth + 1)}</span></button></div></div><div class="fx-calw"><div><div class="fx-lg">${legend.map(k => `<span class="k-${k}">${KINDS[k]}</span>`).join('')}${monthKey === todayKey.slice(0, 7) ? '<span class="t">Hôm nay</span>' : ''}</div><div class="fx-cal">${[1, 2, 3, 4, 5, 6, 0].map(x => `<i><span class="fx-lg">${DAY[x]}</span><span class="fx-sm">${x ? 'T' + (x + 1) : 'CN'}</span></i>`).join('')}${calendarDays}</div></div><div class="fx-day" aria-live="polite"><h3>${fmtDay(S.calendarDate)}</h3>${dayHtml}</div></div></section>`;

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
          const fd = e.target.closest('[data-fold]'), ob = e.target.closest('button,a,.fx-menu'); /* bấm đâu trên dải tiêu đề cũng thu gọn, xổ ra, trừ nút khác nằm trên dải */
          if (fd && (!ob || ob.matches('[aria-controls^="fold-"]'))) { const b = fd.querySelector('[aria-controls^="fold-"]'), on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.textContent = on ? 'Thu gọn' : 'Xem'; $('fold-' + fd.dataset.fold).hidden = !on; (S.fo = S.fo || {})[fd.dataset.fold] = on; return; }
          const st = e.target.closest('[data-stat]');
          if (st && S.statLists && S.statLists[st.dataset.stat]) { const [t, h] = S.statLists[st.dataset.stat]; window.__gbModal(t, h, 'list'); return; }
          const pv = e.target.closest('[data-prev]'); if (!pv) return;
          const a = (window.__gbAsg || {})[pv.dataset.prev]; if (!a) return;
          const due = a.due_at ? new Date(a.due_at) : null, multi = a.kind === 'homework' && a.parts_total > 1;
          const days = (a.session_dates || []).slice().sort().map(k => { const x = dOf(k); return DAY[x.getDay()] + ' ' + pad(x.getDate()) + '/' + pad(x.getMonth() + 1); }).join(', ');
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
        /* Ô viết bản revise: mở sẵn bài gốc để sửa, viết dở nhớ trên máy (gb_rv:<mã>:<bài>:<Task>) tới khi nộp */
        const wrRevise = (code, WR) => document.querySelectorAll('#res-modal [data-rv]').forEach(b => { b.onclick = () => {
          const part = +b.dataset.rv, w = WR.find(x => +x.part === part), key = `gb_rv:${S.code}:${code}:${part}`, box = b.parentNode, old = (() => { try { return localStorage.getItem(key); } catch (_) { return null; } })();
          box.innerHTML = `<textarea rows="12" maxlength="20000" aria-label="Bản revise Task ${part}" spellcheck="false"></textarea><div class="wr-rb"><span></span><button type="button" class="lk">Nộp bản revise</button></div><p role="status" hidden></p>`;
          const t = box.querySelector('textarea'), go = box.querySelector('button'), n = box.querySelector('.wr-rb span'), er = box.querySelector('p'), say = x => { er.hidden = !x; er.textContent = x; };
          const words = () => { const k = t.value.trim(); return k ? k.split(/\s+/).length : 0; }, count = () => { n.textContent = words() + ' từ'; };
          let sure = false; const reset = () => { sure = false; go.textContent = 'Nộp bản revise'; };
          t.value = old || w.body || ''; count(); t.focus({ preventScroll: true }); t.setSelectionRange(0, 0);
          t.oninput = () => { count(); reset(); say(''); try { localStorage.setItem(key, t.value); } catch (_) { } };
          go.onclick = async () => {
            if (!words()) { say('Em chưa viết gì.'); return; } if (t.value.trim() === String(w.body || '').trim()) { say('Bài chưa khác bản đầu, em sửa rồi hãy nộp.'); return; }
            if (!sure) { sure = true; go.textContent = 'Xác nhận nộp'; say('Chỉ nộp được một lần. Bấm Xác nhận nộp để gửi.'); return; }
            go.disabled = true; const r = await S.c.rpc('submit_writing_revision', { p_student_code: S.code, p_assignment_code: code, p_part: part, p_text: t.value });
            if (r.error && !/already_submitted/.test(r.error.message)) { go.disabled = false; reset(); say(/not_reviewed/.test(r.error.message) ? 'Giáo viên chưa chấm xong bài này.' : 'Chưa nộp được, bài vẫn còn trên máy. Kiểm tra mạng rồi thử lại.'); return; }
            try { localStorage.removeItem(key); } catch (_) { }
            box.outerHTML = r.error ? '<div class="wr-no">Bài này đã nộp bản revise rồi.</div>' : `<details class="rs-d wr-b" open><summary>Đã nộp bản revise, ${esc(r.data.word_count)} từ</summary><div>${esc(t.value)}</div></details>`;
          };
        }; });
        /* Cửa sổ Xem lại chỉ ghi số câu đúng của từng phần (Bảo chốt 26/12/2026): không ghi câu nào đúng, câu nào sai, không đáp án, giải thích */
        document.addEventListener('click', async ev => {
          const b = ev.target.closest('[data-res]'); if (!b) return;
          const code = b.getAttribute('data-res');
          showRes(head('Kết quả', 'Đang tải...'));
          try {
            const as = (window.__gbAsg || {})[code] || ((S.data || {}).assignments || []).find(y => y.code === code) || {}, r = await S.c.rpc('student_results', { p_student_code: S.code, p_assignment_code: code });
            if (r.error) throw r.error;
            if (!document.getElementById('res-modal')) return; /* đã đóng trong lúc tải */
            const x = r.data || {};
            const OP = await S.c.rpc('student_open', { p_student_code: S.code, p_assignment_code: code }).then(z => z.data || [], () => []);
            if (!x.ok && !OP.length) { showRes(head('Kết quả', 'Bài này chưa có kết quả để xem.')); return; }
            let h = head(cleanName(x.name) || 'Kết quả', x.due_at ? 'Hạn nộp ' + gm(x.due_at) : '');
            const row = (n, ok, all, late, L) => `<h3 class="rs-p">${esc(n)}<span>${all != null ? (L ? `Lần đầu ${esc(ok)}/${esc(all)}, gần nhất ${esc(L.score)}/${esc(all)}` : `Đúng ${esc(ok)}/${esc(all)} câu`) : ''}${late ? ', nộp trễ' : ''}</span></h3>`; /* L: lần gần nhất, chỉ có khi đã làm từ hai lần */
            /* còn hạn thì máy chủ chưa trả từng phần, lấy điểm tổng của bài */
            if (x.locked) { if (as.first_score != null && as.first_total !== 0) h += row('Cả bài', as.first_score, as.first_total || as.question_count); }
            else (x.parts || []).forEach(pt => { if (pt.results && pt.results.total === 0) return; h += row(pt.name || ('Part ' + pt.part), pt.results && pt.results.correct, pt.results && pt.results.total, pt.late, pt.tries > 1 && pt.last_score != null ? { score: pt.last_score } : null); });
            /* Hai Task chấm chung một nhận xét thì chỉ hiện một lần ở trên */
            const WR = x.writing || [], one = WR.length > 1 && WR.every(w => w.reviewed && w.band === WR[0].band && w.feedback === WR[0].feedback);
            const note = w => !w.reviewed ? '<div class="wr-no">Giáo viên chưa chấm bài này.</div>' : w.band == null && !w.feedback ? '<div class="wr-no">Giáo viên đã sửa bài này trên lớp.</div>' : `<div class="wr-nx">${w.band != null ? `<b>Band ${esc(Number(w.band))}</b>` : ''}${w.feedback ? `<div>${esc(w.feedback)}</div>` : ''}</div>`;
            /* Revise (Bảo yêu cầu 01/01/2027): giáo viên sửa rồi thì em nộp thêm đúng một bản, bài gốc và band giữ nguyên (bảng writing_revisions) */
            const revise = w => !w.reviewed ? '' : w.revision ? `<details class="rs-d wr-b"><summary>Bản revise, ${esc(w.revision.word_count || 0)} từ, nộp ${gm(w.revision.at)}</summary><div>${esc(w.revision.body || '')}</div></details>` : `<div class="wr-rv"><button type="button" class="lk" data-rv="${esc(w.part)}">Revise</button></div>`;
            if (one) h += note(WR[0]);
            WR.forEach(w => {
              h += `<h3 class="rs-p">Task ${esc(w.part)}<span>${esc(w.word_count || 0)} từ${w.late ? ', nộp trễ' : ''}</span></h3>${one ? '' : note(w)}<details class="rs-d wr-b"><summary>Bài viết của bạn</summary><div>${esc(w.body || '')}</div></details>${revise(w)}`;
            });
            wrSee(code, WR);
            /* câu giáo viên chấm của đề soạn: dịch, viết đoạn, thu âm */
            OP.forEach(w => { h += `<h3 class="rs-p">Câu ${esc(w.q)}<span>${w.kind === 'voice' ? 'Bài nói ' + Math.floor((w.secs || 0) / 60) + ':' + pad((w.secs || 0) % 60) : 'Bài viết'}</span></h3>${!w.done ? '<div class="wr-no">Giáo viên chưa chấm câu này.</div>' : `<div class="wr-nx">${w.score != null ? `<b>${esc(Number(w.score))}/10</b>` : ''}${w.feedback ? `<div>${esc(w.feedback)}</div>` : ''}${w.score == null && !w.feedback ? '<div>Giáo viên đã xem bài này.</div>' : ''}</div>`}${w.kind === 'voice' && !w.transcript ? '' : `<details class="rs-d wr-b"><summary>${w.kind === 'voice' ? 'Lời em nói, máy chép lại' : 'Bài viết của bạn'}</summary><div>${esc((w.kind === 'voice' ? w.transcript : w.body) || '')}</div></details>`}`; });
            if (!(x.locked ? as.first_score != null : (x.parts || []).length) && !WR.length && !OP.length) h += '<div style="font-size:14px;color:#5F6B7A">Chưa có bài nộp.</div>';
            showRes(h); wrRevise(code, WR);
          } catch (e) { showRes(head('Kết quả', 'Không tải được kết quả. Thử lại sau.')); }
        });
      }
      window.__gbAsg = window.__gbAsg || {};
      const asgRow = (a, ie) => {
        window.__gbAsg[a.code] = a;
        const due = a.due_at ? new Date(a.due_at) : null, late = due && due < now && (!a.attempts || (a.kind === 'homework' && a.parts_total > 1 && (a.parts_done || 0) < a.parts_total)), notYet = a.is_open === false, locked = notYet;
        const multi = a.kind === 'homework' && a.parts_total > 1, partsDone = a.parts_done || 0;
        const state = isRead(a) ? 'Để đọc' : a.attempts ? ((multi && partsDone < a.parts_total) ? 'Đang làm' : 'Đã làm') : (notYet ? 'Chưa mở' : draftOf(a) ? 'Đang làm dở' : 'Chưa làm');
        const bits = [`<span class="asg-st${a.attempts ? ' on' : ''}">${state}</span>`];
        if (draftOf(a)) bits.push(`<span>${draftTx(a)}</span>`); else if (multi) bits.push(`<span>${partsDone}/${a.parts_total} phần</span>`); else if (a.question_count) bits.push(`<span>${a.question_count} câu</span>`);
        if (a.first_score != null && a.first_total !== 0) bits.push(`<span>Điểm <b>${a.first_score}/${a.first_total || a.question_count}</b></span>`);
        if (wrOf(a)) bits.push(`<span>${wrTx(wrOf(a))}</span>`);
        if (due) bits.push(`<span>Hạn <b>${pad(due.getDate())}/${pad(due.getMonth() + 1)}</b>${late ? ' <i class="asg-late">quá hạn</i>' : ''}</span>`);
        const href = a.page_path ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(a.code)}`;
        const open = locked
          ? `<span class="icon-btn asg-lock" role="img" aria-label="Chưa mở" title="${notYet ? 'Mở sau khi hoàn thành bài thi thử hoặc trong giờ học' : 'Hoàn thành bài học trước để mở'}"><i data-lucide="lock" class="w-4 h-4"></i></span>`
          : `<a class="icon-btn" href="${esc(href)}" aria-label="${isRead(a) ? 'Đọc bài' : a.attempts ? 'Làm lại' : draftOf(a) ? 'Làm tiếp' : 'Làm bài'}" title="${isRead(a) ? 'Đọc bài' : a.attempts ? 'Làm lại' : draftOf(a) ? 'Làm tiếp' : 'Làm bài'}"><i data-lucide="external-link" class="w-4 h-4"></i></a>`;
        const prev = notYet ? '' : `<button type="button" class="icon-btn" data-prev="${esc(a.code)}" aria-label="Xem nhanh" title="Xem nhanh"><i data-lucide="eye" class="w-4 h-4"></i></button>`;
        return `<div class="row asg-row${locked ? ' asg-locked' : ''}"><div class="asg-top"><div class="asg-name${typeof ie === 'string' ? ' has-ic' : ''}">${typeof ie === 'string' ? `<i data-lucide="${ie}"></i>` : ''}<span>${esc(cleanName(ie ? String(a.name || '').replace(/^\s*Tuần\s*\d+\s*[-–—:]\s*/i, '') : a.name))}</span></div>${dayTag(a.session_dates)}</div>
          <div class="asg-line"><div class="asg-bits">${bits.join('<i class="asg-dot"></i>')}</div><div class="asg-act"><span class="asg-slot">${prev}</span><span class="asg-slot">${resBtn(a)}</span><span class="asg-slot">${open}</span></div></div>${ie ? '' : notYet ? '<div class="asg-lock-note">Mở để luyện tập sau khi hoàn thành bài thi thử hoặc trong giờ học.</div>' : locked ? '<div class="asg-lock-note">Hoàn thành bài học Writing của tuần này để mở bài tập.</div>' : ''}${!ie && multi && partsDone < a.parts_total ? '<div class="asg-lock-note">Làm đủ các phần để quy đổi band.</div>' : ''}</div>`;
      };
      /* Kho theo chương trình (library_items): một khung "Đang học" thay hai khung tuần; mỗi phần một nút tự dẫn tới bài cần làm */
      let libPc = '', lite = false;
      const libBox = (() => {
        const L = S.lib, byCode = {}; asg.forEach(a => { byCode[a.code] = a; });
        let items = ((L && L.items) || []).filter(x => byCode[x.code]);
        const guess = l => l.map(a => { /* kho chưa có bài thì dựng vị trí tạm từ đường dẫn file (Unit/Đề trong tên file) */
          const t = String(a.page_path || '').toLowerCase(), o = a.kind === 'homework' ? 1 : 2, G = (pc, w, n) => ({ code: a.code, program: pc, group: w + ' ' + pad(+n), group_order: +n * 10, part_order: o }); let m;
          if ((m = /ielts0*(\d+)-(reading|listening|writing|speaking)/.exec(t))) return Object.assign(G('IE', 'Đề', +m[1] >= 4 && +m[1] <= 13 ? m[1] - 3 : m[1]), { part: m[2][0].toUpperCase() + m[2].slice(1) + ' · ' + (o === 1 ? 'Mock' : 'Practice') }); /* file ielts04 đến ielts13 nay là Đề 01 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
          if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(t))) return Object.assign(G(m[1].toUpperCase(), 'Đề', +m[2] >= 10 && +m[2] <= 15 ? m[2] - 5 : m[2]), { part: o === 1 ? 'Mock' : 'Practice' }); /* file tn10 đến tn15, dgnl10 đến dgnl15 nay là Đề 05 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
          if ((m = /toeic(?:-hk1-)?0*(\d+)/.exec(t))) return Object.assign(G('TO', 'Đề', m[1]), { part: o === 1 ? 'Mock' : 'Practice' });
          if ((m = /gs(6|7|8|9|10|11|12)\D*u(?:nit)?0*(\d+)/.exec(t.replace(/gs0(\d)/, 'gs$1')))) { const k = [['vocab', 'Từ vựng'], ['grammar', 'Ngữ pháp'], ['listen', 'Nghe'], ['speak', 'Nói'], ['read', 'Đọc'], ['writ', 'Viết']].find(z => t.includes(z[0])); return Object.assign(G('GS' + m[1], 'Unit', m[2]), { part: k ? k[1] : 'Bài tập tăng cường' }); }
          if ((m = /(?:gs|ac)0*(6|7|8|9|10|11)-hk1/.exec(t))) return { code: a.code, program: 'GS' + m[1], group: 'Review Cuối kì 1', group_order: (+m[1] <= 9 ? 6 : 5) * 10 + 5, part: o === 1 ? 'Đề ôn tập' : 'Đề cương', part_order: o };
          if ((m = /gt0*\d+-0*(\d+)/.exec(t))) return Object.assign(G('GT', 'Chủ đề', m[1]), { part: 'Bài học' });
          return null; }).filter(Boolean);
        if (!items.length) items = guess(asg);
        else if (prog === 'ielts') { const has = new Set(items.map(x => x.group)); items = items.concat(guess(asg).filter(x => x.program === 'IE' && !has.has(x.group))); } /* đề đã giao mà chưa vào kho: vẫn bấm được ở dãy số */
        const PRX = { ielts: /^IE$/, toeic: /^TO$/, ac12: /^(TN|DGNL|GS12)$/, gs: /^GS([6-9]|1[01])X?$/, comm: /^GT$/ }[prog];
        const MORE = (!isAll && L && Array.isArray(L.more) && L.more) || [], okP = c => !PRX || PRX.test(c) || MORE.includes(c); /* lớp gắn thêm chương trình (Bảo yêu cầu 31/12/2026) */
        items = items.filter(x => okP(x.program));
        const cc = String((cls && (cls.code || cls.class_code)) || '').toUpperCase(), cm = /^AC0*(\d+)/.exec(cc);
        const clsP = isAll ? [] : cm ? (+cm[1] === 12 ? ['GS12', 'TN', 'DGNL'] : ['GS' + +cm[1], 'GS' + +cm[1] + 'X']) : /^IE/.test(cc) ? ['IE'] : /^TO/.test(cc) ? ['TO'] : /^GT/.test(cc) ? ['GT'] : []; /* chương trình theo mã lớp: ACNN → GSNN, AC12 gồm GS12, TN, DGNL, mỗi chương trình một thẻ */
        if (!items.length && !isAll && !clsP.length) return null;
        const LP = window.GBLibPrograms, DEF = LP.DEFAULT_PROGRAMS; /* dùng chung với trang Học liệu (library-programs.js) */
        const ALLP = LP.withTest((L && Array.isArray(L.programs)) ? L.programs : []).concat(DEF).filter((x, i, a) => a.findIndex(y => y.code === x.code) === i);
        [6, 7, 8, 9, 10, 11].forEach(n => { if (!ALLP.some(x => x.code === 'GS' + n + 'X')) ALLP.push({ code: 'GS' + n + 'X', name: 'Extra Exercises', kind: 'ex', count: 0, parts: [] }); }); /* thẻ Extra Exercises AC06–AC11, giống trang Học liệu */
        const cnt = {}; items.forEach(x => { cnt[x.program] = (cnt[x.program] || 0) + 1; });
        /* Student Demo: hiện mọi chương trình (chọn chương trình thì cả trang đổi theo khối đó); lớp thật: chỉ chương trình có bài */
        let pcs = isAll ? ALLP.map(x => x.code).filter(okP) : clsP.length ? clsP.concat([...new Set(ALLP.map(x => x.code).concat(Object.keys(cnt)))].filter(c => cnt[c] && !clsP.includes(c))) : Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b));
        if (isAll && prog === 'gs') { const b = String(S.libProg || 'GS6').replace(/X$/, ''); pcs = [b, b + 'X']; } /* Demo khối GS: chỉ hai thẻ của khối đang xem */
        /* Kho đề TN THPT, V-ACT, TOEIC, IELTS đã có ô Gợi ý làm tiếp nên Tổng quan không lặp ở Nội dung học tuần này (Bảo yêu cầu 01/01/2027) */
        const inPool = c => /^(TN|DGNL|TO|IE)$/.test(c), own = S.view === 'overview' ? pcs.filter(c => cnt[c] && okP(c) && !inPool(c)) : [];
        const pc = own.length ? (own.includes(S.libProg) ? S.libProg : own[0]) : (S.libProg && pcs.includes(S.libProg) && okP(S.libProg)) ? S.libProg : (pcs.find(c => cnt[c] && okP(c)) || pcs.find(okP) || pcs[0]);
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
        const cur = S.view !== 'overview' && gs.find(g => g.label === S.libGroup && g.list.length) || latest || gs[0] || (gs[0] = { label: W + ' 01', order: 10, list: [] });
        const work = g => g.list.filter(x => !isRead(byCode[x.code])), rowOk = l => { const mk = l.find(x => x.kind !== 'lesson'); return mk && l.length > 1 && l.some(x => x.kind === 'lesson') ? mockDone(mk) || mk.class_done : l.every(x => x.attempts || x.class_done); }, /* có Mock lẫn Practice thì xong Mock là xong, giống khối Cần làm */
          sets = g => rowsOf(g).filter(n => n !== 'Lý thuyết').flatMap(n => { const l = work(g).filter(x => base(x.part) === n).map(x => byCode[x.code]); return n === 'Đề cương' ? l.map(x => [x]) : l.length ? [l] : []; }), isDone = g => { const l = sets(g); return l.length > 0 && l.every(rowOk); };
        /* Unit 03: Music, giống trang Học liệu; tên lấy từ khung chương trình (student_library trả names), chưa có thì chỉ ghi Unit */
        const nms = (L && L.names && L.names[pc]) || {}, titled = l => { const m = /^(?:Unit|Đề|Bài tập) 0*(\d+)$/.exec(l), t = (P.titles && P.titles[l]) || (m && nms[m[1]]); return t ? l + ': ' + t : l; };
        const rowsOf = g => { const out = g.list.some(x => base(x.part) === 'Lý thuyết') ? ['Lý thuyết'] : [], dp = /^Review/.test(g.label) ? LP.REVIEW_PARTS : (P.parts || []).map(base); dp.concat(g.list.map(x => base(x.part))).forEach(n => { if (n && n !== 'In-class' && !out.includes(n)) out.push(n); }); return out; };
        const rowsN = rowsOf(cur);
        /* Hàng mang tên chương trình (TN THPT, V-ACT, TOEIC) thì kèm số đề, giống trang Học liệu: "TN THPT 13" */
        const numbered = (n, g) => { const m = /^Đề 0*(\d+)$/.exec(g.label); return m && P.name === n ? n + ' ' + pad(+m[1]) : n; };
        const rowHtml = (n, g = cur, only) => {
          const nm = numbered(n, g);
          let list = g.list.filter(x => base(x.part) === n).sort((a, b) => a.part_order - b.part_order).map(x => byCode[x.code]);
          /* Đề cương có nhiều bài (Bài số 01, 02...): mỗi bài một hàng, không phải làm xong bài trước mới thấy bài sau */
          if (!only && n === 'Đề cương' && list.length > 1) return list.map((x, i) => rowHtml(n, g, x.code).replace(`<span class="lp-name">${esc(n)}</span>`, `<span class="lp-name">${esc(n)} ${pad(i + 1)}</span>`)).join('');
          if (only) list = list.filter(x => x.code === only);
          if (!list.length) return lite ? '' : `<div class="lp-row off"><span class="lp-name"${skA(nm)}>${esc(nm)}</span><span class="lp-off">Chưa mở</span></div>`;
          if (isRead(list[0])) return list.map(x => `<div class="lp-row"><span class="lp-name"${skA(nm)}>${esc(nm)}</span><span class="lp-bits"></span><a class="lp-btn" href="${esc(LMS.withStudent(new URL(x.page_path, location.href).href, S.code))}">Đọc bài</a></div>`).join('');
          const mk = list.find(x => x.kind !== 'lesson'), pr = list.find(x => x.kind === 'lesson');
          const taught = mk && mk.class_done && !mockDone(mk), todo = taught ? null : mk && pr ? (mockDone(mk) ? null : mk) : list.find(a => !a.attempts), a = taught ? mk : todo || list[list.length - 1], locked = todo && todo.is_open === false;
          const due = a.due_at ? new Date(a.due_at) : null, late = todo && due && due < now;
          const bits = []; list.forEach(x => { window.__gbAsg[x.code] = x; if (draftOf(x)) bits.push(draftTx(x)); if (x.first_score != null && x.first_total === 0) bits.push(`<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Xem điểm và nhận xét">Đã nộp</button>`); else if (x.first_score != null && x.kind === 'homework' && x.tries > 1 && x.last_score != null) ['Lần đầu <b>' + x.first_score + '/' + (x.first_total || x.question_count) + '</b>', 'Gần nhất <b>' + x.last_score + '/' + (x.last_total || x.first_total || x.question_count) + '</b>'].forEach(t => bits.push(`<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Đã làm ${x.tries} lần, bấm xem từng phần">${t}</button>`)); else if (x.first_score != null && !(x.kind === 'lesson' && mk && mk.tries > 1)) { const sc = `${list.filter(y => y.first_score != null).length > 1 ? (x.kind === 'homework' ? 'Thi thử' : 'Luyện tập') : 'Điểm'} <b>${x.first_score}/${x.first_total || x.question_count}</b>`; bits.push(x.kind === 'homework' ? `<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Xem lại bài đã nộp">${sc}</button>` : `<span>${sc}</span>`); } else if (wrOf(x)) bits.push(`<button type="button" class="lp-sc" data-res="${esc(x.code)}" title="Xem bài viết và nhận xét">${wrTx(wrOf(x))}</button>`); });
          if (todo && due) bits.push(`<span class="lp-due">Hạn <b>${pad(due.getDate())}/${pad(due.getMonth() + 1)}</b>${late ? ' <i class="asg-late">quá hạn</i>' : ''}</span>`);
          if (!todo && !bits.length) bits.push(`<span class="lp-ok">${taught ? 'Đã sửa trên lớp' : 'Đã làm'}</span>`);
          if (lite && bits.length > 1) bits.splice(0, bits.length, todo && due ? bits[bits.length - 1] : bits.find(x => x.includes('data-res')) || bits[0]); /* Tổng quan chỉ ghi một điều: hạn nộp hoặc điểm */
          const href = a.page_path ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(a.code)}`;
          const label = !todo && !taught ? 'Làm lại' : a.kind === 'lesson' ? (list.length > 1 && list[0] !== a ? 'Luyện tập' : 'Học bài') : draftOf(a) ? 'Làm tiếp' : 'Làm bài';
          window.__gbAsg[a.code] = a;
          if ((mk && pr || lyHref(list[0].page_path)) && !locked) { /* một file hai chế độ: bấm thì chọn Thi thử / Luyện tập */
            const hr = x => x.page_path ? LMS.withStudent(new URL(x.page_path, location.href).href, S.code) : `#${encodeURIComponent(S.code)}/${encodeURIComponent(x.code)}`;
            (window.__gbMode = window.__gbMode || {})[(mk || pr).code] = mk ? { n: nm, mock: hr(mk), prac: pr ? hr(pr) : '', pLock: pLock(pr), mDone: mockDone(mk), mPart: mockPart(mk), mDraft: draftTx(mk), code: mk.code, pDone: !!pr && !!pr.attempts } : { n: nm, prac: hr(pr), pLock: pLock(pr), code: pr.code, pDone: !!pr.attempts };
            return `<div class="lp-row${late ? ' late' : todo ? '' : ' done'}"><span class="lp-name"${skA(nm)}>${esc(nm)}</span><span class="lp-bits">${bits.join('<i class="asg-dot"></i>')}</span><button type="button" class="lp-btn${todo ? ' go' : ''}" data-mode-pick="${esc((mk || pr).code)}">${todo ? '' : '<i data-lucide="check"></i>'}${mk && !mockDone(mk) && (draftOf(mk) || mockPart(mk)) ? 'Làm tiếp' : !todo && !taught ? 'Làm lại' : 'Làm bài'}</button></div>`;
          }
          const btn = locked ? `<span class="lp-btn lock" title="Mở sau khi hoàn thành bài trước hoặc trong giờ học"><i data-lucide="lock"></i>Chưa mở</span>`
            : `<a class="lp-btn${todo ? ' go' : ''}" href="${esc(href)}">${todo ? '' : '<i data-lucide="check"></i>'}${label}</a>`;
          return `<div class="lp-row${late ? ' late' : todo ? '' : ' done'}"><span class="lp-name"${skA(nm)}>${esc(nm)}</span><span class="lp-bits">${bits.join('<i class="asg-dot"></i>')}</span>${btn}</div>`;
        };
        const gsN = c => ' ' + pad(c.slice(2)); /* luôn ghi đủ khối, 2 chữ số: Global Success 08 (Bảo yêu cầu 28/12/2026) */
        const pName = c => /^GS\d+$/.test(c) ? 'Global Success' + gsN(c) : /^GS\d+X$/.test(c) ? 'Extra Exercises' : (ALLP.find(x => x.code === c) || { name: c }).name;
        const placed = new Set(items.map(x => x.code)), thisWk = mondayKey(now); let other = asg.filter(a => !placed.has(a.code) && (a.week_start ? mondayKey(dOf(a.week_start)) : thisWk) === thisWk);
        const gn = /^GS(\d+)$/.exec(pc); if (isAll && gn) { const re = new RegExp('(?:gs|ac)0?' + gn[1] + '(?!\\d)'); other = other.filter(a => re.test(String(a.page_path || '').toLowerCase())); } /* Demo: chỉ bài của khối đang xem */
        const otherHtml = other.length ? `<div class="lp-other"><div class="lp-other-h">Bài khác tuần này</div>${other.map(a => asgRow(a)).join('')}</div>` : '';
        /* Tổng quan: luôn là Unit, Đề của tuần này, ghi cạnh tiêu đề, không có chỗ chọn bài khác (Bảo yêu cầu 28/12/2026); tối đa 4 hàng, còn lại xem ở Học liệu */
        const full = gs.filter(g => g.list.length), tabsOn = pcs.filter(c => (cnt[c] || c === pc) && !inPool(c));
        lite = true;
        const rows = rowsN.flatMap(n => rowHtml(n).split(/(?=<div class="lp-row)/)).filter(Boolean); lite = false;
        if (rows.length > 4) rows.sort((a, b) => /^<div class="lp-row done/.test(a) - /^<div class="lp-row done/.test(b)); /* bài chưa làm lên trước */
        const card = inPool(pc) ? '' : `<section class="fx-sec fx-de"><div class="fx-hd" data-fold="de"><h2><span class="fx-lg">Nội dung học tuần này: <b>${esc(full.length ? titled(cur.label) : P.name)}</b></span><span class="fx-sm">Bài học tuần này: <b>${esc(full.length ? cur.label : P.name)}</b></span></h2>${foldBtn('de', 'Nội dung học tuần này')}</div>
          <div id="fold-de"${isOpenF('de') ? '' : ' hidden'}>${tabsOn.length > 1 && (!isAll || prog === 'ac12' || prog === 'gs') ? `<div class="lp-progs fx-progs" role="tablist" aria-label="Chọn chương trình">${tabsOn.map(c => `<button type="button" role="tab" aria-selected="${c === pc}" class="${c === pc ? 'on' : ''}" data-lib-prog="${esc(c)}">${esc(pName(c))}</button>`).join('')}</div>` : ''}
          <div class="fx-rows">${rows.slice(0, 4).join('') || '<p class="fx-none">Chưa có bài.</p>'}</div>${rows.length > 4 ? `<button type="button" class="fx-more" data-fx-lib="${esc(pc + '|' + cur.label)}">Xem thêm ${rows.length - 4} bài</button>` : ''}</div></section>`;
        /* Trang Học liệu (Bảo chốt 27/12/2026): dãy ô số đủ mọi Đề, Unit, kì ôn thi, bấm ô nào thì bài của ô đó hiện ở dưới; ô chưa có bài thì mờ, không bấm được.
           Hàng chọn chương trình chỉ có khi lớp học từ hai chương trình đã có bài (lớp 12) */
        const tabsP = pcs.filter(c => cnt[c]), short = l => { const m = /^(Unit|Đề|Bài tập) 0*(\d+)$/.exec(l); return m ? `<i>${m[1]} </i>${pad(+m[2])}` : esc(l.replace(/^Review /, '')); };
        const numRow = l => `<div class="lb-nums" role="group" aria-label="Chọn ${esc(W)}">${l.map(g => g.list.length ? `<button type="button" class="lb-no${isDone(g) ? ' ok' : ''}${g === latest ? ' now' : ''}" data-lib-group="${esc(g.label)}" aria-pressed="${g === cur}" aria-label="${esc(titled(g.label))}${isDone(g) ? ', đã xong' : ''}${g === latest ? ', bài tuần này' : ''}" title="${esc(titled(g.label))}">${short(g.label)}</button>` : `<button type="button" class="lb-no" disabled aria-label="${esc(titled(g.label))}, chưa có bài" title="${esc(titled(g.label))}: chưa có bài">${short(g.label)}</button>`).join('')}</div>`;
        /* Điện thoại: chỉ thấy 5 ô, ô đang xem ở giữa, hai nút hai bên nhảy tới chỗ có bài kế tiếp (Bảo yêu cầu 27/12/2026); máy tính, iPad ẩn hai nút */
        const numNav = l => { const f = l.filter(g => g.list.length), i = f.indexOf(cur), go = (g, ic, t) => `<button type="button" class="lb-go" ${g ? `data-lib-group="${esc(g.label)}" title="${esc(titled(g.label))}"` : 'disabled'} aria-label="${esc(W)} ${t}"><i data-lucide="${ic}"></i></button>`; return `<div class="lb-nav">${/^(Unit|Đề|Bài tập)$/.test(W) ? `<span class="lb-w" aria-hidden="true">${W === 'Đề' ? 'Đề số' : W}</span>` : ''}${go(i > 0 && f[i - 1], 'chevron-left', 'trước')}${numRow(l)}${go(f[i + 1], 'chevron-right', 'sau')}</div>`; };
        const cs = sets(cur), okN = cs.filter(rowOk).length;
        const page = `<div class="student-lib-page"><section class="card lb-box">${tabsP.length > 1 ? `<div class="lp-progs" role="tablist" aria-label="Chọn chương trình">${tabsP.map(c => `<button type="button" role="tab" aria-selected="${c === pc}" class="${c === pc ? 'on' : ''}" data-lib-prog="${esc(c)}">${esc(pName(c))}</button>`).join('')}</div>` : ''}
          ${gs.length > 1 ? numNav(gs) : ''}
          ${full.length ? `<div class="fx-hd lb-hd"><h2>${esc(titled(cur.label))}</h2>${cs.length ? `<span class="${okN === cs.length ? 'ok' : ''}">${okN === cs.length ? 'Đã xong' : `Xong ${okN}/${cs.length} bài`}</span>` : ''}</div><div class="fx-rows">${rowsOf(cur).filter(x => cur.list.some(y => base(y.part) === x)).map(x => rowHtml(x)).join('')}</div>` : other.length ? '' : '<p class="fx-none">Chưa có bài.</p>'}${otherHtml}<!--old--></section></div>`;
        /* Ô Bài kế tiếp ở Tổng quan (Bảo yêu cầu 01/01/2027), chỉ cho kho đề TN THPT, V-ACT, TOEIC, IELTS; lớp khác giữ ô Cần làm: gom bài của mọi đề, mọi chương trình; bản Mock và Practice cùng phần tính là một bài */
        const nx = {}; items.forEach(x => { const a = byCode[x.code], n = base(x.part); if (!inPool(x.program) || isRead(a) || n === 'Lý thuyết' || n === 'In-class') return; const k = [x.program, x.group, n === P.name ? '' : n, n === 'Đề cương' ? x.code : ''].join('|'); (nx[k] = nx[k] || { pc: x.program, sk: n, g: x.group, go: x.group_order, po: x.part_order, l: [] }).l.push(a); });
        const next = Object.values(nx).map(x => ({ ...x, ok: rowOk(x.l) })).sort((a, b) => a.go - b.go || pcs.indexOf(a.pc) - pcs.indexOf(b.pc) || a.po - b.po);
        const np = pcs.filter(c => next.some(x => x.pc === c));
        const nextTabs = np.map(c => [c, pName(c), x => x.pc === c]);
        return { card, page, next, nextTabs, cur: (pc === 'TN' || pc === 'DGNL' ? items.filter(x => (x.program === 'TN' || x.program === 'DGNL') && x.group === cur.label) : cur.list).map(x => x.code), /* Cần làm vẫn gom TN THPT và V-ACT cùng số đề */ all: asg.every(a => placed.has(a.code)) };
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
      /* IELTS / TOEIC / AC12: ghi chú cố định dưới tiêu đề khung tuần + các hàng cố định theo kỹ năng hoặc loại đề (nhận từ trường skill, đường dẫn hoặc tên bài) */
      const WK_ROWS = {
        ielts: [['Reading', 'book-open', /reading/], ['Listening', 'headphones', /listening/], ['Writing', 'pencil-line', /writing/]],
        toeic: [['Listening', 'headphones', /listening/], ['Reading', 'book-open', /reading/]],
        ac12: [['TN THPT', 'graduation-cap', /-tn-|tn thpt/], ['ĐGNL V-ACT', 'clipboard-check', /dgnl|đgnl|v-act/], ['Ôn thi Học kì', 'notebook-pen', /-(ck|gk|hk)\d|học k[ìỳ]|hoc ki|cuối k[ìỳ]|giữa k[ìỳ]|ôn thi/]],
        gs: [['Ôn thi Học kì', 'notebook-pen', /-(ck|gk|hk)\d|học k[ìỳ]|hoc ki|cuối k[ìỳ]|giữa k[ìỳ]|ôn thi/]]
      };
      const rowsOf = a => { const t = ((a.skill || '') + ' ' + (a.page_path || '') + ' ' + (a.name || '')).toLowerCase(); const rs = WK_ROWS[prog] || [], last = rs.length - 1; /* AC12: hàng Ôn thi Học kì ưu tiên trước, vì tên bài ôn thi có thể chứa TN/ĐGNL */ if (last >= 0 && rs[last][0] === 'Ôn thi Học kì' && rs[last][2].test(t)) return last; return rs.findIndex(r => r[2].test(t)); };
      const weekNote = isLesson => !WK_ROWS[prog] || prog === 'gs' ? '' : `<p class="week-note">${isLesson ? 'Làm lại được nhiều lần.' : 'Làm đủ các phần để quy đổi band.'}</p>`;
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
      const weekOnlyPreview = (kind, label) => {
        const isLesson = kind === 'lesson', row = materialMap[currentMaterialWeek] || { lessons: [], homeworks: [], lessonAsg: [], homeworkAsg: [] };
        const links = (row[isLesson ? 'lessons' : 'homeworks'] || []).filter(x => x && (x.url || x.title)), assignments = row[isLesson ? 'lessonAsg' : 'homeworkAsg'] || [];
        const start = dOf(currentMaterialWeek);
        const weekNo = 1 + Math.round((new Date(start.getFullYear(), start.getMonth(), start.getDate()) - BASE_MONDAY) / (7 * 864e5));
        const body = weekBody(isLesson, assignments, links, `<div class="text-sm text-slate-500">Tuần này chưa có ${isLesson ? 'bài học' : 'bài tập'}.</div>`);
        return fold(isLesson ? 'mat' : 'hw', label, `Tuần ${pad(weekNo)}`, false, weekNote(isLesson) + body);
      };
      const matWeekHtml = weekOnlyPreview('lesson', 'Bài học');
      const hwWeekHtml = weekOnlyPreview('homework', 'Bài tập');


      /* Lịch sử: các con số ở trên, dưới là buổi học của một tháng, bấm ‹ › để đổi tháng */
      const mName = m => 'Tháng ' + m.slice(5) + (m.slice(0, 4) === todayKey.slice(0, 4) ? '' : '/' + m.slice(0, 4));
      const hMs = S.histMs = [...new Set(past.map(x => x.date.slice(0, 7)))].sort(); if (!hMs.includes(S.histM)) S.histM = hMs[hMs.length - 1] || '';
      const hList = past.filter(x => x.date.slice(0, 7) === S.histM);
      const histHtml = `<section class="fx-sec" id="student-history">${numsHtml}<div class="fx-hd"><h2>${S.histM ? mName(S.histM) : 'Buổi đã học'}</h2>${pager('hist', 'Tháng', hMs.indexOf(S.histM), hMs.length, hMs.map(mName))}</div><div class="fx-rows">${hList.map(s => { const st = STATUS[s.status] || STATUS.planned, at = attTag(s); return `<div class="fx-row fx-hs"><b>${fmtDay(s.date)}</b><span>${tmr(s)}</span><span class="fx-tags">${s.status === 'done' && at ? '' : `<span class="tag ${st[1]}">${st[0]}</span>`}${at}</span></div>`; }).join('') || '<p class="fx-none">Chưa có buổi học nào.</p>'}</div></section>`;

      /* Học phí: mỗi lần một tháng, bấm ‹ › để đổi tháng */
      const vnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
      const tuitionHistoryContent = () => {
        const l = S.tuitionHistory; if (l === null) return '<p class="fx-none">Đang tải học phí…</p>'; if (!l.length) return '<p class="fx-none">Chưa có thông tin học phí.</p>';
        S.feeMs = l.map(x => x.month); if (!S.feeMs.includes(S.feeM)) S.feeM = S.feeMs[S.feeMs.length - 1];
        const row = l.find(x => x.month === S.feeM), owe = l.filter(x => x.month < S.feeM && x.fee > x.paid), old = owe.reduce((a, x) => a + x.fee - x.paid, 0), kv = (n, v, c) => `<div class="fx-row"><b>${n}</b><span class="${c || ''}">${v}</span></div>`;
        return `<div class="fx-hd"><h2>${mName(S.feeM)}</h2>${pager('fee', 'Tháng', S.feeMs.indexOf(S.feeM), l.length, S.feeMs.map(mName))}</div><div class="fx-rows">${kv('Tình trạng', `<span class="tag ${tuiTone(row.status)}">${esc(row.status)}</span>`)}${row.fee ? kv('Học phí', vnd(row.fee)) + kv('Đã đóng', vnd(row.paid)) + (row.fee > row.paid ? kv('Còn lại', vnd(row.fee - row.paid), 'neg') : '') : ''}${kv('Còn thiếu tháng trước', old ? `${vnd(old)} (${owe.map((x, i) => (i ? '' : 'tháng ') + x.month.slice(5)).join(', ')})` : vnd(0), old ? 'neg' : '')}${row.paid_on ? kv('Ngày đóng', new Date(row.paid_on + 'T00:00:00').toLocaleDateString('vi-VN')) : ''}</div>`;
      };
      const tuitionHistoryHtml = `<section class="fx-sec" id="tuition-history-list">${tuitionHistoryContent()}</section>`;
      /* Cần làm: bài còn hạn (gần nhất trước), bài đang làm dở, rồi mới tới bài quá hạn trong 30 ngày */
      const keyOf = a => LMS.paperPath(a.page_path).replace(/-(mock|practice|lesson)(?=\.html)/i, ''), seen = {};
      const open1 = asg.filter(a => a.page_path && a.is_open !== false && !isRead(a) && !mockDone(a)), twin = a => asg.find(x => x !== a && x.page_path && x.kind !== a.kind && keyOf(x) === keyOf(a));
      const rank = a => { const t = a.due_at ? new Date(a.due_at) : null; return t && t >= now ? 0 : draftOf(a) && !a.class_done ? 1 : t && !a.class_done && now - t < 30 * 864e5 ? 2 : 9; }; /* đề test không có hạn, em chủ động làm ở Học liệu nên không nhắc ở đây (Bảo yêu cầu 01/01/2027) */
      const uniq = l => l.filter(a => { const k = keyOf(a), t = twin(a); if (seen[k] || (a.kind === 'lesson' && t)) return false; seen[k] = 1; return true; });
      const nTabs = (libBox && libBox.nextTabs) || [], nUp = a => a && a.is_open !== false && a.page_path, nDue = x => x.l.some(a => nUp(a) && !isRead(a) && !mockDone(a) && rank(a) < 9), nL = (libBox && libBox.next) || [],
        /* Bài trong tuần (Bảo chốt 02/01/2027, không dùng chữ mục tiêu vì nghe nặng): đặt ở Sửa lớp, week_goal {n: số bài mỗi loại, on: các loại được tick}, chưa đặt thì không hiện.
           Loại là TN, DGNL, IE:Reading... Đếm bài em tự nộp từ thứ Hai, nộp đủ bản Practice cũng tính, làm lại cũng tính, đề lớp sửa không tính; mỗi loại đếm tối đa n. Hết đề mới thì gợi ý làm lại (đề em chưa tự làm trước, rồi đề làm lâu nhất), Writing không làm lại.
           Cách đếm phải giống progHtml ở parent.html */
        wkG = d.week_goal || {}, wkN = Number(wkG.n) || 0, wk0 = mondayKey(now), full = a => !!a && (a.parts_total > 0 ? (a.parts_done || 0) >= a.parts_total : a.attempts > 0), nMk = x => x.l.find(a => a.kind === 'homework'),
        wkAt = x => { const m = nMk(x), p = m && /-Mock$/.test(m.code) && asg.find(a => a.code === m.code.replace(/-Mock$/, '-Practice')); return m && (full(m) || full(p)) ? String(m.last_at || (p && p.last_at) || '') : ''; }, wkIn = x => { const at = wkAt(x); return !!at && ymd(new Date(at)) >= wk0; },
        nUnit = x => x.l.find(a => a.kind !== 'lesson' && !mockDone(a)) || x.l.find(a => !a.attempts), nKey = x => /^(IE|TO)$/.test(x.pc) ? x.pc + ':' + x.sk : x.pc,
        wkP = !wkN ? [] : (wkG.on || []).flatMap(k => {
          const E = nL.filter(x => nKey(x) === k), dn = E.filter(wkIn).slice(0, wkN), wr = /Writing$/.test(k), un = E.filter(x => !x.ok && !wkIn(x) && nUp(nUnit(x))).map(x => ({ x, a: nUnit(x) })),
            re = E.filter(x => x.ok && !wkIn(x) && nUp(nMk(x)) && !(wr && wkAt(x))).sort((p, q) => wkAt(p).localeCompare(wkAt(q))).map(x => ({ x, a: nMk(x), re: !!wkAt(x) }));
          return dn.map(x => ({ x, a: nMk(x), ok: 1 })).concat(un.concat(re).slice(0, wkN - dn.length));
        }), wkS = wkP.filter(z => !z.ok), nWk = wkP.length - wkS.length,
        /* mở trang: chương trình có bài gấp (còn hạn, làm dở) trước, rồi bài trong tuần, không thì chương trình của lớp còn bài chưa làm */
        nFirst = nL.find(nDue) || (wkS[0] && wkS[0].x) || nTabs.map(t => nL.find(x => !x.ok && t[2](x))).find(Boolean),
        nTab = nTabs.find(x => x[0] === S.todoF) || (nFirst && nTabs.find(x => x[2](nFirst))) || nTabs[0], nPool = new Set(nL.flatMap(x => x.l.map(a => a.code))), nAll = nL.filter(x => !nTab || nTab[2](x)), nIn = new Set(nAll.flatMap(x => x.l.map(a => a.code)));
      const wkTx = !wkP.length ? '' : wkS.length ? `Tuần này đã làm <b>${nWk}/${wkP.length}</b> bài` : `Tuần này đã làm đủ <b>${nWk}</b> bài`;
      S.wk = { p: wkP, tx: wkTx, pool: nL.length > 0 }; /* cửa sổ Thông báo (revPopup) dùng lại đúng danh sách này */
      /* bài có hạn, đang làm dở đứng đầu; sau đó là bài chưa làm trong kho, đề nhỏ trước */
      const todos = uniq(open1.filter(a => rank(a) < 9 && (!nPool.has(a.code) || nIn.has(a.code))).sort((a, b) => rank(a) - rank(b) || String(a.due_at || '').localeCompare(String(b.due_at || '')) || String(a.page_path).localeCompare(String(b.page_path))).concat(nAll.filter(x => !x.ok).map(x => x.l.find(a => a.kind !== 'lesson' && !mockDone(a)) || x.l.find(a => !a.attempts)).filter(a => a && a.is_open !== false && a.page_path)));
      /* Đang giờ học: phần giáo viên chọn ở Lịch dạy đứng đầu khối này (RPC student_buoi), hết giờ thì tự về Cần làm */
      const inCls = liveS() ? S.buoi || [] : [];
      S.todoN = inCls.length || todos.length; S.todoI = Math.min(S.todoI, Math.max(0, S.todoN - 1));
      const nextDay = a => { const k = (a.session_dates || []).slice().sort().find(x => x >= ymd(now)); if (!k) return ''; const x = dOf(k); return `Buổi ${DAY[x.getDay()]}, ${pad(x.getDate())}/${pad(x.getMonth() + 1)}`; };
      const todoHtml = (() => {
        if (inCls.length) {
          const b = inCls[S.todoI], no = (/\d+/.exec(b.g || '') || [''])[0], nm = !b.sk || b.sk === 'Đề' ? b.g : (b.sk + ' ' + no).trim(), P = b.p || [];
          const go = b.path ? LMS.withStudent(new URL(b.path + (P.length && !/-lesson\.html/.test(b.path) ? (b.path.includes('?') ? '&' : '?') + 'p=' + P[0] + (/^soan\//.test(b.path) ? '&b=1' : '') : ''), location.href).href, S.code) : '';
          return `<section class="fx-box fx-todo" aria-label="Bài đang học"><div class="fx-bh"><span>Bài đang học ${inCls.length > 1 ? (S.todoI + 1) + '/' + inCls.length : ''}</span>${pager('todoI', 'Bài', S.todoI, inCls.length)}</div><div class="fx-bb"><div><b${skA(nm)}>${esc(nm)}</b><p>${esc(P.length ? String(b.n || '').split(' · ').pop() : 'Cả đề')}</p></div>${go ? `<a class="fx-btn" href="${esc(go)}">Vào làm bài</a>` : ''}</div></section>`;
        }
        const pool = nAll.length > 0, lab = pool ? 'Bài kế tiếp' : 'Cần làm', pg = pager('todoI', 'Bài', S.todoI, todos.length);
        /* Bảo chốt mẫu 01/01/2027: chọn chương trình, một bài gợi ý làm tiếp, tiến độ, Chọn đề khác mở khung các đề chưa làm (IELTS, TOEIC chia theo kỹ năng) */
        const sIn = pool ? wkS.filter(z => nAll.includes(z.x)).map(z => z.a) : [], a0 = todos[0] && (rank(todos[0]) < 9 || !sIn.length) ? todos[0] : sIn[0], a = pool ? todos.concat(sIn).find(x => x.code === S.todoA) || a0 : todos[S.todoI], picked = pool && a && a !== a0, again = !!a && wkS.some(z => z.re && z.a === a);
        /* khung xổ: bài trong tuần của mọi loại được tick, rồi các đề khác chưa làm của chương trình đang chọn */
        const rest = todos.filter(t => !wkS.some(z => z.a === t)), nmT = t => shortName(t).replace(/^ĐGNL/, 'V-ACT');
        const pk = {}; if (pool) { nAll.forEach(x => { const t = !x.ok && rest.find(y => x.l.includes(y)); if (!t) return; const k = /^(Reading|Listening|Writing|Speaking)$/.test(x.sk) ? x.sk : ''; (pk[k] = pk[k] || []).push([t.code, (/\d+/.exec(x.g) || [x.g])[0], shortName(t)]); }); const inP = new Set(Object.values(pk).flat().map(x => x[0])), more = rest.filter(x => !inP.has(x.code)); if (more.length) pk['+'] = more.map(x => [x.code, shortName(x), shortName(x)]); }
        const cell = ([c, t, n]) => `<button type="button" data-todo-a="${esc(c)}" aria-label="${esc(n)}"${a && c === a.code ? ' aria-current="true"' : ''}>${esc(t)}</button>`;
        const wkRows = wkP.map(z => { const nm = `<b${skA(shortName(z.a))}>${esc(nmT(z.a))}</b>`; return z.ok ? `<div class="fx-pw">${nm}<span class="ok">Đã làm</span></div>` : `<button type="button" class="fx-pw" data-todo-a="${esc(z.a.code)}" data-todo-p="${esc(z.x.pc)}"${z.a === a ? ' aria-current="true"' : ''}>${nm}<span>${z.a === a ? 'Đang chọn' : z.re ? 'Làm lại' : 'Chọn'}</span></button>`; }).join('');
        const xT = wkS.length + rest.length > 1 ? 'Chọn đề khác' : wkP.length > 1 ? 'Xem bài' : '', pkL = Object.entries(pk), pick = pool && xT && S.todoM ? `<div class="fx-pk" role="group" aria-label="Bài trong tuần và đề chưa làm">${wkRows ? `<p>Bài tuần này</p>${wkRows}` : ''}${pkL.length ? `<p>${wkRows ? (nTabs.length > 1 ? esc(nTab[1]) + ', đề khác chưa làm' : 'Đề khác chưa làm') : 'Chọn đề chưa làm'}</p>` : ''}${pkL.map(([k, l]) => `<div class="fx-pq${k === '+' ? ' allq' : k ? ' kn' : ''}">${k && k !== '+' ? `<b${skA(k)}>${esc(k)}</b>` : ''}<div>${l.map(cell).join('')}</div></div>`).join('')}</div>` : '';
        const hd = !pool ? `<span>Cần làm ${todos.length > 1 ? (S.todoI + 1) + '/' + todos.length : ''}</span>` : nTabs.length > 1 ? `<div class="fx-tf" role="group" aria-label="Chọn chương trình">${nTabs.map(([k, t]) => `<button type="button" data-todo-f="${esc(k)}" aria-pressed="${k === nTab[0]}">${esc(t)}</button>`).join('')}</div>` : `<span>${esc(nTab[1])}</span>`;
        const prg = !pool ? '' : `${wkP.length ? `<div class="fx-bar" aria-hidden="true"><i style="width:${nWk / wkP.length * 100}%"></i></div>` : ''}<div class="fx-pt"><span>${wkTx}</span>${xT ? `<button type="button" class="fx-btn" data-todo-x aria-expanded="${!!pick}">${xT}</button>` : ''}</div>${pick}`;
        if (!a) return `<section class="fx-box fx-todo${pool ? ' has-tf' : ''}" aria-label="${lab}"><div class="fx-bh">${hd}</div><div class="fx-bb"><div><b>${nAll.length ? 'Đã làm hết bài' : 'Không có bài phải nộp'}</b><p>${nAll.length ? 'Chọn đề bất kỳ để làm lại' : 'Tự chọn đề để luyện ở Học liệu'}</p></div>${libBox ? '<button type="button" class="fx-btn" data-student-view="library">Học liệu</button>' : ''}</div>${prg}</section>`;
        const due = a.due_at ? new Date(a.due_at) : null, late = due && due < now, pr = a.kind !== 'lesson' && twin(a), hr = x => LMS.withStudent(new URL(x.page_path, location.href).href, S.code);
        const sub = again ? (picked ? 'Đề em chọn' : 'Gợi ý làm lại') : due ? `${late ? 'Quá hạn' : 'Hạn'} ${pad(due.getDate())}/${pad(due.getMonth() + 1)}` : draftTx(a) || (mockPart(a) ? `Đã nộp ${mockPart(a)} phần` : pool ? (picked ? 'Đề em chọn' : 'Gợi ý làm tiếp') : nextDay(a) || 'Chưa làm');
        const subP = `<p class="${late ? 'late' : ''}">${sub}</p>`, lb = again ? 'Làm lại' : draftOf(a) || mockPart(a) ? 'Làm tiếp' : a.kind === 'lesson' ? 'Học bài' : 'Làm bài';
        if (pr) (window.__gbMode = window.__gbMode || {})[a.code] = { n: shortName(a), mock: hr(a), prac: hr(pr), pLock: pLock(pr), mDone: mockDone(a), mPart: mockPart(a), mDraft: draftTx(a), code: a.code, pDone: !!pr.attempts };
        return `<section class="fx-box fx-todo${pool ? ' has-tf' : ''}" aria-label="${lab}"><div class="fx-bh">${hd}${pool ? '' : pg}</div><div class="fx-bb"><div>${pool ? subP : ''}<b${skA(shortName(a))}>${esc(shortName(a).replace(/^ĐGNL/, 'V-ACT'))}</b>${pool ? '' : subP}</div>${pr && !again && !draftOf(a) ? `<button type="button" class="fx-btn" data-mode-pick="${esc(a.code)}">${lb}</button>` : `<a class="fx-btn" href="${esc(hr(a))}">${lb}</a>`}</div>${prg}</section>`;
      })();
      /* lý thuyết em bấm Lưu bài: chỉ giữ số đề, mở ra là bản mới nhất */
      const lySaved = (S.saved || []).length ? fold('lysave', 'Lý thuyết đã lưu', `${S.saved.length} bài`, false, S.saved.map(x => `<div class="fx-lr"><span>${esc(String(x.t || 'Bài ' + x.d).replace(/ - /g, ' · '))}</span><a class="fx-link" href="soan/de-lesson.html?d=${Number(x.d)}&s=${encodeURIComponent(S.code)}">Mở</a></div>`).join('')) : '';
      const views = {
        overview: `<div class="fx-two">${nextHtml}${todoHtml}</div>${monthNums}<div class="fx-two fx-low">${libBox ? libBox.card : matWeekHtml + hwWeekHtml}${libBox && kdTabs(prog).length ? `<section class="fx-sec fx-kind" id="kind-box" data-prog="${prog}"${S.kd ? ' hidden' : ''}><div class="fx-hd"><h2>Điểm cần cải thiện</h2></div></section>` : ''}</div>${foldBox}<div id="fx-fee" hidden></div>`,
        library: libBox ? libBox.page.replace('<!--old-->', () => lySaved + (libBox.all && !weeks.some(w => (w.lessons || []).concat(w.homeworks || []).some(x => x && (x.url || x.title))) ? '' : `<details class="lb-old"><summary>Bài theo tuần (cũ)</summary>${matHtml}${hwHtml}</details>`)) : lySaved,
        lessons: matHtml,
        homework: hwHtml,
        vocab: '<section class="card g-vocab"><div id="vocab-root"></div></section>',
        /* Lịch và học phí: ba phần thu gọn (Bảo chốt 27/12/2026), trước là ba tab riêng */
        info: fold('cal', 'Lịch học', nexts[0] ? `Buổi tới ${fmtDay(nexts[0].date)}<i class="fx-w"> lúc ${esc(nexts[0].start)}</i>` : 'Chưa có lịch', false, schedHtml) + fold('hist', 'Buổi đã học', `${doneUp} buổi`, false, histHtml) + fold('fee', 'Học phí', `<i id="fee-sum">${feeSum()}</i>`, false, tuitionHistoryHtml)
      };
      const view = views[S.view] ? S.view : 'overview';
      const viewTitle = { overview:'<span class="t-desk">Hello, ' + esc(titleCaseName(d.student_name)) + '!</span><span class="t-mob">Tổng quan</span>', library:'Học liệu', lessons:'Bài học', homework:'Bài tập về nhà', vocab:'Sổ từ vựng', info:'Lịch và học phí' }[view] || 'Tổng quan';
      const navItem = (key, label) => `<button type="button" class="${view === key ? 'active' : ''}" data-student-view="${key}" ${view === key ? 'aria-current="page"' : ''}><span>${label}</span></button>`;
      const drive = /^(library|lessons)$/.test(view) && isHttp(cls.drive_url) ? `<a class="fx-link" href="${esc(cls.drive_url)}" target="_blank" rel="noopener">Drive bài giảng</a>` : '';
      /* Vẽ lại #app sẽ xoá các nút đang nằm trong thanh trên: giữ lại để gắn vào thanh mới */
      const barBtns = S.barBtns || (S.barBtns = {}); ['btn-mode','btn-theme'].forEach(id => { barBtns[id] = $(id) || barBtns[id]; });
      const demoBar = isAll ? `<div class="demo-prog" role="tablist" aria-label="Xem thử theo chương trình"><span>Xem thử:</span>${window.GBLibPrograms.DEFAULT_PROGRAMS.filter(x => !/^(TN|DGNL)$/.test(x.code)).map(x => { const k = x.code, on = k === libPc || libPc === k + 'X' || (k === 'GS12' && prog === 'ac12'); /* GS12 gồm cả TN THPT và V-ACT: chọn trong khung kho */ return `<button type="button" role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-lib-prog="${k}">${k.replace(/^GS(\d+)$/, (m, n) => 'AC' + String(n).padStart(2, '0'))}</button>`; }).join('')}</div>` : ''; /* mã 0001: máy tính nằm trên thanh đầu trang, điện thoại là hàng riêng dưới menu (.m-demo) */
      $('app').innerHTML = `<div class="student-shell student-shell-inner-tabs"><div class="student-welcome"><div class="student-welcome-left"><a class="logo-home" href="#" data-student-home aria-label="Về trang tổng quan"><img class="student-welcome-logo" src="logo-wordmark.png" alt="gblearninghub"></a><span class="student-welcome-brand-divider" aria-hidden="true"></span></div><div class="student-welcome-title"><h1>${viewTitle}</h1>${demoBar}<p>Khu vực học tập của bạn</p></div><div class="student-welcome-right"><div class="student-welcome-actions">${drive}<span class="fx-who"><b><span class="fx-lg">${esc(titleCaseName(d.student_name))}</span><span class="fx-sm">${esc(titleCaseName(d.student_name).trim().split(/\s+/).slice(-2).join(' '))}</span></b><span>${esc(cls.name)}</span></span></div><div class="student-welcome-tools"></div></div></div><aside class="student-sidebar" aria-label="Điều hướng học viên"><div class="student-brand"><a class="logo-home" href="#" data-student-home aria-label="Về trang tổng quan"><img src="logo-wordmark.png" alt="gblearninghub"></a></div><nav class="student-nav">${navItem('overview','Tổng quan')}${libBox ? navItem('library','Học liệu') : navItem('lessons','Bài học') + navItem('homework','Bài tập')}${navItem('vocab','<span class="t-desk">Sổ từ vựng</span><span class="t-mob">Từ vựng</span>')}${navItem('info','Lịch và học phí')}</nav></aside><div class="student-workspace "><div class="m-stick">${demoBar && `<div class="m-demo">${demoBar}</div>`}${drive}</div><section class="student-main " aria-label="Nội dung học tập"><div class="student-main-content fx fx-${view} ${view === 'lessons' || view === 'homework' ? 'student-library-content' : ''}"><div class="student-main-section ${view === 'lessons' || view === 'homework' ? 'student-library-view' : ''}">${views[view]}</div></div></section></div></div>`; icons(); drawKinds();
      { const n = document.querySelector('.lb-nums'), b = n && n.querySelector('[aria-pressed="true"]'); if (b) n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; } /* hàng ô không xuống hàng: màn hẹp thì vuốt ngang, ô đang xem luôn nằm trong tầm mắt */
      const tools = document.querySelector('.student-welcome-tools');
      if (tools) ['btn-mode','btn-theme'].forEach(id => { const el = barBtns[id]; if (el) tools.appendChild(el); });
      { const th = $('btn-theme'); if (th) th.hidden = false; }
      const curMonth = selMonth;
      const firstM = sess.map(x => String(x.date || '').slice(0,7)).filter(m => /^\d{4}-\d{2}$/.test(m) && m <= curMonth).sort()[0] || curMonth, monthsAll = [];
      for (let c = new Date(Number(firstM.slice(0,4)), Number(firstM.slice(5,7)) - 1, 1), e = new Date(Number(curMonth.slice(0,4)), Number(curMonth.slice(5,7)) - 1, 1); c <= e && monthsAll.length < 36; c.setMonth(c.getMonth() + 1)) monthsAll.push(`${c.getFullYear()}-${pad(c.getMonth()+1)}`);
      Promise.all([S.c.rpc('student_tuition_status', { p_student_code: S.code, p_month: curMonth }), Promise.all(monthsAll.map(m => S.c.rpc('student_tuition_amounts', { p_student_code: S.code, p_month: m }).then(x => ({ m, row: Array.isArray(x.data) ? x.data[0] : x.data, err: x.error }))))]).then(([r, ams]) => {
        if (S.data !== d) return;
        const row = Array.isArray(r.data) ? r.data[0] : r.data;
        if (r.error || !row) { popTuition({ code: S.code, none: true }); return; }
        const date = row.paid_on ? new Date(row.paid_on + 'T00:00:00').toLocaleDateString('vi-VN') : '';
        const money = ams.filter(x => x.row && !x.err), cur = money.find(x => x.m === curMonth), old = money.filter(x => x.m < curMonth).reduce((a, x) => a + Math.max(Number(x.row.fee) - Number(x.row.paid), 0), 0);
        const rest = old + (cur ? Math.max(Number(cur.row.fee) - Number(cur.row.paid), 0) : 0);
        popTuition({ code: S.code, month: curMonth, status: row.status, date, old, rest });
        /* Tổng quan chỉ nhắc học phí khi còn tiền chưa đóng */
        const el = $('fx-fee'); if (el && rest > 0) { const c = cur && cur.row; el.innerHTML = fold('due', 'Học phí', 'Còn ' + vnd(rest), true, `${c ? fr('Học phí tháng ' + curMonth.slice(5), vnd(Number(c.fee))) + fr('Đã đóng', vnd(Number(c.paid))) : ''}${old ? fr('Còn thiếu tháng trước', vnd(old), 'neg') : ''}${fr('Tổng còn thiếu', vnd(rest), 'neg')}<div class="fx-dt"><button type="button" class="fx-link" data-student-view="tuition">Xem chi tiết</button></div>`); el.hidden = false; }
      }).catch(() => { if (S.data === d) popTuition({ code: S.code, none: true }); });
      if (S.view === 'vocab' && window.GBVocabTab) GBVocabTab.mount($('vocab-root'), { c: S.c, code: S.code });
      if (S.view === 'info' && S.tuitionHistory === null && !S.tuitionHistoryLoading) {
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
          const list = $('tuition-history-list'); if (list) { list.innerHTML = tuitionHistoryContent(); if (window.lucide) lucide.createIcons(); }
        }).catch(() => {
          if (S.code !== codeAtRequest || S.data !== d) return;
          S.tuitionHistory = []; S.tuitionHistoryLoading = false;
          const list = $('tuition-history-list'); if (list) { list.innerHTML = tuitionHistoryContent(); if (window.lucide) lucide.createIcons(); }
        });
      }
      (LMS.isTeacherNow ? LMS.isTeacherNow() : Promise.resolve(false)).then(ok => { const b = $('btn-class'); if (ok && b && S.data === d) { b.href = 'class.html?class=' + encodeURIComponent(cls.code); b.classList.remove('hidden'); document.querySelectorAll('a.logo-home[data-student-home]').forEach(l => { l.href = 'index.html#overview'; l.removeAttribute('data-student-home'); l.setAttribute('aria-label', 'Về trang tổng quan'); }); } });
    }

    /* ---------- Dạng bài cần luyện: tỉ lệ đúng 14 ngày qua của từng dạng, so với 6 tuần trước đó; chỉ bài của chính em ---------- */
    const kdTabs = pg => GBKinds.tabsFor(pg, (S.lib || {}).more), KD_CR = GBKinds.CR;
    async function loadKinds(code) {
      if (!kdTabs((S.data || {}).program).length && code !== '0001') return;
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
            const d = m[k.t] = m[k.t] || { t: k.t, n: 0, ok: 0, no: 0, n0: 0, ok0: 0, p: {}, q: {} };
            if (new Date(x.at) < from) { d.n0++; if (v === 1) d.ok0++; const z = d.q[c.t] = d.q[c.t] || { t: c.t, code: x.code, at: x.at, n: 0, ok: 0, no: 0 }; z.n++; if (v === 1) z.ok++; if (v === 2) z.no++; if (x.at > z.at) z.at = x.at; return; }
            d.n++; if (v === 1) d.ok++; if (v === 2) d.no++;
            const z = d.p[c.t] = d.p[c.t] || { t: c.t, code: x.code, at: x.at, n: 0, ok: 0 }; z.n++; if (v === 1) z.ok++;
          }));
        });
        const out = {}, old = S.kdOld = {};
        Object.keys(tabs).forEach(t => {
          const l = Object.values(tabs[t]).filter(d => d.n).map(d => ({ ...d, v: Math.round(100 * d.ok / d.n), o: d.n0 ? Math.round(100 * d.ok0 / d.n0) : null, p: Object.values(d.p).sort((x, y) => y.at.localeCompare(x.at)) })).sort((x, y) => x.v - y.v || y.n - x.n);
          if (l.length) { out[t] = l; const at = l.map(d => d.p[0].at).sort().pop(); if (at > last) { last = at; S.kdTab = t; } }
          else { /* 14 ngày qua chưa có bài phần này: lấy đúng bài làm gần nhất, ghi kèm ngày (Bảo duyệt mẫu 28/12/2026) */
            const pp = Object.values(tabs[t]).flatMap(d => Object.values(d.q)), new1 = pp.sort((x, y) => y.at.localeCompare(x.at))[0]; if (!new1) return;
            out[t] = Object.values(tabs[t]).filter(d => d.q[new1.t]).map(d => { const z = d.q[new1.t]; return { t: d.t, n: z.n, ok: z.ok, no: z.no, v: Math.round(100 * z.ok / z.n), o: null, p: [z] }; }).sort((x, y) => x.v - y.v || y.n - x.n); old[t] = new1;
          }
        });
        if (!last) S.kdTab = Object.keys(old).sort((x, y) => old[y].at.localeCompare(old[x].at))[0] || S.kdTab;
        /* Writing, Speaking: band từng tiêu chí của bài chấm mới nhất, so với bài chấm trước */
        ['Writing', 'Speaking'].forEach(t => {
          const g = S.grades.filter(x => x.skill === t.toLowerCase() && (x.criteria || x.band != null)).sort((x, y) => String(y.graded_at).localeCompare(String(x.graded_at))); if (!g.length) return;
          const b = (x, k) => x && (k ? (x.criteria || {})[k] : x.band) != null ? Number(k ? x.criteria[k] : x.band) : null, cr = KD_CR[t].filter(([k]) => b(g[0], k) != null);
          const l = (cr.length ? cr : [['', 'Band chung']]).map(([k, n]) => ({ t: n, band: b(g[0], k), o: b(g[1], k), src: cleanName(g[0].name) || 'Chấm ngày ' + new Date(g[0].graded_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) })).filter(x => x.band != null).sort((x, y) => x.band - y.band); if (l.length) out[t] = l;
        });
        S.kd = out; if (!out[S.kdTab]) S.kdTab = Object.keys(out)[0] || ''; S.kdOpen = ''; drawKinds();
      } catch (e) { /* không lấy được thì ẩn khung, các phần khác vẫn chạy */ }
    }
    /* Tổng quan chỉ hiện ba dạng yếu nhất, bấm ‹ › để đổi kỹ năng, bấm Xem tất cả thì hiện đủ mọi dạng kèm số liệu */
    function drawKinds() {
      const box = $('kind-box'); if (!box || !S.kd) return;
      const kd = S.kd, tabs = kdTabs(box.dataset.prog); box.hidden = !tabs.some(t => kd[t]); if (box.hidden) return;
      const cur = tabs.includes(S.kdTab) ? S.kdTab : tabs.find(t => kd[t]), l = kd[cur] || [], old = l.length && S.kdOld[cur], graded = /^(Writing|Speaking)$/.test(cur), isBand = l.some(d => d.band != null), asg = (S.data && S.data.assignments) || [], every = S.kdAll;
      const row = d => {
        const w = isBand ? d.band / 9 * 100 : d.v, k = d.o == null ? null : isBand ? d.band - d.o : d.v - d.o, u = isBand ? '' : '%', open = S.kdOpen === cur + '|' + d.t, tag = isBand ? 'div' : 'button', val = isBand ? 'Band ' + d.band.toFixed(1) : d.v + '%';
        const more = [isBand ? esc(d.src) : d.p.length === 1 && !d.no ? '' : `Đúng ${d.ok}/${d.n} câu${d.no ? ', bỏ trống ' + d.no : ''}`, k == null ? '' : k > 0 ? `tăng ${k}${u}` : k < 0 ? `giảm ${-k}${u}` : ''].filter(Boolean).join(', ');
        return `<div class="fx-kd${!isBand && d.v < 50 ? ' low' : ''}"><${tag} class="fx-kb"${isBand ? '' : ` type="button" data-kd="${esc(cur + '|' + d.t)}" aria-expanded="${open}"`} title="${val}"><b>${esc(d.t).replace(/\//g, '/<wbr>')}</b><i aria-hidden="true"><u style="width:${w}%"></u></i><span class="${every || isBand ? '' : 'sr'}">${val}</span>${open && more ? `<small>${more}</small>` : ''}</${tag}>${open ? `<div class="kd-q">${d.p.map(z => {
          const a = asg.find(x => x.code === z.code), href = a && a.page_path && a.is_open !== false ? LMS.withStudent(new URL(a.page_path, location.href).href, S.code) : '';
          return `<div><span><b${skA(z.t)}>${esc(z.t)}</b><small>Đúng ${z.ok}/${z.n} câu</small></span>${!a ? '' : a.kind === 'homework' ? `<button type="button" class="lp-btn" data-res="${esc(a.code)}">Xem lại</button>` : href ? `<a class="lp-btn" href="${esc(href)}">Mở bài</a>` : ''}</div>`; }).join('')}</div>` : ''}</div>`;
      };
      const none = (GBKinds.LIST[cur] || []).filter(t => !l.some(d => d.t === t || d.t === 'Band chung')), srcs = isBand ? [...new Set(l.map(d => d.src))] : []; /* đủ mọi dạng, dạng chưa có bài thì thanh trống, không ghi chữ; số câu đúng, tăng giảm bấm vào dạng mới thấy (Bảo yêu cầu 28/12/2026) */
      box.innerHTML = `<div class="fx-hd" data-fold="kd"><h2>Điểm cần cải thiện</h2>${S.foldBtn('kd', 'Điểm cần cải thiện')}</div>
        <div id="fold-kd"${S.foldOpen('kd') ? '' : ' hidden'}>${tabs.length > 1 ? `<div class="lp-progs fx-progs" role="group" aria-label="Chọn phần">${tabs.map(t => `<button type="button" data-kd-tab="${esc(t)}" aria-pressed="${t === cur}">${esc(t)}</button>`).join('')}</div>` : ''}${old ? `<p class="kd-old"><b>Bài ngày ${pad(new Date(old.at).getDate())}/${pad(new Date(old.at).getMonth() + 1)}</b>, 14 ngày qua chưa có bài mới.</p>` : ''}${l.length ? '' : `<p class="fx-none">${graded ? 'Chưa có bài được chấm.' : 'Chưa có bài.'}</p>`}<div class="fx-rows${every ? ' all' : ''}"${l.length ? '' : ' hidden'}>${(every ? l : l.slice(0, 3)).map(row).join('')}${every ? none.map(t => `<div class="fx-kd is-0"><div class="fx-kb" title="Chưa có bài"><b>${esc(t).replace(/\//g, '/<wbr>')}</b><i aria-hidden="true"></i><span></span></div></div>`).join('') : ''}</div>${every && srcs.length === 1 ? `<p class="kd-src">Theo bài: ${esc(srcs[0])}</p>` : ''}${l.length && l.length + none.length > 3 ? `<button type="button" class="fx-more" data-kd-all aria-expanded="${every}">${every ? 'Chỉ xem 3 dạng' : 'Xem tất cả'}</button>` : ''}</div>`;
      icons();
    }

    /* ---------- Làm bài ---------- */
    const letterOf = (opt, i) => { const m = /^\s*([A-Za-z])[.)]\s*/.exec(opt); return m ? m[1].toUpperCase() : String.fromCharCode(65 + i); };
    const textOf = opt => String(opt).replace(/^\s*[A-Za-z][.)]\s*/, '');

    function renderAssignment() {
      restoreHeaderActions();
      const a = S.a; $('btn-class').classList.add('hidden'); $('btn-back').classList.remove('hidden'); $('btn-back').href = '#' + encodeURIComponent(S.code);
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
    function popTuition(t) { if (t) S.popTui = t; const el = $('rp-tui'); if (el) el.innerHTML = popTuitionHtml(); const fs = $('fee-sum'); if (fs) fs.innerHTML = feeSum(); }
    function feeSum() { const t = S.popTui && S.popTui.code === S.code ? S.popTui : null; return !t ? '' : t.none ? 'Chưa có thông tin' : Number(t.rest) > 0 ? `<em class="neg">Còn ${Number(t.rest).toLocaleString('vi-VN')}đ</em>` : esc(t.status || ''); }
    /* Mở tab Lịch và học phí, xổ sẵn đúng phần cần xem (cal, hist, fee) */
    function openInfo(k) { (S.fo = S.fo || {})[k] = true; S.view = 'info'; renderHome(); const el = document.querySelector(`[data-fold="${k}"]`); if (el && k !== 'cal') el.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0); }
    function popTuitionHtml() {
      const t = S.popTui && S.popTui.code === S.code ? S.popTui : null, vnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
      if (!t) return '<p class="rp-none">Đang tải học phí...</p>';
      if (t.none) return '<p class="rp-none">Chưa có thông tin học phí tháng này.</p>';
      const owe = Number(t.rest) > 0, main = owe ? `Còn lại <b>${vnd(t.rest)}</b>` : t.date ? 'Ngày đóng: ' + esc(t.date) : 'Chưa có mức học phí', old = owe && Number(t.old) > 0 ? `<small>Gồm tháng cũ ${vnd(t.old)}</small>` : '';
      return `<button type="button" class="rp-row rp-tuirow" data-rp-tui><span class="rp-n">${main}</span><span class="rp-end"><span class="tag ${tuiTone(t.status)}">${esc(t.status || 'Chưa có')}</span><span class="rp-go">›</span></span>${old}</button>`;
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
    /* Đếm ngược ở khối Buổi học tới: 6h23, 45 phút, Ngày mai, 3 ngày; đang học thì là thời gian còn lại của buổi */
    function leftTx(s) {
      const now = new Date(), at = t => new Date(s.date + 'T' + t + ':00'), live = at(s.start) <= now, m = Math.max(1, Math.ceil((at(live ? s.end : s.start) - now) / 60000));
      const dd = Math.round((new Date(s.date + 'T00:00:00') - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
      return dd === 1 ? 'là ngày mai' : dd > 1 ? 'còn ' + dd + ' ngày' : m >= 60 ? 'còn ' + Math.floor(m / 60) + 'h' + pad(m % 60) : 'còn ' + m + ' phút'; /* đọc liền sau Buổi học tới */
    }
    function revPopup(d) {
      try {
        if (todoPopShown || document.getElementById('rev-pop') || !d.class) return;
        const now = new Date();
        const isDC = a => /đề cương|first-sem-revision|-hk1-/i.test((a.name || a.assignment_name || '') + ' ' + (a.page_path || ''));
        const wk0 = mondayKey(now), list = (d.assignments || []).filter(a => a.page_path && a.is_open !== false && (S.code !== '0001' || a.prog === (S.demoProg || 'gs')) /* mã xem thử có bài của mọi lớp: chỉ lấy chương trình đang xem */ && (a.week_start ? mondayKey(dOf(a.week_start)) : wk0) === wk0 && (
          (a.kind === 'homework' && (a.due_at || !a.class_done && draftOf(a)) && (!a.attempts || (a.parts_total > 1 && (a.parts_done || 0) < a.parts_total))) || (isDC(a) && !a.attempts && !isRead(a))));
        todoPopShown = true;
        const isDone = a => !!a.attempts && !(a.parts_total > 1 && (a.parts_done || 0) < a.parts_total);
        const dueOf = a => a.due_at ? new Date(a.due_at).getTime() : Infinity;
        list.sort((x, y) => dueOf(x) - dueOf(y) || String(x.page_path).localeCompare(String(y.page_path)));
        const nm = a => shortName(a).replace(/^ĐGNL/, 'V-ACT');
        const row = (a, btn, again) => { /* again: bài tuần này gợi ý làm lại, mở thẳng bài như ô vàng */
          const go = again ? '<span class="rp-do again">Làm lại</span>' : btn ? `<span class="rp-do${isDone(a) ? ' again' : ''}">${isDone(a) ? 'Làm lại' : (a.parts_done || 0) > 0 || draftOf(a) ? 'Làm tiếp' : isRead(a) ? 'Đọc bài' : a.kind === 'lesson' ? 'Học bài' : 'Làm bài'}</span>` : '<span class="rp-go">›</span>';
          const due = a.due_at ? new Date(a.due_at) : null, late = due && due < now;
          const tag = again ? '' : isDone(a) ? 'Đã làm' : [draftTx(a), a.parts_total > 1 && (a.parts_done || 0) > 0 ? `${a.parts_done}/${a.parts_total} phần` : '', due && !late ? `Hạn ${pad(due.getDate())}/${pad(due.getMonth() + 1)}` : ''].filter(Boolean).join(' · ');
          const key = x => LMS.paperPath(x.page_path).replace(/-(mock|practice|lesson)(?=\.html)/i, ''), pr = a.kind !== 'lesson' ? (d.assignments || []).find(x => x.kind === 'lesson' && x.page_path && key(x) === key(a)) : null;
          if (pr && !again && !draftOf(a)) { /* đang làm dở thì mở thẳng bài đó */
            const hr = x => LMS.withStudent(new URL(x.page_path, location.href).href, S.code);
            (window.__gbMode = window.__gbMode || {})[a.code] = { n: nm(a), mock: hr(a), prac: hr(pr), pLock: pLock(pr), mDone: mockDone(a), mPart: mockPart(a), mDraft: draftTx(a), code: a.code, pDone: !!pr.attempts };
            return `<a class="rp-row" href="#" data-rp-mode="${esc(a.code)}"><span class="rp-n"${skA(nm(a))}>${esc(nm(a))}</span>${tag ? `<span class="rp-t${isDone(a) ? ' ok' : ''}">${esc(tag)}</span>` : ''}${go}</a>`;
          }
          return `<a class="rp-row" href="${esc(LMS.withStudent(new URL(a.page_path, location.href).href, S.code))}"><span class="rp-n"${skA(nm(a))}>${esc(nm(a))}</span>${tag ? `<span class="rp-t${isDone(a) ? ' ok' : ''}">${esc(tag)}</span>` : ''}${go}</a>`;
        };
        /* Bài được giao trong tuần: giáo viên bấm Giao thì có week_start; bài kho tự giao để trống week_start nên chỉ nằm ở danh sách bài chưa làm */
        const pathKey = a => LMS.paperPath(a.page_path).replace(/-(mock|practice|lesson)(?=\.html)/i, '');
        const inWeek = (d.assignments || []).filter(a => a.page_path && (a.due_at || isDC(a)) && a.is_open !== false && a.week_start && mondayKey(dOf(a.week_start)) === wk0 && (S.code !== '0001' || a.prog === (S.demoProg || 'gs')));
        const hwKeys = new Set(inWeek.filter(a => a.kind === 'homework').map(pathKey));
        const fresh = (d.assignments || []).filter(wrNew);
        const doing = draftList((d.assignments || []).filter(a => S.code !== '0001' || a.prog === (S.demoProg || 'gs'))).slice(0, 3), dk = new Set(doing.map(pathKey)); /* bài đang làm dở đứng riêng ở trên, không lặp lại bên dưới */
        const week = inWeek.filter(a => !dk.has(pathKey(a))).filter(a => a.kind === 'homework' || !hwKeys.has(pathKey(a))).sort((x, y) => isDone(x) - isDone(y) || dueOf(x) - dueOf(y) || String(x.page_path).localeCompare(String(y.page_path)));
        /* Bài luyện đề không có hạn: lấy danh sách bài trong tuần của ô vàng (S.wk, Bảo duyệt 02/01/2027), bài đã hiện ở trên thì không lặp lại */
        const wk = S.wk || { p: [] }, hk = new Set(week.map(pathKey)), goal = wk.p.filter(z => !dk.has(pathKey(z.a)) && !hk.has(pathKey(z.a)));
        const okRow = a => `<div class="rp-row"><span class="rp-n"${skA(nm(a))}>${esc(nm(a))}</span><span class="rp-end rp-ok">Đã làm</span></div>`;
        const wkRows = week.filter(a => !isDone(a)).map(a => row(a, true)).concat(goal.filter(z => !z.ok).map(z => row(z.a, true, z.re)), week.filter(isDone).map(a => row(a, true)), goal.filter(z => z.ok).map(z => okRow(z.a))).join('');
        const shown = new Set(week.concat(goal.map(z => z.a)).map(pathKey)), others = list.filter(a => !shown.has(pathKey(a)) && !dk.has(pathKey(a))); /* bài đã hiện ở tuần này thì không lặp lại */
        const dc = others.filter(isDC), bt = others.filter(a => !isDC(a));
        const sec = (t, arr) => arr.length ? (t ? `<div class="rp-h2">${t}</div>` : '') + arr.map(a => row(a)).join('') : '';
        const openPop = () => {
        if (document.getElementById('rev-pop')) return;
        const ov = document.createElement('div'); ov.id = 'rev-pop';
        const hiName = String(d.student_name || '').toLocaleLowerCase('vi').replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toLocaleUpperCase('vi'));
        const head = (t, c) => `<h4 class="rp-h ${c}">${t}</h4>`;
        ov.innerHTML = `<div class="rp-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="rev-pop-t"><div class="rp-top"><h3 id="rev-pop-t"><i data-lucide="bell"></i><span>Hello, ${esc(hiName)}!</span></h3><button type="button" class="rp-x" data-x aria-label="Đóng"><i data-lucide="x"></i></button></div>
          <div class="rp-body"><section>${head('Lịch học', 'c-sch')}${popSchedHtml(d, new Date())}</section>
          ${fresh.length ? `<section>${head('Nhận xét Writing', 'c-dft')}${fresh.map(a => `<button type="button" class="rp-row" data-res="${esc(a.code)}"><span class="rp-n"${skA(nm(a))}>${esc(nm(a))}</span>${wrBand(wrOf(a)) != null ? `<span class="rp-t">${wrTx(wrOf(a))}</span>` : ''}<span class="rp-do">Xem</span></button>`).join('')}</section>` : ''}
          ${doing.length ? `<section>${head('Bài đang làm dở', 'c-dft')}${doing.map(a => row(a, true)).join('')}</section>` : ''}
          <section><div class="rp-hr">${head('Bài tập tuần này', 'c-hw')}${others.length ? `<button type="button" class="rp-cnt" data-rp-todo aria-controls="rp-todo" aria-expanded="false">${others.length} bài khác<i data-lucide="chevron-down"></i></button>` : ''}</div>${wk.tx ? `<p class="rp-none rp-wk">${wk.tx}</p>` : ''}${wkRows || `<p class="rp-none">${inWeek.length || wk.p.length ? 'Không còn bài nào khác.' : wk.pool ? 'Tự chọn đề để luyện ở Học liệu.' : 'Không có bài phải nộp.'}</p>`}${others.length ? `<div id="rp-todo" hidden><h4 class="rp-h c-oth">Bài khác chưa làm</h4>${sec(dc.length && bt.length ? 'Đề cương' : '', dc)}${sec(dc.length && bt.length ? 'Bài về nhà' : '', bt)}</div>` : ''}</section>
          <section><div class="rp-hr">${head('Học phí', 'c-tui')}<span class="rp-mon">Tháng ${pad(new Date().getMonth() + 1)}/${new Date().getFullYear()}</span></div><div id="rp-tui">${popTuitionHtml()}</div></section></div></div>`;
        const esck = e => { if (e.key === 'Escape' && !document.querySelector('.mp-wrap')) shut(); }, shut = () => { document.removeEventListener('keydown', esck); ov.remove(); };
        ov.addEventListener('click', e => { const td = e.target.closest('[data-rp-todo]'); if (td) { const bx = $('rp-todo'); bx.hidden = !bx.hidden; td.setAttribute('aria-expanded', String(!bx.hidden)); if (!bx.hidden) td.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; } const mp = e.target.closest('[data-rp-mode]'); if (mp) { e.preventDefault(); modePick(window.__gbMode[mp.dataset.rpMode]); return; } if (e.target.closest('[data-rp-tui]')) { shut(); openInfo('fee'); return; } if (e.target === ov || e.target.closest('[data-x]')) shut(); });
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
      if (S.code && nextCode && S.code !== nextCode) { S.data = null; todoPopShown = false; S.view = 'overview'; S.nextI = S.todoI = 0; S.todoF = S.todoA = ''; S.todoM = false; S.histM = S.feeM = ''; S.kdAll = false; S.libGroup = null; S.tuitionHistory = null; S.tuitionHistoryLoading = false; S.materialWeek = ''; S.materialWeeks = []; S.calendarMonth = ''; S.calendarDate = ''; S.calWeek = ''; }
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
          const [lb, df, fu, ga, sl, wr] = await Promise.all(['student_library', 'student_drafts', 'student_fund', 'student_game', 'student_lessons'].map(f => Promise.resolve(S.c.rpc(f, { p_student_code: myCode })).catch(() => ({ error: 1 }))).concat(loadWr(myCode, data)));
          if (stale()) return;
          S.saved = sl.error ? [] : sl.data || []; S.fund = fu.error ? null : fu.data; S.game = ga.error ? null : ga.data; S.lib = lb.error ? null : lb.data; S.wr = wr; S.drafts = {}; ((!df.error && df.data) || []).forEach(x => { S.drafts[x.code] = x; });
          S.data = data; S.buoi = []; await loadBuoi(myCode); if (stale()) return;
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
      /* danh sách chọn Đề: bấm ra ngoài hoặc Esc thì đóng */
      $('app').addEventListener('click', e => {
        if (e.target.closest('[data-student-home]')) { e.preventDefault(); if (S.view !== 'overview') { S.view = 'overview'; window.scrollTo(0, 0); renderHome(); } window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        const nav = e.target.closest('[data-student-view]');
        if (nav && nav.dataset.studentView === 'tuition') { openInfo('fee'); return; }
        if (nav) { if (nav.dataset.studentView !== S.view) { S.view = nav.dataset.studentView; window.scrollTo(0, 0); renderHome(); } return; }
        const fo = q => { const f = document.querySelector(q); if (f) f.focus({ preventScroll: true }); };
        if (e.target.closest('[data-todo-x]') || (e.target.closest('.has-tf') && !e.target.closest('a,button,.fx-pk') && document.querySelector('[data-todo-x]'))) { /* bấm chỗ trống trong ô vàng cũng xổ ra */ S.todoM = !S.todoM; renderHome(); fo('[data-todo-x]'); return; }
        const ta = e.target.closest('[data-todo-a]'); if (ta) { S.todoA = ta.dataset.todoA; if (ta.dataset.todoP) S.todoF = ta.dataset.todoP; S.todoM = false; renderHome(); fo('[data-todo-x]'); return; }
        const tf = e.target.closest('[data-todo-f]'); if (tf) { S.todoF = tf.dataset.todoF; S.todoA = ''; S.todoM = false; renderHome(); fo('.fx-tf [aria-pressed="true"]'); return; }
        const pgb = e.target.closest('[data-pg]');
        if (pgb && !pgb.disabled) {
          const k = pgb.dataset.pg, by = Number(pgb.dataset.by), hop = (l, v) => l[l.indexOf(v) + by] || v;
          if (k === 'nextI' || k === 'todoI') S[k] = Math.max(0, S[k] + by);
          else if (k === 'hist') S.histM = hop(S.histMs, S.histM);
          else if (k === 'fee') S.feeM = hop(S.feeMs, S.feeM);
          if (k === 'kd') drawKinds(); else renderHome();
          const f = document.querySelector(`[data-pg="${k}"][data-by="${by}"]:not(:disabled)`) || document.querySelector(`[data-pg="${k}"]:not(:disabled)`); if (f) f.focus({ preventScroll: true });
          return;
        }
        const kt = e.target.closest('[data-kd-tab]'); if (kt) { S.kdTab = kt.dataset.kdTab; S.kdOpen = ''; S.kdAll = false; drawKinds(); const f = document.querySelector(`[data-kd-tab="${S.kdTab}"]`); if (f) f.focus({ preventScroll: true }); return; }
        if (e.target.closest('[data-kd-all]')) { S.kdAll = !S.kdAll; S.kdOpen = ''; drawKinds(); const f = document.querySelector('[data-kd-all]'); if (f) f.focus({ preventScroll: true }); return; }
        const fl = e.target.closest('[data-fx-lib]'); if (fl) { S.view = 'library'; renderHome(); scrollTo(0, 0); return; }
      });
      $('app').addEventListener('click', e => {
        const o = e.target.closest('.opt');
        if (o && !o.disabled) { const box = o.closest('.qbox'); box.querySelectorAll('.opt').forEach(b => b.setAttribute('aria-pressed', b === o ? 'true' : 'false')); S.answers[box.dataset.q] = o.dataset.o; return; }
        if (e.target.closest('#btn-submit')) submit();
      });
      const todoShut = back => { if (!S.todoM) return; S.todoM = false; const m = document.querySelector('.fx-pk'), b = document.querySelector('[data-todo-x]'); if (m) m.remove(); if (b) { b.setAttribute('aria-expanded', 'false'); if (back) b.focus({ preventScroll: true }); } };
      document.addEventListener('click', e => { if (!e.target.closest('.fx-pk,[data-todo-x]') && e.target.isConnected) todoShut(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') todoShut(true); });
      $('app').addEventListener('input', e => { const i = e.target.closest('[data-fill]'); if (i) S.answers[i.closest('.qbox').dataset.q] = i.value; });
      $('app').addEventListener('keydown', e => { const h = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-lib-wk]'); if (h) { e.preventDefault(); h.click(); } });
      $('app').addEventListener('click', e => {
        const lw = e.target.closest('[data-lib-wk]');
        if (lw) { const body = lw.nextElementSibling, open = body.hidden; body.hidden = !open; lw.setAttribute('aria-expanded', String(open)); open ? S.libOpen.add(lw.dataset.libWk) : S.libOpen.delete(lw.dataset.libWk); return; }
        const lpr = e.target.closest('[data-lib-prog]'); if (lpr) { const c = lpr.dataset.libProg; S.libProg = c; S.libGroup = null; S.nextI = S.todoI = 0; S.todoF = S.todoA = ''; S.todoM = false; S.demoProg = c === 'IE' ? 'ielts' : c === 'TO' ? 'toeic' : /^(TN|DGNL|GS12)$/.test(c) ? 'ac12' : c === 'GT' ? 'comm' : 'gs'; renderHome(); return; }
        const kb = e.target.closest('[data-kd]'); if (kb) { const k = kb.dataset.kd; S.kdOpen = S.kdOpen === k ? '' : k; drawKinds(); const x = [...document.querySelectorAll('[data-kd]')].find(y => y.dataset.kd === k); if (x) x.focus({ preventScroll: true }); return; }
        const mp = e.target.closest('[data-mode-pick]'); if (mp) { modePick(window.__gbMode[mp.dataset.modePick]); return; }
        const lg = e.target.closest('[data-lib-group]'); if (lg) { S.libGroup = lg.dataset.libGroup; renderHome(); const f = document.querySelector('.lb-no[aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); return; }
        const calStep = e.target.closest('[data-calendar-step]');
        if (calStep) { const [y,m] = S.calendarMonth.split('-').map(Number), next = new Date(y, m - 1 + Number(calStep.dataset.calendarStep), 1); S.calendarMonth = `${next.getFullYear()}-${pad(next.getMonth()+1)}`; S.calendarDate = ymd(next); renderHome(); const f = document.querySelector(`[data-calendar-step="${calStep.dataset.calendarStep}"]`); if (f) f.focus({ preventScroll: true }); return; }
        const calDay = e.target.closest('[data-calendar-day]');
        if (calDay && !calDay.disabled) { S.calendarDate = calDay.dataset.calendarDay; renderHome(); }
      });
      window.addEventListener('hashchange', route);
      const sig = () => { const d = S.data; if (!d) return ''; return (liveS() ? 'live' : '') + sig0(); };
      const sig0 = () => { const d = S.data; const n = new Date(), k = ymd(n), h = pad(n.getHours()) + ':' + pad(n.getMinutes());
        return (d.sessions || []).map(s => (s.mode === 'online' && s.date === k && h >= hm(toMin(s.start) - 15) && h < s.end ? 1 : 0) + (s.date === k && h >= s.start ? 1 : 0) + sessState(s, n)).join(''); };
      let last = null;
      /* đang giờ học: hỏi lại mỗi phút và lúc mở lại màn hình, Bảo đổi phần giữa giờ thì em thấy theo, khỏi tải lại trang */
      let asked = 0; const ask = () => { if (!S.data || document.hidden || !liveS() || Date.now() - asked < 55000) return; asked = Date.now(); const was = JSON.stringify(S.buoi || []); loadBuoi(S.code).then(() => { if (JSON.stringify(S.buoi || []) === was) return; S.todoI = 0; if (S.view === 'overview' && $('btn-back').classList.contains('hidden')) renderHome(); }); };
      setInterval(ask, 5000); document.addEventListener('visibilitychange', () => { asked = 0; ask(); });
      setInterval(() => { if (!S.data || $('btn-back').classList.contains('hidden') === false) return; const g = sig(); if (last === null) { last = g; return; } if (g !== last) { last = g; renderHome(); return; } const e = document.querySelector('[data-left]'); if (e && S.nx) { const t = leftTx(S.nx); if (e.textContent !== t) e.textContent = t; } }, 15000);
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
function isRead(a) { return /soan\/(?:doc|de)-lesson\.html/.test((a && a.page_path) || ''); }
function mockDone(a) { return !!a.attempts && !(a.parts_total > 1 && (a.parts_done || 0) < a.parts_total); }
function mockPart(a) { return !mockDone(a) && (a.parts_done || 0) > 0 ? a.parts_done + '/' + a.parts_total : ''; }
/* đề soạn có lý thuyết thì đường dẫn bài có ly=1 (exam-publish.js); trả link trang Lý thuyết của đề đó */
function lyHref(h) { return /soan\/de-(?:mock|practice)\.html\?(?:.*&)?ly=1(?:&|$)/.test(h || '') ? h.replace(/de-(?:mock|practice)\.html/, 'de-lesson.html') : ''; }
function modePick(m) { /* hộp chọn chế độ cho bài một file hai chế độ */
  if (!m) return; document.querySelector('.mp-wrap')?.remove();
  const w = document.createElement('div'); w.className = 'mp-wrap';
  const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const prac = !m.prac || (m.pLock && m.pLock()) ? '' : /* ngoài giờ học thì ẩn hẳn */ `<a class="mp-opt" href="${e(m.prac)}"><b>Luyện tập</b><span>Không tính điểm, làm lại thoải mái${m.pDone ? ' · đã làm' : ''}</span></a>`;
  const mock = m.mDone ? `<button type="button" class="mp-opt" data-res="${e(m.code)}"><b>Xem lại bài thi thử</b><span>Số câu đúng. Chỉ được thi một lần</span></button>` : `<a class="mp-opt mp-mk" href="${e(m.mock)}"><b>Thi thử</b><span>${m.mDraft ? 'Làm tiếp. ' + e(m.mDraft) : m.mPart ? 'Làm tiếp, đã nộp ' + m.mPart + ' phần' : 'Tính điểm, làm như thi thật'}</span></a>`;
  /* đang làm dở Thi thử thì khóa lý thuyết tới khi nộp xong */
  const ly = lyHref(m.prac) || lyHref(m.mock), lock = !m.mDone && (m.mDraft || m.mPart), theo = !ly ? '' : lock ? '<div class="mp-opt off" aria-disabled="true"><b>Lý thuyết</b><span>Nộp bài thi thử xong sẽ mở lại</span></div>' : `<a class="mp-opt mp-ly" href="${e(ly)}"><b>Lý thuyết</b><span>Từ vựng, công thức, ví dụ của bài này</span></a>`;
  if (m.mock && !m.mDone && !prac && !theo) { location.href = m.mock; return; } /* chỉ còn Thi thử thì vào thẳng, khỏi hỏi */
  w.innerHTML = `<div class="mp-box" role="dialog" aria-modal="true" aria-label="Chọn chế độ"><div class="mp-h">${e(m.n)}</div><div class="mp-sub">Chọn chế độ làm bài</div>
${m.mDraft ? mock + prac + theo : theo + prac + (m.mock ? mock : '')}
<button type="button" class="mp-x">Đóng</button></div>`;
  w.addEventListener('click', ev => { if (ev.target === w || ev.target.closest('.mp-x,[data-res]')) w.remove(); });
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { w.remove(); document.removeEventListener('keydown', k); } });
  document.body.appendChild(w); window.lucide?.createIcons?.(); w.querySelector('.mp-opt:not(.off)').focus();
}
