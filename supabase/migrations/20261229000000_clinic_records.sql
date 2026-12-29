-- 한의원별 기록 (환자, 인바디, 식단, 일정, 설정)
-- 기록 한 건이 한 줄이고, 내용은 앱의 데이터 모양 그대로 data에 들어감
create table public.clinic_records (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('patient', 'inbody', 'meal', 'schedule', 'settings')),
  id text not null check (char_length(id) between 1 and 100),
  data jsonb not null check (octet_length(data::text) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner, kind, id)
);

-- 로그인한 원장은 자기 한의원 기록만 읽고 쓸 수 있음. 로그인하지 않으면 아무것도 볼 수 없음
alter table public.clinic_records enable row level security;
revoke all on public.clinic_records from anon, authenticated;
grant select, insert, update, delete on public.clinic_records to authenticated;

create policy "own clinic only" on public.clinic_records
  for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

create trigger clinic_records_touch before update on public.clinic_records
  for each row execute function public.touch_updated_at();
