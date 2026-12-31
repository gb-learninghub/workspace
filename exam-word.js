/* Tải nháp trong Soạn tài liệu thành file Word để in, theo định dạng Bảo đã chốt: A4, lề hẹp, Aptos 11, tiêu đề 30, giãn dòng 1.15.
   Luôn hai file: đề (không có đáp án) và " - Key" (đáp án, giải thích). Lý thuyết, Writing, Speaking chỉ có một file.
   names(S, row, unit) → { file, left, right, title }; unit: tên Unit lấy từ Khung chương trình, không có thì ''
   make(S, row, { key, unit, pic }) → Uint8Array; key: true là file Key; pic(src) → { b, type, w, h } hoặc null, hình không tải được thì bỏ và đếm ở make.lost
   Ba kiểu: exam (TN THPT, V-ACT, TOEIC: "Question 1:"), work (Global Success và các chương trình khác: "Exercise 1."), ielts. Số đo là twip (1/20 pt).
   Thử: node --test tools/exam-word.test.mjs */
(function (root) {
  'use strict';
  const X = root.GBExamImport, plain = X.plain, FULL = 10466, SZ = 22, L8 = 'ABCDEFGH', DOT = '………………', pad = n => String(n).padStart(2, '0');
  /* bỏ ký tự điều khiển: Word báo file hỏng nếu còn */
  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const un = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

  /* bề rộng chữ Aptos (phần trăm cỡ chữ, từ dấu cách tới ~), để biết lựa chọn xếp mấy cột mà không đè nhau */
  const ADV = '20 29 36 53 53 82 64 21 29 29 45 53 28 34 28 33 53 53 53 53 53 53 53 53 53 53 28 28 53 53 53 50 89 58 60 69 68 55 52 70 70 26 33 56 49 79 70 73 57 73 60 56 47 68 58 89 55 53 51 29 33 29 53 45 55 53 56 52 56 52 30 48 55 23 23 48 26 85 55 55 56 56 33 48 32 55 45 72 44 45 43 29 27 29 53'.split(' ').map(Number);
  const wide = s => [...plain(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((n, c) => n + (ADV[c.charCodeAt(0) - 32] || 60), 0) * SZ / 10;

  /* ---- chữ ---- */
  const run = (t, f = {}) => t === '\t' ? '<w:r><w:tab/></w:r>' : '<w:r><w:rPr>' + (f.b ? '<w:b/>' : '') + (f.i ? '<w:i/>' : '') + (f.k ? '<w:strike/>' : '') + (f.c ? '<w:color w:val="' + f.c + '"/>' : '') + (f.s ? '<w:sz w:val="' + f.s + '"/><w:szCs w:val="' + f.s + '"/>' : '') + (f.u ? '<w:u w:val="single"/>' : '') + (f.n ? '<w:shd w:val="clear" w:color="auto" w:fill="' + f.n + '"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>';
  const B = (t, f) => run(t, { b: 1, ...f }), TAB = run('\t');
  /* chữ trong nháp (đậm, nghiêng, gạch chân, <br>) thành từng dòng, mỗi dòng là các mẩu { t, b, i, u, k: gạch ngang, c: màu, n: nền, z: cỡ %, p: kiểu đoạn { a, l, d } }; thẻ f- xem exam-fmt.js */
  const FM = root.GBExamFmt, hex = (L, v) => (L.find(x => x[0] === v) || ['', '', ''])[2].slice(1);
  function rows(h) {
    const out = [[]], on = { b: 0, i: 0, u: 0, s: 0 }, f = {}, p = {};
    String(h || '').split(/(<[^>]*>|\n)/).forEach(x => {
      if (x === '\n' || /^<br/i.test(x)) { out.push([]); return; } const m = /^<(\/?)([bius])>$/.exec(x), g = /^<(\/?)f-([cnsp])(\w)>$/.exec(x); if (g) { const o = g[2] === 'p' ? p : f, k = g[2] === 'p' ? (/[1-4]/.test(g[3]) ? 'd' : /\d/.test(g[3]) ? 'h' : /[bnaui]/.test(g[3]) ? 'l' : 'a') : g[2]; if (g[1]) delete o[k]; else o[k] = g[3]; return; } if (m) { on[m[2]] = Math.max(0, on[m[2]] + (m[1] ? -1 : 1)); return; }
      if (x && x[0] !== '<') out[out.length - 1].push({ t: un(x), b: on.b, i: on.i, u: on.u, ...(on.s ? { k: 1 } : {}), ...(f.c ? { c: hex(FM.COLORS, f.c) } : {}), ...(f.n ? { n: hex(FM.FILLS, f.n) } : {}), ...(f.s ? { z: FM.sizeOf(f.s) } : {}), ...(p.a || p.l || p.d || p.h ? { p: { ...p } } : {}) });
    });
    return out.filter(r => r.some(z => z.t.trim()));
  }
  const put = (r, f = {}) => r.map(z => run(z.t, { ...f, b: z.b || f.b, i: z.i || f.i, u: z.u || f.u, ...(z.k ? { k: 1 } : {}), ...(z.c ? { c: z.c } : {}), ...(z.n ? { n: z.n } : {}), ...(z.z ? { s: Math.round((f.s || SZ) * z.z / 100) } : {}) })).join('');
  const line = (h, f) => rows(h).map(r => put(r, f)).join(run(' '));
  /* chỗ trống trong câu hỏi: một kiểu chấm, dài bằng nhau để không lộ độ dài đáp án */
  const GAP = /_{3,}|\.{5,}|…{2,}(?:\.+)?/g, dots = h => String(h || '').replace(GAP, DOT);
  /* cả dòng viết hoa thì đổi thành chữ thường, chỉ hoa chữ đầu */
  const calm = h => { const t = plain(h); if (!/\p{Lu}{2}/u.test(t) || /\p{Ll}/u.test(t) || t.split(/\s+/).filter(w => /\p{Lu}{2}/u.test(w)).length < 2) return h; let first = true; return String(h).replace(/(<[^>]*>)|(&[a-z]+;)|([^<&]+)/g, (m, a, b, c) => { if (!c) return m; c = c.toLowerCase(); if (first && /\p{L}/u.test(c)) { first = false; c = c.replace(/\p{L}/u, x => x.toUpperCase()); } return c.replace(/\b(i|ii|iii|iv|vi|vii|viii)\b(?=[.)])/g, x => x.toUpperCase()).replace(/\ba, b, c,? (or|and) d\b/g, (x, o) => 'A, B, C ' + o + ' D'); }); };
  /* lời dẫn IELTS: NO MORE THAN TWO WORDS thành chữ thường; TRUE, FALSE, NOT GIVEN giữ nguyên */
  const soft = h => String(h).replace(/\b(?:NO MORE THAN|(?:ONE|TWO|THREE|FOUR|FIVE)(?= )|WORDS?|ONLY|AND\/OR|A NUMBER|NUMBERS?|LETTERS?|CORRECT|ALL|MUST|BOTH|EITHER)\b/g, x => x.toLowerCase());

  /* ---- đoạn, bảng ---- */
  const para = (x, o = {}) => '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + (o.whole ? '<w:keepLines/>' : '') + (o.page ? '<w:pageBreakBefore/>' : '') + (o.li != null ? '<w:numPr><w:ilvl w:val="' + o.li + '"/><w:numId w:val="1"/></w:numPr>' : '')
    + (o.tabs ? '<w:tabs>' + o.tabs.map(t => t.r ? '<w:tab w:val="right" w:pos="' + t.r + '"/>' : '<w:tab w:val="' + (t < 0 ? 'right" w:leader="dot' : 'left') + '" w:pos="' + Math.abs(Math.round(t)) + '"/>').join('') + '</w:tabs>' : '')
    + '<w:spacing w:before="' + (o.top || 0) + '" w:after="' + (o.bot == null ? 60 : o.bot) + '" w:line="' + (o.tight ? 240 : o.line || 276) + '" w:lineRule="auto"/>' + (o.left || o.hang ? '<w:ind w:left="' + (o.left || 0) + '"' + (o.hang ? ' w:hanging="' + o.hang + '"' : '') + '/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' + x + '</w:p>';
  /* đoạn có kiểu riêng (canh, chấm đầu dòng, đánh số, thụt lề) đè lên kiểu chung o; số đếm chạy tiếp tới khi gặp đoạn không đánh số */
  let count = {}; const RANK = 'unai', roman = n => [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((o, [v, t]) => { while (n >= v) { o += t; n -= v; } return o; }, ''), alpha = n => (n > 26 ? String.fromCharCode(96 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(97 + (n - 1) % 26);
  const fresh = L => { count = {}; return L; }; /* bài đọc mới thì đánh số lại từ đầu */
  const mark = l => { const n = count[l]; return l === 'b' ? '•' : (l === 'n' ? n : l === 'i' ? roman(n) : l === 'u' ? alpha(n).toUpperCase() : alpha(n)) + '.'; }, step = l => { if (!l) { count = {}; return; } const k = RANK.indexOf(l); if (k < 0) return; count[l] = (count[l] || 0) + 1; for (const x of RANK.slice(k + 1)) count[x] = 0; };
  const own = (r, f, o) => { const p = (r.find(z => z.p) || {}).p; step(p && p.l); if (!p) return para(put(r, f), o); const d = 360 * (+p.d || 0) + (o.left || 0), q = { ...o, ...(p.a ? { jc: { l: 'left', c: 'center', r: 'right', j: 'both' }[p.a] } : {}), ...(d ? { left: d } : {}), ...(p.h ? { line: 240 * FM.LINES.find(x => x[0] === p.h)[2] } : {}) }; if (!p.l) return para(put(r, f), q); return para(run(mark(p.l)) + TAB + put(r, f), { ...q, left: d + 360, hang: 360, tabs: [d + 360] }); };
  /* bảng rộng hết hàng; w: bề rộng cột; cells: [[xml các đoạn trong ô]]; line: màu kẻ, '' là không kẻ; head: tô hàng đầu; frame: chỉ kẻ khung ngoài; fill: tô cả bảng */
  function table(w, cells, o = {}) {
    const side = (n, on) => '<w:' + n + ' w:val="' + (on ? 'single" w:sz="' + (o.sz || 4) + '" w:space="0" w:color="' + o.line + '"' : 'nil"') + '/>', all = !!o.line, inn = all && !o.frame, m = o.pad == null ? 80 : o.pad;
    return '<w:tbl><w:tblPr><w:tblW w:w="' + w.reduce((a, b) => a + b, 0) + '" w:type="dxa"/><w:tblBorders>' + side('top', all) + side('left', all) + side('bottom', all) + side('right', all) + side('insideH', inn) + side('insideV', inn) + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="' + m + '" w:type="dxa"/><w:left w:w="' + (o.side == null ? 120 : o.side) + '" w:type="dxa"/><w:bottom w:w="' + m + '" w:type="dxa"/><w:right w:w="' + (o.side == null ? 120 : o.side) + '" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + w.map(x => '<w:gridCol w:w="' + x + '"/>').join('') + '</w:tblGrid>'
      + cells.map((r, i) => '<w:tr><w:trPr><w:cantSplit/>' + (o.head && !i ? '<w:tblHeader/>' : '') + '</w:trPr>' + w.map((x, k) => { const f = o.head && !i ? 'E7ECF3' : o.fill || ''; return '<w:tc><w:tcPr><w:tcW w:w="' + x + '" w:type="dxa"/>' + (f ? '<w:shd w:val="clear" w:color="auto" w:fill="' + f + '"/>' : '') + '</w:tcPr>' + (r[k] || para('', { bot: 0 })) + '</w:tc>'; }).join('') + '</w:tr>').join('') + '</w:tbl>';
  }
  const gap = n => para('', { bot: n || 0, tight: 1 }), cell = (h, f, o) => rows(h).map(r => para(put(r, f), { bot: 0, ...o })).join('') || para('', { bot: 0 });
  const even = (n, w = FULL) => Array.from({ length: n }, (_, i) => Math.floor(w / n) + (i < w % n ? 1 : 0));

  /* ---- hình: có là vẽ, không tải được thì đếm lại để báo ---- */
  function shop(pic) {
    const got = new Map(), files = []; let no = 0; const E = 9525;
    return {
      files, lost: 0,
      async load(S) { const all = new Set(); (function walk(o) { if (!o || typeof o !== 'object') return; if (Array.isArray(o.pic)) o.pic.forEach(x => x && x.src && all.add(x.src)); Object.values(o).forEach(walk); })({ a: S.parts, b: S.texts }); await Promise.all([...all].map(async s => { let r = null; try { r = pic && await pic(s); } catch (e) { r = null; } if (r && r.w > 0 && r.h > 0) { files.push({ id: 'rIdP' + (files.length + 1), name: 'p' + (files.length + 1) + '.' + (/jpe?g/.test(r.type) ? 'jpeg' : /gif/.test(r.type) ? 'gif' : 'png'), ...r }); got.set(s, files[files.length - 1]); } else this.lost++; })); },
      draw(h, o = {}, max = FULL) {
        return ((h && h.pic) || []).filter(x => got.has(x.src)).map(x => { const f = got.get(x.src), top = (max - (o.left || 0)) / 15; let w = x.w > 0 ? x.w : f.w, k = f.h / f.w; if (w > top) w = top; if (w * k > 860) w = 860 / k; const a = Math.round(w * E), b = Math.round(w * k * E); no++;
          return para('<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + a + '" cy="' + b + '"/><wp:docPr id="' + no + '" name="Hinh ' + no + '"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + no + '" name="' + f.name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + f.id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + a + '" cy="' + b + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', { jc: 'center', keep: 1, ...o, tight: 1 }); }).join('');
      }
    };
  }

  /* ---- lựa chọn A B C D: 4 cột, 2 cột hoặc mỗi lựa chọn một dòng, thẳng cột bằng tab ---- */
  const fits = (opts, n, w) => opts.every(o => rows(o).length < 2 && wide(o) + 420 < w / n);
  const colsOf = (opts, w) => opts.length > 2 && fits(opts, 4, w) && opts.length <= 4 ? 4 : fits(opts, 2, w) ? 2 : 1;
  /* first: chữ đứng trước lựa chọn A trên cùng hàng ("Question 1:") */
  function options(opts, left, n, first, last) {
    const w = (FULL - left) / n, L = []; for (let i = 0; i < opts.length; i += n) L.push(opts.slice(i, i + n).map((o, k) => B(L8[i + k] + '. ') + line(o)));
    return L.map((r, i) => para((i || !first ? '' : first + TAB) + r.join(TAB), { left, hang: n === 1 ? (first && !i ? left : 340) : first && !i ? left : 0, tabs: [...(first && !i ? [left] : []), ...Array.from({ length: n - 1 }, (_, k) => left + w * (k + 1))], keep: i < L.length - 1, whole: 1, bot: i < L.length - 1 ? 20 : last || 60, ...(n === 1 && !(first && !i) ? { left: left + 340 } : {}) })).join('');
  }
  const noStem = q => { const t = plain(q.stem); return !t || /^(?:Blank )?\(\d+\)$/.test(t); };
  const answer = (P, q) => q.opts.length && /^[A-H] /.test(q.key) ? q.key.split(' ').map(l => l + (plain(q.opts[L8.indexOf(l)] || '') ? '. ' + plain(q.opts[L8.indexOf(l)]) : '')).join('; ') : q.opts.length ? (q.key ? q.key + (plain(q.opts[L8.indexOf(q.key)] || '') ? '. ' + plain(q.opts[L8.indexOf(q.key)]) : '') : '') : q.ans.trim();
  const done = (P, q) => !!(P.bank || q.opts.length ? q.key : q.ans.trim());
  const spanOf = P => { const n = P.qs.map(q => q.no || q.n); return n.length ? (n.length > 1 ? 'Questions ' + n[0] + '–' + n[n.length - 1] : 'Question ' + n[0]) : ''; };
  const SRC = /^\W*(?:adapted|source|nguồn)\b/i;

  function passage(P, D, title) {
    let o = title && plain(title) ? para(line(calm(title), { b: 1 }), { jc: 'center', keep: 1, bot: 40 }) : '';
    fresh(P.paras || []).forEach(p => { rows(p.h).forEach(r => { const src = p.src || SRC.test(r.map(z => z.t).join('')), t = r.map(z => z.t).join('').trim(), head = !src && t.length < 70 && !/[.?!:;,]$/.test(t) && !/_{3}/.test(t); o += own(r, src ? { i: 1 } : {}, { jc: head || src ? 'left' : 'both', bot: 40, keep: head }); }); o += D.draw(p); });
    return o;
  }

  /* ---- TN THPT, V-ACT, TOEIC ---- */
  const COL = 1500;
  function exam(S, N, D) {
    let o = para(B(N.title, { s: 60 }), { jc: 'center', bot: 0 }) + para(B(N.sub, { s: 30 }), { jc: 'center', bot: 100 }) + who();
    S.parts.forEach(P => {
      const sp = spanOf(P), lead = rows(calm(P.lead).replace(/^((?:<[^>]*>|\s)*)(?:Questions?|Câu)\s*\d+(?:\s*(?:[-–—]|to|đến)\s*\d+)?\s*[.:]\s*/i, '$1')); lead.length || lead.push([]);
      lead.forEach((r, i) => { o += para((i || !sp ? '' : B(sp + '. ')) + put(r, { b: 1 }), { top: i ? 0 : 160, bot: 60, keep: 1, jc: 'both' }); });
      o += D.draw(P) + passage(P, D, P.title);
      P.qs.forEach(q => {
        const tag = 'Question ' + (q.no || q.n) + ':';
        if (noStem(q)) { o += D.draw(q); o += q.opts.length ? options(q.opts, COL, colsOf(q.opts, FULL - COL), B(tag)) : para(B(tag) + TAB + run(DOT), { left: COL, hang: COL, tabs: [COL] }); return; }
        const R = rows(dots(q.stem)), list = R.map(r => /^\s*[a-h]\s*[.)]\s/.test(r.map(z => z.t).join(''))), only = list[0];
        if (only) o += para(B(tag), { keep: 1, top: 40, bot: 30 });
        R.forEach((r, i) => { if (list[i]) { const t = r.map(z => z.t).join('').replace(/^\s*([a-h])\s*[.)]\s*/, '$1.\t').split('\t'); o += para(run(t[0]) + TAB + run(t.slice(1).join(' ')), { left: 1247, hang: 340, tabs: [1247], keep: 1, jc: 'both', bot: 20 }); } else o += para((i ? '' : B(tag) + TAB) + put(r), { left: COL, hang: i ? 0 : COL, tabs: [COL], keep: 1, jc: 'both', top: i ? 0 : 40, bot: 30 }); });
        o += D.draw(q, { left: COL, jc: 'left' }); const at = only ? 907 : COL; if (q.opts.length) o += options(q.opts, at, colsOf(q.opts, FULL - at)); else o += write(q, COL);
      });
    });
    return o;
  }
  function examKey(S, N) {
    const Q = S.parts.flatMap(P => P.qs.map(q => [P, q])); let o = para(B('Đáp án và lời giải chi tiết', { s: 60 }), { jc: 'center', bot: 40 }) + para(B(N.name, { s: 32 }), { jc: 'center', bot: 120 }) + para(B('Bảng đáp án nhanh', { s: 32 }), { keep: 1, bot: 80 });
    const R = []; for (let i = 0; i < Q.length; i += 10) { const r = Array.from({ length: 10 }, (_, k) => Q[i + k]); R.push(r.map(z => z ? para(B('Câu ' + (z[1].no || z[1].n), { s: 20 }), { jc: 'center', bot: 0, tight: 1, keep: 1 }) : ''), r.map(z => z ? para(B(z[1].opts.length ? z[1].key : z[1].ans, { s: 20, c: '1B6E3C' }), { jc: 'center', bot: 0, tight: 1 }) : '')); }
    o += table(even(10), R, { line: '999999', pad: 50, side: 40 }) + (Q.some(z => z[1].exp.trim()) ? para(B('Lời giải chi tiết', { s: 32 }), { top: 240, bot: 80, keep: 1 }) : '');
    if (Q.some(z => z[1].exp.trim())) S.parts.forEach(P => { if (!P.qs.length) return; o += para(B(spanOf(P)), { top: 160, bot: 60, keep: 1 }); P.qs.forEach(q => { const e = q.exp.trim(); o += para(B('Question ' + (q.no || q.n) + ': ' + (answer(P, q) || 'chưa có đáp án')), { top: 80, bot: 30, keep: !!e }) + say(e); }); });
    return o;
  }
  const say = e => String(e || '').split(/\n+/).filter(x => x.trim()).map(x => para(run(x.trim()), { jc: 'both', bot: 40 })).join('');
  const who = () => para(run('Họ và tên: ……………………………………………… Lớp: ……………… Ngày: ………………'), { bot: 140 });

  /* ---- Global Success, chương trình khác ---- */
  /* chỗ viết: dòng chấm kéo tới lề phải */
  function write(q, left, n) { const k = n || (Math.max(q.ans.length, plain(q.stem).length) > 95 ? 2 : 1); return Array.from({ length: k }, (_, i) => para(TAB, { left, tabs: [-FULL], keep: i < k - 1, bot: i < k - 1 ? 60 : 100 })).join(''); }
  const HEAD = /^\s*(?:(?:[IVX]+|[A-H])\s*[.)]\s+)?(?:exercise|bài(?: tập)?|part|section|task|question)\s*(?:\d+|[IVX]+|[A-H])\s*[.:)–-]*\s*/i;
  const band = (l, r) => table(even(2), [[para(B(l), { bot: 0 }), para(B(r), { jc: 'right', bot: 0 })]], { pad: 0, side: 0 });
  /* lời dẫn đã có sẵn "Exercise 1." thì bỏ, số bài đếm lại theo thứ tự trong nháp */
  function told(P, i) { const R = rows(calm(P.lead)); let t = R.length ? R[0].map(z => z.t).join('') : '', cut = (HEAD.exec(t) || [''])[0].length; if (cut && cut >= t.trimEnd().length) { R.shift(); cut = 0; } if (cut) R[0] = R[0].map(z => { const n = Math.min(cut, z.t.length); cut -= n; return { ...z, t: z.t.slice(n) }; }).filter(z => z.t); if (R.length && R[0].length) R[0][0].t = R[0][0].t.replace(/^\s*\p{Ll}/u, x => x.trim().toUpperCase()).replace(/^\s+/, ''); if (!R.length) R.push([{ t: P.nm || P.label || P.kind || '' }]); return R.map((r, k) => para((k ? '' : B('Exercise ' + (i + 1) + '. ')) + put(r.map(z => ({ ...z, b: 0 }))), { keep: 1, top: k ? 0 : 200, bot: 60, jc: 'both' })).join(''); }
  const top = (N, key) => band(N.left, N.right + (key ? ' · Key' : '')) + para(B(N.title, { s: 60 }), { top: 100, bot: 40 });
  function work(S, N, D) {
    let o = top(N) + who(); const H = 510;
    S.parts.forEach((P, i) => {
      o += told(P, i) + (P.words && P.words.length ? table([FULL], [[para(P.words.map(x => (x[0] ? B(x[0] + '. ') : '') + run(x[1])).join(run('     ')), { jc: 'center', top: 60, bot: 60 })]], { line: '6B6F78' }) + para('', { bot: 40 }) : '') + D.draw(P) + passage(P, D, P.title); const O = P.qs.filter(q => q.opts.length), bare = O.length && P.qs.every(noStem), n = O.length ? Math.min(...O.map(q => colsOf(q.opts, FULL - H))) : 0;
      if (P.kind === 'Viết đoạn' && !/^Dịch /.test(P.form || '') || !P.qs.length && /viết/i.test(P.kind)) { P.qs.forEach(q => { if (!noStem(q)) o += rows(q.stem).map(r => para(put(r), { jc: 'both' })).join(''); o += D.draw(q); }); o += write({ ans: '', stem: '' }, 0, 14); return; }
      P.qs.forEach(q => {
        const no = (q.no || q.n) + '.'; if (bare && q.opts.length) { o += D.draw(q) + options(q.opts, H, n, run(no), 60); return; }
        const R = rows(dots(q.stem)); R.length || R.push([{ t: q.opts.length ? '' : DOT }]); const tick = q.opts.length < 4 && q.opts[0] === 'True' && /\bT(?:rue)?\s*\/\s*F(?:alse)?\W*$/i.test(plain(q.stem)), has = q.opts.length && !tick, more = has || !tick && !R.some(r => r.some(z => z.t.includes(DOT)));
        R.forEach((r, k) => { o += para((k ? '' : run(no) + TAB) + put(r) + (q.root && k === R.length - 1 ? TAB + B(q.root) : ''), { left: H, hang: k ? 0 : H, tabs: q.root ? [H, { r: FULL }] : [H], jc: q.root ? 'left' : 'both', keep: more || k < R.length - 1, whole: 1, bot: more ? 20 : 60 }); });
        o += D.draw(q, { left: H, jc: 'left' }); if (has) o += options(q.opts, H, n); else if (more) o += write(q, H);
      });
    });
    return o;
  }
  function workKey(S, N) {
    let o = top(N, 1);
    S.parts.forEach((P, i) => { const Q = P.qs.filter(q => done(P, q) || q.exp.trim()); if (!Q.length) return; const ex = Q.some(q => q.exp.trim()), w = ex ? [900, 3100, FULL - 4000] : [900, FULL - 900]; o += told(P, i) + table(w, [['Câu', 'Đáp án', 'Giải thích'].slice(0, w.length).map(t => para(B(t), { bot: 0, keep: 1 })), ...P.qs.map(q => [cell(String(q.no || q.n)), para(run(answer(P, q) || 'Chưa có đáp án'), { bot: 0 }), q.exp.split(/\n+/).filter(x => x.trim()).map(x => para(run(x.trim()), { bot: 0 })).join('') || para('', { bot: 0 })].slice(0, w.length))], { line: 'BFBFBF', head: 1, pad: 40 }) + gap(); });
    return o;
  }

  /* ---- Lý thuyết: có gì in nấy ---- */
  function theory(S, N, D) {
    let o = top(N);
    S.parts.forEach(P => {
      o += para(B(plain(calm(esc(P.label))), { s: 32 }), { keep: 1, top: 200, bot: 80 });
      fresh(P.paras).forEach(p => {
        if (!p.tb) { rows(p.h).forEach(r => { const all = r.every(z => z.b || !z.t.trim()); o += own(r, {}, { jc: 'both', keep: all, bot: 60 }); }); o += D.draw(p); return; }
        const n = Math.max(...p.tb.map(r => r.length)), need = Array.from({ length: n }, (_, k) => Math.min(3600, Math.max(900, ...p.tb.map(r => r[k] ? wide(r[k].h) + 300 : 0)))), sum = need.reduce((a, b) => a + b, 0), w = need.map(x => Math.floor(x * FULL / sum)); w[n - 1] += FULL - w.reduce((a, b) => a + b, 0);
        o += table(w, p.tb.map((r, i) => w.map((x, k) => r[k] ? D.draw(r[k], { bot: 0, keep: 0 }, x - 260) + (plain(r[k].h) || !(r[k].pic || []).length ? cell(r[k].h, p.th && !i ? { b: 1 } : {}) : para('', { bot: 0, tight: 1 })) : '')), { line: 'BFBFBF', head: p.th, pad: 50 }) + gap(80);
      });
    });
    return o;
  }

  /* ---- IELTS ---- */
  const box = x => table([FULL], [[x]], { line: '000000', sz: 6, frame: 1, pad: 100, side: 160 }) + gap(60), US = '________________';
  const BOXES = /\s*(?:write|put) (?:your|the correct) (?:answers?|letters?)[^.<]*(?:in )?box(?:es)?[^.<]*(?:on your answer sheet)?\.?/gi;
  const TFD = [['the statement agrees with the information', 'the statement contradicts the information', 'there is no information on this'], ['the statement agrees with the claims of the writer', 'the statement contradicts the claims of the writer', 'it is impossible to say what the writer thinks about this']];
  function heading(P, extra) {
    const R = rows(soft(String(P.lead || '').replace(BOXES, '').replace(/in boxes? [^,<]*answer sheet,?\s*(?:choose|write|mark)?:?/gi, 'Choose:'))).filter(r => !SRC.test(r[0].t)); R.length || R.push([]);
    return R.map((r, i) => para((i ? '' : B(spanOf(P) + '. ')) + put(r.map(z => ({ ...z, b: z.b && !r.every(y => y.b) })), { i: 1 }), { keep: 1, top: i ? 0 : 200, bot: 60, jc: 'both', ...extra })).join('');
  }
  /* "(7) ______" thành số đậm và gạch dưới */
  const filled = (r, f) => r.map(z => z.t.split(/(\(\d+\)\s*_{3,})/).map(x => { const m = /^\((\d+)\)\s*_{3,}$/.exec(x); return m ? B(m[1] + ' ') + run(US) : x ? run(x, { ...f, b: z.b || (f && f.b), i: z.i, u: z.u }) : ''; }).join('')).join('');
  function bank(P) {
    const L = P.bank.filter(b => plain(b[1])), two = L.length <= 10 && L.every(b => wide(b[1]) < 3900), it = b => para(B(b[0]) + TAB + line(b[1]), { left: 460, hang: 460, tabs: [460], bot: 20 }), head = P.bankTitle ? para(B(plain(calm(P.bankTitle))), { bot: 60, keep: 1 }) : ''; if (!L.length) return '';
    if (!two) return box(head + L.map(it).join('')); const h = Math.ceil(L.length / 2);
    return table(even(2), [...(head ? [[head, '']] : []), [L.slice(0, h).map(it).join(''), L.slice(h).map(it).join('') || para('', { bot: 0 })]], { line: '000000', sz: 6, frame: 1, pad: 80, side: 160 }) + gap(60);
  }
  function sheet(P) {
    let o = '', T = null; const flush = () => { if (!T) return; const R = T.filter(Boolean), n = Math.max(...R.map(r => r.length)); o += table(even(n), R.map(r => Array.from({ length: n }, (_, k) => (r[k] || []).join(''))), { line: '000000', pad: 60 }) + gap(60); T = null; }; let id = -1;
    P.sheet.forEach(x => {
      if (x.c) { if (x.c[0] !== id) { flush(); id = x.c[0]; T = []; } const r = T[x.c[1]] = T[x.c[1]] || []; (r[x.c[2]] = r[x.c[2]] || []).push(rows(x.h).map(z => para(filled(z), { bot: 0 })).join('')); return; }
      flush(); id = -1; rows(x.h).forEach(r => { const t = r.map(z => z.t).join(''), m = /^\s*([•●▪·■]|[-–—o](?=\s))\s*/.exec(t), all = r.every(z => z.b || !z.t.trim()), title = all && !m && !/_{3}/.test(t); if (m) { let c = m[0].length; r.forEach(z => { const k = Math.min(c, z.t.length); z.t = z.t.slice(k); c -= k; }); } o += para(filled(r), m ? { li: /[-–—o]/.test(m[1]) ? 1 : 0, bot: 40 } : { jc: title ? 'left' : 'both', keep: title, bot: 40 }); });
    }); flush(); return o;
  }
  function group(P, D) {
    let o = heading(P) + D.draw(P), dot = '  ............ ', tf = /^(?:True|Yes)/.test(P.kind), H = 460;
    if (tf) { const y = /^Yes/.test(P.kind) ? 1 : 0, W = [y ? 'YES' : 'TRUE', y ? 'NO' : 'FALSE', 'NOT GIVEN']; o += table([2200, FULL - 2200], W.map((w, i) => [para(B(w, { i: 1 }), { bot: 0, keep: 1 }), para(run('if ' + TFD[y][i], { i: 1 }), { bot: 0, keep: 1 })]), { line: '000000', sz: 6, frame: 1, pad: 50, side: 160 }) + gap(60); }
    if (P.bank) o += bank(P);
    if (P.sheet) { o += sheet(P); const rest = P.qs.filter(q => !P.sheet.some(r => r.h.includes('(' + q.n + ') ___')) && plain(q.stem)); rest.forEach(q => { o += para(B(q.n + '. ') + line(dots(q.stem))); }); return o; }
    if (P.multi) return o + P.qs.map(q => para(B(q.n + '.') + run(dot), { bot: 60 })).join('');
    const n = P.qs.some(q => q.opts.length) ? Math.min(2, ...P.qs.filter(q => q.opts.length).map(q => fits(q.opts, 2, FULL - H) && q.opts.length !== 3 ? 2 : 1)) : 0;
    P.qs.forEach(q => {
      const mc = q.opts.length && !tf, R = rows(mc ? q.stem : String(q.stem || '').replace(GAP, US)); R.length || R.push([]); const own = !mc && !tf && !P.bank;
      R.forEach((r, k) => { o += para((k ? '' : B(q.n + '.') + (mc || own ? TAB : run(dot))) + put(r) + (own && k === R.length - 1 && !r.some(z => z.t.includes(US)) ? run(' ' + US) : ''), mc || own ? { left: H, hang: k ? 0 : H, tabs: [H], jc: 'both', keep: mc, bot: mc ? 20 : 60 } : { jc: 'both', left: H, hang: H, whole: 1 }); });
      o += D.draw(q, { left: H, jc: 'left' }); if (mc && q.opts.some(x => plain(x).length > 1)) o += options(q.opts, H, n, '', 80); else if (mc) o += para(q.opts.map((x, i) => B(L8[i])).join(run('          ')), { left: H });
    });
    return o;
  }
  function ielts(S, N, D) {
    const read = S.skill === 'Reading', nq = S.parts.reduce((n, P) => n + P.qs.length, 0), li = t => para(run(t), { li: 2, bot: 20 }); let o = '';
    if (!read && S.skill !== 'Listening') { S.parts.forEach((P, i) => { o += para(B(P.label.replace(/^(\w+)/, x => (S.skill === 'Writing' ? 'Writing ' : 'Speaking ') + x.toLowerCase()), { s: 60 }), { page: i > 0, keep: 1, bot: 80 }) + fresh(P.paras).map(p => rows(p.h).map(r => own(r, {}, { jc: 'both', bot: 80 })).join('') + D.draw(p)).join('') + D.draw(P); }); return o; }
    o += box(para(B('Instructions to candidates:'), { bot: 40 }) + li('Answer all ' + nq + ' questions.') + (read ? li('You should spend about 20 minutes on each passage.') : li('You will hear each part once only.')) + li('Write your answers clearly on the answer sheet.'));
    const ts = [...new Set(S.parts.map(P => P.t || 0))];
    ts.forEach((t, i) => {
      const G = S.parts.filter(P => (P.t || 0) === t), T = (S.texts || [])[t], ns = G.flatMap(P => P.qs.map(q => q.n)); o += para(B((read ? 'Reading Passage ' : 'Part ') + (t + 1), { s: 60 }), { page: i > 0, keep: 1, bot: 60 });
      if (read) { o += para(run('You should spend about 20 minutes on Questions ' + Math.min(...ns) + '–' + Math.max(...ns) + ', which are based on Reading Passage ' + (t + 1) + ' below.', { i: 1 }), { jc: 'both', bot: 120 });
        if (T) { if (plain(T.title)) o += para(line(calm(T.title), { b: 1, s: 32 }), { jc: 'center', keep: 1, bot: 100 }); o += D.draw(T); fresh(T.paras).forEach(p => { rows(p.h).forEach((r, k) => { const t0 = r.map(z => z.t).join(''), m = !k && /^\s*([A-L])(?:[.)]\s*|\s+|\t)(?=[“"‘'\dA-Z])/.exec(t0), sure = m && T.paras.filter(z => /^\s*[B-L](?:[.)]\s*|\s+|\t)/.test(plain(z.h))).length > 1; if (sure) { let c = m[0].length; r.forEach(z => { const j = Math.min(c, z.t.length); z.t = z.t.slice(j); c -= j; }); o += para(B(m[1]) + TAB + put(r), { left: 360, hang: 360, tabs: [360], jc: 'both', bot: 80 }); } else { const lab = /^\s*[A-L]\s*$/.test(t0), head = lab || t0.length < 90 && !/[.?!:”"]$/.test(t0.trim()); o += own(r, head ? { b: 1 } : p.src ? { i: 1 } : {}, { jc: head ? 'left' : 'both', keep: head, bot: 80 }); } }); o += D.draw(p); }); } }
      G.forEach(P => { o += group(P, D); });
    });
    return o;
  }
  function ieltsKey(S) {
    let o = para(B('Answer key', { s: 60 }), { bot: 80 }); const read = S.skill === 'Reading';
    [...new Set(S.parts.map(P => P.t || 0))].forEach(t => {
      const Q = S.parts.filter(P => (P.t || 0) === t).flatMap(P => P.qs.map(q => [P, q])), ex = Q.some(z => z[1].exp.trim()), val = ([P, q]) => { if (/^(?:True|Yes)/.test(P.kind)) return q.key ? (/^Yes/.test(P.kind) ? ['YES', 'NO', 'NOT GIVEN'] : ['TRUE', 'FALSE', 'NOT GIVEN'])['ABC'.indexOf(q.key)] : ''; if (P.bank) { const b = P.bank.find(z => z[0] === q.key); return q.key ? q.key + (b && plain(b[1]) && plain(b[1]).length < 60 ? '. ' + plain(b[1]) : '') : ''; } return P.any ? q.key : answer(P, q); };
      o += para(B((read ? 'Reading Passage ' : 'Part ') + (t + 1), { s: 32 }), { top: 200, bot: 80, keep: 1 }); const c = z => z ? [para(B(String(z[1].n)), { bot: 0 }), para(run(val(z) || 'Chưa có đáp án'), { bot: 0 })] : ['', ''];
      if (ex) o += table([900, 3100, FULL - 4000], [['Câu', 'Đáp án', 'Giải thích'].map(x => para(B(x), { bot: 0, keep: 1 })), ...Q.map(z => [...c(z), z[1].exp.split(/\n+/).filter(x => x.trim()).map(x => para(run(x.trim()), { bot: 0 })).join('')])], { line: 'BFBFBF', head: 1, pad: 40 });
      else { const h = Math.ceil(Q.length / 2); o += table([900, 4333, 900, 4333], [['Câu', 'Đáp án', 'Câu', 'Đáp án'].map(x => para(B(x), { bot: 0, keep: 1 })), ...Array.from({ length: h }, (_, i) => [...c(Q[i]), ...c(Q[i + h])])], { line: 'BFBFBF', head: 1, pad: 40 }); } o += gap();
    });
    return o;
  }

  /* ---- tên file, tên đề ---- */
  const styleOf = S => ({ tn: 'exam', va: 'exam', to: 'exam', ie: 'ielts', ly: 'ly' }[S.format] || 'work'), one = S => S.format === 'ly' || S.format === 'ie' && /Writing|Speaking/.test(S.skill);
  function names(S, row, unit) {
    const no = (/(\d+)\s*$/.exec(row.group_label || '') || [, ''])[1], N = no && pad(+no), g = /^GS(\d+)/.exec(row.program || ''), part = String(row.part || '').replace(/^Đề thi\b/, 'Test'), safe = s => s.replace(/[\\/:*?"<>|_]+/g, ' ').replace(/\s+/g, ' ').trim(), k = styleOf(S), tail = part ? ' - ' + part : '';
    if (k === 'ielts') return { file: safe('Practice Test ' + N + ' - ' + S.skill), left: 'Test ' + N, right: S.skill, title: '' };
    if (k === 'exam') { const t = { tn: 'TN THPT', va: 'ĐGNL VACT', to: 'TOEIC' }[S.format], y = new Date(), name = t + (S.format === 'to' ? ' Practice Test ' + N : ' ' + (y.getFullYear() + (y.getMonth() >= 6 ? 1 : 0)) + ' - ' + N) + tail; return { file: safe(name), title: S.format === 'to' ? 'TOEIC' : name.split(' - ')[0], sub: 'Practice Test ' + N + (part ? ' · ' + part : ''), name }; }
    const a = g ? 'Global Success ' + pad(+g[1]) : row.program === 'GT' ? 'General Speaking' : String(row.program || ''), group = String(row.group_label || '').replace(/^Đề (?=\d)/, 'Test ');
    return { file: safe((g ? 'GS' + pad(+g[1]) : a) + ' ' + group + tail), left: a, right: part || S.type || '', title: calm(esc(/^Unit \d+$/.test(group) && unit ? 'Unit ' + (+no) + '. ' + unit : group)).replace(/&amp;/g, '&') };
  }

  /* ---- gói .docx (zip không nén) ---- */
  const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function zip(files) {
    const T = new TextEncoder(), out = [], dir = []; let at = 0; const le = (...a) => { const u = []; a.forEach(([v, n]) => { for (let i = 0; i < n; i++) u.push(Math.floor(v / 2 ** (8 * i)) & 255); }); return Uint8Array.from(u); }, push = (L, ...x) => x.forEach(b => { L.push(b); if (L === out) at += b.length; });
    files.forEach(([name, data]) => { const n = T.encode(name), d = typeof data === 'string' ? T.encode(data) : data; let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0; const h = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5A21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]]; push(dir, le([0x02014b50, 4], [20, 2], ...h, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n); push(out, le([0x04034b50, 4], ...h), n, d); });
    const size = dir.reduce((n, b) => n + b.length, 0), all = [...out, ...dir, le([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])], r = new Uint8Array(all.reduce((n, b) => n + b.length, 0)); let p = 0; all.forEach(b => { r.set(b, p); p += b.length; }); return r;
  }
  const HD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const FONT = '<w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Aptos" w:cs="Aptos"/>', CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', PK = 'http://schemas.openxmlformats.org/package/2006/';
  function pack(body, N, k, files, key) {
    const page = '<w:r><w:rPr><w:color w:val="555555"/><w:sz w:val="17"/></w:rPr>', foot = para(run(N.file + (key ? ' - Key' : '') + '  |  Trang ', { c: '555555', s: 17 }) + page + '<w:fldChar w:fldCharType="begin"/></w:r>' + page + '<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>' + page + '<w:fldChar w:fldCharType="separate"/></w:r>' + page + '<w:t>1</w:t></w:r>' + page + '<w:fldChar w:fldCharType="end"/></w:r>', { jc: 'center', bot: 0 });
    const ie = k === 'ielts', head = ie ? table(even(2), [[para(B(N.left, { s: 60 }), { bot: 0 }), para(B(N.right, { s: 60 }), { jc: 'right', bot: 0 })]], { pad: 0, side: 0 }) + gap(60) : '';
    const li = (i, t, l) => '<w:lvl w:ilvl="' + i + '"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="' + t + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + l + '" w:hanging="360"/></w:pPr></w:lvl>';
    const rel = (id, t, to) => '<Relationship Id="' + id + '" Type="' + REL + t + '" Target="' + to + '"/>', RS = x => HD + '<Relationships xmlns="' + PK + 'relationships">' + x + '</Relationships>', over = (p, t) => '<Override PartName="/word/' + p + '.xml" ContentType="' + CT + t + '+xml"/>';
    return zip([
      ['[Content_Types].xml', HD + '<Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + ['png', 'jpeg', 'gif'].map(x => '<Default Extension="' + x + '" ContentType="image/' + x + '"/>').join('') + over('document', 'document.main') + over('styles', 'styles') + over('settings', 'settings') + over('numbering', 'numbering') + over('footer1', 'footer') + (ie ? over('header1', 'header') : '') + '</Types>'],
      ['_rels/.rels', RS(rel('rId1', 'officeDocument', 'word/document.xml'))],
      ['word/_rels/document.xml.rels', RS(rel('rId1', 'styles', 'styles.xml') + rel('rId2', 'settings', 'settings.xml') + rel('rId3', 'numbering', 'numbering.xml') + rel('rId4', 'footer', 'footer1.xml') + (ie ? rel('rId5', 'header', 'header1.xml') : '') + files.map(f => rel(f.id, 'image', 'media/' + f.name)).join(''))],
      ['word/document.xml', HD + '<w:document' + NS + '><w:body>' + body + '<w:sectPr>' + (ie ? '<w:headerReference w:type="default" r:id="rId5"/>' : '') + '<w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>'],
      ['word/styles.xml', HD + '<w:styles' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + FONT + '<w:sz w:val="' + SZ + '"/><w:szCs w:val="' + SZ + '"/><w:lang w:val="en-GB" w:eastAsia="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr>' + FONT + '<w:sz w:val="' + SZ + '"/></w:rPr></w:style></w:styles>'],
      ['word/settings.xml', HD + '<w:settings' + NS + '><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'],
      ['word/numbering.xml', HD + '<w:numbering' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' + li(0, '▪', 360) + li(1, '–', 720) + li(2, '•', 360) + '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'],
      ['word/footer1.xml', HD + '<w:ftr' + NS + '>' + foot + '</w:ftr>'], ...(ie ? [['word/header1.xml', HD + '<w:hdr' + NS + '>' + head + '</w:hdr>']] : []), ...files.map(f => ['word/media/' + f.name, f.b])
    ]);
  }
  async function make(S, row, o = {}) {
    count = {};
    const N = names(S, row, o.unit), k = styleOf(S), D = shop(o.pic); if (!o.key) await D.load(S);
    const body = o.key ? { exam: examKey, work: workKey, ielts: ieltsKey }[k](S, N) : { exam, work, ielts, ly: theory }[k](S, N, D);
    return { b: pack(body, N, k, D.files, o.key), name: N.file + (o.key ? ' - Key' : '') + '.docx', lost: D.lost };
  }
  /* ---- file Template: mỗi dạng bài một phần hai câu, thả lại vào Soạn tài liệu là nhận đúng từng dạng (dòng "Dạng bài: ..." đọc ở tagOf, tagged). Câu trong này là câu đặt ra để làm mẫu ----
     [dòng Dạng bài, lời dẫn, các dòng, đáp án của từng câu]; câu bắt đầu bằng "# ", lựa chọn xếp chung dòng, cách nhau bằng tab */
  const MODEL = [
    ['Trắc nghiệm 1 đáp án (Ngữ pháp)', 'Choose the best answer A, B, C or D.', ['# My sister ______ the piano every evening.', 'A. play\tB. plays\tC. playing\tD. to play', '# We have lived here ______ 2015.', 'A. for\tB. in\tC. since\tD. at'], [['B', 'Chủ ngữ số ít, thì hiện tại đơn.'], ['C', 'since đi với mốc thời gian.']]],
    ['Trắc nghiệm nhiều đáp án (Từ vựng)', 'Choose ALL the correct answers.', ['# Which of these are animals?', 'A. tiger\tB. table\tC. rabbit\tD. window'], [['A, C']]],
    ['True/False (Đọc)', 'Read the passage and decide if the statements are True or False.', ['The town library opens at eight o\'clock every morning. Children can borrow three books at a time, but they must return them within two weeks.', '# The library opens in the afternoon.', '# Children can take three books home.'], [['False', '', 'The town library opens at eight o\'clock every morning.'], ['True', '', 'Children can borrow three books at a time']]],
    ['Điền từ (Từ vựng)', 'Fill in each blank with ONE suitable word.', ['# A person who flies a plane is a ______.', '# We use an ______ when it rains.'], [['pilot'], ['umbrella']]],
    ['Điền dạng đúng của từ', 'Give the correct form of the words in brackets.', ['# She sings very ______. (BEAUTY)', '# His ______ made everyone happy. (KIND)'], [['beautifully'], ['kindness']]],
    ['Đọc điền từ', 'Read the passage and choose the best option for each blank.', ['Tom gets up early (@) ______ the morning. He walks to school (@) ______ his friends.', '#', 'A. on\tB. in\tC. at\tD. of', '#', 'A. with\tB. by\tC. from\tD. to'], [['B'], ['A']]],
    ['Đọc điền từ, tự gõ', 'Read the passage and fill in each blank with ONE word.', ['Lan (@) ______ two brothers. They often play football (@) ______ Sunday.'], [['has'], ['on']]],
    ['Đọc hiểu', 'Read the passage and choose the best answer.', ['A small bakery opened near the station last spring. Every morning, the owner gives free bread to people who sleep on the street.', '# When did the bakery open?', 'A. in spring\tB. in summer\tC. in autumn\tD. in winter', '# What does the owner give away?', 'A. cakes\tB. coffee\tC. bread\tD. money'], [['A', 'last spring là mùa xuân năm ngoái.', 'A small bakery opened near the station last spring.'], ['C', '', 'the owner gives free bread to people']]],
    ['Điền câu', 'Read the passage and choose the best option for each blank.', ['Mai wants to be a doctor. (@) ______. She also visits the local hospital (@) ______.', '#', 'A. She studies biology every day\nB. She never goes to class\nC. The weather is cold today\nD. Her cat is very old', '#', 'A. that was closed in May\nB. to help the nurses\nC. because of the football match\nD. which sells fresh fruit'], [['A'], ['B']]],
    ['Sắp xếp (Viết)', 'Choose the correct arrangement of the sentences.', ['#', 'a. Nam: I am fine, thanks.\nb. Hoa: How are you today?\nc. Hoa: Hello, Nam.', 'A. a – b – c\tB. c – b – a\tC. b – a – c\tD. c – a – b'], [['B']]],
    ['Tìm lỗi sai (Ngữ pháp)', 'Choose the underlined part that needs correction.', ['# She <u>go</u> to <u>school</u> by <u>bus</u> every <u>day</u>.', 'A. go\tB. school\tC. bus\tD. day'], [['A', 'She đi với goes.']]],
    ['Câu đồng nghĩa (Viết)', 'Choose the sentence closest in meaning to the original one.', ['# I started learning English five years ago.', 'A. I have learnt English for five years.\nB. I learnt English in five years.\nC. I stopped learning English five years ago.\nD. I will learn English for five years.'], [['A']]],
    ['Viết câu', 'Rewrite the sentences without changing their meaning.', ['# Nobody in my class is taller than Minh.', '→ Minh is ______', '# It is a pity I cannot swim.', '→ I wish ______'], [['the tallest student in my class.'], ['I could swim.']]],
    ['Viết đoạn', 'Write a paragraph (80 to 100 words) about your best friend.', ['# Write about your best friend.'], []],
    ['Nghe chép chính tả', 'Listen and write down what you hear.', ['#', '#'], [['The train leaves at half past six.'], ['Please close the window before you go.']]],
    ['Dịch Việt sang Anh', 'Translate into English.', ['# Mỗi sáng tôi đi bộ đến trường cùng em gái.'], [['I walk to school with my sister every morning.']]],
    ['Dịch Anh sang Việt', 'Translate into Vietnamese.', ['# The children are planting trees in the park.'], [['Bọn trẻ đang trồng cây trong công viên.']]],
    ['Nghe và thu âm (Nói)', 'Listen to the question and record your answer.', ['# What do you usually do at the weekend?', '# Who do you live with?'], []]
  ];
  function template() {
    count = {}; let n = 0, o = para(B('Template', { s: 60 }), { bot: 80 }), k = ''; const note = t => para(run(t, { c: '555555' }), { left: 360, hang: 360, li: 0, bot: 20 });
    o += note('Xóa phần không dùng, thay câu mẫu bằng câu của mình rồi thả file vào Soạn tài liệu.') + note('Giữ dòng nền vàng ở đầu mỗi phần: trang nhìn vào đó để xếp đúng dạng. Trong ngoặc là nội dung, bỏ trống cũng được.') + note('Số câu đánh liên tục từ đầu tới cuối file, phần cuối file cũng theo số đó.') + note('Câu dẫn chứng chép y từ bài đọc, bỏ bớt chữ ở giữa thì ghi dấu ba chấm.');
    MODEL.forEach(([tag, lead, L, A]) => {
      const from = n; o += para(run('Dạng bài: ' + tag, { b: 1, n: 'F8E7B0' }), { top: 240, bot: 60, keep: 1 }) + para(B(lead), { keep: 1 }); let gapNo = n;
      L.forEach(x => {
        if (x[0] === '#') { const t = x.slice(1).trim(); o += para(B('Question ' + ++n + '.') + (t ? run(' ') + line(t) : ''), { top: 60, keep: 1 }); return; }
        x = x.replace(/@/g, () => ++gapNo); x.split('\n').forEach(z => { o += para(z.split('\t').map(p => { const m = /^([A-D]\.) (.*)$/.exec(p); return m ? B(m[1]) + run(' ' + m[2]) : line(p); }).join(TAB), { tabs: [2616, 5233, 7849] }); });
      });
      if (!L.some(x => x[0] === '#')) n = gapNo; A.forEach(([v, say, ev], i) => { k += para(B(from + i + 1 + '. ') + run(v), { top: 40, bot: 0 }) + (say ? para(run('Giải thích: ' + say), { left: 360, bot: 0 }) : '') + (ev ? para(run('Dẫn chứng: ' + ev), { left: 360, bot: 0 }) : ''); });
    });
    return { b: pack(o + para(B('ANSWER KEY', { s: 32 }), { page: 1, bot: 80 }) + k, { file: 'Template' }, 'work', []), name: 'Template.docx' };
  }
  /* số câu chưa có đáp án, để báo trước khi tải Key */
  const blank = S => S.parts.reduce((n, P) => n + (X.free(P) ? 0 : P.qs.filter(q => !done(P, q)).length), 0), total = S => S.parts.reduce((n, P) => n + P.qs.length, 0);
  root.GBExamWord = { make, template, MODEL, names, one, blank, total };
})(typeof window === 'undefined' ? globalThis : window);
