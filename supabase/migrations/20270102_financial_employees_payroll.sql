-- Módulo Equipe & Folha de Pagamento (ligado ao Financeiro & Centros de Custo)
CREATE TABLE IF NOT EXISTS public.financial_employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  admin_user_id UUID NULL,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT 'Colaborador',
  pix_key TEXT,
  payment_frequency TEXT NOT NULL DEFAULT 'monthly',
  base_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  pay_day INTEGER NOT NULL DEFAULT 5,
  cost_center_id UUID NULL,
  default_account_id UUID NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_financial_employees_tenant
  ON public.financial_employees(tenant_id) WHERE is_active = true;

ALTER TABLE public.financial_employees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_employees_tenant_policy" ON public.financial_employees;
CREATE POLICY "financial_employees_tenant_policy"
  ON public.financial_employees
  FOR ALL
  USING (public.is_authorized_for_tenant(tenant_id))
  WITH CHECK (public.is_authorized_for_tenant(tenant_id));

CREATE TABLE IF NOT EXISTS public.financial_employee_advances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.financial_employees(id) ON DELETE CASCADE,
  competence_month TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  notes TEXT,
  financial_entry_id UUID NULL,
  paid_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_financial_advances_tenant_month
  ON public.financial_employee_advances(tenant_id, competence_month);

ALTER TABLE public.financial_employee_advances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "financial_employee_advances_tenant_policy" ON public.financial_employee_advances;
CREATE POLICY "financial_employee_advances_tenant_policy"
  ON public.financial_employee_advances
  FOR ALL
  USING (public.is_authorized_for_tenant(tenant_id))
  WITH CHECK (public.is_authorized_for_tenant(tenant_id));

CREATE OR REPLACE FUNCTION public.generate_monthly_payroll(
  p_tenant_id UUID,
  p_month_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_year INTEGER;
  v_month INTEGER;
  v_month_start DATE;
  v_month_end DATE;
  v_emp RECORD;
  v_advances NUMERIC(12,2);
  v_net NUMERIC(12,2);
  v_due_date DATE;
  v_exists BOOLEAN;
  v_generated INTEGER := 0;
  v_total_net NUMERIC(12,2) := 0;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;

  IF p_month_key !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION 'Competência inválida (use AAAA-MM).';
  END IF;

  v_year := SPLIT_PART(p_month_key, '-', 1)::INTEGER;
  v_month := SPLIT_PART(p_month_key, '-', 2)::INTEGER;
  v_month_start := MAKE_DATE(v_year, v_month, 1);
  v_month_end := (v_month_start + INTERVAL '1 month - 1 day')::DATE;

  FOR v_emp IN
    SELECT *
    FROM public.financial_employees
    WHERE tenant_id = p_tenant_id
      AND is_active = true
      AND COALESCE(base_salary, 0) > 0
  LOOP
    SELECT EXISTS(
      SELECT 1
      FROM public.financial_entries fe
      WHERE fe.tenant_id = p_tenant_id
        AND fe.source_type = 'payroll'
        AND fe.source_id = v_emp.id
        AND fe.due_date BETWEEN v_month_start AND v_month_end
    ) INTO v_exists;

    IF v_exists THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(SUM(a.amount), 0)
    INTO v_advances
    FROM public.financial_employee_advances a
    WHERE a.tenant_id = p_tenant_id
      AND a.employee_id = v_emp.id
      AND a.competence_month = p_month_key;

    v_net := ROUND(GREATEST(0, COALESCE(v_emp.base_salary, 0) - COALESCE(v_advances, 0)), 2);

    IF v_net <= 0 THEN
      CONTINUE;
    END IF;

    v_due_date := MAKE_DATE(v_year, v_month, LEAST(28, GREATEST(1, COALESCE(v_emp.pay_day, 5))));

    INSERT INTO public.financial_entries (
      tenant_id,
      entry_type,
      status,
      description,
      category,
      amount,
      account_code,
      account_id,
      due_date,
      counterparty,
      cost_center_id,
      source_type,
      source_id
    )
    VALUES (
      p_tenant_id,
      'expense',
      'pending',
      'Salário ' || v_emp.name || ' (' || LPAD(v_month::TEXT, 2, '0') || '/' || v_year::TEXT || ')',
      'Salários / Equipe',
      v_net,
      'bank',
      v_emp.default_account_id,
      v_due_date,
      v_emp.name,
      v_emp.cost_center_id,
      'payroll',
      v_emp.id
    );

    v_generated := v_generated + 1;
    v_total_net := v_total_net + v_net;
  END LOOP;

  RETURN jsonb_build_object(
    'generated_count', v_generated,
    'total_net', v_total_net
  );
END;
$function$;
