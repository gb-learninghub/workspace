/* Khung chương trình Global Success cho Soạn tài liệu: rút từ sách PDF tên Unit, từ vựng, ngữ pháp, ngữ âm, lời dẫn; rồi dùng khung đó đoán bài thuộc Unit nào, phần nào.
   Khung: { v: 1, from: tên file, units: [{ n, title, vocab: [], keys: [], grammar: [], sound: [] }], leads: { 'Từ vựng': [câu lệnh trong sách], ... } }; keys: chữ hay gặp riêng trong Unit đó.
   Lưu ở app_settings khoá gs_frame_<mã chương trình> (chỉ giáo viên đọc được). Không lưu file PDF, không lưu bài đọc trong sách.
   read(pages): pages = [{ l: [[chữ, x, y, rộng, cao]] }], tọa độ 0..1000 tính từ góc trên bên trái; chữ lấy từ PDF hay từ máy nhận chữ (sách scan) đều được.
   Thử: node --test tools/exam-frame.test.mjs */
(function (root) {
  'use strict';
  const KEY = 'gs_frame_', PDF = 'vendor/pdf.min.mjs?v=1', WORKER = 'vendor/pdf.worker.min.mjs?v=1';
  const SEC = { vocabulary: 'Từ vựng', pronunciation: 'Từ vựng', grammar: 'Ngữ pháp', listening: 'Nghe', speaking: 'Nói', reading: 'Đọc', writing: 'Viết' };
  const POS = /\s*\(\s*(?:n|v|ad[a-z]*|np|phr|pre|prep|con|conj|pl)\b[^)]*\)*.*$/i, tidy = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const bare = s => tidy(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();
  const STOP = new Set(('a about above after again all also although always am an and any anh answer are around as ask at away b back be because been before being below best better between big both but by c can choose circle complete correct could d day days did different do does doing done dont down each easy end etc even every example exercise few find first following for form from g gap get give go going good got group had has have having he hear help her here him his how however i idea if in important including into is it its just k know last learn learning like listen little ll long look lot make making man many match may me mean meaning meanings might more most mr mrs ms much must my need never new next no not note notes now of off often old on once one only or other our out over own pair pairs paragraph part people person phrase phrases picture pictures place plan point present project put question questions re read reading really right s same say see sentence sentences she should show small so some someone something sounds speaking start still such t take talk tell text than that the their them then there these they thing things think this those three time tick to today too two under unit up us use used using usually ve very vocabulary want was way we well went were what when where which while who why will with word words work would write writing x year years yes yet you your box conversation true false column table grammar pronunciation skills looking getting started closer communication culture review tiếng anh ha noi viet nam').split(' '));
  const cap = t => { const s = t.toLowerCase().replace(/\s+/g, ' ').trim(); return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\bviet nam\b/gi, 'Viet Nam').replace(/\basean\b/gi, 'ASEAN').replace(/\bai\b/gi, 'AI').replace(/\benglish\b/g, 'English').replace(/\bvietnamese\b/g, 'Vietnamese'); };
  const uniq = L => { const s = new Set(); return L.filter(x => { const k = x.toLowerCase(); if (!x || s.has(k)) return false; s.add(k); return true; }); };

  /* ---- trang mở Unit: khung "This unit includes" ---- */
  const HEADS = /^(vocabulary|pronunciation|grammar|skills?|language|everyday english|communication\b.*|culture\b.*|project|getting started|reading\s*:.*)$/i;
  function opener(P) {
    const at = P.l.find(z => /this unit includes/i.test(z[0])); if (!at) return null; const o = { vocab: [], grammar: [], sound: [] };
    const near = P.l.filter(z => z[2] > at[2] && Math.abs(z[1] - at[1]) < 60).sort((a, b) => a[2] - b[2]); let k = '';
    near.forEach(z => {
      const t = tidy(z[0]), h = HEADS.exec(t.replace(/^\W+/, '')); if (h) { k = { vocabulary: 'vocab', pronunciation: 'sound', grammar: 'grammar' }[h[1].toLowerCase()] || (k ? '-' : ''); return; }
      if (!o[k]) return; const b = /^(?:[•·∙▪*]\s*|-\s+)/.exec(t), x = b ? t.slice(b[0].length) : t, L = o[k], last = L[L.length - 1];
      if (last && !b && (/^[a-z(/-]/.test(x) || /(?:\b(?:vs|and|or|to|of|in|for|the|with|about|related)\.?|[,(/+:])$/i.test(last))) L[L.length - 1] = last + ' ' + x; else L.push(x);
    });
    const num = P.l.map(z => /^unit\s*(\d{1,2})\b/i.exec(tidy(z[0]))).find(Boolean); return { ...o, n: num ? +num[1] : 0 };
  }

  /* ---- Glossary: mỗi Unit một danh sách từ, xếp theo cột; phiên âm và nghĩa ở cột bên cạnh ---- */
  function glossary(pages, known) {
    const from = pages.findIndex((P, i) => i > pages.length / 2 && P.l.some(z => /^glossary$/i.test(tidy(z[0])))), out = {}; if (from < 0) return out; let u = 0;
    pages.slice(from).forEach(P => {
      const W = P.l.filter(z => POS.test(z[0]) && !/^\W/.test(z[0])).map(z => z[1]).sort((a, b) => a - b), cols = []; W.forEach(x => { const c = cols[cols.length - 1]; if (c && x - c[c.length - 1] < 25) c.push(x); else cols.push([x]); });
      cols.filter(c => c.length > 2).map(c => c[c.length >> 1]).forEach(x0 => {
        const L = P.l.map(z => { const m = /unit\s*(\d{1,2})\w?$/i.exec(tidy(z[0])); return m && z[1] < x0 + 12 && z[1] + z[3] > x0 ? ['Unit ' + m[1], x0, z[2], z[3], z[4]] : z; }).filter(z => z[1] > x0 - 14 && z[1] < x0 + 12).sort((a, b) => a[2] - b[2]), S = P.l.filter(z => z[1] > x0 + 60 && z[1] < x0 + 190), D = L.slice(1).map((z, i) => z[2] - L[i][2]).sort((a, b) => a - b), mid = D[D.length >> 1] || 0; let last = null;
        L.forEach(z => {
          const t = tidy(z[0]), m = /^unit\s*(\d{1,2})$/i.exec(t); if (m) { u = +m[1]; last = null; return; } if (!u || /^(?:\d+\s|https?:|abbreviations|glossary)/i.test(t)) return;
          const w = t.replace(/\s*[/[(]\s*[ˈ'‚,;"].*$/, '').replace(/\s\/.*$/, '').replace(POS, '').trim(), side = t.length > w.length + 6 && /\//.test(t) || S.some(s => Math.abs(s[2] - z[2]) < 11);
          if (!/^[A-Za-z0-9]/.test(w)) return; /* mục dài xuống hàng: hàng trên chưa có loại từ mà hai hàng sát nhau hơn thường */
          const gap = last ? z[2] - last.y : 99; if (last && gap < 34 && (!side || /[-–]$/.test(last.w) || /\([^)]*$/.test(last.w) || (!last.pos && gap < mid * .72))) { last.y = z[2]; last.w += (/\w-$/.test(last.w) ? '' : ' ') + w; last.pos = last.pos || POS.test(t); return; } last = { w, y: z[2], pos: POS.test(t) }; (out[u] = out[u] || []).push(last);
        });
      });
    });
    /* chữ bị tách đôi lúc nhận chữ ("arti san"): ghép lại khi cả quyển có chữ ghép đó mà không có mảnh rời */
    const join = w => w.replace(/\b([A-Za-z]+) ([a-z]+)\b/g, (m, a, b) => known.has((a + b).toLowerCase()) && (known.get(a.toLowerCase()) || 0) + (known.get(b) || 0) < 1e9 && !(known.get(a.toLowerCase()) > 2 && known.get(b) > 2) ? a + b : m);
    Object.keys(out).forEach(k => { out[k] = uniq(out[k].map(z => tidy(join(z.w).replace(/\s*\((?:n|v|np|adj|adv)?\)?$/i, ''))).filter(w => w.length > 1 && w.length < 45)); }); return out;
  }

  /* ---- lời dẫn trong sách theo từng phần ---- */
  const VERB = /^(?:listen|read|work|complete|match|choose|circle|write|put|find|fill|look|mark|underline|make|use|discuss|talk|ask|answer|decide|tick|rewrite|combine|give|practise|solve|do|label|cross|name|imagine|think|share|add|change|there (?:is|are))\b/i;
  function leadsOf(pages, starts) {
    const out = {}; pages.slice(starts[0], starts[starts.length - 1] + 12).forEach(P => {
      const page = P.l.filter(z => z[2] > 60 && z[2] < 940), two = page.filter(z => z[1] > 470 && z[1] < 560).length > 6, L = page.slice().sort((a, b) => (two ? (a[1] > 460) - (b[1] > 460) : 0) || a[2] - b[2]); let sec = '';
      L.forEach((z, i) => {
        const t = tidy(z[0]).replace(/^(?:[IVX]+\s*[.)]\s*|\W+)/, ''), h = SEC[t.toLowerCase()]; if (h) { sec = h; return; } if (/^(?:looking back|project|getting started|communication|everyday english|a closer look|skills|culture)/i.test(t)) { sec = ''; return; }
        const m = sec && /^(\d{1,2}\s*[.)]?\s*(?:\(?\d*\)?\s*)?)?([A-Z].{12,})$/.exec(t); if (!m || !VERB.test(m[2]) || /^(?:do|there|name|think)\b/i.test(m[2]) || (!m[1] && (m[2].length < 24 || /^(?:give|use|put|make|find|talk|share)\b/i.test(m[2])))) return; m[1] = m[2]; let s = m[1]; for (let j = i + 1; j < L.length && j < i + 4 && !/[.:]$/.test(s) && L[j][2] - L[j - 1][2] < 26 && /^[a-z(]/.test(tidy(L[j][0])); j++) s += ' ' + tidy(L[j][0]);
        (out[sec] = out[sec] || []).push(s.slice(0, 160));
      });
    });
    Object.keys(out).forEach(k => { out[k] = uniq(out[k]).slice(0, 60); }); return out;
  }

  function read(pages, name) {
    const known = new Map(), words = P => P.l.flatMap(z => bare(z[0]).split(/[\s-]+/)).map(w => w.replace(/^'+|'+$/g, '')).filter(w => /^[a-z']{2,}$/.test(w)); pages.forEach(P => words(P).forEach(w => known.set(w, (known.get(w) || 0) + 1)));
    const title = {}; pages.slice(0, 12).forEach(P => P.l.forEach(z => { const m = /^unit\s*(\d{1,2})\s*[:.]\s*([A-Z][A-Z' ,:&’-]{3,}?)[\s.…]*\d*$/.exec(tidy(z[0]).replace(/^unit/i, 'unit')); if (m && !title[+m[1]]) title[+m[1]] = cap(m[2]); }));
    const open = pages.map((P, i) => [opener(P), i]).filter(x => x[0]), G = glossary(pages, known); if (!open.length && !Object.keys(G).length) return null;
    /* số Unit hay bị sót lúc nhận chữ: lấy theo thứ tự các trang mở Unit */
    const at = open.map(([o, i], k) => ({ ...o, i, n: k && o.n !== k + 1 && open.length > 5 ? k + 1 : o.n || k + 1 })), N = [...new Set([...at.map(o => o.n), ...Object.keys(G).map(Number), ...Object.keys(title).map(Number)])].filter(n => n > 0 && n <= 20).sort((a, b) => a - b);
    /* chữ riêng của từng Unit: gặp nhiều trong Unit này, ít gặp ở Unit khác */
    const count = at.map((o, k) => { const m = new Map(), to = at[k + 1] ? at[k + 1].i : Math.min(pages.length, o.i + 10); pages.slice(o.i, to).forEach(P => words(P).forEach(w => m.set(w, (m.get(w) || 0) + 1))); return m; }), df = w => count.filter(m => (m.get(w) || 0) > 1).length;
    const units = N.map(n => {
      const k = at.findIndex(o => o.n === n), o = at[k] || { vocab: [], grammar: [], sound: [] }, m = count[k], gl = G[n] || [], own = new Set(gl.map(bare));
      const keys = m ? [...m].filter(([w, c]) => c > 2 && w.length > 3 && !STOP.has(w) && !own.has(w)).map(([w, c]) => [w, c * Math.log((count.length + 1) / (df(w) + .5))]).filter(x => x[1] > 3.5).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]) : [];
      return { n, title: title[n] || '', vocab: gl, keys, grammar: uniq(o.grammar.map(tidy)), sound: uniq(o.sound.map(tidy)), topic: uniq(o.vocab.map(tidy)) };
    });
    return norm({ from: name || '', units, leads: at.length ? leadsOf(pages, at.map(o => o.i)) : {} });
  }
  const strs = (L, n, len) => uniq((Array.isArray(L) ? L : []).map(x => tidy(typeof x === 'string' ? x : '').slice(0, len)).filter(Boolean)).slice(0, n);
  function norm(f) {
    const units = (Array.isArray(f && f.units) ? f.units : []).filter(u => u && +u.n > 0 && +u.n <= 20).map(u => ({ n: +u.n, title: tidy(u.title).slice(0, 80), vocab: strs(u.vocab, 150, 60), keys: strs(u.keys, 60, 30), grammar: strs(u.grammar, 20, 120), sound: strs(u.sound, 10, 120), topic: strs(u.topic, 10, 120) })).sort((a, b) => a.n - b.n);
    const leads = {}; Object.values(SEC).forEach(k => { const L = strs(f && f.leads && f.leads[k], 60, 160); if (L.length) leads[k] = L; }); return { v: 1, from: tidy(f && f.from).slice(0, 120), units, leads };
  }

  /* ---- đoán Unit: đếm từ của từng Unit có trong bài, từ nằm ở nhiều Unit thì nhẹ hơn ---- */
  const stem = w => w.length < 5 ? w : w.replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|ed|es|s|e)$/, ''), stems = t => bare(t).split(/[\s-]+/).filter(Boolean).map(stem);
  const cache = new WeakMap();
  function table(f) {
    if (cache.has(f)) return cache.get(f); const m = new Map(), put = (t, n, w) => { const k = stems(t.replace(/\([^)]*\)/g, ' ')).join(' '); if (k.length < 3 || STOP.has(k)) return; const z = m.get(k) || m.set(k, {}).get(k); z[n] = Math.max(z[n] || 0, w); };
    f.units.forEach(u => { if (u.title) put(u.title, u.n, 3); u.vocab.forEach(v => put(v, u.n, v.includes(' ') ? 2 : 1)); u.keys.forEach(v => put(v, u.n, .7)); u.topic.forEach(v => put(v, u.n, 1.5)); });
    const U = f.units.length, r = { m, U, max: Math.max(1, ...[...m.keys()].map(k => k.split(' ').length)) }; cache.set(f, r); return r;
  }
  function score(f, text) {
    const { m, U, max } = table(f), W = stems(text), s = {}, seen = new Set(); for (let i = 0; i < W.length; i++) for (let k = 1; k <= max && i + k <= W.length; k++) { const p = W.slice(i, i + k).join(' '), z = m.get(p); if (!z || seen.has(p)) continue; seen.add(p); const L = Object.keys(z), q = Math.log((U + 1) / L.length) / Math.log(U + 1); L.forEach(n => { s[n] = (s[n] || 0) + z[n] * q; }); }
    return Object.entries(s).map(([n, v]) => [+n, v]).sort((a, b) => b[1] - a[1]);
  }
  /* 0 là không chắc */
  function unitOf(f, text) { const L = f ? score(f, text) : [], [a, b] = [L[0], L[1] || [0, 0]]; return a && a[1] >= 5 && a[1] >= b[1] * 1.8 + .5 ? a[0] : 0; }

  /* ---- đoán phần theo lời dẫn trong sách; '' là không chắc ---- */
  function secOf(f, lead) {
    const key = t => new Set(bare(t).split(/[\s-]+/).filter(w => w.length > 2 && !STOP.has(w)).map(stem)), A = key(lead); if (!f || A.size < 3) return ''; /* câu chung chung như Choose the best answer thì bỏ qua */ const best = {}; Object.entries(f.leads).forEach(([k, L]) => L.forEach(t => { const B = key(t); let n = 0; A.forEach(w => { if (B.has(w)) n++; }); best[k] = Math.max(best[k] || 0, n / (A.size + B.size - n)); }));
    const L = Object.entries(best).sort((a, b) => b[1] - a[1]); return L[0] && L[0][1] >= .6 && (!L[1] || L[0][1] - L[1][1] > .12) ? L[0][0] : '';
  }

  /* phần của một bài: theo lời dẫn; không có thì xem đáp án có phần lớn là từ trong khung không */
  function partOf(f, lead, answers) {
    if (!f) return ''; const s = secOf(f, lead); if (s) return s; const all = new Set(f.units.flatMap(u => u.vocab).map(v => stems(v.replace(/\([^)]*\)/g, ' ')).join(' '))), A = answers.map(a => stems(a).join(' ')).filter(Boolean);
    return A.length > 2 && A.filter(a => all.has(a)).length >= A.length * .7 ? 'Từ vựng' : '';
  }
  /* sách lớp mấy: theo tên file, không có thì theo mấy trang đầu; 0 là không rõ */
  function gradeOf(name, pages) { const re = /(?:global\s*success|tiếng\s*anh|english|\be|lớp|gs|sgk)[\s_.-]*0?(6|7|8|9|10|11|12)(?!\d)/i, m = re.exec(tidy(name).replace(/_/g, ' ')) || (pages || []).slice(0, 6).map(P => re.exec(P.l.map(z => z[0]).join(' ').normalize('NFC'))).find(Boolean); return m ? +m[1] : 0; }

  /* ---- đọc PDF ngay trên máy; sách scan không có chữ thì báo 'scan' ---- */
  let lib = null; const load = () => lib || (lib = import(new URL(PDF, document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL(WORKER, document.baseURI).href; return m; }).catch(e => { lib = null; throw e; }));
  async function fromPdf(file, step) {
    const P = await load(), task = P.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, verbosity: 0 }); let d; try { d = await task.promise; } catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'pass' : 'pdf'); }
    try {
      const pages = []; let some = 0; for (let i = 1; i <= d.numPages; i++) {
        const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), t = await p.getTextContent(), L = [];
        t.items.forEach(x => { if (!x.str || !x.str.trim()) return; const [a, b] = v.convertToViewportPoint(x.transform[4], x.transform[5]), h = Math.hypot(x.transform[2], x.transform[3]), X = a / v.width * 1000, Y = (b - h) / v.height * 1000, H = h / v.height * 1000, w = x.width / v.width * 1000, z = L[L.length - 1]; if (z && Math.abs(z[2] - Y) < 4 && X - z[1] - z[3] < 12 && X >= z[1]) { z[0] += (X - z[1] - z[3] > 1.5 && !/\s$/.test(z[0]) ? ' ' : '') + x.str; z[3] = X + w - z[1]; } else L.push([x.str, X, Y, w, H]); });
        if (L.reduce((n, z) => n + z[0].length, 0) > 40) some++; pages.push({ l: L }); p.cleanup(); if (step) step(i, d.numPages); if (i === 20 && !some) throw new Error('scan');
      }
      if (some * 4 < pages.length) throw new Error('scan'); return pages;
    } finally { task.destroy(); }
  }

  /* ---- lưu, lấy lại ---- */
  function store(client) {
    const got = {}; return {
      async get(p) { if (!(p in got)) { const r = await client.from('app_settings').select('value').eq('key', KEY + p).maybeSingle(); if (r.error) throw r.error; const f = r.data && norm(r.data.value); got[p] = f && f.units.length ? f : null; } return got[p]; },
      async save(p, f) { const v = norm(f), r = await client.from('app_settings').upsert({ key: KEY + p, value: v }); if (r.error) throw r.error; got[p] = v.units.length ? v : null; return got[p]; }
    };
  }
  root.GBExamFrame = { read, norm, score, unitOf, secOf, partOf, gradeOf, fromPdf, store };
})(typeof window === 'undefined' ? globalThis : window);
