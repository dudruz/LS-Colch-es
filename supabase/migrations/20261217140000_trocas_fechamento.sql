-- =====================================================================
-- Trocas com a fábrica (Ortobom) e fechamento do mês
--
-- Troca: um produto por registro.
--   tipo 'loja'    → item avariado do estoque. Fica TRAVADO (sai do disponível)
--                    enquanto a troca está 'aprovada' ou 'a_caminho'. Quando o novo
--                    chega, o novo ocupa o lugar do avariado: a quantidade não muda
--                    e a trava sai sozinha.
--   tipo 'cliente' → produto já vendido. O avariado que volta do cliente não entra
--                    no estoque vendável; o novo chega e vai para o cliente.
-- Etapas: aprovada → a_caminho → chegou → concluida (entregue/reposto) → recolhida
--         (o antigo foi recolhido pela fábrica). 'cancelada' encerra sem efeito.
--
-- Fechamento do mês: só para conferência (não trava nada). Guarda observações e
-- quem conferiu; os números vêm de painel_fechamento(mes).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tabela de trocas
create table if not exists public.trocas (
  id               uuid primary key default gen_random_uuid(),
  numero           bigint generated always as identity,
  tipo             text not null check (tipo in ('loja','cliente')),
  variacao_id      uuid not null references public.produto_variacoes(id),
  status           text not null default 'aprovada'
                   check (status in ('aprovada','a_caminho','chegou','concluida','recolhida','cancelada')),
  codigo_barras    text,
  data_fabricacao  date,
  motivo           text not null,
  cliente_id       uuid references public.clientes(id),
  venda_id         uuid references public.vendas(id),
  previsao         date,
  chegou_em        date,
  concluida_em     date,
  recolhida_em     date,
  fotos            text[] not null default '{}',
  observacao       text,
  criado_por       uuid default auth.uid() references public.perfis(id),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);
create index if not exists trocas_variacao_idx on public.trocas (variacao_id) where status in ('aprovada','a_caminho');
create index if not exists trocas_venda_idx on public.trocas (venda_id);
create index if not exists trocas_status_idx on public.trocas (status);

drop trigger if exists trocas_atualizado_em on public.trocas;
create trigger trocas_atualizado_em before update on public.trocas
  for each row execute function public.tg_atualizado_em();

-- datas de cada etapa preenchidas automaticamente quando a etapa muda
create or replace function public.tg_troca_etapa()
returns trigger language plpgsql set search_path = public as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if new.status is distinct from old.status then
    if new.status in ('chegou','concluida','recolhida') and new.chegou_em is null then new.chegou_em := v_hoje; end if;
    if new.status in ('concluida','recolhida') and new.concluida_em is null then new.concluida_em := v_hoje; end if;
    if new.status = 'recolhida' and new.recolhida_em is null then new.recolhida_em := v_hoje; end if;
  end if;
  return new;
end $$;
drop trigger if exists trocas_etapa on public.trocas;
create trigger trocas_etapa before update on public.trocas
  for each row execute function public.tg_troca_etapa();

alter table public.trocas enable row level security;
revoke all on table public.trocas from anon;
drop policy if exists trocas_le on public.trocas;
drop policy if exists trocas_insere on public.trocas;
drop policy if exists trocas_altera on public.trocas;
drop policy if exists trocas_apaga on public.trocas;
create policy trocas_le on public.trocas for select to authenticated
  using (public.pode_ver('estoque','vendas','inicio','crm','fechamento'));
create policy trocas_insere on public.trocas for insert to authenticated
  with check (public.pode_editar('estoque'));
create policy trocas_altera on public.trocas for update to authenticated
  using (public.pode_editar('estoque')) with check (public.pode_editar('estoque'));
create policy trocas_apaga on public.trocas for delete to authenticated
  using (public.eh_admin());
grant select, insert, update, delete on public.trocas to authenticated;

