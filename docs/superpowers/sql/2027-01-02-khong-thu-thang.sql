-- 02/01/2027 (Bảo duyệt): tháng Không thu học phí trừ nợ cũ đúng mức tháng (08 hoặc 10 buổi), không tính nợ trong tháng.
-- Dữ liệu: app_settings.tuition_ledger, waived[tháng] và free[tháng] cùng có id học viên. Cùng cách tính với countOf (class.html), lack (student.js).

create or replace function public._free_months(p_student bigint)
returns jsonb language sql stable set search_path to 'public' as $f$
  select coalesce(jsonb_agg(f.key order by f.key), '[]'::jsonb)
    from public.app_settings a, jsonb_each(case when jsonb_typeof(a.value->'free') = 'object' then a.value->'free' else '{}'::jsonb end) f
   where a.key = 'tuition_ledger' and f.value @> to_jsonb(p_student) and coalesce(a.value->'waived'->f.key, '[]'::jsonb) @> to_jsonb(p_student)
$f$;
revoke all on function public._free_months(bigint) from public, anon, authenticated;

create or replace function public._owed_sessions(p_sess jsonb, p_pre jsonb, p_total int, p_week int, p_mode text, p_today date, p_free jsonb)
returns int language plpgsql stable set search_path to 'public' as $f$
declare
  net int := 0; m date; cur date := date_trunc('month', p_today)::date; sun date := date_trunc('week', p_today)::date + 6;
  first_m date; need int; held int; ex int; mk int; x int; r record;
begin
  if p_mode = 'session' then return 0; end if;
  if coalesce(p_total, 0) <= 0 and coalesce(p_week, 0) <= 0 then
    /* lớp chưa có mức tháng: tháng Không thu trừ bằng số buổi đã dạy */
    for r in select to_char((e->>'date')::date, 'YYYY-MM') mon, (count(*) filter (where e->>'status' = 'cancel'))::int c,
                    (count(*) filter (where e->>'status' = 'makeup'))::int b, (count(*) filter (where e->>'status' in ('done', 'makeup')))::int h
               from jsonb_array_elements(p_sess) e where (e->>'date')::date <= sun group by 1 order by 1 loop
      net := case when p_free ? r.mon then greatest(0, greatest(0, net) - r.h) else net + r.c - r.b end;
    end loop;
    return greatest(0, net);
  end if;
  select greatest(0, count(*) filter (where e->>'status' = 'cancel' and (e->>'date')::date < date '2026-12-01')
                   - count(*) filter (where e->>'status' = 'makeup' and (e->>'date')::date < date '2026-12-01')),
         date_trunc('month', min((e->>'date')::date))::date
    into net, first_m from jsonb_array_elements(p_sess) e;
  for m in select g::date from generate_series(timestamp '2026-12-01', cur::timestamp, interval '1 month') g loop
    if m < cur and m = first_m then continue; end if; /* tháng đầu của lớp bỏ qua */
    select count(*) filter (where e->>'status' in ('done', 'makeup')), count(*) filter (where e->>'status' in ('holiday', 'cancel_free')), count(*) filter (where e->>'status' = 'makeup')
      into held, ex, mk from jsonb_array_elements(p_sess) e where date_trunc('month', (e->>'date')::date)::date = m;
    need := case when coalesce(p_total, 0) > 0 then p_total
                 else p_week * (select count(*) from generate_series(m::timestamp, m + interval '1 month' - interval '1 day', interval '1 day') d where extract(isodow from d) = 4)::int end;
    if p_pre->>'month' = to_char(m, 'YYYY-MM') then need := greatest(0, need - coalesce((p_pre->>'held')::int, 0)); ex := ex + coalesce((p_pre->>'exempt')::int, 0); end if;
    x := need - held;
    x := case when p_free ? to_char(m, 'YYYY-MM') then -need - least(greatest(0, -x), mk) /* Không thu: trừ đủ mức tháng */
              when x > 0 then greatest(0, x - ex) else -least(-x, mk) end;
    if m = cur then x := least(0, x); end if; /* tháng này chưa hết nên chưa tính thiếu */
    net := greatest(0, net + x);
  end loop;
  return net;
end $f$;
revoke all on function public._owed_sessions(jsonb, jsonb, int, int, text, date, jsonb) from public, anon, authenticated;

-- student_portal: chỉ thêm free_months và tham số mới của _owed_sessions. Chạy lại không đổi gì; hàm khác bản đã biết thì dừng.
do $do$
declare d text := pg_get_functiondef('public.student_portal(text)'::regprocedure); a text := '(now() at time zone ''Asia/Ho_Chi_Minh'')::date));';
begin
  if position('_free_months' in d) > 0 then return; end if;
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'student_portal khác bản đã biết, chưa sửa gì'; end if;
  execute replace(d, a, '(now() at time zone ''Asia/Ho_Chi_Minh'')::date, public._free_months(s.id)), ''free_months'', public._free_months(s.id));');
end $do$;
drop function if exists public._owed_sessions(jsonb, jsonb, int, int, text, date);
