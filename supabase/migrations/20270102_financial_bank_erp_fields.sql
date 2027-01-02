-- Campos padrão ERP + SEFAZ (NFC-e) para contas bancárias / instituições de pagamento
ALTER TABLE public.financial_accounts
  ADD COLUMN IF NOT EXISTS bank_code TEXT,
  ADD COLUMN IF NOT EXISTS institution_cnpj TEXT,
  ADD COLUMN IF NOT EXISTS agency TEXT,
  ADD COLUMN IF NOT EXISTS account_number TEXT,
  ADD COLUMN IF NOT EXISTS initial_balance_date DATE;

CREATE OR REPLACE FUNCTION public.create_financial_bank_account(
  p_tenant_id uuid,
  p_name text,
  p_account_kind text DEFAULT 'checking'::text,
  p_initial_balance numeric DEFAULT 0,
  p_is_default boolean DEFAULT false,
  p_bank_code text DEFAULT NULL::text,
  p_institution_cnpj text DEFAULT NULL::text,
  p_agency text DEFAULT NULL::text,
  p_account_number text DEFAULT NULL::text,
  p_initial_balance_date date DEFAULT NULL::date
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_name TEXT := LEFT(TRIM(COALESCE(p_name, '')), 60);
    v_kind TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_account_kind, '')), ''), 'checking');
    v_init NUMERIC(12,2) := ROUND(COALESCE(p_initial_balance, 0), 2);
    v_bank_code TEXT := NULLIF(LEFT(REGEXP_REPLACE(COALESCE(p_bank_code, ''), '[^0-9]', '', 'g'), 10), '');
    v_cnpj TEXT := NULLIF(LEFT(REGEXP_REPLACE(COALESCE(p_institution_cnpj, ''), '[^0-9]', '', 'g'), 14), '');
    v_agency TEXT := NULLIF(LEFT(TRIM(COALESCE(p_agency, '')), 20), '');
    v_account_num TEXT := NULLIF(LEFT(TRIM(COALESCE(p_account_number, '')), 30), '');
    v_has_active BOOLEAN;
    v_make_default BOOLEAN;
    v_created public.financial_accounts%ROWTYPE;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para gerenciar bancos desta loja.';
    END IF;

    IF NULLIF(v_clean_name, '') IS NULL THEN
        RAISE EXCEPTION 'Informe o nome do banco.';
    END IF;

    IF v_kind NOT IN ('checking', 'acquirer', 'savings', 'digital') THEN
        RAISE EXCEPTION 'Tipo de conta inválido.';
    END IF;

    PERFORM public.ensure_tenant_financial_accounts(p_tenant_id);

    SELECT EXISTS(
        SELECT 1 FROM public.financial_accounts
        WHERE tenant_id = p_tenant_id AND code = 'bank' AND is_active = true
    ) INTO v_has_active;

    v_make_default := COALESCE(p_is_default, false) OR NOT v_has_active;

    IF v_make_default THEN
        UPDATE public.financial_accounts
        SET is_default = false, updated_at = NOW()
        WHERE tenant_id = p_tenant_id AND code = 'bank' AND is_default = true;
    END IF;

    INSERT INTO public.financial_accounts (
        tenant_id, code, name, balance, is_default, is_active, account_kind,
        bank_code, institution_cnpj, agency, account_number, initial_balance_date
    )
    VALUES (
        p_tenant_id, 'bank', v_clean_name, v_init, v_make_default, true, v_kind,
        v_bank_code, v_cnpj, v_agency, v_account_num, p_initial_balance_date
    )
    RETURNING * INTO v_created;

    RETURN jsonb_build_object('bank', to_jsonb(v_created));
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_financial_bank_account(
  p_tenant_id uuid,
  p_account_id uuid,
  p_name text,
  p_account_kind text DEFAULT NULL::text,
  p_is_default boolean DEFAULT NULL::boolean,
  p_bank_code text DEFAULT NULL::text,
  p_institution_cnpj text DEFAULT NULL::text,
  p_agency text DEFAULT NULL::text,
  p_account_number text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_name TEXT := LEFT(TRIM(COALESCE(p_name, '')), 60);
    v_bank_code TEXT := NULLIF(LEFT(REGEXP_REPLACE(COALESCE(p_bank_code, ''), '[^0-9]', '', 'g'), 10), '');
    v_cnpj TEXT := NULLIF(LEFT(REGEXP_REPLACE(COALESCE(p_institution_cnpj, ''), '[^0-9]', '', 'g'), 14), '');
    v_agency TEXT := NULLIF(LEFT(TRIM(COALESCE(p_agency, '')), 20), '');
    v_account_num TEXT := NULLIF(LEFT(TRIM(COALESCE(p_account_number, '')), 30), '');
    v_target public.financial_accounts%ROWTYPE;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado.';
    END IF;

    IF NULLIF(v_clean_name, '') IS NULL THEN
        RAISE EXCEPTION 'Informe um nome válido para o banco.';
    END IF;

    SELECT * INTO v_target
    FROM public.financial_accounts
    WHERE id = p_account_id AND tenant_id = p_tenant_id AND code = 'bank' AND is_active = true
    FOR UPDATE;

    IF v_target.id IS NULL THEN
        RAISE EXCEPTION 'Banco não encontrado.';
    END IF;

    IF p_account_kind IS NOT NULL AND p_account_kind NOT IN ('checking', 'acquirer', 'savings', 'digital') THEN
        RAISE EXCEPTION 'Tipo de conta inválido.';
    END IF;

    IF p_is_default IS TRUE AND NOT v_target.is_default THEN
        UPDATE public.financial_accounts
        SET is_default = false, updated_at = NOW()
        WHERE tenant_id = p_tenant_id AND code = 'bank' AND is_default = true AND id <> p_account_id;
    END IF;

    UPDATE public.financial_accounts
    SET name = v_clean_name,
        account_kind = COALESCE(p_account_kind, account_kind),
        is_default = CASE WHEN p_is_default IS TRUE THEN true ELSE is_default END,
        bank_code = CASE WHEN p_bank_code IS NULL THEN bank_code ELSE v_bank_code END,
        institution_cnpj = CASE WHEN p_institution_cnpj IS NULL THEN institution_cnpj ELSE v_cnpj END,
        agency = CASE WHEN p_agency IS NULL THEN agency ELSE v_agency END,
        account_number = CASE WHEN p_account_number IS NULL THEN account_number ELSE v_account_num END,
        updated_at = NOW()
    WHERE id = p_account_id
    RETURNING * INTO v_target;

    RETURN jsonb_build_object('bank', to_jsonb(v_target));
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_financial_overview(
  p_tenant_id uuid,
  p_start_date date DEFAULT (date_trunc('month'::text, (CURRENT_DATE)::timestamp with time zone))::date,
  p_end_date date DEFAULT CURRENT_DATE
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_safe_id UUID;
    v_safe_balance NUMERIC(12,2) := 0;
    v_safe_name TEXT := 'Cofre (Dinheiro Guardado)';
    v_bank_balance NUMERIC(12,2) := 0;
    v_bank_name TEXT := 'Banco / Conta Digital';
    v_banks JSONB := '[]'::JSONB;
    v_drawer_balance NUMERIC(12,2) := 0;
    v_drawer_open BOOLEAN := false;
    v_open_session public.cash_sessions%ROWTYPE;
    v_cash_sales NUMERIC(12,2) := 0;
    v_mov_in NUMERIC(12,2) := 0;
    v_mov_out NUMERIC(12,2) := 0;
    v_income_total NUMERIC(12,2) := 0;
    v_expense_total NUMERIC(12,2) := 0;
    v_pending_expense_total NUMERIC(12,2) := 0;
    v_entries JSONB := '[]'::JSONB;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado.';
    END IF;

    PERFORM public.ensure_tenant_financial_accounts(p_tenant_id);

    SELECT id, COALESCE(balance, 0), COALESCE(NULLIF(TRIM(name), ''), 'Cofre (Dinheiro Guardado)')
    INTO v_safe_id, v_safe_balance, v_safe_name
    FROM public.financial_accounts
    WHERE tenant_id = p_tenant_id AND code = 'safe'
    LIMIT 1;

    SELECT COALESCE(SUM(balance), 0)
    INTO v_bank_balance
    FROM public.financial_accounts
    WHERE tenant_id = p_tenant_id AND code = 'bank' AND is_active = true;

    SELECT COALESCE(NULLIF(TRIM(name), ''), 'Banco / Conta Digital')
    INTO v_bank_name
    FROM public.financial_accounts
    WHERE tenant_id = p_tenant_id AND code = 'bank' AND is_active = true
    ORDER BY is_default DESC, created_at ASC
    LIMIT 1;

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', fa.id,
                'name', fa.name,
                'balance', fa.balance,
                'is_default', fa.is_default,
                'account_kind', fa.account_kind,
                'bank_code', fa.bank_code,
                'institution_cnpj', fa.institution_cnpj,
                'agency', fa.agency,
                'account_number', fa.account_number,
                'initial_balance_date', fa.initial_balance_date
            )
            ORDER BY fa.is_default DESC, fa.created_at ASC
        ),
        '[]'::JSONB
    )
    INTO v_banks
    FROM public.financial_accounts fa
    WHERE fa.tenant_id = p_tenant_id AND fa.code = 'bank' AND fa.is_active = true;

    -- Saldo ao vivo da Gaveta (sessão aberta atual)
    SELECT * INTO v_open_session
    FROM public.cash_sessions
    WHERE tenant_id = p_tenant_id AND status = 'open'
    ORDER BY opened_at DESC
    LIMIT 1;

    IF v_open_session.id IS NOT NULL THEN
        v_drawer_open := true;
        SELECT COALESCE(SUM(total_amount), 0) INTO v_cash_sales
        FROM public.orders
        WHERE tenant_id = p_tenant_id
          AND cash_session_id = v_open_session.id
          AND status <> 'cancelled'
          AND (
            LOWER(COALESCE(payment_method, '')) LIKE '%dinheiro%'
            OR LOWER(COALESCE(payment_method, '')) = 'cash'
          );

        SELECT
            COALESCE(SUM(CASE WHEN type = 'supply' AND direction = 'in' THEN amount ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN type IN ('bleed', 'expense') AND direction = 'out' THEN amount ELSE 0 END), 0)
        INTO v_mov_in, v_mov_out
        FROM public.cash_movements
        WHERE cash_session_id = v_open_session.id;

        v_drawer_balance := ROUND(COALESCE(v_open_session.initial_float, 0) + v_cash_sales + v_mov_in - v_mov_out, 2);
    END IF;

    SELECT
        COALESCE(SUM(CASE WHEN entry_type = 'income' AND status = 'paid' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN entry_type = 'expense' AND status = 'paid' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN entry_type = 'expense' AND status = 'pending' THEN amount ELSE 0 END), 0)
    INTO v_income_total, v_expense_total, v_pending_expense_total
    FROM public.financial_entries
    WHERE tenant_id = p_tenant_id
      AND due_date BETWEEN p_start_date AND p_end_date;

    SELECT COALESCE(jsonb_agg(e.payload ORDER BY e.due_date DESC, e.created_at DESC), '[]'::JSONB)
    INTO v_entries
    FROM (
        SELECT
            fe.due_date,
            fe.created_at,
            to_jsonb(fe) || jsonb_build_object(
                'account_name', COALESCE(
                    src_acc.name,
                    CASE fe.account_code
                        WHEN 'drawer' THEN 'Gaveta do Caixa'
                        WHEN 'safe' THEN 'Cofre'
                        ELSE 'Banco'
                    END
                ),
                'target_account_name', CASE
                    WHEN fe.target_account_code IS NULL THEN NULL
                    ELSE COALESCE(
                        tgt_acc.name,
                        CASE fe.target_account_code
                            WHEN 'drawer' THEN 'Gaveta do Caixa'
                            WHEN 'safe' THEN 'Cofre'
                            ELSE 'Banco'
                        END
                    )
                END
            ) AS payload
        FROM public.financial_entries fe
        LEFT JOIN public.financial_accounts src_acc ON src_acc.id = fe.account_id
        LEFT JOIN public.financial_accounts tgt_acc ON tgt_acc.id = fe.target_account_id
        WHERE fe.tenant_id = p_tenant_id
          AND fe.due_date BETWEEN p_start_date AND p_end_date
        ORDER BY fe.due_date DESC, fe.created_at DESC
        LIMIT 300
    ) e;

    RETURN jsonb_build_object(
        'accounts', jsonb_build_object(
            'drawer', jsonb_build_object('balance', v_drawer_balance, 'is_open', v_drawer_open),
            'safe', jsonb_build_object('id', v_safe_id, 'balance', v_safe_balance, 'name', v_safe_name),
            'bank', jsonb_build_object('balance', v_bank_balance, 'name', v_bank_name),
            'banks', v_banks
        ),
        'summary', jsonb_build_object(
            'income_total', v_income_total,
            'expense_total', v_expense_total,
            'net_total', ROUND(v_income_total - v_expense_total, 2),
            'pending_expense_total', v_pending_expense_total
        ),
        'entries', v_entries
    );
END;
$function$;
