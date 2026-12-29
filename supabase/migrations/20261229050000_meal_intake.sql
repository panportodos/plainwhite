-- 환자가 대기실에서 QR로 보낸 식단을 그 한의원 원장이 바로 보는 기능
--
-- 환자는 로그인하지 않으므로 표를 직접 읽거나 쓸 수 없고, 아래 함수로 보내기만 할 수 있음.
-- 보낸 식단은 7일 뒤 지워짐 (원장이 환자 기록에 저장한 것은 clinic_records에 남음)

-- 한의원마다 하나인 QR 번호. 이 번호를 아는 사람은 그 한의원으로 식단을 보낼 수 있음
create table public.meal_intake_links (
  owner uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.meal_intake_links enable row level security;
revoke all on public.meal_intake_links from anon, authenticated;

create table public.meal_submissions (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  visit_label text not null check (char_length(visit_label) between 1 and 20),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 500000),
  created_at timestamptz not null default now()
);
create index meal_submissions_owner on public.meal_submissions (owner, created_at desc);
create index meal_submissions_created_at on public.meal_submissions (created_at);

-- 로그인한 원장은 자기 한의원에 온 식단만 보고 지울 수 있음
alter table public.meal_submissions enable row level security;
revoke all on public.meal_submissions from anon, authenticated;
grant select, delete on public.meal_submissions to authenticated;
create policy "own clinic read" on public.meal_submissions for select to authenticated
  using (owner = (select auth.uid()) and created_at > now() - interval '7 days');
create policy "own clinic delete" on public.meal_submissions for delete to authenticated
  using (owner = (select auth.uid()));

-- 원장: 우리 한의원 QR 번호 받기. p_new가 true면 새 번호로 바꿔 이전 QR을 못 쓰게 함
create function public.my_meal_intake_code(p_new boolean default false)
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
revoke all on function public.my_meal_intake_code(boolean) from public, anon;
grant execute on function public.my_meal_intake_code(boolean) to authenticated;

-- 환자: QR 번호로 한의원 이름 확인. 없는 번호면 null
create function public.meal_intake_clinic(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(u.raw_user_meta_data ->> 'clinic_name', ''), '한의원')
  from public.meal_intake_links l join auth.users u on u.id = l.owner
  where l.code = p_code
$$;

-- 환자: 식단 보내기. 보낸 건수를 돌려줌
create function public.send_meals(p_code text, p_visit text, p_meals jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  visit text := btrim(coalesce(p_visit, ''));
  amount int;
begin
  select owner into target from public.meal_intake_links where code = p_code;
  if target is null then raise exception 'unknown_code'; end if;
  if char_length(visit) not between 1 and 20 then raise exception 'bad_visit'; end if;
  if p_meals is null or jsonb_typeof(p_meals) <> 'array' then raise exception 'bad_meals'; end if;
  amount := jsonb_array_length(p_meals);
  if amount not between 1 and 30 then raise exception 'bad_meals'; end if;

  -- 한 한의원에 1시간 200건까지 (장난으로 화면을 채우는 것을 막음)
  perform pg_advisory_xact_lock(hashtext('meal_submissions' || target::text));
  if (select count(*) from public.meal_submissions
      where owner = target and created_at > now() - interval '1 hour') + amount > 200 then
    raise exception 'too_many';
  end if;

  insert into public.meal_submissions (owner, visit_label, data)
    select target, visit, value from jsonb_array_elements(p_meals);
  return amount;
end $$;
revoke all on function public.meal_intake_clinic(text) from public;
revoke all on function public.send_meals(text, text, jsonb) from public;
grant execute on function public.meal_intake_clinic(text) to anon, authenticated;
grant execute on function public.send_meals(text, text, jsonb) to anon, authenticated;

-- 새 식단이 오면 원장 화면에 바로 알림 (위의 접근 규칙이 그대로 적용됨)
alter publication supabase_realtime add table public.meal_submissions;

-- 매일 새벽 3시(한국 시간)에 7일 지난 식단을 지움
create extension if not exists pg_cron;
select cron.schedule('delete-old-meal-submissions', '0 18 * * *',
  $$delete from public.meal_submissions where created_at < now() - interval '7 days'$$);
