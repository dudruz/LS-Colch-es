-- Saldo da Split (maquininha da Ortobom / Blu)
-- Venda no "crédito na Split": 40% cai na conta da loja e 60% vira saldo para pagar pedidos à Ortobom.
-- O saldo é a soma do extrato (split_movimentos). Só admin (Dudu e Jean) vê e mexe.

-- 1) Nova forma de pagamento
alter table public.vendas drop constraint if exists vendas_forma_pagamento_check;
alter table public.vendas add constraint vendas_forma_pagamento_check
  check (forma_pagamento = any (array['pix','credito','credito_split','debito','dinheiro','boleto','crediario','misto']));

-- 2) Quanto do saldo da Split foi usado em cada pedido à fábrica
alter table public.pedidos_fabrica add column if not exists split_usado numeric(12,2) not null default 0
  check (split_usado >= 0);

-- 3) Extrato
create table if not exists public.split_movimentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('venda','estorno','pedido','ajuste')),
  valor numeric(12,2) not null,          -- positivo entra, negativo sai
  venda_id uuid references public.vendas(id) on delete set null,
  pedido_id uuid references public.pedidos_fabrica(id) on delete set null,
  motivo text,
  criado_por uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists split_movimentos_criado_em on public.split_movimentos (criado_em);
create index if not exists split_movimentos_venda on public.split_movimentos (venda_id);
create index if not exists split_movimentos_pedido on public.split_movimentos (pedido_id);

alter table public.split_movimentos enable row level security;
drop policy if exists split_le on public.split_movimentos;
drop policy if exists split_ajuste on public.split_movimentos;
drop policy if exists split_apaga on public.split_movimentos;
create policy split_le on public.split_movimentos for select using (public.eh_admin());
-- pela tela só entra ajuste manual; venda e pedido são lançados pelos gatilhos
create policy split_ajuste on public.split_movimentos for insert with check (public.eh_admin() and tipo = 'ajuste');
create policy split_apaga on public.split_movimentos for delete using (public.eh_admin() and tipo = 'ajuste');

-- 4) Venda paga no crédito da Split → +60% do total. Cancelou, mudou a forma ou o total → acerta a diferença.
create or replace function public.tg_venda_split() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_quer numeric(12,2); v_tem numeric(12,2); v_dif numeric(12,2);
begin
  v_quer := case when new.forma_pagamento = 'credito_split' and new.status in ('a_entregar','entregue')
                 then round(new.total * 0.60, 2) else 0 end;
  select coalesce(sum(valor), 0) into v_tem from split_movimentos where venda_id = new.id and tipo in ('venda','estorno');
  v_dif := v_quer - v_tem;
  if v_dif <> 0 then
    insert into split_movimentos (tipo, valor, venda_id, motivo)
    values (case when v_dif > 0 then 'venda' else 'estorno' end, v_dif, new.id,
            case when v_dif > 0 then '60% da venda #' || new.numero
                 when new.status = 'cancelada' then 'Venda #' || new.numero || ' cancelada'
                 else 'Venda #' || new.numero || ' alterada' end);
  end if;
  return new;
end $$;
drop trigger if exists vendas_split on public.vendas;
create trigger vendas_split after insert or update of status, forma_pagamento, total on public.vendas
  for each row execute function public.tg_venda_split();

