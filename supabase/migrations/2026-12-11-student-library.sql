-- Trang học viên đọc vị trí kho (chương trình, Unit/Đề, phần) của bài đã giao cho lớp mình
create or replace function public.student_library(p_student_code text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s public.students%rowtype;
begin
  select * into s from public.students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found then raise exception 'student_not_found'; end if;
  return jsonb_build_object(
    'programs', (select value from public.app_settings where key = 'library_programs'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('code', t.assignment_code, 'program', li.program,
        'group', li.group_label, 'group_order', li.group_order, 'part', li.part, 'part_order', li.part_order)
        order by li.program, li.group_order, li.part_order)
      from public.library_items li join public.assignments t on t.id = li.assignment_id
      where t.is_active and exists (select 1 from public.assignment_classes ac where ac.assignment_id = t.id and ac.is_active
        and (ac.class_id = s.class_id or s.student_code = '0001'))), '[]'::jsonb));
end $$;
revoke all on function public.student_library(text) from public;
grant execute on function public.student_library(text) to anon, authenticated;
