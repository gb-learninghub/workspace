/* Trang Học liệu: kho bài theo Chương trình → Nhóm (Unit / Đề / Chủ đề) → Bài.
   Dữ liệu ở bảng library_items: mỗi dòng trỏ tới assignments (assignment_id) hoặc giữ url cho In-class (slide).
   Giao bài: ghi thẳng assignment_classes, mỗi lớp gắn vào một buổi của lớp đó (session_dates), week_start là thứ Hai của buổi;
   In-class (url) thì ghi week_materials kind 'slide' như hộp "Giao theo khối". */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), esc = LMS.esc;
  /* Danh sách chương trình mặc định ở library-programs.js (dùng chung với trang học viên) */
  const { DEFAULT_PROGRAMS, WORD, REVIEW_PARTS, withTest } = window.GBLibPrograms;
  let PROGRAMS = DEFAULT_PROGRAMS;
  /* Thẻ Extra Exercises cho AC06–AC11 (AC12 có TN THPT và V-ACT); thêm nếu cấu hình chưa có */
  const withExtra = list => withTest(list).concat([6, 7, 8, 9, 10, 11].map(n => 'GS' + n + 'X').filter(k => !list.some(p => p.code === k)).map(k => ({ code: k, name: 'AC' + k.slice(2, -1).padStart(2, '0') + ' · Extra Exercises', kind: 'ex', count: 0, parts: [] })));
  PROGRAMS = withExtra(PROGRAMS);
  /* Cột trái theo lớp: GSn, GSnX → ACnn; TN, DGNL → AC12; chương trình khác đứng riêng */
  const famOf = code => { const m = /^GS(\d+)X?$/.exec(code); return m ? 'AC' + m[1].padStart(2, '0') : /^(TN|DGNL)$/.test(code) ? 'AC12' : code; };
  const tabOf = code => /^GS\d+$/.test(code) ? 'Global Success ' + pad(code.slice(2)) : /^GS\d+X$/.test(code) ? 'Extra Exercises' : code === 'TN' ? 'V-ACT & TN THPT' : P(code).name;
  /* AC12 có hai thẻ: Global Success, và V-ACT & TN THPT (mỗi Đề NN gồm cả hai loại cùng số); dữ liệu vẫn giữ mã TN, DGNL riêng */
  const DUO = ['TN', 'DGNL'], viewOf = code => DUO.includes(code) ? 'TN' : code, viewName = code => code === 'TN' ? 'AC12' : P(code).name;
  const P = code => PROGRAMS.find(x => x.code === code) || { code, name: code, kind: 'topic', count: 0, parts: [] };
  const partsOf = code => P(code).parts || [];
  const GROUP_WORD = code => WORD[P(code).kind] || 'Nhóm';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const monOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const DAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  let c, docs = [], hid = new Set(), drafts = [], items = [], asgs = [], classes = [], prog = '', open = new Set(), busy = false, tile = '', given = []; /* tile: ô số đầu trang đang mở, all, mock, ic, draft: liệt kê mọi file loại đó của mọi chương trình, xem flat */

  /* ---------- đọc dữ liệu ---------- */
  async function loadKho() {
    const r = await c.from('library_items').select('id,program,group_label,group_order,part,part_order,assignment_id,url,title,assignments(assignment_code,assignment_name,kind,page_path,is_active)').order('group_order').order('part_order').order('id');
    if (r.error) throw r.error;
    return khoOf(rows = r.data || []);
  }
  let rows = [];
  function khoOf(L) {
    hid = new Set(L.filter(x => x.assignments && !x.assignments.is_active).map(x => x.assignment_id)); pickDrafts();
    return L.map(x => Object.assign({}, x, { asg: x.assignments || null })).filter(x => x.asg && x.asg.is_active); /* In-class (dòng có url) không phải một bài riêng: gắn vào đúng hàng của bài, xem icOf */
  }
  /* In-class của từng bài (Bảo chốt 26/12/2026): đề soạn khớp theo mã nháp; file riêng khớp theo tên file (…-mock, …-practice, …-inclass);
     trang gộp cả đề (ielts09-inclass, ac12-11-inclass) thì mở thẳng tab của kỹ năng. Không khớp bài nào thì thành hàng riêng (icRest) */
  const paper = u => { const p = String(u || '').replace(/^https?:\/\/[^/]+\//, ''), d = /^soan\/.*[?&]d=(\d+)/.exec(p); return d ? 'd' + d[1] : p.replace(/[?#].*$/, '').replace(/(?:-(?:mock|practice|inclass))?\.html$/, ''); };
  const icRows = () => { const gone = new Set(rows.filter(x => x.assignments && !x.assignments.is_active).map(x => paper(x.assignments.page_path))); return rows.filter(x => x.url && !gone.has(paper(x.url))); };
  const icHref = (u, tab) => u.replace(/^https?:\/\/gb-learninghub\.com\//, '') + (u.includes('?') ? '&' : '?') + 's=0000' + (tab ? '#' + tab : '');
  function icOf(L, x) { /* L: các In-class cùng nhóm; x: bài trong kho */
    if (!x || !x.asg) return null; const k = paper(x.asg.page_path), a = L.find(z => paper(z.url) === k); if (a) return { z: a, href: icHref(a.url) };
    const tab = x.program === 'IE' ? (/^(Reading|Listening|Writing)/.exec(x.part) || [''])[0].toLowerCase() : { TN: 'tn', DGNL: 'dgnl' }[x.program];
    const b = tab && L.find(z => (x.program === 'IE' ? /\/ielts\d+-inclass\.html/ : /\/ac12-\d+-inclass\.html/).test(z.url)); return b ? { z: b, href: icHref(b.url, tab) } : null;
  }
  /* nháp chưa đăng, và đề đã đăng rồi gỡ (off: học sinh không thấy, mở lại được) */
  const pickDrafts = () => { drafts = docs.filter(x => !x.published_at || hid.has(x.mock_id)).map(x => ({ ...x, off: !!x.published_at })); };
  /* Đề nháp của Soạn đề (bảng exam_docs); đọc lỗi thì kho vẫn hiện như thường */
  async function loadDrafts() {
    try { const r = await c.from('exam_docs').select('id,program,group_label,group_order,part,format,published_at,mock_id').order('group_order'); docs = r.error ? [] : r.data || []; pickDrafts(); return r.error || null; }
    catch (e) { docs = []; pickDrafts(); return e; }
  }
  function groupKho(list) {
    const out = {};
    list.forEach(x => {
      const g = (out[x.program] = out[x.program] || {});
      (g[x.group_label] = g[x.group_label] || { label: x.group_label, order: x.group_order, items: [] }).items.push(x);
      g[x.group_label].order = Math.min(g[x.group_label].order, x.group_order);
    });
    Object.keys(out).forEach(p => { out[p] = Object.values(out[p]).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'vi', { numeric: true })); out[p].forEach(g => g.items.sort((a, b) => a.part_order - b.part_order || a.id - b.id)); });
    return out;
  }
  /* Mở trang là hiện ngay kho của lần mở trước (chỉ khi máy này đang đăng nhập), dữ liệu mới về thì vẽ lại nếu có khác.
     Trong lúc chờ thì khung chưa bấm được (inert). Đăng xuất thì lms.js xoá bản nhớ này */
  /* tên Unit lấy từ khung chương trình đã lưu (exam-frame.js); chưa có khung thì chỉ ghi Unit */
  let names = {}; const titled = (p, l) => { const m = /^(?:Unit|Đề|Bài tập) 0*(\d+)$/.exec(l), t = m && names[p] && names[p][m[1]]; return t ? l + ': ' + t : l; };
  async function loadNames() {
    try { const r = await c.from('app_settings').select('key,' + Array.from({ length: 30 }, (_, i) => `n${i}:value->units->${i}->>n,t${i}:value->units->${i}->>title`).join()).like('key', 'gs_frame_%'); if (r.error) return names;
      return Object.fromEntries((r.data || []).map(x => [x.key.slice(9), Object.fromEntries(Array.from({ length: 30 }, (_, i) => [x['n' + i], x['t' + i]]).filter(z => z[0] && z[1]))])); } catch (e) { return names; }
  }
  /* bài đang giao cho lớp nào, buổi nào, hạn nào (assignment_classes) */
  async function pageAll(q) { const out = []; for (let i = 0; ; i += 1000) { const r = await q().range(i, i + 999); if (r.error) throw r.error; out.push(...r.data || []); if ((r.data || []).length < 1000) return out; } }
  async function loadGiven() { try { return await pageAll(() => c.from('assignment_classes').select('assignment_id,class_id,week_start,due_at,open_at,session_dates').eq('is_active', true).order('assignment_id').order('class_id')); } catch (e) { return given; } }
  const CK = 'gb_kho'; let old = '';
  function paintOld() {
    try {
      const s = localStorage.getItem(CK); if (!s || !Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k))) return;
      const v = JSON.parse(s); docs = v.docs; names = v.names || {}; if (v.progs) PROGRAMS = withExtra(v.progs);
      items = khoOf(v.rows); renderKho(); $('kho').inert = true; old = s;
    } catch (e) { docs = []; drafts = []; items = []; }
  }
  async function load() {
    const [k, a, cl, cs, pg, , nm, gv, mo] = await Promise.all([
      loadKho(),
      c.from('assignments').select('id,assignment_code,assignment_name,kind,page_path').eq('is_active', true).order('id', { ascending: false }),
      c.from('classes').select('id,class_code,class_name,is_active').eq('is_active', true),
      c.from('class_settings').select('class_id,is_archived'),
      c.from('app_settings').select('value').eq('key', 'library_programs').maybeSingle(),
      loadDrafts(), loadNames(), loadGiven(), c.from('app_settings').select('value').eq('key', 'class_programs_more').maybeSingle()
    ]);
    for (const r of [a, cl, cs, pg]) if (r.error) throw r.error;
    if (pg.data && Array.isArray(pg.data.value) && pg.data.value.length) PROGRAMS = withExtra(pg.data.value);
    progOptions();
    items = k; asgs = a.data || []; names = nm;
    const seen = JSON.stringify(given) === JSON.stringify(gv); given = gv;
    const arch = new Set((cs.data || []).filter(x => x.is_archived).map(x => x.class_id));
    classes = (cl.data || []).filter(x => !arch.has(x.id)).sort((x, y) => x.class_code.localeCompare(y.class_code, 'vi', { numeric: true }));
    moreP = (!mo.error && mo.data && mo.data.value) || {};
    const now = JSON.stringify({ rows, docs, progs: pg.data && Array.isArray(pg.data.value) && pg.data.value.length ? pg.data.value : null, names }), same = now === old && seen;
    old = ''; $('kho').inert = false; try { localStorage.setItem(CK, now); } catch (e) { /* máy hết chỗ nhớ: lần sau chờ tải như thường */ }
    if (!same) renderKho();
  }

  /* ---------- hiển thị ---------- */
  /* tên bài chỉ hiện chữ: bỏ mã chương trình, loại bài và dấu chấm, gạch ("GS11 · Đề cương HK1 01 · Practice test" → "Đề cương HK1 01") */
  const cleanName = s => { const a = String(s || '').split(/\s+[·•|]\s+/); const m = a.length >= 3 ? a.slice(1, -1) : a.length === 2 ? a.slice(1) : a; return m.join(' ').replace(/\s+[-–—:]\s+/g, ' ').trim(); };
  const nameOf = x => x.asg ? cleanName(x.asg.assignment_name || x.asg.assignment_code) : cleanName(x.title || x.url);
  const linkOf = x => x.asg ? (x.asg.page_path ? x.asg.page_path + (x.asg.page_path.includes('?') ? '&' : '?') + 's=0000' : '') : x.url;
  /* chữ hiện ra là Test (Bảo yêu cầu 31/12/2026); trong kho, mã bài, đường dẫn vẫn là Mock */
  const say = t => t === 'Mock' ? 'Test' : t;
  const kindOf = x => x.asg ? (x.asg.kind === 'homework' ? 'Bài tập' : 'Bài học') : 'In-class';
  /* Khung sẵn theo cấu hình chương trình. Thứ tự: Unit/Đề NN = NN*10; Review chen trong học kì (HK1 là nửa đầu số unit) */
  const isReview = l => /^Review /.test(l);
  const defGroups = code => window.GBLibPrograms.defGroups(P(code));
  function skeleton(code, have) {
    const byLabel = Object.fromEntries((have || []).map(g => [g.label, g])), def = Object.fromEntries(defGroups(code));
    Object.keys(def).forEach(l => { if (!byLabel[l]) byLabel[l] = { label: l, order: def[l], items: [] }; });
    Object.values(byLabel).forEach(g => { const m = /^(?:Unit|Đề|Bài tập) 0*(\d+)$/.exec(g.label); g.order = def[g.label] != null ? def[g.label] : m ? +m[1] * 10 : 100000 + g.order; });
    return Object.values(byLabel).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'vi', { numeric: true }));
  }
  /* Các nhóm hiện trên trang; mỗi nhóm có subs [{ p, g }] là từng chương trình góp vào nhóm */
  function viewGroups(code, G) {
    const of = p => skeleton(p, G[p]).map(g => ({ label: g.label, order: g.order, items: g.items, subs: [{ p, g }] }));
    if (code !== 'TN') return of(code);
    const de = [];
    DUO.filter(p => G[p] || PROGRAMS.some(x => x.code === p)).flatMap(of).forEach(g => {
      const h = de.find(x => x.label === g.label);
      if (h) { h.items = h.items.concat(g.items); h.subs = h.subs.concat(g.subs); } else de.push(g);
    });
    return de.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'vi', { numeric: true }));
  }
  const groupOf = key => { const i = key.indexOf('|'); return viewGroups(key.slice(0, i), groupKho(items)).find(g => g.label === key.slice(i + 1) && g.items.length); };
  /* chương trình không chia kỹ năng (TN THPT, V-ACT, TOEIC): tên hàng là tên chương trình kèm số đề, ví dụ "TN THPT 11" */
  const progNo = (p, label) => { const m = /^Đề 0*(\d+)$/.exec(label || ''); return P(p).name + (m ? ' ' + pad(m[1]) : ''); };
  function slotsOf(p, g) {
    const def = isReview(g.label) ? REVIEW_PARTS : partsOf(p), rows = def.map((part, i) => ({ part, order: i + 1, list: g.items.filter(x => x.part === part) }));
    g.items.filter(x => !def.includes(x.part)).forEach(x => rows.push({ part: x.part, order: x.part_order, list: [x] }));
    /* Mock và Practice cùng kỹ năng là một bài hai chế độ: luôn gộp thành một hàng theo kỹ năng, kể cả khi chưa có bài */
    const out = [];
    rows.forEach(r => {
      /* chương trình không chia kỹ năng (TN THPT, V-ACT, TOEIC): phần chỉ là "Mock", "Practice", hàng mang tên chương trình và số đề */
      const m = /^(.*) · (Mock|Practice)$/.exec(r.part) || (/^(Mock|Practice)$/.test(r.part) && def.includes(r.part) ? [r.part, progNo(p, g.label), r.part] : null);
      if (!m) { out.push(r); return; }
      let k = out.find(o => o.modes && o.part === m[1]);
      if (!k) out.push(k = { part: m[1], list: [], modes: { Mock: { list: [] }, Practice: { list: [] } } });
      const t = k.modes[m[2]]; t.part = r.part; if (t.order == null) t.order = r.order;
      t.list.push(...r.list); k.list.push(...r.list);
    });
    /* bài soạn trong Học liệu (Từ vựng, Từ vựng 02) nằm đúng hàng của phần, hàng trống cùng tên thì bỏ */
    const at = r => { const i = def.indexOf(bareNo(r.part)); return i < 0 ? bareNo(r.part) === LYT ? -1 : 999 : i; };
    return out.filter(r => r.modes || r.list.length || !out.some(o => o.modes && bareNo(o.part) === r.part)).sort((a, b) => at(a) - at(b));
  }
  const ix = (p, part, none) => { const i = P(p).kind === 'unit' ? partsOf(p).indexOf(bareNo(part)) : -1; return i < 0 ? bareNo(part) === LYT ? -1 : none : i; }; /* nháp và bài xếp chung theo thứ tự phần */
  const ixn = (p, part, none) => { const i = ix(p, part, none), known = bareNo(part) === LYT || partsOf(p).includes(bareNo(part)); return P(p).kind === 'unit' && known ? i + +((/ (\d+)$/.exec(part) || [0, 1])[1]) / 1000 : i; }; /* cùng phần thì theo số: Từ vựng, Từ vựng 02 */
  const LYT = 'Lý thuyết'; /* bài lý thuyết của Unit đứng trước các phần */
  const bareNo = s => String(s || '').replace(/ \d+$/, '');
  const draftName = d => { const t = progNo(d.program, d.group_label); return (t === P(d.program).name ? t + ' ' + d.group_label : t) + (d.part ? ' · ' + d.part : ''); };
  /* các nháp chưa đăng của chương trình đang xem, theo thứ tự trong cây */
  const waitOf = () => drafts.filter(d => !d.off && viewOf(d.program) === prog).sort((a, b) => a.group_order - b.group_order || ixn(a.program, a.part, -1) - ixn(b.program, b.part, -1) || a.id - b.id);
  /* ngày giao, hạn làm của một bài: mọi lớp cùng ngày thì ghi một lần, khác nhau thì ghi ngày gần nhất kèm +N, rê chuột xem từng lớp */
  const dm = d => { const x = new Date(String(d).length === 10 ? d + 'T00:00:00' : d); return pad(x.getDate()) + '/' + pad(x.getMonth() + 1); };
  const dayTx = k => { const x = new Date(k + 'T00:00:00'); return DAY[x.getDay()] + ', ' + dm(k); };
  const near = L => { const t = ymd(new Date()), u = [...new Set(L)].sort(), n = u.find(x => x.slice(0, 10) >= t) || u[u.length - 1]; return n ? [n, u.length - 1] : null; };
  const more = n => n ? ` <small>+${n}</small>` : '';
  function whenOf(ids) {
    const L = given.filter(x => ids.includes(x.assignment_id) && classes.some(k => k.id === x.class_id)), ds = near(L.flatMap(x => x.session_dates || [])), wk = !ds && near(L.map(x => x.week_start).filter(Boolean)), due = near(L.filter(x => x.due_at).map(x => { const d = new Date(x.due_at); return ymd(d); }));
    const tip = classes.map(k => { const z = L.filter(x => x.class_id === k.id), a = [...new Set(z.flatMap(x => x.session_dates || []))].sort().map(dayTx).join('; '), b = z.find(x => x.due_at), m = z.find(x => x.open_at && new Date(x.open_at) > new Date()); return z.length && (a || b || m) ? k.class_code + ': ' + [a, b && 'hạn ' + dm(b.due_at), m && 'mở lúc ' + openTx(m.open_at)].filter(Boolean).join(', ') : ''; }).filter(Boolean).join('\n');
    return `<span class="kho-when"${tip ? ` title="${esc(tip)}"` : ''}><span>${ds ? 'Giao ' + dm(ds[0]) + more(ds[1]) : wk ? 'Tuần ' + dm(wk[0]) + more(wk[1]) : ''}</span><span>${due ? 'Hạn ' + dm(due[0]) + more(due[1]) : ''}</span></span>`;
  }
  function renderKho() {
    const G = groupKho(items);
    drafts.forEach(d => { const g = (G[d.program] = G[d.program] || []); if (!g.some(x => x.label === d.group_label)) g.push({ label: d.group_label, order: d.group_order, items: [] }); });
    const IC = icRows(); IC.forEach(z => { const g = (G[z.program] = G[z.program] || []); if (!g.some(x => x.label === z.group_label)) g.push({ label: z.group_label, order: z.group_order, items: [] }); });
    const icIn = g => IC.filter(z => z.group_label === g.label && g.subs.some(u => u.p === z.program));
    const icChip = (L, n, ...xs) => { const h = xs.map(x => icOf(L, x)).find(Boolean); return h ? `<a class="kho-mode kho-ic" href="${esc(h.href)}" target="_blank" rel="noopener" aria-label="Mở In-class ${esc(n)}">In-class</a>` : ''; };
    const lyChip = (...xs) => { const h = xs.map(z => z && z.asg && z.asg.page_path || '').find(u => /soan\/de-(?:mock|practice)\.html\?(?:.*&)?ly=1/.test(u)); return h ? `<a class="kho-mode kho-ly" href="${esc(h.replace(/de-(?:mock|practice)\.html/, 'de-lesson.html') + '&s=0000')}" target="_blank" rel="noopener">Lý thuyết</a>` : ''; }; /* đề soạn có chế độ Lý thuyết */
    const icRest = g => { const L = icIn(g), used = new Set(g.items.map(x => (icOf(L, x) || {}).z)); return L.filter(z => !used.has(z)); };
    const draftsOf = g => drafts.filter(d => d.group_label === g.label && g.subs.some(u => u.p === d.program));
    const extra = Object.keys(G).filter(k => !PROGRAMS.some(p => p.code === k)).map(P);
    const all = PROGRAMS.concat(extra);
    if (!prog || !all.some(p => p.code === prog)) prog = (all.find(p => G[p.code]) || all[0]).code;
    prog = viewOf(prog); const nw = waitOf().length; $('btn-dang').hidden = !nw; $('btn-dang').textContent = 'Đăng nháp (' + nw + ')';
    /* ô Mock ở đầu trang: theo đuôi tên phần hoặc mã bài (Đề ôn tập có mã ...-Mock) */
    const isM = x => /(^| · )Mock$/.test(x.part || '') || /mock/i.test((x.asg || {}).assignment_code || '');
    const cnt = p => (G[p] || []).reduce((n, g) => n + g.items.length, 0);
    $('hd-item').textContent = items.length; $('hd-draft').textContent = drafts.filter(d => !d.off).length;
    const fams = [], fam = famOf(prog);
    all.forEach(p => { const f = famOf(p.code); let x = fams.find(y => y.f === f); if (!x) fams.push(x = { f, name: f === p.code ? p.name : f, codes: [] }); x.codes.push(p.code); });
    $('hd-mock').textContent = items.filter(isM).length; $('hd-ic').textContent = IC.length;
    LMSTile.mark(); $('kho').classList.toggle('is-flat', !!tile); if (tile) { flat(all, IC, isM); return; }
    $('kho-tabs').innerHTML = fams.map(x => `<button type="button" role="tab" data-prog="${esc(x.codes[0])}" aria-selected="${x.f === fam}">${esc(x.name)}</button>`).join('')
      + '<button type="button" class="kho-addprog" id="btn-addprog"><i data-lucide="plus" class="w-4 h-4"></i><span>Thêm chương trình</span></button>';
    /* điện thoại: cuộn dải chương trình tới mục đang chọn */
    const tb = $('kho-tabs'), on = tb.querySelector('[aria-selected="true"]'); if (on && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = on.offsetLeft - tb.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2;
    const sib = [...new Set(fams.find(y => y.f === fam).codes.map(viewOf))];
    $('kho-prog-name').innerHTML = sib.length > 1 ? `<span class="kho-sub" role="tablist" aria-label="Phần của ${esc(fam)}">${sib.map(k => `<button type="button" role="tab" data-prog="${esc(k)}" aria-selected="${k === prog}">${esc(tabOf(k))}</button>`).join('')}</span>` : esc(P(prog).name);
    const gs = viewGroups(prog, G), word = GROUP_WORD(prog);
    const nums = gs.map(g => { const m = /^(?:Unit|Đề|Bài tập) 0*(\d+)$/.exec(g.label); return m ? +m[1] : 0; });
    const next = Math.max(0, ...nums) + 1;
    const nextLabel = word === 'Chủ đề' ? '' : word + ' ' + pad(next);
    /* một hàng là một bài: bấm tên thì sửa (chọn Mock, Practice ngay trong cửa sổ), bấm nhãn thì xem trước, chưa có thì nhãn thành nút thêm */
    /* tên phần kèm số đề: Reading 09 */
    const partNo = (g, r) => { const m = /^Đề (\d+)$/.exec(g.label); return m && r.modes && !/\d$/.test(r.part) ? r.part + ' ' + m[1] : r.part; };
    /* đề soạn trên trang (nháp hay đã đăng) có nút Tải Word ngay ở hàng */
    const docOf = z => { const m = z && z.asg && /^soan\/.*[?&]d=(\d+)/.exec(z.asg.page_path || ''); return m ? +m[1] : 0; };
    const wordBtn = (id, n) => id ? `<button type="button" class="kho-mode kho-word" data-word="${id}" aria-label="Tải Word ${esc(n)}" title="Tải Word"><span>Tải Word</span><span>Word</span></button>` : '';
    /* tên bài bỏ chữ Unit, Review đã có ở đầu nhóm; chỉ còn đúng tên phần thì khỏi ghi lần hai */
    const own = (g, n) => { const t = n.startsWith(g.label + ' ') ? n.slice(g.label.length + 1) : n; return t || n; };
    const pairRow = (g, r) => { const M = r.modes.Mock, Q = r.modes.Practice;
      const slot = (t, o) => [g.label, g.order, o.part || r.part + ' · ' + t, o.order == null ? '' : o.order, r.p];
      const chip = (z, t, o) => !z ? `<button type="button" class="kho-mode is-add" data-slot="${esc(JSON.stringify(slot(t, o)))}" title="Thêm ${say(t)} cho ${esc(r.part)}">+ ${say(t)}</button>`
        : linkOf(z) ? `<a class="kho-mode" href="${esc(linkOf(z))}" target="_blank" rel="noopener" title="Xem trước ${say(t)}">${say(t)}</a>` : '<span></span>';
      return Array.from({ length: Math.max(M.list.length, Q.list.length) }, (_, i) => { const x = M.list[i], y = Q.list[i], nm = own(g, nameOf(x || y));
        const pair = esc(JSON.stringify([['Mock', x ? x.id : null, slot('Mock', M)], ['Practice', y ? y.id : null, slot('Practice', Q)]]));
        const edit = t => `<button type="button" class="kho-link" data-pair="${pair}" title="Sửa ${esc(nm)}">${esc(t)}</button>`;
        /* tên bài chỉ là tên phần kèm số đề (Reading 09, ĐGNL 13) thì không ghi lại lần hai */
        const key = t => t.replace(/ĐGNL/g, 'V-ACT').replace(/\s*\d+$/, '').trim().toLowerCase();
        const w = wordBtn(docOf(x) || docOf(y), partNo(g, r));
        return `<li class="is-pair${w ? ' has-word' : ''}"><span class="kho-part">${edit(partNo(g, r))}</span><span class="kho-name kho-pair">${chip(x, 'Mock', M)}${chip(y, 'Practice', Q)}${icChip(icIn(g), partNo(g, r), x, y) || '<span class="kho-noic"></span>'}<span class="kho-pname">${lyChip(x, y)}${key(nm) === key(r.part) ? '' : esc(nm)}</span></span>${whenOf([x, y].filter(Boolean).map(z => z.assignment_id))}${w}</li>`; }).join(''); };
    /* hàng kỹ năng còn trống: để trống ô Phần, chọn mã bài thì tự điền "Kỹ năng · Mock/Practice" */
    const slotOf = (g, r) => esc(JSON.stringify(r.modes ? [g.label, g.order, '', '', r.p] : [g.label, g.order, r.part, r.order, r.p]));
    const row = (g, r) => r.modes && r.list.length ? pairRow(g, r) : r.list.length ? r.list.map(x => `<li class="${docOf(x) ? 'has-word' : ''}${own(g, nameOf(x)) === r.part && !icChip(icIn(g), nameOf(x), x) ? ' no-nm' : ''}">${own(g, nameOf(x)) === r.part ? `<span class="kho-part"><button type="button" class="kho-link" data-edit="${x.id}" title="Sửa trong kho">${esc(r.part)}</button></span><span class="kho-name">` : `<span class="kho-part">${esc(r.part)}</span><span class="kho-name"><button type="button" class="kho-link" data-edit="${x.id}" title="Sửa trong kho">${esc(own(g, nameOf(x)))}</button>`}${icChip(icIn(g), nameOf(x), x)}</span>${whenOf([x.assignment_id])}
          ${linkOf(x) ? `<a class="icon-btn" href="${esc(linkOf(x))}" target="_blank" rel="noopener" aria-label="Xem trước" title="Xem trước"><i data-lucide="eye" class="w-4 h-4"></i></a>` : '<span></span>'}${wordBtn(docOf(x), r.part) || '<span></span>'}</li>`).join('')
      : `<li class="is-empty"><span class="kho-part">${esc(partNo(g, r))}</span><span class="kho-name"><button type="button" class="kho-add" data-slot="${slotOf(g, r)}">Chưa có bài</button></span><span></span>
          <button type="button" class="icon-btn" data-slot="${slotOf(g, r)}" aria-label="Thêm bài cho ${esc(r.part)}" title="Thêm bài"><i data-lucide="plus" class="w-4 h-4"></i></button></li>`;
    $('kho-list').innerHTML = gs.map(g => {
      const key = prog + '|' + g.label, on = open.has(key), slots = g.subs.flatMap(u => slotsOf(u.p, u.g).map(x => Object.assign(x, { p: u.p }))), filled = slots.filter(r => r.list.length).length, dr = draftsOf(g);
      return `<section class="kho-group${on ? ' is-open' : ''}${g.items.length ? '' : ' is-blank'}">
        <div class="kho-ghead"><button type="button" class="kho-toggle" data-key="${esc(key)}" aria-expanded="${on}"><i data-lucide="chevron-right" class="w-4 h-4"></i><span class="kho-gname">${esc(titled(prog, g.label))}</span><span class="kho-count">${slots.length ? filled + '/' + slots.length + ' phần' : 'Chưa có bài'}</span>${on ? '' : whenOf(g.items.map(x => x.assignment_id))}${dr.some(d => !d.off) ? '<span class="tag">Nháp</span>' : ''}${dr.some(d => d.off) ? '<span class="tag">Đã gỡ</span>' : ''}</button>
        <button type="button" class="btn-soft kho-assign" data-seen="${esc(key)}"${g.items.some(x => x.assignment_id) ? '' : ' disabled'}><i data-lucide="users" class="w-4 h-4"></i><span>Đã giao</span></button>
        <button type="button" class="btn-soft kho-assign" data-assign="${esc(key)}"${g.items.length ? '' : ' disabled'}><i data-lucide="send" class="w-4 h-4"></i><span>Giao</span></button></div>
        ${on ? `<ul class="kho-items">${[...dr.map(d => [ixn(d.program, d.part, -1), `<li class="is-pair has-word kho-draft"><span class="kho-part">${esc(P(d.program).kind === 'unit' && d.part ? d.part : draftName(d))}</span><span class="kho-name kho-pair"><span class="tag">${d.off ? 'Đã gỡ' : 'Nháp'}</span><a class="kho-mode" style="margin:0" href="#soan=${d.id}">${d.off ? 'Mở đề' : 'Soạn tiếp'}</a>${d.off ? '' : `<button type="button" class="kho-mode kho-kill" data-kill="${d.id}" aria-label="Xóa nháp ${esc(draftName(d))}">Xóa nháp</button>`}</span>${wordBtn(d.id, draftName(d))}</li>`]), ...slots.filter(r => r.list.length || !dr.some(d => d.program === r.p && (r.modes || bareNo(d.part) === r.part))).map(r => [ixn(r.p, r.part, 999), row(g, r)])].sort((a, b) => a[0] - b[0]).map(z => z[1]).join('')}
          ${icRest(g).map(z => `<li class="is-pair"><span class="kho-part">${esc(String(z.part || '').replace(/ ?·? ?In-class$/, '') || 'In-class')}</span><span class="kho-name">${esc(cleanName(z.title))}<a class="kho-mode kho-ic" href="${esc(icHref(z.url))}" target="_blank" rel="noopener">In-class</a></span></li>`).join('')}
          <li class="is-empty"><span class="kho-part"></span><span class="kho-name"><button type="button" class="kho-add" data-slot="${esc(JSON.stringify([g.label, g.order, '', '', g.subs[0].p]))}">Thêm phần khác</button></span><span></span><button type="button" class="icon-btn" data-slot="${esc(JSON.stringify([g.label, g.order, '', '', g.subs[0].p]))}" aria-label="Thêm phần khác" title="Thêm phần khác"><i data-lucide="plus" class="w-4 h-4"></i></button></li></ul>` : ''}
      </section>`;
    }).join('') + (P(prog).kind === 'unit' ? '' : `<button type="button" class="btn-soft kho-newgroup" data-slot="${esc(JSON.stringify([nextLabel, next * 10, '', '', prog]))}"><i data-lucide="plus" class="w-4 h-4"></i><span>Thêm ${word.toLowerCase()}</span></button>`);
    lucide.createIcons(); if (!$('kho').hidden) fitList();
  }

  /* bấm một ô số: mọi file loại đó của mọi chương trình, mỗi file một hàng, không cần chọn chương trình (Bảo yêu cầu 28/12/2026) */
  function flat(all, IC, isM) {
    const L = tile === 'draft' ? drafts.filter(d => !d.off) : tile === 'ic' ? IC : tile === 'mock' ? items.filter(isM) : items, by = {}; L.forEach(x => (by[x.program] = by[x.program] || []).push(x));
    $('kho-prog-name').innerHTML = `${{ all: 'Bài trong kho', mock: 'Test', ic: 'In-class', draft: 'Nháp' }[tile]}<button type="button" class="kho-link kf-back">Xem theo chương trình</button>`;
    const name = p => tabOf(p) === tabOf('TN') ? P(p).name : tabOf(p), brief = p => name(p).replace('Global Success ', 'GS'), end = (x, h, t) => h ? `<a class="kho-mode" href="${esc(h)}" target="_blank" rel="noopener" aria-label="Mở ${esc(t)}">Mở</a>` : '';
    const act = (x, t) => tile === 'draft' ? `<a class="kho-mode" href="#soan=${x.id}">Soạn tiếp</a><button type="button" class="kho-mode kho-kill" data-kill="${x.id}" aria-label="Xóa nháp ${esc(t)}">Xóa nháp</button>` : end(x, tile === 'ic' ? icHref(x.url) : linkOf(x), t);
    /* một danh sách liền, mỗi hàng ghi đủ chương trình, Đề hay Unit, tên bài (Bảo chọn Bộ 2, 28/12/2026) */
    const kindOf = x => tile === 'draft' ? 'Nháp' : tile === 'ic' ? 'In-class' : (/(Mock|Practice)$/.exec(x.part || '') || [])[1] || (isM(x) ? 'Mock' : '');
    const rows = all.filter(p => by[p.code]).flatMap(p => by[p.code].sort((a, b) => a.group_order - b.group_order || (a.part_order || 0) - (b.part_order || 0) || a.id - b.id));
    $('kho-list').innerHTML = rows.length ? `<ul class="kf">${rows.map(x => {
      const t = tile === 'draft' ? x.part || draftName(x) : tile === 'ic' ? cleanName(x.title) : nameOf(x).replace(x.group_label + ' ', ''), rest = [x.group_label, t].filter((v, i, l) => v && l.indexOf(v) === i).join(' · '), full = name(x.program) + ' · ' + rest, tx = `<span class="kf-lg">${esc(full)}</span><span class="kf-sm">${esc(brief(x.program) + ' · ' + rest)}</span>`, ed = tile === 'mock' || tile === 'all';
      return `<li><span class="kf-n" title="${esc(full)}">${ed ? `<button type="button" class="kho-link" data-edit="${x.id}" title="Sửa trong kho">${tx}</button>` : tx}</span><span class="kf-k">${say(kindOf(x))}</span>${ed ? whenOf([x.assignment_id]) : '<span class="kho-when"></span>'}<span class="kf-a">${act(x, t)}</span></li>`; }).join('')}</ul>` : `<p class="kho-empty">${tile === 'draft' ? 'Không có nháp nào.' : 'Chưa có bài.'}</p>`;
    lucide.createIcons(); if (!$('kho').hidden) fitList();
  }

  /* ---------- thêm / sửa trong kho ---------- */
  function suggestFor(s) {
    s = String(s || '').toLowerCase(); let m;
    const mpi = /-mock\b|mock/.test(s) ? 'Mock' : /-practice\b|practice/.test(s) ? 'Practice' : /inclass|in-class/.test(s) ? 'In-class' : '';
    if ((m = /ielts0*(\d+)-(reading|listening|writing|speaking)/.exec(s))) return { program: 'IE', group_label: 'Đề ' + pad(m[1]), group_order: +m[1] * 10, part: mpi === 'In-class' ? 'In-class' : m[2][0].toUpperCase() + m[2].slice(1) + (mpi ? ' · ' + mpi : '') };
    if ((m = /ielts0*(\d+)\D*(?:inclass|in-class)/.exec(s))) return { program: 'IE', group_label: 'Đề ' + pad(m[1]), group_order: +m[1] * 10, part: 'In-class' };
    if ((m = /ac12-(tn|dgnl)-0*(\d+)/.exec(s))) return { program: m[1].toUpperCase(), group_label: 'Đề ' + pad(m[2]), group_order: +m[2] * 10, part: mpi };
    if ((m = /toeic0*(\d+)/.exec(s))) return { program: 'TO', group_label: 'Đề ' + pad(m[1]), group_order: +m[1] * 10, part: mpi };
    if ((m = /gs(6|7|8|9|10|11|12)\D*u(?:nit)?0*(\d+)/.exec(s))) return { program: 'GS' + m[1], group_label: 'Unit ' + pad(m[2]), group_order: +m[2] * 10, part: '' };
    return {};
  }
  function fillLists() {
    const p = $('ad-prog').value, have = new Set(items.map(x => x.assignment_id).filter(Boolean)), cur = Number($('ad-form').dataset.asg || 0);
    $('ad-asg-list').innerHTML = asgs.filter(a => !have.has(a.id) || a.id === cur).map(a => `<option value="${esc(a.assignment_code)}">${esc(a.assignment_name || '')}</option>`).join('');
    $('ad-group-list').innerHTML = [...new Set(items.filter(x => x.program === p).map(x => x.group_label))].map(g => `<option value="${esc(g)}">`).join('');
    $('ad-part-list').innerHTML = (isReview($('ad-group').value) ? REVIEW_PARTS : partsOf(p)).map(x => `<option value="${esc(x)}">`).join('');
    $('ad-group').placeholder = GROUP_WORD(p) + ' 01';
  }
  function setSrc(v) { $('ad-form').dataset.src = v; $('ad-src-asg').hidden = v !== 'asg'; $('ad-src-url').hidden = v !== 'url'; document.querySelectorAll('[name=ad-src]').forEach(r => { r.checked = r.value === v; }); }
  /* Mock và Practice của cùng một bài: chuyển qua lại bằng nhãn ở đầu cửa sổ, đang sửa dở thì hỏi trước */
  let pair = null, was = '';
  const adVals = () => JSON.stringify(['ad-code', 'ad-url', 'ad-utitle', 'ad-prog', 'ad-group', 'ad-gorder', 'ad-part', 'ad-porder'].map(i => $(i).value).concat($('ad-form').dataset.src));
  function openPair(list, t) {
    const m = list.find(z => z[0] === t) || list.find(z => z[1]); openAdd(m[1], m[1] ? null : m[2]);
    pair = list; $('ad-modes').hidden = false;
    $('ad-modes').innerHTML = `<span class="kho-sub" role="tablist" aria-label="Chế độ">${list.map(z => `<button type="button" role="tab" data-mode="${z[0]}" aria-selected="${z === m}">${z[1] ? '' : '+ '}${say(z[0])}</button>`).join('')}</span>`;
  }
  async function pickMode(e) {
    const b = e.target.closest('[data-mode]'); if (!b || busy || b.getAttribute('aria-selected') === 'true') return;
    if (adVals() !== was && !await LMS.confirm('Qua ' + say(b.dataset.mode) + ' sẽ mất phần vừa sửa chưa lưu.')) return;
    openPair(pair, b.dataset.mode);
  }
  function openAdd(id, pre) {
    pair = null; $('ad-modes').hidden = true;
    const f = $('ad-form'), x = id ? items.find(y => y.id === id) : null;
    f.reset(); $('ad-err').textContent = ''; f.dataset.id = x ? x.id : ''; f.dataset.asg = x && x.assignment_id ? x.assignment_id : '';
    $('ad-title').textContent = x ? 'Sửa bài trong kho' : 'Thêm vào kho'; $('ad-del').hidden = !x; const sd = x && x.asg && /^soan\/.*[?&]d=(\d+)/.exec(x.asg.page_path || ''); $('ad-soan').hidden = !sd && !(pre && !/In-class$/.test(pre[2])); $('ad-soan').textContent = sd ? 'Sửa nội dung' : 'Soạn bài'; $('ad-form').classList.toggle('is-slot', !x && !!pre && !!pre[0] && !!pre[2]); $('ad-soan').dataset.d = sd ? sd[1] : ''; /* đề soạn ở đây thì mở lại màn hình soạn */
    $('ad-prog').value = x ? x.program : ((pre && pre[4]) || prog || 'IE');
    setSrc(x && x.url ? 'url' : 'asg');
    if (x) {
      $('ad-code').value = x.asg ? x.asg.assignment_code : ''; $('ad-url').value = x.url || ''; $('ad-utitle').value = x.title || '';
      $('ad-group').value = x.group_label; $('ad-gorder').value = x.group_order; $('ad-part').value = x.part; $('ad-porder').value = x.part_order;
    } else if (pre) {
      $('ad-group').value = pre[0]; $('ad-gorder').value = pre[1]; $('ad-part').value = pre[2]; $('ad-porder').value = pre[3];
      if (/In-class$/.test(pre[2])) setSrc('url');
    }
    fillLists(); $('dlg-add').hidden = false; $('ad-code').focus(); was = adVals();
  }
  function applySuggest(src) {
    const s = suggestFor(src); if (!s.program) return;
    $('ad-prog').value = s.program; fillLists();
    if (!$('ad-group').value) { $('ad-group').value = s.group_label; $('ad-gorder').value = s.group_order; }
    if (!$('ad-part').value && s.part) { $('ad-part').value = s.part; const i = partsOf(s.program).indexOf(s.part); if (i >= 0) $('ad-porder').value = i + 1; }
  }
  async function addToKho(row, id) {
    const r = id ? await c.from('library_items').update(row).eq('id', id) : await c.from('library_items').insert(row);
    if (r.error && r.error.code === '23505') return { error: { message: 'Bài này đã có trong kho.' } };
    return r;
  }
  async function saveAdd(ev) {
    ev.preventDefault(); if (busy) return;
    const f = $('ad-form'), err = $('ad-err'), src = f.dataset.src, id = Number(f.dataset.id || 0) || null;
    const row = { program: $('ad-prog').value, group_label: $('ad-group').value.trim(), group_order: Number($('ad-gorder').value || 0), part: $('ad-part').value.trim(), part_order: Number($('ad-porder').value || 0), assignment_id: null, url: null, title: null };
    if (!row.group_label || !row.part) { err.textContent = 'Điền nhóm và phần.'; return; }
    if (src === 'asg') {
      const a = asgs.find(x => x.assignment_code === $('ad-code').value.trim());
      if (!a) { err.textContent = 'Không tìm thấy bài có mã này (bài phải đăng ký trước và đang bật).'; return; }
      row.assignment_id = a.id;
    } else {
      row.url = $('ad-url').value.trim(); row.title = $('ad-utitle').value.trim() || null;
      if (!row.url) { err.textContent = 'Dán link In-class.'; return; }
    }
    busy = true; err.textContent = '';
    try { const r = await addToKho(row, id); if (r.error) { err.textContent = LMS.friendlyError(r.error); return; } } finally { busy = false; }
    prog = row.program; open.add(viewOf(row.program) + '|' + row.group_label);
    $('dlg-add').hidden = true; await load(); LMS.toast(id ? 'Đã sửa trong kho.' : 'Đã thêm vào kho.');
  }
  async function delAdd() {
    const id = Number($('ad-form').dataset.id || 0); if (!id) return;
    if (!await LMS.confirm('Bỏ bài khỏi kho? Kết quả của học viên vẫn giữ.')) return;
    const r = await c.from('library_items').delete().eq('id', id);
    if (r.error) { $('ad-err').textContent = LMS.friendlyError(r.error); return; }
    $('dlg-add').hidden = true; await load(); LMS.toast('Đã bỏ khỏi kho.');
  }

  /* ---------- chương trình (thêm, sửa) ---------- */
  function progOptions() { $('ad-prog').innerHTML = PROGRAMS.map(p => `<option value="${esc(p.code)}">${esc(/^GS\d+X$/.test(p.code) ? 'Extra Exercises ' + p.code.replace(/\D/g, '').padStart(2, '0') : /^GS\d+$/.test(p.code) ? tabOf(p.code) : p.name)}</option>`).join(''); }
  let pgF = null, pgBusy = 0; /* pgF: khung vừa đọc từ tài liệu; pgBusy: lượt đang đọc */
  function syncProgForm() { $('pg-units-wrap').hidden = !/^(unit|de)$/.test($('pg-kind').value) || !(pgF || $('pg-units').value); $('pg-rev-wrap').hidden = $('pg-kind').value !== 'unit'; $('pg-count-wrap').hidden = /^(topic|ex)$/.test($('pg-kind').value); }
  function openProg(code) {
    const f = $('pg-form'), x = code ? PROGRAMS.find(p => p.code === code) : null;
    f.reset(); f.dataset.code = x ? x.code : ''; $('pg-err').textContent = ''; pgF = null; pgBusy = 0; pgLock(false); $('pg-say').hidden = true;
    $('pg-units').value = x && names[x.code] ? unitLines(names[x.code], x.count) : '';
    $('pg-title').textContent = x ? 'Sửa chương trình' : 'Thêm chương trình';
    $('pg-code').value = x ? x.code : ''; $('pg-code').disabled = !!x;
    $('pg-name').value = x ? x.name : ''; $('pg-kind').value = x ? x.kind : 'unit'; $('pg-count').value = x ? x.count : 10;
    $('pg-parts').value = x ? (x.parts || []).join('\n') : ''; $('pg-rev').checked = x ? !!x.reviews : false;
    const used = x && items.some(i => i.program === x.code); $('pg-del').hidden = !x || used;
    const sib = x && DUO.includes(x.code) ? DUO.filter(k => PROGRAMS.some(p => p.code === k)) : []; $('pg-sib-wrap').hidden = sib.length < 2;
    $('pg-sib').innerHTML = sib.map(k => `<option value="${esc(k)}"${k === x.code ? ' selected' : ''}>${esc(P(k).name)}</option>`).join('');
    syncProgForm(); $('dlg-prog').hidden = false; (x ? $('pg-name') : $('pg-code')).focus();
  }
  const unitLines = (N, n) => Array.from({ length: Math.max(n, ...Object.keys(N).map(Number)) }, (_, i) => N[i + 1] || '').join('\n').trimEnd();
  function pgLock(on) { $('pg-up').disabled = on; $('pg-form').querySelector('[type=submit]').disabled = on; $('pg-up').textContent = on ? 'Đang đọc' : 'Tải tài liệu'; }
  /* Tải tài liệu: đọc sách, mục lục ra số Unit, tên Unit, các phần; ô Bảo đã điền thì giữ. File không được lưu, chỉ lưu khung */
  const readProgs = async l => { if (l.length) readProg((await getEditor()).gather(l)[0]); };
  async function readProg(file) {
    if (!file || $('pg-up').disabled) return; const my = pgBusy = Date.now(), say = $('pg-say'), err = $('pg-err'), gone = () => my !== pgBusy || $('dlg-prog').hidden; err.textContent = '';
    if (!file.pics && !/\.(pdf|docx)$/i.test(file.name)) { err.textContent = 'Chỉ nhận PDF, Word (.docx) hoặc ảnh.'; return; }
    pgLock(true); say.hidden = false; say.textContent = 'Đang đọc ' + file.name;
    try {
      const v = await (await getEditor()).outlineOf(file, (k, all) => { if (!gone()) say.textContent = 'Đang đọc trang ' + k + '/' + all; }, t => { if (!gone()) say.textContent = t; }, gone); if (gone()) return;
      if (!v) { say.hidden = true; err.textContent = 'Không thấy Unit, Đề nào đánh số từ 1 trong file này.'; return; }
      const had = !!$('pg-form').dataset.code, stem = file.name.normalize('NFC').replace(/\.\w+$/, '').replace(/[_]+/g, ' ').replace(/\b(?:SB|WB|student'?s? book|workbook|pdf)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      if (!had) { if (!$('pg-name').value.trim()) $('pg-name').value = stem.slice(0, 40); if (!$('pg-code').value.trim()) { const w = /(?:^|\s)([A-Z][A-Z0-9]{1,11})(?=\s|$)/.exec(stem), k = (w ? w[1] : stem.normalize('NFD').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]/g, '')).toUpperCase().slice(0, 12); if (!PROGRAMS.some(p => p.code === k)) $('pg-code').value = k; } $('pg-kind').value = v.kind; $('pg-count').value = v.count; if (!$('pg-parts').value.trim()) $('pg-parts').value = (v.kind === 'de' ? ['Mock', 'Practice'] : v.parts).join('\n'); }
      pgF = v; const n = v.units.filter(u => u.title).length, t = v.units.reduce((k, u) => k + u.vocab.length, 0); $('pg-units').value = unitLines(Object.fromEntries(v.units.filter(u => u.title).map(u => [u.n, u.title])), 0); syncProgForm();
      say.textContent = v.count + (v.kind === 'de' ? ' đề' : ' Unit') + ', ' + n + ' có tên' + (t ? ', ' + t + ' từ vựng' : '') + '. Xem lại rồi bấm Lưu.';
    } catch (e) { if (!gone()) { say.hidden = true; err.textContent = e.message === 'ocr_off' ? '' : /^ocr_/.test(e.message) ? 'File này' + window.GBExamOcr.SAY[e.message] : e.message === 'pass' ? 'File có mật khẩu, gỡ rồi tải lại.' : /^Không tải được/.test(e.message) ? e.message : 'Không đọc được file này.'; } }
    finally { if (my === pgBusy) pgLock(false); }
  }
  /* tên Unit Bảo sửa trong ô thì theo ô; từ vựng, ngữ pháp trong khung cũ giữ nguyên */
  async function saveUnits(x) {
    if (!/^(unit|de)$/.test(x.kind)) return; const L = $('pg-units').value.split('\n').map(t => t.trim().slice(0, 80)); if (!pgF && L.join('\n').trimEnd() === (names[x.code] ? unitLines(names[x.code], x.count) : '')) return;
    const ed = await getEditor(), was = pgF || await ed.frameNow(x.code) || { units: [] }, n = Math.min(30, Math.max(L.length, ...was.units.map(u => u.n)));
    await ed.saveFrame(x.code, { ...was, units: Array.from({ length: n }, (_, i) => ({ ...(was.units.find(u => u.n === i + 1) || { n: i + 1 }), title: L[i] || '' })) });
  }
  async function saveProgList(list) {
    const r = await c.from('app_settings').upsert({ key: 'library_programs', value: list });
    if (r.error) return r; PROGRAMS = list; progOptions(); return {};
  }
  async function saveProg(ev) {
    ev.preventDefault(); if (busy) return;
    const f = $('pg-form'), err = $('pg-err'), old = f.dataset.code;
    const x = { code: (old || $('pg-code').value.trim().toUpperCase()), name: $('pg-name').value.trim(), kind: $('pg-kind').value,
      count: /^(topic|ex)$/.test($('pg-kind').value) ? 0 : Math.max(0, Math.min(60, Number($('pg-count').value || 0))),
      parts: [...new Set($('pg-parts').value.split('\n').map(t => t.trim()).filter(Boolean))], reviews: $('pg-kind').value === 'unit' && $('pg-rev').checked };
    if (!/^[A-Z0-9]{1,12}$/.test(x.code)) { err.textContent = 'Mã chỉ gồm chữ không dấu và số, tối đa 12 ký tự (ví dụ KET, PET).'; return; }
    if (!old && PROGRAMS.some(p => p.code === x.code)) { err.textContent = 'Đã có chương trình mã ' + x.code + '.'; return; }
    if (!x.name) { err.textContent = 'Điền tên chương trình.'; return; }
    const list = old ? PROGRAMS.map(p => p.code === old ? x : p) : PROGRAMS.concat([x]);
    busy = true; err.textContent = '';
    try { const r = await saveProgList(list); if (r.error) { err.textContent = LMS.friendlyError(r.error); return; } try { await saveUnits(x); } catch (e) { $('pg-form').dataset.code = x.code; $('pg-code').disabled = true; err.textContent = 'Đã lưu chương trình, chưa lưu được tên Unit. Bấm Lưu lại.'; return; } } finally { busy = false; }
    prog = x.code; $('dlg-prog').hidden = true; renderKho(); LMS.toast(old ? 'Đã sửa chương trình.' : 'Đã thêm chương trình ' + x.name + '.');
  }
  async function delProg() {
    const code = $('pg-form').dataset.code; if (!code || items.some(i => i.program === code)) return;
    if (!await LMS.confirm('Xoá chương trình ' + P(code).name + ' khỏi kho? Chương trình này chưa có bài nào.')) return;
    const r = await saveProgList(PROGRAMS.filter(p => p.code !== code));
    if (r.error) { $('pg-err').textContent = LMS.friendlyError(r.error); return; }
    prog = ''; $('dlg-prog').hidden = true; renderKho(); LMS.toast('Đã xoá chương trình.');
  }

  /* ---------- giao bài ---------- */
  let asgGroup = null;
  /* mọi lựa chọn trong hộp là nút: đậm là được chọn, nhạt là không (ô checkbox vẫn có bên trong, chỉ ẩn đi) */
  const pickBtn = (val, text, on, attr) => `<label class="as-pick"><input type="checkbox" value="${esc(val)}"${on ? ' checked' : ''}${attr || ''}><span>${esc(text)}</span></label>`;
  const pickT = (val, text, on, attr) => `<label class="as-t"><input type="checkbox" value="${esc(val)}"${on ? ' checked' : ''}${attr || ''}><span>${esc(text)}</span></label>`;
  /* Bài sẽ giao: mỗi kỹ năng hoặc mỗi bài một hàng, nút Mock và Practice thẳng cột.
     Phần "Kỹ năng · Mock" lấy tên kỹ năng, phần chỉ "Mock" lấy tên chương trình, còn lại (Đề cương, Đề ôn tập) lấy tên bài và loại ở cuối tên; không rõ loại thì một nút "Giao" */
  function rowOf(x) {
    const part = x.part || '', m = /^(?:(.*) · )?(Mock|Practice)$/.exec(part); if (m) return [m[1] || progNo(x.program, x.group_label), m[2]];
    const t = /(Mock|Practice)(?: test)?\s*$/i.exec((x.asg && x.asg.assignment_name) || ''); return t ? [nameOf(x), /^m/i.test(t[1]) ? 'Mock' : 'Practice'] : null;
  }
  function skillRows(list) {
    const by = new Map(), rest = [];
    list.forEach(x => { const m = rowOf(x); if (!m) return rest.push(x); if (!by.has(m[0])) by.set(m[0], { Mock: [], Practice: [] }); by.get(m[0])[m[1]].push(x); });
    const cell = (k, t, xs) => `<span class="as-cell">${xs.map(x => pickT(x.id, say(t), true, ` aria-label="${esc(k + ' ' + say(t))}" title="${esc(nameOf(x))}"`)).join('')}</span>`;
    return [...by].map(([k, m]) => `<div class="as-skill" data-k="${esc(k)}"><span class="as-sname">${esc(k)}</span>${cell(k, 'Mock', m.Mock)}${cell(k, 'Practice', m.Practice)}</div>`).join('')
      + rest.map(x => `<div class="as-skill" data-k="${esc(nameOf(x) || x.part)}"><span class="as-sname">${esc(x.part)} <small>${esc(nameOf(x))}</small></span><span class="as-cell as-one">${pickT(x.id, 'Giao', true, ` aria-label="${esc(x.part + ' ' + nameOf(x))}"`)}</span></div>`).join('');
  }
  /* Hộp Giao bài làm lần lượt (Bảo yêu cầu 28/12/2026): Bài, Lớp, Học sinh, Buổi học, Hạn làm, Giờ mở. Mỗi lần mở một phần, phần còn lại thu một hàng có tóm tắt, bấm hàng nào mở phần đó.
     Lớp đang giao đã chọn và điền sẵn, không đụng vào thì bấm Lưu vẫn giữ nguyên; chỉ ghi lớp có thay đổi. Bỏ lớp đang giao là bỏ giao, có hỏi trước */
  const NTH = [[1, 'Buổi tới của lớp', true], [2, 'Buổi sau nữa'], [0, 'Chưa gắn buổi học']], OFF = ['cancel', 'holiday', 'cancel_free'];
  let stus = [], excl = new Set(), ticks = new Map(), R = {}, days = {}, step = '', others = false, all = {}, ready = false;
  let moreP = {}; /* chương trình gắn thêm của từng lớp */
  const progsOfClass = code => { const u = String(code || '').toUpperCase(), m = /^AC0*(\d+)/.exec(u); return m ? ['GS' + +m[1]].concat(+m[1] === 12 ? ['TN', 'DGNL'] : []) : /^IE/.test(u) ? ['IE'] : /^TO/.test(u) ? ['TO'] : /^GT/.test(u) ? ['GT'] : []; };
  const pickedItems = () => { const on = new Set([...document.querySelectorAll('#as-items input:checked')].map(i => Number(i.value))); return asgGroup.items.filter(x => x.assignment_id && on.has(x.id)); };
  async function loadDays(ids) { /* các buổi chưa hủy của từng lớp, từ thứ Hai tuần này tới 6 tuần sau; hai buổi cùng ngày tính một */
    const a = monOf(new Date()), b = new Date(a); b.setDate(b.getDate() + 48);
    const L = await pageAll(() => c.from('sessions').select('id,class_id,session_date,status').in('class_id', ids).gte('session_date', ymd(a)).lte('session_date', ymd(b)).order('session_date').order('id')), o = {};
    L.filter(x => !OFF.includes(x.status)).forEach(x => { const d = o[x.class_id] = o[x.class_id] || []; if (!d.includes(x.session_date)) d.push(x.session_date); }); return o;
  }
  const nth = (id, n) => { const t = ymd(new Date()), d = n ? (days[id] || []).filter(x => x >= t)[n - 1] : null; return d ? 's:' + d : ''; };
  const slotOfRow = x => (x.session_dates || []).length ? 's:' + [...x.session_dates].sort().join(',') : x.week_start ? 'w:' + x.week_start : '';
  const endOfDay = (d, old) => { if (!d) return null; const t = old ? new Date(old) : null; return new Date(d + 'T' + (t ? pad(t.getHours()) + ':' + pad(t.getMinutes()) : '23:59') + ':00').toISOString(); };
  const valOf = v => v[0] === 's' ? { session_dates: v.slice(2).split(','), week_start: ymd(monOf(new Date(v.slice(2, 12) + 'T00:00:00'))) } : v[0] === 'w' ? { session_dates: [], week_start: v.slice(2) } : { session_dates: [], week_start: null };
  /* đọc lại tình trạng từng lớp theo các bài đang tick; lớp Bảo đã sửa trong cửa sổ thì giữ phần sửa */
  function readRows() {
    const ids = new Set(pickedItems().map(x => x.assignment_id)), hw = new Set(pickedItems().filter(x => x.asg.kind === 'homework').map(x => x.assignment_id));
    classes.forEach(k => {
      const L = given.filter(x => x.class_id === k.id && ids.has(x.assignment_id)), d = [...new Set(L.filter(x => hw.has(x.assignment_id)).map(x => x.due_at || ''))], o = R[k.id] = R[k.id] || {};
      const m = [...new Set(L.map(x => x.open_at || ''))]; o.m0 = m.length > 1 ? 'mix' : m[0] || ''; if (!o.tM) o.m = o.m0; o.was = L.length > 0; o.d0 = d.length > 1 ? 'mix' : d[0] || '';
      if (!o.tOn) o.on = o.was; if (!o.tD) o.d = o.d0; o.sl = o.sl || {};
      skills().forEach(([n, xs]) => { const a = new Set(xs.map(x => x.assignment_id)), z = o.sl[n] = o.sl[n] || {}; if (!z.t) z.ds = [...new Set(L.filter(x => a.has(x.assignment_id)).flatMap(x => x.session_dates || []))].sort(); });
      if (ready && o.on && !o.was) fill(k, true);
    });
  }
  /* ---------- Buổi học (Bảo duyệt mẫu 28/12/2026): mỗi buổi trong lịch của lớp một hàng, chọn kỹ năng, phần học buổi đó. R[lớp].sl[kỹ năng] = { ds: các ngày, t: Bảo đã đổi }.
     Mock và Practice cùng kỹ năng đi chung; một kỹ năng học được nhiều buổi nhưng phải cùng một tuần, vì mỗi dòng assignment_classes chỉ có một week_start */
  let wk = '', exp = '';
  const kOf = x => { const m = rowOf(x); return m ? m[0] : nameOf(x) || x.part; }, wkOf = d => ymd(monOf(new Date(d + 'T00:00:00'))), plus = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
  const skills = () => { const m = new Map(); pickedItems().forEach(x => { const n = kOf(x); if (!m.has(n)) m.set(n, []); m.get(n).push(x); }); return [...m]; };
  const lackOf = k => skills().map(x => x[0]).filter(n => !R[k.id].sl[n].ds.length);
  /* các buổi còn tới của lớp trong tuần đang xem; auto: tuần đó hết buổi thì lấy tuần kế có buổi */
  const comingOf = (k, auto) => { const L = (days[k.id] || []).filter(d => d >= ymd(new Date())), a = L.filter(d => wkOf(d) === wk); return a.length || !auto || !L.length ? a : L.filter(d => wkOf(d) === wkOf(L.find(x => x > wk) || L[0])); };
  /* chia bài chưa gắn vào các buổi theo thứ tự; bài đã gắn thì giữ */
  function fill(k, auto) {
    const D = comingOf(k, auto), S = skills(); if (!D.length) return;
    S.forEach(([n], i) => { const z = R[k.id].sl[n]; if (z.ds.length || auto && z.t) return; z.ds = [D[Math.floor(i * D.length / S.length)]]; z.t = true; });
  }
  function drawSlots() {
    const L = picked(), S = skills().map(x => x[0]), t0 = ymd(monOf(new Date())), flat = S.length <= 3 && S.every(n => n.length <= 9), nav = (n, t, off) => `<button type="button" class="as-lk" data-wk="${n}" aria-label="${t}"${off ? ' disabled' : ''}>${n < 0 ? '‹' : '›'}</button>`;
    const go = (id, t, off) => `<button type="button" class="as-lk" data-fill="${id}" aria-label="Chia theo lịch cho ${esc(t)}"${off ? ' disabled title="Tuần này không còn buổi nào"' : ''}>Chia theo lịch</button>`;
    let h = `<div class="as-wk">${nav(-1, 'Tuần trước', wk <= t0)}<b aria-live="polite">${wk === t0 ? 'Tuần này, ' : wk === plus(t0, 7) ? 'Tuần sau, ' : 'Tuần '}${dm(wk)} – ${dm(plus(wk, 6))}</b>${nav(1, 'Tuần sau', wk >= plus(t0, 42))}</div>`;
    const lacks = L.filter(k => lackOf(k).length); if (L.length > 1 && lacks.length) h += `<div class="as-bh as-all"><b>Mọi lớp</b><span></span>${go('all', 'mọi lớp', !lacks.some(k => comingOf(k).length))}</div>`;
    h += L.map(k => {
      const sl = R[k.id].sl, lack = lackOf(k), far = S.filter(n => sl[n].ds.length && !sl[n].ds.some(d => wkOf(d) === wk)), D = [...new Set((days[k.id] || []).concat(S.flatMap(n => sl[n].ds)).filter(d => wkOf(d) === wk))].sort();
      const st = lack.length === S.length ? 'Chưa gắn buổi' : lack.length ? 'Chưa gắn: ' + lack.join(', ') : far.length ? 'Tuần khác: ' + far.map(n => n + ' ' + dm(sl[n].ds[0])).join(', ') : 'Đã gắn đủ';
      const tg = d => S.map((n, i) => pickT(d + '|' + i, n, sl[n].ds.includes(d), ` aria-label="${esc(k.class_code + ', ' + dayTx(d) + ', ' + n)}"`)).join('');
      return `<div class="as-cl" data-cls="${k.id}"><div class="as-bh"><b>${esc(k.class_code)}</b><span class="${lack.length ? 'w' : ''}" title="${esc(st)}">${esc(st)}</span>${lack.length ? go(k.id, k.class_code, !comingOf(k).length) : ''}</div>` + (D.map(d => {
        if (flat) return `<div class="as-br"><span>${dayTx(d)}</span>${tg(d)}</div>`;
        const on = S.filter(n => sl[n].ds.includes(d)), key = k.id + '|' + d, up = exp === key;
        return `<div class="as-br as-bm"><span>${dayTx(d)}</span><span class="${on.length ? '' : 'no'}" title="${esc(on.join(', '))}">${esc(on.join(', ')) || 'Chưa có bài'}</span><button type="button" class="as-lk" data-exp="${key}" aria-expanded="${up}" aria-label="${up ? 'Xong' : 'Chọn bài'}, ${esc(k.class_code)}, ${dayTx(d)}">${up ? 'Xong' : 'Chọn'}</button></div>${up ? `<div class="as-bl">${tg(d)}</div>` : ''}`;
      }).join('') || '<div class="as-br as-b0">Lớp không có buổi nào</div>') + '</div>';
    }).join('');
    $('as-slots').innerHTML = h;
  }
  const dueTx = d => d === 'mix' ? 'Nhiều hạn' : d ? dm(d) : 'Chưa có';
  const dueBox = (d, who, off) => `<span class="as-due${d ? '' : ' no'}"><span>${dueTx(d)}</span><input type="date" value="${d && d !== 'mix' ? ymd(new Date(d)) : ''}" aria-label="Hạn làm của ${esc(who)}"${off ? ' disabled' : ''}></span>`;
  /* giờ mở: trống là học sinh thấy ngay; open_at ở assignment_classes, Supabase tự giấu bài tới giờ (asg_excluded) */
  const hm = d => { const t = new Date(d); return pad(t.getHours()) + ':' + pad(t.getMinutes()); }, openTx = m => m === 'mix' ? 'Nhiều giờ' : m ? hm(m) + ' ' + dm(m) : 'Mở ngay';
  const openRow = (id, name, m, all) => `<div class="as-r${all ? ' as-all' : ' on'}"${id ? ` data-cls="${id}"` : ''}>${all ? `<span title="Áp dụng cho mọi lớp đã chọn">${name}</span>` : `<b>${esc(name)}</b>`}<span class="as-due${m ? '' : ' no'}"><span>${all && !m ? 'Chọn ngày, giờ' : openTx(m)}</span><input type="datetime-local" value="${m && m !== 'mix' ? ymd(new Date(m)) + 'T' + hm(m) : ''}" aria-label="Giờ mở của ${esc(name)}"></span>${m ? `<button type="button" class="as-lk" data-now aria-label="Mở ngay cho ${esc(name)}">Mở ngay</button>` : '<span></span>'}</div>`;
  const mineOf = k => stus.filter(s => s.class_id === k.id), inIt = s => ticks.has(s.id) ? ticks.get(s.id) : !excl.has(s.id);
  const listed = () => classes.filter(k => k.class_code !== '00.Teacher'), picked = () => listed().filter(k => R[k.id].on);
  /* pub: đang ở cửa sổ Đăng (đề chưa có trong kho). Cùng hộp này, thêm phần Cài đặt; bấm Đăng thì đăng trước rồi giao cho lớp đã chọn, không chọn lớp thì chỉ đăng */
  let pub = null; const STEPS = ['cai', 'bai', 'lop', 'hs', 'buoi', 'han', 'mo'];
  const shortName = (s, m) => { const w = n => n.trim().split(/\s+/).slice(-2).join(' '), t = w(s.student_name); return m.some(x => x !== s && w(x.student_name) === t) ? s.student_name : t; };
  /* tóm tắt của từng phần, đúng một hàng */
  function sums() {
    const L = picked(), M = L.flatMap(mineOf), out = M.filter(s => !inIt(s)), one = f => { const v = [...new Set(L.map(f))]; return v.length === 1 ? v[0] : null; };
    const bai = [...document.querySelectorAll('#as-items .as-skill')].map(r => { const all = [...r.querySelectorAll('input')], on = all.filter(i => i.checked), n = r.dataset.k; return !on.length ? '' : on.length === all.length ? n : n + ' ' + on.map(i => i.nextElementSibling.textContent).join(', '); }).filter(Boolean);
    const d = one(k => R[k.id].d || ''), full = L.filter(k => !lackOf(k).length).length, any = L.some(k => lackOf(k).length < skills().length);
    const buoi = full === L.length ? 'Đã gắn đủ' : !any ? 'Chưa gắn buổi học' : L.length === 1 ? 'Chưa gắn: ' + lackOf(L[0]).join(', ') : full + '/' + L.length + ' lớp đã gắn đủ';
    return { cai: pub && pub.opts ? pub.sum() : '', bai: bai.join(', ') || 'Chưa chọn', lop: L.map(k => k.class_code).join(', ') || 'Chưa chọn', hs: !L.length ? 'Chọn lớp trước' : !M.length ? 'Lớp chưa có em nào' : !out.length ? (M.length > 1 ? 'Đủ ' : '') + M.length + ' em' : M.length - out.length + '/' + M.length + ' em, bỏ ' + out.map(s => shortName(s, M)).join(', '), mo: !L.length ? 'Chọn lớp trước' : (m => m == null ? 'Mỗi lớp một giờ' : openTx(m))(one(k => R[k.id].m || '')), buoi: !L.length ? 'Chọn lớp trước' : !pickedItems().length ? 'Chọn bài trước' : buoi, han: !L.length ? 'Chọn lớp trước' : d == null ? 'Mỗi lớp một hạn' : d === 'mix' ? 'Nhiều hạn' : d ? 'Hạn ' + dm(d) : 'Chưa có hạn' };
  }
  function drawSteps() {
    const t = sums(), L = picked(), n = L.flatMap(mineOf).filter(inIt).length, was = listed().some(k => R[k.id].was);
    document.querySelectorAll('#dlg-assign .as-st').forEach(x => { const k = x.dataset.st, up = k === step, h = x.querySelector('.as-h'); x.classList.toggle('up', up); h.setAttribute('aria-expanded', up); h.querySelector('.as-sum').textContent = up ? '' : t[k]; h.querySelector('.as-sum').title = up ? '' : t[k]; h.lastElementChild.textContent = up ? 'Thu gọn' : 'Sửa'; h.disabled = !L.length && ['hs', 'buoi', 'han', 'mo'].includes(k); x.querySelector('.as-bd').hidden = !up; const nx = x.querySelector('.as-nx'); if (nx) nx.disabled = k === 'cai' ? false : k === 'bai' ? !pickedItems().length : !L.length; });
    if (pub) { $('as-save').disabled = !ready || busy || L.length > 0 && !pickedItems().length; $('as-save').textContent = L.length ? 'Đăng, giao ' + L.length + ' lớp' : 'Đăng'; return; }
    $('as-save').disabled = !ready || busy || !pickedItems().length || !L.length && !was; $('as-save').textContent = was ? 'Lưu' : L.length ? 'Giao ' + L.length + ' lớp, ' + n + ' em' : 'Giao';
  }
  function drawRows() {
    const P0 = new Set(asgGroup.items.map(x => x.program)), all0 = listed(), near = k => R[k.id].was || R[k.id].on || progsOfClass(k.class_code).concat(moreP[k.id] || []).some(p => P0.has(p)), a = all0.filter(near), b = all0.filter(k => !near(k)), L = picked(), box = $('as-rows'), sc = $('as-steps'), top = sc.scrollTop;
    const cls = k => pickT(k.id, k.class_code, R[k.id].on);
    $('as-cls').innerHTML = `<div class="as-g">${a.concat(others ? b : []).map(cls).join('')}</div>`; $('as-more').hidden = !b.length; $('as-more').textContent = others ? 'Ẩn lớp khác' : b.length + ' lớp khác'; $('as-more').setAttribute('aria-expanded', others);
    $('as-stu').innerHTML = L.map(k => { const m = mineOf(k); return `<div class="as-sub"><b>${esc(k.class_code)}</b><span>${m.length ? m.filter(inIt).length + '/' + m.length + ' em' : 'Chưa có em nào'}</span></div><div class="as-names">${m.map(s => pickT(s.id, s.student_name, inIt(s))).join('')}</div>`; }).join('');
    box.innerHTML = (L.length > 1 ? `<div class="as-r as-all"><span title="Áp dụng cho mọi lớp đã chọn">Mọi lớp</span>${dueBox(all.d || '', 'mọi lớp đã chọn').replace('Chưa có', 'Chọn hạn')}</div>` : '')
      + L.map(k => `<div class="as-r on" data-cls="${k.id}"><b>${esc(k.class_code)}</b>${dueBox(R[k.id].d, k.class_code)}</div>`).join('');
    drawSlots(); $('as-open').innerHTML = (L.length > 1 ? openRow(0, 'Mọi lớp', all.m || '', true) : '') + L.map(k => openRow(k.id, k.class_code, R[k.id].m)).join('');
    drawSteps(); sc.scrollTop = top;
  }
  const goStep = k => { step = k; drawRows(); };
  /* đề đăng chỉ một chế độ thì phần Bài chỉ còn chế độ đó */
  function wayOf(first) {
    if (!pub || !pub.way) return; const w = pub.way(); if (!first && w === wayWas) return; const old = first ? '' : wayWas; wayWas = w;
    pub.group.items.forEach(x => { const i = document.querySelector('#as-items input[value="' + x.id + '"]'), c = x.asg.kind === 'homework' ? 'm' : 'p', off = !!w && w !== c; if (!i) return; if (off) i.checked = false; else if (old && old !== c) i.checked = true; i.closest('.as-t').style.visibility = off ? 'hidden' : ''; });
  }
  let wayWas = '';
  async function openAssign(key, P1) {
    const p = key.slice(0, key.indexOf('|')), g = P1 ? P1.group : groupOf(key); if (!g) return; pub = P1 || null; $('as-opts').replaceChildren(...pub && pub.opts ? [pub.opts] : []); document.querySelector('.as-st[data-st=cai]').hidden = !(pub && pub.opts); if (pub) pub.sum(() => { wayOf(); drawSteps(); });
    asgGroup = g; R = {}; stus = []; excl = new Set(); ticks = new Map(); others = false; all = {}; ready = false; exp = ''; wk = ymd(monOf(new Date())); $('as-err').textContent = '';
    $('as-title').textContent = pub ? 'Đăng ' + pub.name : 'Giao ' + viewName(p) + ' · ' + titled(p, g.label);
    $('as-items').innerHTML = skillRows(g.items); wayOf(true); readRows(); step = pub && pub.opts ? 'cai' : listed().some(k => R[k.id].was) ? '' : 'bai'; drawRows(); $('dlg-assign').hidden = false;
    const aids = g.items.filter(x => x.assignment_id).map(x => x.assignment_id);
    try {
      const [gv, dy, st, ex] = await Promise.all([pageAll(() => c.from('assignment_classes').select('assignment_id,class_id,week_start,due_at,open_at,session_dates').eq('is_active', true).order('assignment_id').order('class_id')), loadDays(classes.map(x => x.id)),
        c.from('students').select('id,student_name,class_id,student_code').eq('is_active', true).order('student_name'), c.from('assignment_excluded').select('student_id').in('assignment_id', aids)]);
      if (st.error || ex.error) throw st.error || ex.error; if (asgGroup !== g) return;
      given = gv; days = dy; stus = (st.data || []).filter(s => !/^000[01]$/.test(s.student_code)); excl = new Set((ex.data || []).map(x => x.student_id)); ready = true; readRows();
      const u = near(picked().flatMap(k => Object.values(R[k.id].sl).flatMap(z => z.ds))); if (u && wkOf(u[0]) > wk && wkOf(u[0]) <= plus(wk, 42)) wk = wkOf(u[0]); drawRows();
    } catch (e) { if (asgGroup === g) $('as-err').textContent = LMS.friendlyError(e); }
  }
  function wireAssign() {
    const box = $('as-rows'), at = e => { const r = e.target.closest('[data-cls]'); return r ? classes.find(k => k.id === +r.dataset.cls) : null; }, again = q => { const f = document.querySelector(q); if (f) f.focus({ preventScroll: true }); };
    $('as-items').addEventListener('change', () => { readRows(); drawRows(); });
    $('as-cls').addEventListener('change', e => {
      const id = +e.target.value, o = R[id]; o.on = e.target.checked; o.tOn = true; if (o.on && !o.was) { fill(classes.find(k => k.id === id), true); if (all.d && !o.tD) { o.d = all.d; o.tD = true; } const w = Object.values(o.sl).flatMap(z => z.ds)[0]; if (w && picked().length === 1) wk = wkOf(w); }
      drawRows(); again('#as-cls input[value="' + id + '"]');
    });
    $('as-stu').addEventListener('change', e => { ticks.set(+e.target.value, e.target.checked); drawRows(); again('#as-stu input[value="' + e.target.value + '"]'); });
    box.addEventListener('change', e => {
      const k = at(e), t = e.target;
      if (!k) { /* hàng Mọi lớp */
        all.d = endOfDay(t.value); picked().forEach(x => { R[x.id].d = all.d || ''; R[x.id].tD = true; });
        return drawRows();
      }
      const o = R[k.id]; o.d = endOfDay(t.value, o.d0 !== 'mix' && o.d0) || ''; o.tD = true;
      drawRows(); again('#as-rows .as-r[data-cls="' + k.id + '"] .as-due input');
    });
    box.addEventListener('click', e => { const d = e.target.closest('.as-due input'); if (d && d.showPicker) { try { d.showPicker(); } catch (x) { /* máy không cho mở lịch: gõ tay */ } } });
    const sb = $('as-slots');
    sb.addEventListener('change', e => {
      const k = at(e), [d, i] = e.target.value.split('|'), z = R[k.id].sl[skills()[+i][0]]; z.t = true; z.ds = e.target.checked ? z.ds.filter(x => wkOf(x) === wkOf(d)).concat(d).sort() : z.ds.filter(x => x !== d);
      drawRows(); again('#as-slots [data-cls="' + k.id + '"] input[value="' + e.target.value + '"]');
    });
    sb.addEventListener('click', e => {
      const b = e.target.closest('button'), x = b && b.dataset; if (!b) return;
      if (x.wk) { wk = plus(wk, 7 * x.wk); exp = ''; drawRows(); return again('#as-slots [data-wk="' + x.wk + '"]'); }
      if (x.exp) { exp = exp === x.exp ? '' : x.exp; drawRows(); return again('#as-slots [data-exp="' + x.exp + '"]'); }
      if (x.fill) { picked().filter(k => x.fill === 'all' || k.id === +x.fill).forEach(k => fill(k)); drawRows(); again('#as-slots ' + (x.fill === 'all' ? '' : '[data-cls="' + x.fill + '"] ') + 'input'); }
    });
    const op = $('as-open'), setOpen = (e, v) => { const k = at(e), m = v ? new Date(v).toISOString() : ''; if (!k) all.m = m; (k ? [k] : picked()).forEach(x => { R[x.id].m = m; R[x.id].tM = true; }); drawRows(); again('#as-open .as-r' + (k ? '[data-cls="' + k.id + '"]' : '.as-all') + ' input'); };
    op.addEventListener('change', e => setOpen(e, e.target.value));
    op.addEventListener('click', e => { if (e.target.closest('[data-now]')) return setOpen(e, ''); const d = e.target.closest('.as-due input'); if (d && d.showPicker) { try { d.showPicker(); } catch (x) { /* máy không cho mở lịch: gõ tay */ } } });
    $('as-more').addEventListener('click', () => { others = !others; drawRows(); });
    $('dlg-assign').addEventListener('click', e => {
      const x = e.target.closest('.as-st'), h = e.target.closest('.as-h'), n = e.target.closest('.as-nx'); if (h && !h.disabled) { goStep(step === x.dataset.st ? '' : x.dataset.st); h.focus({ preventScroll: true }); }
      else if (n) { goStep(STEPS[STEPS.indexOf(x.dataset.st) + 1]); again('.as-st.up .as-h'); }
    });
    $('sn-edit').addEventListener('click', () => { $('dlg-seen').hidden = true; openAssign($('sn-edit').dataset.key); });
  }
  /* học sinh đổi trạng thái so với lúc mở: loại thêm (bỏ chọn) hoặc cho vào lại (chọn lại); chỉ tính lớp đang tick */
  function stuChanges() {
    const out = { add: [], del: [] };
    stus.forEach(s => { if (!ticks.has(s.id) || !(R[s.class_id] || {}).on) return; const on = ticks.get(s.id), was = excl.has(s.id); if (!on && !was) out.add.push(s.id); else if (on && was) out.del.push(s.id); });
    return out;
  }
  async function saveStus(aids, ch) {
    if (!aids.length) return;
    if (ch.add.length) { const r = await c.from('assignment_excluded').upsert(ch.add.flatMap(sid => aids.map(a => ({ assignment_id: a, student_id: sid }))), { onConflict: 'assignment_id,student_id' }); if (r.error) throw r.error; }
    if (ch.del.length) { const r = await c.from('assignment_excluded').delete().in('assignment_id', aids).in('student_id', ch.del); if (r.error) throw r.error; }
  }
  const putRows = async L => { if (!L.length) return; const r = await c.from('assignment_classes').upsert(L, { onConflict: 'assignment_id,class_id' }); if (r.error) throw r.error; };
  /* Giao nhiều bài vừa đăng cùng lúc (cửa sổ Đăng nháp): mỗi lớp gắn vào buổi tới, hoặc buổi sau nữa, của lớp đó */
  async function giveNth(list, a) {
    try { days = await loadDays(a.classIds); await putRows(list.flatMap(x => a.classIds.map(id => ({ assignment_id: x.assignment_id, class_id: id, is_active: true, due_at: x.asg.kind === 'homework' ? a.dueAt : null, ...valOf(nth(id, a.nth)) })))); given = await loadGiven(); return { given: list.length }; }
    catch (e) { return { error: e }; }
  }
  /* đăng đề; xong thì bài trong hộp có mã thật, phần giao phía sau chạy như thường. Trả về false: lỗi, hoặc không chọn lớp nào nên không còn gì để giao */
  async function sendPub() {
    const P1 = pub, n = picked().length; busy = true; $('as-err').textContent = ''; $('as-save').disabled = true; $('as-save').textContent = 'Đang đăng';
    try {
      const r = await P1.send(); P1.group.items.forEach(x => { x.assignment_id = x.asg.kind === 'homework' ? r.mock_id : r.practice_id; }); pub = null; /* giao hỏng giữa chừng thì bấm lại chỉ giao, không đăng lần nữa */
      document.querySelector('.as-st[data-st=cai]').hidden = true; $('as-title').textContent = 'Giao ' + P1.name; if (n) return true; $('dlg-assign').hidden = true; LMS.toast('Đã đăng.'); P1.done(false); return false;
    } catch (e) { $('as-err').textContent = P1.err(e); return false; } finally { busy = false; if (!$('dlg-assign').hidden) drawSteps(); }
  }
  async function saveAssign(ev) {
    ev.preventDefault(); if (busy || !ready || !asgGroup) return;
    const bad = picked().find(k => { const o = R[k.id]; return o.m && o.d && o.m !== 'mix' && o.d !== 'mix' && new Date(o.m) >= new Date(o.d); }); if (bad) { goStep('mo'); $('as-err').textContent = bad.class_code + ': giờ mở phải trước hạn làm.'; return; }
    const news = !!pub; if (pub && !await sendPub()) return;
    const list = pickedItems(), aids = list.map(x => x.assignment_id), hw = list.filter(x => x.asg.kind === 'homework').map(x => x.assignment_id), ch = stuChanges(), L = classes.filter(k => k.class_code !== '00.Teacher'), off = L.filter(k => R[k.id].was && !R[k.id].on), on = L.filter(k => R[k.id].on);
    if (!list.length) { $('as-err').textContent = 'Chọn ít nhất một bài.'; return; }
    if (!on.length && !off.length) { $('as-err').textContent = 'Chọn ít nhất một lớp.'; return; }
    if (off.length && !await LMS.confirm('Bỏ giao cho ' + off.map(k => k.class_code).join(', ') + '? Lớp không thấy bài này nữa, bài đã nộp vẫn giữ.', { ok: 'Bỏ giao' })) return;
    busy = true; $('as-err').textContent = ''; $('as-save').disabled = true;
    try {
      let n = 0;
      for (const k of on) {
        const o = R[k.id], has = new Set(given.filter(x => x.class_id === k.id).map(x => x.assignment_id)), old = aids.filter(a => has.has(a)), fresh = aids.filter(a => !has.has(a)), d = o.d === 'mix' ? '' : o.d;
        const at = {}; skills().forEach(([s, xs]) => { const z = o.sl[s], ds = z.ds.filter(x => wkOf(x) === wkOf(z.ds[z.ds.length - 1])); xs.forEach(x => { at[x.assignment_id] = { v: ds.length ? 's:' + ds.join(',') : '', t: z.t }; }); });
        await putRows(fresh.map(a => ({ assignment_id: a, class_id: k.id, is_active: true, due_at: hw.includes(a) && d ? d : null, open_at: o.m && o.m !== 'mix' ? o.m : null, ...valOf(at[a].v) })));
        /* chỉ ghi bài có đổi buổi; các bài về cùng một buổi thì ghi một lần */
        const mv = {}; given.filter(x => x.class_id === k.id && old.includes(x.assignment_id) && at[x.assignment_id].t && slotOfRow(x) !== at[x.assignment_id].v).forEach(x => { const v = at[x.assignment_id].v; (mv[v] = mv[v] || []).push(x.assignment_id); });
        const nv = Object.keys(mv).length, nd = o.tD && o.d !== 'mix' && o.d !== o.d0, oh = old.filter(a => hw.includes(a)), nm = o.tM && o.m !== 'mix' && o.m !== o.m0;
        for (const v in mv) { const r = await c.from('assignment_classes').update(valOf(v)).eq('class_id', k.id).in('assignment_id', mv[v]); if (r.error) throw r.error; }
        if (nd && oh.length) { const r = await c.from('assignment_classes').update({ due_at: o.d || null }).eq('class_id', k.id).in('assignment_id', oh); if (r.error) throw r.error; }
        if (nm && old.length) { const r = await c.from('assignment_classes').update({ open_at: o.m || null }).eq('class_id', k.id).in('assignment_id', old); if (r.error) throw r.error; }
        if (fresh.length || nv || nd || nm) n++;
      }
      for (const k of off) { const r = await c.from('assignment_classes').update({ is_active: false }).eq('class_id', k.id).in('assignment_id', aids); if (r.error) throw r.error; }
      await saveStus(aids, ch);
      $('dlg-assign').hidden = true; LMS.toast([n ? (news ? 'Đã đăng, giao ' : 'Đã lưu ') + n + ' lớp.' : '', off.length ? 'Đã bỏ giao ' + off.length + ' lớp.' : '', ch.add.length ? 'Đã loại ' + ch.add.length + ' học sinh.' : '', ch.del.length ? 'Đã cho ' + ch.del.length + ' học sinh vào lại.' : ''].filter(Boolean).join(' ') || 'Không có gì thay đổi.');
    } catch (e) { $('as-err').textContent = 'Chưa lưu xong: ' + LMS.friendlyError(e); }
    finally { busy = false; given = await loadGiven(); renderKho(); if (!$('dlg-assign').hidden) { readRows(); drawRows(); } }
  }
  async function killDraft(id, b) {
    const d = drafts.find(x => x.id === id); if (!d || !await LMS.confirm('Xóa nháp ' + draftName(d) + '? Mọi chỗ đã soạn sẽ mất, không lấy lại được.', { ok: 'Xóa nháp' })) return;
    b.disabled = true; try { await (await getEditor()).kill(id); const e = await loadDrafts(); if (e) throw e; renderKho(); LMS.toast('Đã xóa nháp.'); } catch (e) { b.disabled = false; LMS.toast(LMS.friendlyError(e)); }
  }
  /* Đã giao (chỉ xem): mỗi lớp một hàng, em bị loại ghi ngay dưới lớp; bấm Sửa thì mở cửa sổ Giao */
  async function openSeen(key) {
    const p = key.slice(0, key.indexOf('|')), g = groupOf(key); if (!g) return;
    const aids = g.items.filter(x => x.assignment_id).map(x => x.assignment_id), box = $('sn-body');
    $('sn-title').textContent = 'Đã giao ' + viewName(p) + ' · ' + titled(p, g.label); box.innerHTML = '<p class="hint">Đang tải...</p>'; $('sn-edit').dataset.key = key; $('dlg-seen').hidden = false;
    const [gv, ex, st] = await Promise.all([loadGiven(), c.from('assignment_excluded').select('student_id').in('assignment_id', aids), c.from('students').select('id,student_name,class_id,student_code').eq('is_active', true).order('student_name')]);
    if ($('sn-edit').dataset.key !== key) return; const er = ex.error || st.error; if (er) { box.innerHTML = `<p class="err">${esc(LMS.friendlyError(er))}</p>`; return; }
    given = gv; const out = new Set((ex.data || []).map(x => x.student_id));
    const rows = classes.filter(k => k.class_code !== '00.Teacher').map(k => {
      const L = given.filter(x => x.class_id === k.id && aids.includes(x.assignment_id)); if (!L.length) return '';
      const m = (st.data || []).filter(s => s.class_id === k.id && !/^000[01]$/.test(s.student_code)), no = m.filter(s => out.has(s.id)), later = L.map(x => x.open_at).filter(x => x && new Date(x) > new Date()).sort(), ds = near(L.flatMap(x => x.session_dates || [])), wk = !ds && near(L.map(x => x.week_start).filter(Boolean)), due = near(L.map(x => x.due_at).filter(Boolean));
      return `<div class="as-r on"><b>${esc(k.class_code)}</b><span>${ds ? dayTx(ds[0]) + more(ds[1]) : wk ? 'Tuần ' + dm(wk[0]) + more(wk[1]) : '<i>Chưa gắn buổi học</i>'}</span><span>${due ? dm(due[0]) + more(due[1]) : '<i>Chưa có</i>'}</span><span>${m.length - no.length}/${m.length} em</span></div>` + (later.length ? `<p class="as-out">Mở lúc ${openTx(later[0])}, học sinh chưa thấy</p>` : '') + (no.length ? `<p class="as-out">Không giao: ${esc(no.map(s => s.student_name).join(', '))}</p>` : '');
    }).join('');
    box.innerHTML = rows ? '<div class="as-r as-th"><span>Lớp</span><span>Buổi</span><span>Hạn làm</span><span>Học sinh</span></div>' + rows : '<p class="hint">Chưa giao cho lớp nào.</p>';
  }

  /* ---------- sự kiện ---------- */
  function wire() {
    LMSTile.filter({ 'hd-item': 'all', 'hd-mock': 'mock', 'hd-ic': 'ic', 'hd-draft': 'draft' }, () => tile, k => {
      tile = k; renderKho(); $('kho-list').scrollTop = 0;
    });
    $('kho-tabs').addEventListener('click', e => { if (e.target.closest('#btn-addprog')) return openProg(null); const b = e.target.closest('[data-prog]'); if (b) { prog = b.dataset.prog; renderKho(); } });
    $('btn-editprog').addEventListener('click', () => openProg(prog));
    $('kho-prog-name').addEventListener('click', e => { if (e.target.closest('.kf-back')) { tile = ''; renderKho(); return; } const b = e.target.closest('[data-prog]'); if (b) { prog = b.dataset.prog; renderKho(); } });
    $('btn-dang').addEventListener('click', async () => { const b = $('btn-dang'); b.disabled = true; try { const e = await getEditor(); const er = await loadDrafts(); if (er) throw er; renderKho(); const D = waitOf(); if (D.length) e.bulk(D); } catch (e) { LMS.toast(LMS.friendlyError(e)); } finally { b.disabled = false; } });
    $('pg-form').addEventListener('submit', saveProg);
    $('pg-del').addEventListener('click', delProg);
    $('pg-up').addEventListener('click', () => $('pg-file').click()); $('pg-file').addEventListener('change', () => { const l = [...$('pg-file').files]; $('pg-file').value = ''; readProgs(l); });
    /* thả hoặc dán file vào cửa sổ cũng được */
    $('dlg-prog').addEventListener('dragover', e => e.preventDefault()); $('dlg-prog').addEventListener('drop', e => { e.preventDefault(); readProgs([...e.dataTransfer.files]); });
    document.addEventListener('paste', e => { const l = e.clipboardData && e.clipboardData.files; if (!$('dlg-prog').hidden && l && l.length) { e.preventDefault(); e.stopImmediatePropagation(); readProgs([...l]); } }, true);
    $('pg-sib').addEventListener('change', () => openProg($('pg-sib').value));
    $('pg-kind').addEventListener('change', syncProgForm);
    $('kho-list').addEventListener('click', e => {
      const t = e.target.closest('[data-key]'), a = e.target.closest('[data-assign]'), sn = e.target.closest('[data-seen]'), ed = e.target.closest('[data-edit]'), sl = e.target.closest('[data-slot]'), pr = e.target.closest('[data-pair]'), wd = e.target.closest('[data-word]'), kl = e.target.closest('[data-kill]');
      if (kl) return killDraft(+kl.dataset.kill, kl);
      if (wd) { wd.disabled = true; getEditor().then(x => x.wordOf(+wd.dataset.word)).catch(x => LMS.toast(LMS.friendlyError(x))).finally(() => { wd.disabled = false; }); return; }
      if (pr) return openPair(JSON.parse(pr.dataset.pair));
      if (sl) return openAdd(null, JSON.parse(sl.dataset.slot));
      if (t) { const k = t.dataset.key; open.has(k) ? open.delete(k) : open.add(k); renderKho(); }
      else if (a) openAssign(a.dataset.assign);
      else if (sn) openSeen(sn.dataset.seen);
      else if (ed) openAdd(Number(ed.dataset.edit));
    });
    $('ad-form').addEventListener('submit', saveAdd);
    $('ad-del').addEventListener('click', delAdd);
    $('ad-soan').addEventListener('click', () => { if (!$('ad-soan').dataset.d) return writeHere(); $('dlg-add').hidden = true; location.hash = 'soan=' + $('ad-soan').dataset.d; });
    $('ad-modes').addEventListener('click', pickMode);
    $('ad-prog').addEventListener('change', fillLists);
    document.querySelectorAll('[name=ad-src]').forEach(r => r.addEventListener('change', () => setSrc(r.value)));
    $('ad-code').addEventListener('change', () => { const a = asgs.find(x => x.assignment_code === $('ad-code').value.trim()); if (a) applySuggest((a.page_path || '') + ' ' + a.assignment_code); });
    $('ad-url').addEventListener('change', () => applySuggest($('ad-url').value));
    $('ad-part').addEventListener('change', () => { const i = partsOf($('ad-prog').value).indexOf($('ad-part').value.trim()); if (i >= 0) $('ad-porder').value = i + 1; });
    $('as-form').addEventListener('submit', saveAssign);
    wireAssign();
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { b.closest('.dlg').hidden = true; }));
    /* bấm ra ngoài hộp Giao bài, Đã giao là đóng (như Huỷ); phải nhấn xuống từ ngoài, để kéo chuột từ trong ra không đóng nhầm */
    ['dlg-assign', 'dlg-seen'].forEach(id => { const d = $(id); let down = false; d.addEventListener('pointerdown', e => { down = e.target === d; }); d.addEventListener('click', e => { if (down && e.target === d && !busy) d.hidden = true; }); });
    addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.dlg').forEach(d => { d.hidden = true; }); });
    $('btn-logout').addEventListener('click', () => LMS.signOut());
  }
  /* Desktop: chỉ vùng dữ liệu cuộn; chiều cao = màn hình trừ phần phía trên danh sách và lề dưới của khung */
  function fitList() {
    const l = $('kho-list'), sec = l.closest('section'); if (!sec) return;
    /* khoảng dưới khung lấy theo padding của section, không đo theo đáy danh sách (danh sách ngắn làm cột lớp bị cắt ngắn) */
    const cs = getComputedStyle(sec), below = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth) + 32;
    document.documentElement.style.setProperty('--kho-top', Math.round(l.getBoundingClientRect().top + window.scrollY + below) + 'px');
  }
  /* ---------- Soạn tài liệu (#soan: đề trống, tải tài liệu lên ngay bên trong; #soan=<id>: soạn nháp) ---------- */
  const SOAN = ['exam-editor.css?v=65', 'exam-fmt.css?v=3', 'exam-fmt.js?v=5', 'exam-import.js?v=29', 'exam-check.js?v=2', 'exam-ielts.js?v=6', 'exam-pdf.js?v=3', 'exam-ocr.js?v=1', 'exam-split.js?v=6', 'exam-frame.js?v=2', 'exam-theory.js?v=5', 'exam-lesson.js?v=10', 'exam-hard.js?v=2', 'exam-ops.js?v=19', 'exam-store.js?v=5', 'exam-audio.js?v=3', 'exam-pic.js?v=3', 'exam-say.js?v=2', 'exam-root.js?v=1', 'exam-words.js?v=1', 'exam-same.js?v=1', 'exam-open.js?v=2', 'exam-phone.js?v=7', 'exam-notes.js?v=2', 'exam-drag.js?v=1', 'exam-look.js?v=7', 'exam-pos.js?v=2', 'exam-tools.js?v=14', 'exam-preview-ie.js?v=10', 'exam-preview.js?v=43', 'lms-kinds.js?v=11', 'exam-publish.js?v=25', 'exam-word.js?v=12', 'exam-editor.js?v=75'];
  let editor = null, inSoan = false, turn = 0, lastId = 0;
  const addFile = u => new Promise((ok, no) => { const css = /\.css/.test(u), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = u; } else { e.src = u; e.async = false; } e.onload = ok; e.onerror = () => { e.remove(); no(new Error('Không tải được Soạn tài liệu. Kiểm tra mạng rồi thử lại.')); }; document.head.append(e); });
  async function getEditor() {
    if (editor) return editor;
    await Promise.all(SOAN.map(addFile));
    dispatchEvent(new Event('resize')); /* lms-fit.js thu nhỏ trang ở cửa sổ hẹp: áp luôn cho CSS vừa nạp */
    /* TN THPT, V-ACT xếp theo Đề NN; Global Success xếp theo Unit, Review rồi tới loại và số (Đề cương 01) */
    /* IELTS xếp theo Đề NN rồi kỹ năng; Giao tiếp xếp theo tên chủ đề rồi tới loại và số */
    const unit = p => P(p).kind === 'unit', topic = p => P(p).kind === 'topic', nest = p => unit(p) || topic(p), skill = (x, t) => x.part === t || String(x.part).startsWith(t + ' · '), tail = s => { s = String(s || '').replace(/ · (?:Mock|Practice|In-class)$/, ''); const m = /^(.*?) 0*(\d+)$/.exec(s); return m ? [m[1], +m[2]] : [s, 1]; }, all = () => items.concat(drafts);
    return editor = window.GBExamEditor.mount($('soan'), { col: true, /* bố cục cột phần, từ 1024px */
      client: c, get programs() { return PROGRAMS.map(p => ({ code: p.code, name: /^GS\d+$/.test(p.code) ? famOf(p.code) : p.name })); }, defaultProgram: () => prog, nameOf: draftName, titled, retitle: (p, f) => { names = { ...names, [p]: Object.fromEntries(f.units.filter(u => u.title).map(u => [u.n, u.title])) }; },
      groups: p => unit(p) ? defGroups(p) : null, parts: p => unit(p) ? partsOf(p).filter(x => !/Mock|Practice|In-class/.test(x)) : [], made: id => { lastId = id; }, drafts: async () => { const e = await loadDrafts(); if (e) throw e; return drafts; }, refresh: () => load().catch(e => LMS.toast(LMS.friendlyError(e))),
      classes: () => classes.filter(x => x.class_code !== '00.Teacher').map(x => ({ id: x.id, code: x.class_code })), weeks: () => NTH,
      give: async (L, a) => { await load(); const ids = new Set(L.flatMap(x => x.ids)), list = items.filter(x => ids.has(x.assignment_id)); if (list.length < ids.size) return { error: new Error('Kho chưa thấy đủ bài vừa đăng, bấm Giao ở Unit.') }; return giveNth(list, a); }, word: GROUP_WORD,
      topics: p => topic(p) ? [...new Map(all().filter(x => x.program === p).map(x => [x.group_label, x.group_order || 0]))] : null,
      nextNo: (p, g, type) => pad(Math.max(0, ...all().filter(x => x.program === p && (nest(p) ? x.group_label === g && tail(x.part)[0] === type : p !== 'IE' || skill(x, type))).map(x => tail(nest(p) ? x.part : x.group_label)[1])) + 1),
      /* file bài cũ trong kho, để quét trùng (exam-same.js): Mock và Practice cùng bài chỉ lấy một */
      papers: () => [...new Map(items.filter(x => x.asg.page_path && !/^soan\//.test(x.asg.page_path)).map(x => [paper(x.asg.page_path), { path: x.asg.page_path.replace(/^https?:\/\/[^/]+\//, '').replace(/[?#].*$/, ''), label: draftName({ ...x, part: '' }) + ' · ' + cleanName(x.asg.assignment_name || x.group_label) }])).values()],
      taken: (s, id) => items.concat(id ? drafts.filter(d => d.id !== id) : drafts).some(x => x.program === s.program && x.group_label === s.group_label && (s.part ? skill(x, s.part) : !x.part || /Mock|Practice/.test(x.part))),
      go: id => { location.hash = id == null ? '' : 'soan=' + id; },
      born: id => { lastId = id; history.replaceState(null, '', location.pathname + location.search + '#soan=' + id); }, /* đề trống vừa gõ chữ đầu tiên: đổi địa chỉ, không tải lại */
      published: r => { prog = viewOf(r.program); open.add(prog + '|' + r.group_label); return load().catch(e => LMS.toast(LMS.friendlyError(e))); },
      publish: P1 => openAssign(viewOf(P1.row.program) + '|' + P1.row.group_label, { ...P1, group: { label: P1.row.group_label, items: P1.items.map(([part, kind], i) => ({ id: -1 - i, assignment_id: -1 - i, program: P1.row.program, group_label: P1.row.group_label, part, asg: { kind, assignment_name: P1.name } })) } }),
      assign: async r => { try { await load(); openAssign(viewOf(r.program) + '|' + r.group_label); } catch (e) { LMS.toast(LMS.friendlyError(e)); } }
    });
  }
  /* Soạn bài từ ô Chưa có bài: mở màn hình soạn gắn sẵn chương trình, Unit hay Đề, phần của ô đó */
  let seed = null;
  function writeHere() {
    const p = $('ad-prog').value, g = $('ad-group').value.trim(), t = bareNo($('ad-part').value.trim().replace(/ · (?:Mock|Practice|In-class)$/, '')), no = P(p).kind === 'unit' ? 0 : +(/(\d+)$/.exec(g) || [0, 0])[1];
    seed = { program: p, ...(t ? { type: t } : {}), ...(g ? { group: g } : {}), ...(no ? { no } : {}) }; $('dlg-add').hidden = true; location.hash = 'soan';
  }
  async function route() {
    const m = /^#soan(?:=(\d+))?$/.exec(location.hash), my = ++turn;
    $('soan').hidden = !m; $('kho').hidden = !!m;
    if (!m) { if (!inSoan) return; inSoan = false; if (editor) await editor.leave(); await loadDrafts(); if (my !== turn) return;
      /* về đúng chương trình và đúng hàng của nháp vừa soạn */
      const w = drafts.find(x => x.id === lastId); if (w) { prog = viewOf(w.program); open.add(prog + '|' + w.group_label); }
      renderKho(); const a = w && document.querySelector('.kho-draft a[href="#soan=' + w.id + '"]'), g = a && a.closest('.kho-group'), l = $('kho-list'); if (g && l.scrollHeight > l.clientHeight) l.scrollTop += g.getBoundingClientRect().top - l.getBoundingClientRect().top - 8; return; }
    if (inSoan && editor) { await editor.leave(); if (my !== turn) return; }
    inSoan = true;
    try { const e = await getEditor(); if (my !== turn) return; lastId = +m[1] || 0; const pre = seed; seed = null; if (m[1]) await e.open(+m[1]); else { await loadDrafts(); if (my === turn) e.start(pre); } }
    catch (e) { $('msg').textContent = LMS.friendlyError(e); inSoan = false; $('soan').hidden = true; $('kho').hidden = false; history.replaceState(null, '', location.pathname + location.search); }
  }
  async function boot() {
    lucide.createIcons(); wire(); fitList(); addEventListener('resize', () => { if (!$('kho').hidden) fitList(); });
    if (/^#soan/.test(location.hash)) $('kho').hidden = true; else paintOld();
    try { const a = await LMS.requireTeacher(); c = a.client; await load(); addEventListener('hashchange', route); await route(); }
    catch (e) { $('msg').textContent = LMS.friendlyError(e); }
  }
  boot();
})();
