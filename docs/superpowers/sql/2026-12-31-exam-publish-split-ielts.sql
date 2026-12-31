/* Tách phần cho IELTS (Bảo yêu cầu 31/12/2026), chạy sau 2026-12-31-exam-publish-split.sql. Không đổi bảng.
   IELTS mỗi passage, part, task là một phần nộp riêng nên live.use của từng bản có thêm p = mã các phần; bản nào chỉ giữ đúng các phần đó.
   Writing không có câu chấm máy; em đã nộp bài viết thì cũng khóa phần của bản đó. */
create or replace function public.exam_parts_of(p_parts jsonb, p_use jsonb) returns jsonb language sql immutable set search_path to 'public' as $f$
  select case when p_use is null then p_parts
    when p_use ? 'p' then (select jsonb_agg(e.v order by e.i) from jsonb_array_elements(p_parts) with ordinality e(v, i) where p_use -> 'p' @> (e.v -> 'id'))
    else (
    select jsonb_agg(e.v || jsonb_build_object('qids', (select coalesce(jsonb_agg(q.v order by q.i), '[]'::jsonb) from jsonb_array_elements_text(coalesce(e.v -> 'qids', '[]'::jsonb)) with ordinality q(v, i) where p_use -> 'q' @> to_jsonb(substr(q.v, 2)::int)))
      || case when e.v ? 'open' then jsonb_build_object('open', (select coalesce(jsonb_agg(o.v order by o.i), '[]'::jsonb) from jsonb_array_elements(e.v -> 'open') with ordinality o(v, i) where p_use -> 'q' @> to_jsonb((o.v ->> 'q')::int))) else '{}'::jsonb end order by e.i)
    from jsonb_array_elements(p_parts) with ordinality e(v, i)) end $f$;
revoke all on function public.exam_parts_of(jsonb, jsonb) from public, anon;

do $do$
declare f text := pg_get_functiondef('public.exam_publish'::regproc); k int;
  L text[][] := array[
    ['if p_live ? ''use'' and exists (', 'if pm is null or pp is null or p_live ? ''use'' and not wr and exists ('],
    ['if not first and exists (select 1 from submissions s where s.assignment_id in (m, p)) then', 'if not first and (exists (select 1 from submissions s where s.assignment_id in (m, p)) or exists (select 1 from writing_submissions s where s.assignment_id in (m, p))) then'],
    ['and exists (select 1 from submissions z where z.assignment_id = a.id) and', 'and (exists (select 1 from submissions z where z.assignment_id = a.id) or exists (select 1 from writing_submissions z where z.assignment_id = a.id)) and']];
begin
  if position('pm is null or pp is null' in f) > 0 then return; end if;
  for k in 1 .. array_length(L, 1) loop
    if (length(f) - length(replace(f, L[k][1], ''))) / length(L[k][1]) <> 1 then raise exception 'exam_publish da doi, cho %', k; end if;
    f := replace(f, L[k][1], L[k][2]);
  end loop;
  execute f;
end $do$;
