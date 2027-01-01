/* Bản revise của bài Writing (Bảo đồng ý 01/01/2027): giáo viên sửa xong, em nộp thêm đúng một bản. Bài gốc, band, nhận xét ở writing_submissions giữ nguyên. */
create table if not exists public.writing_revisions (
  id bigint generated always as identity primary key,
  submission_id bigint not null unique references public.writing_submissions(id) on delete cascade,
  body text not null,
  word_count int not null default 0,
  submitted_at timestamptz not null default now(),
  seen_at timestamptz /* giáo viên đã mở xem */
);
alter table public.writing_revisions enable row level security;
revoke all on public.writing_revisions from anon, authenticated;
grant select, update, delete on public.writing_revisions to authenticated;
drop policy if exists teacher_all_writing_revisions on public.writing_revisions;
create policy teacher_all_writing_revisions on public.writing_revisions for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create or replace function public.submit_writing_revision(p_student_code text, p_assignment_code text, p_part integer, p_text text) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare s public.students%rowtype; w public.writing_submissions%rowtype; r public.writing_revisions%rowtype;
begin
  if p_text is null or length(btrim(p_text)) = 0 or length(p_text) > 20000 then raise exception 'invalid_answers'; end if;
  select * into s from public.students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found then raise exception 'student_not_found'; end if;
  select x.* into w from public.writing_submissions x join public.assignments t on t.id = x.assignment_id
   where x.student_id = s.id and t.assignment_code = p_assignment_code and t.is_active and x.part = p_part and not public.asg_excluded(t.id, s.id);
  if not found then raise exception 'not_submitted'; end if;
  if w.reviewed_at is null then raise exception 'not_reviewed'; end if;
  if btrim(p_text) = btrim(w.body) then raise exception 'not_changed'; end if;
  insert into public.writing_revisions (submission_id, body, word_count)
  values (w.id, p_text, coalesce(array_length(regexp_split_to_array(btrim(p_text), '\s+'), 1), 0))
  on conflict (submission_id) do nothing returning * into r;
  if r.id is null then raise exception 'already_submitted'; end if;
  return jsonb_build_object('part', p_part, 'word_count', r.word_count, 'submitted_at', r.submitted_at);
end $f$;
revoke all on function public.submit_writing_revision(text, text, integer, text) from public;
grant execute on function public.submit_writing_revision(text, text, integer, text) to anon, authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.student_results(text,text)'::regprocedure);
  if position('writing_revisions' in d) = 0 then
    n := replace(d, '''late'', w.is_late,
        ''reviewed''', '''late'', w.is_late,
        ''revision'', (select jsonb_build_object(''body'', v.body, ''word_count'', v.word_count, ''at'', v.submitted_at) from public.writing_revisions v where v.submission_id = w.id),
        ''reviewed''');
    if n = d then raise exception 'khong thay doan can sua: student_results'; end if; execute n;
  end if;
end $do$;
