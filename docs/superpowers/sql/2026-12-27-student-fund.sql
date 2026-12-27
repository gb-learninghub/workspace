-- Quỹ lớp cho trang học viên: chỉ đọc, trả số của đúng em đó và tổng, các lần chi của cả lớp. Lớp không bật quỹ thì trả null.
-- Dữ liệu: app_settings khoá class_funds {mã số lớp: {on, from, rates: [{from, amount}], pays: {mã số em: {thứ Hai của tuần: số tiền}}, spends: [{id, date, amount, note}], off: [thứ Hai của tuần cả lớp không đóng], free: {mã số em: [thứ Hai của tuần riêng em không đóng]}, extra: [{id, name, from}]}}
-- Cách tính phải giống GBFund.of trong lms-fund.js.
create or replace function public.student_fund(p_student_code text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  s public.students%rowtype;
  f jsonb;
  mine jsonb;
  wk date := date_trunc('week', (now() at time zone 'Asia/Ho_Chi_Minh'))::date;
  since date;
  due numeric := 0;
  paid numeric := 0;
  weeks jsonb;
begin
  select * into s from public.students
   where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found then raise exception 'student_not_found'; end if;
  select a.value -> (s.class_id::text) into f from public.app_settings a where a.key = 'class_funds';
  if f is null or coalesce(f ->> 'on', '') <> 'true' then return null; end if;
  mine := coalesce(f -> 'pays' -> (s.id::text), '{}'::jsonb);
  -- em được nhập lên web đợt đầu (09/11/2026) mà chưa ghi ngày bắt đầu là học từ trước: tính từ đầu quỹ
  since := greatest((f ->> 'from')::date, date_trunc('week', coalesce(s.start_date,
    case when (s.created_at at time zone 'Asia/Ho_Chi_Minh')::date > date '2026-11-10'
      then (s.created_at at time zone 'Asia/Ho_Chi_Minh')::date end)::timestamp)::date);
  select coalesce(sum(e.value::numeric), 0) into paid from jsonb_each_text(mine) e;
  with w as (
    select distinct date_trunc('week', z.session_date::timestamp)::date as m
      from public.sessions z
     where z.class_id = s.class_id and z.status not in ('cancel', 'cancel_free', 'holiday')
       and z.session_date >= since and z.session_date < wk + 7
  ), d as (
    select w.m, case when (coalesce(f -> 'off', '[]'::jsonb) || coalesce(f -> 'free' -> (s.id::text), '[]'::jsonb)) ? w.m::text then 0 else coalesce((select (r.value ->> 'amount')::numeric from jsonb_array_elements(f -> 'rates') r
                           where (r.value ->> 'from')::date <= w.m order by (r.value ->> 'from')::date desc limit 1), 0) end as due
      from w
  ), p as (
    select e.key::date as m, e.value::numeric as paid from jsonb_each_text(mine) e
  ), j as (
    select coalesce(d.m, p.m) as m, coalesce(d.due, 0) as due, coalesce(p.paid, 0) as paid from d full join p on p.m = d.m
  )
  select coalesce(sum(j.due), 0), coalesce(jsonb_agg(jsonb_build_object('week', j.m, 'due', j.due, 'paid', j.paid, 'off', (coalesce(f -> 'off', '[]'::jsonb) || coalesce(f -> 'free' -> (s.id::text), '[]'::jsonb)) ? j.m::text) order by j.m desc), '[]'::jsonb)
    into due, weeks from j;
  return jsonb_build_object('total', paid, 'week', coalesce((mine ->> (wk::text))::numeric, 0),
    'short', greatest(0, due - paid
      -- tiền đóng trước cho tuần chưa tới để dành cho tuần đó, không bù vào tuần đang thiếu
      + coalesce((select sum(least(e.value::numeric, case when (coalesce(f -> 'off', '[]'::jsonb) || coalesce(f -> 'free' -> (s.id::text), '[]'::jsonb)) ? e.key then 0
          else coalesce((select (r.value ->> 'amount')::numeric from jsonb_array_elements(f -> 'rates') r where (r.value ->> 'from')::date <= e.key::date order by (r.value ->> 'from')::date desc limit 1), 0) end))
        from jsonb_each_text(mine) e where e.key::date > wk), 0)), 'weeks', weeks,
    -- quỹ chung của lớp: chỉ trả tổng, không trả số của từng bạn
    'class_total', (select coalesce(sum(v.value::numeric), 0) from jsonb_each(coalesce(f -> 'pays', '{}'::jsonb)) k, jsonb_each_text(k.value) v),
    'spends', (select coalesce(jsonb_agg(jsonb_build_object('date', x.value ->> 'date', 'amount', (x.value ->> 'amount')::numeric, 'note', x.value ->> 'note') order by x.value ->> 'date' desc), '[]'::jsonb)
                 from jsonb_array_elements(coalesce(f -> 'spends', '[]'::jsonb)) x));
end;
$function$;
revoke all on function public.student_fund(text) from public;
grant execute on function public.student_fund(text) to anon, authenticated;
