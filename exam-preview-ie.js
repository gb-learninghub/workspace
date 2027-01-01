/* Khung Reading, Listening, Writing thật của IELTS cho phần xem và sửa ngay trên giao diện (exam-preview.js gọi; nạp trước file đó).
   Chữ nào sửa được thì trong DATA có dấu nhỏ \uE000<số>\uE001 đứng trước; shim trong khung thấy dấu thì gắn ô gõ vào đúng chỗ đó,
   nên không phụ thuộc cách từng trang vẽ câu hỏi. refs[số] biết ghi chữ mới về đâu trong nháp. */
window.GBExamPreviewIe = (() => {
  'use strict';
  const X = window.GBExamImport, plain = X.plain, KHUNG = 'ielts/de13/ielts13-', L8 = 'ABCDEFGH', BL = /\((\d+)\) ______/g;
  const bare = h => plain(h).trim(), nomark = h => h.replace(/<\/?mark[^>]*>/g, ''), can = S => S.skill !== 'Speaking', base = S => KHUNG + S.skill.toLowerCase() + '-';

  function build(S) {
    const refs = [], key = {}, eloc = {}, at = [], of = [], keys = {}, group = {}, tf = {}, B = { refs: { list: refs, q: {} }, key, eloc, at, of, keys, group, tf, ie: true }; B.pics = window.GBExamPic.map(S, null);
    /* m: chữ có dấu. get/set: đọc, ghi vào nháp */
    const m = (h, set, ph, P, q) => { refs.push({ h, ph: ph || '…', set, P, q }); return '\uE000' + (refs.length - 1) + '\uE001' + plain(h).replace(/\s+/g, ' '); };
    /* đoạn chữ xen chỗ trống: mỗi mẩu chữ một ô sửa; f(số câu) là cách trang mẫu ghi chỗ trống */
    const mix = (r, P, f) => r.h.split(/(\(\d+\) ______)/).map((x, i, A) => { if (i % 2) return f(+/\d+/.exec(x)[0]); const dot = !i && /^\s*[•●▪·–-]\s+/.exec(x); /* trang mẫu tự vẽ dấu đầu dòng */ if (dot) return bare(x.slice(dot[0].length)) ? m(x.slice(dot[0].length), h => { A[0] = dot[0] + h; r.h = A.join(''); }, '…', P) : ''; return bare(x) ? m(x, h => { A[i] = h; r.h = A.join(''); }, '…', P) : x; }).join('');
    const lines = P => { const A = P.lead.split(/<br\s*\/?>/); return A.map((x, i) => m(x, h => { A[i] = h; P.lead = A.join('<br>'); }, 'Gõ lời dẫn', P)); };
    const range = P => { const n = P.qs.map(q => q.n); return 'Question' + (n.length > 1 ? 's ' + n[0] + '–' + n[n.length - 1] : ' ' + n[0]); };
    const stem = (P, q) => m(q.stem, h => { q.stem = h; }, 'Gõ câu hỏi', P, q), bank = P => P.bank.map(b => [b[0], bare(b[1]) ? m(b[1], h => { b[1] = h; }, '…', P) : '']);
    const reuse = P => /more than once|any letter/i.test(P.lead) || new Set(P.qs.map(q => q.key).filter(Boolean)).size < P.qs.filter(q => q.key).length;
    /* câu điền: chữ trước ô, chữ sau ô */
    const around = (P, q) => { const c = /_{3,}/.exec(q.stem); if (!c) return [stem(P, q), '']; const A = [q.stem.slice(0, c.index), q.stem.slice(c.index + c[0].length)], put = () => { q.stem = A[0] + '______' + A[1]; }; return A.map((x, i) => bare(x) || !i ? m(x, h => { A[i] = h; put(); }, i ? '…' : 'Gõ câu hỏi', P, q) : x); };
    const tables = P => { const ids = []; P.sheet.forEach(r => { if (r.c && !ids.includes(r.c[0])) ids.push(r.c[0]); }); return ids.map(id => { const R = []; P.sheet.filter(r => r.c && r.c[0] === id).forEach(r => { const a = R[r.c[1]] || (R[r.c[1]] = []); (a[r.c[2]] = a[r.c[2]] || []).push(r); }); const rows = R.filter(Boolean), w = Math.max(...rows.map(r => r.length)); return rows.map(r => Array.from({ length: w }, (_, i) => r[i] || [])); }); };
    const has = r => (r.h.match(BL) || []).length, lost = P => P.qs.filter(q => !P.sheet.some(r => r.h.includes('(' + q.n + ') ______')));

    S.parts.forEach(P => P.qs.forEach(q => {
      B.refs.q[q.n] = q; keys[q.n] = P.bank || q.opts.length ? q.key : q.ans; if (P.multi) group[q.n] = P.qs.map(z => z.n);
      const yn = /^Yes/.test(P.kind), W = ['TRUE', 'FALSE', 'NOT GIVEN'].map((w, i) => yn && i < 2 ? ['YES', 'NO'][i] : w); if (/True|Yes/.test(P.kind)) tf[q.n] = W;
      if (P.bank || q.opts.length ? q.key : q.ans.trim()) key['q' + q.n] = { a: tf[q.n] && S.skill === 'Reading' ? W['ABC'.indexOf(q.key)] : P.bank || q.opts.length ? q.key : q.ans.split(/\s+\/\s+/), e: q.exp };
    }));

    /* ---- Reading ---- */
    function reading(P) {
      const g = { title: range(P), lines: lines(P), kind: '', items: [] }, one = q => [q.n, stem(P, q)], out = [g];
      if (P.multi) Object.assign(g, { kind: 'multi', n: P.qs.length, firstq: P.qs[0].n, options: P.bank.map(b => [b[0], m(b[1], h => { b[1] = h; }, 'Đáp án ' + b[0], P)]) });
      else if (/True|Yes/.test(P.kind)) { const yn = /^Yes/.test(P.kind), [a, b, c] = tf[P.qs[0].n]; Object.assign(g, { kind: 'tfng', tfng: [a, b, c], legend: yn ? [[a, 'if the statement agrees with the views of the writer'], [b, 'if the statement contradicts the views of the writer'], [c, 'if it is impossible to say what the writer thinks about this']] : [[a, 'if the statement agrees with the information'], [b, 'if the statement contradicts the information'], [c, 'if there is no information on this']], items: P.qs.map(one) }); }
      else if (P.sheet && !P.bank) {
        const T = tables(P), flat = P.sheet.filter(r => !r.c), okT = T.length === 1 && !flat.length && !lost(P).length && T[0].every(r => !r[0].some(has));
        g.items = P.qs.map(q => [q.n, '']); const cellT = c => c.map(r => mix(r, P, n => '{' + n + '}')).join(' ');
        if (okT) { const h0 = T[0][0].every(c => !c.some(has)) && T[0].length > 1; g.kind = 'cells'; g.tbl = { head: h0 ? T[0][0].map(cellT) : T[0][0].map(() => ''), rows: T[0].slice(h0 ? 1 : 0).map(r => r.map(cellT)) }; }
        else {
          const N = [], seen = new Set(); P.sheet.forEach(r => { if (!r.c) { N.push({ h: r.h, text: mix(r, P, n => '{' + n + '}') }); return; } const k = r.c[0] + '.' + r.c[1]; if (seen.has(k)) return; seen.add(k); N.push({ h: '', text: P.sheet.filter(z => z.c && z.c[0] + '.' + z.c[1] === k).map(z => mix(z, P, n => '{' + n + '}')).join('  |  ') }); });
          lost(P).forEach(q => N.push({ h: '', text: stem(P, q) + ' {' + q.n + '}' })); const f = N[0], ti = N.length > 1 && f.h && !has(f) && bare(f.h).length < 90;
          Object.assign(g, { kind: 'notes', notesTitle: ti ? N.shift().text : '\u00a0', notes: N.map(z => ({ type: /^<b>[^<]*<\/b>$/.test(z.h) ? 'section' : '', text: z.text })) });
        }
      } else if (P.bank) {
        const full = P.bank.some(b => bare(b[1]));
        if (P.sheet) { let hold = ''; Object.assign(g, { kind: 'head', bankTitle: 'List of words', dropText: 'Drop here' }); P.sheet.forEach(r => { mix(r, P, n => '\uE002' + n + '\uE002').split(/\uE002(\d+)\uE002/).forEach((x, i) => { if (i % 2) { g.items.push([+x, hold.trim() + ' ____']); hold = ''; } else if (hold.trim() && i === 0) hold += ' ' + x; else if (i && !/\S/.test(x.replace(/\uE000\d+\uE001/g, ''))) hold += ''; else hold += x; }); });
          if (hold.trim() && g.items.length) g.items[g.items.length - 1][1] += ' ' + hold.trim(); lost(P).forEach(q => g.items.push([q.n, stem(P, q) + ' ____'])); g.items.sort((a, b) => a[0] - b[0]); }
        else if (!full) Object.assign(g, { kind: 'para', letters: P.bank.map(b => b[0]), items: P.qs.map(one) });
        else { const para = P.qs.every(q => /^(Paragraph|Section) [A-Z]$/.test(bare(q.stem))), cut = P.qs.every(q => /_{3,}/.test(q.stem)); Object.assign(g, { kind: 'head', items: P.qs.map(q => para ? [q.n, bare(q.stem)] : cut ? [q.n, around(P, q).join('____')] : one(q)), ...(para ? {} : { bankTitle: 'List', dropText: 'Drop here' }) }); }
        if (g.kind === 'head') { if (P.bankTitle) g.bankTitle = m(P.bankTitle, h => { P.bankTitle = h; }, '…', P); g.bank = bank(P); if (reuse(P)) g.reuse = true; }
      } else if (P.kind === 'Điền từ' || !P.qs.some(q => q.opts.length)) Object.assign(g, { kind: 'fill', items: P.qs.map(q => { const [a, b] = around(P, q); return [q.n, a + ' {}' + (b ? ' ' + b : '')]; }) });
      else Object.assign(g, { kind: 'mcq', ...(P.any ? { any: true } : {}), items: P.qs.map(q => [q.n, stem(P, q), q.opts.map((o, i) => [L8[i], m(o, h => { q.opts[i] = h; }, 'Đáp án ' + L8[i], P, q)])]) });
      return out;
    }
    /* ---- Listening ---- */
    function listening(P, gid) {
      const [gi, ...rest] = lines(P), head = { gh: range(P), gi, ...(rest.length ? { gn: rest.join(' ') } : {}) }, qs = P.qs.map(q => q.n), tfs = /True|Yes/.test(P.kind), out = [];
      if (P.qs.some(q => q.opts.length) && !tfs && !P.bank) P.qs.forEach(q => out.push({ gid, kind: 'mcq', qs: [q.n], q: q.n, stem: stem(P, q), opts: q.opts.slice(0, 4).map((o, i) => m(o, h => { q.opts[i] = h; }, 'Đáp án ' + L8[i], P, q)) }));
      else if (P.bank || tfs) {
        const b = { gid, kind: 'match', cont: true, qs, list: tfs ? ['A', 'B', 'C'].map((l, i) => [l, tf[qs[0]][i]]) : bank(P), items: [] };
        if (P.sheet) { P.sheet.forEach(r => { const n = [...r.h.matchAll(BL)].map(z => +z[1]); if (!n.length) b.items.push([null, mix(r, P, () => ''), 1]); else n.forEach((x, i) => b.items.push([x, i ? '' : mix(r, P, () => '…')])); }); lost(P).forEach(q => b.items.push([q.n, stem(P, q)])); }
        else b.items = P.qs.map(q => [q.n, P.multi ? '' : stem(P, q)]); out.push(b);
      } else if (P.sheet) {
        /* một dòng có thể có nhiều chỗ trống: mỗi chỗ trống một ô, chữ giữa hai ô đi với ô sau */
        const cut = r => { const A = mix(r, P, n => '\uE002' + n + '\uE002').split(/\uE002(\d+)\uE002/), o = []; for (let i = 1; i < A.length; i += 2) o.push({ q: +A[i], pre: A[i - 1].trim() }); if (o.length && A[A.length - 1].trim()) o[o.length - 1].post = A[A.length - 1].trim(); return o.length ? o : [{ pre: A[0], h: /^<b>/.test(r.h) || r === P.sheet[0] ? 1 : 0 }]; };
        const T = tables(P); let flat = [], ti = 0; const seen = new Set(), push = () => { if (flat.length) out.push({ gid, kind: 'sent', qs: flat.filter(x => x.q).map(x => x.q), items: flat }); flat = []; };
        P.sheet.forEach(r => {
          if (!r.c) { flat.push(...cut(r)); return; } if (seen.has(r.c[0])) return; seen.add(r.c[0]); push(); const R = T[ti++], q = [];
          /* ô bảng của trang mẫu chỉ nhận một chỗ trống: ô có nhiều chỗ trống thì xuống thêm hàng */
          const rows = R.flatMap(row => { const C = row.map(c => { const z = c.flatMap(cut), txt = z.filter(x => !x.q).map(x => x.pre).join(' '), g = z.filter(x => x.q); if (!g.length) return [txt]; if (txt) g[0].pre = (txt + ' ' + g[0].pre).trim(); g.forEach(x => q.push(x.q)); return g.map(x => ({ q: x.q, pre: x.pre, ...(x.post ? { post: x.post } : {}) })); }); return Array.from({ length: Math.max(...C.map(c => c.length)) }, (_, i) => C.map(c => c[i] == null ? '' : c[i])); });
          const h0 = rows.length > 1 && rows[0].every(c => typeof c === 'string') && !rows[0].some(c => /:\s*$/.test(c)); out.push({ gid, kind: 'table', qs: q, head: h0 ? rows[0] : [], rows: h0 ? rows.slice(1) : rows });
        }); lost(P).forEach(q => flat.push({ q: q.n, pre: stem(P, q) })); push();
      } else out.push({ gid, kind: 'sent', qs, items: P.qs.map(q => { const [a, b] = around(P, q); return { q: q.n, pre: a, ...(b ? { post: b } : {}) }; }) });
      if (out[0]) Object.assign(out[0], head); return out;
    }

    if (S.skill === 'Writing') { /* trang mẫu tự ghi "Write at least ... words" */
      const TIME = /^you should spend/i, LEAST = /^(?:you should )?write at least \d+ words\W*$/i, one = p => p ? m(p.h, h => { p.h = h; }, 'Đoạn trống', S.parts.find(P => P.paras.includes(p))) : '';
      B.tasks = S.parts.map((P, i) => { at.push(i); of[i] = i; const n = +(/\d+/.exec(P.label) || [i + 1])[0]; return { id: n, name: P.label, ...window.GBExamPic.fig(P), mins: n === 1 ? 20 : 40, min: +(/at least (\d+) words/i.exec(P.paras.map(p => bare(p.h)).join(' ')) || [0, n === 1 ? 150 : 250])[1], time: one(P.paras.find(p => TIME.test(bare(p.h)))), lines: P.paras.filter(p => !TIME.test(bare(p.h)) && !LEAST.test(bare(p.h))).map(p => ({ t: one(p), ...(/^<b>[\s\S]*<\/b>$/.test(p.h) ? { q: 1 } : {}) })) }; });
      return B;
    }
    const ts = [...new Set(S.parts.filter(P => P.qs.length).map(P => P.t || 0))].sort((a, b) => a - b);
    if (S.skill === 'Listening') B.anyOrder = S.parts.filter(P => P.multi).flatMap(P => P.qs.map(q => q.n));
    const sets = L => { const W = L.filter(([P]) => P.words).map(([P, i]) => ({ n: P.qs.map(q => q.n), w: P.words.map(w => [w[0], w[1]]), p: i, ...(/more than once|any (?:letter|word)/i.test(P.lead) ? { r: 1 } : {}) })); return W.length ? { sets: W } : {}; }; /* khung từ, xem exam-words.js */
    B.passages = ts.map((t, k) => {
      const mine = S.parts.map((P, i) => [P, i]).filter(([P]) => P.qs.length && (P.t || 0) === t); at.push(mine[0][1]); mine.forEach(([, i]) => { of[i] = k; }); const ns = mine.flatMap(([P]) => P.qs.map(q => q.n)), R = [Math.min(...ns), Math.max(...ns)];
      if (S.skill === 'Listening') return { id: k + 1, label: 'Part ' + (t + 1), range: R, blocks: mine.flatMap(([P, i]) => listening(P, 'g' + i)), audio: '', ...sets(mine) };
      const T = S.texts[t] || { title: '', paras: [] }; T.paras.forEach((p, i) => { for (const z of p.h.matchAll(/<mark data-q="(\d+)">([\s\S]*?)<\/mark>/g)) (eloc[z[1]] = eloc[z[1]] || []).push([i, bare(z[2])]); });
      return { id: k + 1, title: m(T.title, h => { T.title = h; }, 'Gõ tiêu đề', mine[0][0]), paras: T.paras.map(p => { const c = p.src ? null : /^([A-Z])\. (?=\S)/.exec(p.h), body = c ? p.h.slice(c[0].length) : p.h; return [p.src ? 's' : c ? c[1] : '', m(body, h => { p.h = (c ? c[0] : '') + h; }, 'Đoạn trống', mine[0][0], 0)]; }), range: R, groups: mine.flatMap(([P]) => reading(P)), ...sets(mine) };
    });
    /* cắt audio khi đã đủ các Part: chỗ kết thúc của Part này là chỗ bắt đầu của Part sau */
    if (S.skill === 'Listening') window.GBExamAudio.cut(S, at).forEach((x, i) => { if (x) B.passages[i].snd = x; });
    return B;
  }

  /* DATA của trang mẫu */
  const data = (S, ver, B, title) => {
    const o = { mode: ver === 'mock' ? 'mock' : 'practice', title: S.skill !== 'Reading' ? title : title + ' (' + { mock: 'Test Mode', practice: 'Practice Mode', inclass: 'In-class' }[ver] + ')', code: 'xem-thu', mockCode: 'xem-thu-mock', sb: { url: 'https://xem-thu.invalid', key: '' } };
    return S.skill === 'Writing' ? { ...o, tasks: B.tasks } : S.skill === 'Listening' ? { ...o, audio: 'snd:all', audioBase: '', dur: B.passages.map(P => P.snd ? P.snd[3] : 480), anyOrder: B.anyOrder, parts: B.passages.map((P, i) => ({ ...P, audio: 'snd:' + i })) } : { ...o, tfng: ['TRUE', 'FALSE', 'NOT GIVEN'], legend: [], passages: B.passages, ...(ver === 'inclass' ? { eloc: B.eloc } : {}) };
  };

  /* chạy trong khung, trước mọi script của trang bài */
  function shim(cfg) {
    const mem = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; }, clear: () => {}, key: () => null, length: 0 });
    Object.defineProperty(window, 'localStorage', { value: mem({ sc: '0000' }) }); Object.defineProperty(window, 'sessionStorage', { value: mem({ ic_code: '0000', w8ic_code: '0000' }) });
    const RE = { student_assignment: { student_name: 'Xem thử', class_code: '' }, get_progress: { answers: {}, parts: [] }, teacher_review: { students: [], key: cfg.key }, teacher_roster: { students: [], live: [] }, student_notes: [], student_checks: [], student_vocab_lookup: [], teacher_notes_get: [] };
    window.fetch = u => { const f = /rpc\/(\w+)/.exec(String(u)); return Promise.resolve(new Response(JSON.stringify(f && RE[f[1]] || {}), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
    window.WebSocket = function () { this.readyState = 3; this.send = this.close = this.addEventListener = this.removeEventListener = () => {}; }; window.WebSocket.OPEN = 1; history.replaceState = () => {};
    if (!cfg.snd) HTMLMediaElement.prototype.play = () => new Promise(() => {}); /* đề chưa có audio: không báo lỗi tải */
    else if (cfg.edit) { const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return navigator.userActivation && !navigator.userActivation.isActive ? new Promise(() => {}) : P.call(this); }; } /* lúc Sửa không tự phát, khỏi hiện hộp Tiếp tục nghe che đề */
    if (!cfg.snd) addEventListener('error', e => { if (e.target instanceof HTMLMediaElement) e.stopImmediatePropagation(); }, true);
    const tell = m => parent.postMessage({ gbxem: cfg.id, ...m }, '*'), $ = s => document.querySelector(s), ROOT = '#passage,#qs,#pw,#task', all = (s, r) => [...(r || document).querySelectorAll(s)];
    const tab = () => all('.tabs .tab,#ft .tab') /* Listening: nút Part nằm ở chân trang */, cur = () => Math.max(0, tab().findIndex(b => b.classList.contains('on') || b.parentNode.matches('.pcap'))), E = !!cfg.edit, K = cfg.keys;
    /* số câu của một chỗ: số ghi trong ô, hoặc số gần nhất phía trên */
    const num = e => { if (!e) return 0; if (e.matches('input.gap')) return +(e.dataset.q || (/\d+/.exec(e.getAttribute('aria-label')) || [0])[0]); for (let z = e; z && !z.matches(ROOT); z = z.parentElement) { const t = z.matches('.qn') ? [z] : all('.qn', z); if (t.length) return parseInt(t[0].textContent, 10) || 0; } return 0; };
    const go = (i, q) => { const b = tab()[i]; if (b && i !== cur()) b.click(); if (q) setTimeout(() => { const t = all('.qn').find(z => parseInt(z.textContent, 10) === q && z.closest('#qs,#pw') && z.offsetParent); if (t) (t.closest('.grp,.gc') || t).scrollIntoView({ block: 'start' }); }, 60); };
    addEventListener('error', e => { if (e.message) tell({ bad: e.message }); });
    addEventListener('message', e => { if (e.source !== parent || !e.data) return; if (e.data.go != null) go(e.data.go, e.data.q); if (e.data.pos && window.GBExamPos) window.GBExamPos.set(e.data.pos); if (e.data.pe != null && window.GBExamPos) window.GBExamPos.edit(e.data.pe); if (e.data.keys) { Object.assign(K, e.data.keys); marks(); } });

    /* gap-fit.js tính bề rộng ô lúc ô vừa vẽ (đáp án đã điền sẵn ở dress); lúc gõ thì sự kiện bị giữ lại nên tự nới ở đây */
    const cx = document.createElement('canvas').getContext('2d'), grow = g => { const b = g.closest('.sentr.qa') || g.closest('.qi,.qcell,.qt'), s = getComputedStyle(g); if (!b) return; cx.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; b.style.setProperty('--gw', 'min(' + Math.max(80, Math.ceil(cx.measureText(g.value).width) + 16) + 'px,100% - 42px)'); };
    const TAG = /\uE000(\d+)\uE001/, L8 = 'ABCDEFGH';
    function field(e, id) {
      const r = cfg.refs[id]; e._ed = id; if (!E) { if (/<(?:[bius]>|f-)|<br/.test(r.h)) e.innerHTML = r.h.replace(/<\/?mark[^>]*>/g, ''); return; }
      e.innerHTML = r.h; e.contentEditable = 'true'; e.spellcheck = false; e.dataset.ed = ''; e.dataset.ph = r.ph; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', r.ph);
    }
    function dress() {
      all('[aria-label*="\uE000"]').forEach(e => e.setAttribute('aria-label', e.getAttribute('aria-label').replace(/\uE000\d+\uE001/g, '')));
      all(ROOT).forEach(root => {
        const w = document.createTreeWalker(root, 4), hit = []; while (w.nextNode()) if (TAG.test(w.currentNode.data)) hit.push(w.currentNode);
        hit.forEach(t => {
          /* một nút chữ có thể có vài mẩu nối nhau: mỗi mẩu một ô; ô chiếm trọn thẻ thì dùng luôn thẻ đó */
          const bits = t.data.split(/\uE000(\d+)\uE001/), p = t.parentNode; if (bits.length === 3 && !bits[0].trim() && p.childNodes.length === 1 && /^(SPAN|P|H2|I|DIV|TD|TH)$/.test(p.nodeName) && !p.matches('.txl')) { t.data = bits[2]; field(p, +bits[1]); return; }
          const f = document.createDocumentFragment(); if (bits[0]) f.append(bits[0]); for (let i = 1; i < bits.length; i += 2) { const s = document.createElement('span'), x = bits[i + 1]; s.textContent = x; field(s, +bits[i]); f.append(s); if (/\s$/.test(x) || i + 2 < bits.length) f.append(' '); } t.replaceWith(f);
        });
        if (E) all('input.gap', root).forEach(g => { const n = num(g); if (g._ed == null && n) { g._ed = 'k'; g.value = K[n] || ''; g.disabled = false; g.placeholder = 'Đáp án'; } });
      });
      marks();
    }
    /* đáp án đúng nền xanh, câu chưa có đáp án số cam */
    const ofBtn = b => { const t = (b.matches('.opt') ? b.querySelector('b').textContent : b.textContent).trim(), n = num(b), i = cfg.tf[n] ? cfg.tf[n].indexOf(t) : -1; return i < 0 ? t : L8[i]; };
    function marks() {
      if (!E) return; const set = (e, c, v) => { if (e.classList.contains(c) !== v) e.classList.toggle(c, v); };
      all('#qs .opt,#qs .chip,#pw .opt,#pw .cb').forEach(b => { const n = num(b), L = ofBtn(b); set(b, 'ed-key', (b.closest('#qs') && cfg.group[n] || [n]).some(z => String(K[z] || '').split(' ').includes(L))); });
      all('#qs .qn,#pw .qn,#passage .qn').forEach(t => { const n = parseInt(t.textContent, 10); if (n) set(t, 'ed-no', (cfg.group[n] || [n]).some(z => !String(K[z] || '').trim())); });
      all('.hslot').forEach(s => { const x = s.querySelector('.muted'), n = num(s.closest('.hrow,.hps') || s), v = K[n] || (x && x.dataset.o); if (!x) return; if (!x.dataset.o) x.dataset.o = x.textContent; if (v && x.textContent !== v) x.textContent = v; set(s, 'ed-key', !!K[n]); });
    }
    if (E) {
      const t0 = Date.now(); Date.now = () => t0; let was = 0; const inside = e => e.target.closest && e.target.closest(ROOT) && !e.target.closest('.sbar,.edt'), at = n => { if (n && (n !== was || cfg.tools)) { was = n; tell({ q: n, hit: cfg.tools }); } };
      /* bấm đúp vào nhãn (A, B, i, ii...) là đổi nhãn ngay trên nút; bấm đầu của lần bấm đúp có chọn đáp án thì trả lại đáp án cũ */
      let lab = null, key0 = '', hit0 = 0; const labOf = e => { const b = e.target.closest('.hchip b,.lst b,.cb,.chip'); return b && !b.matches('.wide') && !cfg.tf[num(b)] && b.textContent.trim().length < 6 ? b : null; };
      const naming = b => { const from = b.textContent.trim(), n = num(b), back = key0; lab = b; b.contentEditable = 'true'; b.focus(); getSelection().selectAllChildren(b); const end = ok => { if (lab !== b) return; lab = null; const v = b.textContent.trim(); b.contentEditable = 'false'; b.textContent = from; if (ok && v && v !== from) tell({ ed: { k: 'lab', n, from, h: v, back } }); else if (back !== String(K[n] || '') && !(cfg.group[n] || [])[1] && b.matches('.cb,.chip') && back) { K[n] = back; marks(); tell({ ed: { k: 'key', n, h: back } }); } }; b._end = end; b.onblur = () => end(true); };
      const type = e => { const g = e.target.closest('input.gap'), f = e.target.closest('[data-ed]'); if (g) { const n = num(g); K[n] = g.value; marks(); grow(g); tell({ ed: { k: 'ans', n, h: g.value } }); return; } if (!f) return; if (!f.textContent.trim() && !f.querySelector('br + *')) f.innerHTML = ''; cfg.refs[f._ed].h = f.innerHTML; tell({ ed: { k: 'text', id: f._ed, h: f.innerHTML, f: e.inputType === 'formatSet' } }); };
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'keydown', 'keyup', 'input', 'paste', 'drop', 'dragstart', 'contextmenu'].forEach(t => addEventListener(t, e => {
        if (!inside(e) || (window.GBExamLook && window.GBExamLook.hit(e, num))) return; e.stopImmediatePropagation(); if (lab && lab.contains(e.target)) { if (t === 'keydown' && /^(Enter|Escape)$/.test(e.key)) { e.preventDefault(); lab._end(e.key === 'Enter'); } else if (t === 'paste' || t === 'drop') e.preventDefault(); return; } if (t === 'dblclick') { const b = labOf(e); if (b) { e.preventDefault(); naming(b); return; } } if (t === 'pointerdown') { const n = num(e.target); if (Date.now() - hit0 > 600) key0 = String(K[n] || ''); hit0 = Date.now(); } const f = e.target.closest('[data-ed]'), o = e.target.closest('.opt,.chip,.cb');
        if (t === 'pointerdown') at(num(e.target)); else if (t === 'input') type(e); else if (t === 'drop' || t === 'dragstart') e.preventDefault();
        else if (t === 'paste' && f) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); }
        else if (t === 'keydown' && e.key === 'Enter' && f) { e.preventDefault(); if (f.closest('#passage .para')) document.execCommand('insertLineBreak'); }
        else if (o && !f && (t === 'click' || t === 'keydown' && /^(Enter| )$/.test(e.key))) { e.preventDefault(); tell({ ed: { k: 'key', n: num(o), h: ofBtn(o) } }); }
        else if (t === 'click') { const b = e.target.closest('button,a'); if (b) e.preventDefault(); }
      }, true));
      addEventListener('focusin', e => { if (inside(e)) at(num(e.target)); }, true); addEventListener('selectionchange', e => e.stopImmediatePropagation(), true);
    }
    document.addEventListener('DOMContentLoaded', () => {
      if (E) document.body.classList.add('ed-on'); if (cfg.tools) window.GBExamTools.start(tell); const mo = new MutationObserver(dress); mo.observe(document.body, { childList: true, subtree: true }); dress();
      let k = 0; const t = setInterval(() => { /* bấm qua ô nhập mã và bảng hướng dẫn */
        const b = $('.ov .brow .pill:not(.ghost)'); if (b) b.click(); if ((b || !tab().length) && ++k < 60) return; if (!b && ++k < 4) return; clearInterval(t); go(cfg.part, cfg.q); const v = $('.mvb[data-v="' + cfg.v + '"]'); if (v && !v.classList.contains('on')) v.click();
        const SC = ['#passage,#task', '#qs,#pw']; if (!cfg.q) SC.forEach((s, i) => { const e = $(s); if (e) e.scrollTop = cfg.y[i]; });
        let was = cur(), last = ''; setInterval(() => { const c = cur(), s = { v: ($('.mvb.on') || { dataset: { v: 'p' } }).dataset.v, y: SC.map(q => ($(q) || {}).scrollTop || 0), part: c }, j = JSON.stringify(s); if (j !== last) { last = j; tell({ at: s, moved: c !== was }); was = c; } }, 200);
        if (cfg.look) window.GBExamLook.set(cfg.look.set, { ...cfg.look.o, tell }); if (window.GBExamPos) window.GBExamPos.set(cfg.pos, { ver: cfg.ver, edit: cfg.pe, tell }); tell({ ready: true });
      }, 40);
    });
  }
  const CSS = '.ed-on .chip.ed-key,.ed-on .cb.ed-key,.ed-on .hslot.ed-key,.ed-on .opt.ed-key{background:#E6F4EC!important;border-color:#1F7A4D!important;color:#1F7A4D!important}.ed-on .hslot.ed-key .muted{color:#1F7A4D!important;font-weight:700}.ed-on .qn.ed-no{background:#FFF1DE!important;color:#8A4B08!important}.ed-on :is(.chip,.cb,.hslot){cursor:pointer}.txl>span[data-ed]{display:inline-block;min-width:40px}@media(max-width:640px){#pw .mrow:not(.multi)>.qi{white-space:normal!important}}';

  /* chỗ vừa sửa trong khung -> nháp; trả về { P, q, k } hoặc null. keys: đáp án mới để khung tô lại */
  function take(S, B, e) {
    const h = X.cleanHtml(String(e.h || '')).replace(/&nbsp;/g, ' ');
    if (e.k === 'text') { const r = B.refs.list[e.id]; if (!r || !S.parts.includes(r.P)) return null; r.h = h; r.set(h); return { P: r.P, q: r.q, k: r.q === 0 ? 'para' : 'text' }; }
    const q = B.refs.q[e.n], P = q && S.parts.find(p => p.qs.includes(q)); if (!P) return null; const L = String(e.h);
    if (e.k === 'lab') { if (!P.multi) q.key = String(e.back || ''); return window.GBExamOps.relabel(P, String(e.from), L) ? { P, q, k: 'lab' } : null; }
    if (e.k === 'ans') { if (P.bank || q.opts.length) return null; q.ans = L.trim(); q.note = ''; return { P, q, k: 'ans' }; }
    if (e.k !== 'key' || !(P.bank ? P.bank.some(b => b[0] === L) : L8.slice(0, q.opts.length).includes(L) && L.length === 1)) return null;
    if (P.multi) { const u = P.qs.find(z => z.key === L), f = P.qs.find(z => !z.key); if (u) u.key = ''; else if (f) { f.key = L; f.note = ''; } else return null; }
    else if (P.any) { const A = q.key.split(' ').filter(Boolean); q.key = (A.includes(L) ? A.filter(z => z !== L) : A.concat(L)).sort().join(' '); } else q.key = L;
    q.note = ''; return { P, q, k: 'key', keys: Object.fromEntries(P.qs.map(z => [z.n, z.key])) };
  }
  return { build, data, shim, take, can, base, CSS };
})();
