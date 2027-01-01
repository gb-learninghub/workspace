/* Đề test không hạn, làm nhiều lần, đề lớp đã sửa tính là xong (Bảo yêu cầu 01/01/2027). Không đổi bảng, chỉ thêm trường cho ba RPC.
   app_settings.class_de_xong: { "<id lớp>": { "<chương trình>": <số đề cuối đã sửa> } } */
insert into public.app_settings(key, value) values ('class_de_xong',
  '{"1":{"IE":10},"4":{"IE":10},"10":{"IE":10},"11":{"IE":10},"12":{"IE":10},"5":{"TN":10,"DGNL":10}}')
on conflict (key) do update set value = excluded.value;

create or replace function public._class_done(p_class bigint, p_assignment bigint) returns boolean
language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from library_items l join app_settings a on a.key = 'class_de_xong'
    where l.assignment_id = p_assignment and l.group_label ~ '^Đề [0-9]+$'
      and substring(l.group_label from '[0-9]+')::int <= (a.value -> p_class::text ->> l.program)::int)
$f$;
revoke all on function public._class_done(bigint, bigint) from public, anon, authenticated;

do $do$
declare d text; n text;
  procedure_missing constant text := 'khong thay doan can sua: ';
begin
  /* student_portal: số lần làm, điểm gần nhất (cộng lần cuối của từng phần), đề đã sửa trên lớp */
  d := pg_get_functiondef('public.student_portal(text)'::regprocedure);
  if position('''class_done''' in d) = 0 then
    n := replace(d, '''lesson_done'', null', '''lesson_done'', null, ''class_done'', t.kind = ''homework'' and public._class_done(c.id, t.id),
        ''tries'', (select max(u.attempt_no) from public.submissions u where u.student_id = s.id and u.assignment_id = t.id),
        ''last_at'', greatest((select max(u.submitted_at) from public.submissions u where u.student_id = s.id and u.assignment_id = t.id), (select max(w.submitted_at) from public.writing_submissions w where w.student_id = s.id and w.assignment_id = t.id)),
        ''last_score'', (select sum(q.score) from (select distinct on (u.part) u.score from public.submissions u where u.student_id = s.id and u.assignment_id = t.id order by u.part, u.attempt_no desc) q),
        ''last_total'', (select sum(q.n) from (select distinct on (u.part) jsonb_array_length(u.results -> ''items'') n from public.submissions u where u.student_id = s.id and u.assignment_id = t.id order by u.part, u.attempt_no desc) q)');
    if n = d then raise exception '% student_portal', procedure_missing; end if; execute n;
  end if;

  /* parent_portal: vị trí trong kho và điểm, để trang phụ huynh vẽ bảng Học liệu */
  d := pg_get_functiondef('public.parent_portal(text)'::regprocedure);
  if position('''class_done''' in d) = 0 then
    n := replace(d, '''name'', m.a->>''name'', ''due_at''', '''name'', m.a->>''name'', ''class_done'', m.a->''class_done'', ''first_score'', m.a->''first_score'', ''total'', coalesce(nullif(m.a->''first_total'', ''null''), m.a->''question_count''),
             ''tries'', m.a->''tries'', ''last_score'', m.a->''last_score'', ''last_total'', m.a->''last_total'', ''last_at'', coalesce(nullif(m.a->''last_at'', ''null''), p.at),
             ''program'', li.program, ''group'', li.group_label, ''group_order'', li.group_order, ''part'', li.part, ''part_order'', li.part_order, ''due_at''');
    n := replace(n, 'max(q.pd) as pd from asg q', 'max(q.pd) as pd, to_jsonb(max(q.a->>''last_at'')) as at from asg q');
    n := replace(n, '''-Practice'')) p on true', '''-Practice'')) p on true
      left join lateral (select l.* from public.library_items l join public.assignments t on t.id = l.assignment_id where t.assignment_code = m.code limit 1) li on true');
    if position('li.program' in n) = 0 or position('as at from asg' in n) = 0 or position(') li on true' in n) = 0 then raise exception '% parent_portal', procedure_missing; end if; execute n;
  end if;

  /* student_results: số lần và điểm gần nhất của từng phần */
  d := pg_get_functiondef('public.student_results(text,text)'::regprocedure);
  if position('''last_score''' in d) = 0 then
    n := replace(d, '''late'', u.is_late, ''results'', u.results)', '''late'', u.is_late, ''results'', u.results,
        ''tries'', (select max(z.attempt_no) from public.submissions z where z.student_id = s.id and z.assignment_id = a.id and z.part is not distinct from u.part),
        ''last_score'', (select z.score from public.submissions z where z.student_id = s.id and z.assignment_id = a.id and z.part is not distinct from u.part order by z.attempt_no desc limit 1))');
    if n = d then raise exception '% student_results', procedure_missing; end if; execute n;
  end if;
end $do$;
