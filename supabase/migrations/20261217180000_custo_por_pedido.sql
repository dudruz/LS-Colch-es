-- Custo de compra por pedido: cada item do pedido guarda o custo unitário pago.
-- O custo atual do produto (produto_custos) passa a ser o do pedido mais recente com custo.
alter table public.pedido_fabrica_itens add column if not exists custo_unitario numeric(12,2) check (custo_unitario is null or custo_unitario >= 0);

create or replace function public.tg_item_pedido_custo()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_feito date;
begin
  if new.custo_unitario is null then return new; end if;
  select feito_em into v_feito from pedidos_fabrica where id = new.pedido_id;
  -- só atualiza o custo atual se não existir pedido mais novo com custo para o mesmo produto
  if not exists (
    select 1 from pedido_fabrica_itens i join pedidos_fabrica pf on pf.id = i.pedido_id
     where i.variacao_id = new.variacao_id and i.custo_unitario is not null and i.id <> new.id
       and pf.status <> 'cancelado' and pf.feito_em > v_feito
  ) then
    insert into produto_custos (variacao_id, custo, atualizado_em) values (new.variacao_id, new.custo_unitario, now())
    on conflict (variacao_id) do update set custo = excluded.custo, atualizado_em = now();
  end if;
  return new;
end $$;
drop trigger if exists item_pedido_custo on public.pedido_fabrica_itens;
create trigger item_pedido_custo after insert or update of custo_unitario on public.pedido_fabrica_itens
  for each row execute function public.tg_item_pedido_custo();

-- Histórico: quanto pagamos em cada pedido, por produto e tamanho
create or replace view public.v_custos_historico with (security_invoker = true) as
select i.variacao_id, p.nome as produto, pv.tamanho_codigo, pv.sku,
       pf.id as pedido_id, pf.codigo as pedido, pf.feito_em, pf.status,
       i.quantidade, i.custo_unitario,
       i.custo_unitario - lag(i.custo_unitario) over (partition by i.variacao_id order by pf.feito_em, pf.criado_em) as variacao_custo
from pedido_fabrica_itens i
join pedidos_fabrica pf on pf.id = i.pedido_id
join produto_variacoes pv on pv.id = i.variacao_id
join produtos p on p.id = pv.produto_id
where i.custo_unitario is not null and pf.status <> 'cancelado';

-- Fechamento: custo dos pedidos usa o custo pago no próprio pedido quando houver
do $$
declare d text;
begin
  d := pg_get_functiondef('public.painel_fechamento(date)'::regprocedure);
  d := replace(d, 'coalesce(sum(i.quantidade * pc.custo), 0) as custo', 'coalesce(sum(i.quantidade * coalesce(i.custo_unitario, pc.custo)), 0) as custo');
  execute d;
end $$;
