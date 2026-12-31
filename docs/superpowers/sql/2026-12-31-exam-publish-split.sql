/* Tách phần theo từng bản lúc đăng (Bảo yêu cầu 31/12/2026). Không đổi bảng, chỉ sửa hàm exam_publish.
   p_live -> 'use' -> 'mock' | 'practice' -> 'q' là số các câu của bản đó; không có 'use' thì hai bản đủ mọi câu như cũ.
   Mock, Practice mỗi bản nhận parts, questions của riêng mình nên tổng câu, điểm, chấm lại đều đúng.
   Đã có em nộp bản nào thì không đổi được số câu của bản đó, bản kia vẫn đổi được. */
create or replace function public.exam_parts_of(p_parts jsonb, p_use jsonb) returns jsonb language sql immutable set search_path to 'public' as $f$
  select case when p_use is null then p_parts else (
    select jsonb_agg(e.v || jsonb_build_object('qids', (select coalesce(jsonb_agg(q.v order by q.i), '[]'::jsonb) from jsonb_array_elements_text(coalesce(e.v -> 'qids', '[]'::jsonb)) with ordinality q(v, i) where p_use -> 'q' @> to_jsonb(substr(q.v, 2)::int)))
      || case when e.v ? 'open' then jsonb_build_object('open', (select coalesce(jsonb_agg(o.v order by o.i), '[]'::jsonb) from jsonb_array_elements(e.v -> 'open') with ordinality o(v, i) where p_use -> 'q' @> to_jsonb((o.v ->> 'q')::int))) else '{}'::jsonb end order by e.i)
    from jsonb_array_elements(p_parts) with ordinality e(v, i)) end $f$;
revoke all on function public.exam_parts_of(jsonb, jsonb) from public, anon;

do $do$
declare f text := pg_get_functiondef('public.exam_publish'::regproc); r text[]; k int;
  L text[][] := array[
    ['v_q jsonb; m bigint;', 'v_q jsonb; pm jsonb; pp jsonb; qm jsonb; qp jsonb; m bigint;'],
    ['  first := d.published_at is null;', $x$  pm := public.exam_parts_of(p_parts, p_live -> 'use' -> 'mock'); pp := public.exam_parts_of(p_parts, p_live -> 'use' -> 'practice');
  if p_live ? 'use' and exists (select 1 from (values (pm), (pp)) z(v) where not exists (select 1 from jsonb_array_elements(z.v) e where jsonb_array_length(coalesce(e -> 'qids', '[]'::jsonb)) + jsonb_array_length(coalesce(e -> 'open', '[]'::jsonb)) > 0)) then raise exception 'no_questions'; end if;
  first := d.published_at is null;$x$],
    ['where a.id in (m, p) and
', $x$where a.id in (m, p) and exists (select 1 from submissions z where z.assignment_id = a.id) and
$x$],
    ['from jsonb_array_elements(p_parts) e)) then raise exception ''count_changed''', 'from jsonb_array_elements(case when a.id = m then pm else pp end) e)) then raise exception ''count_changed'''],
    ['  if m is null then insert into assignments', $x$  select coalesce(jsonb_agg(x order by i), '[]'::jsonb) into qm from jsonb_array_elements(v_q) with ordinality t(x, i) where exists (select 1 from jsonb_array_elements(pm) e where e -> 'qids' ? (x ->> 'id'));
  select coalesce(jsonb_agg(x order by i), '[]'::jsonb) into qp from jsonb_array_elements(v_q) with ordinality t(x, i) where exists (select 1 from jsonb_array_elements(pp) e where e -> 'qids' ? (x ->> 'id'));
  if m is null then insert into assignments$x$],
    [$x$' · Mock test', true, v_q, v_page || '-mock.html?d=' || p_id, p_meta ->> 'program', p_parts,$x$, $x$' · Mock test', true, qm, v_page || '-mock.html?d=' || p_id, p_meta ->> 'program', pm,$x$],
    ['questions = v_q, parts = p_parts where id = m;', 'questions = qm, parts = pm where id = m;'],
    [$x$' · Practice test', true, v_q, v_page || '-practice.html?d=' || p_id, p_meta ->> 'program', p_parts,$x$, $x$' · Practice test', true, qp, v_page || '-practice.html?d=' || p_id, p_meta ->> 'program', pp,$x$],
    ['questions = v_q, parts = p_parts where id = p;', 'questions = qp, parts = pp where id = p;']];
begin
  if position('exam_parts_of' in f) > 0 then return; end if;
  for k in 1 .. array_length(L, 1) loop
    if (length(f) - length(replace(f, L[k][1], ''))) / length(L[k][1]) <> 1 then raise exception 'exam_publish da doi, cho %', k; end if;
    f := replace(f, L[k][1], L[k][2]);
  end loop;
  execute f;
end $do$;
