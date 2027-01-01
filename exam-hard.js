/* Từ khó trong bài đọc cho chế độ Lý thuyết (Bảo duyệt 01/01/2027). GBExamHard, exam-editor.js gọi; AI chạy ở hàm vocab-hard trên Supabase.
   Nháp mới tạo từ file có S.hard = 1 là chờ quét; quét xong (kể cả lỗi) thì bỏ. Mục AI tạo có ai: 1 trong P.ly, bấm Đã xem thì bỏ.
   auto(S): các phần tự quét [{ i, t, skip }]; one(S, i): phần đang mở, không có bài đọc thì cả đề; ask(client, program, L) → [{ i, t, r: [hàng từ] }]; put(S, L) gắn vào đúng phần, trả số từ.
   Thử: node --test tools/exam-hard.test.mjs. Sửa thì tăng ?v= ở SOAN trong library.js. */
(function (root) {
  'use strict';
  const MAX = 15, MIN = 60, NAME = 'Từ khó', list = x => Array.isArray(x) ? x : [], low = s => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const text = h => String(h || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const off = S => !S || /^(?:ie|ly)$/.test(S.format), words = t => (t.match(/[A-Za-z][A-Za-z'\u2019-]*/g) || []).length;
  /* mức dễ nhất được lấy, theo chương trình */
  const level = p => { const g = +(/^GS(\d+)/.exec(p || '') || [])[1]; return g ? g <= 8 ? 'A2' : g <= 11 ? 'B1' : 'B2' : /^(?:TN|DGNL)$/.test(p) ? 'B2' : 'B1'; };
  const passage = P => [P.title, ...list(P.paras).map(p => p.h)].map(text).map(t => t.trim()).filter(Boolean).join('\n');
  const reads = P => /^(?:read|cloze)$/.test(P.mode) && words(passage(P)) >= MIN;
  const vocs = S => S.parts.flatMap(P => list(P.ly)).filter(s => s.k === 'voc' && list(s.r).some(x => x.w.trim())), have = S => vocs(S).flatMap(s => s.r.map(x => low(x.w))).filter(Boolean);
  /* từ đang được hỏi nghĩa ở câu hỏi: cho vào Lý thuyết là lộ đáp án */
  const asked = P => list(P.qs).flatMap(q => { const t = text(q.stem); if (!/\b(?:word|phrase|expression|idiom)\b|closest in meaning|opposite in meaning|synonym|antonym/i.test(t)) return []; return [...t.matchAll(/["\u201c]([^"\u201d]{2,50})["\u201d]|(?<!\w)['\u2018]([^'\u2019]{2,50})['\u2019](?!\w)/g)].map(m => m[1] || m[2]).concat([...String(q.stem).matchAll(/<(b|u|i)>(.*?)<\/\1>/g)].map(m => text(m[2]))).map(low).filter(w => w && w.length <= 50); });
  const job = (S, i, t) => ({ i, t, skip: [...new Set([...have(S), ...asked(S.parts[i])])] });
  const auto = S => off(S) || vocs(S).length ? [] : S.parts.map((P, i) => reads(P) ? job(S, i, passage(P)) : null).filter(Boolean);
  const whole = S => S.parts.flatMap(P => [passage(P), ...P.qs.flatMap(q => [text(q.stem), ...list(q.opts).map(text)])]).filter(t => t.trim()).join('\n');
  function one(S, i) {
    if (off(S) || !S.parts[i]) return []; if (reads(S.parts[i])) return [job(S, i, passage(S.parts[i]))];
    const t = whole(S); return words(t) ? [{ ...job(S, i, t), all: true, skip: [...new Set([...have(S), ...S.parts.flatMap(asked)])] }] : [];
  }
  /* ví dụ là chính câu trong bài có từ đó; câu còn chỗ trống thì để trống ô ví dụ */
  const ABBR = /(?:^|\s|\()(?:Dr|Mr|Mrs|Ms|Prof|St|vs|etc|e\.g|i\.e|No|[A-Z])\.$/;
  function sentence(t, f) {
    const k = low(f), L = t.split(/\n+/).flatMap(p => p.match(/(?:[^.!?]|[.!?](?![\s"'\u201d\u2019)]|$))+(?:[.!?]+["'\u201d\u2019)]*)?/g) || []).map(s => s.replace(/\s+/g, ' ').trim()).reduce((o, s) => { if (o.length && ABBR.test(o[o.length - 1])) o[o.length - 1] += ' ' + s; else o.push(s); return o; }, []), s = L.find(x => low(x).includes(k) && !/_{2,}|\(\d+\)|\.{4,}|\u2026{2,}/.test(x));
    return s && s.length <= 320 && words(s) > words(f) + 1 ? s : '';
  }
  async function ask(client, program, L) {
    const out = []; for (let n = 0; n < L.length; n += 3) {
      const G = L.slice(n, n + 3), done = out.flatMap(z => z.r.map(x => low(x.w))), r = await client.functions.invoke('vocab-hard', { body: { level: level(program), max: MAX, texts: G.map(z => ({ t: z.t.slice(0, 12000), skip: [...z.skip, ...done].slice(-200) })) } });
      if (r.error || !r.data || !Array.isArray(r.data.items)) { let code = ''; try { code = (await r.error.context.json()).error; } catch (e) { /* mất mạng */ } if (out.length) break; throw new Error('hard_' + (code || 'net')); }
      G.forEach((z, k) => out.push({ i: z.i, t: z.t, all: z.all, label: z.label, r: list(r.data.items[k]).map(x => ({ w: String(x.w || ''), p: String(x.p || ''), i: String(x.i || ''), m: String(x.m || ''), e: sentence(z.t, x.f) })).filter(x => x.w && x.m) }));
    }
    return out;
  }
  /* phần có thể đã đổi chỗ trong lúc chờ: tìm theo đúng bài đọc đó; bài đọc đã xóa hay thay thì bỏ kết quả. Mục AI cũ chưa xem thì nối thêm vào */
  function put(S, L) {
    let n = 0; L.forEach(z => {
      const P = z.all ? S.parts[z.i] : S.parts.find(x => passage(x) === z.t) || (S.parts[z.i] && reads(S.parts[z.i]) && near(passage(S.parts[z.i]), z.t) ? S.parts[z.i] : null); if (!P) return;
      const old = new Set(have(S)), r = z.r.filter(x => !old.has(low(x.w)) && old.add(low(x.w))); if (!r.length) return; n += r.length;
      P.ly = list(P.ly); const s = P.ly.find(x => x.k === 'voc' && x.ai); if (s) s.r = [...s.r.filter(x => x.w.trim()), ...r]; else P.ly.push({ k: 'voc', t: NAME, ai: 1, r, q: [] });
    }); return n;
  }
  /* vừa sửa vài chữ thì vẫn là bài đó */
  const near = (a, b) => { const A = new Set(low(a).split(' ')), B = low(b).split(' '); return B.filter(w => A.has(w)).length >= B.length * 0.8; };
  const SAY = { hard_no_key: 'Chưa có khóa AI trong Supabase nên chưa lấy được từ khó.', hard_busy: 'AI hết lượt, chưa lấy được từ khó. Lát nữa bấm Lấy từ khó ở Lý thuyết.' }, say = e => SAY[e && e.message] || 'Chưa lấy được từ khó. Bấm Lấy từ khó ở Lý thuyết để thử lại.';
  root.GBExamHard = { auto, one, ask, put, say, level, sentence, asked };
})(typeof window === 'undefined' ? globalThis : window);
