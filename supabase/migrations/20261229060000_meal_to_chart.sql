-- 환자가 데스크의 QR로 식단을 입력하면 그 환자의 차트(clinic_records)에 바로 저장하는 기능
--
-- 환자는 로그인하지 않으므로 표를 직접 읽거나 쓸 수 없고, 아래 함수만 쓸 수 있음.
--   1. meal_intake_clinic   QR 번호 → 한의원 이름
--   2. find_intake_patient  차트번호 → 일부를 가린 이름(김○서)과 접수표
--   3. register_meals       접수표 + 식단 → 그 환자의 식단 기록으로 저장
-- 여러 번 실행해도 괜찮음.

-- 전에 안내한 접수번호 방식(20261229050000)을 실행했다면 정리. 실제로 쓰인 적은 없음
do $$ begin
  if to_regclass('public.meal_submissions') is not null then
    execute 'drop function if exists public.send_meals(text, text, jsonb)';
    execute 'drop table public.meal_submissions';
    if to_regclass('cron.job') is not null then
      execute 'select cron.unschedule(jobid) from cron.job where jobname = ''delete-old-meal-submissions''';
    end if;
  end if;
end $$;

-- 한의원마다 하나인 QR 번호
create table if not exists public.meal_intake_links (
  owner uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.meal_intake_links enable row level security;
revoke all on public.meal_intake_links from anon, authenticated;

-- 접수표: 이름을 확인한 뒤 2시간 동안 식단을 넣을 수 있음.
-- 없는 차트번호를 넣은 시도도 patient_id를 비워 적어 두고, 번호를 마구 넣어 보는 것을 막는 데 씀
create table if not exists public.meal_intake_tickets (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  patient_id text,
  meals int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists meal_intake_tickets_owner on public.meal_intake_tickets (owner, created_at);
alter table public.meal_intake_tickets enable row level security;
revoke all on public.meal_intake_tickets from anon, authenticated;

-- 새 식단이 들어온 시각. 원장 화면에 "새로 확인하라"고 알리는 용도이고 환자 정보는 없음
create table if not exists public.meal_intake_signals (
  owner uuid primary key references auth.users (id) on delete cascade,
  last_at timestamptz not null default now()
);
alter table public.meal_intake_signals enable row level security;
revoke all on public.meal_intake_signals from anon, authenticated;
grant select on public.meal_intake_signals to authenticated;
drop policy if exists "own clinic only" on public.meal_intake_signals;
create policy "own clinic only" on public.meal_intake_signals for select to authenticated
  using (owner = (select auth.uid()));
do $$ begin
  if not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'meal_intake_signals') then
    alter publication supabase_realtime add table public.meal_intake_signals;
  end if;
end $$;

-- 원장: 우리 한의원 QR 번호 받기. p_new가 true면 새 번호로 바꿔 이전 QR을 못 쓰게 함
create or replace function public.my_meal_intake_code(p_new boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  result text;
begin
  if me is null then raise exception 'login_required'; end if;
  insert into public.meal_intake_links (owner, code)
    values (me, encode(extensions.gen_random_bytes(10), 'hex'))
    on conflict (owner) do nothing;
  if p_new then
    update public.meal_intake_links
      set code = encode(extensions.gen_random_bytes(10), 'hex'), created_at = now() where owner = me;
  end if;
  select code into result from public.meal_intake_links where owner = me;
  return result;
end $$;

-- 환자: QR 번호로 한의원 이름 확인. 없는 번호면 null
create or replace function public.meal_intake_clinic(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(u.raw_user_meta_data ->> 'clinic_name', ''), '한의원')
  from public.meal_intake_links l join auth.users u on u.id = l.owner
  where l.code = p_code
$$;

-- 차트번호에서 숫자만 비교 (휴대폰 숫자판으로 입력하므로). 앱의 src/lib/chartNumber.ts와 같은 규칙
create or replace function public.chart_digits(p_chart text)
returns text language sql immutable set search_path = '' as $$
  select ltrim(regexp_replace(coalesce(p_chart, ''), '[^0-9]', '', 'g'), '0')
$$;

-- 환자: 차트번호로 자기 이름 확인. 맞는 환자가 없으면 null
create or replace function public.find_intake_patient(p_code text, p_chart text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  digits text := public.chart_digits(left(p_chart, 40));
  ids text[];
  full_name text;
  ticket uuid;
begin
  select owner into target from public.meal_intake_links where code = p_code;
  if target is null then raise exception 'unknown_code'; end if;

  perform pg_advisory_xact_lock(hashtext('meal_intake' || target::text));
  delete from public.meal_intake_tickets where owner = target and created_at < now() - interval '2 hours';
  -- 한 한의원에서 1시간 60번까지 (번호를 하나씩 넣어 환자를 알아내는 것을 막음)
  if (select count(*) from public.meal_intake_tickets
      where owner = target and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too_many';
  end if;

  if digits <> '' then
    select array_agg(id), min(btrim(data ->> 'name')) into ids, full_name from public.clinic_records
      where owner = target and kind = 'patient' and public.chart_digits(data ->> 'chartNumber') = digits;
  end if;
  -- 숫자가 같은 환자가 둘 이상이면 다른 사람 차트에 들어갈 수 있으므로 받지 않음
  if coalesce(cardinality(ids), 0) <> 1 then
    insert into public.meal_intake_tickets (owner) values (target);
    return null;
  end if;
  insert into public.meal_intake_tickets (owner, patient_id) values (target, ids[1]) returning id into ticket;
  return jsonb_build_object('ticket', ticket, 'name', case
    when char_length(full_name) <= 1 then '○'
    when char_length(full_name) = 2 then left(full_name, 1) || '○'
    else left(full_name, 1) || repeat('○', char_length(full_name) - 2) || right(full_name, 1) end);
end $$;

-- 0~20000 사이의 숫자만 통과
create or replace function public.meal_number(p jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'number' or (p #>> '{}')::numeric not between 0 and 20000 then
    raise exception 'bad_meals';
  end if;
  return p;
end $$;

-- 로그인하지 않은 사람이 보낸 식단이 원장 화면을 망가뜨리지 않도록, 아는 항목만 확인해서 옮김
create or replace function public.clean_meal(p jsonb)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  food jsonb;
  foods jsonb := '[]';
  micros jsonb;
  micro text;
  result jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object'
    or p ->> 'mealType' is null or p ->> 'mealType' not in ('아침', '점심', '저녁', '간식')
    or p ->> 'recordedAt' is null or p ->> 'recordedAt' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$'
    or jsonb_typeof(p -> 'aiFoods') is distinct from 'array' or jsonb_array_length(p -> 'aiFoods') > 40
    or p ->> 'imageUrl' is null or p ->> 'imageUrl' !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
  then raise exception 'bad_meals'; end if;
  begin
    perform (p ->> 'recordedAt')::timestamp;
  exception when others then raise exception 'bad_meals';
  end;

  for food in select value from jsonb_array_elements(p -> 'aiFoods') loop
    foods := foods || jsonb_build_object(
      'name', left(coalesce(food ->> 'name', ''), 60),
      'amount', left(coalesce(food ->> 'amount', ''), 60),
      'protein', public.meal_number(food -> 'protein'));
  end loop;
  result := jsonb_build_object(
    'recordedAt', p ->> 'recordedAt',
    'mealType', p ->> 'mealType',
    'foodName', left(coalesce(p ->> 'foodName', ''), 200),
    'imageUrl', p ->> 'imageUrl',
    'nutrition', jsonb_build_object(
      'protein', public.meal_number(p #> '{nutrition,protein}'),
      'carbs', public.meal_number(p #> '{nutrition,carbs}'),
      'fat', public.meal_number(p #> '{nutrition,fat}'),
      'calories', public.meal_number(p #> '{nutrition,calories}')),
    'aiFoods', foods,
    'people', public.meal_number(p -> 'people'),
    'source', 'ai-photo');
  if jsonb_typeof(p -> 'micros') = 'object' then
    micros := '{}';
    foreach micro in array array['fiber', 'calcium', 'iron', 'magnesium', 'sodium', 'vitaminC', 'vitaminD', 'vitaminB12'] loop
      micros := micros || jsonb_build_object(micro, public.meal_number(p -> 'micros' -> micro));
    end loop;
    result := result || jsonb_build_object('micros', micros);
  end if;
  if octet_length(result::text) > 190000 then raise exception 'bad_meals'; end if;
  return result;
end $$;

-- 환자: 확인한 환자의 차트에 식단 저장. 저장한 건수를 돌려줌
create or replace function public.register_meals(p_code text, p_ticket uuid, p_meals jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  patient text;
  amount int;
begin
  if p_meals is null or jsonb_typeof(p_meals) <> 'array' then raise exception 'bad_meals'; end if;
  amount := jsonb_array_length(p_meals);
  if amount not between 1 and 30 then raise exception 'bad_meals'; end if;

  -- QR을 새로 바꾸면 이전 QR로 받은 접수표도 쓸 수 없음
  select t.owner, t.patient_id into target, patient
    from public.meal_intake_tickets t join public.meal_intake_links l on l.owner = t.owner
    where t.id = p_ticket and l.code = p_code and t.patient_id is not null
      and t.created_at > now() - interval '2 hours';
  if target is null then raise exception 'expired'; end if;

  perform pg_advisory_xact_lock(hashtext('meal_intake' || target::text));
  -- 한 한의원에 2시간 300건까지 (장난으로 차트를 채우는 것을 막음)
  if (select sum(meals) from public.meal_intake_tickets
      where owner = target and created_at > now() - interval '2 hours') + amount > 300 then
    raise exception 'too_many';
  end if;
  update public.meal_intake_tickets set meals = meals + amount where id = p_ticket;

  insert into public.clinic_records (owner, kind, id, data)
    select target, 'meal', m.id, public.clean_meal(m.value) || jsonb_build_object(
      'id', m.id, 'patientId', patient,
      'registeredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    from (select 'M-' || gen_random_uuid() as id, value from jsonb_array_elements(p_meals)) m;
  insert into public.meal_intake_signals (owner) values (target)
    on conflict (owner) do update set last_at = clock_timestamp();
  return amount;
end $$;

revoke all on function public.my_meal_intake_code(boolean) from public, anon;
revoke all on function public.meal_intake_clinic(text) from public;
revoke all on function public.find_intake_patient(text, text) from public;
revoke all on function public.register_meals(text, uuid, jsonb) from public;
revoke all on function public.chart_digits(text) from public, anon, authenticated;
revoke all on function public.meal_number(jsonb) from public, anon, authenticated;
revoke all on function public.clean_meal(jsonb) from public, anon, authenticated;
grant execute on function public.my_meal_intake_code(boolean) to authenticated;
grant execute on function public.meal_intake_clinic(text) to anon, authenticated;
grant execute on function public.find_intake_patient(text, text) to anon, authenticated;
grant execute on function public.register_meals(text, uuid, jsonb) to anon, authenticated;
