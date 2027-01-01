-- Practice của IELTS, TOEIC, TN THPT, V-ACT chỉ mở trong giờ học (Bảo chốt 01/01/2027). Global Success, Giao tiếp, Mock, Lý thuyết không khóa.
-- Giờ học: 10 phút trước đến 5 phút sau buổi, khớp student_buoi. Học bù ở lớp khác: mở khi em được điểm danh có mặt, trễ ở buổi đó.
-- Mở riêng từng em: app_settings.practice_mo = {"<students.id>": "YYYY-MM-DD"}, tính hết ngày đó.
-- Chạy SAU khi web có soan/run.js?v=52 (trang Lý thuyết gọi p_kind = 'lesson').

create or replace function public.practice_open(p_student_id bigint, p_class_id bigint, p_assignment_id bigint)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select case when not exists (
      select 1 from assignments a left join exam_docs d on d.practice_id = a.id
       where a.id = p_assignment_id and a.kind = 'lesson' and a.assignment_code ~* '-Practice$'
         and case when d.id is not null then d.program in ('IE', 'TO', 'TN', 'DGNL') else a.page_path ~* '^(ielts|toeic)/|^ac12/.*(tn|dgnl|vact)' end)
    then true
    else coalesce((select (value ->> p_student_id::text) >= to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') from app_settings where key = 'practice_mo'), false)
      or exists (select 1 from sessions x, (select now() at time zone 'Asia/Ho_Chi_Minh' as t) n
           where x.session_date between n.t::date - 1 and n.t::date + 1 and x.status not in ('cancel', 'cancel_free', 'holiday')
             and n.t between x.session_date + x.start_time - interval '10 minutes' and x.session_date + x.end_time + interval '5 minutes'
             and (x.class_id = p_class_id or exists (select 1 from attendance t where t.session_id = x.id and t.student_id = p_student_id and t.status in ('present', 'late'))))
  end
$function$;

-- p_kind = 'lesson': trang Lý thuyết, mở được khi bản Mock hoặc Practice đã giao; prac cho biết có hiện nút Luyện tập không
create or replace function public.student_exam(p_student_code text, p_exam bigint, p_kind text)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare s students%rowtype; d exam_docs%rowtype; a assignments%rowtype; v_prac boolean;
begin
  select * into s from students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found or s.student_code = '0000' then raise exception 'student_not_found'; end if;
  select * into d from exam_docs where id = p_exam and published_at is not null;
  if not found then raise exception 'assignment_not_found'; end if;
  select t.* into a from assignments t where t.is_active
     and ((p_kind in ('mock', 'lesson') and t.id = d.mock_id) or (p_kind in ('practice', 'lesson') and t.id = d.practice_id))
     and (s.student_code = '0001' or exists (select 1 from assignment_classes c where c.assignment_id = t.id and c.class_id = s.class_id and c.is_active and not public.asg_excluded(t.id, s.id)))
   order by (t.id = d.practice_id) desc limit 1;
  if not found then raise exception 'assignment_not_found'; end if;
  v_prac := a.id = d.practice_id and (s.student_code = '0001' or public.practice_open(s.id, s.class_id, a.id));
  if p_kind = 'practice' and not v_prac then raise exception 'practice_not_open'; end if;
  return jsonb_build_object('code', a.assignment_code, 'name', a.assignment_name, 'live', d.live, 'prac', v_prac,
    'ui', (select value from app_settings where key = 'exam_phone_ui'), 'pos', (select value from app_settings where key = 'exam_btn_pos'));
end $function$;
