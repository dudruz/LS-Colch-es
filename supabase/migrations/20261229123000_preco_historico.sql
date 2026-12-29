-- Histórico do preço de venda: cada mudança de preço (painel ou SQL) fica registrada sozinha.
create table if not exists public.preco_historico (
  id bigint generated always as identity primary key,
  variacao_id uuid not null references public.produto_variacoes(id) on delete cascade,
  preco_anterior numeric(12,2) not null,
  preco_novo numeric(12,2) not null,
  alterado_em timestamptz not null default now(),
  alterado_por uuid default auth.uid()
);
create index if not exists preco_historico_variacao on public.preco_historico (variacao_id, alterado_em desc);

alter table public.preco_historico enable row level security;
revoke all on public.preco_historico from anon, authenticated;
grant select on public.preco_historico to authenticated;
drop policy if exists preco_historico_le on public.preco_historico;
create policy preco_historico_le on public.preco_historico for select to authenticated
  using (public.pode_ver(variadic array['produtos']));

-- só o gatilho grava
create or replace function public.tg_preco_historico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into preco_historico (variacao_id, preco_anterior, preco_novo) values (new.id, old.preco, new.preco);
  return new;
end $$;
revoke all on function public.tg_preco_historico() from public, anon, authenticated;
drop trigger if exists variacao_preco_historico on public.produto_variacoes;
create trigger variacao_preco_historico after update of preco on public.produto_variacoes
  for each row when (old.preco is distinct from new.preco and old.preco > 0)
  execute function public.tg_preco_historico();
