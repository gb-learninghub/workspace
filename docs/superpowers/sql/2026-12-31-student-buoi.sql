/* Phần đang dạy trong giờ học (Bảo duyệt 31/12/2026). Chỉ đọc.
   Lấy lựa chọn ở Lịch dạy (app_settings, khoá ic_buoi, "ngày|giờ") của đúng buổi lớp em đang học:
   từ 10 phút trước giờ vào tới 5 phút sau giờ ra, giờ Việt Nam, bỏ buổi hủy, nghỉ.
   path trống là bài đó không có bản Luyện tập, hoặc em chưa được mở bài đó. Không trả đáp án, không trả lựa chọn của lớp khác. */
create or replace function public.student_buoi(p_student_code text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare s public.students%rowtype; v_now timestamp := now() at time zone 'Asia/Ho_Chi_Minh'; v_pick jsonb;
begin
  select * into s from public.students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found then raise exception 'student_not_found'; end if;
  select value into v_pick from public.app_settings where key = 'ic_buoi';
  if v_pick is null or jsonb_typeof(v_pick) <> 'object' then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('n', e.t ->> 'n', 'sk', e.t ->> 'sk', 'g', e.t ->> 'g', 'p', coalesce(e.t -> 'p', '[]'::jsonb), 'code', a.assignment_code, 'path', a.page_path) order by x.start_time, e.i)
    from public.sessions x
    cross join lateral (select v_pick -> (to_char(x.session_date, 'YYYY-MM-DD') || '|' || to_char(x.start_time, 'HH24:MI')) as l) k
    cross join lateral jsonb_array_elements(case when jsonb_typeof(k.l) = 'array' then k.l else '[]'::jsonb end) with ordinality e(t, i)
    left join lateral (
      select t.assignment_code, t.page_path from public.assignments t
      where t.is_active and t.kind = 'lesson'
        and split_part(t.page_path, '&ly=', 1) in (replace(e.t ->> 'u', '-inclass.html', '-practice.html'), replace(e.t ->> 'u', '-inclass.html', '-lesson.html'))
        and exists (select 1 from public.assignment_classes ac where ac.assignment_id = t.id and ac.class_id = s.class_id and ac.is_active)
        and not public.asg_excluded(t.id, s.id)
      order by t.page_path like '%-practice.html%' desc limit 1) a on true
    where x.class_id = s.class_id and x.status not in ('cancel', 'cancel_free', 'holiday')
      and x.session_date between v_now::date - 1 and v_now::date + 1
      and v_now between x.session_date + x.start_time - interval '10 minutes' and x.session_date + x.end_time + interval '5 minutes'
      and e.t ->> 'sk' is not null
      and jsonb_typeof(e.t -> 'c') = 'array'
      and exists (select 1 from jsonb_array_elements_text(e.t -> 'c') c where c = s.class_id::text)
  ), '[]'::jsonb);
end $function$;
revoke all on function public.student_buoi(text) from public;
grant execute on function public.student_buoi(text) to anon, authenticated, service_role;
