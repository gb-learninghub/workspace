-- Bỏ khoá Practice (Mock và Practice là hai chế độ trong một file); bank: bài trong kho tự giao (không hạn) cho lớp đúng chương trình
create or replace function public.practice_open(p_student_id bigint, p_class_id bigint, p_assignment_id bigint)
returns boolean language sql stable security definer set search_path to 'public' as $$ select true $$;
-- class_programs(code), bank_sync(), trigger library_items_bank, classes_bank: xem migration bank_open_practice trên Supabase
-- bank_sync chỉ cho program in ('IE','TO','TN','DGNL') (migration bank_only_exam_sets)
