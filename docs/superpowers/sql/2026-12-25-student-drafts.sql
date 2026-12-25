-- Bài tập em đang làm dở ở trang học viên (25/12/2026). Chỉ đọc, không thêm bảng, không thêm cột.
create or replace function public.student_drafts(p_student_code text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
/* Bài tập em đang làm dở: có bản nháp, chưa nộp phần nào.
   Chỉ trả mã bài, số câu đã trả lời, giờ lưu gần nhất; không trả câu trả lời hay đáp án.
   n = 0 mà text = true là bài viết đang viết dở. */
declare s public.students%rowtype;
begin
  select * into s from public.students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found then raise exception 'student_not_found'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('code', q.assignment_code, 'n', q.n, 'text', q.txt, 'at', q.updated_at) order by q.updated_at desc)
    from (
      select t.assignment_code, d.updated_at,
        (select count(*) from jsonb_each(case when jsonb_typeof(d.answers -> 'ans') = 'object' then d.answers -> 'ans' else '{}'::jsonb end) e
          where case jsonb_typeof(e.value) when 'string' then btrim(e.value #>> '{}') <> '' when 'array' then jsonb_array_length(e.value) > 0 when 'null' then false else true end) as n,
        (btrim(coalesce(d.answers ->> 't1', '')) <> '' or btrim(coalesce(d.answers ->> 't2', '')) <> '') as txt
      from public.assignment_drafts d join public.assignments t on t.id = d.assignment_id
      where d.student_id = s.id and t.is_active and t.kind = 'homework' and t.page_path is not null
        and exists (select 1 from public.assignment_classes ac where ac.assignment_id = t.id and ac.class_id = s.class_id and ac.is_active)
        and not public.asg_excluded(t.id, s.id)
        and not exists (select 1 from public.submissions u where u.student_id = s.id and u.assignment_id = t.id)
        and not exists (select 1 from public.writing_submissions w where w.student_id = s.id and w.assignment_id = t.id)
    ) q
    where q.n > 0 or q.txt), '[]'::jsonb);
end $function$;
revoke all on function public.student_drafts(text) from public;
grant execute on function public.student_drafts(text) to anon, authenticated, service_role;
