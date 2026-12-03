-- Venda cancelada cancela junto as entregas dela que ainda não aconteceram
-- (agendada, em rota ou a reagendar). Entregas concluídas não mudam.
-- Já aplicada no banco em 03/12/2026; o arquivo fica aqui para o histórico.
create or replace function public.tg_venda_cancelada_cancela_entregas()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'cancelada' and coalesce(old.status, '') <> 'cancelada' then
    update public.entregas
       set status = 'cancelada',
           observacao = concat_ws(E'\n', nullif(observacao, ''),
             'Cancelada automaticamente em ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') ||
             ' porque a venda #' || new.numero || ' foi cancelada' ||
             coalesce(' (' || nullif(new.motivo_cancelamento, '') || ')', '') || '.'),
           atualizado_em = now()
     where venda_id = new.id
       and status in ('agendada', 'em_rota', 'reagendar');
  end if;
  return new;
end;
$$;

drop trigger if exists vendas_cancela_entregas on public.vendas;
create trigger vendas_cancela_entregas
after update of status on public.vendas
for each row
when (new.status = 'cancelada' and old.status is distinct from 'cancelada')
execute function public.tg_venda_cancelada_cancela_entregas();
