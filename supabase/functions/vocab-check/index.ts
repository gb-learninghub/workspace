import { createClient } from 'npm:@supabase/supabase-js@2';

// Nút "Check" ở Từ điển chung (giáo viên): điền các ô còn trống của vocab_bank.
// Chỉ quét từ chưa có nghĩa đã duyệt hoặc có học viên tự ghi nghĩa. Chỉ điền ô đang trống, không ghi đè. meaning_status giữ nguyên ('empty') cho đến khi giáo viên duyệt.
// Khoá AI (Google Gemini) nằm ở secret GEMINI_API_KEY của Supabase (Edge Functions → Secrets), không nằm trong code.
// Đổi model bằng secret VOCAB_CHECK_MODEL, không cần sửa code.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

// Khoá miễn phí hiện chỉ có hạn mức (20 yêu cầu/ngày, 5/phút mỗi model) ở gemini-3.8-flash và gemini-4-hydrogen; model khác là 0.
const PREF = ['gemini-4-hydrogen', 'gemini-3.8-flash'];
let MODEL = Deno.env.get('VOCAB_CHECK_MODEL') || PREF[0];
const FIXED = !!Deno.env.get('VOCAB_CHECK_MODEL');
let CANDS: string[] = PREF.slice(); // chỉ dùng 2 model có hạn mức; model khác là 0 hoặc không phải model viết chữ
const BAD = new Set<string>();
// Nhà cung cấp khác (cùng kiểu API của OpenAI), thử trước Gemini theo thứ tự: OpenAI (trả tiền, chất lượng tốt) rồi Groq (miễn phí, nhanh).
// Bật bằng secret GROQ_API_KEY / OPENAI_API_KEY. Đổi model bằng secret GROQ_MODEL / OPENAI_MODEL.
const PROVIDERS = [
  { name: 'openai', key: Deno.env.get('OPENAI_API_KEY'), url: 'https://api.openai.com/v1', model: Deno.env.get('OPENAI_MODEL') || 'gpt-5.4-mini' },
  { name: 'groq', key: Deno.env.get('GROQ_API_KEY'), url: 'https://api.groq.com/openai/v1', model: Deno.env.get('GROQ_MODEL') || 'llama-3.3-70b-versatile' },
].filter((x) => !!x.key);
function parseAI(txt: string): Record<number, any> {
  const a = txt.indexOf('['), b = txt.lastIndexOf(']');
  if (a < 0 || b < a) throw new Error('ai_bad_output');
  const arr = JSON.parse(txt.slice(a, b + 1));
  const out: Record<number, any> = {};
  for (const o of arr) if (o && typeof o.id === 'number') out[o.id] = o;
  return out;
}
async function viaProvider(pv: (typeof PROVIDERS)[number], system: string, items: unknown): Promise<Record<number, any>> {
  const body = (model: string) => JSON.stringify({ model, ...(pv.name === 'groq' ? { temperature: 0 } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(items) }] });
  const go = (model: string) => fetch(pv.url + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + pv.key, 'content-type': 'application/json' }, body: body(model), signal: AbortSignal.timeout(pv.name === 'openai' ? 60000 : 25000) });
  let r = await go(pv.model);
  let ids: string[] = [];
  if ((r.status === 404 || r.status === 400 || r.status === 429) && pv.name === 'groq') {
    // tên model có thể không có trên tài khoản: hỏi danh sách, thử lần lượt các model chat, ưu tiên loại lớn
    const lr = await fetch(pv.url + '/models', { headers: { Authorization: 'Bearer ' + pv.key } });
    if (lr.ok) {
      ids = ((await lr.json()).data || []).map((m: any) => String(m.id)).filter((id: string) => !/guard|whisper|tts|prompt|embed|safeguard|transcribe|orpheus/i.test(id));
      const score = (id: string) => (/120b|70b|versatile|large|maverick|scout|qwen|gpt-oss|kimi|llama/i.test(id) ? 0 : 1);
      const order = ids.filter((id) => id !== pv.model).sort((x, y) => score(x) - score(y));
      for (const id of order.slice(0, 4)) {
        const rr = await go(id);
        if (rr.ok || (rr.status !== 404 && rr.status !== 400 && rr.status !== 429)) { pv.model = id; r = rr; break; }
      }
    }
  }
  if (!r.ok) throw new Error(pv.name + ' ' + r.status + (ids.length ? ' [models: ' + ids.slice(0, 12).join(', ') + ']' : '') + ' ' + (await r.text()).slice(0, 80));
  const j = await r.json();
  return parseAI(String(j.choices?.[0]?.message?.content ?? ''));
}
async function loadCands(_key: string) { /* danh sách cố định ở trên */ }
const POS_OK = ['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'interj', 'det', 'n.phr', 'v.phr', 'phrase', 'idiom'];
const POS_MAP: Record<string, string> = {
  noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', conjunction: 'conj', pronoun: 'pron',
  interjection: 'interj', exclamation: 'interj', determiner: 'det', 'noun phrase': 'n.phr', 'verb phrase': 'v.phr',
  'phrasal verb': 'v.phr', 'adjective phrase': 'phrase', 'linking phrase': 'phrase',
};
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
// Từ nhập nhằng (vừa có thể là tính từ vừa là dạng chia của động từ...): không điền, để giáo viên duyệt.
const AMB = ['left', 'found', 'saw', 'bound', 'ground', 'established', 'committed', 'estimated', 'manufacturing'];
const isAmbiguous = (r: Row) => {
  const k = r.word.trim().toLowerCase();
  if (/\s/.test(k)) return false;
  if (AMB.includes(k)) return true;
  return blank(r.pos) && k.length > 5 && /(ed|ing)$/.test(k);
};
// Lọc Word form do AI viết: bỏ dòng lặp lại chính từ đó cùng loại từ, dạng "đang ..." của động từ (-ing/-ed tách riêng), dạng hiếm; tối đa 4 dòng.
const RARE_FORM = /^(automaton|intuit|absolutism|holism|lessor|lessee)$/i;
function cleanForms(raw: unknown, word: string, pos: string): string {
  const w = word.trim().toLowerCase();
  const out: string[] = [];
  for (const line of String(raw ?? '').split(/\r?\n/)) {
    const l = clip(line, 90); if (!l) continue;
    const head = l.split(/\s+/)[0].toLowerCase();
    if (head === w && (!pos || l.toLowerCase().includes('(' + pos.toLowerCase() + ')'))) continue;
    if (/\(v\)\s*-\s*đang\s/i.test(l)) continue;
    if (/\(v\)/i.test(l) && /(ing|ed)$/.test(head)) continue;
    if (RARE_FORM.test(head)) continue;
    out.push(l);
  }
  return out.slice(0, 4).join('\n').slice(0, 400);
}
const FIELDS = ['meaning_vi', 'pos', 'ipa', 'definition_en', 'example', 'level'] as const;

const blank = (v: unknown) => v == null || String(v).trim() === '';
const posNorm = (p: string) => { const k = p.trim().toLowerCase(); return POS_MAP[k] || k; };
const clip = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

type Row = {
  id: number; word: string; pos: string; kind: string; ipa: string | null; meaning_vi: string | null;
  definition_en: string | null; example: string | null; level: string | null; note: string | null; word_forms: string | null;
};

function missing(r: Row): string[] {
  const m: string[] = [];
  if (blank(r.meaning_vi)) m.push('meaning_vi');
  if (blank(r.pos)) m.push('pos');
  if (blank(r.ipa)) m.push('ipa');
  if (blank(r.definition_en)) m.push('definition_en');
  if (blank(r.example)) m.push('example');
  if (blank(r.level)) m.push('level');
  if (blank(r.word_forms)) m.push('word_forms');
  return m;
}

async function askAI(rows: Row[], key: string): Promise<Record<number, any>> {
  const items = rows.map((r) => ({ id: r.id, word: r.word, kind: r.kind, pos: r.pos || null, need: missing(r) }));
  const system =
    'You fill an English vocabulary bank for Vietnamese learners of English (IELTS/TOEIC, levels A2-C1). ' +
    'Reply with a JSON array only, no prose. One object per input item, same id. ' +
    'Either {"id":N,"ok":true,"pos":"..","ipa":"/../","meaning_vi":"..","definition_en":"..","example":"..","level":"B1","word_forms":"thriving (adj) - thịnh vượng\\nthrivingly (adv) - một cách thịnh vượng"} ' +
    'or {"id":N,"ok":false,"reason":".."} where reason is a short Vietnamese phrase (under 80 characters). ' +
    'Rules: (1) Use the headword exactly as given; IPA must be of that exact headword in British English, wrapped in slashes. ' +
    '(2) pos is one of: n, v, adj, adv, prep, conj, pron, interj, det, n.phr, v.phr, phrase, idiom. If pos is given, keep it and describe that sense only. ' +
    '(3) meaning_vi: natural, concise Vietnamese (3 to 12 words) for the given pos. definition_en: one simple English sentence under 140 characters. ' +
    'example: one natural sentence under 120 characters that contains the headword. level: CEFR A1 to C2. ' +
    '(4) Return ok:false and do NOT guess when: the headword is an inflected form (verb -ed/-ing/past/participle, or a plural noun) that is not clearly a standalone adjective or noun; ' +
    'pos is not given and the word has several common parts of speech with different meanings; the spelling looks wrong; or you are not sure. ' +
    '(5) word_forms: only when "word_forms" is in need. One related word-family form per line, format "word (pos) - short Vietnamese meaning" (pos is n, v, adj or adv), at most 5 lines and under 350 characters in total. Only common real forms of the same root; never invent rare forms; never repeat the headword itself; if none are common use an empty string. ' +
    '(6) Always include every field in "need" when ok is true.';
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(items) }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  });
  const errs: string[] = [];
  for (const pv of PROVIDERS) {
    try { const out = await viaProvider(pv, system, items); MODEL = pv.name + ':' + pv.model; return out; }
    catch (e) { errs.push(String((e as Error).message || e)); }
  }
  // mỗi lời gọi tối đa 30 giây (Supabase cắt cả hàm ở khoảng 150 giây); quá hạn coi như lỗi và đổi model
  const t0 = Date.now();
  const call = async (): Promise<Response> => {
    try {
      return await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
        method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: payload, signal: AbortSignal.timeout(30000),
      });
    } catch (_e) { return new Response('timeout', { status: 504 }); }
  };
  let r = await call();
  // 503 = model đang quá tải tạm thời: chờ rồi thử lại cùng model trước
  for (let i = 0; i < 1 && r.status === 503 && Date.now() - t0 < 60000; i++) { await new Promise((ok) => setTimeout(ok, 3000)); r = await call(); }
  for (let i = 0; i < 6 && [404, 429, 503, 504].includes(r.status) && !FIXED && Date.now() - t0 < 85000; i++) {
    await loadCands(key);
    const bad = MODEL; BAD.add(bad);
    const next = CANDS.find((n) => !BAD.has(n));
    if (!next) break;
    MODEL = next; r = await call();
  }
  if (!r.ok) throw new Error(errs.join(' | ') + (errs.length ? ' | ' : '') + 'ai_failed ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  const txt: string = ((j.candidates || [])[0]?.content?.parts || []).map((c: any) => c.text || '').join('');
  return parseAI(txt);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    // chỉ giáo viên: kiểm bằng is_teacher() với JWT của người gọi
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: ok } = await asUser.rpc('is_teacher');
    if (ok !== true) return json({ error: 'forbidden' }, 403);

    const key = Deno.env.get('GEMINI_API_KEY') || '';
    if (!key && !PROVIDERS.length) return json({ error: 'no_key' }, 500);

    const body = await req.json().catch(() => ({}));
    const after = Number(body.after_id) || 0;
    const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 20);

    const sb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    // chỉ quét từ chưa có nghĩa đã duyệt, hoặc có học viên tự ghi nghĩa
    const { data: own } = await sb.from('vocab_student').select('bank_id').not('own_meaning', 'is', null).limit(20000);
    const ownIds = Array.from(new Set((own || []).map((x: any) => x.bank_id)));
    const scope = 'meaning_status.neq.approved' + (ownIds.length ? ',id.in.(' + ownIds.join(',') + ')' : '');
    const { data: rows, error } = await sb.from('vocab_bank')
      .select('id,word,pos,kind,ipa,meaning_vi,definition_en,example,level,note,word_forms')
      .or(scope)
      .or('meaning_vi.is.null,meaning_vi.eq.,pos.eq.,ipa.is.null,ipa.eq.,definition_en.is.null,definition_en.eq.,example.is.null,example.eq.,level.is.null,word_forms.is.null,word_forms.eq.')
      .gt('id', after).order('id').limit(limit);
    if (error) return json({ error: 'db_failed', detail: error.message }, 500);
    const list = (rows || []) as Row[];
    const next_after = list.length === limit ? list[list.length - 1].id : null;

    const filled: any[] = [], review: any[] = [];
    const toAsk: Row[] = [];
    for (const r of list) {
      // dòng đã bị gắn cờ khi học sinh thêm từ nhập nhằng: không điền, chuyển cho giáo viên duyệt
      if (/^\s*\[cần duyệt\]/.test(r.note || '')) review.push({ id: r.id, word: r.word, reason: String(r.note).replace(/^\s*\[cần duyệt\]\s*/, '') || 'đã gắn cờ cần duyệt' });
      else if (isAmbiguous(r)) review.push({ id: r.id, word: r.word, reason: 'nhập nhằng (động từ chia hay tính từ), cần giáo viên chọn loại từ' });
      else toAsk.push(r);
    }

    const ans: Record<number, any> = {};
    const chunks: Row[][] = [];
    for (let i = 0; i < toAsk.length; i += 20) chunks.push(toAsk.slice(i, i + 20));
    const res = await Promise.all(chunks.map((c) => askAI(c, key).catch((e) => ({ __err: String(e.message || e) }) as any)));
    let aiErr = '';
    res.forEach((o) => { if (o.__err) aiErr = o.__err; else Object.assign(ans, o); });

    for (const r of toAsk) {
      const a = ans[r.id];
      // từ chỉ thiếu ô Word form mà AI không có gì để ghi: bỏ qua im lặng, không đưa vào danh sách cần duyệt
      const nd = missing(r), onlyWf = nd.length === 1 && nd[0] === 'word_forms';
      if (onlyWf && (!a || a.ok !== true || !String(a.word_forms ?? '').trim())) continue;
      if (!a) { review.push({ id: r.id, word: r.word, reason: aiErr ? 'AI lỗi (' + MODEL + '): ' + aiErr.slice(0, 420) : 'AI không trả kết quả' }); continue; }
      if (a.ok !== true) { review.push({ id: r.id, word: r.word, reason: clip(a.reason, 120) || 'nhập nhằng' }); continue; }
      // chỉ điền ô đang trống
      const patch: Record<string, string> = {};
      const need = missing(r);
      if (need.includes('pos')) { const p = posNorm(clip(a.pos, 30)); if (POS_OK.includes(p)) patch.pos = p; }
      if (need.includes('ipa')) { const v = clip(a.ipa, 80); if (/^\/.+\/$/.test(v)) patch.ipa = v; }
      if (need.includes('meaning_vi')) { const v = clip(a.meaning_vi, 300); if (v) patch.meaning_vi = v; }
      if (need.includes('definition_en')) { const v = clip(a.definition_en, 400); if (v) patch.definition_en = v; }
      if (need.includes('example')) { const v = clip(a.example, 400); if (v) patch.example = v; }
      if (need.includes('word_forms')) { const v = cleanForms(a.word_forms, r.word, r.pos || patch.pos || ''); if (v) patch.word_forms = v; }
      if (need.includes('level')) { const v = clip(a.level, 2).toUpperCase(); if (LEVELS.includes(v)) patch.level = v; }
      if (!Object.keys(patch).length) { review.push({ id: r.id, word: r.word, reason: 'AI không điền được ô nào' }); continue; }
      const { error: ue } = await sb.from('vocab_bank').update(patch).eq('id', r.id);
      if (ue) {
        // trùng (word, pos) khi điền loại từ: bỏ loại từ, điền các ô còn lại
        const { pos: _p, ...rest } = patch;
        if (/23505|duplicate/.test(ue.message + (ue.code || '')) && Object.keys(rest).length) {
          const { error: e2 } = await sb.from('vocab_bank').update(rest).eq('id', r.id);
          if (!e2) { filled.push({ id: r.id, word: r.word, fields: Object.keys(rest) }); review.push({ id: r.id, word: r.word, reason: 'loại từ "' + patch.pos + '" trùng một dòng khác' }); continue; }
        }
        review.push({ id: r.id, word: r.word, reason: 'không ghi được: ' + clip(ue.message, 60) });
        continue;
      }
      // chuẩn hoá loại từ cũ của dòng vừa điền (verb → v, noun → n...), bỏ qua nếu trùng
      if (!patch.pos && r.pos) {
        const p = posNorm(r.pos);
        if (p !== r.pos && POS_OK.includes(p)) await sb.from('vocab_bank').update({ pos: p }).eq('id', r.id);
      }
      filled.push({ id: r.id, word: r.word, fields: Object.keys(patch) });
    }
    return json({ filled, review, scanned: list.length, next_after });
  } catch (e) {
    return json({ error: 'server_error', detail: String((e as Error).message || e).slice(0, 200) }, 500);
  }
});
