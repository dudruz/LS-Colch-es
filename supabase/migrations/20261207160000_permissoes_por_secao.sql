-- Permissões por pessoa e por seção do painel.
-- Cada perfil tem um nível por seção: 'nenhum' | 'ver' | 'editar'.
-- O papel define o padrão; perfis.permissoes (jsonb) sobrescreve seção a seção.
-- Admin e gerente têm sempre 'editar' em tudo. "Equipe e acessos" é só de admin/gerente.

alter table public.perfis add column if not exists permissoes jsonb;

create or replace function public.acesso_padrao(p_papel text, p_secao text) returns text
language sql immutable set search_path = public as $$
  select case
    when p_papel in ('admin','gerente') then 'editar'
    when p_secao = 'equipe' then 'nenhum'
    when p_papel = 'leitura' then 'ver'
    when p_papel = 'vendedor' then case p_secao
      when 'inicio' then 'ver' when 'vendas' then 'editar' when 'orcamentos' then 'editar' when 'crm' then 'editar'
      when 'entregas' then 'editar' when 'estoque' then 'ver' when 'metas' then 'ver' else 'nenhum' end
    when p_papel = 'entregador' then case p_secao when 'entregas' then 'editar' when 'estoque' then 'ver' else 'nenhum' end
    when p_papel = 'parceiro' then case p_secao when 'trafego' then 'ver' else 'nenhum' end
    else 'nenhum' end
$$;

create or replace function public.acesso(p_secao text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when p.papel in ('admin','gerente') then 'editar'
      when p_secao = 'equipe' then 'nenhum'
      when p.permissoes ? p_secao and p.permissoes->>p_secao in ('nenhum','ver','editar') then p.permissoes->>p_secao
      else public.acesso_padrao(p.papel, p_secao) end
    from public.perfis p where p.id = auth.uid() and p.ativo), 'nenhum')
$$;

create or replace function public.pode_ver(variadic p_secoes text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from unnest(p_secoes) s where public.acesso(s) in ('ver','editar'))
$$;

create or replace function public.pode_editar(variadic p_secoes text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from unnest(p_secoes) s where public.acesso(s) = 'editar')
$$;

create or replace function public.meus_acessos() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(s, public.acesso(s))
  from unnest(array['inicio','trafego','vendas','orcamentos','crm','entregas','estoque','metas','produtos','site','equipe']) s
$$;

-- helpers antigos passam a seguir as permissões
create or replace function public.pode_vender() returns boolean language sql stable security definer set search_path = public as $$
  select public.pode_editar('vendas','crm','orcamentos')
$$;
create or replace function public.pode_entregar() returns boolean language sql stable security definer set search_path = public as $$
  select public.pode_editar('entregas')
$$;

-- políticas de leitura/escrita por seção (exclusão continua só admin)
do $$
declare
  m record; pol record;
