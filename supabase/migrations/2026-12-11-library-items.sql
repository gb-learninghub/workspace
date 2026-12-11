-- Kho học liệu theo chương trình (11/12/2026). Mỗi dòng là một bài trong kho:
-- trỏ tới assignments (Mock, Practice, Lesson, bài tập) hoặc giữ url cho In-class (slide).
create table public.library_items (
  id bigserial primary key,
  program text not null check (program in ('GS8','GS9','GS10','GS11','GS12','TN','DGNL','IE','TO','GT')),
  group_label text not null,
  group_order int not null default 0,
  part text not null,
  part_order int not null default 0,
  assignment_id bigint references public.assignments(id) on delete cascade,
  url text,
  title text,
  created_at timestamptz not null default now(),
  constraint library_items_one_target check ((assignment_id is not null) <> (url is not null))
);
create unique index library_items_asg_uq on public.library_items(assignment_id) where assignment_id is not null;
create unique index library_items_url_uq on public.library_items(program, group_label, url) where url is not null;
alter table public.library_items enable row level security;
create policy teacher_all_library_items on public.library_items for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- 11/12/2026: thêm GS6, GS7
alter table public.library_items drop constraint library_items_program_check;
alter table public.library_items add constraint library_items_program_check check (program in ('GS6','GS7','GS8','GS9','GS10','GS11','GS12','TN','DGNL','IE','TO','GT'));

-- 11/12/2026: chương trình do giáo viên thêm (danh sách ở app_settings 'library_programs'); chỉ giữ ràng buộc dạng mã
alter table public.library_items drop constraint library_items_program_check;
alter table public.library_items add constraint library_items_program_check check (program ~ '^[A-Z0-9]{1,12}$');
