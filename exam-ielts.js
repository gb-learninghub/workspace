/* Đọc đề IELTS từ Word cho Soạn tài liệu (Học liệu): Reading, Listening, Writing, Speaking. Nạp ngay sau exam-import.js, dùng chung bộ mở .docx ở đó.
   Nháp IELTS (format 'ie') có thêm: skill; texts [{ title, paras }] là các bài đọc; mỗi phần là một nhóm câu, t là số thứ tự bài đọc hoặc Part.
   Nhóm câu có thể có: bank [[nhãn, chữ]] danh sách để nối (nhãn A, B hoặc i, ii), multi (chọn nhiều đáp án chung một danh sách), any (mỗi câu một hoặc nhiều đáp án),
   sheet [{ h, c: [bảng, hàng, cột] }] ghi chú, bảng, đoạn tóm tắt có chỗ trống "(7) ______". Đáp án: q.key là nhãn, q.ans là chữ phải điền. */
(root => {
  'use strict';
  const X = root.GBExamImport, { htmlOf, plain, esc, put } = X.kit;
  const KINDS = ['Trắc nghiệm', 'Chọn nhiều đáp án', 'True / False / Not Given', 'Yes / No / Not Given', 'Nối đáp án', 'Điền từ'], SKILLS = ['Reading', 'Listening', 'Writing', 'Speaking'];
  const TF = ['True', 'False', 'Not Given'], YN = ['Yes', 'No', 'Not Given'];
  const TOP = /^\W*(?:reading\s+passage|passage|part|section)\s+([1-4]|one|two|three|four|I{1,3}|IV)\b(?!\W*(?:has|have|is|are|contains?|describes?)\b)\W*(.*)$/i;
  const GROUP = /^\W*questions?\s+(\d{1,2})(?:\s*(?:[-–—]|to|and|&)\s*(\d{1,2}))?(?!\d)\s*[.:]?\s*([\s\S]*)$/i;
  const DOTS = '(?:_{3,}|\\.{4,}|…{2,}|(?:\\. ){4,})', QL = new RegExp('^\\s*(\\d{1,2})(?:\\s*(?:[-–—&]|and)\\s*(\\d{1,2}))?\\s*[.)]\\s*(?:' + DOTS + '\\s*)?'), GAP = new RegExp('\\(?(\\d{1,2})\\)?\\s*[.:)]?\\s*' + DOTS + '|' + DOTS + '\\s*\\(\\s*(\\d{1,2})\\s*\\)', 'g');
  const OPT = /^\s*([A-O]|[ivx]{1,5})(?:\s*[.):]\s*|\s*\t\s*|\s{2,}|\s*$)/;
  const LEAD = /^\W*(?:choose|write|complete|which|match|use|nb\b|you (?:may|can|should|will)|there (?:are|is)|reading passage|the (?:text|reading|passage|following)|look at|label|for (?:each|which)|according|in boxes|answer|do the|what|who|name|select|mark|indicate|circle|from the|re-?order|classify|decide|if |questions?\b|give|fill|list (?!of)|one|two|on your)/i;
  const LEGEND = /^\W*(?:TRUE|FALSE|YES|NO|NOT GIVEN|T|F|NG|Y|N)\W*$|^\W*(?:TRUE|FALSE|YES|NO|NOT GIVEN)\b\W*(?:if|for)\b|^\W*[Ii]f (?:the statement|it (?:is (?:impossible|not)|contradicts|agrees|reflects)|there is no).{0,90}$/, blank = n => '(' + n + ') ______';
  const SPENT = /^\W*(?:you (?:should|are advised to) spend|write your answers|time allowed|answer all|you will hear (?:each|the) recording)/i;

  function skillOf(ps) {
    const L = ps.filter(p => p.t.length < 160).map(p => p.t.trim()), has = re => L.some(t => re.test(t));
    if (has(/reading\s+passage\s+\w/i)) return 'Reading';
    if (has(/^\W*(?:writing\s+)?task\s+[12]\b/i) && has(/at least \d+ words|spend about \d+ minutes|do you agree|discuss both/i)) return 'Writing';
    if (has(/individual long turn|introduction and interview|^\W*you should say/i)) return 'Speaking';
    const groups = L.filter(t => GROUP.test(t)).length; if (!groups) return '';
    return ps.reduce((n, p) => n + (p.t.length > 250 ? p.t.length : 0), 0) > 3000 ? 'Reading' : 'Listening';
  }

  /* ---- Reading, Listening: bài đọc / Part, rồi từng nhóm "Questions a–b" ---- */
  function split(ps, skill) {
    const texts = [], groups = []; let T = null, G = null, carry = [], pics = {};
    const read = skill === 'Reading', text = () => { T = { title: '', paras: [] }; texts.push(T); G = null; carry = []; pics = {}; };
    ps.forEach(p => {
      const t = p.t.trim(); if (!t && !p.img) return; if (SPENT.test(t) || /^\W*(?:the end|end of.{0,20}|hết)\W*$/i.test(t)) return;
      const top = !p.tb && t.length < 70 && TOP.exec(t);
      if (top) { text(); if (read && top[2] && !GROUP.test(top[2])) T.title = esc(top[2].trim()); return; }
      const g = !p.tb && GROUP.exec(t);
      if (g && +g[1] >= 1 && +g[1] <= 40 && (!g[2] || +g[2] > +g[1] && +g[2] <= 40)) {
        if (!T) text(); if (G && !G.raw.length && +g[1] <= G.b) groups.pop(); /* "Questions 1–13" chung cả bài, chưa phải nhóm câu */
        G = { a: +g[1], b: +(g[2] || g[1]), t: texts.length - 1, head: g[3].trim() ? [htmlOf(p, p.t.length - g[3].length, undefined, true)] : [], raw: [] }; put(put(G, pics), p); pics = {}; if (!read) G.head.unshift(...carry); carry = []; groups.push(G); return;
      }
      if (G && read && !p.tb && t.length > 320 && !GAP.test(t) && !/^\s*[A-O]\s*[.)\t]/.test(t) && T.paras.reduce((n, x) => n + x.h.length, 0) < 600 && !QL.test(p.t)) G = null; GAP.lastIndex = 0;
      if (G) { G.raw.push(p); return; } if (!T) return;
      if (!read) { put(pics, p); if (!t) return; if (!p.tb && t.length < 300) carry.push(htmlOf(p, 0, undefined, true)); return; }
      if (!t) { put(T.paras[T.paras.length - 1] || T, p); return; }
      const bold = [...p.t].every((c, i) => /\s/.test(c) || p.s[i].includes('b'));
      if (!T.title && !T.paras.length && t.length < 110) { T.title = esc(t); put(T, p); } else T.paras.push(put({ h: htmlOf(p, 0, undefined, bold && t.length > 160).replace(/^([A-Z])\s+(?=\S)/, (m, L) => t[1] === '\t' ? L + '. ' : m), src: /^\s*\(?(Adapted|Source|Nguồn)\b/i.test(t) }, p));
    });
    return { texts, groups: groups.filter(g => g.raw.length || g.head.length || g.img) };
  }

  /* "A  chữ <tab> B  chữ" trên một dòng; "B. <tab> M. Gee" vẫn là một lựa chọn */
  function bitsOf(t) { const out = []; t.split(/(?=(?:\t|\s{3,})[A-O]\s*[.)\t])/).forEach(x => { const l = out.length && out[out.length - 1], a = l && /^\s*([A-O])\s*[.)\t]\s*(\S?)/.exec(l), b = /^\s*([A-O])/.exec(x); if (!l || !l.trim()) out.splice(out.length - (l ? 1 : 0), l ? 1 : 0, (l || '') + x); else if (a && a[2] && b && b[1] > a[1]) out.push(x); else out[out.length - 1] += x; }); return out.filter(x => x.trim()); }
  function groupOf(G) {
    const { a, b } = G, inR = n => n >= a && n <= b, P = { t: G.t, qs: [], bank: [] }, lead = G.head.slice(), rows = [], pics = G.img ? [[G.img, null]] : []; let Q = null, ex = null, legend = '', title = '', multi = false;
    const mk = (n, stem) => ({ n, stem: stem ? [stem] : [], opts: [], key: '', ans: '', exp: '', ev: '', clash: '', note: '' });
    const next = i => { for (let j = i + 1; j < G.raw.length; j++) if (G.raw[j].t.trim()) return G.raw[j]; return null; }, say = p => lead.push(htmlOf(p, 0, undefined, true));
    /* "14. ...... Section B <tab> 15. ...... Section C" là hai câu */
    G.raw = G.raw.flatMap(p => { if (!QL.test(p.t)) return [p]; const at = [0], re = new RegExp('\\s+(?=\\d{1,2}\\s*[.)]\\s*' + DOTS + ')', 'g'); let m; while ((m = re.exec(p.t))) if (m.index) at.push(m.index + m[0].length); return at.length < 2 ? [p] : at.map((x, k) => ({ ...p, t: p.t.slice(x, at[k + 1]), s: p.s.slice(x, at[k + 1]) })); });
    const hold = () => { const l = plain(lead.join(' ')); return /no more than|one word|words? (?:only|and)|\bwords\b.{0,20}number/i.test(l) && !/letter|\blist\b|\bbox\b|phrase/i.test(l); };
    G.raw.forEach((p, i) => {
      const t = p.t.trim(); if (p.img) pics.push([p.img, Q, t ? p : Q && Q.opts.length > 1 ? 1 : 0]); if (!t) return; /* hình sau đủ lựa chọn là của câu kế */ if (/^\W*(?:write|choose):?\W*$/i.test(t)) return;
      const flat = [...p.t].every((c, k) => /\s/.test(c) || p.s[k].includes('b')), html = (x, z) => htmlOf(p, x, z, flat);
      if (LEGEND.test(t) && !Q && (/if\b/i.test(t) || p.tb)) { legend = /YES/.test(t) || /^NO$/.test(t.replace(/\W/g, '')) ? 'yn' : legend || 'tf'; return; }
      const q = QL.exec(p.t), n = q && +q[1], other = q && [...p.t.matchAll(GAP)].some(m => inR(+(m[1] || m[2])) && +(m[1] || m[2]) !== n);
      if (q && inR(n) && !other && !(Q && n <= Q.n && Q.opts.length < 2 && P.qs.some(z => z.n === n))) {
        ex = null; const rest = html(q[0].length); if (q[2] && +q[2] > n && inR(+q[2])) { multi = true; if (rest) lead.push(rest); Q = null; return; }
        Q = mk(n, rest); P.qs.push(Q); rows.push({ q: Q }); pics.forEach(x => { if (x[2] === p || x[2] === 1) { x[1] = Q; x[2] = 0; } }); return;
      }
      if (/^\W*examples?\b/i.test(t) && !rows.some(r => r.h)) { ex = [htmlOf(p, 0, undefined, true)]; lead.push(ex[0]); if (/(?:→|-->|[-–—=:])\s*(?:[A-O]|[ivx]{1,5}|\d)\s*(?:\(.*\)\W*)?$/.test(t)) ex = null; return; }
      /* lựa chọn của câu đang đọc, hoặc danh sách chung của nhóm */
      const bits = bitsOf(p.t), pos = []; let at = 0; bits.forEach(x => { at = p.t.indexOf(x, at); pos.push(at); at += x.length; });
      const o = bits.map(x => OPT.exec(x)); if (o[0] && (Q || !hold()) && /^(?:[A-O]|[ivx]+)$/.test(o[0][1]) && !(p.tb && !t.slice(o[0][1].length).trim() && !/[A-O]/.test(t))) {
        let hit = false; bits.forEach((x, k) => {
          const m = o[k]; if (!m) return; const L = m[1], h = html(pos[k] + m[0].length, pos[k] + x.length);
          if (ex) { lead[lead.length - 1] += ' ' + L + ' ' + h + ';'; hit = true; return; }
          if (Q && /[A-O]/.test(L) && L === 'ABCDEFGH'[Q.opts.length]) { Q.opts.push(h || L); hit = true; return; }
          if (Q && Q.opts.length && /[A-O]/.test(L)) { hit = true; return; } /* bảng lặp lại hai lần trong Word */
          if (P.bank.some(z => z[0] === L)) { hit = true; return; } P.bank.push([L, h]); hit = true;
        }); if (hit) return;
      }
      const near = next(i), listed = near && OPT.test(near.t) && !QL.test(near.t);
      if (!Q && listed && !P.bank.length && t.length < 90 && (p.tb || /^\W*list of/i.test(t)) && !/_{3}/.test(t)) { title = plain(htmlOf(p)); ex = null; return; }
      let gaps = 0, h = html(0).replace(/<(\/?)[biu]>/g, m => m); const marks = []; GAP.lastIndex = 0; let m; while ((m = GAP.exec(p.t))) { const k = +(m[1] || m[2]); if (inR(k)) { marks.push([m.index, m.index + m[0].length, k]); gaps++; } } GAP.lastIndex = 0;
      if (p.tb && !gaps && /^\d{1,2}$/.test(t) && inR(+t) && /complete|table|form|label|fill/i.test(plain(lead.join(' ')))) { marks.push([0, p.t.length, +t]); gaps = 1; }
      if (gaps) { h = ''; let z = 0; marks.forEach(([x, y, k]) => { h += pad(html(z, x), p.t.slice(z, x), 1) + blank(k); z = y; }); h += pad(html(z), p.t.slice(z), 0); rows.push({ h: (p.li && !p.tb ? '• ' : '') + h.trim(), ns: marks.map(x => x[2]), ...(p.tb ? { c: p.tb } : {}) }); ex = null; Q = null; return; }
      if (Q && !Q.opts.length && listed) { Q.stem.push(html(0)); return; }
      if (!rows.length && !P.bank.length && !p.tb && LEAD.test(t)) { ex = null; say(p); return; }
      if (P.bank.length && !rows.length && LEAD.test(t) && !p.tb) { say(p); return; }
      if (ex && p.tb) return; ex = null; rows.push({ h: p.li && !p.tb ? '• ' + htmlOf(p) : flat && !p.tb ? '<b>' + html(0) + '</b>' : htmlOf(p), ...(p.tb ? { c: p.tb } : {}) });
    });
    const all = plain(lead.join(' ')), low = all.toLowerCase(), hasGap = rows.some(r => r.ns), qs = P.qs, own = qs.filter(q => q.opts.length > 1);
    /* danh sách nằm sau câu hỏi thì dính vào câu cuối: trả về làm danh sách chung */
    if (own.length === 1 && qs.length > 1 && qs[qs.length - 1] === own[0] && !P.bank.length && /match|list|ending|below|which/i.test(all)) { P.bank = own[0].opts.map((h, i) => ['ABCDEFGH'[i], h]); own[0].opts = []; own.length = 0; }
    const span = /\b([A-J])\s*(?:[-–—]|to)\s*([B-O])\b/.exec(all), digits = /number[^.]{0,30}?\(?\b(\d)\s*[-–—]\s*(\d)\b/i.exec(all);
    if (legend || /true.{0,20}false|yes.{0,6}no\b.{0,12}not given|do the following statements (?:agree|reflect)/i.test(all) && !P.bank.length && !hasGap && !own.length) P.kind = legend === 'yn' || /views|claims|\byes\b/.test(low) && legend !== 'tf' ? KINDS[3] : KINDS[2];
    else if (own.length) P.kind = KINDS[0];
    else if (P.bank.length && (multi || !qs.length && !hasGap)) P.kind = KINDS[1];
    else if (P.bank.length) P.kind = KINDS[4];
    else if ((qs.length || hasGap) && (span && /paragraph|section|letter|map|plan|diagram|sheet|label/.test(low) || digits && !hasGap)) { P.kind = KINDS[4]; if (span) for (let c = span[1].charCodeAt(0); c <= span[2].charCodeAt(0); c++) P.bank.push([String.fromCharCode(c), '']); else for (let c = +digits[1]; c <= +digits[2]; c++) P.bank.push([String(c), '']); }
    else P.kind = KINDS[5];
    if (P.kind === KINDS[4] && qs.length > 1 && !hasGap && !qs.some(q => q.stem.length && !/any order/i.test(q.stem.join(' '))) && /choose|which|name/i.test(all) && !/order/i.test(all)) P.kind = KINDS[1];
    if (P.kind === KINDS[0] && pics.length) qs.forEach(q => { if (!q.opts.length) q.opts = (span ? 'ABCDEFGH'.slice(0, span[2].charCodeAt(0) - 64) : 'ABC').split(''); });
    /* trắc nghiệm: hình của câu nào đi với câu đó; dạng khác (bản đồ, sơ đồ) thì của cả nhóm */
    const each = P.kind === KINDS[0] && pics.some(x => x[1] && x[1] !== qs[0]) && !pics.some(x => x[1] === qs[0]); /* mỗi câu một hình đứng trước câu */
    pics.forEach(([img, q]) => put(P.kind === KINDS[0] && q && qs.includes(q) ? q : each ? qs[0] : P, { img }));
    if (P.kind === KINDS[2] || P.kind === KINDS[3]) qs.forEach(q => { q.opts = (P.kind === KINDS[3] ? YN : TF).slice(); });
    if (P.kind === KINDS[1]) { P.multi = true; P.qs = []; for (let n = a; n <= b; n++) P.qs.push(mk(n)); }
    if (P.kind === KINDS[0] && /answer or answers|one or more|(?:mark|circle|choose) (?:two|three) letters/i.test(all)) P.any = true;
    const loose = rows.filter(r => r.h != null && !r.ns);
    if (hasGap) {
      if (rows.some(r => r.q)) rows.forEach(r => { if (r.q && !own.length) { const s = r.q.stem.join('<br>'); r.h = /_{3,}/.test(s) ? s.replace(/_{3,}/, blank(r.q.n)) : s + (s ? ' ' : '') + blank(r.q.n); r.ns = [r.q.n]; } });
      P.sheet = rows.filter(r => r.h != null).map(r => ({ h: r.h, ...(r.c ? { c: r.c } : {}) })); P.qs = own.slice(); rows.forEach(r => (r.ns || []).forEach(n => { if (!P.qs.some(q => q.n === n)) P.qs.push(mk(n)); }));
    } else if (loose.length) { lead.push(...loose.map(r => r.h.replace(/<\/?[biu]>/g, ''))); }
    for (let n = a; n <= b; n++) if (!P.qs.some(q => q.n === n)) { P.qs.push(mk(n)); if (P.kind !== KINDS[5] || P.sheet) (P.miss = P.miss || []).push(n); if (/True|Yes/.test(P.kind)) P.qs[P.qs.length - 1].opts = (P.kind === KINDS[3] ? YN : TF).slice(); }
    P.qs.sort((x, y) => x.n - y.n).forEach(q => { q.stem = q.stem.join('<br>'); });
    if (P.sheet) { const ids = []; P.sheet.forEach(r => { if (r.c) { if (!ids.includes(r.c[0])) ids.push(r.c[0]); r.c = [ids.indexOf(r.c[0]), r.c[1], r.c[2]]; } }); }
    if (title) P.bankTitle = title; if (!P.bank.length) delete P.bank; P.lead = lead.filter(x => plain(x)).join('<br>'); return P;
  }
  /* giữ một dấu cách giữa chữ và chỗ trống khi trong Word có */
  const pad = (h, raw, before) => !h ? '' : before ? (/^\s/.test(raw) ? ' ' : '') + h + (/\s$/.test(raw) ? ' ' : '') : (/^\s/.test(raw) ? ' ' : '') + h;
  const rel = parts => { parts.forEach(P => { if (P.t == null || !P.qs.length) return; const n = P.qs.map(q => q.n); P.label = 'P' + (P.t + 1) + ' · ' + (n.length > 1 ? n[0] + '–' + n[n.length - 1] : n[0]); }); return parts; };

  /* ---- Writing, Speaking: mỗi Task, Part một phần, chỉ có chữ ---- */
  function prose(ps, skill) {
    const parts = [], cut = skill === 'Writing' ? /^\W*(?:writing\s+)?task\s+([12])\b/i : /^\W*part\s+([1-3])\b/i; let P = null, off = false;
    ps.forEach(p => {
      const t = p.t.trim(), m = t.length < 90 && cut.exec(t);
      if (m) { P = { label: (skill === 'Writing' ? 'Task ' : 'Part ') + m[1], kind: 'Viết đoạn', paras: [], qs: [] }; off = false; parts.push(P); return; }
      if (!P) return; if (/^\W*(?:answer sheet|sample answer|model answer|bài mẫu)\b/i.test(t)) off = true; if (off) return; put(P, p);
      if (t && !/^[_.…\s]+$/.test(t)) P.paras.push({ h: htmlOf(p) });
    });
    return parts.filter(x => x.paras.length || x.img);
  }
  function exam(ps, skill) {
    skill = skill || skillOf(ps); if (skill === 'Writing' || skill === 'Speaking') return { skill, texts: [], parts: prose(ps, skill) };
    if (!skill) return { skill: '', texts: [], parts: [] }; const S = split(ps, skill), parts = rel(S.groups.map(groupOf)), seen = new Set();
    parts.forEach(P => P.qs.forEach(q => { if (seen.has(q.n)) P.twice = true; seen.add(q.n); }));
    return { skill, texts: skill === 'Reading' ? S.texts : [], parts };
  }

  /* ---- key: bảng "số | đáp án | (chỗ trong bài)", bảng "1. TRUE", dòng "12. small space: giải thích", "Q6: D" ---- */
  const NUM = /^(?:Q|Câu|Questions?|No\.?)?\s*(\d{1,2})(?:\s*(?:[-–—&,]|and)\s*(\d{1,2}))?\s*[.):]?$/i, ITEM = /^\W*(?:Q|Câu|Questions?)?\s*(\d{1,2})(?:\s*(?:[-–—&]|and)\s*(\d{1,2}))?\s*[.:)]\s*([\s\S]*\S)$/i;
  function keyOf(ps) {
    const K = {}; let cur = null, off = false;
    const put = (n, m, v, e) => { v = (v || '').replace(/\s+/g, ' ').trim(); const to = m && m > n && m - n < 6 ? m : n; if (n < 1 || to > 40) return null; let k; for (let i = n; i <= to; i++) { k = K[i] = K[i] || { v: '', e: '' }; if (!k.v) { k.v = v; k.of = n; } if (e && !k.e) k.e = e.trim(); } return k; };
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i], t = p.t.trim();
      if (/^\W*(?:part \d+\W*)?(?:audio ?scripts?|tapescripts?|transcripts?|listening scripts?|lời thoại)\b/i.test(t) && t.length < 60) { off = true; cur = null; continue; }
      if (off && t.length < 60 && /answer key|đáp án/i.test(t)) off = false; if (off) continue;
      if (p.tb) {
        const row = [], id = p.tb[0], r = p.tb[1]; let j = i; for (; j < ps.length && ps[j].tb && ps[j].tb[0] === id && ps[j].tb[1] === r; j++) (row[ps[j].tb[2]] = row[ps[j].tb[2]] || []).push(ps[j].t.trim());
        const c = Array.from(row, x => (x || []).filter(Boolean).join('\n')); i = j - 1; cur = null;
        for (let k = 0; k < c.length; k++) {
          const m = NUM.exec(c[k]); if (m && k + 1 < c.length) { const v = c[k + 1]; k++; let e = ''; while (k + 1 < c.length && c[k + 1] && !NUM.test(c[k + 1]) && !ITEM.test(c[k + 1])) e += (e ? '\n' : '') + c[++k]; if (v) put(+m[1], +m[2], v, e); continue; }
          c[k].split('\n').forEach(x => { const z = ITEM.exec(x); if (z) put(+z[1], +z[2], z[3]); });
        } continue;
      }
      if (TOP.test(t) && t.length < 120) { cur = null; continue; }
      const bits = p.t.split(/\t+|\s{4,}|\s*\|\s*/).map(x => x.trim()).filter(Boolean), many = bits.length > 1 && bits.every(x => ITEM.test(x));
      if (many) { bits.forEach(x => { const z = ITEM.exec(x); put(+z[1], +z[2], z[3]); }); cur = null; continue; }
      const z = ITEM.exec(t);
      if (z && !/^questions?\s+\d+\s*[-–—]\s*\d+/i.test(t.replace(/^\W+/, '')) || z && z[3].length < 40 && /^[A-H](?:\W+[A-H])*$/.test(z[3])) {
        const n = +z[1], was = K[n] && K[n].v, m = /^([\s\S]{1,70}?)\s*(?::|\s[–—-])\s+([\s\S]+)$/.exec(z[3]); let v = m ? m[1] : z[3], e = m ? m[2] : ''; if (was && !m) { e = z[3]; v = ''; } if (!was && !m && z[3].length > 90) continue; cur = put(n, +z[2], v, e); continue;
      }
      if (cur && t && cur.e.length < 1200) cur.e += (cur.e ? '\n' : '') + t;
    }
    return K;
  }
  /* lời thoại Listening nằm trong file đề hay key: từ dòng Audioscript tới dòng đáp án, chia theo Part. Trả { rest: file đã bỏ lời thoại, scr: [lời thoại từng Part] } */
  const SCR = /^\W*(?:(?:part|section)\s+\w+\W*)?(?:audio ?scripts?|tape ?scripts?|transcripts?|(?:listening|recording) scripts?|lời thoại)\b/i, NTH = { one: 1, two: 2, three: 3, four: 4, i: 1, ii: 2, iii: 3, iv: 4 }, nth = s => +s || NTH[s.toLowerCase()] || 0;
  function scripts(ps) {
    const rest = [], scr = []; let on = false, n = 0;
    (ps || []).forEach(p => {
      const t = p.t.trim(), short = t.length < 70; if (short && SCR.test(t)) { on = true; const m = /(?:part|section)\s+([1-4]|one|two|three|four|I{1,3}|IV)\b/i.exec(t); n = m ? nth(m[1]) : n || 1; return; }
      if (on && short && /answer key|answer sheet|đáp án|^\W*(?:answers?|keys?)\W*$/i.test(t)) on = false; if (!on) { rest.push(p); return; }
      const m = short && TOP.exec(t); if (m) { n = nth(m[1]); return; } if (t) scr[n - 1] = (scr[n - 1] ? scr[n - 1] + '\n' : '') + t;
    }); return { rest, scr: Array.from(scr, x => x || '') };
  }
  const norm = s => plain(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
  const labels = P => P.bank ? P.bank.map(b => b[0]) : null;
  function give(P, K) {
    const L = labels(P), pick = (v, set, words) => { const m = /^\W*([A-Za-z0-9]{1,5})(?=$|[^A-Za-z0-9'’])/.exec(v), low = set.some(x => /^[ivx]+$/.test(x)); if (m) { const k = low ? m[1].toLowerCase() : m[1].toUpperCase(); if (set.includes(k)) return k; } const w = words.map(norm).indexOf(norm(v)); return w >= 0 && norm(v) ? set[w] : ''; };
    if (P.multi) { const got = []; P.qs.forEach(q => { const k = K[q.n]; if (!k) return; q.exp = k.e; (k.v.replace(/\(.*?\)/g, '').toUpperCase().match(/\b[A-O]\b/g) || []).forEach(x => { if (L.includes(x) && !got.includes(x)) got.push(x); }); }); P.qs.forEach((q, i) => { q.key = got[i] || ''; }); return; }
    P.qs.forEach(q => {
      const k = K[q.n]; if (!k) return; q.exp = k.e; const v = k.v; if (!v) return;
      if (/True|Yes/.test(P.kind)) { const z = /^\W*(TRUE|FALSE|YES|NO|NOT\s*GIVEN|T|F|Y|N|NG)\b/i.exec(v); if (z) q.key = 'ABC'[/^(?:NG|NOT)/i.test(z[1]) ? 2 : /^[TY]/i.test(z[1]) ? 0 : 1]; else if (/^[ABC]\b/.test(v)) q.key = v[0]; }
      else if (P.any) { const s = 'ABCDEFGH'.slice(0, q.opts.length); q.key = [...new Set((v.replace(/\(.*?\)/g, '').match(/\b[A-H]\b/g) || []).filter(x => s.includes(x)))].sort().join(' '); }
      else if (q.opts.length) q.key = pick(v, 'ABCDEFGH'.slice(0, q.opts.length).split(''), q.opts);
      else if (L) q.key = pick(v, L, P.bank.map(b => b[1]));
      else { q.ans = v.replace(/\s*\((?:in )?(?:any|either) order\)/i, '').replace(/([\p{L})]{3,})\/(?=[\p{L}(]{3,})/gu, '$1 / ').trim(); return; }
      if (!q.key) q.note = 'Key ghi "' + v.slice(0, 60) + '", không khớp lựa chọn nào';
    });
  }

  const KEYFILE = /(?:^|[\s_-])(?:key|answers?|đáp[ _]án|dap[ _]an)(?:[\s_.-]|$)/i, size = K => Object.values(K).filter(k => k.v).length, count = E => E.parts.reduce((n, P) => n + P.qs.length, 0);
  const R = {
    split(ps, name) {
      const N = String(name || '').normalize('NFC').replace(/\.(?:docx|pdf)$/i, '');
      if (KEYFILE.test(N)) return { de: null, key: size(keyOf(ps)) >= 5 ? ps : null };
      const E = exam(ps); if (E.skill === 'Writing' || E.skill === 'Speaking') return { de: E.parts.length ? ps : null, key: null };
      for (let i = 0; i < ps.length; i++) { const t = ps[i].t.trim(); if (ps[i].tb || t.length > 90 || !/answer key|answer sheet|đáp án|^\W*keys?\b|answers\b/i.test(t) || LEAD.test(t) && !/^\W*answers?(?:\s+(?:keys?|sheet))?\W*$/i.test(t)) continue; const a = exam(ps.slice(0, i), E.skill); if (count(a) >= 5 && size(keyOf(ps.slice(i))) >= 5) return { de: ps.slice(0, i), key: ps.slice(i) }; }
      const n = count(E), asked = E.parts.some(P => P.sheet || P.bank || P.qs.some(q => q.stem || q.opts.length)); return { de: n >= 3 && asked ? ps : null, key: n < 3 && size(keyOf(ps)) >= 5 ? ps : null };
    },
    parse(de, key, want) {
      let E = exam(de, SKILLS.includes(want) ? want : ''), scr = []; if (E.skill === 'Listening') { const a = scripts(de), b = scripts(key); scr = a.scr.some(Boolean) ? a.scr : b.scr; if (a.scr.some(Boolean)) { const Z = exam(a.rest, 'Listening'); if (count(Z) >= count(E)) E = Z; } }
      const out = { v: 1, format: 'ie', skill: E.skill, texts: E.texts, parts: [], files: { de: '', key: '' }, notes: [], ...(scr.some(Boolean) ? { scr } : {}) }, prose = /Writing|Speaking/.test(E.skill); if (!E.parts.length) throw new Error('de_empty');
      if (!prose) { if (key) { const K = keyOf(key); if (!size(K)) throw new Error('key_empty'); E.parts.forEach(P => give(P, K)); } else out.nokey = true; }
      out.parts = E.parts.map(P => ({ label: P.label, kind: P.kind, lead: P.lead || '', title: '', mode: prose || E.skill === 'Reading' ? 'read' : 'list', paras: P.paras || [], ...(P.t != null ? { t: P.t } : {}), ...(P.bank ? { bank: P.bank } : {}), ...(P.bankTitle ? { bankTitle: P.bankTitle } : {}), ...(P.multi ? { multi: true } : {}), ...(P.any ? { any: true } : {}), ...(P.sheet ? { sheet: P.sheet } : {}), ...(P.miss ? { miss: P.miss } : {}), ...(P.twice ? { chk: true } : {}), ...(P.img ? { img: P.img } : {}), qs: P.qs }));
      return out;
    },
    issues(doc) {
      const L = [], ns = doc.parts.flatMap(P => P.qs.map(q => q.n)), add = (part, n, field, block, text) => L.push({ part, ...(n ? { n } : {}), field, block, text });
      if (/Reading|Listening/.test(doc.skill)) { const lost = []; for (let i = 1; i <= 40; i++) if (!ns.includes(i)) lost.push(i); if (lost.length) add(0, 0, 'count', true, 'Thiếu ' + (lost.length > 6 ? lost.length + ' câu' : 'câu ' + lost.join(', ')) + ', đề phải đủ 40 câu'); else if (ns.length > 40) add(0, 0, 'count', true, 'Đề có ' + ns.length + ' câu, chỉ được 40 câu'); }
      (doc.notes || []).forEach(t => add(0, 0, 'count', false, t)); const seen = {};
      doc.parts.forEach((P, i) => {
        const T = doc.texts[P.t]; if (doc.skill === 'Reading' && T && !seen[P.t]) { seen[P.t] = 1; if (!plain(T.title)) add(i, 0, 'title', false, 'Bài đọc chưa có tiêu đề'); if (!T.paras.length) add(i, 0, 'title', true, 'Chưa có bài đọc'); if (T.img) add(i, 0, 'img', false, 'Bài đọc có hình trong Word không lấy được, thêm tay'); }
        if (P.chk) add(i, 0, 'chk', true, 'Có câu bị trùng số'); if (P.img) add(i, 0, 'img', false, 'Có hình trong Word không lấy được, thêm tay');
        const set = labels(P); P.qs.forEach(q => {
          if (set ? !q.key : q.opts.length ? !q.key : !q.ans.trim()) add(i, q.n, 'key', true, q.note || 'Chưa có đáp án'); else if (q.note) add(i, q.n, 'note', true, q.note); else if (set && !set.includes(q.key)) add(i, q.n, 'key', true, 'Đáp án ' + q.key + ' không có trong danh sách');
          if (q.opts.some(o => !plain(o))) add(i, q.n, 'opts', true, 'Thiếu nội dung lựa chọn');
          if (!P.multi && (P.sheet ? !P.sheet.some(r => r.h.includes(blank(q.n))) && !plain(q.stem) : !plain(q.stem) && !P.img && !P.pic && !q.pic && !(P.bank && P.qs.every(z => !plain(z.stem))))) add(i, q.n, 'stem', true, 'Chưa có nội dung câu hỏi');
        });
      });
      return L;
    },
    KINDS, SKILLS, relabel: rel, skillOf,
    /* đổi dạng của một nhóm câu: thêm hoặc bỏ lựa chọn, danh sách cho đúng dạng mới; đáp án không còn hợp thì xóa */
    retype(P, kind) {
      const k = KINDS.indexOf(kind); if (k < 0) return; P.kind = kind; delete P.multi; delete P.any; if (k !== 1 && k !== 4) { delete P.bank; delete P.bankTitle; } else if (!P.bank) { const o = P.qs.find(q => q.opts.length > 2 && !/^(?:true|yes)$/i.test(q.opts[0])); P.bank = o ? o.opts.map((h, i) => ['ABCDEFGH'[i], h]) : ['A', 'B', 'C', 'D', 'E'].map(l => [l, '']); }
      if (k === 1) P.multi = true; if (k < 4 && P.sheet) { P.sheet.forEach(r => { P.lead += '<br>' + r.h.replace(/\((\d+)\) ______/g, '…'); }); delete P.sheet; }
      const tf = k === 2 ? TF : k === 3 ? YN : null; P.qs.forEach(q => { const was = q.opts.length === 3 && /^(?:true|yes)$/i.test(plain(q.opts[0])); q.opts = tf ? tf.slice() : k === 0 ? (q.opts.length > 1 && !was ? q.opts : ['', '', '', '']) : []; if (!(tf && was) || k === 5) q.key = ''; q.note = ''; });
    }
  };
  X.FORMATS.IE = 'ie'; X.add('ie', R); root.GBExamIelts = { ...R, exam, keyOf, scripts };
})(typeof window === 'undefined' ? globalThis : window);
