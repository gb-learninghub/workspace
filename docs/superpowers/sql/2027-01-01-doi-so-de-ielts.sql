-- Đếm lại số đề IELTS từ 01 theo thời gian. Chỉ đổi số hiện ra, không đụng mã bài, đường dẫn, bài nộp, điểm. Chỉ chạy một lần.
-- 04 đến 13 thành 01 đến 10; nháp 14 thành 11; Reading 15 và Speaking 01 thành 12; nháp 08 thành 05.
do $$
declare n0 text; n1 text; cnt text := 'select (select count(*) from submissions)||''/''||(select count(*) from writing_submissions)||''/''||(select count(*) from grades)||''/''||(select count(*) from assignment_classes)';
begin
  if not exists (select 1 from library_items where program = 'IE' and group_label = 'Đề 15') then raise exception 'da_doi_roi'; end if;
  execute cnt into n0;

  create temp table m on commit drop as
  select a.id, x.ky, case when x.so between 4 and 13 then x.so - 3 when x.so in (1, 15) then 12 end so, x.so between 4 and 8 cu
  from assignments a, lateral (select (regexp_match(a.assignment_name, '^IE · (Reading|Listening|Writing|Speaking) (\d+)'))[1] ky, (regexp_match(a.assignment_name, '^IE · \w+ (\d+)'))[1]::int so) x
  where a.assignment_name like 'IE ·%';
  if (select count(*) from m) <> 52 or exists (select 1 from m where so is null or ky is null) then raise exception 'sai_so_bai %', (select count(*) from m); end if;

  update assignments a set assignment_name = regexp_replace(a.assignment_name, '^(IE · \w+) \d+', '\1 ' || lpad(m.so::text, 2, '0')) from m where m.id = a.id;

  update library_items l set group_label = 'Đề ' || lpad(z.so::text, 2, '0'), group_order = z.so * 10,
    title = case when l.title is null then null else regexp_replace(l.title, '(Đề|Reading|Speaking) \d+', '\1 ' || lpad(z.so::text, 2, '0')) end
  from (select id, case when group_order in (10, 150) then 12 else group_order / 10 - 3 end so from library_items where program = 'IE') z
  where z.id = l.id;

  insert into library_items(program, group_label, group_order, part, part_order, assignment_id, auto_assign)
  select 'IE', 'Đề ' || lpad(m.so::text, 2, '0'), m.so * 10, m.ky || case a.kind when 'homework' then ' · Mock' else ' · Practice' end,
    case m.ky when 'Reading' then 1 when 'Listening' then 3 else 5 end + case a.kind when 'homework' then 0 else 1 end, m.id, false
  from m join assignments a on a.id = m.id where m.cu;
  insert into library_items(program, group_label, group_order, part, part_order, url, title, auto_assign)
  select 'IE', 'Đề 0' || i - 3, (i - 3) * 10, 'In-class', 9, 'https://gb-learninghub.com/ielts/de0' || i || '/ielts0' || i || '-inclass.html', 'IE · Đề 0' || i - 3 || ' · In-class', false from generate_series(6, 8) i;

  update week_materials w set title = 'IE · Đề ' || lpad(((regexp_match(w.title, 'Đề (\d+)'))[1]::int - 3)::text, 2, '0') || ' · In-class' where w.title ~ '^IE · Đề 0[6-9] · In-class$';
  update week_materials set title = 'Ielts02 listening present' where title = 'Ielts05 listening present';

  update exam_docs set group_label = 'Đề 12', group_order = 120, live = jsonb_set(live, '{title}', to_jsonb('Test 12 - ' || part)) where id in (126, 140);
  update exam_docs set group_label = 'Đề 11', group_order = 110 where id = 139;
  update exam_docs set group_label = 'Đề 05', group_order = 50 where id = 125;

  /* Lịch dạy: buổi đã chọn bài IELTS */
  update app_settings s set value = (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) <> 'array' then e.value else (
      select coalesce(jsonb_agg(case when t.x ->> 'pr' = 'IE' and q.so between 4 and 13 then t.x || jsonb_build_object('g', 'Đề ' || lpad((q.so - 3)::text, 2, '0'), 'n', regexp_replace(t.x ->> 'n', '^Đề \d+', 'Đề ' || lpad((q.so - 3)::text, 2, '0'))) else t.x end order by t.i), '[]'::jsonb)
      from jsonb_array_elements(e.value) with ordinality t(x, i), lateral (select (regexp_match(t.x ->> 'g', '(\d+)'))[1]::int so) q) end) from jsonb_each(s.value) e)
  where s.key = 'ic_buoi' and jsonb_typeof(s.value) = 'object';

  execute cnt into n1;
  if n0 <> n1 then raise exception 'lech % %', n0, n1; end if;
end $$;
