-- Đăng đề soạn trong Học liệu: bản học sinh thấy, bản cũ, chấm lại, không tự giao, quyền tải audio.
alter table public.library_items add column if not exists auto_assign boolean not null default true;
alter table public.exam_docs
  add column if not exists code text unique,
  add column if not exists live jsonb,
  add column if not exists live_teacher jsonb,
  add column if not exists published_rev integer,
  add column if not exists mock_id bigint references public.assignments(id) on delete set null,
  add column if not exists practice_id bigint references public.assignments(id) on delete set null;
create index if not exists exam_docs_mock_idx on public.exam_docs(mock_id);
create index if not exists exam_docs_practice_idx on public.exam_docs(practice_id);

create table if not exists public.exam_versions (
  id bigint generated always as identity primary key,
  exam_id bigint not null references public.exam_docs(id) on delete cascade,
  saved_at timestamptz not null default now(),
  content jsonb not null
);
create index if not exists exam_versions_exam_idx on public.exam_versions(exam_id, id desc);
alter table public.exam_versions enable row level security;
revoke all on public.exam_versions from anon, authenticated;
grant select on public.exam_versions to authenticated;
create policy exam_versions_read on public.exam_versions for select to authenticated using ((select public.is_teacher()));

-- bài có auto_assign = false đứng ngoài quy tắc tự giao
create or replace function public.bank_sync() returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  insert into assignment_classes(assignment_id, class_id, week_start, due_at, is_active)
  select li.assignment_id, c.id, null, null, true
    from library_items li join assignments a on a.id = li.assignment_id and a.is_active
    join classes c on c.is_active and li.program = any(public.class_programs(c.class_code))
    left join class_settings cs on cs.class_id = c.id
   where li.assignment_id is not null and li.auto_assign and not coalesce(cs.is_archived, false)
  on conflict (assignment_id, class_id) do nothing;
  get diagnostics n = row_count; return n;
end $$;

-- chấm một phần theo key, cùng cách so với submit_assignment_part
create or replace function public.exam_grade(p_answers jsonb, p_key jsonb, p_qids jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $$
declare v_qid text; e jsonb; g text; acc jsonb; ok boolean; items jsonb := '[]'; c int := 0; t int := 0;
begin
  for v_qid in select jsonb_array_elements_text(p_qids) loop
    e := p_key -> v_qid; continue when e is null;
    t := t + 1; g := coalesce(p_answers ->> v_qid, ''); acc := e -> 'answer';
    if g = '' then ok := false;
    else
      ok := exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(acc) = 'array' then acc else jsonb_build_array(acc) end) x(val)
        where lower(btrim(regexp_replace(x.val, '\s+', ' ', 'g'))) = lower(btrim(regexp_replace(g, '\s+', ' ', 'g')))) or public.ans_loose(g, acc);
    end if;
    if ok then c := c + 1; end if;
    items := items || jsonb_build_object('id', v_qid, 'given', g, 'correct', ok, 'answer', acc, 'explanation', e ->> 'explanation');
  end loop;
  return jsonb_build_object('correct', c, 'total', t, 'items', items);
end $$;

-- mọi lượt nộp của đề, chấm lại theo key mới
create or replace function public.exam_rescore(p_id bigint, p_key jsonb)
returns table(sub_id bigint, assignment_id bigint, student_id bigint, part integer, counts boolean, old_score integer, res jsonb)
language sql stable security definer set search_path to 'public' as $$
  select u.id::bigint, u.assignment_id, u.student_id, u.part, u.counts_for_score, u.score::int,
         public.exam_grade(u.answers, p_key, (select e -> 'qids' from jsonb_array_elements(a.parts) e where (e ->> 'id')::int = u.part))
    from exam_docs d join assignments a on a.id in (d.mock_id, d.practice_id) join submissions u on u.assignment_id = a.id
   where d.id = p_id and u.part is not null $$;

