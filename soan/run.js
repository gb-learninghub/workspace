/* Trang bài dùng chung cho mọi đề soạn trong Học liệu: de-mock.html, de-practice.html, de-inclass.html?d=<mã đề>.
   Không có file riêng từng đề: hỏi mã, lấy nội dung đề từ Supabase (student_exam, teacher_exam), thay vào khung của một đề đang chạy (FRAME, đề ghi sẵn dùng khung nào ở live.frame) rồi mở khung đó tại chỗ.
   de: TN THPT, V-ACT, Global Success, Giao tiếp, TOEIC; reading, listening, writing: IELTS. Phần nghe: exam-audio.js. Hình: exam-pic.js.
   Bản học sinh nhận về không có đáp án. Vị trí nút, chữ, bố cục, cách làm bài Bảo đã chỉnh (theo loại máy và dạng bài) áp lại bằng exam-pos.js, exam-look.js, exam-phone.js. Nút ẩn, hiện Student's notes: exam-notes.js. Xem đáp án sau khi nộp: exam-answers.js. Làm lại Mock: exam-retry.js.
   Chế độ Lý thuyết của đề (live.ly): de-lesson.html?d=<mã>, exam-lesson.js vẽ thẳng; Practice và In-class có tab Lý thuyết đứng trước bài tập 1, mở ngay trong trang.
   Bài Lý thuyết riêng (cũ): doc-lesson.html?d=<mã>, không mượn khung nào, soan/doc.js vẽ thẳng.
   Sửa khung (file ở FRAME) thì chạy node tools/check-soan.mjs. Sửa file này thì tăng ?v= ở bốn trang trong soan/. */
