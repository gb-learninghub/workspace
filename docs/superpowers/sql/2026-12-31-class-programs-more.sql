-- Một lớp gắn nhiều chương trình (Bảo yêu cầu 31/12/2026).
-- Chương trình chính vẫn suy từ mã lớp (class_programs). Chương trình thêm lưu ở app_settings khoá class_programs_more: {"<id lớp>": ["GS8","TN","DGNL","IE"]}.
-- Tick thêm thì lớp tự nhận bài kho của chương trình đó, đúng luật bank_sync như chương trình chính (auto_assign = false thì vẫn phải bấm Giao).
-- Bỏ tick thì gỡ các bài tự nhận mà chưa em nào của lớp động tới; bài đã giao tay, có hạn, gắn buổi hoặc đã có em làm thì giữ.
begin;

create or replace function public.class_program_set(p_class_id bigint) returns text[]
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(array_agg(distinct x), array[]::text[]) from (
    select unnest(public.class_programs(c.class_code)) x from classes c where c.id = p_class_id
    union
    select jsonb_array_elements_text(case when jsonb_typeof(s.value -> p_class_id::text) = 'array' then s.value -> p_class_id::text else '[]'::jsonb end)
      from app_settings s where s.key = 'class_programs_more') z
$function$;

create or replace function public.bank_sync() returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n integer;
begin
  insert into assignment_classes(assignment_id, class_id, week_start, due_at, is_active)
  select li.assignment_id, c.id, null, null, true
    from (select k.id, public.class_program_set(k.id) ps from classes k where k.is_active) c
    join library_items li on li.program = any(c.ps)
    join assignments a on a.id = li.assignment_id and a.is_active
    left join class_settings cs on cs.class_id = c.id
   where li.assignment_id is not null and li.auto_assign and not coalesce(cs.is_archived, false)
  on conflict (assignment_id, class_id) do nothing;
  get diagnostics n = row_count; return n;
end $function$;

create or replace function public.class_more_set(p_class_id bigint, p_codes text[]) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare was text[]; ps text[]; codes text[]; n integer;
begin
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  if not exists (select 1 from classes where id = p_class_id) then raise exception 'class_not_found'; end if;
  was := public.class_program_set(p_class_id);
  select coalesce(array_agg(distinct x), array[]::text[]) into codes from unnest(coalesce(p_codes, array[]::text[])) x where x ~ '^[A-Z0-9]+$';
  insert into app_settings(key, value) values ('class_programs_more', '{}'::jsonb) on conflict (key) do nothing;
  update app_settings set value = case when cardinality(codes) = 0 then value - p_class_id::text else jsonb_set(value, array[p_class_id::text], to_jsonb(codes)) end
   where key = 'class_programs_more';
  ps := public.class_program_set(p_class_id);
  delete from assignment_classes ac
   where ac.class_id = p_class_id and ac.week_start is null and ac.due_at is null and ac.open_at is null and coalesce(cardinality(ac.session_dates), 0) = 0
     and exists (select 1 from library_items li where li.assignment_id = ac.assignment_id and li.auto_assign and li.program = any(was))
     and not exists (select 1 from library_items li where li.assignment_id = ac.assignment_id and li.program = any(ps))
     and not exists (select 1 from submissions x join students s on s.id = x.student_id where x.assignment_id = ac.assignment_id and s.class_id = p_class_id)
     and not exists (select 1 from writing_submissions x join students s on s.id = x.student_id where x.assignment_id = ac.assignment_id and s.class_id = p_class_id)
     and not exists (select 1 from open_answers x join students s on s.id = x.student_id where x.assignment_id = ac.assignment_id and s.class_id = p_class_id)
     and not exists (select 1 from assignment_drafts x join students s on s.id = x.student_id where x.assignment_id = ac.assignment_id and s.class_id = p_class_id);
  n := public.bank_sync(); return n;
end $function$;

revoke all on function public.class_program_set(bigint) from public, anon, authenticated;
revoke all on function public.class_more_set(bigint, text[]) from public, anon;
grant execute on function public.class_more_set(bigint, text[]) to authenticated;

-- student_library trả thêm more: các chương trình thêm của lớp em đó, để trang học viên hiện thẻ của chương trình
do $do$
declare d text := pg_get_functiondef('public.student_library(text)'::regprocedure); a text := '''programs'', (select value from public.app_settings where key = ''library_programs''),';
begin
  if position('''more''' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'student_library da doi, xem lai'; end if;
  execute replace(d, a, a || E'\n    ''more'', coalesce((select value -> s.class_id::text from public.app_settings where key = ''class_programs_more''), ''[]''::jsonb),');
end $do$;

commit;
