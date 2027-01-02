/* gb-code.js: giữ đúng mã học viên trong link. Nạp TRƯỚC mọi script khác ở trang học viên, phụ huynh và mọi trang bài học sinh mở (không nạp ở In-class).
   1. Mã trong ?s= dính ký tự thừa (dấu chấm, khoảng trắng, đuôi do app chat gắn thêm) thì lấy đúng 8 số rồi sửa lại địa chỉ.
   2. Trang bài xóa phần sau dấu ? khi vào bài: giữ lại ?s=mã, để tải lại trang vẫn đúng em đó, không rơi về mã của người dùng máy trước.
   3. Ô nhập mã: dán cả link hay gõ có khoảng trắng thì cũng lấy đúng mã.
   4. Link có &p=1.2 (thứ tự phần, từ 0; trang học viên gắn khi đang giờ học): vào bài xong thì mở đúng phần đầu tiên trong đó, tải lại trang vẫn đúng. Bài ở soan/ do soan/run.js lo.
   5. Trong giờ học, bài Practice chỉ mở các phần giáo viên chọn cho buổi (RPC student_buoi), phần khác ẩn, lỡ sang thì tự về; hết giờ thì mở lại đủ phần.
   6. Phần đã chọn mở ra trống một lần mỗi buổi để em làm mới (Writing thì không). Bài cũ cất trong bản nháp: cu[phần] = [{d, ans, hl, qq, qn}], dấu moi[phần] = {d: ngày, q: [câu đầu, câu cuối], a: {part: số lần đã nộp}, k: 1 nếu giữ nguyên bài đang làm}. In-class đọc hai khóa này (class-hl.js).
   8. Các bài khác của buổi là tab nối sau hàng tab của bài đang làm (.gbx), giáo viên thêm bài giữa giờ thì tab tự hiện; bấm là sang bài đó (Bảo chọn 02/01/2027).
   7. Practice của bài luyện đề khóa ngoài giờ học (RPC practice_open trả practice_not_open): hiện trang báo, có nút về trang của em.
   Mã 0000 (giáo viên) không giữ trên địa chỉ. */
