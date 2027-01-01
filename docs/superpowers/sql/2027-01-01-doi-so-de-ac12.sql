-- Đếm lại số đề TN THPT, V-ACT từ 01 theo thời gian. Chỉ đổi số hiện ra, không đụng mã bài, đường dẫn, bài nộp, điểm. Chỉ chạy một lần.
-- 11 đến 14 (cũ) thành 01 đến 04; 10 đến 15 thành 05 đến 10; V-ACT 01 (đề soạn 141) thành 11.
do $$
declare n0 bigint; n1 bigint; c0 bigint; c1 bigint;
begin
  if not exists (select 1 from library_items where program = 'DGNL' and group_label = 'Đề 15') then raise exception 'da_doi_roi'; end if;
  select count(*) into n0 from submissions; select count(*) into c0 from assignment_classes;

  create temp table m on commit drop as
  select a.id,
    case when a.assignment_code like 'tn%' then 'TN' else 'DGNL' end prog,
    a.assignment_name like '%(cũ)%' cu,
    case when a.assignment_name like '%(cũ)%' then x.so - 10 when a.assignment_code like 'dgnl2627-01-%' then 11 else x.so - 5 end so
  from assignments a, lateral (select (regexp_match(a.assignment_name, '(?:TN THPT|ĐGNL) (\d+)'))[1]::int so) x
  where a.assignment_code ~ '^(tn|dgnl)2627';
  if (select count(*) from m) <> 39 or exists (select 1 from m where so is null or so not between 1 and 11) then raise exception 'sai_so_bai %', (select count(*) from m); end if;

  update assignments a set assignment_name = regexp_replace(a.assignment_name, '(TN THPT|ĐGNL) \d+( \(cũ\))?', '\1 ' || lpad(m.so::text, 2, '0')) from m where m.id = a.id;

  update library_items l set group_label = 'Đề ' || lpad(z.so::text, 2, '0'), group_order = z.so * 10,
    title = case when l.title is null then null else regexp_replace(l.title, '(Đề|ĐGNL) \d+', '\1 ' || lpad(z.so::text, 2, '0')) end
  from (select id, case when program = 'DGNL' and group_label = 'Đề 01' then 11 else group_order / 10 - 5 end so from library_items where program in ('TN', 'DGNL')) z
  where z.id = l.id;

  -- bốn đề cũ vào kho, không tự giao
  insert into library_items(program, group_label, group_order, part, part_order, assignment_id, auto_assign)
  select m.prog, 'Đề ' || lpad(m.so::text, 2, '0'), m.so * 10, case a.kind when 'homework' then 'Mock' else 'Practice' end, case a.kind when 'homework' then 1 else 2 end, m.id, false
  from m join assignments a on a.id = m.id where m.cu;
  insert into library_items(program, group_label, group_order, part, part_order, url, title, auto_assign)
  select 'TN', 'Đề 0' || i, i * 10, 'In-class', 9, 'https://gb-learninghub.com/ac12/w1' || i || '/ac12-1' || i || '-cu-inclass.html', 'AC12 · Đề 0' || i || ' · In-class', false from generate_series(1, 4) i;
  update week_materials set title = 'AC12 · Đề 0' || (regexp_match(title, 'Đề 1([1-4]) \(cũ\)'))[1] || ' · In-class' where title ~ '^AC12 · Đề 1[1-4] \(cũ\)';

  update exam_docs set group_label = 'Đề 11', group_order = 110, live = jsonb_set(live, '{title}', '"V-ACT - Đề 11"') where id = 141;

  select count(*) into n1 from submissions; select count(*) into c1 from assignment_classes;
  if n0 <> n1 or c0 <> c1 then raise exception 'lech_bai_nop_hoac_bai_giao'; end if;
end $$;
