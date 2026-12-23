-- Parte 1: Controle de Estoque, Dados Fiscais Opcionais & Mapeamento de XML
-- Idempotente para Homologação (zecuwijuiqsaoeafonsv) e Produção (jqwtnzdsaivbjudvjhld)

-- 1. Colunas opcionais de estoque e fiscal em products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS track_stock BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'UN',
  ADD COLUMN IF NOT EXISTS stock_qty NUMERIC(12,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS min_stock_qty NUMERIC(12,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_price NUMERIC(12,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS barcode TEXT,
  ADD COLUMN IF NOT EXISTS ncm TEXT,
  ADD COLUMN IF NOT EXISTS cest TEXT,
  ADD COLUMN IF NOT EXISTS cfop TEXT,
  ADD COLUMN IF NOT EXISTS csosn TEXT,
  ADD COLUMN IF NOT EXISTS origin TEXT DEFAULT '0',
  ADD COLUMN IF NOT EXISTS cst_ibs_cbs TEXT,
  ADD COLUMN IF NOT EXISTS c_class_trib TEXT;

-- 2. Histórico de movimentações de estoque (entradas, baixas de venda, perdas e ajustes)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('entry', 'sale', 'loss', 'adjustment')),
  quantity NUMERIC(12,4) NOT NULL,
  unit_cost NUMERIC(12,4) NOT NULL DEFAULT 0,
  total_cost NUMERIC(12,4) NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id TEXT,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_tenant_created
  ON public.stock_movements (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_tenant_product
  ON public.stock_movements (tenant_id, product_id, created_at DESC);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_movements_tenant_isolation ON public.stock_movements;
CREATE POLICY stock_movements_tenant_isolation
  ON public.stock_movements
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 3. Vínculo persistido de produtos de XML por fornecedor (para não revincular toda compra)
CREATE TABLE IF NOT EXISTS public.stock_supplier_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  supplier_cnpj TEXT NOT NULL,
  supplier_product_code TEXT NOT NULL,
  supplier_product_name TEXT,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  conversion_factor NUMERIC(12,4) NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, supplier_cnpj, supplier_product_code)
);

CREATE INDEX IF NOT EXISTS idx_stock_supplier_mappings_lookup
  ON public.stock_supplier_mappings (tenant_id, supplier_cnpj, supplier_product_code);

ALTER TABLE public.stock_supplier_mappings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_supplier_mappings_tenant_isolation ON public.stock_supplier_mappings;
CREATE POLICY stock_supplier_mappings_tenant_isolation
  ON public.stock_supplier_mappings
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);
