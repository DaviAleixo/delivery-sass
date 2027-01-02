-- Fase 3 Financeiro: Centros de Custo, Plano de Contas Customizado, Orcamento e Auditoria

-- 1. Centros de Custo
CREATE TABLE IF NOT EXISTS public.financial_cost_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

ALTER TABLE public.financial_cost_centers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_cost_centers_tenant_policy" ON public.financial_cost_centers;
CREATE POLICY "financial_cost_centers_tenant_policy"
  ON public.financial_cost_centers
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

ALTER TABLE public.financial_entries
  ADD COLUMN IF NOT EXISTS cost_center_id UUID REFERENCES public.financial_cost_centers(id) ON DELETE SET NULL;

-- 2. Plano de Contas Customizado (Categorias)
CREATE TABLE IF NOT EXISTS public.financial_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  entry_type TEXT NOT NULL DEFAULT 'expense',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name, entry_type)
);

ALTER TABLE public.financial_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_categories_tenant_policy" ON public.financial_categories;
CREATE POLICY "financial_categories_tenant_policy"
  ON public.financial_categories
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 3. Orcamento Financeiro (Metas por Categoria)
CREATE TABLE IF NOT EXISTS public.financial_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  monthly_limit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, category)
);

ALTER TABLE public.financial_budgets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_budgets_tenant_policy" ON public.financial_budgets;
CREATE POLICY "financial_budgets_tenant_policy"
  ON public.financial_budgets
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 4. Auditoria Financeira (Imutavel via Trigger)
CREATE TABLE IF NOT EXISTS public.financial_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  entry_id UUID,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  actor_name TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_financial_audit_logs_tenant_created
  ON public.financial_audit_logs(tenant_id, created_at DESC);

ALTER TABLE public.financial_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_audit_logs_select_policy" ON public.financial_audit_logs;
CREATE POLICY "financial_audit_logs_select_policy"
  ON public.financial_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE);

CREATE OR REPLACE FUNCTION public.trg_audit_financial_entries()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_action TEXT;
  v_actor TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create';
    v_actor := COALESCE(NEW.operator_name, 'Sistema');
    INSERT INTO public.financial_audit_logs (tenant_id, entry_id, action, description, amount, actor_name, details)
    VALUES (
      NEW.tenant_id,
      NEW.id,
      v_action,
      NEW.description,
      COALESCE(NEW.amount, 0),
      v_actor,
      jsonb_build_object('entry_type', NEW.entry_type, 'status', NEW.status, 'category', NEW.category)
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'pending' AND NEW.status = 'paid' THEN
      v_action := 'pay';
    ELSIF COALESCE(OLD.is_reconciled, false) = false AND COALESCE(NEW.is_reconciled, false) = true THEN
      v_action := 'reconcile';
    ELSE
      v_action := 'update';
    END IF;
    v_actor := COALESCE(NEW.operator_name, OLD.operator_name, 'Sistema');
    INSERT INTO public.financial_audit_logs (tenant_id, entry_id, action, description, amount, actor_name, details)
    VALUES (
      NEW.tenant_id,
      NEW.id,
      v_action,
      NEW.description,
      COALESCE(NEW.amount, 0),
      v_actor,
      jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status, 'is_reconciled', NEW.is_reconciled)
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.financial_audit_logs (tenant_id, entry_id, action, description, amount, actor_name, details)
    VALUES (
      OLD.tenant_id,
      OLD.id,
      'delete',
      OLD.description,
      COALESCE(OLD.amount, 0),
      COALESCE(OLD.operator_name, 'Operador'),
      jsonb_build_object('entry_type', OLD.entry_type, 'status', OLD.status, 'category', OLD.category)
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_financial_entries_audit ON public.financial_entries;
CREATE TRIGGER trg_financial_entries_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.financial_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_audit_financial_entries();
