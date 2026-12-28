/* Thanh định dạng kiểu Word của màn hình soạn (Bảo yêu cầu 28/12/2026).
   Chữ trong nháp là HTML gọn: b i u s, mark dẫn chứng, br và các thẻ f- (exam-fmt.css). Không có thuộc tính, không có style; X.cleanHtml chỉ cho đúng các thẻ này qua.
   Mỗi lần định dạng: đọc ô chữ thành từng ký tự kèm kiểu (read), đổi kiểu của vùng chọn (change), ghi lại thành thẻ (write). Chỗ trống "(5) ______" không mang kiểu, để tách câu ở chỗ trống không làm hỏng thẻ.
   Trong khung đề: exam-tools.js gọi act, state. Ở màn hình soạn: exam-preview.js gọi bar. Thử: node --test tools/exam-fmt.test.mjs, node tools/check-exam-editor.mjs --word */
(function (root) {
  'use strict';
  const COLORS = [['', 'Mặc định', ''], ['1', 'Đỏ', '#B3261E'], ['2', 'Cam', '#A34700'], ['3', 'Xanh lá', '#1F7A4D'], ['4', 'Xanh dương', '#1D5FBF'], ['5', 'Xám', '#5F6B7A']];
  const FILLS = [['', 'Không nền', ''], ['1', 'Vàng', '#FCEBA6'], ['2', 'Xanh lá', '#D3EEDD'], ['3', 'Xanh dương', '#D6E6FB'], ['4', 'Hồng', '#FAD7DE'], ['5', 'Xám', '#E2DFD8']];
  const SIZES = [['1', 80], ['2', 90], ['', 100], ['3', 115], ['4', 130], ['5', 150]], LINES = [['', 'Mặc định', 0], ['5', '1,0', 1], ['6', '1,25', 1.25], ['7', '1,5', 1.5], ['8', '2,0', 2], ['9', '2,5', 2.5]], sizeOf = z => SIZES.find(x => x[0] === (z || ''))[1];
  const IN = ['q', 'n', 'c', 'z', 'b', 'i', 'u', 's'], GAP = /\(\d+\) ______|_{3,}/g, LINE = { c: 1, n: 1 };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');

  /* nút DOM -> [{ c: ký tự, br, f: kiểu chữ, p: kiểu đoạn }] */
  function read(node) {
    const out = [], NAME = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's' };
    (function walk(n, f, p) {
      for (const x of n.childNodes) {
        if (x.nodeType === 3) { for (let i = 0; i < x.data.length; i++) out.push({ c: x.data[i], f, p }); continue; } if (x.nodeType !== 1) continue;
        const t = x.nodeName.toUpperCase(); if (t === 'BR') { out.push({ c: '\n', br: true, f, p }); continue; }
        const m = /^F-([CNSP])(\w)$/.exec(t); let g = f, h = p;
        if (NAME[t]) g = { ...f, [NAME[t]]: 1 }; else if (t === 'MARK' && x.getAttribute('data-q')) g = { ...f, q: x.getAttribute('data-q') };
        else if (m && m[1] === 'P') { const v = m[2].toLowerCase(); h = { ...p, [/[1-4]/.test(v) ? 'd' : /\d/.test(v) ? 'h' : /[bnaui]/.test(v) ? 'l' : 'a']: v }; } else if (m) g = { ...f, [{ C: 'c', N: 'n', S: 'z' }[m[1]]]: m[2] };
        walk(x, g, h);
      }
    })(node, {}, {});
    return out;
  }
  const textOf = A => A.map(a => a.c).join(''), gaps = A => [...textOf(A).matchAll(GAP)].map(m => [m.index, m.index + m[0].length]);
  const linesOf = A => { const L = []; let s = 0; A.forEach((a, i) => { if (a.br) { L.push([s, i + 1]); s = i + 1; } }); if (s < A.length) L.push([s, A.length]); return L; };
  function write(A) {
    A = A.map(a => ({ ...a })); gaps(A).forEach(([a, b]) => { for (let i = a; i < b; i++) A[i].f = A[i].f.q ? { q: A[i].f.q } : {}; });
    const wrap = (k, v, h) => k === 'q' ? '<mark data-q="' + v + '">' + h + '</mark>' : /[bius]/.test(k) ? '<' + k + '>' + h + '</' + k + '>' : (t => '<' + t + '>' + h + '</' + t + '>')('f-' + { c: 'c', n: 'n', z: 's' }[k] + v);
    const runs = (L, d) => { if (d === IN.length) return L.map(a => a.br ? '<br>' : esc(a.c)).join(''); const k = IN[d]; let h = ''; for (let i = 0; i < L.length;) { const v = L[i].f[k] || ''; let j = i + 1; while (j < L.length && (L[j].f[k] || '') === v) j++; const x = runs(L.slice(i, j), d + 1); h += v ? wrap(k, v, x) : x; i = j; } return h; };
    if (!A.some(a => a.p.a || a.p.l || a.p.d || a.p.h)) return runs(A, 0);
    return linesOf(A).map(([s, e]) => { const p = A[s].p; return [p.h, p.d, p.a, p.l].filter(Boolean).reduceRight((h, v) => '<f-p' + v + '>' + h + '</f-p' + v + '>', runs(A.slice(s, e), 0)); }).join('');
  }
  /* vùng thật sự đổi: chưa bôi đen thì lấy chữ đang đứng, chạm chỗ trống thì lấy trọn chỗ trống */
  function span(A, s, e) {
    const w = i => A[i] && !A[i].br && /[\p{L}\p{N}'’-]/u.test(A[i].c); if (s === e) { while (w(s - 1)) s--; while (w(e)) e++; }
    gaps(A).forEach(([a, b]) => { if (a < e && b > s) { s = Math.min(s, a); e = Math.max(e, b); } }); return [s, e];
  }
  const lineAt = (A, s, e) => linesOf(A).filter(([a, b], i, L) => s === e ? s >= a && (s < b || i === L.length - 1) : a < e && b > s);
  function look(A, s, e) {
    const [x, y] = span(A, s, e), gp = gaps(A), L = A.slice(x, y).filter((a, i) => a.c.trim() && !gp.some(g => x + i >= g[0] && x + i < g[1])), same = k => { const v = L.length ? L[0].f[k] || '' : ''; return L.every(a => (a.f[k] || '') === v) ? v : null; }, ln = lineAt(A, s, e), p = ln.length ? A[ln[0][0]].p : {};
    return { any: L.length > 0, b: !!same('b'), i: !!same('i'), u: !!same('u'), s: !!same('s'), c: same('c'), n: same('n'), z: same('z'), a: p.a || '', l: p.l || '', d: +p.d || 0, h: p.h || '', line: ln.length > 0 };
  }
  /* k: b i u s (bật, tắt), c n (màu), z (+1, -1), a l (canh, danh sách; bấm lại thì bỏ), d (+1, -1), h (giãn dòng), clear */
  function change(A, s, e, k, v) {
    const st = look(A, s, e), [x, y] = span(A, s, e), B = A.map(a => ({ ...a })), each = f => { for (let i = x; i < y; i++) B[i].f = f({ ...B[i].f }); }, put = (o, n, z) => { if (z) o[n] = z; else delete o[n]; return o; }, lines = f => lineAt(A, s, e).forEach(([a, b]) => { const p = f({ ...A[a].p }); for (let i = a; i < b; i++) B[i].p = p; });
    if (/^[bius]$/.test(k)) { if (!st.any) return null; each(f => put(f, k, st[k] ? 0 : 1)); }
    else if (LINE[k]) { if (!st.any) return null; each(f => put(f, k, v)); }
    else if (k === 'z') { if (!st.any) return null; const L = A.slice(x, y).find(a => a.c.trim()), i = SIZES.findIndex(q => q[0] === (st.z == null ? L.f.z || '' : st.z)), to = SIZES[Math.max(0, Math.min(SIZES.length - 1, i + +v))][0]; each(f => put(f, 'z', to)); }
    else if (k === 'a' || k === 'l') lines(p => put(p, k, st[k] === v ? '' : v)); else if (k === 'h') lines(p => put(p, 'h', v)); else if (k === 'd') lines(p => put(p, 'd', String(Math.max(0, Math.min(4, st.d + +v)) || '')));
    else if (k === 'clear') { if (st.any) each(f => f.q ? { q: f.q } : {}); lines(() => ({})); } else return null;
    return B;
  }

  /* phím tắt theo Word (Bảo yêu cầu 28/12/2026): trả [k, v] cho change, không phải phím định dạng thì null. Cmd 1, 2, 5 trình duyệt giữ để đổi tab nên giãn dòng dùng Ctrl */
  const MAC = typeof navigator !== 'undefined' && /Mac|iP(?:ad|hone)/.test(navigator.platform || '');
  function keyOf(e) {
    if (e.altKey) return null; if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey) return ['d', e.shiftKey ? -1 : 1]; if (!e.metaKey && !e.ctrlKey) return null;
    const c = e.code, k = String(e.key).toLowerCase();
    if (c === 'Period' && e.shiftKey || c === 'BracketRight' && !e.shiftKey) return ['z', 1]; if (c === 'Comma' && e.shiftKey || c === 'BracketLeft' && !e.shiftKey) return ['z', -1];
    if (c === 'Space' && e.ctrlKey || c === 'Backslash') return ['clear']; if (MAC && !e.metaKey && !/^Digit/.test(c)) return null; /* Mac: Ctrl kèm chữ là phím di chuyển của máy */ if (e.shiftKey) return { x: ['s'], l: ['l', 'b'], m: ['d', -1] }[k] || null;
    if (e.ctrlKey && !e.metaKey && /^Digit[125]$/.test(c)) return ['h', { 1: '5', 5: '7', 2: '8' }[c[5]]];
    return { b: ['b'], i: ['i'], u: ['u'], l: ['a', 'l'], e: ['a', 'c'], r: ['a', 'r'], j: ['a', 'j'], m: ['d', 1] }[k] || null;
  }
  const KEYS = { s: 'Cmd Shift X', 'z-1': 'Cmd Shift <', z1: 'Cmd Shift >', al: 'Cmd L', ac: 'Cmd E', ar: 'Cmd R', aj: 'Cmd J', 'd-1': 'Shift Tab', d1: 'Tab', lb: 'Cmd Shift L', h5: 'Ctrl 1', h7: 'Ctrl 5', h8: 'Ctrl 2', clear: 'Ctrl Space' };

  /* ---- trong khung đề ---- */
  const at = (f, n, o) => { const r = document.createRange(); r.setStart(f, 0); r.setEnd(n, o); return read(r.cloneContents()).length; };
  const spot = (f, i) => { const w = document.createTreeWalker(f, 5); let n, last = [f, 0]; while ((n = w.nextNode())) { if (n.nodeType === 3) { if (i <= n.data.length) return [n, i]; i -= n.data.length; last = [n, n.data.length]; } else if (n.nodeName === 'BR') { const k = [...n.parentNode.childNodes].indexOf(n); if (!i) return [n.parentNode, k]; i--; last = [n.parentNode, k + 1]; } } return last; };
  function where() {
    const g = getSelection(); if (!g.rangeCount) return null; const r = g.getRangeAt(0), up = n => { const e = n.nodeType === 1 ? n : n.parentNode; return e && e.closest && e.closest('[data-ed],[data-fm]'); }, f = up(r.startContainer);
    if (!f || f !== up(r.endContainer)) return null; return { f, r };
  }
  /* 2: đoạn văn, đủ kiểu đoạn; 1: tiêu đề, lời dẫn, chỉ canh; 0: câu hỏi, đáp án, chỉ kiểu chữ */
  const blockOf = f => f.dataset.fm ? f.closest('.sd-p:not(.sd-lt)') ? 2 : +f.dataset.fm : f.closest('#passage h2,.gh,.gl') ? 1 : f.closest('#passage .para,#task') && !f.closest('table') ? 2 : 0;
  function state() { const z = where(); if (!z) return null; const s = at(z.f, z.r.startContainer, z.r.startOffset), e = z.r.collapsed ? s : at(z.f, z.r.endContainer, z.r.endOffset); return { ...look(read(z.f), s, e), blk: blockOf(z.f) }; }
  function act(k, v) {
    const z = where(); if (!z) return false; const f = z.f, blk = blockOf(f); if (/^[ldh]$/.test(k) && blk < 2 || k === 'a' && !blk) return false;
    const s = at(f, z.r.startContainer, z.r.startOffset), e = z.r.collapsed ? s : at(f, z.r.endContainer, z.r.endOffset), B = change(read(f), s, e, k, v); if (!B) return false;
    const bl = !!(f._ed && f._ed.k === 'para'), h = write(B); f.innerHTML = bl ? h.replace(/\((\d+)\) ______/g, '<span class="bl" data-b="$1">$&</span>') : h;
    const r = document.createRange(), a = spot(f, s), b = spot(f, e); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); f.focus({ preventScroll: true }); const g = getSelection(); g.removeAllRanges(); g.addRange(r);
    f.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'formatSet' })); return true;
  }

  /* phím tắt cho mọi ô chữ có data-fm (0, 1, 2 như blockOf) nằm trong root: Khung soạn, trang Lý thuyết */
  function keys(root) {
    root.addEventListener('keydown', e => {
      const f = e.target.closest && e.target.closest('[data-fm]'); if (!f || e.isComposing) return; if (e.key === 'Escape') { f.blur(); return; }
      const k = keyOf(e); if (!k || e.key === 'Tab' && blockOf(f) < 2) return; e.preventDefault(); e.stopPropagation(); act(k[0], k[1]);
    });
  }

  /* ---- thanh công cụ ở màn hình soạn: send(k, v); dd: ô xổ của exam-preview.js ---- */
  function bar(send, dd) {
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, node = mk('div', 'sd-ui sd-wb'), all = []; node.setAttribute('role', 'toolbar'); node.setAttribute('aria-label', 'Định dạng chữ');
    node.addEventListener('mousedown', e => e.preventDefault()); /* giữ vùng đang bôi đen trong đề */
    const b1 = (t, lab, k, v, on, need) => { const b = mk('button', '', t); b.type = 'button'; b.dataset.f = k + (v == null ? '' : v); { const y = KEYS[b.dataset.f]; if (lab || y) b.title = (lab || t || 'Phím tắt') + (y ? ' (' + y + ')' : ''); if (lab) b.setAttribute('aria-label', lab); } b.onclick = () => send(k, v); all.push([b, on, need]); return b; };
    const set = (name, ...L) => { const g = mk('div', 'kho-sub'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); g.append(...L); return g; }, any = s => s.any, para = s => s.blk === 2 && s.line, line = s => s.blk > 0 && s.line;
    const abc = set('Kiểu chữ', ...[['b', 'B', 'Đậm (Cmd B)'], ['i', 'I', 'Nghiêng (Cmd I)'], ['u', 'U', 'Gạch chân (Cmd U)'], ['s', 'S', 'Gạch ngang']].map(([k, t, l]) => { const b = b1('', l, k, null, s => s[k], any); b.append(mk(k, '', t)); return b; })); abc.classList.add('sd-abc');
    const pick = (name, k, L, need = any) => { const g = set(name, ...L.map(([v, t, c]) => { const b = b1('', '', k, v, s => s[k] === v, need); if (L[0].length < 3 || L === LINES) { b.textContent = t; return b; } const i = mk('i', 'sd-sw'); if (c) i.style.background = c; else i.classList.add('no'); b.append(i, t); return b; })), d = dd(name, g); all.push([d.firstChild, null, need]); return d; };
    const size = mk('div', 'sd-st2'), out = mk('output', '', '100%'); size.setAttribute('role', 'group'); size.setAttribute('aria-label', 'Cỡ chữ chỗ đang chọn'); size.append(b1('−', 'Chữ nhỏ lại', 'z', -1, null, s => s.any && s.z !== '1'), out, b1('+', 'Chữ to lên', 'z', 1, null, s => s.any && s.z !== '5')); size.querySelectorAll('button').forEach(b => b.classList.add('btn-soft'));
    const al = set('Canh đoạn', ...[['l', 'Trái'], ['c', 'Giữa'], ['r', 'Phải'], ['j', 'Đều']].map(([v, t]) => b1(t, 'Canh ' + t.toLowerCase(), 'a', v, s => s.a === v, line)));
    const ind = mk('div', 'sd-st2'); ind.setAttribute('role', 'group'); ind.setAttribute('aria-label', 'Thụt lề'); ind.append(b1('−', 'Bớt thụt lề', 'd', -1, null, s => para(s) && s.d > 0), mk('output', '', 'Thụt'), b1('+', 'Thụt lề', 'd', 1, null, s => para(s) && s.d < 4)); ind.querySelectorAll('button').forEach(b => b.classList.add('btn-soft'));
    const clr = b1('Xóa định dạng', '', 'clear', null, null, s => s.any || s.line); clr.className = 'btn-soft sd-mini';
    node.append(abc, pick('Màu', 'c', COLORS), pick('Nền', 'n', FILLS), size, al, pick('Giãn dòng', 'h', LINES, para), pick('Bullet', 'l', [['', 'Không'], ['b', '•  Chấm'], ['n', '1.  Số'], ['a', 'a.  Chữ'], ['u', 'A.  Chữ hoa'], ['i', 'i.  La Mã']], para), ind, clr);
    const show = s => { all.forEach(([b, on, need]) => { b.disabled = !s || !need(s); if (on) b.setAttribute('aria-pressed', !!(s && on(s))); }); out.textContent = !s ? '100%' : s.z == null ? 'Lẫn' : sizeOf(s.z) + '%'; node.title = s ? '' : 'Bấm vào chữ trong đề rồi chọn'; }; show(null);
    return { node, show };
  }
  root.GBExamFmt = { read, write, look, change, state, act, keyOf, keys, bar, sizeOf, COLORS, FILLS, LINES };
})(typeof window === 'undefined' ? globalThis : window);
