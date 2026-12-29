-- 데스크 직원이 인바디 QR로 종이를 찍어 올리면 그 환자의 기록(clinic_records)에 바로 저장하는 기능
--
-- 20261229070000_meal_intake.sql을 먼저 설치해야 함 (meal_number, meal_intake_signals를 함께 씀).
-- 식단 QR과 번호가 다르므로, 환자용 식단 QR을 가진 사람은 인바디를 올릴 수 없음.
-- 이미 등록된 환자인지는 어떤 경우에도 알려 주지 않음.
-- 여러 번 실행해도 괜찮음.

-- 한의원마다 하나인 인바디 QR 번호
create table if not exists public.inbody_intake_links (
  owner uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.inbody_intake_links enable row level security;
revoke all on public.inbody_intake_links from anon, authenticated;

-- 언제 사진을 읽고(photo) 저장했는지(save)만 적어 두고 횟수 제한에 씀. owner가 비어 있으면 예시 계정. 2일이 지나면 지움
create table if not exists public.inbody_intake_log (
  id bigint generated always as identity primary key,
  owner uuid references auth.users (id) on delete cascade,
  kind text not null check (kind in ('photo', 'save')),
  created_at timestamptz not null default now()
);
create index if not exists inbody_intake_log_created on public.inbody_intake_log (created_at);
alter table public.inbody_intake_log enable row level security;
revoke all on public.inbody_intake_log from anon, authenticated;

-- 원장: 우리 한의원 인바디 QR 번호 받기. p_new가 true면 새 번호로 바꿔 이전 QR을 못 쓰게 함
create or replace function public.my_inbody_intake_code(p_new boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  result text;
begin
  if me is null then raise exception 'login_required'; end if;
  insert into public.inbody_intake_links (owner, code)
    values (me, encode(extensions.gen_random_bytes(10), 'hex'))
    on conflict (owner) do nothing;
  if p_new then
    update public.inbody_intake_links
      set code = encode(extensions.gen_random_bytes(10), 'hex'), created_at = now() where owner = me;
  end if;
  select code into result from public.inbody_intake_links where owner = me;
  return result;
end $$;

-- 데스크: QR 번호로 한의원 이름 확인. 없는 번호면 null
create or replace function public.inbody_intake_clinic(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(u.raw_user_meta_data ->> 'clinic_name', ''), '한의원')
  from public.inbody_intake_links l join auth.users u on u.id = l.owner
  where l.code = p_code
$$;

-- 서버 기능(inbody-photo): 사진을 읽기 전에 QR 번호와 횟수 확인
-- 하루(24시간)에 한의원마다 100장, 전체 300장까지.
-- 예시 계정은 누구나 얼마든지 만들 수 있으므로 모두 합해 50장까지
create or replace function public.take_inbody_photo_slot(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  since timestamptz := now() - interval '1 day';
  clinic_limit int := 100;
  is_demo boolean := p_code is not distinct from 'demo';
begin
  if not is_demo then
    select l.owner, coalesce(u.is_anonymous, false) into target, is_demo
      from public.inbody_intake_links l join auth.users u on u.id = l.owner where l.code = p_code;
    if target is null then return 'unknown_code'; end if;
  end if;
  if is_demo then
    target := null;
    clinic_limit := 50;
  end if;
  perform pg_advisory_xact_lock(hashtext('inbody_photo'));
  delete from public.inbody_intake_log where created_at < now() - interval '2 days';
  if (select count(*) from public.inbody_intake_log where kind = 'photo' and created_at > since) >= 300
    or (select count(*) from public.inbody_intake_log
        where kind = 'photo' and created_at > since and owner is not distinct from target)
      >= clinic_limit then
    return 'too_many';
  end if;
  insert into public.inbody_intake_log (owner, kind) values (target, 'photo');
  return 'ok';
end $$;

-- 데스크: 검사 저장. 이름과 생년월일이 같은 환자가 있으면 그 환자에게, 없으면 새 환자로 등록해서 저장함.
-- 이미 있는 환자의 정보는 바꾸지 않음 (최신 체중과 체성분은 앱이 인바디 기록에서 계산함)
create or replace function public.register_inbody(p_code text, p_person jsonb, p_test jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  patient text;
  today date := (now() at time zone 'Asia/Seoul')::date;
  full_name text := btrim(regexp_replace(coalesce(p_person ->> 'name', ''), '\s+', ' ', 'g'));
  sex text := coalesce(p_person ->> 'gender', '');
  birth date;
  tested date;
  height numeric;
  item text;
  amount numeric;
  test jsonb := '{}';
begin
  if char_length(full_name) not between 1 and 30 or sex not in ('', '남', '여')
    or p_person ->> 'birthDate' is null or p_person ->> 'birthDate' !~ '^\d{4}-\d{2}-\d{2}$'
  then raise exception 'bad_person'; end if;
  if p_test ->> 'testedAt' is null or p_test ->> 'testedAt' !~ '^\d{4}-\d{2}-\d{2}$'
    or p_test ->> 'key' is null or p_test ->> 'key' !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  then raise exception 'bad_test'; end if;
  begin
    birth := (p_person ->> 'birthDate')::date;
    height := (public.meal_number(p_person -> 'height') #>> '{}')::numeric;
  exception when others then raise exception 'bad_person';
  end;
  begin
    tested := (p_test ->> 'testedAt')::date;
    foreach item in array array['weight', 'skeletalMuscle', 'protein', 'bodyFat', 'bodyFatPercent', 'bmi',
      'bodyWater', 'bmr', 'visceralFat', 'score'] loop
      amount := (public.meal_number(p_test -> item) #>> '{}')::numeric;
      test := test || jsonb_build_object(item, amount);
    end loop;
  exception when others then raise exception 'bad_test';
  end;
  if birth not between date '1900-01-01' and today or height not between 50 and 250 then
    raise exception 'bad_person';
  end if;
  if tested not between greatest(birth, date '2000-01-01') and today
    or (test ->> 'weight')::numeric not between 10 and 300
    or (test ->> 'skeletalMuscle')::numeric not between 1 and (test ->> 'weight')::numeric
    or (test ->> 'protein')::numeric not between 0.5 and (test ->> 'weight')::numeric
    or (test ->> 'bodyFat')::numeric not between 0.1 and (test ->> 'weight')::numeric
    or (test ->> 'bodyFatPercent')::numeric not between 0.1 and 90
    or (test ->> 'bmi')::numeric not between 5 and 100
  then raise exception 'bad_test'; end if;

  select owner into target from public.inbody_intake_links where code = p_code;
  if target is null then raise exception 'unknown_code'; end if;

  -- 한 한의원에 1시간 120건까지. 식단 QR과 같은 잠금을 써서 같은 환자가 두 번 등록되지 않게 함
  perform pg_advisory_xact_lock(hashtext('meal_intake' || target::text));
  if (select count(*) from public.inbody_intake_log
      where owner = target and kind = 'save' and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'too_many';
  end if;
  insert into public.inbody_intake_log (owner, kind) values (target, 'save');

  select id into patient from public.clinic_records
    where owner = target and kind = 'patient' and data ->> 'birthDate' = birth::text
      and regexp_replace(data ->> 'name', '\s', '', 'g') = replace(full_name, ' ', '')
    order by created_at, id limit 1;
  if patient is null then
    patient := 'P-' || gen_random_uuid();
    -- 앱의 src/lib/qrPatient.ts와 같은 모양
    insert into public.clinic_records (owner, kind, id, data) values (target, 'patient', patient, jsonb_build_object(
      'id', patient, 'name', full_name, 'birthDate', birth::text,
      'age', extract(year from age(today, birth))::int, 'gender', sex, 'chartNumber', '',
      'height', height, 'weight', test -> 'weight', 'bmi', test -> 'bmi',
      'constitution', '', 'productName', '', 'adherenceRate', 0, 'takingDays', 0, 'status', '신규',
      'dietPattern', jsonb_build_object('animalProtein', 0, 'plantProtein', 0, 'carbs', 0, 'fat', 0),
      'latestBia', jsonb_build_object(
        'skeletalMuscle', 0, 'bodyFat', 0, 'bodyFatPercent', 0, 'bmr', 0, 'bodyWater', 0, 'visceralFat', 0),
      'proteinChange', 0, 'lastTestDate', '', 'registeredAt', today::text, 'registeredBy', 'qr'));
  end if;

  -- 같은 종이를 두 번 찍어 올리면 한 번만 저장
  if not exists (select 1 from public.clinic_records where owner = target and kind = 'inbody'
      and data ->> 'patientId' = patient and data ->> 'testedAt' = tested::text and data @> test) then
    insert into public.clinic_records (owner, kind, id, data)
      values (target, 'inbody', 'IB-' || (p_test ->> 'key'), test || jsonb_build_object(
        'id', 'IB-' || (p_test ->> 'key'), 'patientId', patient, 'testedAt', tested::text,
        'registeredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))
      on conflict (owner, kind, id) do nothing;
  end if;
  insert into public.meal_intake_signals (owner) values (target)
    on conflict (owner) do update set last_at = clock_timestamp();
end $$;

revoke all on function public.my_inbody_intake_code(boolean) from public, anon;
revoke all on function public.inbody_intake_clinic(text) from public;
revoke all on function public.take_inbody_photo_slot(text) from public, anon, authenticated;
revoke all on function public.register_inbody(text, jsonb, jsonb) from public;
grant execute on function public.my_inbody_intake_code(boolean) to authenticated;
grant execute on function public.inbody_intake_clinic(text) to anon, authenticated;
grant execute on function public.take_inbody_photo_slot(text) to service_role;
grant execute on function public.register_inbody(text, jsonb, jsonb) to anon, authenticated;
