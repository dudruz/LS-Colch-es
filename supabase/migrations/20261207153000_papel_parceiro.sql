-- Papel "parceiro" (agência de tráfego): vê só Tráfego e campanhas, sem dados de clientes.
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('admin','gerente','vendedor','entregador','leitura','parceiro'));

-- parceiro não é "equipe": não lê clientes, leads, vendas, entregas, orçamentos etc.
create or replace function public.eh_equipe() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel <> 'parceiro')
$$;
create or replace function public.eh_parceiro() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel = 'parceiro')
$$;

drop policy if exists perfis_proprio_le on public.perfis;
create policy perfis_proprio_le on public.perfis for select using (id = auth.uid());
drop policy if exists campanhas_parceiro_le on public.campanhas_trafego;
create policy campanhas_parceiro_le on public.campanhas_trafego for select using (public.eh_parceiro());
drop policy if exists investimentos_parceiro_le on public.campanha_investimentos;
create policy investimentos_parceiro_le on public.campanha_investimentos for select using (public.eh_parceiro());

-- estado do dashboard antigo: só a equipe (antes qualquer conta logada lia)
drop policy if exists "dashboard autenticado select" on public.ls_dashboard_state;
create policy "dashboard equipe select" on public.ls_dashboard_state for select to authenticated using (public.eh_equipe());

-- painel_trafego: security definer; aceita parceiro; para parceiro, sem listas com nome/WhatsApp de cliente
-- (aplicado no banco por patch no corpo da função: checagem "meu_papel() in ('leitura','parceiro')" e
--  "if public.eh_parceiro() then r := r || {sem_resposta: [], aguardando: []}" antes do return)
alter function public.painel_trafego(timestamptz, timestamptz) security definer;
-- definir_papel também aceita 'parceiro' (patch na lista de papéis válidos)
