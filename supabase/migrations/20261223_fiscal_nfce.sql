-- Modulo Fiscal NFC-e (Focus NFe Adapter + Multi-Tenant)
-- Aplicada em Homologacao (zecuwijuiqsaoeafonsv) na branch feat/fiscal-nfce.

-- 1. Configuracao fiscal isolada por loja (sem exposicao no cardapio publico)
CREATE TABLE IF NOT EXISTS public.tenant_fiscal_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  fiscal_enabled BOOLEAN NOT NULL DEFAULT false,
  provider TEXT NOT NULL DEFAULT 'focus_nfe',
  environment TEXT NOT NULL DEFAULT 'homologacao' CHECK (environment IN ('homologacao', 'producao')),
  auto_emit_on_sale BOOLEAN NOT NULL DEFAULT false,
  cnpj TEXT,
  ie TEXT,
  razao_social TEXT,
  nome_fantasia TEXT,
  regime_tributario INTEGER NOT NULL DEFAULT 1, -- 1=Simples Nacional, 2=SN Excesso, 3=Regime Normal
  csc_id TEXT,
  csc_token TEXT,
  nfce_serie INTEGER NOT NULL DEFAULT 1,
  nfce_next_number INTEGER NOT NULL DEFAULT 1,
  focus_company_id TEXT,
  focus_token_homolog TEXT,
  focus_token_prod TEXT,
  certificate_uploaded BOOLEAN NOT NULL DEFAULT false,
  certificate_valid_until DATE,
  logradouro TEXT,
  numero TEXT,
  bairro TEXT,
  municipio TEXT,
  uf TEXT,
  cep TEXT,
  codigo_municipio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_fiscal_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_fiscal_configs_isolation ON public.tenant_fiscal_configs;
CREATE POLICY tenant_fiscal_configs_isolation
  ON public.tenant_fiscal_configs
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 2. Historico de notas fiscais emitidas (NFC-e / NF-e)
CREATE TABLE IF NOT EXISTS public.fiscal_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id TEXT,
  model TEXT NOT NULL DEFAULT '65', -- 65=NFC-e, 55=NF-e
  environment TEXT NOT NULL DEFAULT 'homologacao',
  provider TEXT NOT NULL DEFAULT 'focus_nfe',
  reference_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'authorized', 'error', 'canceled')),
  invoice_number INTEGER,
  serie INTEGER,
  access_key TEXT,
  protocol TEXT,
  xml_url TEXT,
  danfe_url TEXT,
  qrcode_url TEXT,
  error_message TEXT,
  raw_response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, reference_id)
);

CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_tenant_order
  ON public.fiscal_invoices (tenant_id, order_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fiscal_invoices_tenant_created
  ON public.fiscal_invoices (tenant_id, created_at DESC);

ALTER TABLE public.fiscal_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fiscal_invoices_isolation ON public.fiscal_invoices;
CREATE POLICY fiscal_invoices_isolation
  ON public.fiscal_invoices
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);
