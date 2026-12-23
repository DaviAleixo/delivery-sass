-- Adiciona colunas opcionais de PIS e COFINS em products para emissao fiscal atual (pre-IBS/CBS)
-- Idempotente para Homologacao (zecuwijuiqsaoeafonsv) e Producao (jqwtnzdsaivbjudvjhld).

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS cst_pis TEXT,
  ADD COLUMN IF NOT EXISTS aliq_pis NUMERIC(6,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cst_cofins TEXT,
  ADD COLUMN IF NOT EXISTS aliq_cofins NUMERIC(6,4) NOT NULL DEFAULT 0;
