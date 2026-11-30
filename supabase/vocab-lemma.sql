-- Quy đổi từ về nguyên mẫu khi học sinh tự thêm từ (student_vocab_add, source = 'self').
-- Đã áp dụng vào Supabase bằng migration "vocab_lemma_on_self_add". File này chỉ để lưu lại.
-- Nguyên tắc: không chắc thì KHÔNG đổi, giữ đúng chữ học sinh gõ và gắn "[cần duyệt]" vào note của dòng trong vocab_bank.

create or replace function public.vocab_lemma(p_key text, p_pos text)
returns table(lemma text, form_note text, flag text)
language plpgsql stable set search_path to 'public'
as $$
declare
  k text := lower(btrim(coalesce(p_key,'')));
  ps text := lower(btrim(coalesce(p_pos,'')));
  cls text;
  amb text[] := array['left','found','saw','bound','ground','established','committed','estimated','manufacturing'];
  keep_ing text[] := array['sightseeing','bring','sing','ring','swing','sting','spring','string','cling','fling','wring','king','thing','something','anything','nothing','everything','evening','morning','building','meeting','wedding','painting','feeling','ceiling','clothing','training','housing','heading','warning','opening','beginning'];
  base_ed text[] := array['need','feed','seed','speed','proceed','succeed','exceed','bleed','breed','embed','shed','weed','heed','bed','red','hundred','sacred','naked','wicked','kindred'];
  noun_keep text[] := array['credentials','customs','analytics','species','amenities','utilities','news','series','means','headquarters','clothes','goods','savings','earnings','surroundings','belongings','outskirts','premises','thanks','congratulations','glasses','scissors','pants','jeans','trousers','shorts','facilities','groceries','finances','people','data','media','police','cattle','staff'];
  noun_bl text[] := array['gas','atlas','bias','canvas','alias','lens','chaos','cosmos','pathos','ethos','bus','plus','yes','this','his','its','as','us','is','was','has','does','always','perhaps'];
  irr_pl jsonb := '{"children":"child","men":"man","women":"woman","feet":"foot","teeth":"tooth","mice":"mouse","criteria":"criterion","phenomena":"phenomenon","analyses":"analysis","crises":"crisis","hypotheses":"hypothesis","theses":"thesis","lives":"life","wives":"wife","knives":"knife","wolves":"wolf","halves":"half","shelves":"shelf","thieves":"thief","loaves":"loaf"}';
  irr jsonb := '{"went":"go","gone":"go","was":"be","were":"be","been":"be","had":"have","did":"do","done":"do","made":"make","said":"say","took":"take","taken":"take","came":"come","got":"get","gotten":"get","gave":"give","given":"give","knew":"know","known":"know","thought":"think","brought":"bring","bought":"buy","built":"build","ran":"run","began":"begin","begun":"begin","wrote":"write","written":"write","spoke":"speak","spoken":"speak","chose":"choose","chosen":"choose","broke":"break","broken":"break","drove":"drive","driven":"drive","ate":"eat","eaten":"eat","fell":"fall","fallen":"fall","kept":"keep","held":"hold","told":"tell","sold":"sell","paid":"pay","met":"meet","sat":"sit","stood":"stand","lost":"lose","won":"win","understood":"understand","taught":"teach","caught":"catch","fought":"fight","sent":"send","spent":"spend","led":"lead","grew":"grow","grown":"grow","drew":"draw","drawn":"draw","threw":"throw","thrown":"throw","wore":"wear","worn":"wear","rose":"rise","risen":"rise","rode":"ride","ridden":"ride","flew":"fly","flown":"fly","sang":"sing","sung":"sing","swam":"swim","swum":"swim","drank":"drink","drunk":"drink","became":"become","forgot":"forget","forgotten":"forget","hid":"hide","hidden":"hide","shook":"shake","shaken":"shake","woke":"wake","woken":"wake","blew":"blow","blown":"blow","felt":"feel","seen":"see","slept":"sleep","left":"leave","found":"find","saw":"see"}';
  irr_safe text[] := array['went','gone','ate','eaten','taken','took','given','gave','written','wrote','spoken','spoke','chosen','chose','broken','driven','fallen','forgotten','forgot','begun','began','grown','flown','drawn','thrown','shaken','hidden','ridden','risen','swum','became','understood','taught','caught','fought','brought','bought','thought','knew','known','seen','done','gotten'];
  stem text; cand text[]; hits text[]; c text; r text; sfx text;