-- Quantidade travada por troca (só trocas da loja ainda esperando o novo)
create or replace function public.qtd_em_troca(p_variacao uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.trocas
   where variacao_id = p_variacao and tipo = 'loja' and status in ('aprovada','a_caminho')
$$;
grant execute on function public.qtd_em_troca(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- v_estoque: disponível desconta o que está travado em troca.
-- Colunas novas no fim: em_troca (travado) e troca_a_caminho (novos vindo da fábrica).
create or replace view public.v_estoque
with (security_invoker = true) as
select pv.id as variacao_id,
       p.id as produto_id,
       p.nome as produto,
       p.codigo,
       c.nome as categoria,
       t.codigo as tamanho_codigo,
       t.nome as tamanho,
       t.ordem as tamanho_ordem,
       pv.ativo,
       pv.estoque_minimo as minimo,
       coalesce(e.quantidade, 0) as quantidade,
       coalesce(e.reservado, 0) as reservado,
       coalesce(e.quantidade, 0) - coalesce(e.reservado, 0) - coalesce(tr.travado, 0) as disponivel,
       case
         when pv.nao_repor then 'ok'
         when coalesce(e.quantidade, 0) - coalesce(e.reservado, 0) - coalesce(tr.travado, 0) <= 0 then 'zerado'
         when coalesce(e.quantidade, 0) - coalesce(e.reservado, 0) - coalesce(tr.travado, 0) < pv.estoque_minimo then 'baixo'
         else 'ok'
       end as nivel,
       coalesce(ac.qtd, 0)::int as a_caminho,
       ac.proxima_previsao,
       coalesce(v30.qtd, 0)::int as vendidos_30d,
       pv.sku,
       pv.multiplo_compra,
       pv.nao_repor,
       coalesce(tr.travado, 0)::int as em_troca,
       coalesce(tr.vindo, 0)::int as troca_a_caminho,
       tr.proxima_previsao_troca
from produto_variacoes pv
join produtos p on p.id = pv.produto_id
left join categorias c on c.id = p.categoria_id
join tamanhos t on t.codigo = pv.tamanho_codigo
left join estoque e on e.variacao_id = pv.id
left join lateral (
  select sum(i.quantidade) as qtd, min(pf.previsao) as proxima_previsao
  from pedido_fabrica_itens i
  join pedidos_fabrica pf on pf.id = i.pedido_id
  where i.variacao_id = pv.id
    and pf.status in ('pedido', 'faturado', 'em_transito')
) ac on true
left join lateral (
  select sum(vi.quantidade) as qtd
  from venda_itens vi
  join vendas v on v.id = vi.venda_id
  where vi.variacao_id = pv.id
    and v.status <> 'cancelada'
    and v.criado_em >= now() - interval '30 days'
) v30 on true
left join lateral (
  select (count(*) filter (where tc.tipo = 'loja'))::int as travado,
         count(*)::int as vindo,
         min(tc.previsao) as proxima_previsao_troca
  from trocas tc
  where tc.variacao_id = pv.id and tc.status in ('aprovada', 'a_caminho')
) tr on true;

-- ---------------------------------------------------------------------
-- Venda e site passam a respeitar a trava (item em troca não é pronta entrega)
do $$
declare d text;
begin
  d := pg_get_functiondef('public.registrar_venda'::regproc);
  if position('qtd_em_troca' in d) = 0 then
    d := replace(d, 'coalesce(e.quantidade - e.reservado, 0) as disponivel',
                    'coalesce(e.quantidade - e.reservado, 0) - public.qtd_em_troca(pv.id) as disponivel');
    execute d;
  end if;
  d := pg_get_functiondef('public.site_produto'::regproc);
  if position('qtd_em_troca' in d) = 0 then
    d := replace(d, 'coalesce(e.quantidade - e.reservado, 0) > 0',
                    'coalesce(e.quantidade - e.reservado, 0) - public.qtd_em_troca(v.id) > 0');
    execute d;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Fotos das trocas: pasta privada, só a equipe vê
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trocas', 'trocas', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

drop policy if exists ls_trocas_le on storage.objects;
drop policy if exists ls_trocas_envia on storage.objects;
drop policy if exists ls_trocas_apaga on storage.objects;
create policy ls_trocas_le on storage.objects for select to authenticated
  using (bucket_id = 'trocas' and public.pode_ver('estoque','vendas','fechamento'));
create policy ls_trocas_envia on storage.objects for insert to authenticated
  with check (bucket_id = 'trocas' and public.pode_editar('estoque'));
create policy ls_trocas_apaga on storage.objects for delete to authenticated
  using (bucket_id = 'trocas' and public.pode_editar('estoque'));

-- ---------------------------------------------------------------------
-- Nova seção do painel: "fechamento" (admin/gerente editam; leitura vê; demais não)
create or replace function public.meus_acessos() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(s, public.acesso(s))
  from unnest(array['inicio','trafego','vendas','orcamentos','crm','entregas','estoque','metas','fechamento','produtos','site','equipe']) s
$$;

create table if not exists public.fechamentos_mes (
  mes            date primary key check (mes = date_trunc('month', mes)::date),
  observacoes    text,
  conferido_por  uuid references public.perfis(id),
  conferido_em   timestamptz,
  atualizado_em  timestamptz not null default now()
);
drop trigger if exists fechamentos_mes_atualizado_em on public.fechamentos_mes;
create trigger fechamentos_mes_atualizado_em before update on public.fechamentos_mes
  for each row execute function public.tg_atualizado_em();
alter table public.fechamentos_mes enable row level security;
revoke all on table public.fechamentos_mes from anon;
drop policy if exists fechamentos_le on public.fechamentos_mes;
drop policy if exists fechamentos_insere on public.fechamentos_mes;
drop policy if exists fechamentos_altera on public.fechamentos_mes;
create policy fechamentos_le on public.fechamentos_mes for select to authenticated using (public.pode_ver('fechamento'));
create policy fechamentos_insere on public.fechamentos_mes for insert to authenticated with check (public.pode_editar('fechamento'));
create policy fechamentos_altera on public.fechamentos_mes for update to authenticated
  using (public.pode_editar('fechamento')) with check (public.pode_editar('fechamento'));
grant select, insert, update on public.fechamentos_mes to authenticated;

-- ---------------------------------------------------------------------
-- Números do fechamento de um mês
create or replace function public.painel_fechamento(p_mes date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_mes  date := date_trunc('month', p_mes)::date;
  v_ini  timestamptz := (v_mes::timestamp at time zone 'America/Sao_Paulo');
  v_fim  timestamptz := ((v_mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo');
  r jsonb;
begin
  if not public.pode_ver('fechamento') then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  with
  vm as (select * from vendas where data_venda >= v_ini and data_venda < v_fim),
  va as (select * from vm where status <> 'cancelada'),
  custo_vendido as (
    select coalesce(sum(vi.quantidade * pc.custo), 0) as custo,
           count(*) filter (where pc.custo is null) as itens_sem_custo
    from va join venda_itens vi on vi.venda_id = va.id
    left join produto_custos pc on pc.variacao_id = vi.variacao_id
  ),
  lm as (select * from leads where criado_em >= v_ini and criado_em < v_fim),
  pf_mes as (
    select pf.*, coalesce(sum(i.quantidade), 0) as itens,
           coalesce(sum(i.quantidade * pc.custo), 0) as custo
    from pedidos_fabrica pf
    left join pedido_fabrica_itens i on i.pedido_id = pf.id
    left join produto_custos pc on pc.variacao_id = i.variacao_id
    group by pf.id
  ),
  tr as (
    select tc.*, p.nome as produto, t.nome as tamanho, pc.custo, cl.nome as cliente
    from trocas tc
    join produto_variacoes pv on pv.id = tc.variacao_id
    join produtos p on p.id = pv.produto_id
    join tamanhos t on t.codigo = pv.tamanho_codigo
    left join produto_custos pc on pc.variacao_id = tc.variacao_id
    left join clientes cl on cl.id = tc.cliente_id
  ),
  mov as (select * from estoque_movimentos where criado_em >= v_ini and criado_em < v_fim)
  select jsonb_build_object(
    'mes', v_mes,
    'vendas', jsonb_build_object(
      'quantidade',   (select count(*) from va),
      'faturamento',  (select coalesce(sum(total), 0) from va),
      'ticket_medio', (select coalesce(round(avg(total), 2), 0) from va),
      'descontos',    (select coalesce(sum(desconto), 0) from va),
      'custo_produtos', (select custo from custo_vendido),
      'itens_sem_custo', (select itens_sem_custo from custo_vendido),
      'canceladas',   (select count(*) from vm where status = 'cancelada'),
      'valor_cancelado', (select coalesce(sum(total), 0) from vm where status = 'cancelada'),
      'por_status',   (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from vm group by status) s),
      'por_pagamento',(select coalesce(jsonb_agg(jsonb_build_object('forma', coalesce(forma_pagamento, 'não informado'), 'qtd', n, 'total', tot) order by tot desc), '[]')
                       from (select forma_pagamento, count(*) n, sum(total) tot from va group by forma_pagamento) s),
      'por_vendedor', (select coalesce(jsonb_agg(jsonb_build_object('vendedor', coalesce(pe.nome, 'sem vendedor'), 'qtd', n, 'total', tot) order by tot desc), '[]')
                       from (select vendedor_id, count(*) n, sum(total) tot from va group by vendedor_id) s
                       left join perfis pe on pe.id = s.vendedor_id),
      'produtos',     (select coalesce(jsonb_agg(x order by (x->>'qtd')::int desc), '[]') from (
                        select jsonb_build_object('produto', p.nome, 'tamanho', t.nome, 'qtd', sum(vi.quantidade), 'total', sum(vi.total)) x
                        from va join venda_itens vi on vi.venda_id = va.id
                        join produto_variacoes pv on pv.id = vi.variacao_id
                        join produtos p on p.id = pv.produto_id
                        join tamanhos t on t.codigo = pv.tamanho_codigo
                        group by p.nome, t.nome, t.ordem order by sum(vi.quantidade) desc limit 15) s)
    ),
    'metas', jsonb_build_object(
      'meta_loja', (select valor from metas where mes = v_mes and vendedor_id is null limit 1),
      'por_vendedor', (select coalesce(jsonb_agg(jsonb_build_object('vendedor', pe.nome, 'meta', m.valor,
                         'realizado', (select coalesce(sum(total), 0) from va where va.vendedor_id = m.vendedor_id))), '[]')
                       from metas m join perfis pe on pe.id = m.vendedor_id where m.mes = v_mes)
    ),
    'fabrica', jsonb_build_object(
      'feitos',      (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'status', status, 'feito_em', feito_em, 'previsao', previsao,
                       'recebido_em', recebido_em, 'itens', itens, 'custo', custo) order by feito_em), '[]')
                      from pf_mes where feito_em >= v_mes and feito_em < (v_mes + interval '1 month')::date),
      'recebidos',   (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'feito_em', feito_em, 'recebido_em', recebido_em,
                       'itens', itens, 'custo', custo) order by recebido_em), '[]')
                      from pf_mes where recebido_em >= v_mes and recebido_em < (v_mes + interval '1 month')::date),
      'a_caminho',   (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'status', status, 'previsao', previsao,
                       'itens', itens, 'custo', custo) order by previsao nulls last), '[]')
                      from pf_mes where status in ('pedido','faturado','em_transito'))
    ),
    'trocas', jsonb_build_object(
      'abertas',     (select coalesce(jsonb_agg(jsonb_build_object('numero', numero, 'tipo', tipo, 'status', status, 'produto', produto,
                       'tamanho', tamanho, 'cliente', cliente, 'motivo', motivo, 'previsao', previsao, 'custo', custo,
                       'atrasada', previsao is not null and previsao < (now() at time zone 'America/Sao_Paulo')::date and status in ('aprovada','a_caminho'))
                       order by previsao nulls last), '[]')
                      from tr where status in ('aprovada','a_caminho','chegou')),
      'abertas_no_mes',   (select count(*) from tr where criado_em >= v_ini and criado_em < v_fim),
      'concluidas_no_mes',(select count(*) from tr where concluida_em >= v_mes and concluida_em < (v_mes + interval '1 month')::date),
      'aguardando_recolha',(select count(*) from tr where status = 'concluida'),
      'custo_parado',     (select coalesce(sum(custo), 0) from tr where status in ('aprovada','a_caminho'))
    ),
    'estoque', jsonb_build_object(
      'entradas',  (select coalesce(sum(quantidade), 0) from mov where tipo = 'entrada'),
      'saidas',    (select coalesce(sum(abs(quantidade)), 0) from mov where tipo = 'saida'),
      'ajustes',   (select count(*) from mov where tipo = 'ajuste'),
      'pecas_hoje',(select coalesce(sum(quantidade), 0) from v_estoque where ativo),
      'em_troca_hoje', (select coalesce(sum(em_troca), 0) from v_estoque where ativo),
      'valor_custo_hoje', (select coalesce(sum(ve.quantidade * pc.custo), 0) from v_estoque ve join produto_custos pc on pc.variacao_id = ve.variacao_id where ve.ativo and ve.quantidade > 0),
      'valor_em_troca_hoje', (select coalesce(sum(ve.em_troca * pc.custo), 0) from v_estoque ve join produto_custos pc on pc.variacao_id = ve.variacao_id where ve.ativo),
      'variacoes_sem_custo', (select count(*) from v_estoque ve left join produto_custos pc on pc.variacao_id = ve.variacao_id where ve.ativo and ve.quantidade > 0 and pc.custo is null)
    ),
    'leads', jsonb_build_object(
      'novos',       (select count(*) from lm),
      'vendidos',    (select count(*) from lm where etapa = 'vendido'),
      'perdidos',    (select count(*) from lm where etapa = 'perdido'),
      'em_aberto',   (select count(*) from lm where etapa not in ('vendido','perdido')),
      'por_origem',  (select coalesce(jsonb_object_agg(coalesce(origem, 'outros'), n), '{}') from (select origem, count(*) n from lm group by origem) s),
      'motivos_perda',(select coalesce(jsonb_agg(jsonb_build_object('motivo', m, 'qtd', n) order by n desc), '[]')
                       from (select coalesce(motivo_categoria, 'não informado') m, count(*) n from lm where etapa = 'perdido' group by 1) s)
    ),
    'campanhas', (select coalesce(jsonb_agg(c order by (c->>'leads')::int desc), '[]') from (
        select jsonb_build_object(
          'codigo', ct.codigo, 'nome', ct.nome,
          'leads', (select count(*) from lm where lm.campanha_trafego_id = ct.id),
          'vendidos', (select count(*) from va join leads l on l.id = va.lead_id where l.campanha_trafego_id = ct.id),
          'faturamento', (select coalesce(sum(va.total), 0) from va join leads l on l.id = va.lead_id where l.campanha_trafego_id = ct.id),
          'investimento', (select coalesce(sum(ci.valor), 0) from campanha_investimentos ci where ci.campanha_id = ct.id and ci.mes = v_mes)
        ) c
        from campanhas_trafego ct
        where exists (select 1 from lm where lm.campanha_trafego_id = ct.id)
           or exists (select 1 from campanha_investimentos ci where ci.campanha_id = ct.id and ci.mes = v_mes)) s),
    'investimento_total', (select coalesce(sum(valor), 0) from campanha_investimentos where mes = v_mes),
    'registro', (select to_jsonb(f) || jsonb_build_object('conferido_por_nome', pe.nome)
                 from fechamentos_mes f left join perfis pe on pe.id = f.conferido_por where f.mes = v_mes)
  ) into r;
  return r;
end $$;
revoke execute on function public.painel_fechamento(date) from public, anon;
grant execute on function public.painel_fechamento(date) to authenticated;
