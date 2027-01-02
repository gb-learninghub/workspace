-- Số bài làm mỗi tuần theo lớp (Bảo yêu cầu 02/01/2027): app_settings class_week_goal {lớp: số}.
-- student_portal, parent_portal trả thêm week_goal; trống (null) thì trang tự tính là 2, 0 là không đặt.
do $do$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.student_portal(text)'::regprocedure);
  a := 'return r || jsonb_build_object(''owed'',';
  b := 'return r || jsonb_build_object(''week_goal'', (select a.value -> (c.id::text) from public.app_settings a where a.key = ''class_week_goal''), ''owed'',';
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 1 then raise exception 'student_portal: khong thay cho sua'; end if;
  execute replace(f, a, b);
  f := pg_get_functiondef('public.parent_portal(text)'::regprocedure);
  a := '''sessions'', sess, ''homework'', hw,';
  b := '''week_goal'', sp->''week_goal'', ''sessions'', sess, ''homework'', hw,';
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 1 then raise exception 'parent_portal: khong thay cho sua'; end if;
  execute replace(f, a, b);
end $do$;
