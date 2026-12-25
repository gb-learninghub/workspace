    (function () {
      'use strict';
      const $ = id => document.getElementById(id);
      const esc = LMS.esc;
      const icons = () => { if (window.lucide) lucide.createIcons(); };
      const DAY = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
      const BASE_MONDAY = new Date(2026, 8, 7);   // tuần 1 bắt đầu thứ 2 07/09/2026
      const STATUS_TXT = { planned: 'Chưa dạy', done: 'Hoàn thành', cancel: 'Hủy', makeup: 'Bù', holiday: 'Nghỉ lễ', cancel_free: 'Hủy (không bù)' };
      const DEF_BLOCKED = ['07:00 - 22:30', '08:00 - 17:00', '08:00 - 17:00', '08:00 - 17:00', '08:00 - 19:00', '20:30 - 22:00', '18:00 - 22:30'];
      const st = { c: null, classes: [], counts: {}, activeStudentCount: 0, unassignedCount: 0, programs: {}, sessions: [], blocked: DEF_BLOCKED.slice(), week: 1, selDay: 0, busy: false, view: 'overview', mats: [], lib: [], libAsg: [], libLoaded: false, libProg: '', libWeek: 'all', libCollapsed: {}, scanAll: [], scanAt: 0, overviewFinance: null };
      const matGroups = () => {
        const stemOf = m => { const u = String(m.url || '').split('?')[0].split('/').pop().replace(/\.html?$/i, '').toLowerCase().replace(/-(lesson|inclass|in-class|present|homework|practice|mock)$/, ''); return u || String(m.title).toLowerCase(); };
        const nameOf = (t, g) => { const q = /^ielts(\d+)-(reading|listening|writing|speaking)$/.exec(g); return q ? q[2][0].toUpperCase() + q[2].slice(1) + ' Test ' + q[1] : String(t).replace(/\s*\((lesson|in[- ]?class|homework)\)\s*$/i, '').replace(/\s+(lesson|practice|mock test)\s*$/i, ''); };
        const kindOf = m => m.kind === 'slide' ? 'Slide' : m.kind === 'homework' ? 'Bài tập' : 'Bài học';
        const grp = {}, order = [];
        st.mats.forEach(m => { const g = stemOf(m); if (!grp[g]) { grp[g] = []; order.push(g); } grp[g].push(m); });
        return order.map(g => { const L = grp[g], kinds = ['Bài học', 'Bài tập', 'Slide'].filter(k => L.some(m => kindOf(m) === k)); return { name: nameOf(L[0].title, g), sub: kinds.join(' · '), first: L[0], single: L.length === 1 }; });
      };
      const CLASS_PROGRAM = { gs: 'GS', ac12: 'AC12', ielts: 'IE', toeic: 'TO', comm: 'GT', all: 'Tất cả' };

      const pad = n => String(n).padStart(2, '0');
      const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const t5 = v => (v || '').slice(0, 5);
      const toMin = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
      const fmt = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
      /* Một buổi học mặc định dài 90 phút. Mọi chỗ tự tính giờ kết thúc đều gọi endFor. */
      const SESSION_MIN = 90;
      const endFor = (startMin, capMin) => Math.min(startMin + SESSION_MIN, capMin == null ? 24 * 60 - 1 : capMin);
      function setTimes(startMin, endMin) { $('ds-start').value = fmt(startMin); $('ds-end').value = fmt(endMin == null ? endFor(startMin) : endMin); }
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
        const [c, cs, s, p, mt, wk] = await Promise.all([
          st.c.from('classes').select('id,class_code,class_name,is_active,group_code'),
          st.c.from('class_settings').select('class_id,page_url,is_archived'),
          st.c.from('students').select('id,class_id,student_name,monthly_tuition,is_active').eq('is_active', true),
          st.c.from('app_settings').select('value').eq('key', 'class_programs').maybeSingle(),
          st.c.from('app_settings').select('value').eq('key', 'class_month_sessions').maybeSingle(),
          st.c.from('app_settings').select('value').eq('key', 'class_week_sessions').maybeSingle()
        ]);
        if (c.error) throw c.error; if (cs.error) throw cs.error; if (s.error) throw s.error; if (p.error) throw p.error;
        st.monthTotals = mt && mt.data && mt.data.value && typeof mt.data.value === 'object' ? mt.data.value : {};
        st.weekTotals = wk && wk.data && wk.data.value && typeof wk.data.value === 'object' ? wk.data.value : {};
        st.programs = p.data && p.data.value && typeof p.data.value === 'object' ? p.data.value : {};
        const set = {}; (cs.data || []).forEach(r => { set[r.class_id] = r; });
        st.classes = (c.data || []).map(r => Object.assign({}, r, {
          page_url: (set[r.id] || {}).page_url || '', is_archived: !!(set[r.id] || {}).is_archived,
          program: st.programs[r.id] || (/^00\./.test(r.class_code || '') ? 'all' : LMS.score.programOf(r.class_code))
        }));
        if (st.sessions) { const arch = new Set(st.classes.filter(c => c.is_archived).map(c => c.id)); st.sessions = st.sessions.filter(x => !arch.has(x.class_id)); }
        st.counts = {}; st.roster = {}; st.rosterIds = {}; const demoIds = new Set(st.classes.filter(x => /^00\./.test(x.class_code || '')).map(x => x.id)); st.activeStudentCount = (s.data || []).filter(r => !demoIds.has(r.class_id)).length; st.unassignedCount = 0;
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
        $('dr-list').innerHTML = names.length ? names.map(n => '<li><button type="button" class="dr-name" data-edit-stu="' + n.id + '" title="Sửa học viên">' + esc(n.name) + '</button></li>').join('') : '<li class="text-slate-400" style="list-style:none">Chưa có học viên.</li>';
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
        const arch = new Set((st.classes || []).filter(c => c.is_archived).map(c => c.id));
        st.sessions = (r.data || []).filter(x => !arch.has(x.class_id));
        /* Buổi học sắp tới luôn theo tuần hiện tại, không đổi theo thanh chuyển tuần */
        if (st.week === NOW_WEEK) st.nowSessions = st.sessions;
        else {
          const dn = weekDates(NOW_WEEK), rn = await st.c.from('sessions').select('id,class_id,session_no,session_date,start_time,end_time,status,lesson,note,mode')
            .gte('session_date', ymd(dn[0])).lte('session_date', ymd(dn[6])).order('start_time');
          if (!rn.error) st.nowSessions = rn.data || [];
        }
      }
      async function refresh(msg) {
        try {
          const SEL = ['.sv-list', '.sched-main .overflow-auto', '.dv-wrap', '.dv-scroll'], keep = SEL.map(q => { const el = document.querySelector(q); return el ? el.scrollTop : 0; }), wy = window.scrollY;
          await Promise.all([loadWeek(), loadMats(), st.view === 'lib' ? loadLib(true) : null]); render();
          SEL.forEach((q, i) => { const el = document.querySelector(q); if (el && keep[i]) el.scrollTop = keep[i]; }); if (window.scrollY !== wy) window.scrollTo(0, wy);
          if (msg) LMS.toast(msg); }
        catch (e) { $('page-msg').textContent = LMS.friendlyError(e); }
      }

      /* ---------- Hiển thị ---------- */
      const classState = c => c.is_archived ? 'archived' : (c.is_active ? 'active' : 'inactive');
      const LOCK_MSG = 'Lớp đang tạm ngưng hoặc lưu trữ nên không cập nhật lịch. Mở lại lớp thì mới cập nhật được.';
      const lockedClass = id => { const c = st.classes.find(x => x.id === Number(id)); return !!c && classState(c) !== 'active'; };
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
      function pillHtml(x, label, tip) { return `<button type="button" class="chip pl ${modeCls(x)}${sessCls(x)} ${x.status}${st.clash && st.clash.has(x.id) ? ' clash' : ''}" data-sid="${x.id}" title="${esc(tip || '')}"><span class="c-t">${modeIc(x)}${label}</span></button>`; }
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
          return `<div class="sv-row${classState(c) !== 'active' ? ' dim' : ''}">${classInfoHtml(c)}<div class="sv-pills">${ss.map(x => pillHtml(x, (WD[keys.indexOf(x.session_date)] || '') + ' ' + t5(x.start_time), pillTip(x))).join('')}${classState(c) === 'active' ? Array.from({ length: Math.max(0, 3 - ss.length) }, () => `<button type="button" class="sv-add" data-addsess="${c.id}" aria-label="Thêm buổi cho ${esc(c.class_code)}" title="Thêm buổi học"><i data-lucide="plus"></i></button>`).join('') : ''}${!ss.length && classState(c) !== 'active' ? '<span class="s-none">Tuần này chưa có buổi</span>' : ''}</div></div>`;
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
        const as = e.target.closest('[data-addsess]'); if (as) { const cid = Number(as.dataset.addsess), ks = weekDates(st.week).map(ymd), last = st.sessions.filter(x => x.class_id === cid).map(x => x.session_date).sort().pop(), i = last ? ks.indexOf(last) : -1; return openSession(null, cid, ks[Math.min(i + 1, 6)]); }
        const ec = e.target.closest('[data-edit-class]'); if (ec) return openClass(ec.dataset.editClass);
        const rb = e.target.closest('[data-roster]'); if (rb) return openRoster(rb.dataset.roster);
        const ch = e.target.closest('[data-sid]'); if (ch) { const ss = st.sessions.find(x => x.id === Number(ch.dataset.sid)); if (ss && st.clash && st.clash.has(ss.id)) return openClash(ch, ss); if (ss && ss.session_date <= ymd(new Date())) return openQs(ch, ss); return openSession(ch.dataset.sid); }
        const bl = e.target.closest('[data-blocked]'); if (bl) return openBlocked(Number(bl.dataset.blocked));
        const db = e.target.closest('.dv-body'); if (db && !e.target.closest('.dv-b')) { const r = db.getBoundingClientRect(); return openSessionAt(db.dataset.dayDate, Number(db.dataset.a) + (e.clientY - r.top) / Number(db.dataset.h) * 60 - 30); }
      }

      function computeClash(keys) {
        const live = st.sessions.filter(x => !['cancel', 'holiday', 'cancel_free'].includes(x.status) && toMin(x.start_time) != null && toMin(x.end_time) != null && (st.classes.find(c => c.id === x.class_id) || {}).is_active);
        let keep = []; try { keep = JSON.parse(localStorage.getItem('gb.clashKeep') || '[]'); } catch (e) {}
        st.clash = new Set(); st.clashWith = {};
        live.forEach((a, i) => { for (let j = i + 1; j < live.length; j++) { const b = live[j]; if (a.session_date === b.session_date && !keep.includes(Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id)) && overlap({ s: toMin(a.start_time), e: toMin(a.end_time) }, { s: toMin(b.start_time), e: toMin(b.end_time) })) { st.clash.add(a.id); st.clash.add(b.id); (st.clashWith[a.id] = st.clashWith[a.id] || []).push(b); (st.clashWith[b.id] = st.clashWith[b.id] || []).push(a); } } });
        st.busyWith = {};
        live.forEach(x => { const di = keys.indexOf(x.session_date); if (di < 0) return; const r = { s: toMin(x.start_time), e: toMin(x.end_time) };
          parseRanges(st.blocked[di]).forEach(b => { const k = 'b' + x.id + '-' + b.s + '-' + b.e; if (overlap(r, b) && !(b.s <= 7 * 60 && b.e >= 22 * 60) && !keep.includes(k)) { st.clash.add(x.id); (st.busyWith[x.id] = st.busyWith[x.id] || []).push({ k, txt: 'lịch bận ' + fmt(b.s) + '-' + fmt(b.e) }); } }); });
      }
      function render() {
        const dates = weekDates(st.week), keys = dates.map(ymd), todayKey = ymd(new Date());
        computeClash(keys);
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
          const ledger = Object.assign({ payments: [], expenses: [], incomes: [], loans: [], start: {}, opening: {}, waived: {} }, obj(lr));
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
          /* Đã thu, Đã chi tính theo ngày tiền vào, ra trong tháng, khớp phần Thu chi ở tuition.html */
          const due = active.reduce((n, s) => n + feeFor(s, month), 0), cashMonth = x => x.date ? x.date.slice(0, 7) : x.month, cashPay = ledger.payments.filter(x => cashMonth(x) === month), paid = cashPay.reduce((n, x) => n + Number(x.amount || 0), 0);
          const debt = active.reduce((n, s) => n + curDue(s), 0), arrears = students.reduce((n, s) => n + oldBalance(s), 0);
          /* Vay mượn: tiền vào, ra tính vào Đã thu, Đã chi, giống loanFlows ở tuition.html */
          const flow = (kind, main, back) => ledger.loans.flatMap(l => (l.kind === kind ? [{ note: main + ' · ' + l.name, amount: l.amount, date: l.date }] : (l.pays || []).filter(p => !p.card).map(p => ({ note: back + ' · ' + l.name, amount: p.amount, date: p.date }))).filter(x => cashMonth(x) === month));
          const spend = ledger.expenses.filter(x => cashMonth(x) === month && !x.card /* quẹt thẻ: lúc trả thẻ mới tính */).concat(flow('lend', 'Cho mượn', 'Trả nợ')), expenses = spend.reduce((n, x) => n + Number(x.amount || 0), 0);
          const rows = active.map(s => ({ name: s.student_name, cls: s.class_id, due: feeFor(s, month), paid: paidFor(s, month), debt: curDue(s), old: oldBalance(s) }));
          const others = ledger.incomes.filter(x => cashMonth(x) === month).concat(flow('borrow', 'Vay', 'Nhận lại')).concat((ledger.recurring || []).filter(r => r.loan && r.loan.date.slice(0, 7) === month).map(r => ({ note: 'Vay · ' + r.name, amount: r.loan.amount, date: r.loan.date }))), income = paid + others.reduce((n, x) => n + Number(x.amount || 0), 0);
          st.overviewFinance = { month, dueCount: GBDue.count(ledger), due, paid: income, debt, arrears, expenses, net: income - expenses, rows, others, spend, paidRows: cashPay.map(x => { const s = students.find(z => z.id === Number(x.student_id)); return { name: (s ? s.student_name : 'Học viên đã xóa') + (x.month !== month ? ' · tháng ' + Number(x.month.slice(5)) : ''), cls: s && s.class_id, paid: Number(x.amount || 0) }; }), oldRows: students.map(s => ({ name: s.student_name, cls: s.class_id, old: oldBalance(s) })) };
        } catch (_) { st.overviewFinance = null; }
      }

      /* ---------- Lâu chưa vào: học viên từ IDLE_DAYS ngày chưa mở trang học viên ---------- */
      const IDLE_DAYS = 7;
      async function loadIdle() {
        try {
          const [v, s, p] = await Promise.all([
            st.c.rpc('teacher_portal_last'),
            st.c.from('students').select('id,class_id,student_name,student_code,created_at').eq('is_active', true),
            st.c.from('parent_students').select('student_id')
          ]);
          if (v.error || s.error || p.error) throw v.error || s.error || p.error;
          const last = new Map((v.data || []).map(x => [x.student_id, x.last_at])), par = new Set((p.data || []).map(x => x.student_id));
          st.idle = (s.data || []).map(x => ({ id: x.id, cls: x.class_id, name: x.student_name || '', code: x.student_code, since: x.created_at, last: last.get(x.id) || null, parent: par.has(x.id) }));
        } catch (_) { st.idle = null; }
      }
      const dayGap = v => { const a = new Date(v), b = new Date(); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); };
      const dm = v => { const d = new Date(v); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
      /* Em mới thêm chưa đủ 7 ngày, lớp tạm ngưng, lớp 00. thì không tính. Chưa vào lần nào lên đầu, rồi tới em lâu nhất. */
      const idleRows = () => (st.idle || []).map(x => ({ ...x, c: st.classes.find(c => c.id === x.cls) }))
        .filter(x => x.c && classState(x.c) === 'active' && !/^00\./.test(x.c.class_code || '') && dayGap(x.last || x.since) >= IDLE_DAYS)
        .sort((a, b) => (a.last ? 1 : 0) - (b.last ? 1 : 0) || (a.last ? new Date(a.last) - new Date(b.last) : natural(a.c.class_code, b.c.class_code)) || natural(a.name, b.name));
      function idleMsg(x) {
        const link = new URL('student.html?s=' + encodeURIComponent(x.code), location.href).href;
        const when = who => x.last ? `Lần gần nhất ${who || 'bạn '}vào trang học là ngày ${dm(x.last)}.` : `Gần đây ${who || 'bạn '}chưa vào trang học.`;
        return x.parent ? `Chào anh/chị, Bảo dạy tiếng Anh của em ${x.name} đây ạ. ${when('em ')} Anh/chị nhắc em vào xem bài và làm bài giúp Bảo nhé. Link học của em: ${link}`
          : `Chào ${x.name}, Bảo dạy tiếng Anh đây. ${when('')} Nhớ vào xem bài và làm bài nhé. Link học: ${link}`;
      }
      function renderIdle() {
        const box = $('overview-idle'); if (!box) return;
        if (st.idle === undefined) return;
        if (st.idle === null) { $('overview-idle-sub').textContent = 'Từ 7 ngày trở lên'; box.innerHTML = '<p class="overview-empty">Không tải được, tải lại trang để thử lại.</p>'; return; }
        const L = idleRows(), LIM = 5;
        $('overview-idle-sub').textContent = L.length ? L.length + ' học viên, từ 7 ngày' : 'Từ 7 ngày trở lên';
        box.classList.toggle('is-all', !!st.idleAll);
        box.innerHTML = L.length ? L.map((x, i) => `<div class="idle-r${i >= LIM ? ' is-more' : ''}"><span class="idle-n"><b>${esc(x.name)}</b><small>${esc(x.c.class_code)} · ${x.last ? dayGap(x.last) + ' ngày, từ ' + dm(x.last) : 'Chưa vào lần nào'}</small></span><button type="button" class="pill pb" data-idle="${x.id}" aria-label="Chép tin nhắn cho ${x.parent ? 'phụ huynh của ' : ''}${esc(x.name)}">Chép tin</button></div>`).join('')
          + (L.length > LIM ? `<button type="button" class="overview-more idle-more" data-idle-more aria-expanded="${!!st.idleAll}">${st.idleAll ? 'Thu gọn' : 'Xem thêm ' + (L.length - LIM) + ' học viên'}</button>` : '') : '<p class="overview-empty">Em nào cũng vào trang trong 7 ngày qua.</p>';
        if (box._on) return; box._on = true;
        box.addEventListener('click', async e => {
          if (e.target.closest('[data-idle-more]')) { st.idleAll = !st.idleAll; renderIdle(); box.querySelector('[data-idle-more]').focus({ preventScroll: true }); return; }
          const b = e.target.closest('[data-idle]'); if (!b) return;
          const x = idleRows().find(r => r.id === Number(b.dataset.idle)); if (!x) return;
          try { await navigator.clipboard.writeText(idleMsg(x)); LMS.toast('Đã chép tin cho ' + (x.parent ? 'phụ huynh của ' : '') + x.name); } catch (_) { LMS.toast('Không sao chép được, thử lại nhé.'); }
        });
      }

      function openFinList(key) {
        const f = st.overviewFinance; if (!f) return;
        const money = n => Number(n || 0).toLocaleString('vi-VN') + ' đ', code = id => { const c = st.classes.find(x => x.id === id); return c ? c.class_code : ''; };
        const T = { due: ['Học phí', 'due', f.rows.filter(r => r.due > 0)], old: ['Nợ cũ', 'old', f.oldRows.filter(r => r.old > 0)], paid: ['Đã thu', 'paid', f.paidRows], debt: ['Chưa đóng', 'debt', f.rows.filter(r => r.debt > 0)] };
        let items;
        if (key === 'spend') { $('dfin-title').textContent = 'Đã chi · tháng ' + f.month.slice(5) + '/' + f.month.slice(0, 4); items = f.spend.map(x => [esc(x.note || x.name || x.title || 'Khoản chi'), '', money(x.amount)]); }
        else { const t = T[key]; $('dfin-title').textContent = t[0] + ' · tháng ' + f.month.slice(5) + '/' + f.month.slice(0, 4); items = t[2].slice().sort((a, b) => natural(code(a.cls), code(b.cls)) || String(a.name).localeCompare(String(b.name), 'vi')).map(r => [esc(r.name), esc(code(r.cls)), money(r[t[1]])]); if (key === 'paid') items = f.others.map(x => [esc(x.note || 'Khoản thu'), '', money(x.amount)]).concat(items); }
        const total = key === 'spend' ? f.expenses : key === 'old' ? f.arrears : f[key];
        $('dfin-list').innerHTML = items.length ? items.map(i => `<div class="fin-row"><b>${i[0]}</b><small>${i[1]}</small><span>${i[2]}</span></div>`).join('') + `<div class="fin-row fin-total"><b>Tổng · ${items.length}${key === 'spend' || key === 'paid' ? ' khoản' : ' học viên'}</b><small></small><span>${money(total)}</span></div>` : '<p class="overview-empty">Chưa có mục nào.</p>';
        openDlg('dlg-fin');
      }

      function renderOverview() {
        if (!$('overview-stats')) return;
        const realClasses = st.classes.filter(c => !/^00\./.test(c.class_code || '')), activeClasses = realClasses.filter(c => classState(c) === 'active').length, totalClasses = realClasses.length;
        const nSlot = l => new Set(l.map(s => s.session_date + ' ' + s.start_time)).size, weekSessions = st.sessions.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)), doneSessions = nSlot(weekSessions.filter(s => ['done', 'makeup'].includes(s.status)));
        const fmtMoney = n => n == null ? '–' : Number(n).toLocaleString('vi-VN') + ' đ';
        const stats = [
          { label: 'Lớp', full: 'Lớp đang hoạt động', value: activeClasses, note: totalClasses + ' lớp tất cả', href: 'classes.html' },
          { label: 'Học viên', full: 'Học viên đang học', value: st.activeStudentCount, note: st.unassignedCount + ' chưa xếp lớp', href: 'student-list.html' },
          { label: 'Buổi học', full: 'Buổi học trong tuần', value: nSlot(weekSessions), note: doneSessions + ' buổi đã hoàn thành', view: 'schedule' },
          { label: 'Học liệu', full: 'Học liệu tuần này', value: matGroups().length, note: 'bài học và bài tập', href: 'library.html' }
        ];
        $('overview-stats').innerHTML = stats.map((x, i) => `<a class="overview-stat overview-stat-${i + 1}" ${x.href ? `href="${x.href}"` : `href="#schedule" data-home-view="schedule"`} aria-label="${x.full}: ${x.value}, ${x.note}" title="${x.note}"><b>${x.value}</b><span class="overview-stat-label">${x.label}</span></a>`).join('');
        if (!window.__statList) { window.__statList = true; document.addEventListener('click', e => {
          const a = e.target.closest('.overview-stat'); if (!a) return; const n = [...document.querySelectorAll('.overview-stat')].indexOf(a) + 1, code = id => (st.classes.find(x => x.id === id) || {}).class_code || '';
          const day = d => { const x = new Date(d + 'T00:00:00'); return pad(x.getDate()) + '/' + pad(x.getMonth() + 1); };
          const stuRows = fn => { const out = []; st.classes.filter(fn).forEach(c => (st.roster[c.id] || []).forEach(nm => out.push({ name: nm.student_name || nm, sub: c.class_code, val: '' }))); return out; };
          let r;
          if (n === 1) { const rows = () => ({ title: 'Lớp học', rows: st.classes.filter(c => !c.is_archived).sort((a, b) => (classState(b) === 'active') - (classState(a) === 'active') || natural(a.class_code, b.class_code)).map(c => { const on = classState(c) === 'active', names = (st.roster[c.id] || []).map(x => String(x).trim().split(/\s+/).pop()).filter(Boolean), shown = names.slice(0, 4).join(', ') + (names.length > 4 ? ', ...' : ''); return { name: c.class_code, sub: shown || '–', val: on ? (st.counts[c.id] || 0) + ' HV' : 'Tạm ngưng', href: c.page_url || 'class.html?class=' + encodeURIComponent(c.class_code), acts: [{ icon: on ? 'pause' : 'play', title: on ? 'Chuyển sang Tạm ngưng' : 'Chuyển sang Đang học', fn: async () => { const u = await st.c.from('classes').update({ is_active: !on }).eq('id', c.id); if (u.error) { LMS.toast(LMS.friendlyError(u.error)); return; } await loadClasses(); await refresh(on ? 'Đã chuyển lớp sang Tạm ngưng.' : 'Đã chuyển lớp sang Đang học.'); } }, { icon: 'settings', title: 'Sửa lớp', close: true, fn: () => openClass(c.id) }] }; }), opt: { unit: 'lớp', cols: '84px minmax(0,1fr) 78px var(--c4)' } }); const x = rows(); e.preventDefault(); LMSTile.show(x.title, x.rows, Object.assign({ reload: rows }, x.opt)); return; }
          else if (n === 2) r = ['Học viên đang học', stuRows(() => true), 'học viên'];
          else if (n === 3) r = ['Buổi học trong tuần', st.sessions.filter(s => !['cancel', 'holiday', 'cancel_free'].includes(s.status)).sort((a, b) => a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time)).flatMap((s, i, all) => [...(i && all[i - 1].session_date === s.session_date ? [] : [{ head: ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][new Date(s.session_date + 'T00:00:00').getDay()] + ', ' + day(s.session_date), headR: new Set(all.filter(x => x.session_date === s.session_date).map(x => x.start_time)).size + ' buổi' }]), { slot: s.session_date + ' ' + t5(s.start_time), lead: t5(s.start_time), name: code(s.class_id), sub: '', val: s.status === 'done' || s.status === 'makeup' ? 'Đã học' : '', acts: [{ icon: 'settings', title: 'Cài đặt buổi học', close: true, fn: () => { $('dlg-session')._back = () => { const t = document.querySelectorAll('.overview-stat')[n - 1]; if (t) t.click(); }; openSession(s.id, s.class_id, s.session_date); } }] }]), 'buổi'];
          else if (n === 4) r = ['Học liệu tuần này', matGroups().map(x => ({ name: x.name, sub: x.sub, val: '', href: x.single ? x.first.url : 'library.html', acts: [{ text: 'Sửa', title: 'Sửa học liệu', close: true, fn: () => openMat(x.first.id) }] })), 'mục'];
          if (!r) return; e.preventDefault(); LMSTile.show(r[0], r[1], { unit: r[2], cols: r[3] });
        }); }
        const f = st.overviewFinance;
        /* nhắc hạn thu chi, vay mượn: không có khoản nào thì không hiện */
        const dc = f && f.dueCount, dueLine = dc && dc.late + dc.soon ? `<a class="overview-due${dc.red ? ' is-late' : ''}" href="tuition.html#thu-chi"><i data-lucide="bell"></i><span>${[dc.late && dc.late + ' khoản quá hạn', dc.soon && dc.soon + ' khoản sắp tới hạn'].filter(Boolean).join(', ')}</span><i data-lucide="arrow-right"></i></a>` : '';
        $('overview-finance').innerHTML = `<div class="overview-section-title"><div><h2>Tài chính tháng ${f ? f.month.slice(5) + '/' + f.month.slice(0, 4) : 'này'}</h2><p>Tổng hợp từ mục Tài chính</p></div><a href="tuition.html">Chi tiết <i data-lucide="arrow-right"></i></a></div>${dueLine}<div class="overview-money-grid">${[
          ['Học phí', f && fmtMoney(f.due), 'wallet', 'due'], ['Nợ cũ', f && fmtMoney(f.arrears), 'history', 'old'], ['Đã thu', f && fmtMoney(f.paid), 'circle-dollar-sign', 'paid'], ['Chưa đóng', f && fmtMoney(f.debt), 'clock-3', 'debt'], ['Đã chi', f && fmtMoney(f.expenses), 'receipt', 'spend']
        ].map(x => `<div class="overview-money"${f ? ` data-fin="${x[3]}" role="button" tabindex="0"` : ''}><i data-lucide="${x[2]}"></i><span>${x[0]}</span>${x[1] ? `<b class="money-hidden" role="button" tabindex="0" data-money="${x[1]}" aria-label="Bấm để hiện số tiền"><i data-lucide="eye-off"></i></b>` : '<b>–</b>'}</div>`).join('')}</div>`;
        if (!window.__finOpen) { window.__finOpen = true; const op = e => { const it = e.target.closest('.overview-money[data-fin]'); if (!it || e.target.closest('b[data-money]')) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); openFinList(it.dataset.fin); }; document.addEventListener('click', op); document.addEventListener('keydown', op); }
        if (!window.__moneyToggle) { window.__moneyToggle = true; const tg = e => { const b = e.target.closest('.overview-money > b[data-money]'); if (!b) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); const hide = !b.classList.contains('money-hidden'); b.classList.toggle('money-hidden', hide); b.innerHTML = hide ? '<i data-lucide="eye-off"></i>' : b.dataset.money; b.setAttribute('aria-label', hide ? 'Bấm để hiện số tiền' : 'Bấm để ẩn số tiền'); if (hide) icons(); }; document.addEventListener('click', tg); document.addEventListener('keydown', tg); }
        renderIdle();
        const dates = weekDates(NOW_WEEK), first = dates[0], last = dates[6];
        $('overview-week-label').textContent = pad(first.getDate()) + '/' + pad(first.getMonth() + 1) + ' – ' + pad(last.getDate()) + '/' + pad(last.getMonth() + 1);
        const today = ymd(new Date()), upcoming = (st.nowSessions || (st.week === NOW_WEEK ? st.sessions : [])).filter(s => s.session_date >= today && sessEnd(s) >= new Date() && !['cancel', 'holiday', 'cancel_free', 'done'].includes(s.status)).sort((a, b) => a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time));
        /* gom buổi cùng giờ; buổi gần nhất lên khung đen đầu trang, danh sách bên dưới chỉ còn các buổi sau */
        const gs = []; upcoming.forEach(s => { const g = gs[gs.length - 1]; if (g && g[0].session_date === s.session_date && g[0].start_time === s.start_time) g.push(s); else gs.push([s]); });
        const next = gs.shift(), nx = $('overview-next'); nx.hidden = !next;
        nx.innerHTML = next ? (() => { const d = new Date(next[0].session_date + 'T00:00:00'); return `<div><small>Buổi học gần nhất</small><b>${next[0].session_date === today ? 'Hôm nay' : DAY[(d.getDay() + 6) % 7]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}</b><p>${next.map(x => { const c = st.classes.find(y => y.id === x.class_id); return `<a href="${esc(c && (c.page_url || 'class.html?class=' + encodeURIComponent(c.class_code)) || 'classes.html')}">${esc(c ? c.class_code : 'Lớp')}</a>`; }).join(' · ')}</p></div><time>${t5(next[0].start_time)}</time>`; })() : '';
        $('overview-upcoming').innerHTML = gs.length ? (() => { const LIM = 5; return gs.map((g, gi) => { const hid = gi >= LIM ? ' hidden data-more' : ''; const s = g[0], d = new Date(s.session_date + 'T00:00:00'), href = c => esc(c && (c.page_url || 'class.html?class=' + encodeURIComponent(c.class_code)) || 'classes.html'), cs = g.map(x => st.classes.find(y => y.id === x.class_id)), dt = `<span class="overview-session-date"><b>${pad(d.getDate())}</b><small>${DAY[(d.getDay() + 6) % 7].replace('Thứ ', 'T').replace('Chủ nhật', 'CN')}</small></span>`, tm = `<span class="overview-session-time">${t5(s.start_time)}</span>`; if (g.length === 1) { const c = cs[0]; return `<a class="overview-session"${hid} href="${href(c)}">${dt}<span class="overview-session-info"><b>${esc(c ? c.class_code : 'Lớp')}</b><small>${esc(lessonOf(s) || s.note || 'Buổi học')}</small></span>${tm}</a>`; } return `<div class="overview-session"${hid}>${dt}<span class="overview-session-info"><b>${g.map((x, k) => `<a class="overview-session-link" href="${href(cs[k])}">${esc(cs[k] ? cs[k].class_code : 'Lớp')}</a>`).join(' · ')}</b><small>Buổi học</small></span>${tm}</div>`; }).join('') + (gs.length > LIM ? `<button type="button" class="overview-more" onclick="const o=this.parentNode.querySelectorAll('[data-more]'),h=this.dataset.open!=='1';o.forEach(e=>e.hidden=!h);this.dataset.open=h?'1':'';this.textContent=h?'Thu gọn':'Xem thêm ${gs.length - LIM} buổi'">Xem thêm ${gs.length - LIM} buổi</button>` : ''); })() : `<p class="overview-empty">Không còn buổi ${next ? 'nào khác' : 'học sắp tới'} trong tuần này.</p>`;
        icons();
      }

      /* ---------- Bài học theo tuần ---------- */
      const LIB = GBL_LIB({ $, BASE_MONDAY, NOW_WEEK, classLabel: id => classLabel(id), closeDlgs, esc, icons, natural, openDlg, pad, refresh, render, st, weekDates, ymd });
      const { asgPick, blkFile, blkNoKey, deleteAsg, deleteMat, fillAsgCode, fillAsgSkill, headState, libShift, loadLib, loadMats, openAsg, openBlock, blkTab, blkSame, openMat, previewAsg, registerAsgFile, removeMat, renameAsg, renderAsgDays, renderDays, renderLib, renderMats, saveAsg, saveBlock, saveMat, setView, toMon, updateSuggest, weekDatesFrom, weekKey } = LIB;

      function openDlg(id) { const d = $(id); d.hidden = false; LMS.modal(d, { onClose: () => { d.hidden = true; const f = d._back; d._back = null; if (f) setTimeout(f, 350); } }); }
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
        if (lockedClass(s.class_id)) { LMS.toast(LOCK_MSG); return; }
        const m = document.createElement('div'); m.id = 'qs-menu'; m.className = 'qs-menu'; m.dataset.sid = s.id; m.setAttribute('role', 'menu');
        m.innerHTML = [['planned', 'Chưa dạy'], ['done', 'Hoàn thành'], ['makeup', 'Bù'], ['cancel', 'Hủy'], ['holiday', 'Nghỉ lễ']].concat(s.status === 'cancel_free' ? [['cancel_free', 'Hủy (cũ, không nợ)']] : []).map(([k, t]) => `<button type="button" data-q="${k}" class="${s.status === k ? 'on' : ''}">${t}</button>`).join('') + '<hr><button type="button" data-q="edit">Sửa chi tiết</button><button type="button" data-q="del" class="dl">Xóa buổi</button>';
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
      function openClash(chip, s) {
        const cur = document.getElementById('qs-menu'), same = cur && cur.dataset.sid === String(s.id);
        document.querySelectorAll('.qs-menu.out').forEach(x => x.remove());
        closeQs(); if (same) return;
        if (lockedClass(s.class_id)) { LMS.toast(LOCK_MSG); return; }
        const others = st.clashWith[s.id] || [], busy = (st.busyWith || {})[s.id] || [];
        const m = document.createElement('div'); m.id = 'qs-menu'; m.className = 'qs-menu'; m.dataset.sid = s.id; m.setAttribute('role', 'menu');
        m.innerHTML = `<div style="padding:6px 12px;font-size:13px;max-width:240px">Trùng lịch với ${others.map(o => esc(classLabel(o.class_id)) + ' ' + t5(o.start_time) + '-' + t5(o.end_time)).concat(busy.map(b => b.txt)).join(', ')}</div><hr><button type="button" data-q="keep">Giữ lịch</button><button type="button" data-q="edit">Đổi lịch</button>`;
        document.body.appendChild(m);
        const r = chip.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
        m.style.top = (r.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
        m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
        m.addEventListener('click', e => {
          const b = e.target.closest('[data-q]'); if (!b) return;
          closeQs();
          if (b.dataset.q === 'edit') return openSession(s.id);
          let keep = []; try { keep = JSON.parse(localStorage.getItem('gb.clashKeep') || '[]'); } catch (x) {}
          others.forEach(o => { const k = Math.min(s.id, o.id) + '-' + Math.max(s.id, o.id); if (!keep.includes(k)) keep.push(k); });
          busy.forEach(b => { if (!keep.includes(b.k)) keep.push(b.k); });
          try { localStorage.setItem('gb.clashKeep', JSON.stringify(keep)); } catch (x) {}
          render();
        });
      }
      document.addEventListener('click', e => { if (!e.target.closest('#qs-menu') && !e.target.closest('[data-sid]')) closeQs(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQs(); });
      function openSession(sid, classId, date) {
        { const cid = sid ? (st.sessions.find(x => x.id === Number(sid)) || {}).class_id : classId; if (cid && lockedClass(cid)) { LMS.toast(LOCK_MSG); return; } }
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
        if (lockedClass(classId)) { err.textContent = LOCK_MSG; return; }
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
        const mv = c && (st.monthTotals || {})[c.id] ? st.monthTotals[c.id] : '', wv = c && (st.weekTotals || {})[c.id] ? st.weekTotals[c.id] : '';
        st.dcVals = { month: mv, week: wv }; st.dcBasis = !mv && wv ? 'week' : 'month'; dcBasisUi();
        $('dc-basis').onclick = e => { const b = e.target.closest('button[data-b]'); if (!b || b.dataset.b === st.dcBasis) return; st.dcVals[st.dcBasis] = $('dc-num').value; st.dcBasis = b.dataset.b; dcBasisUi(); };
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
          st.dcVals[st.dcBasis] = $('dc-num').value;
          const tot = st.dcBasis === 'month' ? Math.floor(Number(st.dcVals.month)) : 0, mts = Object.assign({}, st.monthTotals || {});
          if (tot > 0) mts[cid] = tot; else delete mts[cid];
          if (JSON.stringify(mts) !== JSON.stringify(st.monthTotals || {})) res = await st.c.from('app_settings').upsert({ key: 'class_month_sessions', value: mts });
        }
        if (!res.error) {
          const wkn = st.dcBasis === 'week' ? Math.floor(Number(st.dcVals.week)) : 0, wts = Object.assign({}, st.weekTotals || {});
          if (wkn > 0) wts[cid] = wkn; else delete wts[cid];
          if (JSON.stringify(wts) !== JSON.stringify(st.weekTotals || {})) res = await st.c.from('app_settings').upsert({ key: 'class_week_sessions', value: wts });
        }
        st.busy = false;
        if (res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs(); await loadClasses(); await refresh(id ? 'Đã cập nhật lớp.' : 'Đã thêm lớp.');
      }
      function dcBasisUi() {
        const wk = st.dcBasis === 'week', n = $('dc-num');
        $('dc-basis').querySelectorAll('button').forEach(b => { const on = b.dataset.b === st.dcBasis; b.className = on ? 'btn-primary' : 'btn-soft'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        $('dc-num-l').textContent = wk ? 'Số buổi mỗi tuần' : 'Số buổi mỗi tháng';
        n.max = wk ? 7 : 31; n.placeholder = 'Số buổi'; n.value = st.dcVals[st.dcBasis] || '';
      }
      async function deleteClass() {
        const id = Number($('dc-id').value), c = st.classes.find(x => x.id === id); if (!c) return;
        if ((st.counts[id] || 0) > 0) { $('dc-err').textContent = 'Lớp còn học viên đang học. Chuyển lớp sang Lưu trữ thay vì xóa.'; return; }
        /* Xóa lớp sẽ xóa theo buổi học và điểm danh (kể cả của học viên đã chuyển lớp). Lớp đã có điểm danh thì chỉ cho Lưu trữ. */
        const ss = await st.c.from('sessions').select('id').eq('class_id', id);
        if (ss.error) { $('dc-err').textContent = LMS.friendlyError(ss.error); return; }
        const sids = (ss.data || []).map(x => x.id);
        if (sids.length) {
          const at = await st.c.from('attendance').select('session_id', { count: 'exact', head: true }).in('session_id', sids);
          if (at.error) { $('dc-err').textContent = LMS.friendlyError(at.error); return; }
          if (at.count > 0) { $('dc-err').textContent = 'Lớp đã có ' + at.count + ' lượt điểm danh. Xóa lớp sẽ mất luôn lịch sử điểm danh của học viên, kể cả em đã chuyển lớp. Chuyển lớp sang Lưu trữ thay vì xóa.'; return; }
        }
        if (!(await LMS.confirm('Xóa lớp "' + c.class_code + '" và mọi buổi học, điểm danh?', { ok: 'Xóa', danger: true }))) return;
        const res = await st.c.from('classes').delete().eq('id', id);
        if (res.error) { $('dc-err').textContent = res.error.code === '23503' ? 'Lớp đã có bài tập hoặc bài nộp nên không xóa được. Chuyển sang Lưu trữ.' : LMS.friendlyError(res.error); return; }
        closeDlgs(); await loadClasses(); await refresh('Đã xóa lớp.');
      }

      function openSessionAt(date, min) {
        const cl = visibleClasses().filter(c => classState(c) === 'active'); if (!cl.length) return;
        openSession(null, cl[0].id, date);
        const pk = $('ds-pick'); pk.innerHTML = cl.map(c => `<option value="${c.id}">${esc(c.class_code)}</option>`).join(''); pk.hidden = false; $('ds-info').hidden = true;
        const m0 = Math.max(0, Math.min(23 * 60, Math.round(min / 30) * 30));
        setTimes(m0); $('ds-class').value = cl[0].id; showFree();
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
          if (di < 0 || have.has(key) || s.status === 'cancel' || lockedClass(s.class_id)) return;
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
          const as = e.target.closest('[data-addsess]'); if (as) { const cid = Number(as.dataset.addsess), ks = weekDates(st.week).map(ymd), last = st.sessions.filter(x => x.class_id === cid).map(x => x.session_date).sort().pop(), i = last ? ks.indexOf(last) : -1; return openSession(null, cid, ks[Math.min(i + 1, 6)]); }
        const ec = e.target.closest('[data-edit-class]'); if (ec) return openClass(ec.dataset.editClass);
          const rb = e.target.closest('[data-roster]'); if (rb) return openRoster(rb.dataset.roster);
          const ch = e.target.closest('[data-sid]'); if (ch) { const ss = st.sessions.find(x => x.id === Number(ch.dataset.sid)); if (ss && st.clash && st.clash.has(ss.id)) return openClash(ch, ss); if (ss && ss.session_date <= ymd(new Date())) return openQs(ch, ss); return openSession(ch.dataset.sid); }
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
        $('ds-start').addEventListener('change', () => { const m = toMin($('ds-start').value); if (m != null) setTimes(m); });
        $('ds-free').addEventListener('click', e => {
          const b = e.target.closest('[data-free]'); if (!b) return;
          const [a, z] = b.dataset.free.split(' - ').map(toMin);
          setTimes(a, endFor(a, z));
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
        $('view-lib').addEventListener('click', e => { const mb = e.target.closest('[data-mt-blk]'); if (mb) { const x = (st.mtMap || {})[mb.dataset.mtBlk]; if (!x) return; $('dmt-title').textContent = x.title + ' · Các lớp được giao'; $('dmt-lines').innerHTML = x.lines || '<div class="text-sm text-slate-500">Chưa giao lớp nào.</div>'; $('dmt-acts').innerHTML = `<button type="button" class="icon-btn is-tx" data-blk="${esc(x.blk)}" aria-label="Sửa và giao bài" title="Sửa và giao bài">Sửa</button>`; openDlg('dlg-mt'); icons(); return; } const bk = e.target.closest('[data-blk]'); if (bk) return openBlock(bk.dataset.blk); const mi = e.target.closest('.mat-item'); if (mi && !e.target.closest('a,button,input,label')) { const ib = mi.querySelector('[data-blk]'); if (ib) return openBlock(ib.dataset.blk); } const gv = e.target.closest('[data-give-scan]'); if (gv) { const gp = gv.dataset.giveScan; $('da-path').value = gp; $('da-reg-msg').style.color = '#475569'; $('da-reg-msg').textContent = 'Bài này chưa có đáp án: chọn file có khối key (bản trong thư mục Practice Test) để lưu đáp án rồi giao lớp.'; $('da-file').click(); openAsg(''); return; } const d = e.target.closest('[data-del-mat]'); if (d) return removeMat(d.dataset.delMat); const b = e.target.closest('[data-edit-mat]'); if (b) return openMat(b.dataset.editMat); const a = e.target.closest('[data-edit-asg]'); if (a) return openAsg(a.dataset.editAsg); const pv = e.target.closest('[data-prev-asg]'); if (pv) return previewAsg(pv.dataset.prevAsg); const rn = e.target.closest('[data-rename-asg]'); if (rn) return renameAsg(rn.dataset.renameAsg); const sc = e.target.closest('[data-add-scan]'); if (sc) { const it = st.scanAll.find(x => x.path === sc.dataset.addScan); if (it) return openMat(null, it); } const pt = e.target.closest('[data-ptab]'); if (pt) { st.libProg = pt.dataset.ptab; renderLib(); } });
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
        $('da-tabs').addEventListener('click', e => { const b = e.target.closest('[data-blk-tab]'); if (b) return blkTab(b.dataset.blkTab); if (e.target.closest('[data-blk-same]')) blkSame(); });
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
          const ids = new Set(LIB.quick[Number(b.dataset.q)].ids);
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
          else { const ids = new Set(LIB.quick[Number(b.dataset.q)].ids); boxes.forEach(x => { if (ids.has(Number(x.value))) x.checked = true; }); }
          updateSuggest(); renderDays();
        });
        $('dm-classes').addEventListener('change', () => renderDays());
        ['input', 'change'].forEach(t => $('dlg-mat').addEventListener(t, e => { if (e.target.id !== 'dm-url') updateSuggest(); }));
        $('dm-suggest').addEventListener('click', async e => {
          const b = e.target.closest('[data-sug]'); if (!b || !LIB.sugUrl) return;
          if (b.dataset.sug === 'use') { $('dm-url').value = LIB.sugUrl; return; }
          try { await navigator.clipboard.writeText(LIB.sugUrl); LMS.toast('Đã chép đường dẫn.'); }
          catch (_) { $('dm-url').value = LIB.sugUrl; LMS.toast('Đã điền vào ô Link.'); }
        });
        document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeDlgs));
        document.querySelectorAll('.dlg').forEach(d => d.addEventListener('click', e => { if (e.target === d) { document.querySelectorAll('.dlg').forEach(x => { x._back = null; }); closeDlgs(); } }));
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
          const list = (r.data || []).filter(s => sessStart(s) <= now && classState(st.classes.find(c => c.id === s.class_id) || {}) === 'active');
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
        d.innerHTML = `<div class="card sw-dlg" role="dialog" aria-modal="true"><h2>${esc(classLabel(s.class_id))}</h2><p class="sw-when">${swDow(s)}, ${swDm(s)} · ${t5(s.start_time)} đến ${t5(s.end_time)}</p><p class="sw-sub">${full ? 'Tình trạng buổi học' : 'Điểm danh đầu buổi'}</p>`
          + ('<div class="sw-seg" id="sw-st">' + [['planned', 'Chưa', 'Chưa cập nhật', '<circle cx="12" cy="12" r="8" stroke-dasharray="3 4"/>'], ['done', 'Xong', 'Hoàn thành', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'], ['makeup', 'Bù', 'Bù', '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>'], ['cancel', 'Hủy', 'Hủy (còn nợ buổi)', '<path d="M6 6l12 12M18 6L6 18"/>']].concat(s.status === 'cancel_free' ? [['cancel_free', 'Hủy cũ', 'Hủy (cũ, không nợ)', '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>']] : []).map(a => '<button type="button" data-v="' + a[0] + '" aria-label="' + a[2] + '"' + (a[0] === 'planned' && full ? ' class="on-none"' : '') + '><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + a[3] + '</svg><span>' + a[1] + '</span></button>').join('') + '</div>')
          + '<div id="sw-att"><p class="sw-sub">Đang tải học viên…</p></div><p class="sw-err" id="sw-err" role="alert"></p><div class="sw-foot"><button type="button" id="sw-detail" aria-label="Cập nhật chi tiết"><span>Chi tiết</span></button><button type="button" id="sw-later">Để sau</button><button type="button" id="sw-save" class="sw-primary">Lưu</button></div></div>';
        document.body.appendChild(d); LMS.modal(d, { onClose: () => d.remove() });
        d.addEventListener('click', e => { if (e.target === d) closeSw(); });
        d.querySelector('#sw-later').onclick = closeSw;
        d.querySelector('#sw-detail').onclick = () => { closeSw(); openSession(s.id, s.class_id, s.session_date); };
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
        const AC = { none: 'on-none', present: 'on-ok', late: 'on-yel', absent: 'on-no', excused: 'on-late' }, AT = { none: 'Chưa điểm danh', present: 'Có mặt', late: 'Trễ', absent: 'Vắng không phép', excused: 'Vắng có phép' }, AS = { none: 'Chưa', present: 'Có mặt', late: 'Trễ', excused: 'Có phép', absent: 'Ko phép' };
        const ic = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
        const AI = { none: ic('<circle cx="12" cy="12" r="8" stroke-dasharray="3 4"/>'), present: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), late: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>'), excused: ic('<path d="M8 19V5h5a4 4 0 0 1 0 8H8"/>'), absent: ic('<path d="M6 6l12 12M18 6L6 18"/>') };
        box.innerHTML = stu.length
          ? '<p class="sw-sub">Điểm danh</p>' + stu.map(u => `<div class="sw-row"><span>${esc(u.student_name)}</span><div class="sw-chips" data-stu="${u.id}">${['none', 'present', 'late', 'excused', 'absent'].map(k => `<button type="button" data-v="${k}" class="${val[u.id] === k ? AC[k] : ''}" aria-label="${AT[k]}: ${esc(u.student_name)}">${AI[k]}<span>${AS[k]}</span></button>`).join('')}</div></div>`).join('')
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
          const results = await Promise.allSettled([loadClasses(), loadBlocked(), loadMeet(), loadOverviewFinance(), loadWeek(), loadMats(), loadIdle()]);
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
