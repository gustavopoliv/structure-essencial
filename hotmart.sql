-- Execute SOMENTE no Supabase separado do Structure Essencial.
-- Não modifica licenças manuais ou o HTML. Acesso comprado é calculado a cada login/recarga.
begin;
create table if not exists public.essencial_hotmart_orders (
  transaction_id text primary key,
  buyer_email text,
  approved_at timestamptz,
  expires_at timestamptz,
  revoked boolean not null default false,
  constraint essencial_hotmart_dates check (revoked or (buyer_email is not null and approved_at is not null and expires_at is not null and expires_at > approved_at))
);
create index if not exists essencial_hotmart_email_idx on public.essencial_hotmart_orders (buyer_email) where not revoked;
create table if not exists public.essencial_hotmart_events (
  event_id text primary key,
  transaction_id text not null,
  event_type text not null,
  created_at timestamptz not null
);
alter table public.essencial_hotmart_orders enable row level security;
alter table public.essencial_hotmart_events enable row level security;
revoke all on public.essencial_hotmart_orders, public.essencial_hotmart_events from public, anon, authenticated, service_role;

-- Operação atômica: o mesmo evento/tx não prorroga a validade; revogação anterior à
-- aprovação impede que notificações atrasadas reativem uma transação estornada.
create or replace function public.essencial_hotmart_event(
  p_event_id text, p_transaction text, p_email text, p_event text, p_created_at timestamptz
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_event_id is null or p_transaction is null or p_created_at is null
     or p_event is null or p_event not in ('PURCHASE_APPROVED','PURCHASE_REFUNDED','PURCHASE_CHARGEBACK','PURCHASE_CANCELED') then
    raise exception 'Invalid event';
  end if;
  if p_event = 'PURCHASE_APPROVED' and (p_email is null or length(p_email)>254 or position('@' in p_email)<2) then
    raise exception 'Invalid email';
  end if;
  insert into public.essencial_hotmart_events(event_id, transaction_id, event_type, created_at)
  values(p_event_id,p_transaction,p_event,p_created_at)
  on conflict(event_id) do nothing;
  if not found then return; end if;
  if p_event='PURCHASE_APPROVED' then
    insert into public.essencial_hotmart_orders(transaction_id,buyer_email,approved_at,expires_at)
    values(p_transaction,lower(trim(p_email)),p_created_at,
      ((p_created_at at time zone 'UTC') + interval '12 months') at time zone 'UTC')
    on conflict(transaction_id) do nothing;
  else
    insert into public.essencial_hotmart_orders(transaction_id,revoked)
    values(p_transaction,true)
    on conflict(transaction_id) do update set revoked=true;
  end if;
end;
$$;
revoke all on function public.essencial_hotmart_event(text,text,text,text,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.essencial_hotmart_event(text,text,text,text,timestamptz) to service_role;

-- O usuário só obtém a resposta booleana relativa ao e-mail confirmado da sua sessão.
create or replace function public.essencial_has_hotmart_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    join public.essencial_hotmart_orders o on o.buyer_email = lower(trim(u.email))
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and not o.revoked and o.approved_at <= now() and o.expires_at > now()
  );
$$;
revoke all on function public.essencial_has_hotmart_access() from public, anon, authenticated, service_role;
grant execute on function public.essencial_has_hotmart_access() to authenticated;
commit;
