-- Điểm game cho trang học viên: chỉ đọc. Trả điểm tháng này của đúng em đó và top 3 của lớp; không trả hạng của em, không trả điểm các bạn khác.
-- Dữ liệu: app_settings khoá class_games {mã số lớp: {on, plays: [{id, date, name, pts: {mã số em: điểm}}]}}. Lớp không bật thì trả null.
-- Cách cộng, xếp hạng phải giống GBGame.rank trong lms-game.js.
create or replace function public.student_game(p_student_code text)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  with s as (
    select st.id, st.class_id, to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM') as mo
      from public.students st where lower(st.student_code) = lower(btrim(p_student_code)) and st.is_active
  ), g as (
    select a.value -> (s.class_id::text) as v from s join public.app_settings a on a.key = 'class_games'
  ), p as (
    select x.value ->> 'id' as id, x.value ->> 'date' as d, coalesce(x.value -> 'pts', '{}'::jsonb) as pts
      from g, s, jsonb_array_elements(coalesce(g.v -> 'plays', '[]'::jsonb)) x where left(x.value ->> 'date', 7) = s.mo
  ), t as (
    select m.id, m.student_name, sum((p.pts ->> (m.id::text))::numeric) as total
      from s join public.students m on m.class_id = s.class_id and m.is_active and m.student_code not in ('0000', '0001')
      join p on p.pts ? (m.id::text)
     group by m.id, m.student_name
  ), r as (
    select t.*, rank() over (order by t.total desc) as rk from t where t.total > 0
  )
  select jsonb_build_object('month', s.mo,
    'mine', coalesce((select t.total from t where t.id = s.id), 0),
    'plays', (select count(*) from p where p.pts ? (s.id::text)),
    'class_plays', (select count(*) from p),
    'last', (select (p.pts ->> (s.id::text))::numeric from p order by p.d desc, p.id desc limit 1),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('rank', q.rk, 'name', q.student_name, 'total', q.total, 'me', q.id = s.id) order by q.rk, q.student_name), '[]'::jsonb)
              from (select * from r order by r.rk, r.student_name limit 3) q))
    from s, g where g.v ->> 'on' = 'true';
$function$;
revoke all on function public.student_game(text) from public;
grant execute on function public.student_game(text) to anon, authenticated;
