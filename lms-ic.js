/* Kho In-class và phần chọn cho từng buổi, dùng chung cho Lịch dạy (teacher.js) và trang In-class theo lớp (inclass.html).
   GBInclass(T, S, loadStudents, after): T là chỗ nhớ của trang (icPick, icL, icPt...), S.c là kết nối Supabase, after chạy sau khi tải xong danh sách.
   Sửa thì tăng ?v= ở teacher.html, inclass.html. */
window.GBInclass = function (T, S, loadStudents, after) {
    'use strict';
    const hhmm = t => String(t || '').slice(0, 5);
    /* In-class: file dạy trên lớp (chỉ giáo viên), gom theo chương trình và Đề/Unit; lấy từ week_materials kind slide và kho (library_items có url) */
    async function loadInclass() {
      const [a, b, cs, cl, as, sp, mo] = await Promise.all([S.c.from('week_materials').select('title,url,week_start,class_ids').eq('kind', 'slide'), S.c.from('library_items').select('title,url,program,group_label,group_order,part,assignment_id'), S.c.from('class_settings').select('class_id,is_archived'), S.c.from('classes').select('id,is_active,class_code'), S.c.from('assignments').select('id,page_path,is_active'), S.c.from('app_settings').select('value').eq('key', 'ic_buoi').maybeSingle(), S.c.from('app_settings').select('value').eq('key', 'class_programs_more').maybeSingle()]);
      if (!sp.error) T.icPick = (sp.data || {}).value || {};
      for (const r of [a, b]) if (r.error) throw r.error;
      /* Lớp lưu trữ (hoặc đã tắt) không có In-class: bỏ slide chỉ giao cho lớp lưu trữ */
      const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id).concat((cl.data || []).filter(x => x.is_active === false).map(x => x.id)));
      T.icDone = {}; T.icCode = {}; (cl.data || []).forEach(x => { if (!arch.has(x.id)) T.icCode[x.id] = x.class_code; });
      T.icMore = {}; (cl.data || []).forEach(x => { const v = !mo.error && ((mo.data || {}).value || {})[x.id]; if (Array.isArray(v)) T.icMore[String(x.class_code).toUpperCase()] = v; }); /* chương trình gắn thêm của lớp */
      const seen = {}, out = [], soanId = u => (/soan\/de-\w+\.html\?d=(\d+)/.exec(String(u || '')) || [])[1], gone = new Set((as.data || []).filter(x => x.is_active === false).map(x => soanId(x.page_path)).filter(Boolean)), lib = (b.data || []).filter(x => !(x.url && gone.has(soanId(x.url)))); /* đề soạn đã gỡ thì ẩn luôn In-class */
      a.data = (a.data || []).filter(x => !(x.class_ids || []).length || (x.class_ids || []).some(id => !arch.has(id)));
      /* Bài thuộc Đề/Unit nào: theo kho; bài cũ chưa vào kho thì suy từ đường dẫn file */
      T.libPos = {}; (as.data || []).forEach(x => { const p = icPlace(String(x.page_path || ''), {}); if (p.prog !== 'Khác') T.libPos[x.id] = { prog: p.prog, group: p.group, sk: icSk(x.page_path, {}) }; });
      lib.forEach(x => { if (x.assignment_id) { const p = icPlace('', x); T.libPos[x.assignment_id] = { prog: p.prog, group: p.group, sk: icSk('', x) }; } });
      lib.filter(x => x.url).concat(a.data || []).forEach(x => { const u = String(x.url || ''); if (!u || seen[u]) return; seen[u] = 1; out.push(Object.assign({}, x, icPlace(u, x))); });
      /* Đề soạn trong Học liệu, cùng Đề NN thì mở chung một trang có tab (soan/gop-inclass.html): IELTS theo kỹ năng */
      const by = {}; out.forEach(x => { const d = soanId(x.url), k = d && x.prog === 'IE' ? x.skill.toLowerCase() : ''; if (k) (by[x.prog + x.group] = by[x.prog + x.group] || {})[k] = { d, x }; });
      Object.values(by).forEach(g => { const L = ['reading', 'listening', 'writing'].filter(k => g[k]); if (L.length < 2) return; const f = g[L[0]].x, no = (/(\d+)$/.exec(f.group) || ['', ''])[1]; out.splice(out.indexOf(f), 1, Object.assign({}, f, { url: f.url.replace(/de-inclass\.html.*$/, '') + 'gop-inclass.html?n=' + no + L.map(k => '&' + k + '=' + g[k].d).join(''), title: 'Test ' + no + ' - In-class', part: '', skill: '' })); L.slice(1).forEach(k => out.splice(out.indexOf(g[k].x), 1)); });
      /* Trang In-class chung TN THPT, V-ACT (ac12-NN-inclass) xếp ở TN: mỗi chương trình một mục, mở đúng tab của mình */
      out.filter(x => x.prog === 'TN' && /\/ac12-\d+(?:-cu)?-inclass\.html/.test(x.url)).forEach(x => { x.tab = 'tn'; if (!out.some(z => z.prog === 'DGNL' && z.group === x.group)) out.push(Object.assign({}, x, { prog: 'DGNL', tab: 'dgnl' })); });
      /* Global Success dạy bằng phiếu in: In-class là trang Lý thuyết của đề (Bảo yêu cầu 31/12/2026), đứng trước; In-class bài tập cũ vẫn ở Bài khác */
      const lyT = {}; (as.data || []).forEach(x => { const d = /[?&]ly=1/.test(x.page_path || '') && x.is_active !== false && soanId(x.page_path); if (d) lyT[x.id] = d; });
      const put1 = {}; lib.forEach(x => { const d = x.assignment_id && lyT[x.assignment_id]; if (!d || !/^GS\d+$/.test(x.program) || put1[d]) return; put1[d] = 1; const pt = String(x.part || '').replace(/ · (Mock|Practice)$/, ''); out.push(Object.assign({}, x, { url: new URL('soan/de-lesson.html?d=' + d, new URL('.', location.href)).href, title: 'Lý thuyết' }, icPlace('', x), { ly: 1, skill: '', part: 'Lý thuyết ' + pt })); });
      await icPastLoad().catch(() => { T.icOk = null; });
      T.ic = out; if (after) await after();
    }
    /* Bài đã học: phần đã chọn ở các buổi khác của lớp, bỏ buổi hủy, nghỉ, dời. T.icOk: "ngày|giờ" -> các lớp có học buổi đó; buổi chọn sau lúc tải (không có trong T.icKnow) thì tính theo lớp ghi trong mục */
    async function icPastLoad() {
      const K = Object.keys(T.icPick), days = [...new Set(K.map(k => k.slice(0, 10)))].sort().slice(-300), ok = {}, ses = {}, N = [];
      for (let i = 0; i < days.length; i += 50) N.push(days.slice(i, i + 50));
      (await Promise.all(N.map(d => S.c.from('sessions').select('id,class_id,session_date,start_time,status').in('session_date', d)))).forEach(r => { if (r.error) throw r.error; (r.data || []).forEach(s => { const k = s.session_date + '|' + hhmm(s.start_time); if (T.icPick[k] && !['cancel', 'cancel_free', 'holiday'].includes(s.status)) { (ok[k] = ok[k] || []).push(s.class_id); (ses[k] = ses[k] || []).push({ id: s.id, c: s.class_id }); } }); });
      /* điểm danh các buổi đó, để biết từng em đã học phần nào; không tải được thì tính theo lớp như khi chưa điểm danh */
      const I = Object.values(ses).flat().map(x => x.id), A = [], att = {}; for (let i = 0; i < I.length; i += 30) A.push(I.slice(i, i + 30));
      const [ros, ra] = await Promise.all([Promise.resolve(loadStudents()).catch(() => []), Promise.all(A.map(d => S.c.from('attendance').select('session_id,student_id,status').in('session_id', d))).catch(() => [])]);
      ra.forEach(r => (r.error ? [] : r.data || []).forEach(a => { (att[a.session_id] = att[a.session_id] || {})[a.student_id] = a.status === 'present' || a.status === 'late'; }));
      T.icRos = ros; T.icSes = ses; T.icAtt = att; T.icKnow = new Set(K); T.icOk = ok;
    }
    /* Từng em đã học phần nào (Bảo yêu cầu 01/01/2027): trang hiện theo lớp, nhưng chọn bài thì xét từng em. Em có mặt hoặc trễ ở buổi đã dạy phần đó là đã học,
       kể cả buổi ở lớp khác; em vắng là chưa; buổi chưa điểm danh thì tính cả lớp. Trả { all: số em, of(lọc) -> null hoặc { d: ngày gần nhất, who: các em đã học, het: cả lớp đã học } } */
    function icHoc(l, p) {
      const C = icCls(l, p), R = (T.icRos || []).filter(s => C.includes(s.class_id)), slot = icSlotKey(l);
      const co = (k, t, s) => {
        if (!t.c && !(T.ic || []).some(f => f.prog === p && icKey(f.url) === t.u)) return false;
        if (!T.icSes || !T.icKnow.has(k)) return !t.c || t.c.includes(s.class_id);
        return (T.icSes[k] || []).some(x => (!t.c || t.c.includes(x.c)) && (T.icAtt[x.id] ? T.icAtt[x.id][s.id] === true : x.c === s.class_id));
      };
      const H = !R.length ? icPast(l).map(t => Object.assign(t, { w: [] })) : Object.keys(T.icPick).filter(k => k !== slot).sort().reverse().flatMap(k => T.icPick[k].map(t => Object.assign({}, t, { d: k.slice(0, 10), k })).filter(icXong).map(t => Object.assign(t, { w: R.filter(s => co(k, t, s)) })).filter(t => t.w.length));
      return { all: R.length, of: f => { const L = H.filter(f), who = [...new Set(L.flatMap(t => t.w))]; return L.length ? { d: L[0].d, who, het: who.length === R.length } : null; } };
    }
    const icCo = (u, i) => t => t.u === u && (i < 0 || !(t.p || []).length || t.p.includes(i)), icTen = W => W.slice(0, 3).map(s => String(s.student_name || '').trim().split(/\s+/).slice(-2).join(' ')).join(', ') + (W.length > 3 ? ' và ' + (W.length - 3) + ' em nữa' : '');
    /* câu báo khi phần vừa chọn có vài em đã học rồi; không em nào hoặc cả lớp thì rỗng */
    function icTrung(l, E) { const W = new Set(); let all = 0; E.filter(t => t.pr).forEach(t => { const H = icHoc(l, t.pr); all = Math.max(all, H.all); ((t.p || []).length ? t.p : [-1]).forEach(i => { const h = H.of(icCo(t.u, i)); if (h) h.who.forEach(s => W.add(s)); }); }); return W.size && W.size < all ? icTen([...W]) + ' đã học phần này' : ''; }
    /* Từ 02/01/2027 phần của buổi chỉ tính là đã học khi bấm Xong phần này ở trang In-class (x: 1); buổi trước ngày đó chưa có nút nên tính hết */
    const icXong = t => !!t.x || t.d < '2027-01-02', icPast = l => icAll(l).filter(icXong);
    /* phần đã chọn ở buổi trước mà chưa chốt Xong, sau đó cũng chưa dạy xong; mới nhất đứng đầu */
    function icDo(l) {
      const slot = icSlotKey(l), A = icAll(l).filter(t => t.k < slot), now = T.icPick[slot] || [], has = (x, t) => x.u === t.u && (!(x.p || []).length || ((t.p || []).length && t.p.every(i => x.p.includes(i)))), out = [];
      A.forEach(t => { if (!icXong(t) && !now.some(x => has(x, t)) && !out.some(x => has(x, t)) && !A.some(x => icXong(x) && x.k >= t.k && has(x, t))) out.push(t); }); return out;
    }
    function icAll(l) {
      const slot = icSlotKey(l), cls = [...new Set(l.map(s => s.class_id))];
      return Object.keys(T.icPick).filter(k => k !== slot).sort().reverse().flatMap(k => { const on = T.icOk && T.icKnow.has(k) ? (T.icOk[k] || []).filter(c => cls.includes(c)) : cls; return on.length ? T.icPick[k].filter(t => t.c ? t.c.some(c => on.includes(c)) : icProgsIn(l).some(p => (T.ic || []).some(f => f.prog === p && icKey(f.url) === t.u))).map(t => Object.assign({}, t, { d: k.slice(0, 10), k })) : []; });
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
    const icMain = code => { const c = String(code || '').toUpperCase(), m = /^AC0*(\d+)/.exec(c); return m ? ['GS' + +m[1]].concat(+m[1] === 12 ? ['TN', 'DGNL'] : []) : /^IE/.test(c) ? ['IE'] : /^TO/.test(c) ? ['TO'] : /^GT/.test(c) ? ['GT'] : []; };
    const icMoreOf = code => (T.icMore || {})[String(code || '').toUpperCase()] || [], icProgsOf = code => [...new Set(icMain(code).concat(icMoreOf(code)))];
    /* TN THPT, V-ACT là hai chương trình riêng (Bảo yêu cầu 01/01/2027), nhưng mỗi buổi chỉ dạy một trong hai (icExams) */
    const icDuo = p => p === 'TN' || p === 'DGNL';
    function icPlace(u, x) {
      const t = decodeURIComponent(u).toLowerCase(), p2 = n => String(+n).padStart(2, '0'); let m;
      const sk = (/(reading|listening|writing|speaking)/.exec(t) || /^(reading|listening|writing|speaking) · /.exec(String(x.part || '').toLowerCase()) || [])[1]; /* đề soạn trong Học liệu: link giống nhau, kỹ năng ghi ở part */
      const skill = sk ? sk[0].toUpperCase() + sk.slice(1) : '';
      if (x.program && x.group_label) return { prog: x.program, group: x.group_label, order: x.group_order || 0, skill };
      if ((m = /ielts0*(\d+)/.exec(t))) { const n = +m[1] >= 4 && +m[1] <= 13 ? m[1] - 3 : +m[1]; return { prog: 'IE', group: 'Đề ' + p2(n), order: n * 10, skill }; } /* file ielts04 đến ielts13 nay là Đề 01 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
      if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(t))) { const n = +m[2] >= 10 && +m[2] <= 15 ? m[2] - 5 : +m[2]; return { prog: m[1].toUpperCase(), group: 'Đề ' + p2(n), order: n * 10, skill }; } /* file tn10 đến tn15, dgnl10 đến dgnl15 nay là Đề 05 đến 10 (docs/quy-tac/hoc-lieu.md, mục Số đề) */
      if ((m = /ac12-0*(\d+)-cu-inclass/.exec(t))) return { prog: 'TN', group: 'Đề ' + p2(m[1] - 10), order: (m[1] - 10) * 10, skill }; /* file cũ 11 đến 14 nay là Đề 01 đến 04 */
      if (/ac12-ck1/.test(t)) return { prog: 'GS12', group: 'Review Cuối kì 1', order: 55, skill };
      if ((m = /toeic-hk1-\d+(?:-0*(\d+))?/.exec(t))) return { prog: 'TO', group: 'Ôn tập HK1', order: 900, skill: 'Đề ' + p2(m[1] || 1) };
      if ((m = /toeic0*(\d+)/.exec(t))) return { prog: 'TO', group: 'Đề ' + p2(m[1]), order: +m[1] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)\d?-u0*(\d+)/.exec(t))) return { prog: 'GS' + m[1], group: 'Unit ' + p2(m[2]), order: +m[2] * 10, skill };
      if ((m = /(?:ac|gs)0*(6|7|8|9|10|11)-hk1/.exec(t))) return { prog: 'GS' + m[1], group: 'Review Cuối kì 1', order: 65, skill };
      if (/\/gt\//.test(t)) { m = /gt0*\d+-0*(\d+)/.exec(t); return { prog: 'GT', group: m ? 'Chủ đề ' + p2(m[1]) : 'Chủ đề', order: m ? +m[1] * 10 : 999, skill }; }
      return { prog: 'Khác', group: 'Khác', order: 0, skill };
    }
    /* tên cột của bài trong phần Chọn phần: Reading, Listening..., TN THPT, V-ACT, còn lại là Đề */
    function icSk(u, x) { const p = icPlace(String(u || ''), x); return ({ TN: 'TN THPT', DGNL: 'V-ACT' })[p.prog] || (p.prog === 'IE' ? p.skill : '') || 'Đề'; }
    const icPS = () => window.GBLibPrograms ? window.GBLibPrograms.DEFAULT_PROGRAMS : [], icName = c => (icPS().find(x => x.code === c) || { name: c }).name;
    /* Mọi Đề/Unit có In-class thuộc chương trình của lớp, mới nhất ở trên */
    const icPacks = code => icProgsOf(code).flatMap(p => { const g = {}; (T.ic || []).filter(f => f.prog === p).forEach(f => { (g[f.group] = g[f.group] || { prog: p, label: f.group, order: f.order, list: [] }).list.push(f); }); return Object.values(g).sort((a, b) => b.order - a.order); });
    const icShort = p => /^GS\d+$/.test(p) ? 'Lớp ' + p.slice(2).padStart(2, '0') : icName(p), icSlotKey = l => l[0].session_date + '|' + hhmm(l[0].start_time);
    const icProgsIn = l => [...new Set(l.flatMap(s => icProgsOf((s.classes || {}).class_code)))].sort((a, b) => (/^GS/.test(b) - /^GS/.test(a)) || (icDuo(b) - icDuo(a)) || (icDuo(a) ? b.localeCompare(a) : a.localeCompare(b, 'vi', { numeric: true })));
    /* buổi có nhiều khối hay không: Global Success 12, TN THPT, V-ACT tính là một, tên bài khỏi kèm tên khối */
    const icMany = l => new Set(icProgsIn(l).map(p => icDuo(p) ? 'GS12' : p)).size > 1;
    const icExam = g => g.prog === 'IE' || g.prog === 'TO' || icDuo(g.prog), icWhole = sk => sk === 'TN THPT' || sk === 'V-ACT', SKS = ['Reading', 'Listening', 'Writing', 'Speaking', 'TN THPT', 'V-ACT', 'Đề'];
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
      })).then(a => a.flat().sort((x, y) => SKS.indexOf(x.sk) - SKS.indexOf(y.sk)).filter(x => !icDuo(g.prog) || x.sk === icSkills(g.prog)[0]), e => { delete T.icL[k]; throw e; });
    }
    /* tên các phần của một file, đọc ngay trong file bài hoặc bản đăng của đề soạn */
    function icPart(f) {
      if (icWhole(f.sk)) return Promise.resolve([]); if (T.icPt[f.u]) return T.icPt[f.u];
      const d = (/soan\/de-inclass\.html\?d=(\d+)/.exec(f.u) || [])[1], names = D => (D.passages || D.parts || D.tasks || []).map((p, i) => f.sk === 'Reading' ? 'Passage ' + (i + 1) : String(p.label || p.name || 'Part ' + (i + 1))).filter((p, i) => !D.use || D.use.inclass.at.includes(i));
      if (/^ielts\//.test(f.u) && (f.sk === 'Reading' || f.sk === 'Listening')) return T.icPt[f.u] = Promise.resolve((f.sk === 'Reading' ? [1, 2, 3] : [1, 2, 3, 4]).map(i => (f.sk === 'Reading' ? 'Passage ' : 'Part ') + i)); /* đề IELTS có sẵn luôn đủ phần, khỏi tải cả file */
      return T.icPt[f.u] = (async () => {
        if (d) { const r = await S.c.from('exam_docs').select('live').eq('id', Number(d)).maybeSingle(); if (r.error) throw r.error; return names((r.data || {}).live || {}); }
        let t = f.t; if (!t) { const r = await fetch(f.u); if (!r.ok) throw new Error('Không mở được ' + f.u); t = await r.text(); }
        const a = t.indexOf('window.DATA='); return a < 0 ? [] : names(JSON.parse(t.slice(a + 12, t.indexOf('</script>', a)).trim().replace(/;$/, '')));
      })().catch(e => { delete T.icPt[f.u]; throw e; });
    }
    /* Tiêu đề bài đọc của từng phần, cùng thứ tự với icPart; phần không có tiêu đề thì rỗng (Bảo yêu cầu 01/01/2027) */
    function icTit(u) {
      T.icTi = T.icTi || {}; if (T.icTi[u]) return T.icTi[u];
      const d = (/soan\/de-inclass\.html\?d=(\d+)/.exec(u) || [])[1], tit = D => (D.passages || []).filter((p, i) => !D.use || D.use.inclass.at.includes(i)).map(p => String(p.title || '').trim()).map(x => /^(Questions?|Câu|Part|Passage) ?\d/i.test(x) ? '' : x);
      return T.icTi[u] = (async () => {
        if (d) { const r = await S.c.from('exam_docs').select('live').eq('id', Number(d)).maybeSingle(); if (r.error) throw r.error; return tit((r.data || {}).live || {}); }
        const r = await fetch(u); if (!r.ok) throw new Error(u); const t = await r.text(), a = t.indexOf('window.DATA='); return a < 0 ? [] : tit(JSON.parse(t.slice(a + 12, t.indexOf('</script>', a)).trim().replace(/;$/, '')));
      })().catch(() => { delete T.icTi[u]; return []; });
    }
    const icNo = (sk, nm, i) => (/(\d+)/.exec(nm) || [0, i + 1])[1], icGroups = (l, p) => { const s = l.find(z => icProgsOf((z.classes || {}).class_code).includes(p)); return s ? icPacks((s.classes || {}).class_code).filter(g => g.prog === p && icExam(g)) : []; };
    const icCls = (l, p) => [...new Set(l.filter(s => icProgsOf((s.classes || {}).class_code).includes(p)).map(s => s.class_id))];
    /* số em đã làm một phần, tính trên các lớp cùng chương trình trong buổi */
    function icNum(l, p, k) { const D = icCls(l, p).map(c => T.icDone[String(c)]); return D.some(d => !d) ? null : { n: D.reduce((t, d) => t + ((d.p || {})[k] || 0), 0), all: D.reduce((t, d) => t + d.n, 0) }; }
    const icEntry = (l, p, lab, f, P) => { const sh = P.map(i => f.pt[i]).filter(Boolean), one = sh.every(x => /^(Passage|Part|Task) \d+$/.test(x)) && sh.length > 1 ? sh[0].split(' ')[0] + ' ' + sh.map(x => x.split(' ')[1]).join(', ') : sh.join(', '); return { u: f.u, n: [icMany(l) && !icDuo(p) ? icShort(p) : '', lab, f.sk === 'Đề' ? '' : f.sk, one].filter(Boolean).join(' · '), p: P, sk: f.sk, g: lab, pr: p, c: icCls(l, p) }; };
    /* cả một file (Global Success, bài không chia phần) */
    const icFile = (l, u, n) => { const f = (T.ic || []).find(x => icKey(x.url) === u), pr = f && f.prog; return pr && icCls(l, pr).length ? { u, n, pr, c: icCls(l, pr) } : { u, n }; };
    /* Mỗi buổi dạy một kỹ năng (Bảo chốt 01/01/2027): theo ô chọn, rồi phần đã chọn của buổi, không có thì đổi lượt Reading, Listening so với buổi trước */
    const icSkills = p => p === 'IE' ? ['Reading', 'Listening', 'Writing', 'Speaking'] : p === 'TO' ? ['Đề'] : [p === 'DGNL' ? 'V-ACT' : 'TN THPT'], icExAll = l => icProgsIn(l).filter(p => icGroups(l, p).length), icCanRd = l => icExams(l).length > 0;
    const SKK = 'gb_ic_sk'; try { T.icSkSel = JSON.parse(localStorage.getItem(SKK)) || {}; } catch (e) { T.icSkSel = {}; }
    /* TN THPT hay V-ACT cho buổi này: theo ô chọn, rồi phần đã chọn của buổi, không có thì TN THPT. icExams chỉ trả một trong hai */
    const icDuoOf = l => { const D = icExAll(l).filter(icDuo), set = (T.icSkSel || {})[icSlotKey(l) + '|TN'], now = (T.icPick[icSlotKey(l)] || []).find(t => D.includes(t.pr)); return D.find(p => icSkills(p)[0] === set) || (now && now.pr) || D[0]; };
    function icExams(l) { const d = icDuoOf(l); return icExAll(l).filter(p => !icDuo(p) || p === d); }
    /* các mục của ô chọn kỹ năng ở hàng Buổi này dạy */
    const icBarSk = (l, p) => icDuo(p) ? icExAll(l).filter(icDuo).map(x => icSkills(x)[0]) : icSkills(p);
    function icSkPut(l, p, v) { const day = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10); T.icSkSel = Object.assign(Object.fromEntries(Object.entries(T.icSkSel).filter(x => x[0] >= day)), { [icSlotKey(l) + '|' + (icDuo(p) ? 'TN' : p)]: v }); try { localStorage.setItem(SKK, JSON.stringify(T.icSkSel)); } catch (e) { /* máy chặn lưu thì chỉ nhớ trong lúc mở trang */ } }
    function icSkOf(l, p) {
      if (icDuo(p)) return icSkills(p)[0];
      const K = icSkills(p), slot = icSlotKey(l), ok = t => t.pr === p && K.includes(t.sk), set = (T.icSkSel || {})[slot + '|' + p], now = (T.icPick[slot] || []).find(ok); if (set) return set; if (now) return now.sk;
      const old = icPast(l).find(t => t.k < slot && ok(t) && /Reading|Listening/.test(t.sk));
      return p === 'IE' && old && old.sk === 'Reading' ? 'Listening' : K[0];
    }
    /* Bài ngẫu nhiên của một kỹ năng, trả danh sách mục: Reading một passage; Listening hai part của hai đề khác nhau (1 với 2, hoặc 3 với 4); TN THPT, V-ACT cả đề; lấy phần chưa em nào học, ít em làm nhất. Writing, Speaking lấy bài nhiều em đã làm nhất, mới nhất.
       Phần nào cũng có em học rồi thì lấy phần ít em trùng nhất, rồi tới bài học lâu nhất, và đánh dấu T.icLai ('it': còn em chưa học, 'het': cả lớp đã học) để trang báo */
    async function icFind(l, p, sk) {
      const done = /Writing|Speaking/.test(sk), slot = icSlotKey(l), hit = (t, lab, i) => t.sk === sk && t.pr === p && t.g === lab && (i < 0 || !(t.p || []).length || t.p.includes(i)), H = icHoc(l, p), now = T.icPick[slot] || [];
      /* u: '' là chưa em nào học, 'z' là đang chọn ở buổi này, còn lại là số em đã học (ba chữ số) kèm ngày gần nhất */
      const used = (lab, i) => now.some(t => hit(t, lab, i)) ? 'z' : (h => h ? String(h.who.length || 1).padStart(3, '0') + h.d : '')(H.of(t => hit(t, lab, i)));
      const all = (await Promise.all(icGroups(l, p).filter(g => !/cũ/.test(g.label)).map(async g => { const f = (await icLeaf(g)).find(x => x.sk === sk); return f && { lab: g.label, f }; }))).filter(Boolean);
      const at = (lab, i) => (icNum(l, p, p + '|' + lab + '|' + sk + (i < 0 || p !== 'IE' ? '' : '|' + (i + 1))) || { n: 0 }).n;
      const pick = C => { if (done) C = C.filter(c => c.n); if (!C.length) return null; let R = C.filter(c => !c.u); if (!R.length) { const d = C.map(c => c.u).sort()[0]; R = C.filter(c => c.u === d); if (d !== 'z') T.icLai = +d.slice(0, 3) < H.all ? 'it' : 'het'; } const best = done ? Math.max(...R.map(c => c.n)) : Math.min(...R.map(c => c.n)); R = R.filter(c => c.n === best); return done ? R[0] : R[Math.floor(Math.random() * R.length)]; }; /* icGroups xếp đề mới nhất ở trên */
      const one = c => icEntry(l, p, c.x.lab, c.x.f, c.P);
      if (sk !== 'Reading' && sk !== 'Listening') {
        const c = pick(all.map(x => ({ x, n: at(x.lab, -1), u: used(x.lab, -1) }))); if (!c) return [];
        c.x.f.pt = await icPart(c.x.f); c.P = icWhole(sk) ? [] : c.x.f.pt.map((_, i) => i).slice(0, done ? 9 : 1); return [one(c)];
      }
      await Promise.all(all.map(async x => { x.f.pt = await icPart(x.f).catch(() => []); })); /* đề soạn có thể thiếu phần */
      const C = all.flatMap(x => x.f.pt.map((_, i) => ({ x, P: [i], i, n: at(x.lab, i), u: used(x.lab, i) })));
      if (sk === 'Reading') { const c = pick(C); return c ? [one(c)] : []; }
      const a = pick(C.filter(c => c.i % 2 === 0)) || pick(C); if (!a) return [];
      const B = C.filter(c => c.i === a.i + 1), b = pick(B.filter(c => c.x !== a.x)) || B[0]; if (!b) return [one(a)];
      if (b.x === a.x) return [icEntry(l, p, a.x.lab, a.x.f, [a.i, b.i])]; return [one(a), one(b)];
    }
    /* Ngẫu nhiên cho cả buổi, mỗi chương trình luyện đề một kỹ năng; mục có rd là do trang chọn, bấm lại thì thay. Kỹ năng đó Bảo đã tự chọn phần thì giữ nguyên */
    async function icRandom(l) {
      const now = T.icPick[icSlotKey(l)] || [], out = []; T.icLai = false;
      for (const p of icExams(l)) { const sk = icSkOf(l, p); if (!now.some(t => t.pr === p && t.sk === sk && !t.rd)) out.push(...(await icFind(l, p, sk)).map(e => Object.assign(e, { rd: 1 }))); }
      return out;
    }
    /* Lưu phần đã chọn của một buổi. Lưu lần lượt; đọc bản mới nhất trước khi ghi để không đè buổi khác. now là danh sách mới, hoặc hàm nhận danh sách đang lưu và trả danh sách mới.
       Giữ mọi buổi cũ để trang In-class theo lớp ghi được phần nào đã dạy ngày nào */
    function icSave(k, now) {
      const go = async () => {
        const r = await S.c.from('app_settings').select('value').eq('key', 'ic_buoi').maybeSingle(); if (r.error) throw r.error;
        const v = Object.assign({}, (r.data || {}).value); v[k] = typeof now === 'function' ? now(v[k] || []) : now; if (!v[k].length) delete v[k];
        const w = await S.c.from('app_settings').upsert({ key: 'ic_buoi', value: v }); if (w.error) throw w.error; return v;
      };
      return T.icPickP = (T.icPickP || Promise.resolve()).catch(() => {}).then(go);
    }
    return { loadInclass, icPastLoad, icPast, icHoc, icCo, icTen, icTrung, icDo, icTit, icKey, loadIcDone, icProgsOf, icPlace, icPS, icName, icPacks, icShort, icSlotKey, icProgsIn, icExam, icWhole, SKS, icLeaf, icPart, icNo, icGroups, icCls, icNum, icEntry, icFile, icFind, icSkills, icExams, icBarSk, icMany, icDuo, icSkOf, icSkPut, icCanRd, icRandom, icSave };
};
