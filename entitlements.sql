-- Structure Essencial: execute somente no projeto Supabase independente.
begin;
create table if not exists public.essencial_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.essencial_access enable row level security;
revoke all on table public.essencial_access from anon, authenticated;
grant select on table public.essencial_access to authenticated;
drop policy if exists "essencial_read_own" on public.essencial_access;
create policy "essencial_read_own"
on public.essencial_access for select to authenticated
using ((select auth.uid()) = user_id);
commit;

-- LIBERAÇÃO MANUAL (execute separadamente depois de cadastrar o usuário).
-- Substitua o e-mail abaixo pelo e-mail confirmado do comprador.
-- insert into public.essencial_access(user_id, active, updated_at)
-- select id, true, now() from auth.users
-- where lower(email) = lower('comprador@exemplo.com') and email_confirmed_at is not null
-- on conflict (user_id) do update set active = true, updated_at = now();

-- REVOGAÇÃO MANUAL (ex.: reembolso).
-- update public.essencial_access set active = false, updated_at = now()
-- where user_id in (select id from auth.users where lower(email) = lower('comprador@exemplo.com'));
