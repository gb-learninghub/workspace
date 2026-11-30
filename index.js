    (function () {
      'use strict';
      const $ = id => document.getElementById(id);
      const esc = LMS.esc;
      const icons = () => { if (window.lucide) lucide.createIcons(); };
      const DAY = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
      const BASE_MONDAY = new Date(2026, 8, 7);   // tuần 1 bắt đầu thứ 2 07/09/2026
      const STATUS_TXT = { planned: 'Chưa dạy', done: 'Hoàn thành', cancel: 'Hủy (nợ)', makeup: 'Bù', holiday: 'Nghỉ lễ', cancel_free: 'Hủy (không bù)' };
      const DEF_BLOCKED = ['07:00 - 22:30', '08:00 - 17:00', '08:00 - 17:00', '08:00 - 17:00', '08:00 - 19:00', '20:30 - 22:00', '18:00 - 22:30'];
      const st = { c: null, classes: [], counts: {}, activeStudentCount: 0, unassignedCount: 0, programs: {}, sessions: [], blocked: DEF_BLOCKED.slice(), week: 1, selDay: 0, busy: false, view: 'overview', mats: [], lib: [], libAsg: [], libLoaded: false, libProg: '', libWeek: 'all', libCollapsed: {}, scanAll: [], scanAt: 0, overviewFinance: null };
      const CLASS_PROGRAM = { gs: 'GS', ac12: 'AC12', ielts: 'IE', toeic: 'TO', comm: 'GT', all: 'Tất cả' };

      const pad = n => String(n).padStart(2, '0');
      const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const t5 = v => (v || '').slice(0, 5);
      const toMin = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
      const fmt = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
      const natural = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });

      function weekOfToday() {
        const now = new Date(), dow = (now.getDay() + 6) % 7;
        const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
        return 1 + Math.round((mon - BASE_MONDAY) / (7 * 864e5));
      }
      const NOW_WEEK = weekOfToday();
      function weekDates(w) {
        const mon = new Date(BASE_MONDAY); mon.setDate(mon.getDate() + (w - 1) * 7);
        return Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
      }
      function parseRanges(text) {
        return String(text || '').split(/\n|;/).map(l => {
          const m = /(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/.exec(l);
          return m ? { s: (+m[1]) * 60 + (+m[2]), e: (+m[3]) * 60 + (+m[4]) } : null;
        }).filter(r => r && r.e > r.s);
      }
      const overlap = (a, b) => a.s < b.e && b.s < a.e;

      /* ---------- Tải dữ liệu ---------- */
      async function loadMeet() {
        const r = await st.c.from('app_settings').select('value').eq('key', 'online_meet_url').maybeSingle();
        st.meet = (r.data && typeof r.data.value === 'string') ? r.data.value : '';
      }
      async function saveMeet(e) {
        e.preventDefault();
        const v = $('dmeet-url').value.trim();
        if (v && !/^https?:\/\//i.test(v)) { $('dmeet-err').textContent = 'Link phải bắt đầu bằng https://'; return; }
        const res = await st.c.from('app_settings').upsert({ key: 'online_meet_url', value: v });
        if (res.error) { $('dmeet-err').textContent = LMS.friendlyError(res.error); return; }
        st.meet = v; closeDlgs(); LMS.toast('Đã lưu link lớp online.');
      }
      async function loadClasses() {
        const [c, cs, s, p, mt] = await Promise.all([
          st.c.from('classes').select('id,class_code,class_name,is_active,group_code'),
          st.c.from('class_settings').select('class_id,page_url,is_archived'),
          st.c.from('students').select('id,class_id,student_name,monthly_tuition,is_active').eq('is_active', true),
          st.c.from('app_settings').select('value').eq('key', 'class_programs').maybeSingle(),
          st.c.from('app_settings').select('value').eq('key', 'class_month_sessions').maybeSingle()
        ]);
        if (c.error) throw c.error; if (cs.error) throw cs.error; if (s.error) throw s.error; if (p.error) throw p.error;
        st.monthTotals = mt && mt.data && mt.data.value && typeof mt.data.value === 'object' ? mt.data.value : {};
        st.programs = p.data && p.data.value && typeof p.data.value === 'object' ? p.data.value : {};
        const set = {}; (cs.data || []).forEach(r => { set[r.class_id] = r; });
        st.classes = (c.data || []).map(r => Object.assign({}, r, {
          page_url: (set[r.id] || {}).page_url || '', is_archived: !!(set[r.id] || {}).is_archived,
          program: st.programs[r.id] || (/^00\./.test(r.class_code || '') ? 'all' : LMS.score.programOf(r.class_code))
        }));
        st.counts = {}; st.roster = {}; st.rosterIds = {}; st.activeStudentCount = (s.data || []).length; st.unassignedCount = 0;
        (s.data || []).forEach(r => { if (r.class_id) { st.counts[r.class_id] = (st.counts[r.class_id] || 0) + 1; (st.roster[r.class_id] = st.roster[r.class_id] || []).push(r.student_name || '');; (st.rosterIds[r.class_id] = st.rosterIds[r.class_id] || []).push({ id: r.id, name: r.student_name || '' }); } else st.unassignedCount += 1; });
      }
      function openStuEdit(id) {
        closeDlgs();
        const f = document.createElement('iframe');
        f.src = 'student-list.html?embed=1&edit=' + encodeURIComponent(id); f.title = 'Sửa học viên'; f.setAttribute('allowtransparency', 'true');
        f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent;z-index:90;color-scheme:normal';
        const done = async e => {
          if (e.origin !== location.origin || !e.data || e.data.gbEditStudent !== 'closed') return;
          window.removeEventListener('message', done); f.remove();
          try { await loadClasses(); await refresh(); } catch (_) { /* bỏ qua */ }
        };
        window.addEventListener('message', done); document.body.appendChild(f);
      }
      document.addEventListener('click', e => { const b = e.target.closest('[data-edit-stu]'); if (b) openStuEdit(b.dataset.editStu); });
      function openRoster(id) {
        const c = st.classes.find(x => x.id === Number(id)); if (!c) return;
        const names = (st.rosterIds[c.id] || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'vi'));
        $('dr-title').textContent = c.class_code + ' · ' + names.length + ' học viên';
        $('dr-list').innerHTML = names.length ? names.map(n => '<li><span style="display:flex;align-items:center;justify-content:space-between;gap:12px">' + esc(n.name) + '<button type="button" class="btn-soft" data-edit-stu="' + n.id + '" style="width:40px;height:40px;min-height:40px;padding:0;display:inline-flex;align-items:center;justify-content:center;flex:none" title="Sửa học viên" aria-label="Sửa học viên ' + esc(n.name) + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/></svg></button></span></li>').join('') : '<li class="text-slate-400" style="list-style:none">Chưa có học viên.</li>';
        openDlg('dlg-roster');
      }
      document.addEventListener('click', e => { const a = e.target.closest('[data-quick-att]'); if (!a) return; e.preventDefault(); if (st.c && window.LMSAtt) LMSAtt.open({ c: st.c, classes: st.classes }); });
      async function loadBlocked() {
        const r = await st.c.from('app_settings').select('value').eq('key', 'blocked_weekly').maybeSingle();
        if (!r.error && r.data && Array.isArray(r.data.value) && r.data.value.length === 7) st.blocked = r.data.value.map(String);
      }
      async function loadWeek() {
        const d = weekDates(st.week);
        const r = await st.c.from('sessions').select('id,class_id,session_no,session_date,start_time,end_time,status,lesson,note,mode')
          .gte('session_date', ymd(d[0])).lte('session_date', ymd(d[6])).order('start_time');
        if (r.error) throw r.error;
        st.sessions = r.data || [];
        /* Buổi học sắp tới luôn theo tuần hiện tại, không đổi theo thanh chuyển tuần */
        if (st.week === NOW_WEEK) st.nowSessions = st.sessions;
        else {
          const dn = weekDates(NOW_WEEK), rn = await st.c.from('sessions').select('id,class_id,session_no,session_date,start_time,end_time,status,lesson,note,mode')
            .gte('session_date', ymd(dn[0])).lte('session_date', ymd(dn[6])).order('start_time');
          if (!rn.error) st.nowSessions = rn.data || [];
        }
      }
      async function refresh(msg) {
        try { await Promise.all([loadWeek(), loadMats(), st.view === 'lib' ? loadLib(true) : null]); render(); if (msg) LMS.toast(msg); }
        catch (e) { $('page-msg').textContent = LMS.friendlyError(e); }
      }

      /* ---------- Hiển thị ---------- */
      const classState = c => c.is_archived ? 'archived' : (c.is_active ? 'active' : 'inactive');
      const sessionsOf = (cid, date) => st.sessions.filter(s => s.class_id === cid && s.session_date === date);

      function freeTimes(date, dayIdx, src) {
        const W0 = 7 * 60, W1 = 22 * 60 + 30, busy = [];
        parseRanges(st.blocked[dayIdx]).forEach(r => busy.push(r));
        (src || st.sessions).forEach(s => {
          if (s.session_date !== date || s.status === 'cancel' || s.status === 'holiday' || s.status === 'cancel_free') return;
          const c = st.classes.find(x => x.id === s.class_id);
          if (!c || classState(c) !== 'active') return;
          const a = toMin(s.start_time), b = toMin(s.end_time);
          if (a != null && b != null && b > a) busy.push({ s: a, e: b });
        });
        busy.forEach(r => { r.s = Math.max(W0, r.s); r.e = Math.min(W1, r.e); });
        const list = busy.filter(r => r.e > r.s).sort((a, b) => a.s - b.s || a.e - b.e), merged = [];
        list.forEach(r => { const l = merged[merged.length - 1]; if (l && r.s <= l.e) l.e = Math.max(l.e, r.e); else merged.push({ s: r.s, e: r.e }); });
        const out = []; let cur = W0;
        merged.forEach(r => { if (r.s > cur) out.push({ s: cur, e: r.s }); cur = Math.max(cur, r.e); });
        if (cur < W1) out.push({ s: cur, e: W1 });
        return out.filter(r => r.e - r.s >= 60).map(r => fmt(r.s) + ' - ' + fmt(r.e));
      }

      function visibleClasses() {
        const q = $('search').value.trim().toLowerCase(), f = $('filter-status').value, sort = $('sort').value;
        const dates = weekDates(st.week).map(ymd);
        let list = st.classes.filter(c => {
          if (/teacher/i.test(c.class_code || '')) return false;
          if (q && !(c.class_code + ' ' + c.class_name).toLowerCase().includes(q)) return false;
          return f === 'all' || classState(c) === f;
        });
        const first = c => {
          const ss = st.sessions.filter(s => s.class_id === c.id && s.status !== 'cancel');
          if (!ss.length) return { d: 99, t: 9999 };
          const x = ss.slice().sort((a, b) => a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time))[0];
          return { d: dates.indexOf(x.session_date), t: toMin(x.start_time) };
        };
        list.sort((a, b) => {
          if (sort === 'day') return first(a).d - first(b).d || first(a).t - first(b).t || natural(a.class_code, b.class_code);
          if (sort === 'time') return first(a).t - first(b).t || natural(a.class_code, b.class_code);
          return natural(a.class_code, b.class_code);
        });
        return list;
      }

      const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
      function shortNames(list) {
        const arr = (list || []).map(n => String(n || '').trim().split(/\s+/).filter(Boolean)).filter(t => t.length);
        const out = arr.map(t => t[t.length - 1]);
        for (let k = 2; k <= 4; k++) {
          const cnt = {}; out.forEach(x => { const q = x.toLowerCase(); cnt[q] = (cnt[q] || 0) + 1; });
          arr.forEach((t, i) => { if (cnt[out[i].toLowerCase()] > 1 && t.length >= k) out[i] = t.slice(-k).join(' '); });
        }
        return out.sort((a, b) => a.localeCompare(b, 'vi'));
      }
      function stuCell(c) {
        const names = shortNames(st.roster[c.id] || []), more = names.length > 3 ? names.length - 3 : 0;
        const txt = names.length ? esc(names.slice(0, 3).join(', ')) + (more ? ` <em>+${more}</em>` : '') : '–';
        return names.length ? `<button type="button" class="stu-btn" data-roster="${c.id}" aria-label="Xem danh sách học viên lớp ${esc(c.class_code)}">${txt}</button>` : '<span class="s-none">Chưa có học viên</span>';
      }
      function pillHtml(x, label, tip) { return `<button type="button" class="chip pl ${modeCls(x)}${sessCls(x)} ${x.status}" data-sid="${x.id}" title="${esc(tip || '')}"><span class="c-t">${modeIc(x)}${label}</span></button>`; }
      function pillTip(x, withClass) { return [withClass ? classLabel(x.class_id) : '', STATUS_TXT[x.status] || '', lessonOf(x) || '', x.note || ''].filter(Boolean).join(' · '); }
      function getSv() { if (!st.sv) { let v = 'w'; try { v = localStorage.getItem('gb.sv') || 'w'; } catch (e) {} st.sv = ['w', 'c', 'd'].includes(v) ? v : 'w'; } return st.sv; }
      function classInfoHtml(c) {
        const s = classState(c), url = c.page_url || ('class.html?class=' + encodeURIComponent(c.class_code)), sub = c.class_name && c.class_name !== c.class_code ? c.class_name : '';
        return `<div class="sv-info"><a class="cls-link" href="${esc(url)}">${esc(c.class_code)}</a>${sub ? `<div class="text-xs text-slate-500">${esc(sub)}</div>` : ''}<div class="text-xs text-slate-500">${stuCell(c)}${s === 'inactive' ? '<div>Tạm ngưng</div>' : s === 'archived' ? '<div>Lưu trữ</div>' : ''}</div></div>${c.program ? `<span class="prog-chip" data-pc="${c.id}">${esc(CLASS_PROGRAM[c.program] || c.program)}</span>` : '<span class="prog-chip none" data-pc="${c.id}">Chưa gắn</span>'}<button type="button" class="icon-btn sv-gear" data-edit-class="${c.id}" aria-label="Sửa lớp ${esc(c.class_code)}"><i data-lucide="settings" class="w-4 h-4"></i></button>`;
      }
      function drawSv(list, dates, keys, todayKey) {
        st.svArgs = [list, dates, keys, todayKey];
        const v = getSv();
        document.querySelector('.sched-main').style.display = v === 'w' ? '' : 'none';
        $('sv-class').style.display = v === 'c' ? '' : 'none'; $('sv-class').hidden = v !== 'c';
        $('sv-day').style.display = v === 'd' ? '' : 'none'; $('sv-day').hidden = v !== 'd';
        document.querySelectorAll('#sv-seg [data-sv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sv === v)));
        document.body.dataset.sv = v;
        if (v === 'c') drawClassView(list, dates, keys, todayKey); else if (v === 'd') drawDayView(list, dates, keys, todayKey);
      }
      function drawClassView(list, dates, keys, todayKey) {
        const rows = list.map(c => {
          const ss = st.sessions.filter(x => x.class_id === c.id).sort((a, b) => a.session_date.localeCompare(b.session_date) || String(a.start_time).localeCompare(String(b.start_time)));
          return `<div class="sv-row${classState(c) !== 'active' ? ' dim' : ''}">${classInfoHtml(c)}<div class="sv-pills">${ss.length ? ss.map(x => pillHtml(x, (WD[keys.indexOf(x.session_date)] || '') + ' ' + t5(x.start_time), pillTip(x))).join('') : '<span class="s-none">Tuần này chưa có buổi</span>'}</div></div>`;
        }).join('') || '<div class="p-6 text-center text-slate-400 text-sm">Không có lớp phù hợp.</div>';
        const fb = keys.map((k, i) => {
          const f = freeTimes(k, i), b = parseRanges(st.blocked[i]);
          return `<div class="sv-fb-d${k === todayKey ? ' today' : ''}"><b>${WD[i]} <span>${pad(dates[i].getDate())}/${pad(dates[i].getMonth() + 1)}</span></b><div class="fb-l"><i class="fb free">Rảnh</i><span>${f.length ? f.map(x => `<em>${x}</em>`).join('') : '–'}</span></div><div class="fb-l" data-blocked="${i}" title="Sửa lịch bận"><i class="fb busy">Bận</i><span>${b.length ? b.map(r => `<em>${fmt(r.s)} - ${fmt(r.e)}</em>`).join('') : '–'}</span></div></div>`;
        }).join('');
        $('sv-class').innerHTML = `<div class="sv-cls"><div class="sv-list"><div class="sv-head"><span>Lớp</span><span class="c">Chương trình</span><span></span><div class="sv-pills"><span>Buổi 1</span><span>Buổi 2</span><span>Buổi 3</span></div></div>${rows}</div><aside class="sv-fb"><h3>Rảnh và bận trong tuần</h3>${fb}</aside></div>`;
        icons();
      }
      function drawDayView(list, dates, keys, todayKey, H0) {
        const i = st.selDay, k = keys[i], H = H0 || 44;
        const inList = x => list.some(c => c.id === x.class_id);
        const tabs = DAY.map((n, d) => { const cnt = st.sessions.filter(x => x.session_date === keys[d] && x.status !== 'cancel' && inList(x)).length; return `<button type="button" data-svday="${d}" aria-pressed="${d === i}" class="${keys[d] === todayKey ? 'today' : ''}"><b>${DAY[d]}</b><span>${pad(dates[d].getDate())}/${pad(dates[d].getMonth() + 1)}</span>${cnt ? `<em>${cnt}</em>` : ''}</button>`; }).join('');
        const items = st.sessions.filter(x => x.session_date === k && inList(x)).map(x => ({ x, s: toMin(x.start_time), e: toMin(x.end_time) })).filter(o => o.s != null && o.e != null && o.e > o.s).sort((p, q) => p.s - q.s || p.e - q.e);
        let a = 7 * 60, b = 22 * 60 + 30; items.forEach(o => { a = Math.min(a, o.s); b = Math.max(b, o.e); }); a = Math.floor(a / 60) * 60; b = Math.ceil(b / 60) * 60;
        const y = m => (m - a) / 60 * H;
        let cur = [], end = -1;
        items.forEach(o => { if (o.s >= end) { cur = []; end = -1; } cur.push(o); end = Math.max(end, o.e); const used = cur.filter(p => p !== o && p.e > o.s).map(p => p.lane); let l = 0; while (used.includes(l)) l++; o.lane = l; o.cl = cur; });
        items.forEach(o => { o.n = Math.max(...o.cl.map(p => p.lane)) + 1; });
        let hours = '', lines = '';
        for (let m = a; m <= b; m += 60) { hours += `<span style="top:${y(m)}px">${pad(m / 60)}:00</span>`; lines += `<i style="top:${y(m)}px"></i>`; }
        const band = (r, cls, txt) => `<div class="dv-band ${cls}"${cls === 'busy' ? ` data-blocked="${i}" title="Sửa lịch bận"` : ''} style="top:${y(r.s)}px;height:${Math.max(2, y(r.e) - y(r.s))}px"><span>${txt}</span></div>`;
        const free = parseRanges(freeTimes(k, i).join('\n')), blk = parseRanges(st.blocked[i]);
        const sh = st.dvShow || (st.dvShow = { free: false, busy: false });
        const bands = (sh.free ? free.map(r => band(r, 'free', 'Rảnh')).join('') : '') + ((sh.busy || matchMedia('(max-width:640px)').matches) ? blk.map(r => band(r, 'busy', 'Bận')).join('') : '');
        const blocks = items.map(o => { const x = o.x, extra = [STATUS_TXT[x.status] || '', lessonOf(x) || '', x.note || ''].filter(Boolean).join(' · ');
          return `<button type="button" class="chip dv-b ${modeCls(x)}${sessCls(x)} ${x.status}" data-sid="${x.id}" title="${esc(classLabel(x.class_id) + ' · ' + extra)}" style="top:${y(o.s)}px;height:${y(o.e) - y(o.s)}px;left:calc(${o.lane} * 100% / ${o.n});width:calc(100% / ${o.n})"><span class="c-t">${modeIc(x)}${t5(x.start_time)} - ${t5(x.end_time)}</span><b style="color:${classClr(x.class_id)}">${esc(classLabel(x.class_id))}</b>${y(o.e) - y(o.s) >= 58 && extra ? `<small>${esc(extra)}</small>` : ''}</button>`; }).join('');
        let now = ''; if (k === todayKey) { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); if (m >= a && m <= b) now = `<div class="dv-now" style="top:${y(m)}px"><span>Bây giờ ${pad(n.getHours())}:${pad(n.getMinutes())}</span></div>`; }
        $('sv-day').innerHTML = `<div class="dv-tabs">${tabs}</div><div class="dv-wrap"><div class="dv-head"><span></span><span class="dv-ttl">${DAY[i]}, ${pad(dates[i].getDate())}/${pad(dates[i].getMonth() + 1)}</span><span class="dv-leg"><button type="button" class="fb free" data-dvt="free" aria-pressed="${sh.free}">Rảnh</button><button type="button" class="fb busy" data-dvt="busy" aria-pressed="${sh.busy}">Bận</button></span></div><div class="dv-scroll"><div class="dv"><div class="dv-hours" style="height:${y(b)}px">${hours}</div><div class="dv-body" style="height:${y(b)}px" data-day-date="${k}" data-a="${a}" data-h="${H}">${lines}${bands}${blocks}${now}</div></div></div>${items.length ? '' : '<p class="dv-empty">Ngày này chưa có buổi học.</p>'}</div>`;
      }
      const CLS_CLR = ['#1d4ed8', '#7e22ce', '#9f1239', '#92400e', '#15803d', '#0f766e', '#c2410c', '#be185d', '#0369a1', '#334155'];
      function classClr(id) { const t = String(classLabel(id)); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return CLS_CLR[h % CLS_CLR.length]; }
      function svClick(e) {
        const sg = e.target.closest('[data-sv]'); if (sg && sg.closest('#sv-seg')) { st.sv = sg.dataset.sv; try { localStorage.setItem('gb.sv', st.sv); } catch (x) {} return render(); }
        const vt = e.target.closest('[data-dvt]'); if (vt) { st.dvShow[vt.dataset.dvt] = !st.dvShow[vt.dataset.dvt]; return drawDayView(...st.svArgs); }
        const dt = e.target.closest('[data-svday]'); if (dt) { st.selDay = Number(dt.dataset.svday); return render(); }
        const pc = e.target.closest('[data-pc]'); if (pc && matchMedia('(max-width:640px)').matches) return openClass(pc.dataset.pc);
        const ec = e.target.closest('[data-edit-class]'); if (ec) return openClass(ec.dataset.editClass);
        const rb = e.target.closest('[data-roster]'); if (rb) return openRoster(rb.dataset.roster);
        const ch = e.target.closest('[data-sid]'); if (ch) { const ss = st.sessions.find(x => x.id === Number(ch.dataset.sid)); if (ss && ss.session_date <= ymd(new Date())) return openQs(ch, ss); return openSession(ch.dataset.sid); }
        const bl = e.target.closest('[data-blocked]'); if (bl) return openBlocked(Number(bl.dataset.blocked));
        const db = e.target.closest('.dv-body'); if (db && !e.target.closest('.dv-b')) { const r = db.getBoundingClientRect(); return openSessionAt(db.dataset.dayDate, Number(db.dataset.a) + (e.clientY - r.top) / Number(db.dataset.h) * 60 - 30); }
      }

      function render() {
        const dates = weekDates(st.week), keys = dates.map(ymd), todayKey = ymd(new Date());
        $('week-label').textContent = 'Tuần ' + pad(st.week);
        $('current-week-number').textContent = pad(st.week);
        $('week-range').textContent = `${pad(dates[0].getDate())}.${pad(dates[0].getMonth() + 1)}.${dates[0].getFullYear()} – ${pad(dates[6].getDate())}.${pad(dates[6].getMonth() + 1)}.${dates[6].getFullYear()}`;
        headState(); $('grid').dataset.day = String(st.selDay); 

        { const d = dates[st.selDay]; $('day-nav-dow').textContent = st.selDay === 6 ? 'Chủ nhật' : 'Thứ ' + ['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][st.selDay]; const away = st.week !== NOW_WEEK || st.selDay !== (new Date().getDay() + 6) % 7; $('day-nav-date').textContent = pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); $('day-today').classList.toggle('is-away', away); }
        $('day-tabs').innerHTML = DAY.map((n, i) => `<button type="button" data-day="${i}" aria-pressed="${i === st.selDay}">${i === 6 ? 'CN' : 'T' + (i + 2)} ${pad(dates[i].getDate())}/${pad(dates[i].getMonth() + 1)}</button>`).join('');
        const _list = visibleClasses(), maxS = Math.max(3, ..._list.map(c => st.sessions.filter(x => x.class_id === c.id).length));
        $('grid-head').innerHTML = '<th class="c-name">Lớp</th>' + DAY.map((n, i) =>
          `<th class="dcol d${i}${keys[i] === todayKey ? ' today' : ''}">${n}<div style="font-weight:500;opacity:.8">${pad(dates[i].getDate())}/${pad(dates[i].getMonth() + 1)}</div></th>`).join('');

        let html = '';
        html += '<tr class="special free"><td class="c-name">Lịch rảnh</td>' + keys.map((k, i) => {
          const f = freeTimes(k, i);
          return `<td class="dcol d${i}${k === todayKey ? ' today' : ''}" style="padding:8px 6px">${f.length ? f.map(x => `<span class="free-line">${x}</span>`).join('') : '–'}</td>`;
        }).join('') + '</tr>';
        html += '<tr class="special busy"><td class="c-name">Lịch bận</td>' + keys.map((k, i) =>
          `<td class="dcol d${i}${k === todayKey ? ' today' : ''}" data-blocked="${i}" style="padding:6px;cursor:pointer">${parseRanges(st.blocked[i]).map(r => `<span class="free-line">${fmt(r.s)} - ${fmt(r.e)}</span>`).join('') || '–'}</td>`).join('') + '</tr>';

        const list = _list;
        if (!list.length) html += '<tr><td colspan="8" class="p-6 text-center text-slate-400 text-sm">Không có lớp phù hợp.</td></tr>';
        list.forEach(c => {
          const s = classState(c), url = c.page_url || ('class.html?class=' + encodeURIComponent(c.class_code));
          const n = st.counts[c.id] || 0, sub = c.class_name && c.class_name !== c.class_code ? c.class_name : '';
          html += `<tr class="${s !== 'active' ? 'dim' : ''}"><td class="c-name"><div class="flex items-start justify-between gap-2"><div style="min-width:0">
            <div class="c-line"><a class="cls-link" href="${esc(url)}">${esc(c.class_code)}</a>${c.program ? `<span class="prog-chip" data-pc="${c.id}">${esc(CLASS_PROGRAM[c.program] || c.program)}</span>` : '<span class="prog-chip none">Chưa gắn chương trình</span>'}</div>
            ${sub ? `<div class="text-xs text-slate-500" style="overflow-wrap:anywhere">${esc(sub)}</div>` : ''}
            
            <div class="text-xs text-slate-500">${stuCell(c)}${s === 'inactive' ? '<div>Tạm ngưng</div>' : s === 'archived' ? '<div>Lưu trữ</div>' : ''}</div></div>
            <button type="button" class="icon-btn" style="width:36px;height:36px;flex:none" data-edit-class="${c.id}" aria-label="Sửa lớp ${esc(c.class_code)}"><i data-lucide="settings" class="w-4 h-4"></i></button></div></td>` + keys.map((k, i) => {
              const ss = sessionsOf(c.id, k);
              return `<td class="day dcol d${i}${k === todayKey ? ' today' : ''}" data-class="${c.id}" data-date="${k}">` + ss.map(x =>
                pillHtml(x, t5(x.start_time) + ' - ' + t5(x.end_time), pillTip(x))).join('') + '</td>';
            }).join('') + '</tr>';
        });
        $('grid-body').innerHTML = html;
        drawSv(_list, dates, keys, todayKey);
        const g = $('grid'), fr = g.querySelector('tr.free');
        g.style.setProperty('--h1', g.tHead.offsetHeight + 'px');
        if (fr) g.style.setProperty('--h2', fr.offsetHeight + 'px');
        $('page-msg').textContent = '';
        icons();
        renderMats(); renderLib();
        renderOverview();
      }

      async function loadOverviewFinance() {
        // Cùng công thức với tuition.html để số liệu khớp nhau.
        try {
          const now = new Date(), month = now.getFullYear() + '-' + pad(now.getMonth() + 1), DEFAULT_START = '2026-10', DEF_MONTHLY = 500000, DEF_RATE = 200000;
          const nextMonth = key => { const [y, m] = key.split('-').map(Number), d = new Date(y, m, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
          const kv = k => st.c.from('app_settings').select('value').eq('key', k).maybeSingle();
          const [sr, cr, lr, rr, crr, clr] = await Promise.all([
            st.c.from('students').select('id,class_id,student_name,is_active,monthly_tuition'),
            st.c.from('classes').select('id,class_code'),
            kv('tuition_ledger'), kv('student_tuition_rules'), kv('class_tuition_rules'), kv('tuition_closed_months')
          ]);
          if (sr.error || cr.error || lr.error || rr.error) { st.overviewFinance = null; return; }
          const obj = r => r && r.data && r.data.value && typeof r.data.value === 'object' ? r.data.value : {};
          const okCls = new Set((cr.data || []).filter(c => c.class_code !== '00.Teacher').map(c => c.id));
          const students = (sr.data || []).filter(x => okCls.has(x.class_id));
          const ledger = Object.assign({ payments: [], expenses: [], start: {}, opening: {}, waived: {} }, obj(lr));
          const rules = obj(rr), classRules = obj(crr), closed = obj(clr);
          const sres = await st.c.from('sessions').select('class_id,session_date,status').gte('session_date', (month < DEFAULT_START ? month : DEFAULT_START) + '-01').lt('session_date', nextMonth(month) + '-01');
          if (sres.error) { st.overviewFinance = null; return; }
          const counts = {};
          (sres.data || []).forEach(x => { if (x.status !== 'done' || !x.class_id) return; const m = x.session_date.slice(0, 7); counts[m] ||= {}; counts[m][x.class_id] = (counts[m][x.class_id] || 0) + 1; });
          const sessCount = (m, cid) => { const c = closed[m]; if (c && c[cid] != null) return Number(c[cid]); return Number((counts[m] || {})[cid] || 0); };
          const monthsBetween = (a, b) => { const out = []; if (!a || a > b) return out; let [y, m] = a.split('-').map(Number); const [ey, em] = b.split('-').map(Number); while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + pad(m)); if (++m > 12) { m = 1; y++; } } return out; };
          const billingStart = s => ledger.start[s.id] || DEFAULT_START;
          const billingRule = (s, m) => {
            const saved = rules[s.id];
            if (saved && Array.isArray(saved.history) && saved.history.length) { const h = saved.history.slice().sort((a, b) => a.from.localeCompare(b.from)), row = h.filter(x => x.from <= m).pop() || h[0]; if (row) return row; }
            if (!(saved && saved.mode)) { const c = classRules[s.class_id]; if (c && c.mode === 'session') return { mode: 'session', rate: Number(c.rate || 0) || DEF_RATE }; if (c && c.mode === 'monthly' && Number(c.amount)) return { mode: 'monthly', amount: Number(c.amount) }; }
            return saved && saved.mode ? saved : { mode: 'monthly', amount: Number(s.monthly_tuition || 0) || DEF_MONTHLY };
          };
          const waived = (s, m) => !!(ledger.waived && Array.isArray(ledger.waived[m]) && ledger.waived[m].includes(s.id));
          const feeFor = (s, m) => { if (m < billingStart(s) || waived(s, m)) return 0; const r = billingRule(s, m); if (r.mode === 'session') return Number(r.rate || DEF_RATE) * sessCount(m, s.class_id); return Number(r.amount ?? (Number(s.monthly_tuition || 0) || DEF_MONTHLY)); };
          const paidFor = (s, m) => ledger.payments.filter(x => Number(x.student_id) === s.id && x.month === m).reduce((n, x) => n + Number(x.amount || 0), 0);
          const oldBalance = s => { let b = Number(ledger.opening[s.id] || 0); monthsBetween(billingStart(s), month).slice(0, -1).forEach(k => { b += feeFor(s, k) - paidFor(s, k); }); return Math.max(0, b); };
          const curDue = s => Math.max(0, (s.is_active ? feeFor(s, month) : 0) - paidFor(s, month));
          const active = students.filter(s => s.is_active);
          const due = active.reduce((n, s) => n + feeFor(s, month), 0), paid = ledger.payments.filter(x => x.month === month).reduce((n, x) => n + Number(x.amount || 0), 0);
          const debt = active.reduce((n, s) => n + curDue(s), 0), arrears = students.reduce((n, s) => n + oldBalance(s), 0);
          const spend = ledger.expenses.filter(x => x.month === month), expenses = spend.reduce((n, x) => n + Number(x.amount || 0), 0);
          const rows = active.map(s => ({ name: s.student_name, cls: s.class_id, due: feeFor(s, month), paid: paidFor(s, month), debt: curDue(s), old: oldBalance(s) }));
          st.overviewFinance = { month, due, paid, debt, arrears, expenses, net: paid - expenses, rows, spend, oldRows: students.map(s => ({ name: s.student_name, cls: s.class_id, old: oldBalance(s) })) };
        } catch (_) { st.overviewFinance = null; }
      }

      function openFinList(key) {
        const f = st.overviewFinance; if (!f) return;
        const money = n => Number(n || 0).toLocaleString('vi-VN') + ' đ', code = id => { const c = st.classes.find(x => x.id === id); return c ? c.class_code : ''; };
        const T = { due: ['Học phí', 'due', f.rows.filter(r => r.due > 0)], old: ['Nợ cũ', 'old', f.oldRows.filter(r => r.old > 0)], paid: ['Đã thu', 'paid', f.rows.filter(r => r.paid > 0)], debt: ['Còn lại', 'debt', f.rows.filter(r => r.debt > 0)] };
        let items;
        if (key === 'spend') { $('dfin-title').textContent = 'Đã chi · tháng ' + f.month; items = f.spend.map(x => [esc(x.note || x.name || x.title || 'Khoản chi'), '', money(x.amount)]); }
        else { const t = T[key]; $('dfin-title').textContent = t[0] + ' · tháng ' + f.month; items = t[2].slice().sort((a, b) => natural(code(a.cls), code(b.cls)) || String(a.name).localeCompare(String(b.name), 'vi')).map(r => [esc(r.name), esc(code(r.cls)), money(r[t[1]])]); }
        const total = key === 'spend' ? f.expenses : key === 'old' ? f.arrears : f[key];
        $('dfin-list').innerHTML = items.length ? items.map(i => `<div class="fin-row"><b>${i[0]}</b><small>${i[1]}</small><span>${i[2]}</span></div>`).join('') + `<div class="fin-row fin-total"><b>Tổng · ${items.length}${key === 'spend' ? ' khoản' : ' học viên'}</b><small></small><span>${money(total)}</span></div>` : '<p class="overview-empty">Chưa có mục nào.</p>';
        openDlg('dlg-fin');
      }

      function renderOverview() {
        if (!$('overview-stats')) return;
        const activeClasses = st.classes.filter(c => classState(c) === 'active').length, totalClasses = st.classes.length;
        const weekSessions = st.sessions.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)), doneSessions = weekSessions.filter(s => ['done', 'makeup'].includes(s.status)).length;
        const fmtMoney = n => n == null ? '–' : Number(n).toLocaleString('vi-VN') + ' đ';
        const stats = [
          { icon: 'book-open-check', label: 'Lớp đang hoạt động', value: activeClasses, note: totalClasses + ' lớp tất cả', href: 'classes.html' },
          { icon: 'users', label: 'Học viên đang học', value: st.activeStudentCount, note: st.unassignedCount + ' chưa xếp lớp', href: 'student-list.html' },
          { icon: 'calendar-check', label: 'Buổi học trong tuần', value: weekSessions.length, note: doneSessions + ' buổi đã hoàn thành', view: 'schedule' },
          { icon: 'library', label: 'Học liệu tuần này', value: st.mats.length, note: 'bài học và bài tập', href: 'index.html#lib' }
        ];
        $('overview-stats').innerHTML = stats.map((x, i) => `<a class="overview-stat overview-stat-${i + 1}" ${x.href ? `href="${x.href}"` : `href="#schedule" data-home-view="schedule"`}><span class="overview-stat-icon"><i data-lucide="${x.icon}"></i></span><span class="overview-stat-label">${x.label}</span><b>${x.value}</b><small>${x.note}</small></a>`).join('');
        if (!window.__statList) { window.__statList = true; document.addEventListener('click', e => {
          const a = e.target.closest('.overview-stat'); if (!a) return; const n = [...document.querySelectorAll('.overview-stat')].indexOf(a) + 1, code = id => (st.classes.find(x => x.id === id) || {}).class_code || '';
          const day = d => { const x = new Date(d + 'T00:00:00'); return pad(x.getDate()) + '/' + pad(x.getMonth() + 1); };
          const stuRows = fn => { const out = []; st.classes.filter(fn).forEach(c => (st.roster[c.id] || []).forEach(nm => out.push({ name: nm.student_name || nm, sub: c.class_code, val: '' }))); return out; };
          let r;
          if (n === 1) { const rows = () => ({ title: 'Lớp học', rows: st.classes.filter(c => !c.is_archived).sort((a, b) => (classState(b) === 'active') - (classState(a) === 'active') || natural(a.class_code, b.class_code)).map(c => { const on = classState(c) === 'active', names = (st.roster[c.id] || []).map(x => String(x).trim().split(/\s+/).pop()).filter(Boolean), shown = names.slice(0, 4).join(', ') + (names.length > 4 ? ', ...' : ''); return { name: c.class_code, sub: shown || '–', val: on ? (st.counts[c.id] || 0) + ' HV' : 'Tạm ngưng', href: c.page_url || 'class.html?class=' + encodeURIComponent(c.class_code), acts: [{ icon: on ? 'pause' : 'play', title: on ? 'Chuyển sang Tạm ngưng' : 'Chuyển sang Đang học', fn: async () => { const u = await st.c.from('classes').update({ is_active: !on }).eq('id', c.id); if (u.error) { LMS.toast(LMS.friendlyError(u.error)); return; } await loadClasses(); await refresh(on ? 'Đã chuyển lớp sang Tạm ngưng.' : 'Đã chuyển lớp sang Đang học.'); } }, { icon: 'settings', title: 'Sửa lớp', close: true, fn: () => openClass(c.id) }] }; }), opt: { unit: 'lớp', cols: '84px minmax(0,1fr) 78px var(--c4)' } }); const x = rows(); e.preventDefault(); LMSTile.show(x.title, x.rows, Object.assign({ reload: rows }, x.opt)); return; }
          else if (n === 2) r = ['Học viên đang học', stuRows(() => true), 'học viên'];
          else if (n === 3) r = ['Buổi học trong tuần', st.sessions.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)).sort((a, b) => a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time)).map(s => ({ name: code(s.class_id), sub: day(s.session_date) + ' · ' + t5(s.start_time), val: s.status === 'done' || s.status === 'makeup' ? 'Đã học' : '', acts: [{ icon: 'pencil', title: 'Sửa buổi học', close: true, fn: () => openSession(s.id, s.class_id, s.session_date) }] })), 'buổi'];
          else if (n === 4) r = ['Học liệu tuần này', st.mats.map(m => ({ name: m.title, sub: m.kind === 'slide' ? 'Slide' : m.kind === 'homework' ? 'Bài tập' : 'Bài học', val: '', href: m.url, acts: [{ icon: 'pencil', title: 'Sửa học liệu', close: true, fn: () => openMat(m.id) }] })), 'mục'];
          if (!r) return; e.preventDefault(); LMSTile.show(r[0], r[1], { unit: r[2] });
        }); }
        const f = st.overviewFinance;
        $('overview-finance').innerHTML = `<div class="overview-section-title"><div><h2>Học phí tháng ${f ? f.month : 'này'}</h2><p>Tổng hợp từ tab Học phí</p></div><a href="tuition.html">Chi tiết <i data-lucide="arrow-right"></i></a></div><div class="overview-money-grid">${[
          ['Học phí', f && fmtMoney(f.due), 'wallet', 'due'], ['Nợ cũ', f && fmtMoney(f.arrears), 'history', 'old'], ['Đã thu', f && fmtMoney(f.paid), 'circle-dollar-sign', 'paid'], ['Còn lại', f && fmtMoney(f.debt), 'clock-3', 'debt'], ['Đã chi', f && fmtMoney(f.expenses), 'receipt', 'spend']
        ].map(x => `<div class="overview-money"${f ? ` data-fin="${x[3]}" role="button" tabindex="0"` : ''}><i data-lucide="${x[2]}"></i><span>${x[0]}</span>${x[1] ? `<b class="money-hidden" role="button" tabindex="0" data-money="${x[1]}" aria-label="Bấm để hiện số tiền"><i data-lucide="eye-off"></i></b>` : '<b>–</b>'}</div>`).join('')}</div>`;
        if (!window.__finOpen) { window.__finOpen = true; const op = e => { const it = e.target.closest('.overview-money[data-fin]'); if (!it || e.target.closest('b[data-money]')) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); openFinList(it.dataset.fin); }; document.addEventListener('click', op); document.addEventListener('keydown', op); }
        if (!window.__moneyToggle) { window.__moneyToggle = true; const tg = e => { const b = e.target.closest('.overview-money > b[data-money]'); if (!b) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); const hide = !b.classList.contains('money-hidden'); b.classList.toggle('money-hidden', hide); b.innerHTML = hide ? '<i data-lucide="eye-off"></i>' : b.dataset.money; b.setAttribute('aria-label', hide ? 'Bấm để hiện số tiền' : 'Bấm để ẩn số tiền'); if (hide) icons(); }; document.addEventListener('click', tg); document.addEventListener('keydown', tg); }
        const dates = weekDates(NOW_WEEK), first = dates[0], last = dates[6];
        $('overview-week-label').textContent = pad(first.getDate()) + '/' + pad(first.getMonth() + 1) + ' – ' + pad(last.getDate()) + '/' + pad(last.getMonth() + 1);
        const today = ymd(new Date()), upcoming = (st.nowSessions || (st.week === NOW_WEEK ? st.sessions : [])).filter(s => s.session_date >= today && sessEnd(s) >= new Date() && !['cancel', 'holiday', 'cancel_free', 'done'].includes(s.status)).sort((a, b) => a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time));
        $('overview-upcoming').innerHTML = upcoming.length ? (() => { const gs = []; upcoming.forEach(s => { const g = gs[gs.length - 1]; if (g && g[0].session_date === s.session_date && g[0].start_time === s.start_time) g.push(s); else gs.push([s]); }); const LIM = 5; return gs.map((g, gi) => { const hid = gi >= LIM ? ' hidden data-more' : ''; const s = g[0], d = new Date(s.session_date + 'T00:00:00'), href = c => esc(c && (c.page_url || 'class.html?class=' + encodeURIComponent(c.class_code)) || 'classes.html'), cs = g.map(x => st.classes.find(y => y.id === x.class_id)), dt = `<span class="overview-session-date"><b>${pad(d.getDate())}</b><small>${DAY[(d.getDay() + 6) % 7].replace('Thứ ', 'T').replace('Chủ nhật', 'CN')}</small></span>`, tm = `<span class="overview-session-time">${t5(s.start_time)}</span>`; if (g.length === 1) { const c = cs[0]; return `<a class="overview-session"${hid} href="${href(c)}">${dt}<span class="overview-session-info"><b>${esc(c ? c.class_code : 'Lớp')}</b><small>${esc(lessonOf(s) || s.note || 'Buổi học')}</small></span>${tm}</a>`; } return `<div class="overview-session"${hid}>${dt}<span class="overview-session-info"><b>${g.map((x, k) => `<a class="overview-session-link" href="${href(cs[k])}">${esc(cs[k] ? cs[k].class_code : 'Lớp')}</a>`).join(' · ')}</b><small>Buổi học</small></span>${tm}</div>`; }).join('') + (gs.length > LIM ? `<button type="button" class="overview-more" onclick="const o=this.parentNode.querySelectorAll('[data-more]'),h=this.dataset.open!=='1';o.forEach(e=>e.hidden=!h);this.dataset.open=h?'1':'';this.textContent=h?'Thu gọn':'Xem thêm ${gs.length - LIM} buổi'">Xem thêm ${gs.length - LIM} buổi</button>` : ''); })() : '<p class="overview-empty">Không còn buổi học sắp tới trong tuần này.</p>';
        icons();
      }

      /* ---------- Bài học theo tuần ---------- */
      const isHttp = u => /^https?:\/\/\S+$/i.test(u || '');
      const weekKey = () => ymd(weekDates(st.week)[0]);
      const PROGRAM = { AC: 'GS', IE: 'IE', TO: 'TO', GT: 'GT' };
      const matClasses = () => st.classes.filter(c => !c.is_archived).sort((a, b) => natural(a.class_code, b.class_code));
      async function loadMats() {
        const r = await st.c.from('week_materials').select('id,week_start,kind,skill,title,url,class_ids,sort_order,session_dates')
          .eq('week_start', weekKey()).order('sort_order').order('id');
        if (r.error) throw r.error;
        st.mats = r.data || [];
      }
      async function setView(v, forceRender = false) {
        const sameView = st.view === v;
        st.view = v;
        document.documentElement.dataset.lmsView = v;
        $('page-title').textContent = v === 'overview' ? 'Tổng quan' : v === 'lib' ? 'Học liệu' : v === 'mat' ? 'Bài học tuần' : 'Lịch tuần';
        $('view-overview').hidden = v !== 'overview'; $('view-schedule').hidden = v !== 'schedule'; $('view-mat').hidden = v !== 'mat'; $('view-lib').hidden = v !== 'lib';
        document.querySelectorAll('.tabbar [data-view]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.view === v)));
        if ($('tabbar')) $('tabbar').style.display = v === 'lib' ? 'none' : '';
        if ($('nav-lib')) {
          document.querySelectorAll('#lms-nav a').forEach(a => a.removeAttribute('aria-current'));
          const activeNav = v === 'lib' ? 'nav-lib' : v === 'schedule' ? 'nav-home' : v === 'overview' ? 'nav-overview' : null;
          if (activeNav) $(activeNav).setAttribute('aria-current', 'page');
        }
        headState();
        if (sameView && !forceRender && !(v === 'lib' && !st.libLoaded)) return;
        if (v === 'lib') {
          if (!st.libLoaded) $('lib-list').innerHTML = '<p class="py-8 text-center text-slate-500">Đang tải học liệu…</p>';
          try { await loadLib(); } catch (e) { $('page-msg').textContent = LMS.friendlyError(e); }
          headState(); renderLib();
        }
        else if (v === 'overview') render();
        else render();
      }
      function curMon() { return toMon(ymd(new Date())); }
      function libKey() { return st.libWeek === 'all' ? '' : st.libWeek === 'current' ? curMon() : st.libWeek; }
      function headState() {
        const lib = st.view === 'lib', bt = $('btn-today');
        if (lib) {
          const k = libKey();
          $('week-label').textContent = 'Học liệu'; $('week-range').textContent = 'Mọi tuần, mới nhất trước';
          bt.innerHTML = 'Tuần <span id="current-week-number">' + pad(weekNoOf(k || curMon())) + '</span>';
        } else if (!bt.querySelector('#current-week-number')) bt.innerHTML = 'Tuần <span id="current-week-number">' + pad(st.week) + '</span>';
        const on = lib ? libKey() === curMon() : st.week === NOW_WEEK;
        $('btn-thisweek').classList.toggle('on', on);
      }
      function libShift(d) {
        const base = libKey() || curMon(), [y, m, dd] = base.split('-').map(Number), dt = new Date(y, m - 1, dd + d);
        st.libWeek = ymd(dt) === curMon() ? 'current' : ymd(dt); renderLib(); headState();
      }
      const SKILL = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking', grammar: 'Grammar', vocabulary: 'Vocabulary' };
      const kindText = m => (m.kind === 'homework' ? 'Bài tập' : m.kind === 'slide' ? 'Slide' : 'Bài học') + (m.skill && SKILL[m.skill] ? ' · ' + SKILL[m.skill] : '');
      const toMon = k => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number), dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() - (dt.getDay() + 6) % 7); return ymd(dt); };
      const weekNoOf = key => { const [y, m, d] = key.split('-').map(Number); return 1 + Math.round((new Date(y, m - 1, d) - BASE_MONDAY) / (7 * 864e5)); };
      async function loadLib(force) {
        if (st.libLoaded && !force) return;
        const [r, a, ac] = await Promise.all([
          st.c.from('week_materials').select('id,week_start,kind,skill,title,url,class_ids,sort_order,session_dates').order('week_start', { ascending: false }).order('sort_order').order('id'),
          st.c.from('assignments').select('id,assignment_code,assignment_name,week_start,due_at,kind,skill,page_path').eq('is_active', true),
          st.c.from('assignment_classes').select('assignment_id,class_id,week_start,due_at,session_dates').eq('is_active', true)
        ]);
        if (r.error) throw r.error; if (a.error) throw a.error; if (ac.error) throw ac.error;
        st.lib = r.data || [];
        const am = {}; (a.data || []).forEach(x => { am[x.id] = x; });
        const g = {};
        (ac.data || []).forEach(row => {
          const x = am[row.assignment_id]; if (!x) return;
          const wk = toMon(row.week_start || x.week_start), key = x.id + '|' + wk;
          (g[key] = g[key] || { kind: x.kind === 'lesson' ? 'lesson' : 'homework', asg: true, skill: x.skill || '', page: x.page_path || '', code: x.assignment_code, title: x.assignment_name || x.assignment_code, week_start: wk, due_at: row.due_at || x.due_at, class_ids: [], dues: {}, dates: {} }).class_ids.push(row.class_id);
          g[key].dues[row.class_id] = row.due_at || x.due_at; g[key].dates[row.class_id] = row.session_dates || [];
        });
        st.libAsg = Object.keys(g).map(k => g[k]);
        st.asgByPath = {}; (a.data || []).forEach(x => { if (x.page_path) st.asgByPath[String(x.page_path).toLowerCase()] = x; });
        await scanRepo();
        st.libLoaded = true;
      }
      const SCAN_BASE = new URL('./', location.href).href;
      const SCAN_DIR = { ielts: 'ielts', toeic: 'toeic', gs: 'gs', gt: 'comm' };
      async function scanRepo() {
        if (Date.now() - st.scanAt < 120000) return;
        st.scanAt = Date.now() - 90000;
        try {
          const b = new URL(SCAN_BASE), owner = b.hostname.split('.')[0], repo = b.pathname.replace(/\//g, '') || 'workspace';
          const r = await fetch('https://api.github.com/repos/' + owner + '/' + repo + '/git/trees/main?recursive=1');
          if (!r.ok) throw new Error('github ' + r.status);
          const j = await r.json(), out = [];
          (j.tree || []).forEach(t => {
            const m = t.type === 'blob' && /^(ielts|toeic|gs|gt|ac\d{2})\/w(\d{1,2})\/([^\/]+)\.html$/i.exec(t.path);
            if (m) out.push({ scan: true, kind: 'lesson', skill: '', path: t.path.toLowerCase(), url: SCAN_BASE + t.path.split('/').map(encodeURIComponent).join('/'), prog: SCAN_DIR[m[1].toLowerCase()] || (m[1].toLowerCase() === 'ac12' ? 'ac12' : 'gs'), week_start: ymd(weekDates(Number(m[2]))[0]), class_ids: [], title: m[3].replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()) });
          });
          await Promise.all(out.slice(0, 60).map(async x => {
            try {
              const rr = await fetch(x.url, { cache: 'no-store' }); if (!rr.ok || !rr.body) return;
              const rd = rr.body.getReader(), ch = await rd.read(); rd.cancel();
              const html = new TextDecoder().decode(ch.value || new Uint8Array());
              const meta = /<meta\b[^>]*name=[\"']assignment-title[\"'][^>]*content=[\"']([^\"']*)[\"']/i.exec(html);
              const t = /<title>([^<]*)<\/title>/i.exec(html);
              if (meta && meta[1].trim()) x.title = meta[1].trim();
              else if (t && t[1].trim()) x.title = t[1].trim();
            } catch (e) { }
          }));
          st.scanAll = out; st.scanAt = Date.now(); st.scanErr = '';
          try { localStorage.setItem('gb_scan_cache', JSON.stringify(out)); } catch (e) { }
        } catch (e) {
          if (!st.scanAll.length) { try { st.scanAll = JSON.parse(localStorage.getItem('gb_scan_cache') || '[]'); } catch (x) { st.scanAll = []; } }
          if (!st.scanErr) { st.scanErr = 'x'; try { LMS.toast('Không quét được GitHub lúc này (có thể do giới hạn lượt gọi). Đang dùng danh sách đã lưu lần trước, thử lại sau ít phút.'); } catch (x) { } }
        }
      }
      function scanItems() {
        const base = new URL(SCAN_BASE).pathname, known = new Set();
        const add = u => { try { known.add(decodeURIComponent(new URL(u, location.href).pathname).toLowerCase().replace(/^\/workspace\//, '').replace(base.toLowerCase(), '')); } catch (e) { } };
        st.lib.forEach(m => add(m.url)); st.libAsg.forEach(m => { if (m.page) add(m.page); });
        return st.scanAll.filter(x => !known.has(x.path));
      }
      function previewAsg(code) {
        const m = st.libAsg.find(x => x.code === code); if (!m || !m.page) return;
        const u = new URL(m.page, location.href); u.searchParams.set('s', '0000'); window.open(u.href, '_blank', 'noopener');
      }
      async function renameAsg(code) { return openAsg(code); }
      function libItem(m) {
              if (m.scan) {
                const reg = (st.asgByPath || {})[m.path];
                if (reg) return `<div class="mat-item"><div class="min-w-0 flex-1"><a class="mat-title" href="${esc(m.url)}">${esc(m.title)}</a>
                  <div class="text-xs text-slate-500 mt-1"><span class="text-rose-700">Chưa giao cho lớp nào</span></div></div>
                  <button type="button" class="icon-btn" data-edit-asg="${esc(reg.assignment_code)}" aria-label="Giao bài cho lớp"><i data-lucide="send" class="w-4 h-4"></i></button></div>`;
                return `<div class="mat-item"><div class="min-w-0 flex-1"><a class="mat-title" href="${esc(m.url)}">${esc(m.title)}</a>
                  <div class="text-xs text-slate-500 mt-1"><span class="text-rose-700">Chưa giao cho lớp nào</span></div></div>
                  <button type="button" class="icon-btn" data-give-scan="${esc(m.path)}" aria-label="Giao bài" title="Giao bài (chọn file có key nếu bài chưa có đáp án)"><i data-lucide="send" class="w-4 h-4"></i></button>
                  <button type="button" class="icon-btn" data-add-scan="${esc(m.path)}" aria-label="Thêm làm link hoặc slide" title="Thêm làm link hoặc slide (không chấm điểm)"><i data-lucide="plus" class="w-4 h-4"></i></button></div>`;
              }
              if (m.asg) {
                const due = m.due_at ? new Date(m.due_at) : null;
                return `<div class="mat-item"><div class="min-w-0 flex-1"><div style="font-weight:700;color:var(--t-primary);overflow-wrap:anywhere">${esc(m.title)}</div>
                  <div class="text-xs text-slate-500 mt-1">${kindText(m)} · Đề${due ? ' · Hạn ' + pad(due.getDate()) + '/' + pad(due.getMonth() + 1) : ''} · ${targetsText(m)}</div></div>
                  ${m.page ? `<button type="button" class="icon-btn" data-prev-asg="${esc(m.code)}" aria-label="Xem thử bài làm"><i data-lucide="eye" class="w-4 h-4"></i></button>` : ''}
                  <button type="button" class="icon-btn" data-rename-asg="${esc(m.code)}" aria-label="Sửa tên"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                  <button type="button" class="icon-btn" data-edit-asg="${esc(m.code)}" aria-label="Giao lại bài"><i data-lucide="send" class="w-4 h-4"></i></button></div>`;
              }
              return `<div class="mat-item"><div class="min-w-0 flex-1">
                <a class="mat-title" href="${isHttp(m.url) ? esc(m.url) : '#'}">${esc(m.title)}</a>
                <div class="text-xs text-slate-500 mt-1">${kindText(m)} · ${targetsText(m)}</div></div>
                <button type="button" class="icon-btn" data-edit-mat="${m.id}" aria-label="Sửa mục"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                <button type="button" class="icon-btn" data-del-mat="${m.id}" aria-label="Xóa mục" style="color:#be123c"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>`;
      }
      const matDates = m => Array.isArray(m.session_dates) ? m.session_dates : [];
      const tabsEl = $('lib-tabs'), tabsHome = { p: tabsEl.parentNode, n: tabsEl.nextSibling };
      function placeTabs() {
        const mob = true, acts = document.querySelector('#view-lib .lib-actions');
        if (!acts) return;
        if (mob && tabsEl.parentNode !== acts) acts.insertBefore(tabsEl, acts.firstChild);
        else if (!mob && tabsEl.parentNode === acts) tabsHome.p.insertBefore(tabsEl, tabsHome.n);
      }
      matchMedia('(max-width:640px)').addEventListener('change', placeTabs);
      placeTabs();
      function weekByClass(k, items) {
        const wd = k ? weekDatesFrom(k) : [], dayName = d => { const i = wd.map(ymd).indexOf(d); return i < 0 ? d : (i === 6 ? 'CN' : 'T' + (i + 2)) + ' ' + pad(wd[i].getDate()) + '/' + pad(wd[i].getMonth() + 1); };
        const dmy = v => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : ''; };
        const codeOf = id => (st.classes.find(c => c.id === id) || { class_code: '#' + id }).class_code;
        st.libOpenCls = st.libOpenCls || new Set();
        const orphan = items.filter(m => m.scan || !(m.class_ids || []).length), given = items.filter(m => !m.scan && (m.class_ids || []).length);
        const row = m => {
          const ids = [...m.class_ids].sort((x, y) => natural(codeOf(x), codeOf(y))), hw = m.kind === 'homework';
          const lines = ids.map(id => {
            let info;
            const ds = m.asg ? ((m.dates && m.dates[id]) || []) : matDates(m);
            if (hw) { const d = dmy((m.dues && m.dues[id]) || m.due_at); info = (ds.length ? ds.map(dayName).join(', ') + ' · ' : '') + (d ? 'Hạn ' + d : 'Chưa đặt hạn'); }
            else { info = ds.length ? ds.map(dayName).join(', ') : 'Cả tuần'; }
            return `<div class="mt-line"><b>${esc(codeOf(id))}</b><span>${esc(info)}</span></div>`;
          }).join('');
          const acts = m.asg
            ? `${m.page ? `<button type="button" class="icon-btn" data-prev-asg="${esc(m.code)}" aria-label="Xem thử bài làm"><i data-lucide="eye" class="w-4 h-4"></i></button>` : ''}<button type="button" class="icon-btn" data-rename-asg="${esc(m.code)}" aria-label="Sửa bài" title="Sửa bài và giao lớp"><i data-lucide="pencil" class="w-4 h-4"></i></button>`
            : `${isHttp(m.url) ? `<a class="icon-btn" href="${esc(m.url)}" target="_blank" rel="noopener" aria-label="Mở link"><i data-lucide="external-link" class="w-4 h-4"></i></a>` : ''}<button type="button" class="icon-btn" data-edit-mat="${m.id}" aria-label="Sửa mục"><i data-lucide="pencil" class="w-4 h-4"></i></button><button type="button" class="icon-btn" data-del-mat="${m.id}" aria-label="Xóa mục" style="color:#be123c"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`;
          const ckey = k + '|m|' + (m.asg ? m.code : m.id);
          (st.mtMap = st.mtMap || {})[ckey] = { title: m.title, lines, acts, hw };
          return `<div class="mt-class mt-item"><button type="button" class="mt-row" data-mt-key="${ckey}"><span class="mt-name">${esc(m.title)}</span><span class="tag bg-slate-100 text-slate-600 mt-count"><i data-lucide="users" class="mt-ic"></i>${ids.length} lớp</span></button></div>`;
        };
        const regKey = m => { row(m); return k + '|m|' + (m.asg ? m.code : m.id); };
        const stemOf = m => { let u = m.asg ? (m.page || '') : (m.url || ''); u = String(u).split('?')[0].split('/').pop().replace(/\.html?$/i, '').toLowerCase().replace(/-(lesson|inclass|in-class|present|homework)$/, ''); return u || String(m.title).toLowerCase(); };
        const baseName = t => String(t).replace(/\s*\((lesson|in[- ]?class|homework)\)\s*$/i, '').replace(/\s+lesson\s*$/i, '');
        const typeOf = m => m.kind === 'homework' ? 'hw' : m.kind === 'slide' ? 'sl' : 'ls';
        const grp = {}, order = [];
        given.forEach(m => { const g = stemOf(m); if (!grp[g]) { grp[g] = []; order.push(g); } grp[g].push(m); });
        const out = order.length ? '<div class="mt-tbl"><div class="mt-th"><span>Tên</span><span>Chương trình</span><span>Bài học</span><span>Bài tập</span><span>Slide</span></div>' + order.map(g => {
          const L = grp[g], nm = L.find(m => m.kind === 'homework') || L[0], cls = new Set(); L.forEach(m => (m.class_ids || []).forEach(c => cls.add(c)));
          const progTxt = ids => { const r = [...new Set(ids.map(id => { const c = String(codeOf(id) || '').toUpperCase(); return /^AC12/.test(c) ? 'AC12' : /^IE/.test(c) ? 'IE' : /^TO/.test(c) ? 'TO' : /^GT/.test(c) ? 'GT' : /^(AC|GS)/.test(c) ? 'GS' : ''; }).filter(Boolean))]; return r.length ? r.join(', ') : '—'; };
          const bkey = k + '|b|' + g, TL = { ls: 'Bài học', hw: 'Bài tập', sl: 'Slide' };
          L.forEach(m => regKey(m));
          const infoOf = (m, id) => { const ds = m.asg ? ((m.dates && m.dates[id]) || []) : matDates(m); if (m.kind === 'homework') { const d = dmy((m.dues && m.dues[id]) || m.due_at); return (ds.length ? ds.map(dayName).join(', ') + ' · ' : '') + (d ? 'Hạn ' + d : 'Chưa đặt hạn'); } return ds.length ? ds.map(dayName).join(', ') : 'Cả tuần'; };
          const cellOf = (t, id) => { const m = L.find(x => typeOf(x) === t && (x.class_ids || []).includes(id)); return `<span>${m ? esc(infoOf(m, id)) : '—'}</span>`; };
          st.mtMap[bkey] = { title: baseName(nm.title), blk: g, lines: '<div class="mt-m mt-mh"><span>Lớp</span><span>Bài học</span><span>Bài tập</span><span>Slide</span></div>' + [...cls].sort((x, y) => natural(codeOf(x), codeOf(y))).map(id => `<div class="mt-m"><b>${esc(codeOf(id))}</b>${cellOf('ls', id)}${cellOf('hw', id)}${cellOf('sl', id)}</div>`).join('') };
          const cell = (t, lab) => { const xs = L.filter(m => typeOf(m) === t); return `<span class="mt-td" data-l="${lab}">${xs.length ? xs.map(m => m.asg ? `<button type="button" class="mt-link" data-prev-asg="${esc(m.code)}">Link</button>` : (isHttp(m.url) ? `<a class="mt-link" href="${esc(m.url)}" target="_blank" rel="noopener">Link</a>` : '—')).join(' ') : '—'}</span>`; };
          return `<div class="mt-tr"><span class="mt-td mt-tn"><button type="button" class="mt-tnb" data-mt-blk="${esc(bkey)}">${esc(baseName(nm.title))}</button></span><span class="mt-td" data-l="Chương trình">${esc(progTxt([...cls]))}</span>${cell('ls', 'Bài học')}${cell('hw', 'Bài tập')}${cell('sl', 'Slide')}</div>`;
        }).join('') + '</div>' : '';
        const og = {}, oord = []; orphan.filter(m => m.scan).forEach(m => { const g = stemOf(m); if (!og[g]) { og[g] = []; oord.push(g); } og[g].push(m); });
        const sufT = p => /-(inclass|in-class|present)\.html?$/i.test(p) ? 'Slide' : /-lesson\.html?$/i.test(p) ? 'Bài học' : 'Bài tập';
        const scanRows = oord.map(g => { const L = og[g], nm = L.find(m => sufT(m.path) === 'Bài tập') || L[0], tags = [...new Set(L.map(m => { const r = (st.asgByPath || {})[m.path]; return r ? (r.kind === 'homework' ? 'Bài tập' : 'Bài học') : sufT(m.path); }))]; return `<div class="mat-item"><div class="min-w-0 flex-1"><div style="font-weight:700;color:var(--t-primary);overflow-wrap:anywhere">${esc(baseName(nm.title))}</div><div class="text-xs text-slate-500 mt-1"><span class="text-rose-700">Chưa giao cho lớp nào</span> · ${tags.join(' · ')}</div></div><button type="button" class="icon-btn" data-blk="${esc(g)}" aria-label="Giao cả khối" title="Giao cả khối"><i data-lucide="send" class="w-4 h-4"></i></button></div>`; });
        const restOrph = orphan.filter(m => !m.scan).map(libItem), orphAll = scanRows.concat(restOrph);
        const orph = orphAll.length ? `<div class="mt-class" style="padding:14px 16px"><div class="font-bold text-rose-700 mb-2">Chưa giao cho lớp nào</div><div class="flex flex-col gap-2">${orphAll.join('')}</div></div>` : '';
        return out + orph;
      }
      function renderLib() {
        if (st.view !== 'lib') return;
        $('lib-list').querySelectorAll('details[data-week-group]').forEach(d => { st.libCollapsed[d.dataset.weekGroup] = !d.open; });
        const allItems = st.lib.concat(st.libAsg).concat(scanItems()), weekSel = $('lib-week-scope'), currentWeek = toMon(ymd(new Date()));
        const weekKeys = [...new Set(allItems.map(m => toMon(m.week_start)).filter(Boolean))].sort().reverse();
        if (/^\d{4}-/.test(st.libWeek) && !weekKeys.includes(st.libWeek)) { weekKeys.push(st.libWeek); weekKeys.sort().reverse(); }
        const weekLabel = key => { const start = new Date(key + 'T00:00:00'), end = new Date(start); end.setDate(end.getDate() + 6); return `Tuần ${pad(weekNoOf(key))} · ${pad(start.getDate())}.${pad(start.getMonth()+1)}.${start.getFullYear()} – ${pad(end.getDate())}.${pad(end.getMonth()+1)}.${end.getFullYear()}`; };
        weekSel.innerHTML = '<option value="all">Tất cả các tuần</option><option value="current">Tuần hiện tại</option>' + weekKeys.map(k => `<option value="${k}">${weekLabel(k)}</option>`).join('');
        if (st.libWeek !== 'all' && st.libWeek !== 'current' && !weekKeys.includes(st.libWeek)) st.libWeek = 'all';
        weekSel.value = st.libWeek;
        $('week-range').textContent = st.libWeek === 'all' ? 'Tất cả các tuần · mới nhất trước' : weekLabel(st.libWeek === 'current' ? currentWeek : st.libWeek);
        const sel = $('lib-class'), cur = sel.value;
        sel.innerHTML = '<option value="">Tất cả lớp</option>' + matClasses().map(c => `<option value="${c.id}">${esc(c.class_code)}</option>`).join('');
        sel.value = cur;
        const q = $('lib-search').value.trim().toLowerCase(), cid = Number(sel.value) || 0, kind = $('lib-kind').value;
        const selectedWeek = st.libWeek === 'current' ? currentWeek : st.libWeek;
        const base = allItems.filter(m => (st.libWeek === 'all' || toMon(m.week_start) === selectedWeek) && (!q || m.title.toLowerCase().includes(q)) && (!cid || (m.class_ids || []).includes(cid)) && (!kind || m.kind === kind) && (!$('lib-skill').value || m.skill === $('lib-skill').value));
        const PL = { ielts: 'IE', comm: 'GT', toeic: 'TO', gs: 'GS' }, PS = { ielts: 'IE', comm: 'GT', toeic: 'TO', gs: 'GS' };
        const progKey = code => { const c = String(code || '').toUpperCase(); return /^IE/.test(c) ? 'ielts' : /^TO/.test(c) ? 'toeic' : /^GT/.test(c) ? 'comm' : /^(AC|GS)/.test(c) ? 'gs' : ''; };
        const progsOf = m => m.scan ? [m.prog === 'ac12' ? 'gs' : m.prog] : [...new Set((m.class_ids || []).map(id => { const c = st.classes.find(x => x.id === id); return c ? progKey(c.class_code) : ''; }).filter(Boolean))];
        const present = Object.keys(PL);
        if (st.libProg && !present.includes(st.libProg)) st.libProg = '';
        $('lib-tabs').innerHTML = ([['', 'Tất cả', 'Tất cả']].concat(present.map(k => [k, PL[k], PS[k]])).map(t => `<button type="button" class="ptab" role="tab" data-ptab="${t[0]}" aria-label="${esc(t[1])}" aria-pressed="${st.libProg === t[0]}"><span class="pl-full">${t[1]}</span><span class="pl-short">${t[2]}</span></button>`).join('')) + `<select id="lib-psel" class="ptab-sel" aria-label="Chọn chương trình"${st.libProg ? ' data-on="1"' : ''}><option value="">Chương trình</option>${present.map(k => `<option value="${k}"${st.libProg === k ? ' selected' : ''}>${PL[k]}</option>`).join('')}</select>`;
        placeTabs();
        const list = st.libProg ? base.filter(m => progsOf(m).includes(st.libProg)) : base;
        const byWeek = {}; list.forEach(m => { const k = toMon(m.week_start) || ''; (byWeek[k] = byWeek[k] || []).push(m); });
        const keys = Object.keys(byWeek).sort().reverse();
        $('lib-list').innerHTML = keys.length ? keys.map(k => {
          let head = 'Chưa gán tuần';
          if (k) { const n = weekNoOf(k), d = weekDates(n); head = `Tuần ${pad(n)} <span class="font-normal text-slate-500">(${pad(d[0].getDate())}.${pad(d[0].getMonth() + 1)} – ${pad(d[6].getDate())}.${pad(d[6].getMonth() + 1)})</span>`; }
          const collapseKey = k || '__none__';
          return `<details class="lib-week-group bg-white rounded-2xl border border-slate-200${k && k === curMon() ? ' is-current' : ''}" data-week-group="${collapseKey}" ${st.libCollapsed[collapseKey] === false ? 'open' : ''}><summary class="lib-week-summary"><span><span class="lib-week-title">${head}${k && k === curMon() ? '<span class="lib-now">Tuần này</span>' : ''}</span><small>${new Set(byWeek[k].map(blkStem)).size} mục</small></span><i data-lucide="chevron-down" aria-hidden="true"></i></summary>
            <div class="lib-week-items space-y-2">${weekByClass(k, byWeek[k])}</div></details>`;
        }).join('') : '<p class="text-sm text-slate-400">' + (st.libProg ? 'Chưa có học liệu cho ' + PS[st.libProg] + '.' : 'Chưa có học liệu nào.') + '</p>';
        icons();
      }
      function targetsText(m) {
        const ids = m.class_ids || [], all = matClasses();
        if (!ids.length) return '<span class="text-rose-700">Chưa giao cho lớp nào</span>';
        const codes = ids.map(id => (st.classes.find(c => c.id === id) || {}).class_code).filter(Boolean).sort(natural);
        if (all.length && all.every(c => ids.includes(c.id))) return 'Tất cả lớp';
        return esc(codes.join(', '));
      }
      function matItem(m) {
        return `<div class="mat-item"><div class="min-w-0 flex-1">
          <a class="mat-title" href="${isHttp(m.url) ? esc(m.url) : '#'}">${esc(m.title)}</a>
          <div class="text-xs text-slate-500 mt-1">${targetsText(m)}</div></div>
          <button type="button" class="icon-btn" data-edit-mat="${m.id}" aria-label="Sửa mục"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                <button type="button" class="icon-btn" data-del-mat="${m.id}" aria-label="Xóa mục" style="color:#be123c"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>`;
      }
      function renderMats() {
        if (st.view !== 'mat') return;
        const d = weekDates(st.week);
        $('mat-sub').textContent = 'Tuần ' + pad(st.week) + ' (' + pad(d[0].getDate()) + '.' + pad(d[0].getMonth() + 1) + ' – ' + pad(d[6].getDate()) + '.' + pad(d[6].getMonth() + 1) + '). Mỗi mục tự hiện ở trang lớp và trang học sinh của các lớp được chọn.';
        [['lesson', 'mat-lesson'], ['homework', 'mat-homework'], ['slide', 'mat-slide']].forEach(([k, id]) => {
          const list = st.mats.filter(m => m.kind === k);
          $(id).innerHTML = list.length ? list.map(matItem).join('') : '<p class="text-sm text-slate-400">Chưa có mục nào.</p>';
        });
        icons();
      }
      function quickGroups() {
        const cls = matClasses(), out = [{ label: 'Tất cả lớp', ids: cls.map(c => c.id), tone: 'green' }];
        [['GS', /^(AC(?!12)|GS)/i], ['AC12', /^AC12/i], ['IE', /^IE/i], ['TO', /^TO/i], ['GT', /^GT/i]].forEach(([label, re]) => { const ids = cls.filter(c => re.test(c.class_code)).map(c => c.id); if (ids.length) out.push({ label, ids, tone: 'blue' }); });
        return out;
      }
      function quickHtml() {
        const b = (tone, attr, label) => `<button type="button" class="pick pick-${tone}" ${attr}>${esc(label)}</button>`;
        return quick.map((g, i) => g.tone === 'green' ? b('green', 'data-q="' + i + '"', g.label) : '').join('') + b('yellow', 'data-q="none"', 'Bỏ chọn')
          + quick.map((g, i) => g.tone === 'blue' ? b('blue', 'data-q="' + i + '"', g.label) : '').join('');
      }
      let quick = [];
      const PROG_DIR = { AC: 'gs', IE: 'ielts', TO: 'toeic', GT: 'gt' };
      let sugUrl = '';
      function weekOptions(sel) {
        const last = Math.max(NOW_WEEK + 8, sel ? weekNoOf(sel) : 0), out = [];
        for (let n = 1; n <= last; n++) { const d = weekDates(n); out.push(`<option value="${ymd(d[0])}">Tuần ${pad(n)} (${pad(d[0].getDate())}.${pad(d[0].getMonth() + 1)} – ${pad(d[6].getDate())}.${pad(d[6].getMonth() + 1)})</option>`); }
        return out.join('');
      }
      function suggestUrl() {
        const codes = [...document.querySelectorAll('#dm-classes input:checked')].map(i => classLabel(i.value)).filter(Boolean);
        if (!codes.length) return { msg: 'Chọn lớp để có đường dẫn gợi ý.' };
        const progs = new Set(codes.map(c => PROG_DIR[(/^[A-Za-z]+/.exec(c) || [''])[0].toUpperCase()] || ''));
        if (progs.size !== 1 || progs.has('')) return { msg: 'Đường dẫn gợi ý cần các lớp cùng một chương trình.' };
        const name = LMS.slug($('dm-name').value);
        if (!name) return { msg: 'Nhập tên để có đường dẫn gợi ý.' };
        const prog = [...progs][0]; let pre = '';
        if (prog === 'gs') {
          const g = [...new Set(codes.map(c => (/^[A-Za-z]+(\d{1,2})/.exec(c) || [])[1]).filter(Boolean).map(Number))].sort((a, b) => a - b);
          pre = g.length ? 'gs' + g.join('-') + '-' : 'gs-';
        }
        const file = (pre && name.indexOf(pre) === 0 ? '' : pre) + name + '.html';
        return { url: SCAN_BASE + prog + '/w' + pad(weekNoOf($('dm-week').value)) + '/' + file };
      }
      function updateSuggest() {
        const s = suggestUrl(); sugUrl = s.url || '';
        $('dm-suggest').innerHTML = s.url
          ? `<div class="text-xs text-slate-500 mb-1">Đường dẫn gợi ý (nếu bài nằm trên GitHub Pages)</div><div class="flex items-center gap-2"><code style="flex:1;min-width:0;overflow-wrap:anywhere;font-size:.75rem;background:var(--t-soft);border:1px solid var(--t-border);border-radius:8px;padding:8px 10px">${esc(s.url)}</code><button type="button" class="pick" data-sug="copy" aria-label="Chép đường dẫn"><i data-lucide="copy" class="w-4 h-4"></i></button><button type="button" class="pick" data-sug="use">Dùng</button></div>`
          : `<div class="text-xs text-slate-500">${esc(s.msg)}</div>`;
        icons();
      }
      async function checkLink(u) {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
        try {
          try {
            const r = await fetch(u, { signal: ctl.signal, cache: 'no-store' });
            return r.ok ? { ok: true } : { ok: false, why: 'trang báo lỗi ' + r.status + (r.status === 404 ? ' (không tìm thấy file)' : '') };
          } catch (e1) {
            if (ctl.signal.aborted) return { ok: false, why: 'quá thời gian chờ' };
            await fetch(u, { mode: 'no-cors', signal: ctl.signal, cache: 'no-store' });
            return { ok: true, unverified: true };
          }
        } catch (e) { return { ok: false, why: ctl.signal.aborted ? 'quá thời gian chờ' : 'không kết nối được tới địa chỉ này' }; }
        finally { clearTimeout(to); }
      }
      async function renderDays() {
        const wk = $('dm-week').value, ds = wk ? weekDatesFrom(wk) : [];
        const ids = [...document.querySelectorAll('#dm-classes input:checked')].map(i => Number(i.value));
        st.dmSess = st.dmSess || {};
        if (wk && ids.length && !st.dmSess[wk]) {
          const r = await st.c.from('sessions').select('class_id,session_date,status').gte('session_date', wk).lte('session_date', ymd(ds[6]));
          if ($('dm-week').value !== wk) return;
          st.dmSess[wk] = r.error ? null : (r.data || []);
        }
        const rows = (wk && st.dmSess[wk]) || null, has = {};
        if (rows) rows.forEach(x => { if (ids.includes(x.class_id) && !['cancel', 'holiday', 'cancel_free'].includes(x.status)) has[x.session_date] = true; });
        const filter = !!(ids.length && rows);
        if (filter) st.dmDates.forEach(k => { if (!has[k]) st.dmDates.delete(k); });
        $('dm-days').innerHTML = ds.map((dt, i) => { const k = ymd(dt), off = filter && !has[k]; return `<button type="button" class="dm-day${off ? ' is-off' : ''}" data-day-k="${k}" aria-pressed="${st.dmDates.has(k)}"${off ? ' disabled' : ''}>${i === 6 ? 'CN' : 'T' + (i + 2)}<small>${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}</small></button>`; }).join('');
        $('dm-days-hint').textContent = !ids.length ? 'Chọn lớp trước để thấy ngày có buổi học.' : (filter && !Object.keys(has).length ? 'Các lớp đã chọn không có buổi học nào trong tuần này.' : '');
      }
      async function renderAsgDays() {
        const wk = $('da-week').value, ds = wk ? weekDatesFrom(wk) : [];
        st.daDates = st.daDates || new Set();
        const ids = [...document.querySelectorAll('#da-classes input:checked')].map(i => Number(i.dataset.id));
        st.dmSess = st.dmSess || {};
        if (wk && ids.length && !st.dmSess[wk]) {
          const r = await st.c.from('sessions').select('class_id,session_date,status').gte('session_date', wk).lte('session_date', ymd(ds[6]));
          if ($('da-week').value !== wk) return;
          st.dmSess[wk] = r.error ? null : (r.data || []);
        }
        const rows = (wk && st.dmSess[wk]) || null, has = {};
        if (rows) rows.forEach(x => { if (ids.includes(x.class_id) && !['cancel', 'holiday', 'cancel_free'].includes(x.status)) has[x.session_date] = true; });
        const filter = !!(ids.length && rows);
        if (filter) st.daDates.forEach(k => { if (!has[k]) st.daDates.delete(k); });
        $('da-days').innerHTML = ds.map((dt, i) => { const k = ymd(dt), off = filter && !has[k]; return `<button type="button" class="dm-day${off ? ' is-off' : ''}" data-day-k="${k}" aria-pressed="${st.daDates.has(k)}"${off ? ' disabled' : ''}>${i === 6 ? 'CN' : 'T' + (i + 2)}<small>${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}</small></button>`; }).join('');
        $('da-days-hint').textContent = !ids.length ? 'Chọn lớp trước để thấy ngày có buổi học.' : (filter && !Object.keys(has).length ? 'Các lớp đã chọn không có buổi học nào trong tuần này.' : '');
      }
      function weekDatesFrom(k) { const [y, m, dd] = k.split('-').map(Number); return Array.from({ length: 7 }, (_, i) => new Date(y, m - 1, dd + i)); }
      function openMat(id, pf) {
        $('dm-err').textContent = '';
        const m = id ? (st.mats.find(x => x.id === Number(id)) || st.lib.find(x => x.id === Number(id))) : null;
        $('dm-id').value = m ? m.id : '';
        const wk = m ? toMon(m.week_start) : pf ? pf.week_start : (st.view === 'lib' ? ymd(weekDates(NOW_WEEK)[0]) : weekKey());
        $('dm-week').innerHTML = weekOptions(wk); $('dm-week').value = wk;
        $('dm-title').textContent = m ? 'Sửa mục học liệu' : 'Thêm mục học liệu';
        $('dm-kind').value = m ? m.kind : ((pf && pf.kind) || 'lesson'); $('dm-skill').value = (m && m.skill) || '';
        $('dm-name').value = m ? m.title : ((pf && pf.title) || ''); $('dm-url').value = m ? m.url : ((pf && pf.url) || ''); $('dm-url').dataset.orig = m ? m.url : '';
        const sel = new Set(m ? m.class_ids : (pf && pf.class_ids) || []);
        st.dmDates = new Set(m ? matDates(m) : (pf && pf.dates) || []); renderDays();
        const cls = matClasses(); (m ? m.class_ids : []).forEach(cid => { const c = st.classes.find(x => x.id === cid); if (c && c.is_archived) cls.push(c); });
        $('dm-classes').innerHTML = cls.map(c => `<label class="pickrow"><input type="checkbox" value="${c.id}"${sel.has(c.id) ? ' checked' : ''}><span>${esc(c.class_code)}</span></label>`).join(''); renderDays();
        quick = quickGroups();
        $('dm-quick').innerHTML = quickHtml();
        $('dm-del').style.display = m ? '' : 'none';
        updateSuggest();
        openDlg('dlg-mat'); $('dm-name').focus();
      }
      async function saveMat(ev) {
        ev.preventDefault(); if (st.busy) return;
        const err = $('dm-err'), id = Number($('dm-id').value) || null;
        const title = $('dm-name').value.trim(), url = $('dm-url').value.trim();
        const ids = [...document.querySelectorAll('#dm-classes input:checked')].map(i => Number(i.value));
        if (!title) { err.textContent = 'Nhập tên mục.'; return; }
        if (!isHttp(url)) { err.textContent = 'Link phải bắt đầu bằng http:// hoặc https://'; return; }
        err.textContent = '';
        if (!id || url !== $('dm-url').dataset.orig) {
          const btn = ev.target.querySelector('button[type="submit"]'), t0 = btn.textContent;
          st.busy = true; btn.disabled = true; btn.textContent = 'Đang kiểm tra link...';
          const chk = await checkLink(url);
          st.busy = false; btn.disabled = false; btn.textContent = t0;
          if (!chk.ok && !(await LMS.confirm('Link này chưa mở được: ' + chk.why + '.\n\n' + url + '\n\nNếu bài vừa upload lên GitHub, trang cần khoảng 1 phút mới sẵn sàng.', { ok: 'Vẫn lưu', cancel: 'Sửa lại' }))) return;
        }
        const row = { week_start: $('dm-week').value || weekKey(), kind: $('dm-kind').value, skill: $('dm-skill').value || null, title, url, class_ids: ids, session_dates: [...st.dmDates].filter(k => weekDatesFrom($('dm-week').value).map(ymd).includes(k)).sort() };
        const res = id ? await st.c.from('week_materials').update(row).eq('id', id) : await st.c.from('week_materials').insert(row);
        if (res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs(); await refresh((id ? 'Đã cập nhật mục.' : 'Đã thêm mục.') + (ids.length ? '' : ' Chưa giao cho lớp nào.'));
      }
      async function removeMat(id) {
        const m = st.mats.find(x => x.id === Number(id)) || st.lib.find(x => x.id === Number(id)); if (!m) return;
        if (!(await LMS.confirm('Xóa "' + m.title + '" khỏi tất cả các lớp?', { ok: 'Xóa', danger: true }))) return;
        const res = await st.c.from('week_materials').delete().eq('id', m.id);
        if (res.error) { LMS.toast(LMS.friendlyError(res.error)); return; }
        await refresh('Đã xóa mục.');
      }
      async function deleteMat() {
        const id = Number($('dm-id').value); if (!id) return;
        if (!(await LMS.confirm('Xóa mục này khỏi tất cả các lớp?', { ok: 'Xóa', danger: true }))) return;
        const res = await st.c.from('week_materials').delete().eq('id', id);
        if (res.error) { $('dm-err').textContent = LMS.friendlyError(res.error); return; }
        closeDlgs(); await refresh('Đã xóa mục.');
      }

      /* ---------- Giao bài hàng loạt ---------- */
      const pad2 = n => String(n).padStart(2, '0');
      const toLocalInput = iso => { if (!iso) return ''; const d = new Date(iso); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
      const ASG_SKILLS = [['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking'], ['grammar', 'Grammar'], ['vocab', 'Vocabulary']];
      function asgGroup(a) {
        const t = (a.assignment_code + ' ' + (a.assignment_name || '')).toLowerCase();
        if (/ielts/.test(t)) return 'IE'; if (/toeic/.test(t)) return 'TO';
        if (/thpt|đgnl|dgnl|vact/.test(t)) return 'AC12'; if (/\bket\b|a2 key/.test(t)) return 'A2 Key';
        if (/global success|(^|[^a-z])(gs\d*|ac\d+|unit)([^a-z]|$)/.test(t)) return 'GS';
        return 'Khác';
      }
      function asgSkill(a) {
        const t = (a.assignment_code + ' ' + (a.assignment_name || '')).toLowerCase(), m = ASG_SKILLS.find(x => t.indexOf(x[0]) >= 0);
        return m ? m[1] : 'Khác';
      }
      function fillAsgSkill() {
        const g = $('da-grp').value, cur = $('da-skill').value;
        const sk = [...new Set(st.asgList.filter(a => !g || a._g === g).map(a => a._s))].sort(natural);
        $('da-skill').innerHTML = '<option value="">Tất cả</option>' + sk.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
        if (sk.includes(cur)) $('da-skill').value = cur;
      }
      function fillAsgCode(want) {
        const g = $('da-grp').value, k = $('da-skill').value, cur = want || $('da-code').value;
        const list = st.asgList.filter(a => (!g || a._g === g) && (!k || a._s === k));
        $('da-code').innerHTML = list.map(a => `<option value="${esc(a.assignment_code)}">${esc(a.assignment_name || a.assignment_code)} (${esc(a.assignment_code)})</option>`).join('') || '<option value="">Không có đề phù hợp</option>';
        if (list.some(a => a.assignment_code === cur)) $('da-code').value = cur;
      }
      async function deleteAsg() {
        const a = st.asgList.find(x => x.assignment_code === $('da-code').value); if (!a) return;
        const n = await st.c.from('submissions').select('*', { count: 'exact', head: true }).eq('assignment_id', a.id);
        if (n.error) { $('da-err').textContent = LMS.friendlyError(n.error); return; }
        const subs = n.count || 0;
        if (!(await LMS.confirm('Xóa đề "' + (a.assignment_name || a.assignment_code) + '"?\n\nĐề biến mất khỏi mọi lớp' + (subs ? ', và ' + subs + ' bài nộp của học sinh cũng bị xóa' : '') + '. Không hoàn tác được.', { ok: 'Xóa đề', danger: true }))) return;
        if (subs) { const d1 = await st.c.from('submissions').delete().eq('assignment_id', a.id); if (d1.error) { $('da-err').textContent = LMS.friendlyError(d1.error); return; } }
        const d = await st.c.from('assignments').delete().eq('id', a.id);
        if (d.error) { $('da-err').textContent = LMS.friendlyError(d.error); return; }
        closeDlgs(); await refresh('Đã xóa đề.');
      }

      async function registerAsgFile(file, opt) {
        opt = opt || {};
        const msg = opt.msg || $('da-reg-msg'), err = $('da-err'); err.textContent = ''; msg.textContent = '';
        const fail = t => { msg.style.color = '#be123c'; msg.textContent = t; };
        let text; try { text = await file.text(); } catch (e) { return fail('Không đọc được file.'); }
        const dm = text.match(/window\.DATA\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/);
        if (!dm) return fail('Không thấy dữ liệu bài (window.DATA) trong file.');
        let D; try { D = JSON.parse(dm[1]); } catch (e) { return fail('window.DATA trong file không đọc được (JSON lỗi).'); }
        const km = opt.noKey ? null : text.match(/<script[^>]*id=["']gb-key["'][^>]*>([\s\S]*?)<\/script>/);
        let K = {}; if (km) { try { K = JSON.parse(km[1]); } catch (e) { return fail('Khối key không đọc được (JSON lỗi).'); } }
        const code = String(D.code || '').trim(); if (!code) return fail('Bài chưa có mã (code).');
        const titleMeta = /<meta\b[^>]*name=[\"']assignment-title[\"'][^>]*content=[\"']([^\"']*)[\"']/i.exec(text);
        const name = String((titleMeta && titleMeta[1]) || D.title || code).trim();
        const isListen = /listening/i.test(code + ' ' + name);
        const P = D.passages || D.parts || D.sections || [];
        const isNewFormat = Array.isArray(D.sections) && !D.passages && !D.parts;
        const fillNums = new Set(); P.forEach(pp => (pp.groups || []).forEach(g => { if (/fill|note|form|sum|blank/i.test(g.kind || '')) (g.items || []).forEach(it => fillNums.add(it[0])); }));
        const questions = [], parts = [];
        if (isNewFormat) P.forEach((pp, i) => {
          const qids = [];
          (pp.questions || []).forEach((q, qi) => {
            const id = String(q.id || ('q' + (questions.length + 1)));
            qids.push(id); questions.push({ id, text: q.prompt || ('Question ' + (qi + 1)), type: q.type === 'mcq' ? 'mcq' : 'fill' });
          });
          parts.push({ id: pp.id == null ? i + 1 : pp.id, name: pp.title || ('Part ' + (i + 1)), qids });
        });
        else if (P.length) P.forEach(pp => {
          const a = pp.range && pp.range[0], b = pp.range && pp.range[1]; if (!a || !b) return;
          const qids = []; for (let n = a; n <= b; n++) { qids.push('q' + n); questions.push({ id: 'q' + n, text: 'Question ' + n, type: fillNums.has(n) ? 'fill' : 'mcq' }); }
          parts.push({ id: pp.id, name: pp.label || ((isListen ? 'Part ' : 'Passage ') + pp.id), qids });
        });
        else Object.keys(K).forEach(id => questions.push({ id, text: id.replace(/^q/, 'Question '), type: 'fill' }));
        if (!km && !opt.noKey && questions.length) return fail('File có câu hỏi chấm điểm nhưng chưa có khối key (id gb-key). Chọn file có key, hoặc bấm "Giao không cần key" nếu bài không chấm điểm.');
        const noKey = !km;
        if (noKey && !parts.length && Array.isArray(D.tasks)) D.tasks.forEach((t, i) => parts.push({ id: t.id || i + 1, name: t.name || ('Task ' + (i + 1)) }));
        if (!noKey && !questions.length) return fail('Không xác định được danh sách câu hỏi.');
        const ids = new Set(questions.map(q => q.id)), keyIds = Object.keys(K);
        const missing = questions.filter(q => !(q.id in K)).map(q => q.id.replace('q', ''));
        const extra = keyIds.filter(k => !ids.has(k));
        if (!noKey && missing.length) return fail('Key thiếu câu: ' + missing.join(', ') + '.');
        if (!noKey && extra.length) return fail('Key có câu không nằm trong bài: ' + extra.join(', ') + '.');
        const answer_key = {};
        for (const q of (noKey ? [] : questions)) {
          const v = K[q.id], o = (v && typeof v === 'object' && !Array.isArray(v)) ? v : { answer: v };
          const ans = o.answer !== undefined ? o.answer : o.a;
          if (ans === undefined || ans === null || ans === '' || (Array.isArray(ans) && !ans.length)) return fail('Câu ' + q.id.replace('q', '') + ' chưa có đáp án.');
          const e = { answer: ans, explanation: o.explanation !== undefined ? o.explanation : (o.e || '') };
          const g = o.group !== undefined ? o.group : o.g; if (g) e.group = g; const qt = o.qtype !== undefined ? o.qtype : o.type; if (qt) e.qtype = String(qt);
          answer_key[q.id] = e;
        }
        const kind = D.mode === 'teaching' ? 'lesson' : 'homework';
        if (opt.expect && kind !== opt.expect) return fail('File này là ' + (kind === 'lesson' ? 'bài học' : 'bài tập') + ', không đúng ô ' + (opt.expect === 'lesson' ? 'Bài học' : 'Bài tập') + '. Chọn lại file.');
        const tn = code + ' ' + name, skill = kind === 'homework' ? (D.skill || (/thpt/i.test(tn) ? 'thpt' : /đgnl|dgnl|vact/i.test(tn) ? 'dgnl' : isListen ? 'listening' : /reading/i.test(tn) ? 'reading' : /writing/i.test(tn) ? 'writing' : null)) : null;
        const program = D.program || (/^ielts/i.test(code) ? 'ielts' : /^toeic/i.test(code) ? 'toeic' : (/^ac12/i.test(code) || /thpt|đgnl|dgnl|vact/i.test(tn)) ? 'ac12' : null);
        const folder = program || 'gt', wk = weekNoOf(curMon());
        const page_path = (opt.path || $('da-path').value || '').trim().replace(/^\/+/, '') || (folder + '/w' + String(wk).padStart(2, '0') + '/' + file.name);
        const row = { assignment_code: code, assignment_name: name, kind, skill, program, page_path, questions, parts: parts.length ? parts : null, is_active: true };
        const ex = await st.c.from('assignments').select('id').eq('assignment_code', code).maybeSingle();
        if (ex.error) return fail(LMS.friendlyError(ex.error));
        let id;
        if (ex.data) { const u = await st.c.from('assignments').update(row).eq('id', ex.data.id); if (u.error) return fail(LMS.friendlyError(u.error)); id = ex.data.id; }
        else { const i = await st.c.from('assignments').insert(row).select('id').single(); if (i.error) return fail(LMS.friendlyError(i.error)); id = i.data.id; }
        if (!noKey) { const k = await st.c.from('assignment_keys').upsert({ assignment_id: id, answer_key }, { onConflict: 'assignment_id' }); if (k.error) return fail(LMS.friendlyError(k.error)); }
        let vocabNote = '';
        const vm = text.match(/<script[^>]*id=["']gb-vocab["'][^>]*>([\s\S]*?)<\/script>/);
        if (vm) {
          let VB; try { VB = JSON.parse(vm[1]); } catch (e) { return fail('Khối từ vựng (gb-vocab) không đọc được (JSON lỗi). Bài đã lưu, từ vựng chưa đăng.'); }
          const items = (Array.isArray(VB) ? VB : (VB.items || [])).filter(x => x && String(x.word || '').trim()).map(x => ({ word: String(x.word).trim(), pos: x.pos || '', ipa: x.ipa || '', meaning_vi: x.meaning || x.meaning_vi || '', example: x.example || '', topic: x.topic || '', tier: x.tier === 'ref' ? 'ref' : 'core' }));
          const pv = await st.c.rpc('publish_lesson_vocab', { p_file_key: page_path, p_items: items, p_skill: skill || (/reading/i.test(tn) ? 'reading' : null) });
          if (pv.error) return fail('Bài đã lưu nhưng đăng từ vựng lỗi: ' + LMS.friendlyError(pv.error));
          vocabNote = ' Từ vựng: ' + (pv.data.core || 0) + ' từ vào sổ, ' + (pv.data.ref || 0) + ' từ tham khảo.';
        }
        if (opt.quiet) { msg.style.color = '#047857'; msg.textContent = noKey ? 'Đã đăng ký (không cần key).' : 'Đã lưu key (' + questions.length + ' câu).'; return { code, kind, noKey }; }
        const clean = text.replace(/<script[^>]*id=["']gb-key["'][^>]*>[\s\S]*?<\/script>[ \t]*\r?\n?/, '');
        const blob = new Blob([clean], { type: 'text/html' }), url = URL.createObjectURL(blob);
        await openAsg(code);
        msg.style.color = '#047857';
        msg.innerHTML = 'Đã lưu bài <b>' + esc(code) + '</b> (' + (noKey ? 'không key' : questions.length + ' câu') + (parts.length ? ', ' + parts.length + ' phần' : '') + ', ' + (kind === 'lesson' ? 'bài học' : 'bài tập') + ', đường dẫn ' + esc(page_path) + ').' + esc(vocabNote) + ' Hãy đẩy lên GitHub <b>bản đã gỡ key</b>: <a href="' + url + '" download="' + esc(file.name) + '" style="text-decoration:underline;font-weight:700">Tải bản sạch</a>. Xong chọn lớp, ngày và hạn bên dưới rồi Giao.';
        $('da-file').value = '';
      }
      async function openAsg(code) {
        st.blk = null; $('dlg-asg').classList.remove('blk-mode'); $('da-title').textContent = 'Giao bài cho nhiều lớp';
        $('da-err').textContent = '';
        const r = await st.c.from('assignments').select('id,assignment_code,assignment_name,week_start,due_at,kind,skill').eq('is_active', true).order('assignment_code');
        if (r.error) { $('page-msg').textContent = LMS.friendlyError(r.error); return; }
        st.asgList = r.data || [];
        st.asgList.forEach(a => { a._g = asgGroup(a); a._s = asgSkill(a); });
        $('da-grp').innerHTML = '<option value="">Tất cả nhóm</option>' + [...new Set(st.asgList.map(a => a._g))].sort(natural).map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
        fillAsgSkill(); fillAsgCode(typeof code === 'string' ? code : '');
        const cls = matClasses();
        $('da-classes').innerHTML = cls.map(c => `<label class="pickrow"><input type="checkbox" value="${esc(c.class_code)}" data-id="${c.id}"><span>${esc(c.class_code)}</span></label>`).join('');
        quick = quickGroups();
        $('da-quick').innerHTML = quickHtml();
        if (typeof code === 'string' && code) $('da-code').value = code;
        openDlg('dlg-asg');
        await asgPick();
      }

      const blkStem = m => { let u = m.asg ? (m.page || '') : (m.url || ''); u = String(u).split('?')[0].split('/').pop().replace(/\.html?$/i, '').toLowerCase().replace(/-(lesson|inclass|in-class|present|homework)$/, ''); return u || String(m.title).toLowerCase(); };
      const blkSuffix = p => /-(inclass|in-class|present)\.html?$/i.test(p) ? 'sl' : /-lesson\.html?$/i.test(p) ? 'ls' : 'hw';
      const BLK_L = { ls: 'Bài học', hw: 'Bài tập', sl: 'Slide' };
      async function openBlock(stem) {
        const mem = st.lib.concat(st.libAsg).concat(scanItems()).filter(m => blkStem(m) === stem), slots = {};
        mem.forEach(m => {
          let t, o;
          if (m.asg) { t = m.kind === 'homework' ? 'hw' : 'ls'; o = { code: m.code, path: String(m.page || '').toLowerCase(), title: m.title }; }
          else if (m.scan) {
            const reg = (st.asgByPath || {})[m.path];
            if (reg) { t = reg.kind === 'homework' ? 'hw' : 'ls'; o = { code: reg.assignment_code, path: m.path, title: reg.assignment_name || m.title }; }
            else { t = blkSuffix(m.path); o = { path: m.path, url: m.url, title: m.title }; }
          } else if (m.kind === 'slide') { t = 'sl'; o = { matId: m.id, url: m.url, title: m.title }; }
          else return;
          o.m = m; if (!slots[t]) slots[t] = o;
        });
        const list = Object.keys(slots); if (!list.length) return;
        const first = slots.hw || slots.ls || slots.sl, ids = new Set();
        list.forEach(t => (slots[t].m.class_ids || []).forEach(c => ids.add(c)));
        const baseT = String(first.title).replace(/\s*\((lesson|in[- ]?class|homework)\)\s*$/i, '').replace(/\s+lesson\s*$/i, '');
        st.blk = { stem, slots, name: baseT }; $('da-blk-name').value = baseT;
        $('dlg-asg').classList.add('blk-mode'); $('da-err').textContent = ''; $('da-title').textContent = 'Giao theo khối · ' + baseT;
        const cls = matClasses();
        $('da-classes').innerHTML = cls.map(c => `<label class="pickrow"><input type="checkbox" value="${esc(c.class_code)}" data-id="${c.id}"${ids.has(c.id) ? ' checked' : ''}><span>${esc(c.class_code)}</span></label>`).join('');
        quick = quickGroups(); $('da-quick').innerHTML = quickHtml();
        st.asgHave = ids;
        const hwm = slots.hw && slots.hw.m, anyM = first.m, wk = toMon(anyM.week_start) || weekKey();
        $('da-week').value = wk;
        const dueV = hwm ? ((hwm.dues && Object.values(hwm.dues)[0]) || hwm.due_at) : null;
        $('da-due').value = toLocalInput(dueV);
        const dm = anyM.asg ? (anyM.dates && Object.values(anyM.dates)[0]) : matDates(anyM);
        st.daDates = new Set(dm || []);
        renderBlkList(); openDlg('dlg-asg'); renderAsgDays();
      }
      function renderBlkList() {
        const B = st.blk; if (!B) return;
        $('da-blk-list').innerHTML = ['ls', 'hw', 'sl'].map(t => {
          const o = B.slots[t]; let h;
          if (!o) h = '<span class="text-slate-400">Không có file</span>';
          else if (t === 'sl') h = '<span class="text-emerald-700">Sẵn sàng (không cần key)</span>';
          else if (o.code) h = '<span class="text-emerald-700">' + (o.noKey ? 'Đã đăng ký (không cần key)' : 'Đã đăng ký') + ' · ' + esc(o.code) + '</span>';
          else h = '<span class="text-rose-700">Chưa đăng ký: chọn file có khối key, hoặc giao không cần key</span><input type="file" accept=".html,text/html" data-blk-file="' + t + '" class="field" style="margin-top:6px"><button type="button" class="btn-soft" data-blk-nokey="' + t + '" style="margin-top:6px">Giao không cần key</button><div class="text-xs" id="blk-msg-' + t + '"></div>';
          return '<div class="blk-row"><b>' + BLK_L[t] + '</b><div style="min-width:0">' + (o ? '<div class="text-xs text-slate-500" style="overflow-wrap:anywhere">' + esc(o.path || o.url || '') + '</div>' : '') + h + '</div></div>';
        }).join('');
      }
      async function blkFile(t, file, noKey) {
        const o = st.blk && st.blk.slots[t]; if (!o || !file) return;
        const r = await registerAsgFile(file, { msg: $('blk-msg-' + t), path: o.path, expect: t === 'ls' ? 'lesson' : 'homework', quiet: true, noKey: !!noKey });
        if (!r) return;
        o.code = r.code; o.noKey = !!r.noKey; st.asgByPath = st.asgByPath || {}; st.asgByPath[o.path] = { assignment_code: r.code, assignment_name: o.title, kind: r.kind };
        renderBlkList();
      }
      async function blkNoKey(t) {
        const o = st.blk && st.blk.slots[t], m = $('blk-msg-' + t); if (!o) return;
        try {
          const r = await fetch(o.url, { cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status);
          const txt = await r.text(), nm = String(o.path || '').split('/').pop() || 'bai.html';
          await blkFile(t, new File([txt], nm, { type: 'text/html' }), true);
        } catch (e) { if (m) { m.style.color = '#be123c'; m.textContent = 'Không tải được file từ GitHub (đã đẩy lên chưa?). Hoặc chọn file từ máy ở ô trên.'; } }
      }
      async function saveBlock() {
        const B = st.blk, err = $('da-err'); if (!B) return;
        const boxes = [...document.querySelectorAll('#da-classes input')];
        const codes = boxes.filter(i => i.checked).map(i => i.value), ids = boxes.filter(i => i.checked).map(i => Number(i.dataset.id));
        const drop = boxes.filter(i => !i.checked && st.asgHave && st.asgHave.has(Number(i.dataset.id)) && !/^00\./.test(classLabel(i.dataset.id))).map(i => Number(i.dataset.id));
        const newName = ($('da-blk-name').value || '').trim(); let renamed = false;
        if (newName && newName !== B.name) {
          st.busy = true; err.textContent = '';
          try {
            for (const t of ['ls', 'hw']) {
              const o = B.slots[t]; if (!o || !o.code) continue;
              const nm = t === 'ls' ? newName + ' Lesson' : newName;
              const rn = await st.c.from('assignments').update({ assignment_name: nm }).eq('assignment_code', o.code);
              if (rn.error) throw rn.error;
              o.title = nm;
            }
            B.name = newName; renamed = true;
          } catch (e) { st.busy = false; err.textContent = LMS.friendlyError(e); return; }
          st.busy = false;
        }
        if (!codes.length && !drop.length) { closeDlgs(); if (renamed) await refresh('Đã đổi tên thành ' + newName + '.'); return; }
        const need = ['ls', 'hw'].filter(t => B.slots[t] && !B.slots[t].code);
        if (codes.length && need.length) { err.textContent = 'Còn thiếu key cho: ' + need.map(t => BLK_L[t]).join(', ') + '. Chọn file có key ở mục trên.'; return; }
        const wk = $('da-week').value || null, due = $('da-due').value ? new Date($('da-due').value).toISOString() : null;
        const dts = [...(st.daDates || [])].filter(k => wk && weekDatesFrom(wk).map(ymd).includes(k));
        st.busy = true; err.textContent = '';
        try {
          for (const t of ['ls', 'hw']) {
            const o = B.slots[t]; if (!o || !o.code) continue;
            const ar = await st.c.from('assignments').select('id').eq('assignment_code', o.code).maybeSingle();
            if (ar.error || !ar.data) throw ar.error || new Error('Không tìm thấy bài ' + o.code);
            if (codes.length) {
              const rs = await st.c.rpc('assign_assignment_bulk', { p_assignment_code: o.code, p_class_codes: codes, p_class_prefix: null, p_week_start: wk, p_due_at: t === 'hw' ? due : null });
              if (rs.error) throw rs.error;
              const ud = await st.c.from('assignment_classes').update({ session_dates: dts }).eq('assignment_id', ar.data.id).in('class_id', ids);
              if (ud.error) throw ud.error;
            }
            if (drop.length) { const dr = await st.c.from('assignment_classes').update({ is_active: false }).eq('assignment_id', ar.data.id).in('class_id', drop); if (dr.error) throw dr.error; }
          }
          const sl = B.slots.sl;
          if (sl) {
            const row = { week_start: wk || weekKey(), class_ids: ids, session_dates: dts };
            let r2;
            if (sl.matId) r2 = await st.c.from('week_materials').update(row).eq('id', sl.matId);
            else if (ids.length) r2 = await st.c.from('week_materials').insert(Object.assign({ kind: 'slide', skill: null, title: sl.title, url: sl.url }, row));
            if (r2 && r2.error) throw r2.error;
          }
        } catch (e) { st.busy = false; err.textContent = LMS.friendlyError(e); return; }
        st.busy = false; closeDlgs();
        await refresh('Đã giao khối ' + B.name + (codes.length ? ' cho ' + codes.length + ' lớp.' : '.') + (drop.length ? ' Đã gỡ khỏi ' + drop.length + ' lớp.' : ''));
      }
      async function asgPick() {
        const a = st.asgList.find(x => x.assignment_code === $('da-code').value);
        const ex = a ? await st.c.from('assignment_classes').select('class_id,week_start,due_at,session_dates').eq('assignment_id', a.id).eq('is_active', true) : { data: [] };
        const have = new Set((ex.data || []).map(x => x.class_id)); st.asgHave = have;
        const first = (ex.data || [])[0];
        $('da-week').value = (first && first.week_start) || (a && a.week_start) || weekKey();
        $('da-name').value = (a && a.assignment_name) || '';
        $('da-kind').value = (a && a.kind) === 'lesson' ? 'lesson' : 'homework'; $('da-askill').value = (a && a.skill) || '';
        $('da-due').value = toLocalInput((first && first.due_at) || (a && a.due_at));
        document.querySelectorAll('#da-classes input').forEach(x => { x.checked = have.has(Number(x.dataset.id)); });
        st.daDates = new Set((first && first.session_dates) || []); renderAsgDays();
      }
      async function saveAsg(ev) {
        ev.preventDefault(); if (st.busy) return; if (st.blk) return saveBlock();
        const err = $('da-err'), code = $('da-code').value, a = st.asgList.find(x => x.assignment_code === code);
        if (!a) { err.textContent = 'Chưa có bài nào để giao.'; return; }
        const boxes = [...document.querySelectorAll('#da-classes input')];
        const codes = boxes.filter(i => i.checked).map(i => i.value);
        const drop = boxes.filter(i => !i.checked && st.asgHave && st.asgHave.has(Number(i.dataset.id)) && !/^00\./.test(classLabel(i.dataset.id))).map(i => Number(i.dataset.id));
        const kind = $('da-kind').value === 'lesson' ? 'lesson' : 'homework';
        const askill = $('da-askill').value || null;
        const nn = ($('da-name').value || '').trim();
        if (nn && nn !== a.assignment_name) { const un = await st.c.from('assignments').update({ assignment_name: nn }).eq('id', a.id); if (un.error) { err.textContent = LMS.friendlyError(un.error); return; } a.assignment_name = nn; }
        if (kind !== a.kind || askill !== (a.skill || null)) { const uk = await st.c.from('assignments').update({ kind, skill: askill }).eq('id', a.id); if (uk.error) { err.textContent = LMS.friendlyError(uk.error); return; } a.kind = kind; a.skill = askill; }
        if (!codes.length && !drop.length) { closeDlgs(); await refresh('Đã lưu loại: ' + (kind === 'lesson' ? 'Bài học' : 'Bài tập') + '.'); return; }
        const due = $('da-due').value ? new Date($('da-due').value).toISOString() : null;
        st.busy = true; let given = 0, res;
        if (codes.length) {
          res = await st.c.rpc('assign_assignment_bulk', { p_assignment_code: code, p_class_codes: codes, p_class_prefix: null, p_week_start: $('da-week').value || null, p_due_at: due });
          if (!res.error) {
            given = (res.data || []).length;
            const ids = boxes.filter(i => i.checked).map(i => Number(i.dataset.id)), wkk = $('da-week').value;
            const dts = [...(st.daDates || [])].filter(k => wkk && weekDatesFrom(wkk).map(ymd).includes(k));
            const ud = await st.c.from('assignment_classes').update({ session_dates: dts }).eq('assignment_id', a.id).in('class_id', ids);
            if (ud.error) res = ud;
          }
        }
        if ((!res || !res.error) && drop.length) res = await st.c.from('assignment_classes').update({ is_active: false }).eq('assignment_id', a.id).in('class_id', drop);
        st.busy = false;
        if (res && res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs();
        await refresh((given ? 'Đã giao ' + code + ' cho ' + given + ' lớp.' : '') + (drop.length ? (given ? ' ' : '') + 'Đã gỡ khỏi ' + drop.length + ' lớp.' : ''));
      }

      function openDlg(id) { const d = $(id); d.hidden = false; LMS.modal(d, { onClose: () => { d.hidden = true; } }); }
      function closeDlgs() { document.querySelectorAll('.dlg').forEach(d => { if (d._lmsModal) d._lmsModal.close(); else d.hidden = true; }); }
      const classLabel = id => { const c = st.classes.find(x => x.id === Number(id)); return c ? c.class_code : ''; };

      /* Bài học của buổi: tự lấy từ Học liệu (lớp + ngày đã giao), nếu chưa có thì dùng chữ nhập tay */
      function autoLesson(s) {
        if (!s || toMon(s.session_date) !== weekKey()) return '';
        return (st.mats || []).filter(m => m.kind !== 'homework' && m.kind !== 'slide' && (m.class_ids || []).includes(s.class_id) && Array.isArray(m.session_dates) && m.session_dates.includes(s.session_date)).map(m => m.title).join(' · ');
      }
      const lessonOf = s => autoLesson(s) || s.lesson || '';
      /* Menu nhanh cho buổi đã qua / hôm nay: Hoàn thành, Hủy, Sửa chi tiết */
      function closeQs() { const m = document.getElementById('qs-menu'); if (!m || m.classList.contains('out')) return; m.removeAttribute('id'); m.classList.add('out'); setTimeout(() => m.remove(), 150); }
      function openQs(chip, s) {
        const cur = document.getElementById('qs-menu'), same = cur && cur.dataset.sid === String(s.id);
        document.querySelectorAll('.qs-menu.out').forEach(x => x.remove());
        closeQs(); if (same) return;
        const m = document.createElement('div'); m.id = 'qs-menu'; m.className = 'qs-menu'; m.dataset.sid = s.id; m.setAttribute('role', 'menu');
        m.innerHTML = [['planned', 'Chưa dạy'], ['done', 'Hoàn thành'], ['makeup', 'Bù'], ['cancel', 'Hủy (nợ)'], ['holiday', 'Nghỉ lễ'], ['cancel_free', 'Hủy (không bù)']].map(([k, t]) => `<button type="button" data-q="${k}" class="${s.status === k ? 'on' : ''}">${t}</button>`).join('') + '<hr><button type="button" data-q="edit">Sửa chi tiết</button><button type="button" data-q="del" class="dl">Xóa buổi</button>';
        document.body.appendChild(m);
        const r = chip.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
        m.style.top = (r.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
        m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
        m.addEventListener('click', async e => {
          const b = e.target.closest('[data-q]'); if (!b) return;
          const q = b.dataset.q; closeQs();
          if (q === 'edit') return openSession(s.id);
          if (q === 'del') return deleteSession(s.id);
          if (s.status === q) return;
          const res = await st.c.from('sessions').update({ status: q, updated_at: new Date().toISOString() }).eq('id', s.id);
          if (res.error) { LMS.toast(LMS.friendlyError(res.error)); return; }
          await refresh('Đã chuyển sang: ' + STATUS_TXT[q] + '.');
        });
      }
      document.addEventListener('click', e => { if (!e.target.closest('#qs-menu') && !e.target.closest('[data-sid]')) closeQs(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQs(); });
      function openSession(sid, classId, date) {
        $('ds-err').textContent = ''; $('dlg-session').classList.remove('resched'); $('ds-resched').textContent = 'Đổi giờ'; $('ds-pick').hidden = true; $('ds-info').hidden = false;
        if (sid) {
          const s = st.sessions.find(x => x.id === Number(sid)); if (!s) return;
          $('ds-id').value = s.id; $('ds-class').value = s.class_id; $('ds-date').value = s.session_date;
          $('ds-start').value = t5(s.start_time); $('ds-end').value = t5(s.end_time); $('ds-status').value = s.status;
          $('ds-lesson').value = s.lesson || ''; $('ds-lesson').placeholder = autoLesson(s) || 'Tự lấy từ Học liệu nếu đã giao'; $('ds-note').value = s.note || ''; $('ds-mode').value = s.mode || 'offline';
          $('ds-title').textContent = 'Sửa buổi học'; $('ds-del').hidden = false; $('ds-resched').hidden = false;
          $('ds-info').textContent = classLabel(s.class_id) + (s.session_no ? ' · Buổi ' + s.session_no : '');
        } else {
          $('ds-id').value = ''; $('ds-class').value = classId; $('ds-date').value = date;
          $('ds-start').value = ''; $('ds-end').value = ''; $('ds-status').value = 'planned';
          $('ds-lesson').value = ''; $('ds-lesson').placeholder = 'Tự lấy từ Học liệu nếu đã giao'; $('ds-note').value = ''; $('ds-mode').value = defMode(classId);
          $('ds-title').textContent = 'Thêm buổi học'; $('ds-del').hidden = true; $('ds-resched').hidden = true;
          $('ds-info').textContent = classLabel(classId);
        }
        openDlg('dlg-session'); showFree();
        setTimeout(() => { if (!sid) $('ds-start').focus(); }, 30);
      }
      let freeTok = 0;
      async function showFree() {
        const date = $('ds-date').value, box = $('ds-free'), id = Number($('ds-id').value) || null, tok = ++freeTok;
        if (!date) { box.innerHTML = ''; return; }
        let list = st.sessions;
        if (!weekDates(st.week).map(ymd).includes(date)) {
          box.innerHTML = '<span class="text-xs text-slate-500">Đang tải giờ rảnh...</span>';
          const r = await st.c.from('sessions').select('id,class_id,session_date,start_time,end_time,status').eq('session_date', date);
          if (tok !== freeTok) return;
          if (r.error) { box.innerHTML = ''; return; }
          list = r.data || [];
        }
        const f = freeTimes(date, (new Date(date + 'T00:00:00').getDay() + 6) % 7, list.filter(x => x.id !== id));
        box.innerHTML = f.length ? f.map(x => `<button type="button" class="pick" data-free="${x}">${x}</button>`).join('') : '<span class="text-xs text-slate-500">Không còn khung rảnh từ 1 giờ trở lên.</span>';
      }

      function conflictsFor(classId, date, a, b, ignoreId) {
        const out = [], r = { s: a, e: b }, di = (new Date(date + 'T00:00:00').getDay() + 6) % 7;
        // so sánh trong tuần đang xem; ngày ngoài tuần được tải riêng khi cần
        st.sessions.forEach(s => {
          if (s.id === ignoreId || s.class_id === classId || s.session_date !== date || s.status === 'cancel' || s.status === 'holiday' || s.status === 'cancel_free') return;
          const c = st.classes.find(x => x.id === s.class_id);
          if (!c || classState(c) !== 'active') return;
          if (overlap(r, { s: toMin(s.start_time), e: toMin(s.end_time) })) out.push(c.class_code + ' ' + t5(s.start_time) + ' - ' + t5(s.end_time));
        });
        parseRanges(st.blocked[di]).forEach(x => { if (overlap(r, x) && !(x.s <= 7 * 60 && x.e >= 22 * 60)) out.push('Lịch bận ' + fmt(x.s) + ' - ' + fmt(x.e)); });
        return out;
      }

      async function saveSession(ev) {
        ev.preventDefault(); if (st.busy) return;
        const id = $('ds-id').value, classId = Number($('ds-class').value), date = $('ds-date').value;
        const a = toMin($('ds-start').value), b = toMin($('ds-end').value), err = $('ds-err');
        if (!date) { err.textContent = 'Chọn ngày.'; return; }
        if (a == null || b == null) { err.textContent = 'Nhập giờ bắt đầu và kết thúc.'; return; }
        if (b <= a) { err.textContent = 'Giờ kết thúc phải sau giờ bắt đầu.'; return; }
        const status = $('ds-status').value;
        if (status !== 'cancel' && status !== 'holiday' && status !== 'cancel_free') {
          const cf = conflictsFor(classId, date, a, b, id ? Number(id) : null);
          if (cf.length && !(await LMS.confirm('Buổi này trùng với:\n' + cf.join('\n') + '\n\nVẫn lưu?', { ok: 'Vẫn lưu' }))) return;
        }
        const payload = { class_id: classId, session_date: date, start_time: $('ds-start').value, end_time: $('ds-end').value, status,
          mode: $('ds-mode').value, lesson: $('ds-lesson').value.trim() || null, note: $('ds-note').value.trim() || null, updated_at: new Date().toISOString() };
        st.busy = true;
        const res = id ? await st.c.from('sessions').update(payload).eq('id', Number(id)) : await st.c.from('sessions').insert(payload);
        st.busy = false;
        if (res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs(); await refresh(id ? 'Đã cập nhật buổi học.' : 'Đã thêm buổi học.');
      }
      async function deleteSession(sid) {
        const id = Number(typeof sid === 'number' || typeof sid === 'string' ? sid : $('ds-id').value); if (!id) return;
        const ss = st.sessions.find(x => x.id === id), c = ss && st.classes.find(x => x.id === ss.class_id);
        const cnt = await st.c.from('attendance').select('student_id', { count: 'exact', head: true }).eq('session_id', id);
        const n = cnt.count || 0;
        const msg = 'Xóa buổi' + (c ? ' ' + c.class_code : '') + (ss ? ' (' + ss.session_date.split('-').reverse().join('/') + ')' : '') + '?\n\n' + (n ? 'Buổi này có ' + n + ' lượt điểm danh, xóa sẽ mất hết và không khôi phục được.' : 'Buổi này chưa có điểm danh.') + ' Nếu chỉ nghỉ, hãy chọn Hủy.';
        if (!(await LMS.confirm(msg, { ok: n ? 'Xóa ' + n + ' điểm danh' : 'Xóa', danger: true }))) return;
        const res = await st.c.from('sessions').delete().eq('id', id);
        if (res.error) { if ($('ds-err')) $('ds-err').textContent = LMS.friendlyError(res.error); LMS.toast(LMS.friendlyError(res.error)); return; }
        closeDlgs(); await refresh('Đã xóa buổi học.');
      }

      function openClass(id) {
        $('dc-err').textContent = '';
        const c = id ? st.classes.find(x => x.id === Number(id)) : null;
        $('dc-id').value = c ? c.id : '';
        $('dc-code').value = c ? c.class_code : ''; $('dc-name').value = c ? c.class_name : '';
        $('dc-group').value = c ? (c.group_code || '') : ''; $('dc-url').value = c ? c.page_url : '';
        $('dc-program').value = c ? (c.program || '') : '';
        $('dc-program').dataset.manual = c && c.program ? '1' : '';
        $('dc-total').value = c && (st.monthTotals || {})[c.id] ? st.monthTotals[c.id] : '';
        $('dc-state').value = c ? classState(c) : 'active';
        $('dc-title').textContent = c ? 'Sửa lớp' : 'Thêm lớp'; $('dc-del').hidden = !c;
        openDlg('dlg-class'); setTimeout(() => $('dc-code').focus(), 30);
      }
      async function saveClass(ev) {
        ev.preventDefault(); if (st.busy) return;
        const id = $('dc-id').value, code = $('dc-code').value.trim(), name = $('dc-name').value.trim() || code, err = $('dc-err');
        if (!code) { err.textContent = 'Nhập mã lớp.'; return; }
        if (st.classes.some(c => c.class_code.toLowerCase() === code.toLowerCase() && String(c.id) !== id)) { err.textContent = 'Mã lớp này đã có.'; return; }
        const state = $('dc-state').value;
        const program = $('dc-program').value || (/^00\./.test(code) ? 'all' : LMS.score.programOf(code));
        const base = { class_code: code, class_name: name, group_code: $('dc-group').value.trim() || null, is_active: state === 'active' };
        const settings = { page_url: $('dc-url').value.trim() || null, is_archived: state === 'archived' };
        st.busy = true; let cid = id ? Number(id) : null, res;
        if (cid) res = await st.c.from('classes').update(base).eq('id', cid);
        else { res = await st.c.from('classes').insert(base).select('id').single(); if (!res.error) cid = res.data.id; }
        if (!res.error) res = await st.c.from('class_settings').upsert(Object.assign({ class_id: cid }, settings));
        if (!res.error) { st.programs[cid] = program; res = await st.c.from('app_settings').upsert({ key: 'class_programs', value: st.programs }); }
        if (!res.error) {
          const tot = Math.floor(Number($('dc-total').value)), mts = Object.assign({}, st.monthTotals || {});
          if (tot > 0) mts[cid] = tot; else delete mts[cid];
          if (JSON.stringify(mts) !== JSON.stringify(st.monthTotals || {})) res = await st.c.from('app_settings').upsert({ key: 'class_month_sessions', value: mts });
        }
        st.busy = false;
        if (res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs(); await loadClasses(); await refresh(id ? 'Đã cập nhật lớp.' : 'Đã thêm lớp.');
      }
      async function deleteClass() {
        const id = Number($('dc-id').value), c = st.classes.find(x => x.id === id); if (!c) return;
        if ((st.counts[id] || 0) > 0) { $('dc-err').textContent = 'Lớp còn học viên đang học. Chuyển lớp sang Lưu trữ thay vì xóa.'; return; }
        if (!(await LMS.confirm('Xóa lớp "' + c.class_code + '" cùng toàn bộ buổi học và điểm danh của lớp?', { ok: 'Xóa', danger: true }))) return;
        const res = await st.c.from('classes').delete().eq('id', id);
        if (res.error) { $('dc-err').textContent = res.error.code === '23503' ? 'Lớp đã có bài tập hoặc bài nộp nên không xóa được. Chuyển sang Lưu trữ.' : LMS.friendlyError(res.error); return; }
        closeDlgs(); await loadClasses(); await refresh('Đã xóa lớp.');
      }

      function openSessionAt(date, min) {
        const cl = visibleClasses().filter(c => classState(c) === 'active'); if (!cl.length) return;
        openSession(null, cl[0].id, date);
        const pk = $('ds-pick'); pk.innerHTML = cl.map(c => `<option value="${c.id}">${esc(c.class_code)}</option>`).join(''); pk.hidden = false; $('ds-info').hidden = true;
        const m0 = Math.max(0, Math.min(23 * 60, Math.round(min / 30) * 30)), m1 = Math.min(24 * 60 - 1, m0 + 90);
        $('ds-start').value = fmt(m0); $('ds-end').value = fmt(m1); $('ds-class').value = cl[0].id; showFree();
      }
      function openBlocked(i) {
        $('db-err').textContent = ''; $('db-info').textContent = DAY[i] + ' hằng tuần. Giờ này được tính là bận khi tìm lịch rảnh.';
        $('db-text').value = parseRanges(st.blocked[i]).map(r => fmt(r.s) + ' - ' + fmt(r.e)).join('\n');
        $('db-text').dataset.day = i; openDlg('dlg-blocked');
      }
      async function saveBlocked(ev) {
        ev.preventDefault();
        const i = Number($('db-text').dataset.day), raw = $('db-text').value.trim();
        const rs = parseRanges(raw);
        if (raw && rs.length !== raw.split(/\n|;/).filter(l => l.trim()).length) { $('db-err').textContent = 'Có dòng chưa đúng dạng 08:00 - 17:00.'; return; }
        const next = st.blocked.slice(); next[i] = rs.map(r => fmt(r.s) + ' - ' + fmt(r.e)).join('\n');
        const res = await st.c.from('app_settings').upsert({ key: 'blocked_weekly', value: next });
        if (res.error) { $('db-err').textContent = LMS.friendlyError(res.error); return; }
        st.blocked = next; closeDlgs(); render(); LMS.toast('Đã cập nhật lịch bận.');
      }

      async function copyNextWeek() {
        const dates = weekDates(st.week), mine = st.sessions;
        if (!mine.length) { LMS.toast('Tuần này chưa có buổi nào để chép.'); return; }
        if (!(await LMS.confirm('Chép lịch Tuần ' + pad(st.week) + ' sang Tuần ' + pad(st.week + 1) + '? Chỉ thêm vào ngày lớp chưa có buổi.', { ok: 'Chép' }))) return;
        const nd = weekDates(st.week + 1).map(ymd);
        const ex = await st.c.from('sessions').select('class_id,session_date').gte('session_date', nd[0]).lte('session_date', nd[6]);
        if (ex.error) { LMS.toast(LMS.friendlyError(ex.error)); return; }
        const have = new Set((ex.data || []).map(r => r.class_id + '|' + r.session_date));
        const rows = [];
        mine.forEach(s => {
          const di = dates.map(ymd).indexOf(s.session_date), d2 = nd[di], key = s.class_id + '|' + d2;
          if (di < 0 || have.has(key) || s.status === 'cancel') return;
          rows.push({ class_id: s.class_id, session_date: d2, start_time: s.start_time, end_time: s.end_time, status: 'planned', mode: s.mode || defMode(s.class_id) });
        });
        if (!rows.length) { LMS.toast('Tuần sau đã có đủ lịch.'); return; }
        const res = await st.c.from('sessions').insert(rows);
        if (res.error) { LMS.toast(LMS.friendlyError(res.error)); return; }
        st.week += 1; await refresh('Đã chép ' + rows.length + ' buổi sang tuần sau.');
      }

      /* ---------- Sự kiện ---------- */
      function bind() {
        $('btn-prev').addEventListener('click', () => { if (st.view === 'lib') return libShift(-7); if (st.week > 1) { st.week -= 1; refresh(); } });
        $('btn-next').addEventListener('click', () => { if (st.view === 'lib') return libShift(7); st.week += 1; refresh(); });
        const goNow = () => { if (st.view === 'lib') { st.libWeek = 'current'; renderLib(); headState(); return; } st.week = NOW_WEEK; st.selDay = Math.max(0, (new Date().getDay() + 6) % 7); refresh(); }; $('btn-today').addEventListener('click', goNow); $('btn-thisweek').addEventListener('click', goNow);
        $('btn-copy').addEventListener('click', copyNextWeek);
        ['search', 'filter-status', 'sort'].forEach(id => $(id).addEventListener(id === 'search' ? 'input' : 'change', render));
        $('day-nav-label').addEventListener('click', () => $('day-today').click());
        $('day-nav-label').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('day-today').click(); } });
        $('day-today').addEventListener('click', () => { st.week = NOW_WEEK; st.selDay = (new Date().getDay() + 6) % 7; refresh(); });
        $('day-prev').addEventListener('click', () => { if (st.selDay > 0) { st.selDay -= 1; render(); } else if (st.week > 1) { st.week -= 1; st.selDay = 6; refresh(); } });
        $('day-next').addEventListener('click', () => { if (st.selDay < 6) { st.selDay += 1; render(); } else { st.week += 1; st.selDay = 0; refresh(); } });
        $('day-tabs').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { st.selDay = Number(b.dataset.day); render(); } });
        $('grid-body').addEventListener('click', e => {
          const pc = e.target.closest('[data-pc]'); if (pc && matchMedia('(max-width:640px)').matches) return openClass(pc.dataset.pc);
          const ec = e.target.closest('[data-edit-class]'); if (ec) return openClass(ec.dataset.editClass);
          const rb = e.target.closest('[data-roster]'); if (rb) return openRoster(rb.dataset.roster);
          const ch = e.target.closest('[data-sid]'); if (ch) { const ss = st.sessions.find(x => x.id === Number(ch.dataset.sid)); if (ss && ss.session_date <= ymd(new Date())) return openQs(ch, ss); return openSession(ch.dataset.sid); }
          const bl = e.target.closest('[data-blocked]'); if (bl) return openBlocked(Number(bl.dataset.blocked));
          const td = e.target.closest('td.day'); if (td) openSession(null, td.dataset.class, td.dataset.date);
        });
        $('dlg-session').querySelector('form').addEventListener('submit', saveSession);
        $('ds-del').addEventListener('click', () => deleteSession());
        $('ds-resched').addEventListener('click', () => { const d = $('dlg-session'), on = !d.classList.contains('resched'); d.classList.toggle('resched', on); $('ds-resched').textContent = on ? 'Đủ thông tin' : 'Đổi giờ'; $('ds-title').textContent = on ? 'Đổi giờ buổi học' : 'Sửa buổi học'; if (on) $('ds-start').focus(); });
        $('ds-pick').addEventListener('change', () => { const id = $('ds-pick').value; $('ds-class').value = id; $('ds-mode').value = defMode(id); });
        $('sv-seg').addEventListener('click', svClick); $('sv-class').addEventListener('click', svClick); $('sv-day').addEventListener('click', svClick);
        setInterval(() => { if (st.sv === 'd' && !document.hidden && st.svArgs) drawDayView(...st.svArgs); }, 60000);
        $('ds-date').addEventListener('change', showFree);
        $('ds-free').addEventListener('click', e => {
          const b = e.target.closest('[data-free]'); if (!b) return;
          const [a, z] = b.dataset.free.split(' - ').map(toMin);
          $('ds-start').value = fmt(a); $('ds-end').value = fmt(Math.min(z, a + 90));
        });
        $('dlg-meet').querySelector('form').addEventListener('submit', saveMeet);
        $('dlg-class').querySelector('form').addEventListener('submit', saveClass);
        $('dc-del').addEventListener('click', deleteClass);
        $('dlg-blocked').querySelector('form').addEventListener('submit', saveBlocked);
        document.querySelectorAll('.tabbar [data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
        function navigateOverview(v) {
          const hash = v === 'lib' ? '#lib' : v === 'schedule' ? '#schedule' : v === 'overview' ? '#overview' : '';
          if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
          document.documentElement.dataset.lmsView = v;
          setView(v);
        }
        document.querySelectorAll('[data-home-view]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); navigateOverview(b.dataset.homeView); }));
        $('nav-lib').addEventListener('click', e => {
          const target = new URL(e.currentTarget.href, location.href);
          if (target.pathname === location.pathname) { e.preventDefault(); navigateOverview('lib'); }
        });
        $('nav-home').addEventListener('click', e => {
          const target = new URL(e.currentTarget.href, location.href);
          if (target.pathname === location.pathname) { e.preventDefault(); navigateOverview('schedule'); }
        });
        $('nav-overview').addEventListener('click', e => {
          const target = new URL(e.currentTarget.href, location.href);
          if (target.pathname === location.pathname) { e.preventDefault(); navigateOverview('overview'); }
        });
        const syncOverviewHash = () => { const v = location.hash === '#lib' ? 'lib' : location.hash === '#schedule' ? 'schedule' : 'overview'; document.documentElement.dataset.lmsView = v; setView(v); };
        addEventListener('hashchange', syncOverviewHash);
        addEventListener('popstate', syncOverviewHash);
        $('btn-add-mat').addEventListener('click', () => openMat(null));
        $('view-mat').addEventListener('click', e => { const d = e.target.closest('[data-del-mat]'); if (d) return removeMat(d.dataset.delMat); const b = e.target.closest('[data-edit-mat]'); if (b) openMat(b.dataset.editMat); });
        $('view-lib').addEventListener('click', e => { const r = e.target.closest('[data-mt-key]'); if (!r) return; const x = (st.mtMap || {})[r.dataset.mtKey]; if (!x) return; $('dmt-title').textContent = x.title + ' · ' + (x.hw ? 'Hạn nộp' : 'Ngày học'); $('dmt-lines').innerHTML = x.lines; $('dmt-acts').innerHTML = x.acts; openDlg('dlg-mt'); icons(); });
        $('dlg-mt').addEventListener('click', e => { const bb = e.target.closest('[data-blk]'); if (bb) { closeDlgs(); openBlock(bb.dataset.blk); return; } if (e.target === $('dlg-mt') || e.target.closest('[data-edit-mat],[data-del-mat],[data-prev-asg],[data-rename-asg],[data-edit-asg]')) closeDlgs(); });
        $('view-lib').addEventListener('click', e => { const mb = e.target.closest('[data-mt-blk]'); if (mb) { const x = (st.mtMap || {})[mb.dataset.mtBlk]; if (!x) return; $('dmt-title').textContent = x.title + ' · Các lớp được giao'; $('dmt-lines').innerHTML = x.lines || '<div class="text-sm text-slate-500">Chưa giao lớp nào.</div>'; $('dmt-acts').innerHTML = `<button type="button" class="icon-btn" data-blk="${esc(x.blk)}" aria-label="Sửa và giao bài" title="Sửa và giao bài"><i data-lucide="pencil" class="w-4 h-4"></i></button>`; openDlg('dlg-mt'); icons(); return; } const bk = e.target.closest('[data-blk]'); if (bk) return openBlock(bk.dataset.blk); const mi = e.target.closest('.mat-item'); if (mi && !e.target.closest('a,button,input,label')) { const ib = mi.querySelector('[data-blk]'); if (ib) return openBlock(ib.dataset.blk); } const gv = e.target.closest('[data-give-scan]'); if (gv) { const gp = gv.dataset.giveScan; $('da-path').value = gp; $('da-reg-msg').style.color = '#475569'; $('da-reg-msg').textContent = 'Bài này chưa có đáp án: chọn file có khối key (bản trong thư mục Practice Test) để lưu đáp án rồi giao lớp.'; $('da-file').click(); openAsg(''); return; } const d = e.target.closest('[data-del-mat]'); if (d) return removeMat(d.dataset.delMat); const b = e.target.closest('[data-edit-mat]'); if (b) return openMat(b.dataset.editMat); const a = e.target.closest('[data-edit-asg]'); if (a) return openAsg(a.dataset.editAsg); const pv = e.target.closest('[data-prev-asg]'); if (pv) return previewAsg(pv.dataset.prevAsg); const rn = e.target.closest('[data-rename-asg]'); if (rn) return renameAsg(rn.dataset.renameAsg); const sc = e.target.closest('[data-add-scan]'); if (sc) { const it = st.scanAll.find(x => x.path === sc.dataset.addScan); if (it) return openMat(null, it); } const pt = e.target.closest('[data-ptab]'); if (pt) { st.libProg = pt.dataset.ptab; renderLib(); } });
        $('view-lib').addEventListener('change', e => { if (e.target.id === 'lib-psel') { st.libProg = e.target.value; renderLib(); } });
        ['lib-search', 'lib-class', 'lib-kind', 'lib-skill', 'lib-week-scope'].forEach(id => $(id).addEventListener(id === 'lib-search' ? 'input' : 'change', () => { if (id === 'lib-week-scope') st.libWeek = $('lib-week-scope').value; renderLib(); }));
        $('dlg-mat').querySelector('form').addEventListener('submit', saveMat);
        $('dm-del').addEventListener('click', deleteMat);
        $('dm-days').addEventListener('click', e => { const b = e.target.closest('[data-day-k]'); if (!b) return; const k = b.dataset.dayK; st.dmDates.has(k) ? st.dmDates.delete(k) : st.dmDates.add(k); b.setAttribute('aria-pressed', String(st.dmDates.has(k))); });
        $('dm-week').addEventListener('change', () => { st.dmDates = new Set(); renderDays(); });
        $('lib-list').addEventListener('click', e => { const ad = e.target.closest('[data-add-mat]'); if (!ad) return; e.preventDefault(); openMat(null, { week_start: ad.dataset.week, class_ids: [Number(ad.dataset.cid)], dates: ad.dataset.date ? [ad.dataset.date] : [] }); });
        $('lib-list').addEventListener('toggle', e => { const dt = e.target.closest && e.target.closest('.mt-class[data-ckey]'); if (!dt) return; st.libOpenCls = st.libOpenCls || new Set(); dt.open ? st.libOpenCls.add(dt.dataset.ckey) : st.libOpenCls.delete(dt.dataset.ckey); }, true);
        $('btn-asg').addEventListener('click', () => openAsg());
        $('btn-asg-lib').addEventListener('click', () => openAsg());
        $('btn-add-lib').addEventListener('click', () => openMat(null));
        $('lib-filter-toggle').addEventListener('click', () => { const v = $('view-lib'), o = v.classList.toggle('filters-open'); $('lib-filter-toggle').setAttribute('aria-expanded', String(o)); if (o) $('lib-search').focus(); });
        $('dlg-asg').querySelector('form').addEventListener('submit', saveAsg);
        $('da-code').addEventListener('change', asgPick);
        $('da-blk-list').addEventListener('click', e => { const b = e.target.closest('[data-blk-nokey]'); if (b) blkNoKey(b.dataset.blkNokey); });
        $('da-blk-list').addEventListener('change', e => { const f = e.target.closest('[data-blk-file]'); if (f && f.files && f.files[0]) blkFile(f.dataset.blkFile, f.files[0]); });
        $('da-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) registerAsgFile(f); });
        $('da-file-nk').addEventListener('change', async e => { const f = e.target.files && e.target.files[0]; if (f) { await registerAsgFile(f, { noKey: true }); e.target.value = ''; } });
        $('da-grp').addEventListener('change', () => { fillAsgSkill(); fillAsgCode(); asgPick(); });
        $('da-skill').addEventListener('change', () => { fillAsgCode(); asgPick(); });
        $('da-del').addEventListener('click', deleteAsg);
        $('da-quick').addEventListener('click', e => {
          const b = e.target.closest('[data-q]'); if (!b) return;
          const boxes = document.querySelectorAll('#da-classes input');
          if (b.dataset.q === 'none') { boxes.forEach(x => { x.checked = false; }); renderAsgDays(); return; }
          const ids = new Set(quick[Number(b.dataset.q)].ids);
          boxes.forEach(x => { if (ids.has(Number(x.dataset.id))) x.checked = true; });
          renderAsgDays();
        });
        $('da-classes').addEventListener('change', () => renderAsgDays());
        $('da-week').addEventListener('change', () => { st.daDates = new Set(); renderAsgDays(); });
        $('da-days').addEventListener('click', e => { const b = e.target.closest('[data-day-k]'); if (!b || b.disabled) return; const k = b.dataset.dayK; st.daDates = st.daDates || new Set(); st.daDates.has(k) ? st.daDates.delete(k) : st.daDates.add(k); b.setAttribute('aria-pressed', String(st.daDates.has(k))); });
        $('dm-quick').addEventListener('click', e => {
          const b = e.target.closest('[data-q]'); if (!b) return;
          const boxes = document.querySelectorAll('#dm-classes input');
          if (b.dataset.q === 'none') boxes.forEach(x => { x.checked = false; });
          else { const ids = new Set(quick[Number(b.dataset.q)].ids); boxes.forEach(x => { if (ids.has(Number(x.value))) x.checked = true; }); }
          updateSuggest(); renderDays();
        });
        $('dm-classes').addEventListener('change', () => renderDays());
        ['input', 'change'].forEach(t => $('dlg-mat').addEventListener(t, e => { if (e.target.id !== 'dm-url') updateSuggest(); }));
        $('dm-suggest').addEventListener('click', async e => {
          const b = e.target.closest('[data-sug]'); if (!b || !sugUrl) return;
          if (b.dataset.sug === 'use') { $('dm-url').value = sugUrl; return; }
          try { await navigator.clipboard.writeText(sugUrl); LMS.toast('Đã chép đường dẫn.'); }
          catch (_) { $('dm-url').value = sugUrl; LMS.toast('Đã điền vào ô Link.'); }
        });
        document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeDlgs));
        document.querySelectorAll('.dlg').forEach(d => d.addEventListener('click', e => { if (e.target === d) closeDlgs(); }));
      }

      /* ---------- Màu theo thời gian và popup xác nhận buổi học ---------- */
      /* Hình thức mặc định theo chương trình: IELTS, TOEIC, Giao tiếp học online; Global Success học trực tiếp */
      const defMode = cid => { const c = st.classes.find(x => x.id === Number(cid)); return c && ['ielts', 'toeic', 'comm'].includes(c.program) ? 'online' : 'offline'; };
      const modeIc = x => `<i class="mi ${x.mode === 'online' ? 'mi-on' : 'mi-off'}" aria-hidden="true"></i>`;
      const modeCls = x => 'offline' + (x.mode === 'online' ? ' is-on' : '');
      const sessStart = s => new Date(s.session_date + 'T' + (t5(s.start_time) || '00:00') + ':00');
      const sessEnd = s => new Date(s.session_date + 'T' + (t5(s.end_time) || t5(s.start_time) || '00:00') + ':00');
      function nextSid() {
        const k = Math.floor(Date.now() / 60000), src = st.nowSessions || [];
        if (st._nxK !== k || st._nxS !== src) {
          const now = new Date();
          const l = src.filter(s => s.status !== 'cancel' && s.status !== 'holiday' && s.status !== 'cancel_free' && sessEnd(s) >= now).sort((a, b) => sessStart(a) - sessStart(b));
          st._nxK = k; st._nxS = src; st._nxId = l.length ? l[0].id : null;
        }
        return st._nxId;
      }
      function sessCls(s) {
        if (sessEnd(s) < new Date()) return ' is-past';
        return nextSid() === s.id ? ' is-next' : '';
      }
      const SW_DOW = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
      const sw = { shown: new Set(), dismissed: new Set(), busy: false, sig: '', html: '', byId: {} };
      const swDow = s => SW_DOW[new Date(s.session_date + 'T00:00:00').getDay()];
      const swDm = s => s.session_date.slice(8, 10) + '/' + s.session_date.slice(5, 7);

      async function swTick() {
        if (!st.c || sw.busy || document.hidden) return;
        sw.busy = true;
        try {
          const now = new Date(), today = ymd(now), from = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14));
          const r = await st.c.from('sessions').select('id,class_id,session_date,start_time,end_time,status,mode')
            .gte('session_date', from).lte('session_date', today).eq('status', 'planned');
          if (r.error) return;
          const list = (r.data || []).filter(s => sessStart(s) <= now);
          const live = list.filter(s => sessEnd(s) >= now);
          const cut = s => new Date(sessEnd(s) - 5 * 60000);
          const dueEnd = live.filter(s => now >= cut(s));
          const startable = live.filter(s => !sw.dismissed.has('a' + s.id));
          const backlog = list.filter(s => sessEnd(s) < now).sort((a, b) => sessStart(b) - sessStart(a));
          let taken = new Set();
          if (startable.length) {
            const [a, u] = await Promise.all([
              st.c.from('attendance').select('session_id,student_id').in('session_id', startable.map(s => s.id)),
              st.c.from('students').select('id,class_id').eq('is_active', true).in('class_id', [...new Set(startable.map(s => s.class_id))])]);
            if (!a.error && !u.error) startable.forEach(s => { const ids = (u.data || []).filter(x => x.class_id === s.class_id).map(x => x.id), got = new Set((a.data || []).filter(x => x.session_id === s.id).map(x => x.student_id)); if (got.size && ids.every(i => got.has(i))) taken.add(s.id); });
          }
          swRender(startable.filter(s => !taken.has(s.id)), backlog);
          if (!document.querySelector('.dlg:not([hidden])')) {
            const s = dueEnd.find(x => !sw.shown.has(x.id));
            if (s) { sw.shown.add(s.id); swOpen(s, 'full'); }
          }
          const sig = nextSid() + '|' + (st.sessions || []).filter(s => sessEnd(s) < now).length;
          if (sig !== sw.sig) { const first = sw.sig === ''; sw.sig = sig; if (!first && (st.view === 'schedule' || st.view === 'overview')) render(); }
        } catch (_) { /* lần sau thử lại */ } finally { sw.busy = false; }
      }

      function swRender(starts, backlog) {
        let box = document.getElementById('sw-box');
        if (!box) {
          box = document.createElement('div'); box.id = 'sw-box'; box.className = 'sw-box'; document.body.appendChild(box);
          document.addEventListener('click', e => {
            if (!sw.open || e.target.closest('#sw-box, #dlg-sw')) return;
            sw.open = false;
            const c = box.querySelector('.sw-fold'); if (c) { c.classList.remove('is-open'); const t = c.querySelector('.sw-toggle'); if (t) t.setAttribute('aria-expanded', 'false'); }
          });
          box.addEventListener('click', e => {
            const b = e.target.closest('[data-sw]'); if (!b) return;
            const k = b.dataset.sw, id = Number(b.dataset.swid), s = sw.byId[id], card = b.closest('.sw-card');
            if (k === 'att-later') { sw.dismissed.add('a' + id); if (card) card.remove(); sw.html = ''; }
            else if (k === 'att-open' && s) swOpen(s, 'att');
            else if (k === 'open' && s) swOpen(s, 'full');
            else if (k === 'toggle' && card) { const open = card.classList.toggle('is-open'); sw.open = open; b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
            else if (k === 'hide' && card) { sw.open = false; card.classList.remove('is-open'); const t = card.querySelector('.sw-toggle'); if (t) t.setAttribute('aria-expanded', 'false'); }
          });
        }
        sw.byId = {}; starts.concat(backlog).forEach(s => { sw.byId[s.id] = s; });
        let h = starts.map(s => `<div class="sw-card"><b>Điểm danh lớp ${esc(classLabel(s.class_id))}</b><p>${swDow(s)}, buổi bắt đầu lúc ${t5(s.start_time)}.</p><div class="sw-btns"><button type="button" data-sw="att-later" data-swid="${s.id}">Để sau</button><button type="button" class="sw-primary" data-sw="att-open" data-swid="${s.id}">Điểm danh</button></div></div>`).join('');
        if (backlog.length) {
          const rows = backlog.map(s => `<div class="sw-row"><span><b>${esc(classLabel(s.class_id))}</b><small>${swDow(s)}, ${swDm(s)} · ${t5(s.start_time)}</small></span><button type="button" data-sw="open" data-swid="${s.id}">Cập nhật</button></div>`).join('');
          h += `<div class="sw-card sw-fold${sw.open ? ' is-open' : ''}"><button type="button" class="sw-toggle" data-sw="toggle" aria-expanded="${sw.open ? 'true' : 'false'}"><span>${backlog.length} buổi chưa cập nhật</span></button><div class="sw-list">${rows}</div><div class="sw-btns" style="margin-top:8px"><button type="button" data-sw="hide">Ẩn danh sách</button></div></div>`;
        }
        if (h !== sw.html) { sw.html = h; box.innerHTML = h; }
      }

      function closeSw() { const d = document.getElementById('dlg-sw'); if (d) { if (d._lmsModal) d._lmsModal.close(); else d.remove(); } }

      async function swOpen(s, mode) {
        closeSw();
        const full = mode === 'full'; let status = full ? 'planned' : null;
        const d = document.createElement('div'); d.id = 'dlg-sw'; d.className = 'dlg';
        d.innerHTML = `<div class="card sw-dlg" role="dialog" aria-modal="true"><h2>${esc(classLabel(s.class_id))} · ${swDow(s)}, ${t5(s.start_time)} đến ${t5(s.end_time)}</h2><p class="sw-sub">${full ? 'Buổi này diễn ra thế nào?' : 'Điểm danh đầu buổi'}</p>`
          + ('<div class="sw-seg" id="sw-st"><button type="button" data-v="planned"' + (full ? ' class="on-none"' : '') + '>Chưa cập nhật</button><button type="button" data-v="done">Hoàn thành</button><button type="button" data-v="makeup">Bù</button><button type="button" data-v="cancel">Hủy (nợ)</button><button type="button" data-v="cancel_free">Hủy (không bù)</button></div>')
          + '<div id="sw-att"><p class="sw-sub">Đang tải học viên…</p></div><p class="sw-err" id="sw-err" role="alert"></p><div class="sw-foot"><button type="button" id="sw-later">Để sau</button><button type="button" id="sw-save" class="sw-primary">Lưu</button></div></div>';
        document.body.appendChild(d); LMS.modal(d, { onClose: () => d.remove() });
        d.addEventListener('click', e => { if (e.target === d) closeSw(); });
        d.querySelector('#sw-later').onclick = closeSw;
        const err = d.querySelector('#sw-err'), box = d.querySelector('#sw-att'), save = d.querySelector('#sw-save');
        const SEGC = { planned: 'on-none', done: 'on-ok', makeup: 'on-bu', cancel: 'on-no', cancel_free: 'on-no' };
        const seg = d.querySelector('#sw-st');
        let markAll = null;
        if (seg) seg.addEventListener('click', e => {
          const b = e.target.closest('[data-v]'); if (!b) return;
          status = b.dataset.v;
          seg.querySelectorAll('button').forEach(x => { x.className = x === b ? SEGC[status] : ''; });
          box.classList.toggle('hidden', status === 'cancel' || status === 'cancel_free');
          if (status === 'done' && markAll) markAll();
        });
        const [sr, ar] = await Promise.all([
          st.c.from('students').select('id,student_name').eq('class_id', s.class_id).eq('is_active', true).order('student_name'),
          st.c.from('attendance').select('student_id,status').eq('session_id', s.id)]);
        if (!document.getElementById('dlg-sw')) return;
        if (sr.error || ar.error) { box.innerHTML = ''; err.textContent = LMS.friendlyError(sr.error || ar.error); return; }
        const stu = sr.data || [], cur = {}, val = {};
        (ar.data || []).forEach(x => { cur[x.student_id] = x.status; });
        stu.forEach(u => { val[u.id] = cur[u.id] || 'none'; });
        const AC = { none: 'on-none', present: 'on-ok', late: 'on-late', absent: 'on-no', excused: 'on-late' }, AT = { none: 'Chưa điểm danh', present: 'Có mặt', late: 'Trễ', absent: 'Vắng', excused: 'Phép' };
        box.innerHTML = stu.length
          ? '<p class="sw-sub">Chạm để chọn từng học viên.</p>' + stu.map(u => `<div class="sw-row"><span>${esc(u.student_name)}</span><div class="sw-chips" data-stu="${u.id}">${['none', 'present', 'late', 'absent'].concat(cur[u.id] === 'excused' ? ['excused'] : []).map(k => `<button type="button" data-v="${k}" class="${val[u.id] === k ? AC[k] : ''}">${AT[k]}</button>`).join('')}</div></div>`).join('')
          : '<p class="sw-sub">Lớp chưa có học viên.</p>';
        box.addEventListener('click', e => {
          const b = e.target.closest('[data-v]'), g = b && b.parentNode; if (!g || !g.dataset.stu) return;
          val[g.dataset.stu] = b.dataset.v;
          g.querySelectorAll('button').forEach(x => { x.className = x === b ? AC[b.dataset.v] : ''; });
        });
        markAll = () => {
          stu.forEach(u => {
            if (val[u.id] !== 'none') return;
            val[u.id] = 'present';
            const g = box.querySelector('[data-stu="' + u.id + '"]'); if (!g) return;
            g.querySelectorAll('button').forEach(x => { x.className = x.dataset.v === 'present' ? AC.present : ''; });
          });
        };
        save.onclick = async () => {
          save.disabled = true; err.textContent = '';
          try {
            const ts = new Date().toISOString();
            if (status === 'cancel' || status === 'cancel_free') {
              const x = await st.c.from('attendance').delete().eq('session_id', s.id); if (x.error) throw x.error;
            } else if (stu.length) {
              const none = stu.filter(u => val[u.id] === 'none').map(u => u.id), got = stu.filter(u => val[u.id] !== 'none');
              if (none.length) { const x = await st.c.from('attendance').delete().eq('session_id', s.id).in('student_id', none); if (x.error) throw x.error; }
              if (got.length) { const x = await st.c.from('attendance').upsert(got.map(u => ({ session_id: s.id, student_id: u.id, status: val[u.id], updated_at: ts }))); if (x.error) throw x.error; }
            }
            if (status) { const y = await st.c.from('sessions').update({ status, updated_at: ts }).eq('id', s.id); if (y.error) throw y.error; }
            closeSw(); if (!stu.some(u => val[u.id] === 'none')) sw.dismissed.add('a' + s.id);
            await refresh(status && status !== 'planned' ? 'Đã chuyển sang: ' + STATUS_TXT[status] + '.' : 'Đã lưu điểm danh.');
            sw.html = ''; swTick();
          } catch (e) { err.textContent = LMS.friendlyError(e); save.disabled = false; }
        };
      }
      function swStart() {
        swTick(); setInterval(swTick, 30000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) swTick(); });
      }

      (function () {
        const mq = matchMedia('(max-width:640px)'), g = id => document.getElementById(id);
        function pl() {
          const seg = g('sv-seg'); if (!seg) return; let row = g('m-svrow');
          if (mq.matches) { if (!row) { row = document.createElement('div'); row.id = 'm-svrow'; (g('m-weekbar') || document.body).insertAdjacentElement('afterend', row); } if (seg.parentNode !== row) row.appendChild(seg); }
          else if (row && seg.parentNode === row) { const cp = g('btn-copy'); cp.parentNode.insertBefore(seg, cp); }
        }
        pl(); mq.addEventListener('change', pl);
      })();
      async function boot() {
        icons(); bind();
        st.week = NOW_WEEK; st.selDay = (new Date().getDay() + 6) % 7;
        try {
          const { client } = await LMS.requireTeacher();
          st.c = client;
          const results = await Promise.allSettled([loadClasses(), loadBlocked(), loadMeet(), loadOverviewFinance(), loadWeek(), loadMats()]);
          const failed = results.find(r => r.status === 'rejected');
          const route = location.hash === '#lib' ? 'lib' : location.hash === '#schedule' ? 'schedule' : 'overview';
          await setView(route, true);
          swStart();
          if (failed) $('page-msg').textContent = LMS.friendlyError(failed.reason);
        } catch (e) {
          $('page-msg').textContent = LMS.friendlyError(e);
          st.view = 'overview';
          document.documentElement.dataset.lmsView = 'overview';
          $('view-overview').hidden = false; $('view-schedule').hidden = true; $('view-mat').hidden = true; $('view-lib').hidden = true;
          document.querySelectorAll('#lms-nav a').forEach(a => a.removeAttribute('aria-current'));
          $('nav-overview').setAttribute('aria-current', 'page');
          renderOverview();
        }
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    })();
