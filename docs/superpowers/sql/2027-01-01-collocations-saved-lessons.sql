-- Đã chạy trên Supabase 01/01/2027. Collocation trong Từ điển và lý thuyết học sinh đã lưu.
alter table public.vocab_bank add column if not exists collocations text;
alter table public.vocab_bank drop constraint if exists vocab_bank_collocations_len;
alter table public.vocab_bank add constraint vocab_bank_collocations_len check (collocations is null or length(collocations) <= 800);

create or replace function public._vocab_json(vs vocab_student, b vocab_bank)
 returns jsonb language sql stable set search_path to 'public'
as $function$
  select jsonb_build_object(
    'id', vs.id, 'word', b.word, 'pos', b.pos, 'kind', b.kind,
    'ipa', coalesce(nullif(b.ipa,''), vs.own_ipa),
    'meaning', coalesce(vs.own_meaning, case when b.meaning_status = 'approved' then b.meaning_vi end),
    'bank_meaning', case when b.meaning_status = 'approved' then b.meaning_vi end,
    'status', case when vs.own_meaning is not null then 'typed' when b.meaning_status = 'approved' then 'approved' else 'empty' end,
    'definition', coalesce(nullif(b.definition_en,''), vs.own_definition),
    'example', b.example, 'note', coalesce(vs.own_note, case when b.note like '[cần duyệt]%' then null else b.note end), 'topic', b.topic,
    'learned', vs.learned, 'seen', cardinality(vs.files), 'source', vs.source, 'week', vs.week_start,
    'level', b.level, 'audio', b.audio_url, 'word_forms', b.word_forms, 'collocations', b.collocations
  );
$function$;

-- Lý thuyết học sinh đã lưu: chỉ ghi số đề, không chép nội dung. Bảng khóa, chỉ hai hàm dưới đọc và ghi.
create table if not exists public.lesson_saved (
  student_id bigint not null references public.students(id) on delete cascade,
  exam_id bigint not null references public.exam_docs(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (student_id, exam_id)
);
alter table public.lesson_saved enable row level security;
revoke all on public.lesson_saved from anon, authenticated;

create or replace function public.student_lessons(p_student_code text)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare s students%rowtype;
begin
  select * into s from students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found or s.student_code = '0000' then raise exception 'student_not_found'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('d', d.id, 't', coalesce(nullif(d.live->>'nm', ''), d.live->>'title'), 'at', l.saved_at) order by l.saved_at desc)
    from lesson_saved l join exam_docs d on d.id = l.exam_id and d.published_at is not null and jsonb_typeof(d.live->'ly') = 'array'
    where l.student_id = s.id and exists (select 1 from assignments t where t.is_active and t.id in (d.mock_id, d.practice_id)
      and (s.student_code = '0001' or exists (select 1 from assignment_classes c where c.assignment_id = t.id and c.class_id = s.class_id and c.is_active and not public.asg_excluded(t.id, s.id))))), '[]'::jsonb);
end $function$;

create or replace function public.student_lesson_save(p_student_code text, p_exam bigint, p_on boolean)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare s students%rowtype;
begin
  select * into s from students where lower(student_code) = lower(btrim(p_student_code)) and is_active;
  if not found or s.student_code = '0000' then raise exception 'student_not_found'; end if;
  if not coalesce(p_on, false) then delete from lesson_saved where student_id = s.id and exam_id = p_exam; return jsonb_build_object('on', false); end if;
  perform public.student_exam(p_student_code, p_exam, 'lesson');
  insert into lesson_saved(student_id, exam_id) values (s.id, p_exam) on conflict do nothing;
  return jsonb_build_object('on', true);
end $function$;
revoke all on function public.student_lessons(text), public.student_lesson_save(text, bigint, boolean) from public;
grant execute on function public.student_lessons(text), public.student_lesson_save(text, bigint, boolean) to anon, authenticated;
