/* Xem thử đề đang soạn (Soạn tài liệu, exam-editor.js): lấy đúng trang Mock, Practice, In-class của một đề đã đăng làm khung (KHUNG),
   thay nội dung bằng nháp đang soạn rồi mở trong khung cách ly theo khổ điện thoại, iPad, máy tính.
   Khung không gọi server, không vào room của lớp, không đụng bộ nhớ của trang quản lý; làm bài, nộp bài trong đó chỉ là thử. */
window.GBExamPreview = (() => {
  'use strict';
  const X = window.GBExamImport, plain = X.plain, KHUNG = 'ac12/tn15/ac12-tn-15-';
  const VERS = [['mock', 'Mock'], ['practice', 'Practice'], ['inclass', 'In-class']];
  /* khổ nhìn thấy được của trang (đã trừ thanh trình duyệt); wide: chiếm hết chỗ, không để cạnh phần soạn */
  const DEVS = [['phone', 'Điện thoại', 430, 780], ['pad', 'iPad dọc', 820, 1080], ['land', 'iPad ngang', 1180, 740, 1], ['pc', 'Máy tính', 1440, 800, 1]];

  /* nháp -> dữ liệu của trang bài: { passages, key, eloc, at: [vị trí phần trong nháp] }. Phần không có câu hỏi thì bỏ qua. */
  function build(S) {
    const passages = [], key = {}, eloc = {}, at = [], text = h => h.replace(/<\/?mark[^>]*>/g, ''), bare = h => plain(h).trim(); let n = S.format === 'va' ? 30 : 0;
    S.parts.forEach((P, pi) => {
      if (!P.qs.length) return;
      const first = n + 1, num = {}, groups = [], step = P.mode === 'cloze' ? 'cloze' : P.mode === 'order' ? 'order' : P.mode === 'read' ? 'read' : /lỗi/i.test(P.label) ? 'error' : /đồng nghĩa/i.test(P.label) ? 'restate' : 'choose';
      P.qs.forEach(q => {
        n++; num[q.no || q.n] = n; const mc = q.opts.length > 0, stem = q.stem || 'Blank (' + n + ')'; let g = groups[groups.length - 1];
        if (!g || (g.kind === 'mcq') !== mc) groups.push(g = { kind: mc ? 'mcq' : 'fill', step, title: '', lines: [''], items: [], from: n });
        g.to = n;
        if (mc) { g.items.push([n, stem, q.opts.map((o, i) => ['ABCD'[i], o])]); if (q.key) key['q' + n] = { a: q.key, e: q.exp }; }
        else { const m = /_{3,}/.exec(stem); g.items.push([n, m ? stem.slice(0, m.index) + '{}' + bare(stem.slice(m.index + m[0].length).replace(/_{3,}/g, '…')).replace(/^(?=[\p{L}\p{N}(])/u, ' ') : stem + ' {}', []]); if (q.ans.trim()) key['q' + n] = { a: q.ans.split(/\s+\/\s+/), e: q.exp }; }
        P.paras.forEach((p, i) => { const re = new RegExp('<mark data-q="' + q.n + '">([\\s\\S]*?)</mark>', 'g'); let m; while ((m = re.exec(p.h))) (eloc[n] = eloc[n] || []).push([i, bare(m[1])]); });
      });
      groups.forEach((g, i) => { g.title = 'Questions ' + (g.from === g.to ? g.from : g.from + '-' + g.to); if (!i) g.lines = [bare(P.lead).replace(/^\s*Questions?\s+\d+\s*[-–]\s*\d+\s*[.:]\s*/i, '')]; });
      const nop = P.mode === 'order' || P.mode === 'list' || !P.paras.length, paras = P.paras.map(p => { const h = text(p.h); return [p.src ? 's' : '', P.mode === 'cloze' ? h.replace(/\((\d+)\)/g, (a, d) => num[d] ? '(' + num[d] + ')' : a) : h]; });
      at.push(pi); passages.push({ id: String(at.length), label: P.label, short: S.format === 'gs' ? P.label : 'P' + at.length, ...(nop ? { nop: true } : { title: bare(P.title), paras }), range: [first, n], groups });
    });
    return { passages, key, eloc, at };
  }

  /* chạy trong khung, trước mọi script của trang bài: bộ nhớ giả, server giả, tự qua màn hình nhập mã */
  function shim(cfg) {
    const mem = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; }, clear: () => {}, key: () => null, length: 0 });
    Object.defineProperty(window, 'localStorage', { value: mem({ sc: '0000' }) }); Object.defineProperty(window, 'sessionStorage', { value: mem({ ic_code: '0000' }) });
    const RE = { student_assignment: { student_name: 'Xem thử', class_code: '' }, get_progress: { answers: {}, parts: [] }, teacher_review: { students: [], key: cfg.key }, teacher_roster: { students: [], live: [] }, student_notes: [], student_checks: [], student_vocab_lookup: [], teacher_notes_get: [] };
    window.fetch = u => { const f = /rpc\/(\w+)/.exec(String(u)); return Promise.resolve(new Response(JSON.stringify(f && RE[f[1]] || {}), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
    window.WebSocket = function () { this.readyState = 3; this.send = this.close = this.addEventListener = this.removeEventListener = () => {}; }; window.WebSocket.OPEN = 1;
    const tell = m => parent.postMessage({ gbxem: cfg.id, ...m }, '*'), $ = s => document.querySelector(s), tab = () => [...document.querySelectorAll('.tabs .tab')], cur = () => Math.max(0, tab().findIndex(b => b.classList.contains('on')));
    const go = i => { const b = tab()[i]; if (b && i !== cur()) b.click(); };
    addEventListener('error', e => { if (e.message) tell({ bad: e.message }); });
    addEventListener('message', e => { if (e.source === parent && e.data && e.data.go != null) go(e.data.go); });
    document.addEventListener('DOMContentLoaded', () => {
      if (window.DATA.passages.at(-1).range[1] > 60) document.body.classList.add('many');
      let k = 0; const t = setInterval(() => { /* bấm qua ô nhập mã và bảng hướng dẫn */
        const b = $('.ov .brow .pill:not(.ghost)'); if (b) b.click();
        if ((b || !$('.tabs .tab')) && ++k < 60) return; if (!b && ++k < 4) return;
        clearInterval(t); go(cfg.part); const v = $('.mvb[data-v="' + cfg.v + '"]'); if (v && !v.classList.contains('on')) v.click();
        ['#passage', '#qs'].forEach((s, i) => { const e = $(s); if (e) e.scrollTop = cfg.y[i]; });
        let was = cur(), last = ''; setInterval(() => { const c = cur(), s = { v: ($('.mvb.on') || { dataset: { v: 'p' } }).dataset.v, y: ['#passage', '#qs'].map(q => ($(q) || {}).scrollTop || 0), part: c }, j = JSON.stringify(s); if (j !== last) { last = j; tell({ at: s, moved: c !== was }); was = c; } }, 200);
        tell({ ready: true });
      }, 40);
    });
  }
  /* câu điền từ: chữ và ô trống chảy liền thành câu; viết câu (ô nằm cuối) thì ô rộng hết hàng */
  const CSS = '.qt:has(>.gap){display:block!important}.qt:has(>.gap)>.qn{display:inline-flex!important;margin-right:8px}.qt:has(>.gap)>span:not(.qn){display:inline!important}.qt>.gap{display:inline-block!important;width:130px!important;margin:0 6px!important}.qt>.gap:has(+span:empty){display:block!important;width:100%!important;margin:8px 0 0!important}'
    + '@media(max-width:700px){#tiles .tg.cur{overflow-x:auto!important;scrollbar-width:none}#tiles .tg.cur .tile{flex:0 0 36px!important;width:36px!important}}'
    + 'body.many #tiles{overflow-x:auto!important;justify-content:flex-start!important;flex-wrap:nowrap!important}body.many #tiles .tg:not(.cur){display:none!important}body.many #tiles .tile{flex:0 0 32px!important;width:32px!important}body.many .tabs{overflow-x:auto!important;scrollbar-width:none}body.many .tabs .tab{flex:none!important}'; /* đề dài: chỉ hiện số câu của phần đang làm */
  const safe = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' '), cache = {};
  const frame = v => cache[v] || (cache[v] = fetch(KHUNG + v + '.html').then(r => { if (!r.ok) throw new Error('khung'); return r.text(); }).catch(e => { delete cache[v]; throw e; }));
  function page(tpl, ver, B, title, cfg) {
    const a = tpl.indexOf('window.DATA='), b = tpl.indexOf('</script>', a); if (a < 0 || b < 0) throw new Error('khung');
    const D = { mode: ver === 'mock' ? 'mock' : 'practice', title: title + ' (' + { mock: 'Mock test', practice: 'Practice test', inclass: 'In-class' }[ver] + ')', code: 'xem-thu', tfng: [], legend: [], sb: { url: 'https://xem-thu.invalid', key: '' }, passages: B.passages, ...(ver === 'inclass' ? { eloc: B.eloc } : {}) };
    const top = '<base href="' + new URL(KHUNG, location.href).href.replace(/"/g, '%22') + '"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'"><script>(' + shim + ')(' + safe({ ...cfg, key: B.key }) + ')</script>';
    return (tpl.slice(0, a) + 'window.DATA=' + safe(D) + ';</script><script type="application/json" id="gb-key">' + safe(B.key) + tpl.slice(b))
      .replace(/<script[^>]+src="[^"]*(?:inclass-room|back-to-portal)\.js[^"]*"[^>]*><\/script>/g, '').replace(/<head[^>]*>/i, m => m + top).replace('</head>', () => '<style>' + CSS + '</style></head>');
  }

  /* o: { doc() -> nháp, title() -> tên đề, onPart(vị trí phần trong nháp) } */
  function create(o) {
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const node = mk('section', 'sd-view'), bar = mk('div', 'sd-vbar'), stage = mk('div', 'sd-stage'), box = mk('div', 'sd-dev'), msg = mk('p', 'sd-none'); node.setAttribute('aria-label', 'Xem thử'); msg.setAttribute('role', 'status'); stage.append(box, msg); node.append(bar, stage); node.hidden = true;
    let ver = 'mock', dev = 'phone', on = false, live = null, next = null, seq = 0, timer, kill, at = [], pos = { v: 'p', y: [0, 0], part: 0 }, want = 0;
    const seg = (name, list, get, set) => { const s = mk('div', 'kho-sub'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', name); list.forEach(([k, t]) => { const b = mk('button', '', t); b.type = 'button'; b.dataset.k = k; b.onclick = () => { set(k); [...s.children].forEach(z => { const y = z.dataset.k === get(); z.setAttribute('aria-pressed', y); }); }; b.setAttribute('aria-pressed', k === get()); s.append(b); }); return s; };
    const size = () => DEVS.find(d => d[0] === dev);
    function fit() {
      if (!on) return; const [, , w, h] = size(), W = stage.clientWidth - 4, H = stage.clientHeight - 4, k = Math.min(1, W / w, innerWidth >= 1024 ? H / h : 9); if (W < 1) return;
      box.style.width = w * k + 'px'; box.style.height = h * k + 'px'; [live, next].forEach(f => { if (f) { f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = 'scale(' + k + ')'; } });
    }
    async function load() {
      if (!on) return; const my = ++seq, B = build(o.doc()); at = B.at; let i = at.indexOf(want); clearTimeout(kill);
      if (!at.length) { say('Đề chưa có câu hỏi nào.'); return; } if (i < 0) i = Math.max(0, at.findIndex(x => x > want)); if (i !== pos.part) pos = { v: pos.v, y: [0, 0], part: i };
      let html; try { html = page(await frame(ver), ver, B, o.title(), { id: my, part: i, v: pos.v, y: pos.y }); } catch (e) { if (my === seq) say('Không mở được bản xem thử, kiểm tra mạng rồi thử lại.'); return; }
      if (my !== seq || !on) return; if (next) next.remove(); if (!live) say('Đang mở…');
      const f = mk('iframe'); f.title = 'Xem thử'; f.setAttribute('sandbox', 'allow-scripts'); f.dataset.id = my; f.style.visibility = 'hidden'; f.srcdoc = html; next = f; box.append(f); fit(); kill = setTimeout(() => swap(f), 8000);
    }
    const say = t => { msg.textContent = t; msg.hidden = !t; box.hidden = !!t && !live && !next; };
    function swap(f) { if (f !== next) return; clearTimeout(kill); if (live) live.remove(); live = f; next = null; f.style.visibility = ''; say(''); }
    addEventListener('message', e => {
      const m = e.data; if (!m || !m.gbxem || !on) return; const f = [live, next].find(z => z && z.contentWindow === e.source); if (!f || +f.dataset.id !== m.gbxem) return;
      if (m.ready) { swap(f); part(want); } if (m.bad) node.dataset.bad = m.bad;
      if (m.at && f === live && !next) { pos = m.at; if (m.moved && at[pos.part] != null && at[pos.part] !== want) { want = at[pos.part]; o.onPart(want); } }
    });
    function part(i) { want = i; const k = at.indexOf(i); if (live && k >= 0 && !next) live.contentWindow.postMessage({ go: k }, '*'); }
    const mode = () => { const d = size(); node.dataset.dev = dev; if (o.onMode) o.onMode(!!d[4], dev); };
    bar.append(seg('Thiết bị', DEVS, () => dev, k => { dev = k; pos.y = [0, 0]; mode(); fit(); drop(); load(); }), seg('Bản', VERS, () => ver, k => { ver = k; drop(); load(); }));
    const drop = () => { [live, next].forEach(f => f && f.remove()); live = next = null; }; /* đổi khổ hay đổi bản thì mở lại từ đầu, vì trang bài tính bố cục lúc mở */
    new ResizeObserver(fit).observe(stage);
    return { node, part, fit, open(i) { on = true; want = i; node.hidden = false; mode(); fit(); load(); }, close() { on = false; seq++; clearTimeout(timer); clearTimeout(kill); drop(); node.hidden = true; }, touch() { if (!on) return; clearTimeout(timer); timer = setTimeout(load, 700); }, get on() { return on; } };
  }
  return { create, build };
})();