(function () {
  'use strict';
  var sc = document.currentScript, ver = sc.dataset.v, ROOT = new URL('../', sc.src).href;
  var FRAME = { de: 'ac12/tn15/ac12-tn-15-', reading: 'ielts/de13/ielts13-reading-', listening: 'ielts/de13/ielts13-listening-', writing: 'ielts/de13/ielts13-writing-' };
  var POS = 'exam-pos.js?v=2', PHONE = 'exam-phone.js?v=7', ROOTW = 'exam-root.js?v=1', LINE = 'exam-line.js?v=1', WORDS = 'exam-words.js?v=4', SPOT = 'exam-spot.js?v=1', LOOK = 'exam-look.js?v=7', NOTES = 'exam-notes.js?v=2', ANS = 'exam-answers.js?v=2', AGAIN = 'exam-retry.js?v=2', DRAG = 'exam-drag.js?v=1', SND = 'exam-audio.js?v=4', SAY = 'exam-say.js?v=3', OPEN = 'exam-open.js?v=2', PIC = 'exam-pic.js?v=4', CSS = 'soan/khung.css?v=6', LYC = 'soan/ly.css?v=3', NGHE = 'soan/nghe', FMT = 'exam-fmt.css?v=3', FLAT = 'soan/phang.css?v=7', FOC = 'inclass-focus.js?v=11', DOC = 'soan/doc.js?v=2', LES = 'exam-lesson.js?v=20', ROOM = 'inclass-room.js?v=18', READ = ver === 'lesson', THEO = ver === 'theory';
  var SB = { url: 'https://bumaiagvgpewhvczgwio.supabase.co', key: 'sb_publishable_B563fC34wnTDCGSZv29euw_6P3mFRs5' }; /* khoá công khai, giống lms.js */
  var Q = new URLSearchParams(location.search), d = Q.get('d') || '', tpl = null, T = null, IC = ver === 'inclass', AT = Q.get('p'), INSIDE = (/^[12]$/.exec(Q.get('in')) || [''])[0] /* mở trong trang bài: 1 In-class, 2 Practice */;
  var get = function (s, k) { try { return window[s].getItem(k) || ''; } catch (e) { return ''; } };
  var given = (Q.get('s') || decodeURIComponent(location.hash.slice(1))).trim(), code = given || (IC ? get('sessionStorage', 'ic_code') : '');
  /* khung bài xóa phần sau dấu ? khi vào bài; giữ lại số đề để tải lại trang vẫn đúng đề */
  var rs = history.replaceState.bind(history), keep = function (u) { var z = new URL(u, location.origin + location.pathname); z.searchParams.set('d', d); return z.pathname + z.search + z.hash; };
  history.replaceState = function (a, b, u) { return rs(a, b, typeof u === 'string' ? keep(u) : u); };
  var safe = function (o) { return JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' '); }, inJs = function (s) { return safe(String(s)).slice(1, -1); };

  function frame(f) {
    if (tpl) return Promise.resolve();
    return fetch(ROOT + FRAME[f] + ver + '.html', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('frame'); return r.text(); }).then(function (t) {
      /* file Mock làm khung có sẵn nút Làm lại không giới hạn; đề soạn theo live.tries của riêng nó nên bỏ đi */
      t = t.replace(/<script src="[^"]*exam-retry\.js[^"]*"><\/script><script>GBExamRetry\.start\([^<]*\)<\/script>/, '').replace('Bài này được làm lại nhiều lần, điểm tính ở lần đầu.', 'Đây là một lượt thi (test attempt) duy nhất và được tính điểm vào kết quả của bạn.');
      var a = t.indexOf('window.DATA='), b = t.indexOf('</script>', a); if (a < 0 || b < 0) throw new Error('frame');
      T = JSON.parse(t.slice(a + 12, b).replace(/;\s*$/, '')); tpl = [t.slice(0, a), t.slice(b).replace(/<script src="[^"]*inclass-focus\.js[^"]*"><\/script>/, '')]; /* khung mượn có sẵn file này, TOEIC không dùng nên bỏ ra, build tự thêm */
    });
  }
  function rpc(f, body) {
    return fetch(SB.url + '/rest/v1/rpc/' + f, { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || 'http'); return j; }); });
  }
  /* chữ trong khung nói về đề gốc -> đề này; chỗ nào không còn thì báo để biết khung đã đổi */
  function lost(x) { (window.__soan = window.__soan || []).push(String(x)); }
  function swap(t, list) { list.forEach(function (x) { if (x[0] instanceof RegExp) { if (!x[0].test(t)) lost(x[0]); t = t.replace(x[0], function () { return typeof x[1] === 'function' ? x[1].apply(null, arguments) : x[1]; }); return; } if (t.indexOf(x[0]) < 0) lost(x[0]); t = t.split(x[0]).join(x[1]); }); return t; }
  var count = function (P) { return P.reduce(function (s, p) { return s + p.range[1] - p.range[0] + 1; }, 0); }, join = function (a) { a = a.slice(); var z = a.pop(); return a.length ? a.join(', ') + ' và ' + z : z; }, labels = function (P) { return join(P.map(function (p) { return p.label; })); };
  var html = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  /* từng khung: tên bài, dữ liệu riêng, chữ phải thay (chỉ những chỗ khung viết cứng) */
  function names(f, t, no, nm) {
    if (nm) { nm = nm.replace(/ \(/g, '\u00a0('); /* khung cắt tên ở dấu ngoặc đầu tiên */ if (f !== 'de' && ver === 'practice') return nm; t = nm; }
    if (f === 'de') return t + ' (' + { mock: 'Test Mode', practice: 'Practice Mode', inclass: 'In-class' }[ver] + ')';
    if (ver === 'inclass') return t + ' (In-class)'; if (f === 'listening') return t + (ver === 'mock' ? ' (Mock Test)' : ' (Practice)');
    return ver === 'practice' ? (f === 'reading' ? 'Reading' : 'Writing') + ' Practice ' + no : t + (f === 'reading' ? ' (Mock Test)' : ' Mock');
  }
  /* xáo đáp án: mỗi em một thứ tự, tính từ mã học viên nên tải lại hay đổi máy vẫn y vậy. o[0] là chữ gốc (lưu, chấm theo chữ này), o[2] là chữ hiện ra */
  function mix(P, on) {
    return P.map(function (p) { return Object.assign({}, p, { groups: (p.groups || []).map(function (g) { return Object.assign({}, g, { items: g.items.map(function (it) {
      if (g.kind !== 'mcq' || on.indexOf(it[0]) < 0) return it;
      var s = code.toLowerCase() + '|' + d + '|' + it[0], x = 2166136261, i, j, t, o = it[2].slice(); for (i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
      var next = function () { x = (x + 0x6D2B79F5) | 0; var z = Math.imul(x ^ x >>> 15, 1 | x); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };
      for (i = o.length - 1; i > 0; i--) { j = Math.floor(next() * (i + 1)); t = o[i]; o[i] = o[j]; o[j] = t; }
      it = it.slice(); it[2] = o.map(function (y, k) { return [y[0], y[1], 'ABCDEFGH'.charAt(k)]; }); return it;
    }) }); }) }); });
  }
  function fit(f, L, R, D) {
    var P = L.passages || [], MOCK = ver === 'mock', out = [];
    if (f === 'de') {
      D.tfng = []; D.legend = []; D.passages = P; if (IC) D.eloc = (R.teacher || {}).eloc || {};
      out.push(['h("span", { text: o[1] })', 'h("span", { html: o[1] })'], ['h("span", { text: parts[0] })', 'h("span", { html: parts[0] })'], ['h("span", { text: parts[1] || "" })', 'h("span", { html: parts[1] || "" })']); if (L.open) out.push(['h("input", { cls: "gap", type: "text"', 'h(window.GBExamOpen && GBExamOpen.is(n) ? "textarea" : "input", { cls: "gap", type: "text"']); if (IC) return out; if (MOCK && L.mix && L.mix.length) { D.passages = mix(P, L.mix); out.push(['h("b", { text: o[0] })', 'h("b", { text: o[2] || o[0] })']); }
      return out.concat([['LIMIT = 3000', 'LIMIT = ' + (L.mins || 50) * 60], ['50 phút', (L.mins || 50) + ' phút'], [count(T.passages) + ' câu', count(P) + ' câu'], [T.passages.length + ' phần', P.length + ' phần'], [labels(T.passages), inJs(labels(P))]]);
    }
    var N = count(P), at = function (v) { return '(D.passages || D.parts).findIndex(function (z) { return +z.id === +' + v + '; })'; };
    if (L.use && f !== 'writing') out.push(['var pi = x.part - 1;', 'var pi = ' + at('x.part') + '; if (pi < 0) return;']); /* khung dò phần đã nộp theo thứ tự, đề tách thì theo mã phần */
    if (f !== 'writing' && MOCK && N < 40) out.push(['40 câu', N + ' câu'], [/h\("p", \{ text: "Band " \+ bandStr\(state\.total\.score\) \+ " \(thang [^)]*\)\." \}\),/, '']); /* chưa đủ 40 câu thì không quy ra band */
    /* khung đếm cứng câu 1 đến 40: đề thiếu câu nào thì bỏ qua câu đó, kẻo không nộp được, báo nhầm câu chưa làm */
    if (f !== 'writing' && N < 40) {
      D.on = {}; P.forEach(function (p) { for (var n = p.range[0]; n <= p.range[1]; n++) D.on[n] = 1; }); D.lo = P[0].range[0]; D.hi = P[P.length - 1].range[1];
      if (MOCK) out.push(['for (var n = 1; n <= 40; n++) if (', 'for (var n = 1; n <= 40; n++) if (D.on[n] && '], ['for (var k = 1; k <= 40; k++) (', 'for (var k = 1; k <= 40; k++) if (D.on[k]) (']);
      if (f === 'listening') out.push(['pq.disabled = cq <= 1', 'pq.disabled = cq <= D.lo'], ['nq.disabled = cq >= 40', 'nq.disabled = cq >= D.hi'], ['var n = curQ() + d; if (n < 1 || n > 40) return;', 'var n = curQ() + d; while (n >= D.lo && n <= D.hi && !D.on[n]) n += d; if (n < D.lo || n > D.hi) return;']);
    }
    if (f === 'reading') {
      if (L.use) out.push(['pr(b.p_part - 1)', 'pr(' + at('b.p_part') + ')']); if (MOCK && N < 40) out.push([' + ", band " + bandStr(state.total.score)', '']);
      if (MOCK && L.mins && (L.mins !== 60 || P.length !== 3)) out.push(['LIMIT = 3600', 'LIMIT = ' + L.mins * 60], ['"60:00"', '"' + (L.mins < 10 ? '0' : '') + L.mins + ':00"'], ['60 phút', L.mins + ' phút'], ['khoảng 20 phút', 'khoảng ' + Math.round(L.mins / P.length) + ' phút']);
      D.tfng = ['TRUE', 'FALSE', 'NOT GIVEN']; D.legend = []; D.passages = IC && L.use ? P.map(function (p) { return Object.assign({ short: 'Passage ' + p.id }, p); }) : P; /* remote gọi tên phần theo short */ D.eloc = IC ? (R.teacher || {}).eloc || {} : {};
      return MOCK && P.length !== 3 ? out.concat([['3 passage', P.length + ' passage'], ['Passage 1, 2 và 3', 'Passage ' + join(P.map(function (p) { return p.id; }))]]) : out;
    }
    if (f === 'listening') {
      D.audioBase = ''; D.anyOrder = L.anyOrder || []; D.parts = P.map(function (p, i) { return Object.assign({}, p, { audio: 'snd:' + i }); });
      if (MOCK) { D.audio = 'snd:all'; D.dur = P.map(function (p) { return p.snd ? p.snd[3] : 1; }); if (P.length !== 4) out.push(['4 part', P.length + ' part'], [', mỗi part 10 câu', '']); if (L.use) out.push(['"Part " + (partAt(state.used) + 1)', '"Part " + D.parts[partAt(state.used)].id']); }
      out.push([/"Test \d+ - Listening"/, safe(L.nm || L.title)]);
      if (IC) out.push(['"IELTS13-Listening-Practice"', safe(R.code)], [/var IC_SCR = \[.*\];/, 'var IC_SCR = ' + safe(P.map(function () { return '<p>Chưa có lời thoại.</p>'; })) + ';']);
      return out;
    }
    var K = L.tasks, m = L.mins || K.reduce(function (s, t) { return s + t.mins; }, 0); D.tasks = K; D.mockCode = R.code.replace(/-Practice$/, '-Mock'); if (IC) delete D.mode;
    return MOCK ? [['LIMIT = 2400', 'LIMIT = ' + m * 60], ['li("Viết Task 2, tối thiểu 250 từ.")', K.map(function (t) { return 'li(' + safe('Viết ' + t.name + ', tối thiểu ' + t.min + ' từ.') + ')'; }).join(', ')], ['40 phút', m + ' phút'], ['"40:00"', '"' + m + ':00"']] : out;
  }
  /* chữ đậm, nghiêng, gạch chân trong khung IELTS (khung chỉ nhận chữ thường): dòng nào khớp thì hiện lại đúng kiểu, chữ không đổi nên vị trí highlight không lệch */
  function rich(R) {
    var go = function () { document.querySelectorAll('#passage,#qs,#pw,#task').forEach(function (b) {
      var w = document.createTreeWalker(b, 4), hit = []; while (w.nextNode()) { var t = w.currentNode, k = t.data.replace(/\s+/g, ' ').trim(); if (Object.prototype.hasOwnProperty.call(R, k) && !t.parentNode.closest('mark,[data-rich]')) hit.push([t, k]); }
      hit.forEach(function (x) { var s = document.createElement('span'); s.dataset.rich = ''; s.innerHTML = R[x[1]]; if (s.textContent === x[0].data) x[0].replaceWith(s); });
    }); };
    new MutationObserver(go).observe(document.body, { childList: true, subtree: true }); go();
  }
  /* Practice, In-class: tab Lý thuyết đứng trước bài tập 1 (kiểu ở ly.css), mở ngay dưới hàng tab, bấm tab bài tập là về. Nút không mang class tab vì khung đánh số phần theo .tab */
  function theory(o) {
    var TB = '.tab,.gbp' /* gbp: tab Part của khung Listening, nghe.js */, k = 0, t = setInterval(function () {
      var box = document.querySelector('.tabs'), hd = document.querySelector('#hd'); if (!box || !hd || !box.querySelector(TB)) { if (++k > 400) clearInterval(t); return; } clearInterval(t);
      var b = document.createElement('button'), w = null, f = null, was = -1, R = document.documentElement, tabs = function () { return [].slice.call(box.querySelectorAll(TB)); };
      b.type = 'button'; b.id = 'gbly'; b.className = 'gbt'; b.textContent = 'Lý thuyết'; box.prepend(b);
      var fit = function () { if (w) w.style.top = Math.max(0, hd.getBoundingClientRect().bottom) + 'px'; };
      var note = function () { dispatchEvent(new Event('gbly')); }; /* remote điện thoại vẽ lại thanh phần */
      var shut = function () { if (!w || w.hidden) return; w.hidden = true; b.classList.remove('on'); R.classList.remove('ly-on'); note(); };
      /* Room: mở, đóng Lý thuyết ở máy này thì máy kia theo; bên trong thì trang lý thuyết tự theo nhau. Điện thoại đang là remote thì nút Lý thuyết nằm trong thanh phần của remote (GBLyT) */
      var RM = o.room && window.GBRoom && window.GBRoom.send ? window.GBRoom : null, say = function (v) { if (RM) RM.send({ t: 'say', lyt: v }); }, hi = 0;
      if (RM) {
        var on = RM.on; RM.on = function (m) { if (m.lyt == null) { if (on) on(m); } else if (m.lyt === 1) { if (!w || w.hidden) show(); } else if (m.lyt === 0) shut(); else if (w && !w.hidden) say(1); };
        var ht = setInterval(function () { if (RM.ok()) say('?'); if (RM.ok() || ++hi > 40) clearInterval(ht); }, 300);
      }
      var show = function () {
        var n = tabs().findIndex(function (x) { return x.classList.contains('on'); }), j = Math.max(0, o.at.indexOf(n));
        if (!w) {
          w = document.createElement('div'); w.id = 'gblyw'; f = document.createElement('iframe'); f.title = 'Lý thuyết'; w.append(f); document.body.append(w); new ResizeObserver(fit).observe(hd);
          /* nút Luyện tập trong trang lý thuyết: về đúng phần đó, không mở lại bài */
          f.onload = function () { var D = f.contentDocument; if (!D) return; D.addEventListener('click', function (e) { var a = e.target.closest('.ft a'), p, i; if (!a) return; e.preventDefault(); p = new URL(a.href).searchParams.get('p'); i = p == null ? -1 : o.at[o.p.indexOf(+p)]; shut(); say(0); if (tabs()[i]) tabs()[i].click(); }, true); D.addEventListener('keydown', function (e) { if (e.key === 'Escape') { shut(); say(0); b.focus(); } }); };
        }
        if (j !== was) { was = j; var L0 = RM && f.contentWindow && f.contentWindow.GBLesson; if (L0) L0.turn(o.i[j]); else f.src = o.u + '&p=' + o.i[j]; } w.hidden = false; b.classList.add('on'); R.classList.add('ly-on'); fit(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); note();
      };
      b.onclick = function () { if (!w || w.hidden) { show(); say(1); } }; box.addEventListener('click', function (e) { if (e.target.closest(TB) && w && !w.hidden) { shut(); if (e.isTrusted) say(0); } }, true);
      window.GBLyT = { on: function () { return !!w && !w.hidden; }, open: function () { b.onclick(); }, shut: function () { shut(); say(0); } }; note();
      /* A−, A+ của trang bài chỉnh luôn chữ lý thuyết khi đang mở */
      hd.addEventListener('click', function (e) { var z = e.target.closest('.fsb'), x = z && w && !w.hidden && f.contentDocument && f.contentDocument.querySelector('[data-do=fs][data-v="' + (/\+/.test(z.textContent) ? 1 : -1) + '"]'); if (x) { e.stopPropagation(); x.click(); } }, true);
      addEventListener('keydown', function (e) { if (w && !w.hidden && e.key === 'Escape') { e.stopImmediatePropagation(); shut(); say(0); } }, true);
    }, 40);
  }
  /* từ trang Lý thuyết bấm Luyện tập: vào bài thì mở đúng phần đó */
  function toPart(n) { var k = 0, t = setInterval(function () { var T = document.querySelectorAll('.tabs .tab,.tabs .gbp'); if (++k > 6000) clearInterval(t); if (!T.length || document.querySelector('.ov')) return; clearInterval(t); if (T[n] && !T[n].classList.contains('on')) T[n].click(); }, 100); }
  /* đề tách phần theo từng bản (live.use, exam-publish.js): chỉ giữ phần của bản này; số câu giữ nguyên */
  function only(L) {
    var U = (L.use || {})[ver]; if (!U) return L; var on = function (n) { return U.q.indexOf(+n) >= 0; }, mine = function (p, i) { return U.at.indexOf(i) >= 0; };
    return Object.assign({}, L, L.tasks ? { tasks: L.tasks.filter(mine) } : { passages: L.passages.filter(mine) }, L.anyOrder ? { anyOrder: L.anyOrder.filter(on) } : {}, L.open ? { open: L.open.filter(function (x) { return on(x.n); }) } : {}, L.mix ? { mix: L.mix.filter(on) } : {});
  }
  /* Highlight hai chiều đánh theo thứ tự tab; Luyện tập và In-class lấy phần khác nhau thì phải đổi thứ tự, kẻo hiện nhầm bài đọc.
     Chạy ở In-class: GBTach(hl) đổi từ In-class sang Luyện tập lúc gửi đi, bài của học sinh (teacher_review) đổi ngược lại lúc nhận */
  function hlMap(pr, ic) {
    var turn = function (o, from, to) { var z = {}; Object.keys(o || {}).forEach(function (k) { if (!/^\d+$/.test(k)) { z[k] = o[k]; return; } var j = to.indexOf(from[k]); if (j >= 0) z[j] = o[k]; }); return z; }, F = window.fetch;
    window.GBTach = function (o) { return turn(o, ic, pr); };
    window.fetch = function (u) { var p = F.apply(this, arguments); return /rpc\/teacher_review$/.test(String(u)) ? p.then(function (r) { return r.ok ? r.clone().json().then(function (j) { ((j && j.students) || []).forEach(function (s) { var d = s.draft; if (d) ['hl', 'qq', 'qn'].forEach(function (k) { if (d[k] && typeof d[k] === 'object') d[k] = turn(d[k], pr, ic); }); }); return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); }) : r; }) : p; };
  }
  /* thứ tự phần trong cả đề -> thứ tự tab ở trang này (-1 là bản này không có). Link từ Bài đang học (&b=1) đếm theo bản In-class */
  function tabAt(L, n) { var U = (L.use || {})[ver]; if (Q.get('b') === '1' && L.use) { n = L.use.inclass.at[n]; if (n == null) return -1; } return U ? U.at.indexOf(n) : n; }
  function build(R) {
    window.GBPart = function (n) { var U = ALL.use; return U ? U[ver].at.indexOf(U.inclass.at[n]) : n; }; /* thứ tự phần ở In-class -> tab ở trang này, cho gb-code.js khóa phần trong giờ học */
    var ALL = R.live, L = only(ALL), f = L.frame, no = (/(\d+)/.exec(L.title) || [])[1] || '', title = names(f, L.title, no, L.nm), key = 'soan/de-' + d + '-' + (ver === 'mock' ? 'mock' : 'practice') + '.html', P = L.passages || [];
    var D = { mode: ver === 'mock' ? 'mock' : 'practice', title: title, code: R.code, sb: SB }, list = fit(f, L, R, D);
    if (ver === 'mock' && L.tries && f !== 'writing') list = list.concat([['Đây là một lượt thi (test attempt) duy nhất và được tính điểm vào kết quả của bạn.', (+L.tries ? 'Bài này được làm ' + L.tries + ' lần' : 'Bài này được làm lại nhiều lần') + ', điểm tính ở lần đầu.']]);
    var head = swap(tpl[0], [[/<title>[^<]*<\/title>/, '<title>' + html(title) + '</title>']]).replace(/(<meta name="assignment-title" content=")[^"]*"/, function (m, a) { return a + html(title) + '"'; });
    var tail = swap(tpl[1], list); if (f !== 'writing' || !IC) tail = swap(tail, [[/(FILEKEY = |fileKey: )"ielts[^"]*"|(FILEKEY = )"[^"]*"/, function (m, a, b) { return (a || b) + safe(key); }]]);
    var W = IC && ALL.use && f !== 'writing' && f !== 'listening' && ALL.use.practice.at.join() !== ALL.use.inclass.at.join(); if (W) tail = swap(tail, [['GBClassHl.teacher(D, function () { return state.hl; }, function () { return TQQ; }', 'GBClassHl.teacher(D, function () { return GBTach(state.hl); }, function () { return GBTach(TQQ); }']]);
    var ui = IC ? null : L.ui || R.ui, phone = ui && f === 'de', pos = R.pos, src = function (u) { return '<script src="' + ROOT + u + '"><\/script>'; }, add = '', run = '';
    if (ver === 'mock') add += src(NOTES) + (L.lockn ? '<script>GBExamNotes.off()<\/script>' : ''); if (ver === 'mock' && L.tries && f !== 'writing') add += src(AGAIN) + '<script>GBExamRetry.start(' + safe({ max: +L.tries, parts: f === 'de' ? [1] : P.map(function (p) { return +p.id; }) }) + ')<\/script>'; var see = ver === 'practice' && L.showp != null ? L.showp : L.show; if (!IC && see && see !== '0') add += src(ANS) + '<script>GBExamAnswers.start(' + safe(see) + ')<\/script>'; if (f === 'reading') add += src(DRAG); if (pos) add += src(POS); if (ui) add += src(LOOK); if (phone) add += src(PHONE); if (IC && f === 'de' && /^(?:GS|TN|DGNL)\d/i.test(R.code)) add += src(FOC); /* câu đang chữa: Global Success, TN THPT, V-ACT */ if (P.some(function (p) { return p.snd; })) add += src(SND) + '<script>GBExamAudio.start(window.DATA)<\/script>'; if (ver !== 'mock' && ALL.ly && ALL.ly.length) add += '<link rel="stylesheet" href="' + ROOT + LYC + '"><script>(' + theory + ')(' + safe({ at: L.ly.map(function (z) { return z.p == null ? -1 : ALL.use ? ALL.use[ver].at.indexOf(z.p) : z.p; }), i: L.ly.map(function (z) { return z.i; }), p: L.ly.map(function (z) { return z.p; }), u: ROOT + 'soan/de-lesson.html?d=' + d + '&in=' + (IC ? 1 : 2) + '&s=' + encodeURIComponent(code), room: IC }) + ')<\/script>'; if (!IC && /^\d+$/.test(AT || '') && tabAt(ALL, +AT) >= 0) add += '<script>(' + toPart + ')(' + tabAt(ALL, +AT) + ')<\/script>';
    if (f === 'de' && P.some(function (p) { return (p.groups || []).some(function (g) { return g.root && Object.keys(g.root).some(function (n) { return g.root[n]; }); }); })) add += src(ROOTW) + '<script>GBExamRoot.start()<\/script>'; /* ô từ gốc ở bài Dạng của từ */
    if (f === 'de' && !IC) add += src(LINE) + '<script>if(GBExamLine.on(window.DATA.passages))GBExamLine.start()<\/script>'; /* viết câu: từ cho sẵn nằm trong khung viết */
    if (P.some(function (p) { return p.words || p.sets; })) add += src(WORDS) + '<script>GBExamWords.start()<\/script>'; /* khung từ kéo thả */
    if (L.pics) add += src(PIC) + '<script>GBExamPic.start(' + safe(L.pics) + ')<\/script>'; if (L.pics && L.pics.some(function (x) { return x[6] && x[6].length; })) add += src(SPOT) + '<script>GBExamSpot.start(' + safe(L.pics) + ',{ic:' + IC + '})<\/script>'; /* ô điền đặt trên hình */
    if (f === 'de' && L.say && L.say.length) add += src(SAY) + '<script>GBExamSay.start(' + safe(L.say) + ')<\/script>'; /* loa đọc từng từ ở phần Ngữ âm */
    if (ui) run += 'var u=' + safe(ui) + ';GBExamLook.set(GBExamLook.norm(u));'; if (pos) run += 'GBExamPos.set(' + safe(pos) + ',{ver:"' + ver + '",edit:false,tell:function(){}});';
    if (run) add += '<script>(function(){var k=0,t=setInterval(function(){if(!document.querySelector(".tabs .tab,#ft .tab"))return++k>400&&clearInterval(t);clearInterval(t);' + run + '},40)})()<\/script>';
    if (L.rich) add += '<script>(' + rich + ')(' + safe(L.rich) + ')<\/script>'; if (f === 'de' && count(P) > 60) add += '<script>document.body.classList.add("many")<\/script>';
    add = '<link rel="stylesheet" href="' + ROOT + FMT + '">' + (f === 'de' ? '<link rel="stylesheet" href="' + ROOT + CSS + '">' + (IC ? '<script>document.documentElement.classList.add("is-ic")<\/script>' : '') : f === 'listening' ? '<link rel="stylesheet" href="' + ROOT + NGHE + '.css?v=1">' + src(NGHE + '.js?v=1') + '<style>@media(max-width:640px){#pw .mrow:not(.multi)>.qi{white-space:normal!important}}</style>' : '') + (IC ? '' : '<link rel="stylesheet" href="' + ROOT + FLAT + '">' + (f === 'de' ? '' : '<script>document.documentElement.classList.add("is-ie")<\/script>')) + add;
    tail = tail.replace(/(cls: "bsub", text: )"Mock [Tt]est"/g, '$1"Test Mode"').replace(/Mock Test không có tra từ/g, 'Test Mode không có tra từ'); /* chữ hiện ra là Test Mode, mã bài vẫn là Mock (Bảo yêu cầu 31/12/2026) */
    return (head + 'window.DATA=' + safe(D) + ';' + tail).replace(/<head[^>]*>/i, function (m) { return m + '<base href="' + ROOT + FRAME[f] + '">' + (W ? '<script>(' + hlMap + ')(' + safe(ALL.use.practice.at) + ',' + safe(ALL.use.inclass.at) + ')<\/script>' : '') + (f === 'de' && L.open ? src(OPEN) + '<script>GBExamOpen.start(' + safe(L.open) + ',' + safe({ mock: ver === 'mock', ic: IC, code: code, sb: SB }) + ')<\/script>' : ''); }).replace(/<\/body>|$/i, function (m) { return add + m; });
  }

  var box, inp, msg, go;
  function ask() {
    document.body.innerHTML = '<style>html,body{height:100%;margin:0}body{font:16px/1.5 Be Vietnam Pro,Arial,Helvetica,sans-serif;color:#111;background:#F3F2EF;display:grid;place-items:center}form{width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#fff;padding:24px}h1{font-size:20px;margin:0 0 6px}p{margin:0 0 14px}#m{min-height:24px;color:#8A2B1E;margin:10px 0}input{width:100%;box-sizing:border-box;height:46px;font:inherit;border:1px solid #6B6F78;border-radius:0;padding:0 12px}input:focus-visible,button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}button{height:44px;padding:0 24px;border:0;border-radius:0;background:#1B1D22;color:#fff;font:600 15px Be Vietnam Pro,Arial,Helvetica,sans-serif;cursor:pointer}</style><form><h1></h1><p></p><input autocomplete="off" spellcheck="false"><div id="m" role="status"></div><button></button></form>';
    box = document.querySelector('form'); inp = box.querySelector('input'); msg = box.querySelector('#m'); go = box.querySelector('button');
    box.querySelector('h1').textContent = IC ? 'In-class' : READ || THEO ? 'Lý thuyết' : ver === 'mock' ? 'Test Mode' : 'Practice Mode'; box.querySelector('p').textContent = IC ? 'Enter the teacher code to open this lesson.' : 'Enter your student code to start.'; inp.type = IC ? 'password' : 'text';
    inp.setAttribute('aria-label', IC ? 'Teacher code' : 'Student code'); go.textContent = 'Start'; inp.value = code || (IC ? '' : get('localStorage', 'sc'));
    box.onsubmit = function (e) { e.preventDefault(); code = inp.value.trim(); if (!code) { msg.textContent = 'Please enter the code.'; return; } open(); }; inp.focus();
  }
  function fail(e) {
    var m = String(e && e.message || e), t = /student_not_found/.test(m) ? 'Student code not found. Please check it and try again.' : /assignment_not_found/.test(m) ? (IC || code === '0000' ? 'This lesson has not been published.' : 'This test has not been assigned to your class.') : /forbidden/.test(m) ? 'Teacher code not accepted.' : /no_theory/.test(m) ? 'Bài này chưa có lý thuyết.' : '';
    if (IC && /forbidden/.test(m)) { try { sessionStorage.removeItem('ic_code'); } catch (x) { /* bị chặn */ } }
    if (!box) ask(); msg.textContent = t || 'Could not load this test. Check your internet connection and try again.'; go.disabled = false; go.textContent = t ? 'Start' : 'Try again';
  }
  function open() {
    if (msg) { msg.textContent = 'Loading...'; go.disabled = true; }
    return (IC || code === '0000' ? rpc('teacher_exam', { p_teacher_code: code, p_exam: +d }).then(function (r) { r.code += ver === 'mock' ? '-Mock' : '-Practice'; return r; }) : rpc('student_exam', { p_student_code: code, p_exam: +d, p_kind: THEO ? 'lesson' : READ ? 'practice' : ver })).then(function (R) {
      if (THEO) {
        if (!R.live.ly || !R.live.ly.length) throw new Error('no_theory');
        var RM = code === '0000' && INSIDE !== '2'; /* In-class: các máy theo nhau */ return Promise.all([LES, SAY].concat(RM ? [ROOM] : []).map(function (u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = ROOT + u; s.onload = ok; s.onerror = function () { no(new Error('doc')); }; document.head.append(s); }); })).then(function () {
          var css = document.createElement('link'), me = '&s=' + encodeURIComponent(code), P = R.live.ly; css.rel = 'stylesheet'; css.href = ROOT + FMT; document.head.append(css); var url = function (i) { rs(null, '', location.pathname + '?d=' + d + me + '&p=' + i + (INSIDE ? '&in=' + INSIDE : '')); }, at = P.some(function (z) { return z.i === +AT; }) && AT !== null ? +AT : P[0].i; url(at);
          window.GBLesson.show({ title: String(R.live.nm || R.live.title || '').replace(/ - /g, ' · '), parts: P }, { part: at, url: url, say: window.GBExamSay.play, room: RM ? { code: 'ly-' + d, sb: SB } : null,
            inside: !!INSIDE, go: INSIDE === '1' || R.live.only || R.prac === false ? null : function (z) { return ROOT + 'soan/de-practice.html?d=' + d + me + (z.p == null || (R.live.use && R.live.use.practice.at.indexOf(z.p) < 0) ? '' : '&p=' + z.p); },
            mark: code === '0000' ? null : { get: function () { return rpc('student_lessons', { p_student_code: code }).then(function (L) { return L.some(function (x) { return String(x.d) === d; }); }); }, set: function (on) { return rpc('student_lesson_save', { p_student_code: code, p_exam: +d, p_on: on }); } }, memo: code === '0000' ? '' : 'gb_ly:' + code.toLowerCase(), save: code === '0000' ? null : function (x) { return rpc('student_vocab_add', { p_student_code: code, p_word: x.w, p_pos: x.p.replace(/[().]+$/, '') || '', p_ipa: x.i || null, p_meaning: x.m || null, p_definition: null, p_file_key: 'soan/de-' + d + '-practice.html' }); } });
        });
      }
      if (READ) {
        if (R.live.frame !== 'ly') throw new Error('frame');
        return new Promise(function (ok, no) { if (window.GBDoc) return ok(); var s = document.createElement('script'); s.src = ROOT + DOC; s.onload = ok; s.onerror = function () { no(new Error('doc')); }; document.head.append(s); }).then(function () { rs(null, '', location.pathname + '?d=' + d + '&s=' + encodeURIComponent(code)); window.GBDoc.show(R.live); });
      }
      if (!FRAME[R.live.frame]) throw new Error('frame'); return frame(R.live.frame).then(function () { return R; });
    }).then(function (R) {
      if (!R) return; var h = build(R); rs(null, '', location.pathname + '?d=' + d + '&s=' + encodeURIComponent(code)); document.open(); document.write(h); document.close();
    }).catch(fail);
  }
  addEventListener('DOMContentLoaded', function () { if (!/^\d+$/.test(d)) { ask(); go.disabled = inp.disabled = true; msg.textContent = 'This link is incomplete. Please open the test from your student page.'; } else if (code) open(); else ask(); }, { once: true });
})();