(function () {
  'use strict';
  if (window.GBCode) return;
  function pick(t) { var m = /(?:^|\D)(\d{8})(?!\d)/.exec(t) || /^\D*(000[01])(?!\d)/.exec(t); return m ? m[1] : ''; }
  /* trả mã sạch, không nhận ra thì trả rỗng */
  function clean(v) {
    v = String(v == null ? '' : v); try { v = v.normalize('NFKC'); } catch (e) { /* máy cũ */ }
    var k = /[?&;]s=([^&#]*)/.exec(v); if (k) v = k[1];
    try { v = decodeURIComponent(v); } catch (e) { /* giữ nguyên */ }
    return pick(v.trim()) || pick(v.replace(/[\s\u200B-\u200F\u2060\uFEFF.\-]+/g, ''));
  }
  var part = /[?&]p=(\d+)/.exec(location.search), soan = /\/soan\//.test(location.pathname);
  var raw = /[?&;]s=([^&#]*)/.exec(location.search), cur = raw ? clean(raw[1]) : '', old = history.replaceState;
  function put(u, c) { u.searchParams.delete('amp;s'); u.searchParams.set('s', c); return u.pathname + u.search + u.hash; }
  history.replaceState = function (a, b, u) {
    if (u != null && cur && cur !== '0000') try {
      var x = new URL(u, document.baseURI);
      if (x.origin === location.origin && x.pathname === location.pathname && !x.searchParams.get('s')) { if (part && !soan) x.searchParams.set('p', part[1]); u = put(x, cur); }
    } catch (e) { /* giữ nguyên */ }
    return old.call(history, a, b, u);
  };
  function fix(c) { try { old.call(history, history.state, '', put(new URL(location.href), c)); } catch (e) { /* bị chặn */ } }
  if (cur && new URLSearchParams(location.search).get('s') !== cur) fix(cur);

  /* mở đúng phần: chờ qua ô nhập mã, hộp hướng dẫn (.ov) rồi bấm tab một lần */
  if (part && !soan) {
    var n = 0, calm = 0, timer = setInterval(function () {
      if (++n > 6000) { clearInterval(timer); return; }
      var T = document.querySelectorAll('.tabs .tab'); if (!T.length) T = document.querySelectorAll('#ft .tab');
      calm = T.length && !document.querySelector('.ov') ? calm + 1 : 0; if (calm < 3) return;
      clearInterval(timer); var b = T[+part[1]]; if (b && !b.classList.contains('on')) b.click();
    }, 100);
  }

  /* server báo Practice đang khóa: che trang bài bằng lời nhắn, mọi khung đề dùng chung */
  var HOME = new URL('student.html', (document.currentScript || {}).src || document.baseURI).href, RAW = window.fetch;
  function shut(again) {
    if (document.getElementById('gb-khoa')) return;
    document.documentElement.insertAdjacentHTML('beforeend', '<div id="gb-khoa" role="alertdialog" aria-modal="true" aria-labelledby="gb-khoa-t" style="position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:#F3F2EF;color:#1B1D22;font-family:\'Be Vietnam Pro\',system-ui,sans-serif"><div style="max-width:420px"><h1 id="gb-khoa-t" style="margin:0 0 12px;font-size:20px;line-height:1.35;font-weight:700">Bài luyện tập chỉ mở trong giờ học</h1><p style="margin:0 0 24px;font-size:16px;line-height:1.6">Ngoài giờ học, em làm bài Thi thử ở trang của em. Tới giờ học trang này tự mở.</p><a style="display:inline-block;padding:8px 0;font-size:16px;font-weight:700;color:#1B1D22;text-decoration:underline;text-decoration-thickness:2px;text-decoration-color:#C99A2E;text-underline-offset:6px">Về trang của em</a></div></div>');
    var a = document.querySelector('#gb-khoa a'); a.href = HOME + (cur ? '?s=' + cur : ''); a.focus();
    /* hỏi lại mỗi phút, tới giờ học thì trang tự mở */
    setInterval(function () { if (!document.hidden) again().then(function (r) { if (r.ok) location.reload(); }).catch(function () { /* mất mạng */ }); }, 60000);
  }
  if (RAW) window.fetch = function (u, o) {
    return RAW.apply(this, arguments).then(function (r) {
      if (!r.ok && /\/rpc\//.test(String(u && u.url || u))) r.clone().text().then(function (t) { if (/practice_not_open/.test(t)) shut(function () { return RAW.call(window, u, o); }); }).catch(function () { /* không đọc được */ });
      return r;
    });
  };

  /* ô nhập mã: làm sạch ngay trước khi trang đọc, và nhớ mã vừa nhập lên địa chỉ */
  var BOX = /mã học (viên|sinh)|mã phụ huynh|mã 8 số|student code/i;
  function read() {
    [].forEach.call(document.querySelectorAll('input'), function (i) {
      if (!BOX.test((i.getAttribute('aria-label') || '') + ' ' + (i.placeholder || '')) || !i.offsetParent) return;
      var c = clean(i.value); if (!c) return;
      if (i.value !== c) i.value = c;
      if (c !== cur) { cur = c; if (c !== '0000') fix(c); }
    });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) read(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') read(); }, true);
  /* khóa theo phần của buổi: chỉ ở Practice, buổi đang có bài thì hỏi lại mỗi 15 giây (không thì mỗi phút) nên giáo viên đổi bài giữa giờ thì trang em đổi theo; mất mạng thì giữ như đang có */
  if (/-practice\.html$/.test(location.pathname)) (function () {
    var W = null, ALL = [], asked = 0, who = '', doc = (/[?&]d=(\d+)/.exec(location.search) || [])[1];
    function mine(p) { p = String(p || ''); return soan ? /^soan\/de-practice\.html/.test(p) && (/[?&]d=(\d+)/.exec(p) || [])[1] === doc : !!p && decodeURIComponent(location.pathname).slice(-p.length - 1) === '/' + p.split('?')[0]; }
    /* đề chưa giao cho lớp thì server không trả đường dẫn: nhận theo số đề, kỹ năng trong tên file IELTS. File ielts04 đến ielts13 nay là Đề 01 đến 10 */
    function same(x) { var m = /\/ielts(\d+)-(reading|listening|writing)-practice\.html$/.exec(location.pathname); return x.path ? mine(x.path) : !!m && (+m[1] >= 4 && +m[1] <= 13 ? m[1] - 3 : +m[1]) === +(/\d+/.exec(x.g || '') || [0])[0] && m[2] === String(x.sk || '').toLowerCase(); }
    /* ---- mở trống ---- */
    var NET = window.fetch, R = [], B0 = null, B1 = null, M = null, CU = null, PT = [], REQ = null, stop = false, busy = false, job = null;
    function today() { var d = new Date(Date.now() + 7 * 36e5); return d.toISOString().slice(0, 10); }
    function parts() { var D = window.DATA || {}; return D.passages || D.parts || []; }
    function inQ(k, q) { var m = /^[a-z]*(\d+)/i.exec(k); return !!m && +m[1] >= q[0] && +m[1] <= q[1]; }
    function cut(o, q) { var z = {}; Object.keys(o || {}).forEach(function (k) { var v = o[k]; if (inQ(k, q) && v != null && v !== '' && !(Array.isArray(v) && !v.length)) z[k] = v; }); return z; }
    function tried(i, q) { var a = {}; PT.forEach(function (x) { var L = (x.latest || {}).items || []; if (L.length ? L.some(function (t) { return inQ(String(t.id), q); }) : x.part === parts()[i].id) a[x.part] = x.attempts || 1; }); return a; }
    /* các phần của buổi chưa mở trống hôm nay */
    function todo(moi) { return R.filter(function (i) { return parts()[i] && parts()[i].range && ((moi || {})[i] || {}).d !== today(); }); }
    /* đổi bản nháp d: cất bài cũ của các phần I, trả true nếu có gì để cất */
    function fresh(d, I, keep) {
      var any = false; M = M || {}; CU = CU || {};
      I.forEach(function (i) {
        var q = parts()[i].range.slice(0, 2), A = cut(d.ans, q), a = tried(i, q), m = M[i] = { d: today(), t: Date.now(), q: q, a: a }; if (keep && keep(q)) { m.k = 1; return; }
        if (Object.keys(a).length) any = true; if (!Object.keys(A).length) { ['hl', 'qq', 'qn'].forEach(function (k) { if (d[k]) delete d[k][i]; }); return; }
        any = true; var o = { d: today(), ans: A }; Object.keys(A).forEach(function (k) { delete d.ans[k]; });
        ['hl', 'qq', 'qn'].forEach(function (k) { if (d[k] && d[k][i]) { o[k] = d[k][i]; delete d[k][i]; } }); if (Array.isArray(d.open)) d.open = d.open.filter(function (x) { return x !== i; });
        CU[i] = (CU[i] || []).slice(-3).map(function (x) { return { d: x.d, ans: x.ans }; }).concat(o);
      });
      return any;
    }
    /* gắn bài cũ vào bản nháp sắp lưu; server chỉ nhận 60000 ký tự nên chật thì bỏ bớt highlight cũ, rồi bản cũ nhất */
    function pack(d) {
      if (!M) return d; var z = Object.assign({}, d, { moi: M, cu: CU || {} }), big = function () { return JSON.stringify(z).length > 52000; };
      if (big()) Object.keys(z.cu).forEach(function (i) { z.cu[i] = z.cu[i].map(function (x) { return { d: x.d, ans: x.ans }; }); });
      if (big()) Object.keys(z.cu).forEach(function (i) { z.cu[i] = z.cu[i].slice(-1); });
      if (big()) delete z.cu; return z;
    }
    function post(fn, body) { return NET(REQ.u.replace(/\w+$/, fn), { method: 'POST', headers: REQ.h, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error(fn); return r.json(); }); }
    function put1(d) { return post('save_draft', { p_student_code: REQ.b.p_student_code, p_assignment_code: REQ.b.p_assignment_code, p_answers: pack(d) }); }
    function take(j) { var d = j.answers || (j.answers = {}); M = d.moi || null; CU = d.cu || null; delete d.moi; delete d.cu; PT = j.parts || []; return d; }
    function seen(j) { j.parts = PT.filter(function (x) { return !Object.keys(M || {}).some(function (i) { return !M[i].k && ((M[i].a || {})[x.part] || 0) >= (x.attempts || 1); }); }); }
    function reply(j) { return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    window.fetch = function (u, o) {
      var fn = (/\/rpc\/(get_progress|save_draft)$/.exec(String(u)) || [])[1], b = null, me = this, ag = arguments; if (fn) try { b = JSON.parse(o.body); } catch (e) { /* không phải JSON */ }
      if (!b || /^000[01]$/.test(String(b.p_student_code).trim())) return NET.apply(me, ag);
      if (fn === 'save_draft') { if (stop) return Promise.resolve(reply({})); B1 = b.p_answers; return NET.call(me, u, Object.assign({}, o, { body: JSON.stringify(Object.assign({}, b, { p_answers: pack(b.p_answers) })) })); }
      REQ = { u: String(u), h: o.headers, b: b };
      /* chờ biết phần của buổi, tối đa 4 giây; biết trễ thì late() lo */
      return Promise.all([NET.apply(me, ag), Promise.race([buoi(clean(b.p_student_code)), new Promise(function (r) { setTimeout(r, 4000); })])]).then(function (x) {
        if (!x[0].ok) return x[0];
        return x[0].clone().json().then(function (j) {
          var d = take(j), I = todo(M); if (I.length) { fresh(d, I); put1(d).catch(function () { /* lần lưu sau gửi lại */ }); }
          seen(j); B0 = JSON.parse(JSON.stringify(d)); B1 = d; return reply(j);
        }, function () { return x[0]; });
      });
    };
    /* giáo viên chọn phần khi em đã mở trang: em vừa làm phần đó thì giữ nguyên, chưa động tới mà có bài cũ thì cất rồi tải lại trang */
    function late() {
      if (!REQ || !B0 || busy || stop || !todo(M).length || clean(REQ.b.p_student_code) !== cur) return; busy = true;
      post('get_progress', REQ.b).then(function (j) {
        var mine1 = B1, d = take(j), I = todo(M); if (!I.length) { stop = true; location.reload(); return; } /* máy khác của em đã mở trống rồi */
        d = JSON.parse(JSON.stringify(mine1)); var old = fresh(d, I, function (q) { return JSON.stringify(cut(B0.ans, q)) !== JSON.stringify(cut(mine1.ans, q)); });
        return put1(d).then(function () { if (old && I.some(function (i) { return !M[i].k; })) { stop = true; location.reload(); } });
      }).catch(function () { /* mất mạng: phút sau thử lại */ }).then(function () { busy = false; });
    }
    window.GBMarks = function () { return M || {}; }; /* class-hl.js: kết quả Check trước lúc mở trống thì không hiện nữa */
    function ask() { if (!document.hidden) buoi(cur); }
    function buoi(cur) {
      var sb = (window.DATA || {}).sb; if (!sb || !cur || cur === '0000' || (who === cur && Date.now() - asked < (ALL.length ? 15000 : 60000))) return job; asked = Date.now(); if (who !== cur) { W = null; R = []; ALL = []; } who = cur;
      return job = NET(sb.url + '/rest/v1/rpc/student_buoi', { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_student_code: cur }) })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (L) {
          if (!Array.isArray(L)) return; ALL = L; var M = L.filter(function (x) { return same(x); }), P = [];
          /* có mục chọn cả đề thì không khóa */
          if (M.length && M.every(function (x) { return (x.p || []).length; })) M.forEach(function (x) { x.p.forEach(function (i) { i = soan && window.GBPart ? window.GBPart(+i) : +i; if (i >= 0 && P.indexOf(i) < 0) P.push(i); }); });
          W = P.length ? P : null; R = M.length ? W || parts().map(function (x, i) { return i; }) : []; hold(); late();
        }).catch(function () { /* mất mạng */ });
    }
    /* ---- tab của các bài khác trong buổi ---- */
    var XK = null, XW = 0, XH = '', XB = null, LIKE = ['display', 'alignItems', 'justifyContent', 'flex', 'alignSelf', 'boxSizing', 'height', 'minHeight', 'minWidth', 'padding', 'margin', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign', 'color', 'backgroundColor', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius', 'boxShadow'];
    /* tên ngắn: bỏ số đề, kỹ năng nào trùng với bài đang mở; cả đề thì chỉ ghi số đề; điện thoại hay hàng tab chật thì Đề 10 · P2 */
    function nameOf(x, me, ngan) {
      var A = String(x.n || '').split(' · '), B = me ? String(me.n || '').split(' · ') : [], z = A.length - 1, T = A.filter(function (t, i) { return (i === z && (x.p || []).length) || t !== B[i]; }); if (!T.length) T = [A[z]];
      if (!ngan) return T.join(' · '); if (T.length > 2) T = [T[0], T[T.length - 1]]; return T.join(' · ').replace(/(Passage|Part|Task) (?=\d)/, function (m) { return m.charAt(0); });
    }
    function linkOf(x) {
      var u = new URL(x.path, HOME); if ((x.p || []).length && !/-lesson\.html/.test(x.path)) { u.searchParams.set('p', x.p[0]); if (/^soan\//.test(x.path)) u.searchParams.set('b', '1'); }
      u.searchParams.set('s', cur); return u.href;
    }
    /* tên em, font hay phần bị ẩn làm đổi bề rộng thì tính lại */
    function sizeOf(b, h) { return [h ? h.offsetHeight : 0, b.clientWidth, b.scrollWidth, [].filter.call(b.children, function (x) { return x.offsetWidth; }).length].join(); }
    function extra() {
      var me = ALL.filter(same)[0], U = {}, L = ALL.filter(function (x) { return x.path && !same(x) && !U[x.path] && (U[x.path] = 1); });
      var N = [].slice.call(document.querySelectorAll('.tabs, #ft .seq')).filter(function (b) { return b.querySelector('.tab,.gbp'); }), box = N.filter(function (b) { return b.offsetWidth; })[0] || N[0]; if (!box) return;
      var hd = box.closest('#hd,#ft'), key = JSON.stringify(L.map(function (x) { return [x.n, x.path, x.p]; })); if (key === XK && XB === box && XW === innerWidth && (!L.length || box.querySelector('.gbx') && sizeOf(box, hd) === XH)) return;
      var A = document.activeElement, held = A && A.classList.contains('gbx') ? A.getAttribute('data-u') : ''; XK = key; XB = box; XW = innerWidth;
      [].forEach.call(document.querySelectorAll('.gbx'), function (a) { a.remove(); }); [].forEach.call(document.querySelectorAll('.gbx-on'), function (b) { b.classList.remove('gbx-on', 'gbx-t'); b.style.flex = b.style.maxWidth = ''; }); if (!L.length) return;
      /* mỗi khung đề một kiểu tab: mượn kiểu của tab chưa chọn đang có ở trang; IELTS trên điện thoại vẽ tên phần bằng ::before */
      var tall = hd ? hd.offsetHeight : 0, t = document.createElement('button'), css = {}; t.className = box.querySelector('.tab') ? 'tab' : 'gbp'; t.textContent = 'A'; t.setAttribute('data-s', 'A'); box.classList.add('gbx-on'); box.append(t);
      var g = getComputedStyle(t); LIKE.forEach(function (k) { css[k] = g[k]; }); if (parseFloat(css.fontSize) < 12) css.fontSize = getComputedStyle(t, '::before').fontSize; if (parseFloat(css.fontSize) < 12) css.fontSize = '14px'; t.remove();
      L.forEach(function (x) {
        var a = document.createElement('button'), u = linkOf(x); a.type = 'button'; a.className = 'gbx'; a.setAttribute('data-u', u); a.textContent = nameOf(x, me, innerWidth <= 700); a.title = x.n; a.onclick = function () { location.assign(u); };
        Object.keys(css).forEach(function (k) { a.style[k] = css[k]; }); box.append(a); if (u === held) a.focus();
      });
      /* chật: rút tên, rồi thu khoảng cách giữa các tab, để tab mới luôn thấy được và thanh đầu trang không xuống thêm hàng; vẫn không đủ thì nhóm nút bên phải mới xuống hàng */
      var mv = hd && hd.querySelector('.mv'), over = function () { return box.scrollWidth > box.clientWidth + 1; }; if (mv && mv.offsetWidth && Math.abs(mv.getBoundingClientRect().top - box.getBoundingClientRect().top) < 30) box.style.maxWidth = '58%';
      if (innerWidth > 700 && box.offsetWidth) {
        if (tall && hd.offsetHeight > tall + 2) box.style.flex = '1 1 0';
        if (over()) [].forEach.call(box.querySelectorAll('.gbx'), function (a, k) { a.textContent = nameOf(L[k], me, true); }); if (over()) box.classList.add('gbx-t'); if (over()) { box.style.flex = ''; box.classList.remove('gbx-t'); }
      }
      XH = sizeOf(box, hd);
    }
    function show(b, on) { var o = on ? '' : 'none'; if (b.style.display === o) return; if (o) b.style.setProperty('display', o, 'important'); else b.style.removeProperty('display'); }
    /* phần không có ở trang này thì coi như không khóa, kẻo ẩn hết */
    /* trong giờ học Practice không cần nộp, không tính điểm: ẩn nút Submit (Bảo chốt 01/01/2027); Writing vẫn nộp để chấm */
    document.head.insertAdjacentHTML('beforeend', '<style>.gbx{font-family:inherit;text-decoration:none;white-space:nowrap;cursor:pointer;flex-shrink:0!important;width:auto!important}.gbx-on.gbx-on.gbx-on{display:flex!important;overflow-x:auto;flex-wrap:nowrap;min-width:0;scrollbar-width:none}.gbx-on::-webkit-scrollbar{display:none}.gbx-on>*{flex-shrink:0!important}.gbx-t.gbx-t>*{padding-left:7px!important;padding-right:7px!important}html.gb-lop.gb-lop.gb-lop :is(.sbar:not(:has(.sdone,.ghost)),.sbar .pill:not(.ghost),#hd button[title^="Submit"],.gb-nop){display:none!important}</style>');
    function hold() { lock(); extra(); }
    function lock() {
      var lop = R.length > 0 && !/-writing-/.test(location.pathname); document.documentElement.classList.toggle('gb-lop', lop);
      if (lop) [].forEach.call(document.querySelectorAll('#ft button, #hd button'), function (b) { if (/^Submit/.test(b.textContent.trim())) b.classList.add('gb-nop'); });
      var A = W, B = [].slice.call(document.querySelectorAll('.tabs, #ft .seq')).filter(function (b) { return b.querySelector('.tab'); }); if (!B.length) return;
      if (A && !A.some(function (i) { return i < B[0].querySelectorAll('.tab').length; })) A = null;
      B.forEach(function (b) { [].forEach.call(b.querySelectorAll('.tab'), function (t, i) { show(t, !A || A.indexOf(i) >= 0); }); });
      var T = [].slice.call(B[0].querySelectorAll('.tab')), G = document.querySelectorAll('#tiles .tg'); if (G.length === T.length) [].forEach.call(G, function (g, i) { show(g, !A || A.indexOf(i) >= 0); });
      if (!A) return; if (A.length === 1) [].forEach.call(document.querySelectorAll('.ov button'), function (b) { if (/^(Passage tiếp theo|Next part|Phần tiếp theo)$/.test(b.textContent.trim())) show(b, false); });
      if (document.querySelector('.ov')) return;
      var ok = A.filter(function (i) { return i < T.length; }), at = T.findIndex(function (b) { return b.classList.contains('on'); }); if (at < 0) at = T.findIndex(function (b) { return b.closest('.pcap'); });
      if (at >= 0 && ok.length && ok.indexOf(at) < 0) T[ok.reduce(function (a, i) { return Math.abs(i - at) < Math.abs(a - at) ? i : a; })].click();
    }
    setInterval(function () { ask(); hold(); }, 250);
  })();
  window.GBCode = { clean: clean };
})();
