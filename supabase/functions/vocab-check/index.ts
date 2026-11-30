import { createClient } from 'npm:@supabase/supabase-js@2';

// Nút "Check" ở Từ điển chung (giáo viên): điền các ô còn trống của vocab_bank.
// Chỉ điền ô đang trống, không ghi đè. meaning_status giữ nguyên ('empty') cho đến khi giáo viên duyệt.
// Khoá AI (Google Gemini) nằm ở secret GEMINI_API_KEY của Supabase (Edge Functions → Secrets), không nằm trong code.
// Đổi model bằng secret VOCAB_CHECK_MODEL, không cần sửa code.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

let MODEL = Deno.env.get('VOCAB_CHECK_MODEL') || 'gemini-2.5-flash';
let modelChecked = !!Deno.env.get('VOCAB_CHECK_MODEL');
// Tên model Google có thể đổi: nếu model mặc định không còn, tự chọn một model "flash" mà khoá này dùng được.
async function pickModel(key: string) {
  if (modelChecked) return;
  modelChecked = true;
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
  if (!r.ok) return;
  const j = await r.json();
  const ok = (j.models || []).filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent') && /flash/.test(m.name) && !/lite|image|tts|live|audio|thinking|exp/.test(m.name));
  const names: string[] = ok.map((m: any) => String(m.name).replace(/^models\//, ''));
  if (names.includes(MODEL)) return;
  const stable = names.filter((n) => !/preview/.test(n)).sort().reverse();
  const pick = stable[0] || names.sort().reverse()[0];
  if (pick) MODEL = pick;
}
const POS_OK = ['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'interj', 'det', 'n.phr', 'v.phr', 'phrase', 'idiom'];
const POS_MAP: Record<string, string> = {
  noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', conjunction: 'conj', pronoun: 'pron',
  interjection: 'interj', exclamation: 'interj', determiner: 'det', 'noun phrase': 'n.phr', 'verb phrase': 'v.phr',
  'phrasal verb': 'v.phr', 'adjective phrase': 'phrase', 'linking phrase': 'phrase',
};
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const FIELDS = ['meaning_vi', 'pos', 'ipa', 'definition_en', 'example', 'level'] as const;

const blank = (v: unknown) => v == null || String(v).trim() === '';
const posNorm = (p: string) => { const k = p.trim().toLowerCase(); return POS_MAP[k] || k; };
const clip = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

type Row = {
  id: number; word: string; pos: string; kind: string; ipa: string | null; meaning_vi: string | null;
  definition_en: string | null; example: string | null; level: string | null; note: string | null;
};

function missing(r: Row): string[] {
  const m: string[] = [];
  if (blank(r.meaning_vi)) m.push('meaning_vi');
  if (blank(r.pos)) m.push('pos');
  if (blank(r.ipa)) m.push('ipa');
  if (blank(r.definition_en)) m.push('definition_en');
  if (blank(r.example)) m.push('example');
  if (blank(r.level)) m.push('level');
  return m;
}

async function askAI(rows: Row[], key: string): Promise<Record<number, any>> {
  const items = rows.map((r) => ({ id: r.id, word: r.word, kind: r.kind, pos: r.pos || null, need: missing(r) }));
  const system =
    'You fill an English vocabulary bank for Vietnamese learners of English (IELTS/TOEIC, levels A2-C1). ' +
    'Reply with a JSON array only, no prose. One object per input item, same id. ' +
    'Either {"id":N,"ok":true,"pos":"..","ipa":"/../","meaning_vi":"..","definition_en":"..","example":"..","level":"B1"} ' +
    'or {"id":N,"ok":false,"reason":".."} where reason is a short Vietnamese phrase (under 80 characters). ' +
    'Rules: (1) Use the headword exactly as given; IPA must be of that exact headword in British English, wrapped in slashes. ' +
    '(2) pos is one of: n, v, adj, adv, prep, conj, pron, interj, det, n.phr, v.phr, phrase, idiom. If pos is given, keep it and describe that sense only. ' +
    '(3) meaning_vi: natural, concise Vietnamese (3 to 12 words) for the given pos. definition_en: one simple English sentence under 140 characters. ' +
    'example: one natural sentence under 120 characters that contains the headword. level: CEFR A1 to C2. ' +
    '(4) Return ok:false and do NOT guess when: the headword is an inflected form (verb -ed/-ing/past/participle, or a plural noun) that is not clearly a standalone adjective or noun; ' +
    'pos is not given and the word has several common parts of speech with different meanings; the spelling looks wrong; or you are not sure. ' +
    '(5) Always include every field in "need" when ok is true.';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(items) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }),
  });
  if (!r.ok) throw new Error('ai_failed ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  const txt: string = ((j.candidates || [])[0]?.content?.parts || []).map((c: any) => c.text || '').join('');
  const a = txt.indexOf('['), b = txt.lastIndexOf(']');
  if (a < 0 || b < a) throw new Error('ai_bad_output');
  const arr = JSON.parse(txt.slice(a, b + 1));
  const out: Record<number, any> = {};
  for (const o of arr) if (o && typeof o.id === 'number') out[o.id] = o;
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    // chỉ giáo viên: kiểm bằng is_teacher() với JWT của người gọi
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: ok } = await asUser.rpc('is_teacher');
    if (ok !== true) return json({ error: 'forbidden' }, 403);

    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return json({ error: 'no_key' }, 500);

    await pickModel(key);
    const body = await req.json().catch(() => ({}));
    const after = Number(body.after_id) || 0;
    const limit = Math.min(Math.max(Number(body.limit) || 40, 1), 60);

    const sb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: rows, error } = await sb.from('vocab_bank')
      .select('id,word,pos,kind,ipa,meaning_vi,definition_en,example,level,note')
      .or('meaning_vi.is.null,meaning_vi.eq.,pos.eq.,ipa.is.null,ipa.eq.,definition_en.is.null,definition_en.eq.,example.is.null,example.eq.,level.is.null')
      .gt('id', after).order('id').limit(limit);
    if (error) return json({ error: 'db_failed', detail: error.message }, 500);
    const list = (rows || []) as Row[];
    const next_after = list.length === limit ? list[list.length - 1].id : null;

    const filled: any[] = [], review: any[] = [];
    const toAsk: Row[] = [];
    for (const r of list) {
      // dòng đã bị gắn cờ khi học sinh thêm từ nhập nhằng: không điền, chuyển cho giáo viên duyệt
      if (/^\s*\[cần duyệt\]/.test(r.note || '')) review.push({ id: r.id, word: r.word, reason: String(r.note).replace(/^\s*\[cần duyệt\]\s*/, '') || 'đã gắn cờ cần duyệt' });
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
      if (!a) { review.push({ id: r.id, word: r.word, reason: aiErr ? 'AI lỗi, chạy lại sau' : 'AI không trả kết quả' }); continue; }
      if (a.ok !== true) { review.push({ id: r.id, word: r.word, reason: clip(a.reason, 120) || 'nhập nhằng' }); continue; }
      // chỉ điền ô đang trống
      const patch: Record<string, string> = {};
      const need = missing(r);
      if (need.includes('pos')) { const p = posNorm(clip(a.pos, 30)); if (POS_OK.includes(p)) patch.pos = p; }
      if (need.includes('ipa')) { const v = clip(a.ipa, 80); if (/^\/.+\/$/.test(v)) patch.ipa = v; }
      if (need.includes('meaning_vi')) { const v = clip(a.meaning_vi, 300); if (v) patch.meaning_vi = v; }
      if (need.includes('definition_en')) { const v = clip(a.definition_en, 400); if (v) patch.definition_en = v; }
      if (need.includes('example')) { const v = clip(a.example, 400); if (v) patch.example = v; }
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
