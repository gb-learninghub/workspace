-- Giờ mở bài theo từng lớp (Bảo đồng ý 28/12/2026). Trống là mở ngay. Trước giờ mở, học sinh không thấy bài ở bất kỳ RPC nào vì mọi RPC phía học sinh đều gọi asg_excluded.
alter table public.assignment_classes add column if not exists open_at timestamptz;

create or replace function public.asg_excluded(p_assignment bigint, p_student bigint)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$ select exists (select 1 from public.assignment_excluded x where x.assignment_id = p_assignment and x.student_id = p_student)
  or exists (select 1 from public.students s join public.assignment_classes ac on ac.class_id = s.class_id and ac.assignment_id = p_assignment
    where s.id = p_student and ac.open_at > now()) $function$;

-- In-class của giáo viên vẫn hiện tên các em khi bài chưa tới giờ mở: chỉ xét em bị loại
do $do$ declare f text := pg_get_functiondef('public.teacher_roster(text,text)'::regprocedure); a text := 'not public.asg_excluded(a.id, s.id)';
begin
  if position(a in f) = 0 then return; end if;
  execute replace(f, a, 'not exists (select 1 from public.assignment_excluded x where x.assignment_id = a.id and x.student_id = s.id)');
end $do$;
