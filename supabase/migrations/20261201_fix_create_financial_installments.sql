-- ==============================================================================
-- Migration: 20261201_fix_create_financial_installments.sql
-- Description: Corrige definitivamente o erro 400 (Bad Request) na RPC
--              public.create_financial_installments em produção:
--              1. Garante colunas de parcelamento/contas em financial_entries.
--              2. Remove qualquer sobrecarga antiga (12 vs 13 parâmetros).
--              3. Torna resolve_financial_account_id resiliente com fallback para
--                 a conta ativa padrão caso p_account_id seja nulo/obsoleto.
--              4. Recria create_financial_installments canônica com 13 parâmetros
--                 e garante GRANT EXECUTE para authenticated/service_role.
-- ==============================================================================

ALTER TABLE public.financial_entries
    ADD COLUMN IF NOT EXISTS counterparty TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS installment_group_id UUID,
    ADD COLUMN IF NOT EXISTS installment_number INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS installment_total INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS account_id UUID,
    ADD COLUMN IF NOT EXISTS target_account_id UUID;

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT oid::regprocedure AS sig
        FROM pg_proc
        WHERE proname = 'create_financial_installments'
          AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_financial_account_id(
    p_tenant_id UUID,
    p_code TEXT,
    p_account_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_found_id UUID;
BEGIN
    IF p_code = 'drawer' THEN
        RETURN NULL;
    END IF;

    PERFORM public.ensure_tenant_financial_accounts(p_tenant_id);

    IF p_account_id IS NOT NULL THEN
        SELECT id INTO v_found_id
        FROM public.financial_accounts
        WHERE id = p_account_id
          AND tenant_id = p_tenant_id
          AND code = p_code
          AND is_active = true
        LIMIT 1;

        IF v_found_id IS NOT NULL THEN
            RETURN v_found_id;
        END IF;
    END IF;

    -- Fallback seguro para a conta ativa padrão da loja (evita erro 400 se o ID em cache estiver obsoleto)
    SELECT id INTO v_found_id
    FROM public.financial_accounts
    WHERE tenant_id = p_tenant_id
      AND code = p_code
      AND is_active = true
    ORDER BY is_default DESC, created_at ASC
    LIMIT 1;

    RETURN v_found_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_financial_installments(
    p_tenant_id UUID,
    p_entry_type TEXT,
    p_description TEXT,
    p_counterparty TEXT DEFAULT '',
    p_category TEXT DEFAULT 'Outros',
    p_amount NUMERIC DEFAULT 0,
    p_account_code TEXT DEFAULT 'bank',
    p_first_due_date DATE DEFAULT CURRENT_DATE,
    p_installments INTEGER DEFAULT 1,
    p_mark_first_paid BOOLEAN DEFAULT false,
    p_operator_name TEXT DEFAULT 'Operador',
    p_notes TEXT DEFAULT '',
    p_account_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_desc TEXT := NULLIF(TRIM(COALESCE(p_description, '')), '');
    v_cp TEXT := COALESCE(TRIM(COALESCE(p_counterparty, '')), '');
    v_cat TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_category, '')), ''), 'Outros');
    v_op TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_operator_name, '')), ''), 'Operador');
    v_notes TEXT := COALESCE(TRIM(COALESCE(p_notes, '')), '');
    v_amount NUMERIC(12,2) := ROUND(COALESCE(p_amount, 0), 2);
    v_count INTEGER := GREATEST(1, LEAST(24, COALESCE(p_installments, 1)));
    v_group_id UUID := CASE WHEN v_count > 1 THEN gen_random_uuid() ELSE NULL END;
    v_first_date DATE := COALESCE(p_first_due_date, (NOW() AT TIME ZONE 'America/Sao_Paulo')::DATE);
    v_i INTEGER;
    v_due DATE;
    v_status TEXT;
    v_item_desc TEXT;
    v_acc_id UUID;
    v_inserted public.financial_entries%ROWTYPE;
    v_created JSONB := '[]'::JSONB;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para registrar contas nesta loja.';
    END IF;

    IF p_entry_type NOT IN ('income', 'expense') THEN
        RAISE EXCEPTION 'Tipo inválido para Contas a Pagar/Receber.';
    END IF;

    IF p_account_code NOT IN ('safe', 'bank') THEN
        RAISE EXCEPTION 'Conta inválida. Escolha Cofre ou Banco.';
    END IF;

    IF v_desc IS NULL THEN
        RAISE EXCEPTION 'Informe a descrição da conta.';
    END IF;

    IF v_amount <= 0 THEN
        RAISE EXCEPTION 'O valor deve ser maior que zero.';
    END IF;

    v_acc_id := public.resolve_financial_account_id(p_tenant_id, p_account_code, p_account_id);

    IF p_mark_first_paid AND v_acc_id IS NOT NULL THEN
        PERFORM 1 FROM public.financial_accounts
        WHERE id = v_acc_id AND tenant_id = p_tenant_id
        FOR UPDATE;
    END IF;

    FOR v_i IN 1..v_count LOOP
        v_due := (v_first_date + ((v_i - 1) * INTERVAL '1 month'))::DATE;
        v_status := CASE WHEN (v_i = 1 AND p_mark_first_paid) THEN 'paid' ELSE 'pending' END;
        v_item_desc := CASE WHEN v_count > 1 THEN v_desc || ' (' || v_i || '/' || v_count || ')' ELSE v_desc END;

        INSERT INTO public.financial_entries (
            tenant_id, entry_type, status, description, counterparty, category, amount,
            account_code, account_id, due_date, paid_at, operator_name, notes, source_type,
            installment_group_id, installment_number, installment_total
        )
        VALUES (
            p_tenant_id,
            p_entry_type,
            v_status,
            v_item_desc,
            v_cp,
            v_cat,
            v_amount,
            p_account_code,
            v_acc_id,
            v_due,
            CASE WHEN v_status = 'paid' THEN NOW() ELSE NULL END,
            v_op,
            v_notes,
            'manual',
            v_group_id,
            v_i,
            v_count
        )
        RETURNING * INTO v_inserted;

        IF v_status = 'paid' THEN
            PERFORM public.apply_financial_entry_balance_effect(
                p_tenant_id,
                v_inserted.entry_type,
                v_inserted.amount,
                v_inserted.account_code,
                NULL,
                1,
                v_inserted.account_id,
                NULL
            );
        END IF;

        v_created := v_created || jsonb_build_array(to_jsonb(v_inserted));
    END LOOP;

    RETURN jsonb_build_object('count', v_count, 'items', v_created);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_financial_installments(uuid, text, text, text, text, numeric, text, date, integer, boolean, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_financial_installments(uuid, text, text, text, text, numeric, text, date, integer, boolean, text, text, uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