-- 5) Pedido à fábrica pago (em parte) com o saldo → −split_usado. Pedido cancelado devolve o saldo.
create or replace function public.tg_pedido_split() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_quer numeric(12,2); v_tem numeric(12,2); v_dif numeric(12,2); v_saldo numeric(12,2);
begin
  if tg_op = 'UPDATE' and new.split_usado is distinct from old.split_usado and not public.eh_admin()
     and auth.uid() is not null then
    raise exception 'Só o administrador pode usar o saldo da Split.';
  end if;
  if tg_op = 'INSERT' and new.split_usado > 0 and not public.eh_admin() and auth.uid() is not null then
    raise exception 'Só o administrador pode usar o saldo da Split.';
  end if;
  v_quer := case when new.status = 'cancelado' then 0 else -new.split_usado end;
  select coalesce(sum(valor), 0) into v_tem from split_movimentos where pedido_id = new.id and tipo = 'pedido';
  v_dif := v_quer - v_tem;
  if v_dif <> 0 then
    if v_dif < 0 then
      select coalesce(sum(valor), 0) into v_saldo from split_movimentos;
      if v_saldo + v_dif < 0 then
        raise exception 'Saldo da Split insuficiente: tem R$ %.', replace(to_char(v_saldo, 'FM999999990.00'), '.', ',');
      end if;
    end if;
    insert into split_movimentos (tipo, valor, pedido_id, motivo)
    values ('pedido', v_dif, new.id,
            case when new.status = 'cancelado' then 'Pedido ' || coalesce(new.codigo, '') || ' cancelado: saldo devolvido'
                 else 'Pedido ' || coalesce(new.codigo, '') end);
  end if;
  return new;
end $$;
drop trigger if exists pedidos_fabrica_split on public.pedidos_fabrica;
create trigger pedidos_fabrica_split after insert or update of split_usado, status on public.pedidos_fabrica
  for each row execute function public.tg_pedido_split();

-- 6) Extrato com saldo acumulado (respeita a RLS: só admin vê)
create or replace view public.v_split_extrato with (security_invoker = true) as
select m.id, m.tipo, m.valor, m.motivo, m.criado_em, m.venda_id, m.pedido_id,
       v.numero as venda_numero, c.nome as cliente, pf.codigo as pedido_codigo, pe.nome as criado_por_nome,
       sum(m.valor) over (order by m.criado_em, m.id) as saldo_apos
from public.split_movimentos m
left join public.vendas v on v.id = m.venda_id
left join public.clientes c on c.id = v.cliente_id
left join public.pedidos_fabrica pf on pf.id = m.pedido_id
left join public.perfis pe on pe.id = m.criado_por;

-- 7) Fechamento do mês: movimento da Split (só para admin)
do $$
declare d text;
begin
  d := pg_get_functiondef('public.painel_fechamento(date)'::regprocedure);
  if position('''split''' in d) = 0 then
    d := replace(d, $r$'investimento_total',$r$, $r$'split', case when public.eh_admin() then jsonb_build_object(
      'vendas_split', (select coalesce(sum(total), 0) from va where forma_pagamento = 'credito_split'),
      'entradas', (select coalesce(sum(valor), 0) from split_movimentos where tipo in ('venda','estorno')
                    and (criado_em at time zone 'America/Sao_Paulo')::date >= v_mes and (criado_em at time zone 'America/Sao_Paulo')::date < (v_mes + interval '1 month')::date),
      'usado', (select coalesce(-sum(valor), 0) from split_movimentos where tipo = 'pedido'
                    and (criado_em at time zone 'America/Sao_Paulo')::date >= v_mes and (criado_em at time zone 'America/Sao_Paulo')::date < (v_mes + interval '1 month')::date),
      'ajustes', (select coalesce(sum(valor), 0) from split_movimentos where tipo = 'ajuste'
                    and (criado_em at time zone 'America/Sao_Paulo')::date >= v_mes and (criado_em at time zone 'America/Sao_Paulo')::date < (v_mes + interval '1 month')::date),
      'saldo_inicio', (select coalesce(sum(valor), 0) from split_movimentos where (criado_em at time zone 'America/Sao_Paulo')::date < v_mes),
      'saldo_fim', (select coalesce(sum(valor), 0) from split_movimentos where (criado_em at time zone 'America/Sao_Paulo')::date < (v_mes + interval '1 month')::date)
    ) end,
    'investimento_total',$r$);
    execute d;
  end if;
end $$;
