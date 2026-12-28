-- Câu trả lời mở của đề soạn trong Học liệu: bản dịch, viết đoạn (text) và thu âm (voice). Bảo duyệt 28/12/2026.
-- File thu nằm ở kho riêng tư 'voice' (<mã bài>/<mã em>/<câu>-<lúc thu>), chỉ giáo viên nghe được. Danh sách câu mở nằm ở assignments.parts[].open = [{q, kind}].
create table if not exists public.open_answers (
  id bigint generated always as identity primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  assignment_id bigint not null references public.assignments(id) on delete cascade,
  q int not null check (q between 1 and 400),
  kind text not null check (kind in ('text', 'voice')),
  body text, path text, secs int, transcript text, tr_state text,
  created_at timestamptz not null default now(), submitted_at timestamptz,
  score numeric check (score between 0 and 10), feedback text, reviewed_at timestamptz,
  unique (student_id, assignment_id, q)
);
create index if not exists open_answers_asg on public.open_answers (assignment_id);
create index if not exists open_answers_wait on public.open_answers (submitted_at) where reviewed_at is null;
alter table public.open_answers enable row level security;
revoke all on public.open_answers from anon, authenticated;
grant select on public.open_answers to authenticated;
grant update (score, feedback, reviewed_at) on public.open_answers to authenticated;
drop policy if exists open_answers_read on public.open_answers;
create policy open_answers_read on public.open_answers for select to authenticated using ((select public.is_teacher()));
drop policy if exists open_answers_mark on public.open_answers;
create policy open_answers_mark on public.open_answers for update to authenticated using ((select public.is_teacher())) with check ((select public.is_teacher()));

insert into storage.buckets (id, name, public, file_size_limit) values ('voice', 'voice', false, 8388608) on conflict (id) do nothing;
drop policy if exists voice_read on storage.objects;
create policy voice_read on storage.objects for select to authenticated using (bucket_id = 'voice' and (select public.is_teacher()));

-- Chỉ Edge Function exam-voice gọi: em này có được thu câu này không, có lưu không (Mock đã nộp thì chỉ cho thu thử)
create or replace function public.voice_gate(p_student_code text, p_assignment_code text, p_q int) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
declare s students%rowtype; a assignments%rowtype;
begin
  select * into s from students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found or s.student_code = '0000' then raise exception 'student_not_found'; end if;
  select t.* into a from assignments t where t.assignment_code = p_assignment_code and t.is_active
    and exists (select 1 from assignment_classes ac where ac.assignment_id = t.id and (ac.class_id = s.class_id or s.student_code = '0001') and ac.is_active and not asg_excluded(ac.assignment_id, s.id));
  if not found then raise exception 'assignment_not_found'; end if;
  if s.student_code <> '0001' and not practice_open(s.id, s.class_id, a.id) then raise exception 'practice_not_open'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(a.parts, '[]'::jsonb)) e, jsonb_array_elements(coalesce(e -> 'open', '[]'::jsonb)) o where o ->> 'kind' = 'voice' and (o ->> 'q')::int = p_q) then raise exception 'not_voice'; end if;
  return jsonb_build_object('student_id', s.id, 'assignment_id', a.id,
    'save', not (a.kind = 'homework' and exists (select 1 from submissions u where u.student_id = s.id and u.assignment_id = a.id)),
    'old', (select o.path from open_answers o where o.student_id = s.id and o.assignment_id = a.id and o.q = p_q));
end $f$;
revoke all on function public.voice_gate(text, text, int) from public, anon, authenticated;
grant execute on function public.voice_gate(text, text, int) to service_role;

-- Học sinh xem điểm, nhận xét các câu mở của chính mình
create or replace function public.student_open(p_student_code text, p_assignment_code text) returns jsonb
language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('q', o.q, 'kind', o.kind, 'body', o.body, 'secs', o.secs, 'done', o.reviewed_at is not null,
      'transcript', case when o.reviewed_at is not null then o.transcript end, 'score', case when o.reviewed_at is not null then o.score end, 'feedback', case when o.reviewed_at is not null then o.feedback end) order by o.q), '[]'::jsonb)
  from open_answers o join students s on s.id = o.student_id and s.is_active and lower(s.student_code) = lower(btrim(p_student_code))
  join assignments a on a.id = o.assignment_id and a.is_active and a.assignment_code = p_assignment_code
  where o.submitted_at is not null and not asg_excluded(a.id, s.id)
$f$;
revoke all on function public.student_open(text, text) from public;
grant execute on function public.student_open(text, text) to anon, authenticated;

do $do$
declare f text; x text;
begin
  -- nộp bài: ghi các câu mở. Mock chỉ ghi lần đầu, Practice ghi lần mới nhất
  f := pg_get_functiondef('public.submit_assignment_part'::regproc); x := '  return jsonb_build_object(''part'', p_part, ''attempt_no'', v_attempt,';
  if position('open_answers' in f) = 0 then
    if (length(f) - length(replace(f, x, ''))) / length(x) <> 1 then raise exception 'submit_assignment_part da doi'; end if;
    execute replace(f, x, $x$  if v_attempt = 1 or a.kind <> 'homework' then
    insert into public.open_answers (student_id, assignment_id, q, kind, body, submitted_at)
    select s.id, a.id, (o ->> 'q')::int, 'text', left(p_answers ->> ('q' || (o ->> 'q')), 20000), now() from jsonb_array_elements(coalesce(v_part -> 'open', '[]'::jsonb)) o
     where o ->> 'kind' = 'text' and coalesce(btrim(p_answers ->> ('q' || (o ->> 'q'))), '') <> ''
    on conflict (student_id, assignment_id, q) do update set body = excluded.body, submitted_at = excluded.submitted_at, score = null, feedback = null, reviewed_at = null where open_answers.body is distinct from excluded.body;
    update public.open_answers w set submitted_at = now() where w.student_id = s.id and w.assignment_id = a.id and w.kind = 'voice' and w.submitted_at is null
      and exists (select 1 from jsonb_array_elements(coalesce(v_part -> 'open', '[]'::jsonb)) o where (o ->> 'q')::int = w.q);
  end if;
$x$ || x);
  end if;
  -- đăng đề: đề chỉ toàn câu mở cũng đăng được; đổi danh sách câu mở khi đã có em nộp thì trang soạn chặn (exam-publish.js)
  f := pg_get_functiondef('public.exam_publish'::regproc);
  if position('''open''' in f) = 0 then
    x := '(qs is null and not wr)'; if (length(f) - length(replace(f, x, ''))) / length(x) <> 1 then raise exception 'exam_publish da doi 1'; end if;
    execute replace(f, x, $x$(qs is null and not wr and not exists (select 1 from jsonb_array_elements(p_parts) e where jsonb_array_length(coalesce(e -> 'open', '[]'::jsonb)) > 0))$x$);
  end if;
end $do$;
