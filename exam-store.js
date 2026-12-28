/* Đọc ghi đề nháp (bảng exam_docs) cho Soạn đề trong Học liệu.
   save() ghi ngay một bản tạm trên máy rồi gửi lên sau khi ngừng gõ 1,2 giây; mất mạng thì tự thử lại.
   Mỗi lần lưu tăng rev; máy khác đã lưu trước thì báo 'conflict' và ngừng gửi cho tới khi chọn takeTheirs hoặc keepMine.
   Thử: node --test tools/exam-store.test.mjs */
(function (root) {
  'use strict';
  const T = 'exam_docs', WAIT = 1200, COLS = 'id,program,group_label,group_order,part,format,published_at,updated_at';
  /* jsonb của Supabase xếp lại thứ tự khóa nên so theo khóa đã sắp */
  const flat = x => Array.isArray(x) ? '[' + x.map(flat).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + flat(x[k])).join() + '}' : JSON.stringify(x);
  function create(client, storage) {
    const S = new Map(), subs = [], keyOf = id => 'gb_exam:' + id;
    const tell = s => subs.forEach(f => f(s));
    const put = e => { try { storage.setItem(keyOf(e.id), JSON.stringify({ rev: e.rev, doc: e.doc, at: Date.now() })); } catch (x) { /* máy đầy hoặc chặn: vẫn còn bản trên server */ } };
    const peek = id => { try { return JSON.parse(storage.getItem(keyOf(id))); } catch (x) { return null; } };
    const drop = id => { try { storage.removeItem(keyOf(id)); } catch (x) { /* như trên */ } };
    const ask = async q => { let r; try { r = await q; } catch (e) { r = { error: e }; } if (r.error) throw r.error; return r.data; };
    const fetchRow = async id => { const r = await ask(client.from(T).select('*').eq('id', id).maybeSingle()); if (!r) throw new Error('not_found'); return r; };
    const plan = (e, ms) => { clearTimeout(e.timer); e.timer = setTimeout(() => send(e), ms); };

    function send(e) {
      clearTimeout(e.timer); e.timer = null;
      if (e.busy) return e.busy;
      if (!e.dirty || e.clash || e.gone) return Promise.resolve();
      const doc = e.doc, body = JSON.stringify(doc);
      e.dirty = false; tell('saving');
      e.busy = (async () => {
        try {
          let rev = e.rev + 1;
          const hit = await ask(client.from(T).update({ draft: JSON.parse(body), rev }).eq('id', e.id).eq('rev', e.rev).select('id'));
          if (!hit.length) {
            const now = await fetchRow(e.id);
            /* lần lưu trước đã tới nơi nhưng mất câu trả lời: chính là bản này */
            if (flat(now.draft) !== flat(JSON.parse(body))) { e.dirty = true; e.clash = true; tell('conflict'); return; }
            rev = now.rev;
          }
          e.rev = rev; e.fail = 0;
          if (e.dirty) put(e); else { drop(e.id); tell('saved'); }
        } catch (x) {
          if (e.gone) return;
          if (x.message === 'not_found') { e.gone = true; tell('gone'); return; }
          e.dirty = true; e.fail = (e.fail || 0) + 1; tell('offline'); plan(e, Math.min(30000, 2000 * 2 ** e.fail));
        }
      })().finally(() => { e.busy = null; if (e.dirty && !e.timer && !e.clash && !e.gone) plan(e, WAIT); });
      return e.busy;
    }
    return {
      onState(f) { subs.push(f); },
      list: () => ask(client.from(T).select(COLS).order('group_order')),
      async open(id) {
        const old = S.get(id); if (old) { clearTimeout(old.timer); if (old.busy) await old.busy; clearTimeout(old.timer); old.gone = true; } /* phần chưa gửi còn trong bản tạm */
        const row = await fetchRow(id), t = peek(id), e = { id, rev: row.rev, doc: row.draft, dirty: false };
        S.set(id, e);
        if (t && t.doc && flat(t.doc) !== flat(row.draft)) {
          e.doc = t.doc; e.dirty = true; e.rev = t.rev;
          if (t.rev !== row.rev) { e.clash = true; tell('conflict'); } else plan(e, WAIT);
          return { row, doc: t.doc, local: true };
        }
        drop(id); return { row, doc: row.draft, local: false };
      },
      async add(o) {
        try { const r = await ask(client.from(T).insert({ program: o.program, group_label: o.group_label, group_order: o.group_order, part: o.part || '', format: o.format, draft: o.doc }).select('id,rev').single()); S.set(r.id, { id: r.id, rev: r.rev, doc: o.doc, dirty: false }); return { id: r.id, rev: r.rev }; }
        catch (x) { if (x.code === '23505') throw new Error('slot_taken'); throw x; }
      },
      /* đổi chỗ của nháp trong kho; nội dung và rev giữ nguyên; format chỉ gửi khi đổi kiểu (IELTS: kỹ năng qua lại Luyện tập) */
      async move(id, o) {
        try { const r = await ask(client.from(T).update({ program: o.program, group_label: o.group_label, group_order: o.group_order, part: o.part || '', ...(o.format ? { format: o.format } : {}) }).eq('id', id).select('id')); if (!r.length) throw new Error('not_found'); }
        catch (x) { if (x.code === '23505') throw new Error('slot_taken'); throw x; }
      },
      save(id, doc) { const e = S.get(id); if (!e || e.gone) return; e.doc = JSON.parse(JSON.stringify(doc)); e.dirty = true; put(e); if (e.clash) return; if (!e.fail) { tell('saving'); plan(e, WAIT); } else if (!e.timer && !e.busy) plan(e, WAIT); },
      rev: id => (S.get(id) || {}).rev, clean: id => { const e = S.get(id); return !!e && !e.dirty && !e.busy && !e.clash && !e.gone; },
      async flush() { for (const e of S.values()) { if (e.busy) await e.busy; await send(e); } },
      async takeTheirs(id) { const row = await fetchRow(id); clearTimeout((S.get(id) || {}).timer); S.set(id, { id, rev: row.rev, doc: row.draft, dirty: false }); drop(id); tell('saved'); return row.draft; },
      async keepMine(id) { const e = S.get(id), row = await fetchRow(id); e.rev = row.rev; e.clash = false; e.dirty = true; put(e); await send(e); },
      async remove(id) { const e = S.get(id); if (e) { clearTimeout(e.timer); if (e.busy) await e.busy; } await ask(client.from(T).delete().eq('id', id).is('published_at', null)); if (e) { clearTimeout(e.timer); e.gone = true; } S.delete(id); drop(id); }
    };
  }
  root.GBExamStore = { create };
})(typeof window === 'undefined' ? globalThis : window);
