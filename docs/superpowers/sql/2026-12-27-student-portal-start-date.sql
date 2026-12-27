-- Em mới vào lớp chỉ tính buổi từ ngày bắt đầu học (đã chạy 27/12/2026).
-- Sửa thẳng thân hàm student_portal đang có; chạy lại lần hai sẽ chèn trùng, không chạy lại.
do $mig$
declare d text; a text; b text;
begin
  select pg_get_functiondef('public.student_portal(text)'::regprocedure) into d;
  a := '  v_join date;';
  if position(a in d) = 0 then raise exception 'thieu 1'; end if;
  d := replace(d, a, '  v_new date; /* ngày bắt đầu học: buổi của lớp trước ngày này không tính cho em (27/12/2026) */' || chr(10) || a);
  a := '  return jsonb_build_object(
    ''student_id'', s.id,';
  if position(a in d) = 0 then raise exception 'thieu 2'; end if;
  d := replace(d, a, '  /* Em nhập web đợt đầu 09/11/2026 mà không ghi ngày bắt đầu thì là em cũ, tính đủ buổi */
  v_new := coalesce(s.start_date, case when s.created_at::date > date ''2026-11-09'' then s.created_at::date end);
  v_join := greatest(v_join, v_new);

  return jsonb_build_object(
    ''pre_join'', case when v_new is not null then (select jsonb_build_object(''month'', to_char(v_new, ''YYYY-MM''),
        ''held'', count(*) filter (where z.status in (''done'', ''makeup'')), ''exempt'', count(*) filter (where z.status in (''holiday'', ''cancel_free'')))
      from public.sessions z where z.class_id = c.id and z.session_date >= date_trunc(''month'', v_new)::date and z.session_date < v_new
        and not exists (select 1 from public.attendance a where a.session_id = z.id and a.student_id = s.id)) end,
    ''student_id'', s.id,');
  a := 'z.status = ''cancel'' and z.session_date <= current_date'; b := 'z.status = ''makeup'' and z.session_date <= current_date';
  if position(a in d) = 0 or position(b in d) = 0 then raise exception 'thieu 3'; end if;
  d := replace(replace(d, a, a || ' and (v_new is null or z.session_date >= v_new)'), b, b || ' and (v_new is null or z.session_date >= v_new)');
  execute d;
end $mig$;
