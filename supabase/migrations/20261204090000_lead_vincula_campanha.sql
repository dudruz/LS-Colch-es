-- Liga automaticamente o lead à campanha de tráfego pelo código no início da mensagem ("26 - Vim através do anúncio...")
create or replace function public.tg_lead_vincula_campanha() returns trigger language plpgsql security definer set search_path = public as $$
declare v_cod text; v_id uuid;
begin
  if new.campanha_trafego_id is null and new.mensagem ~ '^\s*\d{2}\s*-' then
    v_cod := substring(new.mensagem from '^\s*(\d{2})\s*-');
    select id into v_id from public.campanhas_trafego where codigo = v_cod order by ativa desc, criado_em desc limit 1;
    if v_id is not null then
      new.campanha_trafego_id := v_id;
      if new.campanha is null then new.campanha := 'Meta Ads'; end if;
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists leads_vincula_campanha on public.leads;
create trigger leads_vincula_campanha before insert or update of mensagem, campanha_trafego_id on public.leads
for each row execute function public.tg_lead_vincula_campanha();
