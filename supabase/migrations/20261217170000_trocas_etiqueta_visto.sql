-- Trocas: foto da etiqueta separada das fotos do defeito e visto de aprovação
-- do representante Ortobom (quem marcou e quando). Usado na ficha em PDF.
alter table public.trocas
  add column if not exists foto_etiqueta text,
  add column if not exists visto_por uuid references public.perfis(id),
  add column if not exists visto_em timestamptz;
comment on column public.trocas.foto_etiqueta is 'Foto da etiqueta (código de barras e data de fabricação), na pasta privada trocas';
comment on column public.trocas.visto_por is 'Quem deu o visto de aprovação (representante Ortobom)';
