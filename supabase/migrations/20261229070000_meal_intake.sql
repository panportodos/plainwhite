-- 환자가 한의원 QR로 이름, 생년월일, 키, 몸무게와 식단을 입력하면 그 환자의 기록(clinic_records)에 바로 저장하는 기능
--
-- 환자는 로그인하지 않으므로 표를 직접 읽거나 쓸 수 없고, 아래 두 함수만 쓸 수 있음.
--   1. meal_intake_clinic   QR 번호 → 한의원 이름
--   2. register_meals       입력한 사람 + 식단 → 저장 (정보만 적은 때에는 식단 없이 불러 환자만 등록)
-- 이미 등록된 환자인지는 어떤 경우에도 알려 주지 않음 (모르는 사람이 환자를 알아낼 수 없도록).
-- 여러 번 실행해도 괜찮음.

-- 전에 안내한 접수번호 방식과 차트번호 방식의 SQL을 실행했다면 정리. 둘 다 실제로 쓰인 적은 없음
drop function if exists public.send_meals(text, text, jsonb);
drop function if exists public.find_intake_patient(text, text);
drop function if exists public.register_meals(text, uuid, jsonb);
drop function if exists public.chart_digits(text);
drop table if exists public.meal_submissions;
drop table if exists public.meal_intake_tickets;
do $$ begin
  if to_regclass('cron.job') is not null then
    execute 'select cron.unschedule(jobid) from cron.job where jobname = ''delete-old-meal-submissions''';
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

-- 언제 몇 건이 들어왔는지만 적어 두고, 장난으로 기록을 채우는 것을 막는 데 씀. 2시간이 지나면 지움
create table if not exists public.meal_intake_log (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  meals int not null,
  created_at timestamptz not null default now()
);
create index if not exists meal_intake_log_owner on public.meal_intake_log (owner, created_at);
alter table public.meal_intake_log enable row level security;
revoke all on public.meal_intake_log from anon, authenticated;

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
    or p ->> 'key' is null or p ->> 'key' !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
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

-- 환자: 등록과 식단 저장. 이름과 생년월일이 같은 환자가 있으면 그 환자에게, 없으면 새 환자로 등록해서 저장함.
-- 어느 쪽이었는지는 돌려주지 않고 건수만 돌려줌.
-- 이미 있는 환자의 키와 몸무게는 바꾸지 않고, 입력한 값은 식단 기록의 reported에 남김
create or replace function public.register_meals(p_code text, p_person jsonb, p_meals jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  patient text;
  amount int;
  today date := (now() at time zone 'Asia/Seoul')::date;
  full_name text := btrim(regexp_replace(coalesce(p_person ->> 'name', ''), '\s+', ' ', 'g'));
  birth date;
  years int;
  height numeric;
  weight numeric;
begin
  if p_meals is null or jsonb_typeof(p_meals) <> 'array' then raise exception 'bad_meals'; end if;
  amount := jsonb_array_length(p_meals);
  if amount > 30 then raise exception 'bad_meals'; end if;

  if char_length(full_name) not between 1 and 30 or p_person ->> 'birthDate' is null
    or p_person ->> 'birthDate' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'bad_person'; end if;
  begin
    birth := (p_person ->> 'birthDate')::date;
  exception when others then raise exception 'bad_person';
  end;
  if birth not between date '1900-01-01' and today then raise exception 'bad_person'; end if;
  years := extract(year from age(today, birth));
  -- 만 14세 미만은 보호자 동의가 필요하므로 이 화면으로 받지 않음
  if years < 14 then raise exception 'too_young'; end if;
  height := (public.meal_number(p_person -> 'height') #>> '{}')::numeric;
  weight := (public.meal_number(p_person -> 'weight') #>> '{}')::numeric;
  if height not between 50 and 250 or weight not between 10 and 300 then raise exception 'bad_person'; end if;

  select owner into target from public.meal_intake_links where code = p_code;
  if target is null then raise exception 'unknown_code'; end if;

  -- 한 한의원에 1시간 120번(한 사람이 보통 두 번), 2시간 식단 300건까지
  perform pg_advisory_xact_lock(hashtext('meal_intake' || target::text));
  delete from public.meal_intake_log where owner = target and created_at < now() - interval '2 hours';
  if (select count(*) from public.meal_intake_log where owner = target and created_at > now() - interval '1 hour') >= 120
    or (select coalesce(sum(meals), 0) from public.meal_intake_log where owner = target) + amount > 300 then
    raise exception 'too_many';
  end if;
  insert into public.meal_intake_log (owner, meals) values (target, amount);

  select id into patient from public.clinic_records
    where owner = target and kind = 'patient' and data ->> 'birthDate' = birth::text
      and regexp_replace(data ->> 'name', '\s', '', 'g') = replace(full_name, ' ', '')
    order by created_at, id limit 1;
  if patient is null then
    patient := 'P-' || gen_random_uuid();
    -- 앱의 src/lib/qrPatient.ts와 같은 모양
    insert into public.clinic_records (owner, kind, id, data) values (target, 'patient', patient, jsonb_build_object(
      'id', patient, 'name', full_name, 'birthDate', birth::text, 'age', years, 'gender', '', 'chartNumber', '',
      'height', height, 'weight', weight, 'bmi', round(weight / (height / 100) ^ 2, 1),
      'constitution', '', 'productName', '', 'adherenceRate', 0, 'takingDays', 0, 'status', '신규',
      'dietPattern', jsonb_build_object('animalProtein', 0, 'plantProtein', 0, 'carbs', 0, 'fat', 0),
      'latestBia', jsonb_build_object(
        'skeletalMuscle', 0, 'bodyFat', 0, 'bodyFatPercent', 0, 'bmr', 0, 'bodyWater', 0, 'visceralFat', 0),
      'proteinChange', 0, 'lastTestDate', '', 'registeredAt', today::text, 'registeredBy', 'qr'));
  end if;

  -- key는 환자 화면이 식단마다 정한 번호. 인터넷이 끊겨 다시 보내도 두 번 저장되지 않음
  insert into public.clinic_records (owner, kind, id, data)
    select target, 'meal', m.id, public.clean_meal(m.value) || jsonb_build_object(
      'id', m.id, 'patientId', patient,
      'registeredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'reported', jsonb_build_object('height', height, 'weight', weight))
    from (select 'M-' || (value ->> 'key') as id, value from jsonb_array_elements(p_meals)) m
    on conflict (owner, kind, id) do nothing;
  insert into public.meal_intake_signals (owner) values (target)
    on conflict (owner) do update set last_at = clock_timestamp();
  return amount;
end $$;

revoke all on function public.my_meal_intake_code(boolean) from public, anon;
revoke all on function public.meal_intake_clinic(text) from public;
revoke all on function public.register_meals(text, jsonb, jsonb) from public;
revoke all on function public.meal_number(jsonb) from public, anon, authenticated;
revoke all on function public.clean_meal(jsonb) from public, anon, authenticated;
grant execute on function public.my_meal_intake_code(boolean) to authenticated;
grant execute on function public.meal_intake_clinic(text) to anon, authenticated;
grant execute on function public.register_meals(text, jsonb, jsonb) to anon, authenticated;
