/* Trang bài của đề soạn trong Học liệu: <chương trình>-mock.html, -practice.html, -inclass.html?d=<mã đề>.
   Không có file riêng từng đề: hỏi mã, lấy nội dung đề từ Supabase (student_exam, teacher_exam), thay vào khung của một đề đang chạy (FRAME) rồi mở khung đó tại chỗ.
   Bản học sinh nhận về không có đáp án. Vị trí nút và giao diện điện thoại Bảo đã chỉnh áp lại bằng exam-pos.js, exam-phone.js.
   Sửa khung (file ở FRAME) thì chạy node tools/check-soan.mjs. Sửa file này thì tăng ?v= ở mọi trang trong soan/. */
(function () {
  'use strict';
  var sc = document.currentScript, page = sc.dataset.page, ver = sc.dataset.v, ROOT = new URL('../', sc.src).href;
  var FRAME = { tn: 'ac12/tn15/ac12-tn-15-' }, POS = 'exam-pos.js?v=1', PHONE = 'exam-phone.js?v=1';
  var Q = new URLSearchParams(location.search), d = Q.get('d') || '', tpl = null, T = null, IC = ver === 'inclass';
  var get = function (s, k) { try { return window[s].getItem(k) || ''; } catch (e) { return ''; } };
  var given = (Q.get('s') || decodeURIComponent(location.hash.slice(1))).trim(), code = given || (IC ? get('sessionStorage', 'ic_code') : '');
  /* khung bài xóa phần sau dấu ? khi vào bài; giữ lại số đề để tải lại trang vẫn đúng đề */
  var rs = history.replaceState.bind(history), keep = function (u) { var z = new URL(u, location.origin + location.pathname); z.searchParams.set('d', d); return z.pathname + z.search + z.hash; };
  history.replaceState = function (a, b, u) { return rs(a, b, typeof u === 'string' ? keep(u) : u); };
  var safe = function (o) { return JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' '); }, inJs = function (s) { return safe(String(s)).slice(1, -1); };

  function frame() {
    if (tpl) return Promise.resolve();
    return fetch(ROOT + FRAME[page] + ver + '.html', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('frame'); return r.text(); }).then(function (t) {
      var a = t.indexOf('window.DATA='), b = t.indexOf('</script>', a); if (a < 0 || b < 0) throw new Error('frame');
      T = JSON.parse(t.slice(a + 12, b).replace(/;\s*$/, '')); tpl = [t.slice(0, a), t.slice(b)];
    });
  }
  function rpc(f, body) {
    return fetch(T.sb.url + '/rest/v1/rpc/' + f, { method: 'POST', headers: { apikey: T.sb.key, Authorization: 'Bearer ' + T.sb.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || 'http'); return j; }); });
  }
  /* chữ trong khung nói về đề gốc -> đề này; chỗ nào không còn thì báo để biết khung đã đổi */
  function swap(t, list) { list.forEach(function (x) { var n = t.split(x[0]).length - 1; if (!n && !x[2]) (window.__soan = window.__soan || []).push(String(x[0])); t = t.split(x[0]).join(x[1]); }); return t; }
  function build(R) {
    var L = R.live, P = L.passages, n = P.reduce(function (s, p) { return s + p.range[1] - p.range[0] + 1; }, 0), names = P.map(function (p) { return p.label; }), last = names.pop(), list = names.length ? names.join(', ') + ' và ' + last : last;
    var nm = { mock: 'Mock test', practice: 'Practice', inclass: 'In-class' }[ver], title = L.title + ' (' + nm + ')', key = 'soan/' + page + '-' + d + '-' + (ver === 'mock' ? 'mock' : 'practice') + '.html';
    var D = { mode: ver === 'mock' ? 'mock' : 'practice', title: title, code: R.code, tfng: [], legend: [], sb: T.sb, passages: P }; if (IC) D.eloc = (R.teacher || {}).eloc || {};
    var old = T.passages, on = old.reduce(function (s, p) { return s + p.range[1] - p.range[0] + 1; }, 0), ol = old.map(function (p) { return p.label; }), oz = ol.pop(), olist = ol.join(', ') + ' và ' + oz;
    var head = swap(tpl[0], [[T.title, title.replace(/&/g, '&amp;').replace(/</g, '&lt;')]]), tail = swap(tpl[1], [['h("span", { text: o[1] })', 'h("span", { html: o[1] })']].concat(IC ? [] : [[on + ' câu', n + ' câu'], [old.length + ' phần', P.length + ' phần'], [olist, inJs(list)]]))
      .replace(/(FILEKEY = )"[^"]*"/, function (m, a) { return a + safe(key); });
    var ui = IC ? null : L.ui || R.ui, pos = R.pos, add = '';
    if (pos) add += '<script src="' + ROOT + POS + '"><\/script>'; if (ui) add += '<script src="' + ROOT + PHONE + '"><\/script>';
    if (add) add += '<script>(function(){var k=0,t=setInterval(function(){if(!document.querySelector(".tabs .tab"))return++k>400&&clearInterval(t);clearInterval(t);' + (ui ? 'GBExamPhone.set(' + safe(ui) + ');' : '') + (pos ? 'GBExamPos.set(' + safe(pos) + ',{ver:"' + ver + '",edit:false,tell:function(){}});' : '') + '},40)})()<\/script>';
    var base = '<base href="' + ROOT + FRAME[page] + '">'; add = '<style>.pt{white-space:pre-line}</style>' + add;
    return (head + 'window.DATA=' + safe(D) + ';' + tail).replace(/<head[^>]*>/i, function (m) { return m + base; }).replace(/<\/body>|$/i, function (m) { return add + m; });
  }

  var box, inp, msg, go;
  function ask() {
    document.body.innerHTML = '<style>html,body{height:100%;margin:0}body{font:16px/1.5 Arial,Helvetica,sans-serif;color:#111;background:#F3F2EF;display:grid;place-items:center}form{width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#fff;border-radius:10px;padding:24px}h1{font-size:20px;margin:0 0 6px}p{margin:0 0 14px}#m{min-height:24px;color:#8A2B1E;margin:10px 0}input{width:100%;box-sizing:border-box;height:46px;font:inherit;border:1.5px solid #9B978D;border-radius:6px;padding:0 12px}input:focus-visible,button:focus-visible{outline:3px solid #C9922B;outline-offset:2px}button{height:44px;padding:0 24px;border:0;border-radius:999px;background:#1B1D22;color:#fff;font:600 15px Arial,Helvetica,sans-serif;cursor:pointer}</style><form><h1></h1><p></p><input autocomplete="off" spellcheck="false"><div id="m" role="status"></div><button></button></form>';
    box = document.querySelector('form'); inp = box.querySelector('input'); msg = box.querySelector('#m'); go = box.querySelector('button');
    box.querySelector('h1').textContent = IC ? 'In-class' : ver === 'mock' ? 'Mock test' : 'Practice'; box.querySelector('p').textContent = IC ? 'Enter the teacher code to open this lesson.' : 'Enter your student code to start.'; inp.type = IC ? 'password' : 'text';
    inp.setAttribute('aria-label', IC ? 'Teacher code' : 'Student code'); go.textContent = 'Start'; inp.value = code || (IC ? '' : get('localStorage', 'sc'));
    box.onsubmit = function (e) { e.preventDefault(); code = inp.value.trim(); if (!code) { msg.textContent = 'Please enter the code.'; return; } open(); }; inp.focus();
  }
  function fail(e) {
    var m = String(e && e.message || e), t = /student_not_found/.test(m) ? 'Student code not found. Please check it and try again.' : /assignment_not_found/.test(m) ? (IC || code === '0000' ? 'This lesson has not been published.' : 'This test has not been assigned to your class.') : /forbidden/.test(m) ? 'Teacher code not accepted.' : '';
    if (IC && /forbidden/.test(m)) { try { sessionStorage.removeItem('ic_code'); } catch (x) { /* bị chặn */ } }
    if (!box) ask(); msg.textContent = t || 'Could not load this test. Check your internet connection and try again.'; go.disabled = false; go.textContent = t ? 'Start' : 'Try again';
  }
  function open() {
    if (msg) { msg.textContent = 'Loading...'; go.disabled = true; }
    return frame().then(function () { return IC || code === '0000' ? rpc('teacher_exam', { p_teacher_code: code, p_exam: +d }).then(function (r) { r.code += ver === 'mock' ? '-Mock' : '-Practice'; return r; }) : rpc('student_exam', { p_student_code: code, p_exam: +d, p_kind: ver }); }).then(function (R) {
      var html = build(R); rs(null, '', location.pathname + '?d=' + d + '&s=' + encodeURIComponent(code)); document.open(); document.write(html); document.close();
    }).catch(fail);
  }
  addEventListener('DOMContentLoaded', function () { if (!FRAME[page] || !/^\d+$/.test(d)) { ask(); go.disabled = inp.disabled = true; msg.textContent = 'This link is incomplete. Please open the test from your student page.'; } else if (code) open(); else ask(); }, { once: true });
})();
