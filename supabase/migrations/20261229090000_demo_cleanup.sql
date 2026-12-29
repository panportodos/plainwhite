-- 예시 계정은 둘러보는 브라우저마다 익명 계정을 하나씩 만듦.
-- 30일 동안 쓰지 않은 익명 계정과 그 기록을 매일 새벽 4시(한국 시간)에 지움.
-- 이메일로 가입한 한의원 계정(is_anonymous = false)은 절대 지우지 않음. 여러 번 실행해도 괜찮음.
create extension if not exists pg_cron;

create or replace function public.delete_old_demo_accounts()
returns void language sql set search_path = '' as $$
  delete from auth.users u
  where u.is_anonymous
    and u.created_at < now() - interval '30 days'
    and not exists (
      select 1 from public.clinic_records r where r.owner = u.id and r.updated_at > now() - interval '30 days')
$$;
revoke all on function public.delete_old_demo_accounts() from public, anon, authenticated;

select cron.schedule('delete-old-demo-accounts', '0 19 * * *', 'select public.delete_old_demo_accounts()');
