/* Học liệu của trang Tổng quan (tách từ index.js). Nạp trước index.js; index.js gọi GBL_LIB(ctx) và nhận lại các hàm để nối sự kiện.
   ctx chứa những thứ dùng chung từ index.js; quick và sugUrl là biến bị gán lại nên trả qua getter. */
/* Từ 12/2026 file mới xếp theo bộ đề, không theo tuần: ielts/de10, toeic/de11, ac12/tn15, ac12/dgnl15, gs08/u05. Không khớp mẫu thì về thư mục tuần như cũ. */
function setDir(f) {
  const t = String(f || '').toLowerCase(), p2 = n => String(+n).padStart(2, '0'); let m;
  if ((m = /^ielts0*(\d+)-/.exec(t))) return 'ielts/de' + p2(m[1]);
  if ((m = /^ac12-(tn|dgnl)-0*(\d+)/.exec(t))) return 'ac12/' + m[1] + p2(m[2]);
  if ((m = /^toeic(?:-hk1-)?0*(\d+)/.exec(t))) return 'toeic/de' + p2(m[1]);
  if ((m = /^(?:gs|ac)0*(6|7|8|9|10|11|12)\D*u(?:nit)?0*(\d+)/.exec(t))) return 'gs' + p2(m[1]) + '/u' + p2(m[2]);
  if ((m = /^(?:gt|topic)[\s_-]*0*(\d+)/.exec(t))) return 'gt/topic' + p2(m[1]);
  return '';
}
/* file ac12-tn-10 đến 15, ac12-dgnl-10 đến 15 nay là Đề 05 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
const deNo = n => String(+n >= 10 && +n <= 15 ? n - 5 : +n).padStart(2, '0');
const deIe = n => String(+n >= 4 && +n <= 13 ? n - 3 : +n).padStart(2, '0'); /* file ielts04 đến ielts13 nay là Đề 01 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
window.GBL_LIB = function (ctx) {
      'use strict';
      const { $, BASE_MONDAY, NOW_WEEK, classLabel, closeDlgs, esc, icons, natural, openDlg, pad, refresh, render, st, weekDates, ymd } = ctx;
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
        else if (v === 'overview') { render(); if (st.week !== NOW_WEEK) { st.week = NOW_WEEK; st.selDay = (new Date().getDay() + 6) % 7; await refresh(); } } /* Tổng quan không có thanh tuần, luôn là tuần hiện tại */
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
            const m = t.type === 'blob' && /^(ielts|toeic|gs|gt|ac\d{2})\/(?:w(\d{1,2})|(?:first|second)-sem-revision)\/([^\/]+)\.html$/i.exec(t.path);
            if (m) out.push({ scan: true, kind: 'lesson', skill: '', path: t.path.toLowerCase(), url: SCAN_BASE + t.path.split('/').map(encodeURIComponent).join('/'), prog: SCAN_DIR[m[1].toLowerCase()] || (m[1].toLowerCase() === 'ac12' ? 'ac12' : 'gs'), week_start: m[2] ? ymd(weekDates(Number(m[2]))[0]) : '', class_ids: [], title: m[3].replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()) });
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
                  <button type="button" class="icon-btn is-tx" data-rename-asg="${esc(m.code)}" aria-label="Sửa tên">Sửa</button>
                  <button type="button" class="icon-btn" data-edit-asg="${esc(m.code)}" aria-label="Giao lại bài"><i data-lucide="send" class="w-4 h-4"></i></button></div>`;
              }
              return `<div class="mat-item"><div class="min-w-0 flex-1">
                <a class="mat-title" href="${isHttp(m.url) ? esc(m.url) : '#'}">${esc(m.title)}</a>
                <div class="text-xs text-slate-500 mt-1">${kindText(m)} · ${targetsText(m)}</div></div>
                <button type="button" class="icon-btn is-tx" data-edit-mat="${m.id}" aria-label="Sửa mục">Sửa</button>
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
            ? `${m.page ? `<button type="button" class="icon-btn" data-prev-asg="${esc(m.code)}" aria-label="Xem thử bài làm"><i data-lucide="eye" class="w-4 h-4"></i></button>` : ''}<button type="button" class="icon-btn is-tx" data-rename-asg="${esc(m.code)}" aria-label="Sửa bài" title="Sửa bài và giao lớp">Sửa</button>`
            : `${isHttp(m.url) ? `<a class="icon-btn" href="${esc(m.url)}" target="_blank" rel="noopener" aria-label="Mở link"><i data-lucide="external-link" class="w-4 h-4"></i></a>` : ''}<button type="button" class="icon-btn is-tx" data-edit-mat="${m.id}" aria-label="Sửa mục">Sửa</button><button type="button" class="icon-btn" data-del-mat="${m.id}" aria-label="Xóa mục" style="color:#be123c"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`;
          const ckey = k + '|m|' + (m.asg ? m.code : m.id);
          (st.mtMap = st.mtMap || {})[ckey] = { title: m.title, lines, acts, hw };
          return `<div class="mt-class mt-item"><button type="button" class="mt-row" data-mt-key="${ckey}"><span class="mt-name">${esc(m.title)}</span><span class="tag bg-slate-100 text-slate-600 mt-count"><i data-lucide="users" class="mt-ic"></i>${ids.length} lớp</span></button></div>`;
        };
        const regKey = m => { row(m); return k + '|m|' + (m.asg ? m.code : m.id); };
        const stemOf = m => { let u = m.asg ? (m.page || '') : (m.url || ''); u = String(u).split('?')[0].split('/').pop().replace(/\.html?$/i, '').toLowerCase().replace(/-(lesson|inclass|in-class|present|homework|practice|mock)$/, ''); return u || String(m.title).toLowerCase(); };
        /* Tên gọn trong bảng Học liệu: "Kỹ năng + số", không ghi chương trình/tuần/năm. IELTS: Reading 08. TOEIC: Reading T13. AC12: TN THPT T13, ĐGNL T13. GS: Grammar 01 · Unit 05 */
        const wkOf = m => { const x = /\/w(\d+)\//i.exec(String((m && (m.page || m.url || m.path)) || '')); return x ? Number(x[1]) : (m && m.week_start ? weekNoOf(toMon(m.week_start)) : 0); };
        const dispName = (t, g, m) => {
          let q = /^ielts(\d+)-(reading|listening|writing|speaking)$/.exec(g); if (q) return q[2][0].toUpperCase() + q[2].slice(1) + ' ' + deIe(q[1]);
          q = /^ac12-(tn|dgnl)-(\d+)$/.exec(g); if (q) return (q[1] === 'tn' ? 'TN THPT' : 'ĐGNL') + ' ' + deNo(q[2]);
          if (/^toeic\d+$/.test(g)) { const k = /listening|reading/i.exec(t); const w = wkOf(m); if (k && w) return k[0][0].toUpperCase() + k[0].slice(1).toLowerCase() + ' T' + w; }
          q = /^gs\d+-w\d+-unit(\d+)-grammar$/.exec(g); if (q) { const n = /ngữ pháp\s*(\d+)/i.exec(t); return 'Grammar ' + (n ? n[1] + ' · ' : '· ') + 'Unit ' + q[1]; }
          return baseName(t);
        };
        const rankOf = (g, t) => { let q = /^ielts\d+-(reading|listening|writing|speaking)$/.exec(g); if (q) return ['reading', 'listening', 'writing', 'speaking'].indexOf(q[1]); if (/^toeic\d+$/.test(g)) return 100 + (/listening/i.test(t) ? 0 : 1); q = /^ac12-(tn|dgnl)-/.exec(g); if (q) return 200 + (q[1] === 'tn' ? 0 : 1); return 300; };
        const baseName = t => String(t).replace(/\s*·\s*(Mock test|Practice test|Lesson)\s*$/i, '').replace(/^(IE|TO|AC12|GT|GS\d+)\s*·\s*/, '').replace(/\s*\((lesson|in[- ]?class|homework)\)\s*$/i, '').replace(/\s+(lesson|practice|mock test)\s*$/i, '');
        const typeOf = m => m.kind === 'homework' ? 'hw' : m.kind === 'slide' ? 'sl' : 'ls';
        const grp = {}, order = [];
        given.forEach(m => { const g = stemOf(m); if (!grp[g]) { grp[g] = []; order.push(g); } grp[g].push(m); });
        const hwOf = g => grp[g].find(m => m.kind === 'homework') || grp[g][0];
        const progRank = g => { let r = 9e3; grp[g].forEach(m => (m.class_ids || []).forEach(id => { const c = String(codeOf(id) || '').toUpperCase(), n = Number((/^(?:AC|GS)(\d+)/.exec(c) || [])[1]) || 0; r = Math.min(r, /^IE/.test(c) ? 0 : /^TO/.test(c) ? 1e3 : /^AC12/.test(c) ? 2e3 : /^(AC|GS)\d/.test(c) ? 3e3 + n * 10 : /^GT/.test(c) ? 4e3 : 8e3); })); return r; };
        order.sort((a, b) => progRank(a) - progRank(b) || rankOf(a, hwOf(a).title) - rankOf(b, hwOf(b).title) || natural(dispName(hwOf(a).title, a, hwOf(a)), dispName(hwOf(b).title, b, hwOf(b))));
        const out = order.length ? '<div class="mt-tbl"><div class="mt-th"><span>Tên</span><span>Chương trình</span><span>Lesson &amp; Practice</span><span>Homework</span><span>In-class</span></div>' + order.map(g => {
          const L = grp[g], nm = L.find(m => m.kind === 'homework') || L[0], cls = new Set(); L.forEach(m => (m.class_ids || []).forEach(c => cls.add(c)));
          const progTxt = ids => { const r = [...new Set(ids.map(id => { const c = String(codeOf(id) || '').toUpperCase(); return /^AC12/.test(c) ? 'AC12' : /^IE/.test(c) ? 'IELTS' : /^TO/.test(c) ? 'TOEIC' : /^GT/.test(c) ? 'GT' : /^(AC|GS)\d/.test(c) ? 'GS' + String(Number(c.replace(/^\D+(\d+).*$/, '$1'))).padStart(2, '0') : /^(AC|GS)/.test(c) ? 'GS' : ''; }).filter(Boolean))]; return r.length ? r.join(', ') : '—'; };
          const bkey = k + '|b|' + g, TL = { ls: 'Lesson & Practice', hw: 'Homework', sl: 'In-class' };
          L.forEach(m => regKey(m));
          const infoOf = (m, id) => { const ds = m.asg ? ((m.dates && m.dates[id]) || []) : matDates(m); if (m.kind === 'homework') { const d = dmy((m.dues && m.dues[id]) || m.due_at); return (ds.length ? ds.map(dayName).join(', ') + ' · ' : '') + (d ? 'Hạn ' + d : 'Chưa đặt hạn'); } return ds.length ? ds.map(dayName).join(', ') : 'Cả tuần'; };
          const cellOf = (t, id) => { const m = L.find(x => typeOf(x) === t && (x.class_ids || []).includes(id)); return `<span>${m ? esc(infoOf(m, id)) : '—'}</span>`; };
          st.mtMap[bkey] = { title: dispName(nm.title, g, nm), blk: g, lines: '<div class="mt-m mt-mh"><span>Lớp</span><span>Lesson &amp; Practice</span><span>Homework</span><span>In-class</span></div>' + [...cls].sort((x, y) => natural(codeOf(x), codeOf(y))).map(id => `<div class="mt-m"><b>${esc(codeOf(id))}</b>${cellOf('ls', id)}${cellOf('hw', id)}${cellOf('sl', id)}</div>`).join('') };
          const cell = (t, lab) => { const xs = L.filter(m => typeOf(m) === t); return `<span class="mt-td" data-l="${lab}">${xs.length ? xs.map(m => m.asg ? `<button type="button" class="mt-link" data-prev-asg="${esc(m.code)}">Link</button>` : (isHttp(m.url) ? `<a class="mt-link" href="${esc(m.url)}" target="_blank" rel="noopener">Link</a>` : '—')).join(' ') : '—'}</span>`; };
          return `<div class="mt-tr"><span class="mt-td mt-tn"><button type="button" class="mt-tnb" data-mt-blk="${esc(bkey)}">${esc(dispName(nm.title, g, nm))}</button></span><span class="mt-td" data-l="Chương trình">${esc(progTxt([...cls]))}</span>${cell('ls', 'Lesson & Practice')}${cell('hw', 'Homework')}${cell('sl', 'In-class')}</div>`;
        }).join('') + '</div>' : '';
        const og = {}, oord = []; orphan.filter(m => m.scan).forEach(m => { const g = stemOf(m); if (!og[g]) { og[g] = []; oord.push(g); } og[g].push(m); });
        const sufT = p => /-(inclass|in-class|present)\.html?$/i.test(p) ? 'Slide' : /-(lesson|practice)\.html?$/i.test(p) ? 'Bài học' : 'Bài tập';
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
          <button type="button" class="icon-btn is-tx" data-edit-mat="${m.id}" aria-label="Sửa mục">Sửa</button>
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
        return { url: SCAN_BASE + (setDir(file) || prog + '/w' + pad(weekNoOf($('dm-week').value))) + '/' + file };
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
      /* Hạn nộp mặc định: 23:59 thứ 6 của tuần giao */
      const defDue = wk => { if (!wk) return ''; const d = new Date(String(wk).slice(0, 10) + 'T00:00'); if (isNaN(d)) return ''; d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 4); d.setHours(23, 59, 0, 0); return toLocalInput(d); };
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
        /* Tên mặc định IELTS: IELTS08-Reading-Practice thành "Reading Practice 08", IELTS08-Writing-Mock thành "Writing Mock Test 08". Thẻ assignment-title nếu có thì được ưu tiên */
        const dm2 = /^IELTS(\d+)-(Reading|Listening|Writing|Speaking)-(Mock|Practice)$/i.exec(code);
        const codeName = dm2 ? dm2[2][0].toUpperCase() + dm2[2].slice(1).toLowerCase() + ' ' + (/^mock$/i.test(dm2[3]) ? 'Mock Test' : 'Practice') + ' ' + deIe(dm2[1]) : '';
        const name = String((titleMeta && titleMeta[1]) || codeName || D.title || code).trim();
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
        else if (D.mode !== 'teaching' && !D.split && P.length && P.some(pp => pp.nop) && P.every(pp => pp.range)) {
          const qids = [];
          P.forEach(pp => { for (let n = pp.range[0]; n <= pp.range[1]; n++) { qids.push('q' + n); questions.push({ id: 'q' + n, text: 'Question ' + n, type: fillNums.has(n) ? 'fill' : 'mcq' }); } });
          parts.push({ id: 1, name: 'Cả bài', qids });
        }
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
        const kind = (D.mode === 'teaching' || D.mode === 'practice') ? 'lesson' : 'homework';
        if (opt.expect && kind !== opt.expect) return fail('File này là ' + (kind === 'lesson' ? 'bài học' : 'bài tập') + ', không đúng ô ' + (opt.expect === 'lesson' ? 'Bài học' : 'Bài tập') + '. Chọn lại file.');
        const tn = code + ' ' + name, skill = kind === 'homework' ? (D.skill || (/thpt/i.test(tn) ? 'thpt' : /đgnl|dgnl|vact/i.test(tn) ? 'dgnl' : isListen ? 'listening' : /reading/i.test(tn) ? 'reading' : /writing/i.test(tn) ? 'writing' : null)) : null;
        const program = D.program || (/^ielts/i.test(code) ? 'ielts' : /^toeic/i.test(code) ? 'toeic' : (/^ac12/i.test(code) || /thpt|đgnl|dgnl|vact/i.test(tn)) ? 'ac12' : null);
        const folder = program || 'gt', wk = weekNoOf(curMon());
        const page_path = (opt.path || $('da-path').value || '').trim().replace(/^\/+/, '') || (setDir(file.name) || folder + '/w' + String(wk).padStart(2, '0') + '/' + file.name);
        /* Khuôn tên chung (12/2026): "Chương trình · Nội dung · Loại", tự tạo từ đường dẫn file; file lạ thì giữ tên cũ */
        const stdName = (() => {
          const f = page_path.split('/').pop().toLowerCase().replace(/\.html?$/, ''), tm = /-(mock|practice|lesson)$/.exec(f), stem = tm ? f.slice(0, -tm[0].length) : f;
          const typ = tm ? { mock: 'Mock test', practice: 'Practice test', lesson: 'Lesson' }[tm[1]] : '', de = n => 'Đề ' + String(n || 1).padStart(2, '0');
          let q, a = null;
          if ((q = /^ielts(\d+)-(reading|listening|writing|speaking)$/.exec(stem))) a = ['IE', q[2][0].toUpperCase() + q[2].slice(1) + ' ' + deIe(q[1])];
          else if ((q = /^toeic-hk(\d)-\d+(?:-(\d+))?$/.exec(stem))) a = ['TO', 'Ôn tập HK' + q[1] + ' ' + de(q[2])];
          else if ((q = /^ac12-(tn|dgnl)-(\d+)$/.exec(stem))) a = ['AC12', (q[1] === 'tn' ? 'TN THPT ' : 'ĐGNL ') + deNo(q[2])];
          else if ((q = /^ac12-ck(\d)-\d+(?:-(\d+))?$/.exec(stem))) a = ['AC12', 'Ôn tập HK' + q[1] + ' ' + de(q[2])];
          else if ((q = /^(?:gs|ac)(\d{2})-hk(\d)-revision(?:-(\d+))?$/.exec(stem))) a = ['GS' + Number(q[1]), 'Đề cương HK' + q[2] + ' ' + String(q[3] || 1).padStart(2, '0')];
          else if ((q = /^(?:gs|ac)(\d{2})-hk(\d)-\d+(?:-(\d+))?$/.exec(stem))) a = ['GS' + Number(q[1]), 'Ôn tập HK' + q[2] + ' ' + de(q[3])];
          return a ? a.concat(typ ? [typ] : []).join(' · ') : null;
        })();
        const row = { assignment_code: code, assignment_name: stdName || name, kind, skill, program, page_path, questions, parts: parts.length ? parts : null, is_active: true };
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
        st.blk = null; $('dlg-asg').classList.remove('blk-mode', 'blk-nodue'); $('da-title').textContent = 'Giao bài cho nhiều lớp';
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

      const blkStem = m => { let u = m.asg ? (m.page || '') : (m.url || ''); u = String(u).split('?')[0].split('/').pop().replace(/\.html?$/i, '').toLowerCase().replace(/-(lesson|inclass|in-class|present|homework|practice|mock)$/, ''); return u || String(m.title).toLowerCase(); };
      const blkSuffix = p => /-(inclass|in-class|present)\.html?$/i.test(p) ? 'sl' : /-(lesson|practice)\.html?$/i.test(p) ? 'ls' : 'hw';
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
        const first = slots.hw || slots.ls || slots.sl;
        const baseT = String(first.title).replace(/\s*·\s*(Mock test|Practice test|Lesson)\s*$/i, '').replace(/\s*\((lesson|in[- ]?class|homework)\)\s*$/i, '').replace(/\s+(lesson|practice|mock test)\s*$/i, '').replace(/\s+(practice|mock test)\s+(\d+)\s*$/i, ' $2');
        const src = t => { const m = slots[t].m; if (m.asg) return { ids: m.class_ids || [], week: toMon(m.week_start), dates: (m.dates && Object.values(m.dates)[0]) || [], due: (m.dues && Object.values(m.dues)[0]) || m.due_at || null }; return { ids: m.class_ids || [], week: toMon(m.week_start), dates: t === 'sl' ? matDates(m) : [], due: null }; };
        const fb = list.map(src).find(x => x.ids.length), state = {}, allIds = new Set();
        list.forEach(t => { const o = src(t), u = o.ids.length ? o : (fb || o); o.ids.forEach(c => allIds.add(c)); state[t] = { have: new Set(o.ids), ids: new Set(u.ids), dates: new Set(u.dates), week: u.week || weekKey(), due: t === 'hw' ? (toLocalInput(u.due) || defDue(u.week || weekKey())) : '' }; });
        st.blk = { stem, slots, name: baseT, state, cur: ['ls', 'hw', 'sl'].find(t => slots[t]) }; $('da-blk-name').value = baseT;
        $('dlg-asg').classList.add('blk-mode'); $('da-err').textContent = ''; $('da-title').textContent = 'Giao theo khối · ' + baseT;
        const cls = matClasses();
        $('da-classes').innerHTML = cls.map(c => `<label class="pickrow"><input type="checkbox" value="${esc(c.class_code)}" data-id="${c.id}"><span>${esc(c.class_code)}</span></label>`).join('');
        quick = quickGroups(); $('da-quick').innerHTML = quickHtml();
        st.asgHave = allIds;
        renderBlkList(); openDlg('dlg-asg'); blkShow(st.blk.cur);
        ['ls', 'hw'].forEach(t => blkAuto(t));
      }
      function blkTabs() {
        const B = st.blk; if (!B) return;
        $('da-tabs').innerHTML = ['ls', 'hw', 'sl'].filter(t => B.slots[t]).map(t => `<button type="button" class="blk-tab${t === B.cur ? ' is-on' : ''}" data-blk-tab="${t}">${BLK_L[t]}</button>`).join('') + (Object.keys(B.slots).length > 1 ? '<button type="button" class="blk-same" data-blk-same>Dùng lớp, tuần, ngày này cho mọi loại</button>' : '');
      }
      function blkKeep() {
        const B = st.blk; if (!B || !B.cur) return; const S = B.state[B.cur];
        S.ids = new Set([...document.querySelectorAll('#da-classes input:checked')].map(i => Number(i.dataset.id)));
        S.dates = new Set(st.daDates || []); S.week = $('da-week').value || ''; S.due = $('da-due').value;
      }
      function blkShow(t) {
        const B = st.blk, S = B.state[t]; B.cur = t;
        document.querySelectorAll('#da-classes input').forEach(x => { x.checked = S.ids.has(Number(x.dataset.id)); });
        $('da-week').value = S.week; $('da-due').value = S.due; st.daDates = new Set(S.dates);
        $('dlg-asg').classList.toggle('blk-nodue', t !== 'hw');
        blkTabs(); renderAsgDays();
      }
      function blkTab(t) { if (!st.blk || !st.blk.slots[t] || st.blk.cur === t) return; blkKeep(); blkShow(t); }
      function blkSame() {
        const B = st.blk; if (!B) return; blkKeep(); const S = B.state[B.cur];
        Object.keys(B.slots).forEach(t => { if (t === B.cur) return; B.state[t].ids = new Set(S.ids); B.state[t].dates = new Set(S.dates); B.state[t].week = S.week; });
        $('da-err').textContent = '';
      }
      function renderBlkList() {
        const B = st.blk; if (!B) return;
        $('da-blk-list').innerHTML = ['ls', 'hw', 'sl'].map(t => {
          const o = B.slots[t]; let h;
          if (!o) h = '<span class="text-slate-400">Không có file</span>';
          else if (t === 'sl') h = '<span class="text-emerald-700">Sẵn sàng (không cần key)</span>';
          else if (o.code) h = '<span class="text-emerald-700">' + (o.noKey ? 'Đã đăng ký (không cần key)' : 'Đã đăng ký') + ' · ' + esc(o.code) + '</span><div style="margin-top:6px"><span class="text-xs text-slate-500">Cập nhật đáp án: chọn lại file có key</span><input type="file" accept=".html,text/html" data-blk-file="' + t + '" class="field" style="margin-top:4px"><div class="text-xs" id="blk-msg-' + t + '"></div></div>';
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
      /* Bài chưa đăng ký: tự tải file từ GitHub, nếu có khối key (hoặc là bài Writing, không cần key) thì đăng ký luôn. Không được thì để nguyên ô chọn file */
      async function blkAuto(t) {
        const o = st.blk && st.blk.slots[t]; if (!o || o.code || !o.url || o.auto) return; o.auto = true;
        try {
          const r = await fetch(o.url, { cache: 'no-store' }); if (!r.ok) return;
          const txt = await r.text(), hasKey = /<script[^>]*id=["']gb-key["']/.test(txt);
          /* Writing mặc định không cần key: tự đăng ký không key */
          if (!hasKey && !/-writing/i.test(String(o.path || o.url || ''))) return;
          const nm = String(o.path || '').split('/').pop() || 'bai.html';
          await blkFile(t, new File([txt], nm, { type: 'text/html' }), !hasKey);
        } catch (e) { /* giữ ô chọn file thủ công */ }
      }
      async function blkNoKey(t) {
        const o = st.blk && st.blk.slots[t], m = $('blk-msg-' + t); if (!o) return;
        try {
          const r = await fetch(o.url, { cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status);
          const txt = await r.text(), nm = String(o.path || '').split('/').pop() || 'bai.html';
          await blkFile(t, new File([txt], nm, { type: 'text/html' }), true);
        } catch (e) { if (m) { m.style.color = '#be123c'; m.textContent = 'Không tải được file từ GitHub (đã đẩy lên chưa?). Hoặc chọn file từ máy ở ô trên.'; } }
      }
      /* Mỗi lớp chỉ lưu những ngày trùng với buổi học thật của lớp đó (không có buổi nào thì để rỗng = cả tuần) */
      async function saveClassDates(assignmentId, ids, dts) {
        const per = {}; ids.forEach(id => { per[id] = []; });
        if (dts.length && ids.length) {
          const r = await st.c.from('sessions').select('class_id,session_date').in('class_id', ids).in('session_date', dts);
          if (r.error) return r;
          (r.data || []).forEach(x => { const a = per[x.class_id]; if (a && !a.includes(x.session_date)) a.push(x.session_date); });
        }
        for (const id of ids) {
          const u = await st.c.from('assignment_classes').update({ session_dates: per[id].sort() }).eq('assignment_id', assignmentId).eq('class_id', id);
          if (u.error) return u;
        }
        return {};
      }
      /* Tên theo loại bài: có số cuối thì chèn loại trước số (Reading 08 thành Reading Practice 08), không có số thì thêm cuối */
      const typed = (base, word) => { const m = /^(.*?)\s+(\d+)$/.exec(base); return m ? m[1] + ' ' + word + ' ' + m[2] : base + ' ' + word; };
      async function saveBlock() {
        const B = st.blk, err = $('da-err'); if (!B) return;
        blkKeep();
        const types = ['ls', 'hw', 'sl'].filter(t => B.slots[t]);
        const codeOf = id => { const i = document.querySelector('#da-classes input[data-id="' + id + '"]'); return i ? i.value : null; };
        const dropOf = t => [...B.state[t].have].filter(id => !B.state[t].ids.has(id) && !/^00\./.test(classLabel(id)));
        const newName = ($('da-blk-name').value || '').trim(); let renamed = false;
        if (newName && newName !== B.name) {
          st.busy = true; err.textContent = '';
          try {
            for (const t of ['ls', 'hw']) {
              const o = B.slots[t]; if (!o || !o.code) continue;
              const pth = String(o.path || ''), nm = t === 'ls' ? typed(newName, /-practice\.html?$/i.test(pth) ? 'Practice' : 'Lesson') : (/-mock\.html?$/i.test(pth) ? typed(newName, 'Mock Test') : newName);
              const rn = await st.c.from('assignments').update({ assignment_name: nm }).eq('assignment_code', o.code);
              if (rn.error) throw rn.error;
              o.title = nm;
            }
            B.name = newName; renamed = true;
          } catch (e) { st.busy = false; err.textContent = LMS.friendlyError(e); return; }
          st.busy = false;
        }
        const work = types.filter(t => B.state[t].ids.size || dropOf(t).length);
        if (!work.length) { closeDlgs(); if (renamed) await refresh('Đã đổi tên thành ' + newName + '.'); return; }
        const need = ['ls', 'hw'].filter(t => B.slots[t] && !B.slots[t].code && B.state[t].ids.size);
        if (need.length) { err.textContent = 'Còn thiếu key cho: ' + need.map(t => BLK_L[t]).join(', ') + '. Chọn file có key ở mục trên.'; return; }
        st.busy = true; err.textContent = '';
        const given = new Set();
        try {
          for (const t of ['ls', 'hw']) {
            const o = B.slots[t], S = B.state[t]; if (!o || !o.code) continue;
            const ids = [...S.ids], drop = dropOf(t); if (!ids.length && !drop.length) continue;
            const wk = S.week || null, due = t === 'hw' && S.due ? new Date(S.due).toISOString() : null;
            const dts = [...S.dates].filter(k => wk && weekDatesFrom(wk).map(ymd).includes(k));
            const ar = await st.c.from('assignments').select('id').eq('assignment_code', o.code).maybeSingle();
            if (ar.error || !ar.data) throw ar.error || new Error('Không tìm thấy bài ' + o.code);
            if (ids.length) {
              const rs = await st.c.rpc('assign_assignment_bulk', { p_assignment_code: o.code, p_class_codes: ids.map(codeOf).filter(Boolean), p_class_prefix: null, p_week_start: wk, p_due_at: due });
              if (rs.error) throw rs.error;
              const ud = await saveClassDates(ar.data.id, ids, dts);
              if (ud.error) throw ud.error;
              ids.forEach(x => given.add(x));
            }
            if (drop.length) { const dr = await st.c.from('assignment_classes').update({ is_active: false }).eq('assignment_id', ar.data.id).in('class_id', drop); if (dr.error) throw dr.error; }
          }
          const sl = B.slots.sl;
          if (sl && work.includes('sl')) {
            const S = B.state.sl, ids = [...S.ids], wk = S.week || null;
            const dts = [...S.dates].filter(k => wk && weekDatesFrom(wk).map(ymd).includes(k));
            const row = { week_start: wk || weekKey(), class_ids: ids, session_dates: dts };
            let r2;
            if (sl.matId) r2 = await st.c.from('week_materials').update(row).eq('id', sl.matId);
            else if (ids.length) r2 = await st.c.from('week_materials').insert(Object.assign({ kind: 'slide', skill: null, title: sl.title, url: sl.url }, row));
            if (r2 && r2.error) throw r2.error;
            ids.forEach(x => given.add(x));
          }
        } catch (e) { st.busy = false; err.textContent = LMS.friendlyError(e); return; }
        st.busy = false; closeDlgs();
        await refresh('Đã giao khối ' + B.name + (given.size ? ' cho ' + given.size + ' lớp.' : '.'));
      }
      async function asgPick() {
        const a = st.asgList.find(x => x.assignment_code === $('da-code').value);
        const ex = a ? await st.c.from('assignment_classes').select('class_id,week_start,due_at,session_dates').eq('assignment_id', a.id).eq('is_active', true) : { data: [] };
        const have = new Set((ex.data || []).map(x => x.class_id)); st.asgHave = have;
        const first = (ex.data || [])[0];
        $('da-week').value = (first && first.week_start) || (a && a.week_start) || weekKey();
        $('da-name').value = (a && a.assignment_name) || '';
        $('da-kind').value = (a && a.kind) === 'lesson' ? 'lesson' : 'homework'; $('da-askill').value = (a && a.skill) || '';
        $('da-due').value = toLocalInput((first && first.due_at) || (a && a.due_at)) || ($('da-kind').value === 'homework' ? defDue($('da-week').value) : '');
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
            const ud = await saveClassDates(a.id, ids, dts);
            if (ud.error) res = ud;
          }
        }
        if ((!res || !res.error) && drop.length) res = await st.c.from('assignment_classes').update({ is_active: false }).eq('assignment_id', a.id).in('class_id', drop);
        st.busy = false;
        if (res && res.error) { err.textContent = LMS.friendlyError(res.error); return; }
        closeDlgs();
        await refresh((given ? 'Đã giao ' + code + ' cho ' + given + ' lớp.' : '') + (drop.length ? (given ? ' ' : '') + 'Đã gỡ khỏi ' + drop.length + ' lớp.' : ''));
      }
      return { asgPick, blkFile, blkNoKey, deleteAsg, deleteMat, fillAsgCode, fillAsgSkill, headState, libShift, loadLib, loadMats, openAsg, openBlock, blkTab, blkSame, openMat, previewAsg, registerAsgFile, removeMat, renameAsg, renderAsgDays, renderDays, renderLib, renderMats, saveAsg, saveBlock, saveMat, setView, toMon, updateSuggest, weekDatesFrom, weekKey, get quick() { return quick; }, get sugUrl() { return sugUrl; } };
};