begin
  lemma := k; form_note := null; flag := null;
  if k !~ '^[a-z]+$' or length(k) < 3 then return next; return; end if;
  cls := case when ps in ('v','verb') then 'v' when ps in ('n','noun') then 'n'
              when ps in ('adj','adjective','adv','adverb','prep','preposition','conj','conjunction','pron','pronoun','phrase','idiom','n.phr','v.phr') then 'x'
              else '' end;
  if cls in ('x') then return next; return; end if;

  -- từ nhập nhằng: không tự đổi, báo giáo viên duyệt
  if k = any(amb) then
    if cls = 'n' then return next; return; end if;
    flag := 'nhập nhằng, có thể là động từ chia hoặc từ khác'; return next; return;
  end if;

  -- ===== động từ (hoặc chưa rõ loại từ) =====
  if cls in ('v','') then
    if k = any(keep_ing) or k = any(base_ed) then return next; return; end if;
    -- bất quy tắc
    if irr ? k and (cls = 'v' or k = any(irr_safe)) then
      lemma := irr->>k; form_note := 'Dạng gặp: ' || k; return next; return;
    end if;
    if k ~ 'ing$' and length(k) > 5 then sfx := 'ing'; stem := left(k, length(k) - 3);
    elsif k ~ 'ed$' and length(k) > 4 then sfx := 'ed'; stem := left(k, length(k) - 2);
    else return next; return; end if;

    -- ứng viên theo mẫu chắc chắn
    r := null;
    if sfx = 'ed' and k ~ '[^aeiou]ied$' then r := left(k, length(k) - 3) || 'y';
    elsif sfx = 'ed' and k ~ '(ee|ye)d$' then r := left(k, length(k) - 1);
    elsif stem ~ '([bdgmnprt])\1$' and stem !~ '^(add|egg|err|odd|inn|ebb)$' then r := left(stem, length(stem) - 1);
    elsif stem ~ 'creat$' or stem ~ '(tast|wast|past|bast)$' then r := stem || 'e';
    elsif stem ~ '[bcdfgkpstz]l$' then r := stem || 'e';
    elsif stem ~ '(rg|dg|nc|rc|lc|ps|ns|ls|v|c|u)$' or stem ~ '[^z]z$' then r := stem || 'e';
    elsif stem ~ '[^aeiou](at|ut)$' then r := stem || 'e';
    elsif stem ~ '(ng|th|rs)$' then r := null;
    elsif stem ~ '[aeiou][aeiou][^aeious]$' or stem ~ '[wxy]$' or stem ~ '[aeio]$' then r := stem;
    elsif stem ~ '[^aeiou][^aeiou]$' then r := stem;
    elsif stem ~ '(en|er|el|ion)$' and stem !~ '(conven|interven|interfer|adher|coher)$' then r := stem;
    end if;

    -- bằng chứng từ kho từ: ưu tiên nếu có đúng một ứng viên đã có trong kho
    cand := array[stem, stem || 'e'];
    if stem ~ '([a-z])\1$' then cand := cand || left(stem, length(stem) - 1); end if;
    if k ~ '[^aeiou]ied$' then cand := cand || (left(k, length(k) - 3) || 'y'); end if;
    hits := array(select distinct x from unnest(cand) x where exists (select 1 from public.vocab_bank where word_key = x and pos in ('v','verb','')));
    if cardinality(hits) = 1 then r := hits[1];
    elsif cardinality(hits) > 1 and (r is null or not (r = any(hits))) then r := null; end if;

    if r is null then
      if cls = 'v' then flag := 'chưa chắc nguyên mẫu của "' || k || '"'; end if;
      if cls = '' and cardinality(hits) > 0 then flag := 'chưa rõ loại từ, có thể là dạng chia của "' || hits[1] || '"'; end if;
      return next; return;
    end if;
    if cls = '' and cardinality(hits) = 0 then return next; return; end if;  -- chưa rõ loại từ và không có bằng chứng: giữ nguyên
    if cls = '' and cardinality(hits) > 0 then flag := 'chưa rõ loại từ, có thể là dạng chia của "' || r || '"'; return next; return; end if;
    lemma := r; form_note := 'Dạng gặp: ' || k; return next; return;
  end if;

  -- ===== danh từ số nhiều → số ít =====
  if cls = 'n' then
    if k = any(noun_keep) or k = any(noun_bl) or k !~ 's$' or k ~ '(ss|us|is|ics)$' then
      if irr_pl ? k then lemma := irr_pl->>k; form_note := 'Số nhiều: ' || k; end if;
      return next; return;
    end if;
    if irr_pl ? k then lemma := irr_pl->>k; form_note := 'Số nhiều: ' || k; return next; return; end if;
    r := null;
    if k ~ '^[a-z]ies$' or k ~ '(movies|cookies|calories|selfies|rookies|zombies|goodies|brownies|hoodies|newbies|smoothies)$' then r := left(k, length(k) - 1);
    elsif k ~ '[^aeiou]ies$' then r := left(k, length(k) - 3) || 'y';
    elsif k ~ 'zzes$' then r := left(k, length(k) - 3);
    elsif k ~ 'aches$' then r := null;
    elsif k ~ '(ch|sh|x)es$' then r := left(k, length(k) - 2);
    elsif k ~ '(ses|oes|ves|zes)$' then
      hits := array(select distinct x from unnest(array[left(k, length(k) - 1), left(k, length(k) - 2)]) x where exists (select 1 from public.vocab_bank where word_key = x));
      r := case when cardinality(hits) = 1 then hits[1] else null end;
    else r := left(k, length(k) - 1);
    end if;
    if r is null then flag := 'chưa chắc số ít của "' || k || '"'; return next; return; end if;
    lemma := r; form_note := 'Số nhiều: ' || k; return next; return;
  end if;
  return next;
end $$;
