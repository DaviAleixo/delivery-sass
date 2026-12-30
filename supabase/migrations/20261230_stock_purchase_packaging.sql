-- ==============================================================================
-- Migration: Embalagem de Compra Automática nos Insumos / Produtos
-- ==============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS purchase_unit TEXT,
  ADD COLUMN IF NOT EXISTS purchase_qty NUMERIC(12,4);

NOTIFY pgrst, 'reload schema';