create or replace function public.exam_regrade_preview(p_id bigint, p_key jsonb) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_teacher() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'submitted', (select count(distinct r.student_id) from exam_rescore(p_id, p_key) r),
    'changed', coalesce((select jsonb_agg(x order by x ->> 'cls', x ->> 'name') from (
      select jsonb_build_object('name', s.student_name, 'cls', c.class_code, 'kind', a.kind, 'old', sum(r.old_score), 'new', sum((r.res ->> 'correct')::int)) x
        from exam_rescore(p_id, p_key) r join students s on s.id = r.student_id left join classes c on c.id = s.class_id join assignments a on a.id = r.assignment_id
       where r.counts group by s.id, s.student_name, c.class_code, a.id, a.kind
      having sum(r.old_score) <> sum((r.res ->> 'correct')::int)) z), '[]'::jsonb));
end $$;

/* p_meta: {code, name, program, skill, page: 'soan/de', pre: '' hoặc 'Reading · ', ord: số thứ tự của Mock}; p_key: {q1: {answer, explanation}}; p_parts: [{id, name, qids}] */
create or replace function public.exam_publish(p_id bigint, p_rev integer, p_meta jsonb, p_live jsonb, p_teacher jsonb, p_key jsonb, p_parts jsonb, p_regrade boolean default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d exam_docs%rowtype; v_code text := p_meta ->> 'code'; v_page text := p_meta ->> 'page'; pre text := coalesce(p_meta ->> 'pre', ''); ord int := coalesce((p_meta ->> 'ord')::int, 1);
  qs text[]; nums int[]; v_q jsonb; m bigint; p bigint; first boolean; wr boolean; v_url text; n int := 0; r record; u record;
begin
  if not public.is_teacher() then raise exception 'forbidden'; end if;
  select * into d from exam_docs where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if d.rev <> p_rev then raise exception 'stale'; end if;
  if v_code !~ '^[A-Za-z0-9-]{3,60}$' or v_page !~ '^soan/[a-z]{1,12}$' or coalesce(btrim(p_meta ->> 'name'), '') = '' then raise exception 'bad_meta'; end if;
  /* số câu không trùng, câu nào chấm máy cũng có đáp án (câu viết đoạn không nằm trong qids), bản học sinh không kèm đáp án. Writing không có câu chấm máy */
  wr := coalesce(p_meta ->> 'skill', '') = 'writing'; /* skill trống mà không coalesce thì wr là null, đáp án không được lưu */
  select array_agg(q) into qs from jsonb_array_elements(p_parts) e, jsonb_array_elements_text(e -> 'qids') q;
  if jsonb_array_length(p_parts) = 0 or (qs is null and not wr) then raise exception 'no_questions'; end if;
  select array_agg(substr(q, 2)::int order by substr(q, 2)::int) into nums from unnest(qs) q;
  if (select count(distinct x) from unnest(nums) x) <> array_length(nums, 1) then raise exception 'bad_numbers'; end if;
  if exists (select 1 from unnest(qs) q where coalesce(btrim(case when jsonb_typeof(p_key -> q -> 'answer') = 'array' then p_key -> q -> 'answer' ->> 0 else p_key -> q ->> 'answer' end), '') = '') then raise exception 'missing_key'; end if;
  if p_live::text ~ '"(key|ans|exp|answer|explanation|eloc|ev|keys)" ?:' then raise exception 'live_has_key'; end if;

  first := d.published_at is null;
  if first then
    if exists (select 1 from assignments a where a.assignment_code in (v_code || '-Mock', v_code || '-Practice'))
       or exists (select 1 from library_items l where l.program = d.program and l.group_label = d.group_label and l.part in (pre || 'Mock', pre || 'Practice')) then raise exception 'slot_taken'; end if;
  else v_code := d.code; end if;
  m := d.mock_id; p := d.practice_id;

  /* đã có em nộp: không đổi số câu; đổi điểm thì phải chọn */
  if not first and exists (select 1 from submissions s where s.assignment_id in (m, p)) then
    if exists (select 1 from assignments a where a.id in (m, p) and
      (select jsonb_agg(jsonb_build_array(e -> 'id', e -> 'qids') order by (e ->> 'id')::int) from jsonb_array_elements(a.parts) e) is distinct from
      (select jsonb_agg(jsonb_build_array(e -> 'id', e -> 'qids') order by (e ->> 'id')::int) from jsonb_array_elements(p_parts) e)) then raise exception 'count_changed'; end if;
    if p_regrade is null and exists (select 1 from exam_rescore(p_id, p_key) x where x.counts and x.old_score <> (x.res ->> 'correct')::int) then raise exception 'need_choice'; end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', q, 'text', 'Question ' || substr(q, 2), 'type', case when jsonb_typeof(p_key -> q -> 'answer') = 'array' then 'fill' else 'mcq' end) order by substr(q, 2)::int), '[]'::jsonb) into v_q from unnest(qs) q;
  if m is null then insert into assignments(assignment_code, assignment_name, is_active, questions, page_path, program, parts, kind, skill)
    values (v_code || '-Mock', (p_meta ->> 'name') || ' · Mock test', true, v_q, v_page || '-mock.html?d=' || p_id, p_meta ->> 'program', p_parts, 'homework', p_meta ->> 'skill') returning id into m;
  else update assignments set assignment_name = (p_meta ->> 'name') || ' · Mock test', questions = v_q, parts = p_parts where id = m; end if;
  if p is null then insert into assignments(assignment_code, assignment_name, is_active, questions, page_path, program, parts, kind, skill)
    values (v_code || '-Practice', (p_meta ->> 'name') || ' · Practice test', true, v_q, v_page || '-practice.html?d=' || p_id, p_meta ->> 'program', p_parts, 'lesson', null) returning id into p;
  else update assignments set assignment_name = (p_meta ->> 'name') || ' · Practice test', questions = v_q, parts = p_parts where id = p; end if;
  if not wr then insert into assignment_keys(assignment_id, answer_key) values (m, p_key), (p, p_key) on conflict (assignment_id) do update set answer_key = excluded.answer_key; end if;

  update exam_docs set code = v_code, live = p_live, live_teacher = p_teacher, mock_id = m, practice_id = p, published_at = coalesce(published_at, now()), published_rev = p_rev where id = p_id;
  insert into exam_versions(exam_id, content) values (p_id, d.draft);
  delete from exam_versions v where v.exam_id = p_id and v.id not in (select y.id from exam_versions y where y.exam_id = p_id order by y.id desc limit 11);

  insert into library_items(program, group_label, group_order, part, part_order, assignment_id, auto_assign)
  select d.program, d.group_label, d.group_order, x.part, x.o, x.a, false from (values (pre || 'Mock', ord, m), (pre || 'Practice', ord + 1, p)) x(part, o, a)
   where not exists (select 1 from library_items l where l.assignment_id = x.a);
  v_url := 'https://gb-learninghub.com/' || v_page || '-inclass.html?d=' || p_id;
  if not exists (select 1 from library_items l where l.url = v_url) then
    insert into library_items(program, group_label, group_order, part, part_order, url, title, auto_assign) values (d.program, d.group_label, d.group_order, pre || 'In-class', 9, v_url, (p_meta ->> 'name') || ' · In-class', false); end if;

  if p_regrade and not first then
    /* điểm đã duyệt trong grades mà đúng bằng điểm cũ thì đổi theo */
    for u in select x.assignment_id a, x.student_id s, sum(x.old_score) o, sum((x.res ->> 'correct')::int) w from exam_rescore(p_id, p_key) x where x.counts group by 1, 2 having sum(x.old_score) <> sum((x.res ->> 'correct')::int) loop
      n := n + 1; update grades g set score = u.w where g.assignment_id = u.a and g.student_id = u.s and g.score = u.o and g.band is null;
    end loop;
    for r in select * from exam_rescore(p_id, p_key) loop update submissions s set score = (r.res ->> 'correct')::int, results = r.res where s.id = r.sub_id; end loop;
  end if;
  return jsonb_build_object('code', v_code, 'mock_id', m, 'practice_id', p, 'first', first, 'regraded', n);
end $$;

-- bản học sinh thấy: cùng điều kiện với student_assignment
create or replace function public.student_exam(p_student_code text, p_exam bigint, p_kind text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s students%rowtype; d exam_docs%rowtype; a assignments%rowtype;
begin
  select * into s from students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found or s.student_code = '0000' then raise exception 'student_not_found'; end if;
  select * into d from exam_docs where id = p_exam and published_at is not null;
  if not found then raise exception 'assignment_not_found'; end if;
  select t.* into a from assignments t where t.id = case p_kind when 'mock' then d.mock_id when 'practice' then d.practice_id end and t.is_active
     and (s.student_code = '0001' or exists (select 1 from assignment_classes c where c.assignment_id = t.id and c.class_id = s.class_id and c.is_active and not public.asg_excluded(t.id, s.id)));
  if not found then raise exception 'assignment_not_found'; end if;
  return jsonb_build_object('code', a.assignment_code, 'name', a.assignment_name, 'live', d.live,
    'ui', (select value from app_settings where key = 'exam_phone_ui'), 'pos', (select value from app_settings where key = 'exam_btn_pos'));
end $$;

create or replace function public.teacher_exam(p_teacher_code text, p_exam bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d exam_docs%rowtype;
begin
  if not exists (select 1 from teacher_pass where hash = encode(sha256(convert_to(btrim(coalesce(p_teacher_code, '')), 'utf8')), 'hex')) then raise exception 'forbidden'; end if;
  select * into d from exam_docs where id = p_exam and published_at is not null;
  if not found then raise exception 'assignment_not_found'; end if;
  return jsonb_build_object('code', d.code, 'live', d.live, 'teacher', d.live_teacher, 'name', (select a.assignment_name from assignments a where a.id = d.practice_id),
    'ui', (select value from app_settings where key = 'exam_phone_ui'), 'pos', (select value from app_settings where key = 'exam_btn_pos'));
end $$;

-- dạng của từng câu ({"tên dạng": [số câu]}), chỉ tên dạng, không có nội dung đề: khung Dạng bài cần luyện, Tiến độ theo dạng bài (lms-kinds.js)
create or replace function public.exam_kinds(p_exam bigint) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(d.live -> 'kinds', '{}'::jsonb) from exam_docs d where d.id = p_exam and d.published_at is not null $$;
revoke all on function public.exam_kinds(bigint) from public;
grant execute on function public.exam_kinds(bigint) to anon, authenticated;

revoke all on function public.exam_grade(jsonb, jsonb, jsonb), public.exam_rescore(bigint, jsonb), public.exam_regrade_preview(bigint, jsonb), public.exam_publish(bigint, integer, jsonb, jsonb, jsonb, jsonb, jsonb, boolean), public.student_exam(text, bigint, text), public.teacher_exam(text, bigint) from public, anon, authenticated;
grant execute on function public.exam_regrade_preview(bigint, jsonb), public.exam_publish(bigint, integer, jsonb, jsonb, jsonb, jsonb, jsonb, boolean) to authenticated;
grant execute on function public.student_exam(text, bigint, text), public.teacher_exam(text, bigint) to anon, authenticated;

-- audio của đề soạn: chỉ giáo viên tải lên, chỉ trong thư mục soan/
create policy audio_soan_read on storage.objects for select to authenticated using (bucket_id = 'audio' and (storage.foldername(name))[1] = 'soan' and (select public.is_teacher()));
create policy audio_soan_add on storage.objects for insert to authenticated with check (bucket_id = 'audio' and (storage.foldername(name))[1] = 'soan' and (select public.is_teacher()));
create policy audio_soan_edit on storage.objects for update to authenticated using (bucket_id = 'audio' and (storage.foldername(name))[1] = 'soan' and (select public.is_teacher())) with check (bucket_id = 'audio' and (storage.foldername(name))[1] = 'soan' and (select public.is_teacher()));
create policy audio_soan_del on storage.objects for delete to authenticated using (bucket_id = 'audio' and (storage.foldername(name))[1] = 'soan' and (select public.is_teacher()));
