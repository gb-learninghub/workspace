-- Ngày bắt đầu học của từng học viên (Bảo đồng ý 25/12/2026). Điền sẵn em có buổi điểm danh đầu tiên từ 01/11/2026.
alter table public.students add column if not exists start_date date;
comment on column public.students.start_date is 'Ngày bắt đầu học, giáo viên nhập';
update public.students st set start_date = f.d
from (select a.student_id, min(s.session_date) d from public.attendance a join public.sessions s on s.id = a.session_id group by 1) f
where f.student_id = st.id and st.start_date is null and f.d >= date '2026-11-01' and st.student_code not in ('0000','0001');
-- Bảo sửa 25/12/2026: ngày bắt đầu học không được sau ngày tạo trang.
update public.students set start_date = (created_at at time zone 'Asia/Ho_Chi_Minh')::date where start_date > (created_at at time zone 'Asia/Ho_Chi_Minh')::date;
