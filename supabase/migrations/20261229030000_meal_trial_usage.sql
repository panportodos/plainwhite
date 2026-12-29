-- 식단 사진 체험(QR)의 사용 횟수. 사진이나 결과는 저장하지 않고 횟수만 셈
create table public.meal_trial_usage (
  id bigint generated always as identity primary key,
  visitor text not null, -- 인터넷 주소를 알아볼 수 없게 바꾼 값
  used_at timestamptz not null default now()
);
create index meal_trial_usage_used_at on public.meal_trial_usage (used_at);

-- 정책이 없으므로 브라우저에서는 아무도 읽거나 쓸 수 없음. 서버 기능만 아래 함수로 사용
alter table public.meal_trial_usage enable row level security;
revoke all on public.meal_trial_usage from anon, authenticated;

create function public.take_meal_trial_slot(p_visitor text, p_daily_limit int, p_visitor_limit int)
returns text language plpgsql set search_path = '' as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
begin
  -- 동시에 들어온 요청이 제한을 넘지 못하도록 한 번에 하나씩 셈
  perform pg_advisory_xact_lock(hashtext('meal_trial_usage'));
  delete from public.meal_trial_usage where used_at < now() - interval '2 days';
  if (select count(*) from public.meal_trial_usage where used_at >= day_start) >= p_daily_limit then
    return 'daily_limit';
  end if;
  if (select count(*) from public.meal_trial_usage
      where visitor = p_visitor and used_at > now() - interval '1 hour') >= p_visitor_limit then
    return 'visitor_limit';
  end if;
  insert into public.meal_trial_usage (visitor) values (p_visitor);
  return 'ok';
end $$;
revoke all on function public.take_meal_trial_slot(text, int, int) from public, anon, authenticated;
grant execute on function public.take_meal_trial_slot(text, int, int) to service_role;
grant select, insert, delete on public.meal_trial_usage to service_role;
