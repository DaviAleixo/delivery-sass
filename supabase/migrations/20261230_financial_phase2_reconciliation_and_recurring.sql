-- Fase 2 Financeiro: Conciliacao Bancaria, Taxas de Cartao (MDR) e Lancamentos Recorrentes

-- 1. Conciliacao em financial_entries
ALTER TABLE public.financial_entries
  ADD COLUMN IF NOT EXISTS is_reconciled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reconciled_at TIMESTAMPTZ;

-- 2. Regras de Taxas de Cartao / Maquininha / Apps
CREATE TABLE IF NOT EXISTS public.financial_card_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  method_key TEXT NOT NULL,
  label TEXT NOT NULL,
  fee_percent NUMERIC(6, 3) NOT NULL DEFAULT 0,
  settlement_days INTEGER NOT NULL DEFAULT 1,
  target_account_code TEXT NOT NULL DEFAULT 'bank',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, method_key)
);

ALTER TABLE public.financial_card_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_card_rules_tenant_policy" ON public.financial_card_rules;
CREATE POLICY "financial_card_rules_tenant_policy"
  ON public.financial_card_rules
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 3. Regras de Lancamentos Recorrentes (Aluguel, Salarios, Assinaturas)
CREATE TABLE IF NOT EXISTS public.financial_recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL DEFAULT 'expense',
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Outras Despesas',
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  account_code TEXT NOT NULL DEFAULT 'bank',
  bank_account_id UUID,
  day_of_month INTEGER NOT NULL DEFAULT 10,
  counterparty TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_generated_month TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_recurring_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_recurring_rules_tenant_policy" ON public.financial_recurring_rules;
CREATE POLICY "financial_recurring_rules_tenant_policy"
  ON public.financial_recurring_rules
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);
