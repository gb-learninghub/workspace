-- Soạn đề trong Học liệu, bước 1: chỗ chứa đề nháp. Chỉ giáo viên đọc, ghi.
-- part = '' với đề không chia kỹ năng (TN THPT). published_at trống là Nháp; đã đăng thì không xóa được.
create table public.exam_docs (
  id bigserial primary key,
  program text not null check (program ~ '^[A-Z0-9]{1,12}$'),
  group_label text not null check (btrim(group_label) <> ''),
  group_order int not null default 0,
  part text not null default '',
  format text not null,
  draft jsonb not null,
  rev int not null default 1,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program, group_label, part)
);
alter table public.exam_docs enable row level security;
revoke all on public.exam_docs from anon;
revoke all on sequence public.exam_docs_id_seq from anon;
grant select, insert, update, delete on public.exam_docs to authenticated;
grant usage on sequence public.exam_docs_id_seq to authenticated;
create policy exam_docs_read on public.exam_docs for select to authenticated using ((select public.is_teacher()));
create policy exam_docs_add on public.exam_docs for insert to authenticated with check ((select public.is_teacher()));
create policy exam_docs_edit on public.exam_docs for update to authenticated using ((select public.is_teacher())) with check ((select public.is_teacher()));
create policy exam_docs_del on public.exam_docs for delete to authenticated using ((select public.is_teacher()) and published_at is null);
create trigger exam_docs_touch before update on public.exam_docs for each row execute function public.touch_updated_at();
