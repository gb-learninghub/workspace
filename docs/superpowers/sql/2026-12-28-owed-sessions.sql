-- 28/12/2026 (Bảo duyệt): số buổi Chưa bù (owed) tính theo tháng, giống countOf (class.html) và monthStat, lack (student.js). Sửa cách tính thì sửa cả ba.
-- Từ 12/2026: tháng dạy thiếu thì cộng nợ (trừ buổi nghỉ lễ, hủy không bù), dư thì bỏ qua, chỉ buổi ghi Bù nằm ngoài số buổi của tháng mới trừ nợ cũ. Trước đó: hủy trừ bù.

-- 1. Hàm tính, chỉ dùng bên trong student_portal
create or replace function public._owed_sessions(p_sess jsonb, p_pre jsonb, p_total int, p_week int, p_mode text, p_today date)
returns int language plpgsql stable set search_path to 'public' as $f$
declare
  net int := 0; m date; cur date := date_trunc('month', p_today)::date; sun date := date_trunc('week', p_today)::date + 6;
  first_m date; need int; held int; ex int; mk int; x int;
begin
  if p_mode = 'session' then return 0; end if;
  if coalesce(p_total, 0) <= 0 and coalesce(p_week, 0) <= 0 then
    return (select greatest(0, count(*) filter (where e->>'status' = 'cancel') - count(*) filter (where e->>'status' = 'makeup'))
              from jsonb_array_elements(p_sess) e where (e->>'date')::date <= sun);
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
    x := case when x > 0 then greatest(0, x - ex) else -least(-x, mk) end;
    if m = cur then x := least(0, x); end if; /* tháng này chưa hết nên chưa tính thiếu */
    net := greatest(0, net + x);
  end loop;
  return net;
end $f$;
revoke all on function public._owed_sessions(jsonb, jsonb, int, int, text, date) from public, anon, authenticated;

-- 2. student_portal: giữ nguyên mọi thứ, chỉ thay số owed ở cuối (parent_portal lấy số này). Chạy lại không đổi gì; hàm gốc khác bản này thì dừng.
do $do$
declare d text := pg_get_functiondef('public.student_portal(text)'::regprocedure); a text; b text;
begin
  if position('_owed_sessions' in d) > 0 then return; end if;
  a := '  return jsonb_build_object(' || chr(10) || '    ''pre_join''';
  b := '  );' || chr(10) || 'end;';
  if (length(d) - length(replace(d, a, ''))) <> length(a) or (length(d) - length(replace(d, b, ''))) <> length(b) or position('begin' || chr(10) in d) = 0 then
    raise exception 'student_portal khác bản đã biết, chưa sửa gì'; end if;
  d := replace(d, a, '  r := jsonb_build_object(' || chr(10) || '    ''pre_join''');
  d := replace(d, b, $x$  );
  /* Chưa bù tính theo tháng (28/12/2026), xem _owed_sessions */
  return r || jsonb_build_object('owed', public._owed_sessions(r->'sessions', r->'pre_join',
    (select nullif(a.value ->> (c.id::text), '')::int from public.app_settings a where a.key = 'class_month_sessions'),
    (select nullif(a.value ->> (c.id::text), '')::int from public.app_settings a where a.key = 'class_week_sessions'),
    r->>'tuition_mode', (now() at time zone 'Asia/Ho_Chi_Minh')::date));
end;$x$);
  d := regexp_replace(d, E'\ndeclare\n', E'\ndeclare\n  r jsonb;\n');
  execute d;
end $do$;
