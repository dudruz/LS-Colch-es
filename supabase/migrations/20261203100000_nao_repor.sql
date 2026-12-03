-- "Não repor": item que a loja vende até acabar e não compra mais da fábrica
-- (fora de linha, mostruário, produto que não compensa trazer de novo).
-- Marcado assim, ele sai da lista "O que pedir" e não entra nos alertas de estoque baixo/zerado.
alter table public.produto_variacoes
  add column if not exists nao_repor boolean not null default false;

comment on column public.produto_variacoes.nao_repor is
  'Não repor: vende o que tem e não pede mais à fábrica. Sai da sugestão de compra e dos alertas de estoque.';

-- Mesma view de 20261126150000_multiplo_compra.sql, com a coluna nao_repor no fim.
-- Itens "não repor" ficam com nivel = 'ok' para não contar nos alertas (início, menu e filtro "Só alertas").
create or replace view public.v_estoque with (security_invoker = true) as
 SELECT pv.id AS variacao_id,
    p.id AS produto_id,
    p.nome AS produto,
    p.codigo,
    c.nome AS categoria,
    t.codigo AS tamanho_codigo,
    t.nome AS tamanho,
    t.ordem AS tamanho_ordem,
    pv.ativo,
    pv.estoque_minimo AS minimo,
    COALESCE(e.quantidade, 0) AS quantidade,
    COALESCE(e.reservado, 0) AS reservado,
    COALESCE(e.quantidade, 0) - COALESCE(e.reservado, 0) AS disponivel,
        CASE
            WHEN pv.nao_repor THEN 'ok'::text
            WHEN (COALESCE(e.quantidade, 0) - COALESCE(e.reservado, 0)) <= 0 THEN 'zerado'::text
            WHEN (COALESCE(e.quantidade, 0) - COALESCE(e.reservado, 0)) < pv.estoque_minimo THEN 'baixo'::text
            ELSE 'ok'::text
        END AS nivel,
    COALESCE(ac.qtd, 0::bigint)::integer AS a_caminho,
    ac.proxima_previsao,
    COALESCE(v30.qtd, 0::bigint)::integer AS vendidos_30d,
    pv.sku,
    pv.multiplo_compra,
    pv.nao_repor
   FROM produto_variacoes pv
     JOIN produtos p ON p.id = pv.produto_id
     LEFT JOIN categorias c ON c.id = p.categoria_id
     JOIN tamanhos t ON t.codigo = pv.tamanho_codigo
     LEFT JOIN estoque e ON e.variacao_id = pv.id
     LEFT JOIN LATERAL ( SELECT sum(i.quantidade) AS qtd,
            min(pf.previsao) AS proxima_previsao
           FROM pedido_fabrica_itens i
             JOIN pedidos_fabrica pf ON pf.id = i.pedido_id
          WHERE i.variacao_id = pv.id AND (pf.status = ANY (ARRAY['pedido'::text, 'faturado'::text, 'em_transito'::text]))) ac ON true
     LEFT JOIN LATERAL ( SELECT sum(vi.quantidade) AS qtd
           FROM venda_itens vi
             JOIN vendas v ON v.id = vi.venda_id
          WHERE vi.variacao_id = pv.id AND v.status <> 'cancelada'::text AND v.criado_em >= (now() - '30 days'::interval)) v30 ON true;
