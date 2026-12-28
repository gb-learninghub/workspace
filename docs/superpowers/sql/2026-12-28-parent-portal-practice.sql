-- Trang phụ huynh: nộp đủ bản Practice cùng bài cũng tính là đã nộp (đã chạy trên Supabase 28/12/2026)
CREATE OR REPLACE FUNCTION public.parent_portal(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pr public.parents%rowtype; k text; fails int; kids jsonb := '[]'::jsonb;
  s record; sp jsonb; sess jsonb; hw jsonb; att jsonb; months jsonb; mrec record; tst record; tam record; first_d date;
begin
  k := regexp_replace(coalesce(p_code, ''), '\s', '', 'g');
  delete from public.parent_attempts where at < now() - interval '1 day';
  select count(*) into fails from public.parent_attempts where at > now() - interval '5 minutes';
  if fails >= 100 then return jsonb_build_object('error', 'too_many'); end if;
  select * into pr from public.parents where code = k;
  if not found then
    insert into public.parent_attempts default values;
    return jsonb_build_object('error', 'parent_not_found');
  end if;
  for s in select st.id, st.student_code, st.student_name from public.parent_students ps join public.students st on st.id = ps.student_id
           where ps.parent_id = pr.id and st.is_active order by st.student_name loop
    sp := public.student_portal(s.student_code);
    sess := coalesce((select jsonb_agg(jsonb_build_object('date', x->'date', 'start', x->'start', 'end', x->'end', 'status', x->'status', 'mode', x->'mode', 'attendance', x->'attendance', 'no', x->'no', 'lesson', x->'lesson') order by ord)
                      from jsonb_array_elements(coalesce(sp->'sessions', '[]'::jsonb)) with ordinality as t(x, ord)), '[]'::jsonb);
    /* Có nộp là được: nộp đủ bản Practice cùng bài (cùng mã, đuôi -Practice) cũng tính là đã nộp (Bảo yêu cầu 28/12/2026) */
    with asg as (
      select a, ord, a->>'code' as code, a->>'kind' as kind,
             coalesce((a->>'parts_done')::int, 0) as pd,
             case when coalesce((a->>'parts_total')::int, 0) > 0 then coalesce((a->>'parts_done')::int, 0) >= (a->>'parts_total')::int
                  else coalesce((a->>'attempts')::int, 0) > 0 end as ok
        from jsonb_array_elements(coalesce(sp->'assignments', '[]'::jsonb)) with ordinality as t(a, ord)
    )
    select coalesce(jsonb_agg(jsonb_build_object('name', m.a->>'name', 'due_at', m.a->'due_at', 'week_start', m.a->'week_start', 'state', case
             when m.ok or coalesce(p.ok, false) then 'done'
             when m.pd > 0 or coalesce(p.pd, 0) > 0 then 'partial'
             when nullif(m.a->>'due_at', '') is not null and (m.a->>'due_at')::timestamptz < now() then 'overdue'
             else 'pending' end) order by m.ord), '[]'::jsonb)
      into hw
      from asg m
      left join lateral (select bool_or(q.ok) as ok, max(q.pd) as pd from asg q
                          where m.code ~ '-Mock$' and q.code = regexp_replace(m.code, '-Mock$', '-Practice')) p on true
     where m.kind = 'homework';
    select jsonb_build_object('present', count(*) filter (where x->>'attendance' = 'present'), 'absent', count(*) filter (where x->>'attendance' = 'absent'),
                              'late', count(*) filter (where x->>'attendance' = 'late'), 'excused', count(*) filter (where x->>'attendance' = 'excused'))
      into att from jsonb_array_elements(sess) x;
    select min((x->>'date')::date) into first_d from jsonb_array_elements(sess) x;
    months := '[]'::jsonb;
    if first_d is not null then
      for mrec in select to_char(d, 'YYYY-MM') as m from generate_series(greatest(date_trunc('month', first_d), date_trunc('month', current_date) - interval '35 months'), date_trunc('month', current_date), interval '1 month') d loop
        select * into tst from public.student_tuition_status(s.student_code, mrec.m);
        if not found then continue; end if;
        select * into tam from public._tuition_amounts_core(s.student_code, mrec.m);
        months := months || jsonb_build_array(jsonb_build_object('month', mrec.m, 'status', tst.status, 'paid_on', nullif(tst.paid_on, ''),
                    'fee', tam.fee, 'paid', tam.paid, 'rest', case when tam.fee is null then null else greatest(tam.fee - coalesce(tam.paid, 0), 0) end));
      end loop;
    end if;
    kids := kids || jsonb_build_array(jsonb_build_object('name', s.student_name,
      'class', case when jsonb_typeof(sp->'class') = 'object' then jsonb_build_object('code', sp#>>'{class,code}', 'name', sp#>>'{class,name}') else null end,
      'sessions', sess, 'homework', hw, 'attendance', att,
      'tuition', jsonb_build_object('mode', sp->>'tuition_mode', 'owed_sessions', coalesce((sp->>'owed')::int, 0), 'months', months)));
  end loop;
  return jsonb_build_object('label', pr.label, 'children', kids);
end $function$;