begin
  for m in select * from (values
    ('clientes',              array['crm','vendas','orcamentos','entregas','inicio'], array['crm','vendas','orcamentos'], array['crm','vendas','orcamentos']),
    ('leads',                 array['crm','vendas','orcamentos','inicio'],            array['crm','vendas','orcamentos'], array['crm','vendas','orcamentos']),
    ('lead_eventos',          array['crm','vendas','orcamentos','inicio'],            array['crm','vendas','orcamentos'], array['crm','vendas','orcamentos']),
    ('vendas',                array['vendas','entregas','metas','inicio','crm'],     array['vendas','crm'],              array['vendas','crm']),
    ('venda_itens',           array['vendas','entregas','metas','inicio','crm'],     array['vendas','crm'],              array['vendas','crm']),
    ('orcamentos',            array['orcamentos','crm','vendas'],                    array['orcamentos','crm','vendas'], array['orcamentos','crm','vendas']),
    ('entregas',              array['entregas','vendas','inicio','crm'],             array['entregas','vendas'],         array['entregas']),
    ('estoque',               array['estoque','vendas','entregas','produtos','inicio'], array['estoque'],                array['estoque']),
    ('estoque_movimentos',    array['estoque','vendas','entregas','produtos','inicio'], array['estoque'],                array['estoque']),
    ('pedidos_fabrica',       array['estoque','produtos'],                           array['estoque'],                   array['estoque']),
    ('pedido_fabrica_itens',  array['estoque','produtos'],                           array['estoque'],                   array['estoque']),
    ('metas',                 array['metas','inicio'],                               array['metas'],                     array['metas']),
    ('regras_comissao',       array['metas','inicio'],                               array['metas'],                     array['metas']),
    ('comissoes_pagas',       array['metas','inicio'],                               array['metas'],                     array['metas']),
    ('campanhas_trafego',     array['trafego','crm','vendas'],                       array['trafego'],                   array['trafego']),
    ('campanha_investimentos',array['trafego'],                                      array['trafego'],                   array['trafego']),
    ('produto_custos',        array['produtos'],                                     array['produtos'],                  array['produtos'])
  ) as t(tabela, ver, insere, altera)
  loop
    for pol in select policyname from pg_policies where schemaname='public' and tablename=m.tabela loop
      execute format('drop policy %I on public.%I', pol.policyname, m.tabela);
    end loop;
    execute format('create policy %I on public.%I for select to authenticated using (public.pode_ver(variadic %L::text[]))', m.tabela||'_le', m.tabela, m.ver);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.pode_editar(variadic %L::text[]))', m.tabela||'_insere', m.tabela, m.insere);
    execute format('create policy %I on public.%I for update to authenticated using (public.pode_editar(variadic %L::text[])) with check (public.pode_editar(variadic %L::text[]))', m.tabela||'_altera', m.tabela, m.altera, m.altera);
    execute format('create policy %I on public.%I for delete to authenticated using (public.eh_admin())', m.tabela||'_apaga', m.tabela);
  end loop;

  -- catálogo e site: leitura pela equipe (como antes), escrita por quem edita a seção
  for m in select * from (values
    ('produtos','produtos'),('produto_variacoes','produtos'),('produto_ficha','produtos'),('produto_camadas','produtos'),
    ('produto_midias','produtos'),('categorias','produtos'),('linhas','produtos'),('tamanhos','produtos'),
    ('site_banners','site'),('site_campanha','site'),('site_config','site'),('site_depoimentos','site')
  ) as t(tabela, secao)
  loop
    for pol in select policyname from pg_policies where schemaname='public' and tablename=m.tabela and cmd in ('INSERT','UPDATE') loop
      execute format('drop policy %I on public.%I', pol.policyname, m.tabela);
    end loop;
    execute format('create policy %I on public.%I for insert to authenticated with check (public.pode_editar(%L))', m.tabela||'_insere', m.tabela, m.secao);
    execute format('create policy %I on public.%I for update to authenticated using (public.pode_editar(%L)) with check (public.pode_editar(%L))', m.tabela||'_altera', m.tabela, m.secao, m.secao);
  end loop;

  -- cliques do site: tráfego e site
  for pol in select policyname from pg_policies where schemaname='public' and tablename='site_eventos' and cmd='SELECT' loop
    execute format('drop policy %I on public.site_eventos', pol.policyname);
  end loop;
  create policy site_eventos_le on public.site_eventos for select to authenticated using (public.pode_ver('trafego','site'));
end $$;

-- funções do painel passam a checar a seção
do $$
declare d text;
begin
  d := pg_get_functiondef('public.painel_trafego(timestamptz,timestamptz)'::regprocedure);
  d := replace(d, $q$if not (public.eh_admin() or public.meu_papel() in ('leitura','parceiro')) then$q$, $q$if not public.pode_ver('trafego') then$q$);
  d := replace(d, $q$if public.eh_parceiro() then$q$, $q$if not public.pode_ver('crm') then$q$);
  execute d;

  d := pg_get_functiondef('public.painel_dashboard'::regproc);
  d := replace(d, 'public.eh_equipe()', $q$public.pode_ver('inicio')$q$);
  execute d;

  d := pg_get_functiondef('public.painel_metas'::regproc);
  d := replace(d, 'public.eh_equipe()', $q$public.pode_ver('metas')$q$);
  execute d;

  d := pg_get_functiondef('public.painel_ficha_cliente'::regproc);
  d := replace(d, 'public.eh_equipe()', $q$public.pode_ver('crm','vendas','orcamentos','entregas')$q$);
  execute d;

  d := pg_get_functiondef('public.ajustar_estoque'::regproc);
  d := replace(d, 'public.eh_admin()', $q$public.pode_editar('estoque')$q$);
  execute d;

  d := pg_get_functiondef('public.receber_pedido_fabrica'::regproc);
  d := replace(d, 'public.eh_admin()', $q$public.pode_editar('estoque')$q$);
  execute d;
end $$;

-- painel_trafego: quem não vê o CRM recebe as listas "sem_resposta" e "aguardando" vazias (sem nome/WhatsApp de cliente)
do $$ declare d text; begin
  d := pg_get_functiondef('public.painel_trafego(timestamptz,timestamptz)'::regprocedure);
  if position('pode_ver(''crm'')' in d) = 0 then
    d := regexp_replace(d, '\) into r;\s*return r;', ') into r;
  if not public.pode_ver(''crm'') then
    r := r || jsonb_build_object(''sem_resposta'', ''[]''::jsonb, ''aguardando'', ''[]''::jsonb);
  end if;
  return r;');
    execute d;
  end if;
end $$;
