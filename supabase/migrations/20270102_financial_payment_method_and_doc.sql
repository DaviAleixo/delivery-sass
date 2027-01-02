-- Forma de pagamento e número de documento/NF nos lançamentos financeiros
ALTER TABLE public.financial_entries
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS doc_number TEXT;

CREATE OR REPLACE FUNCTION public.create_financial_entry(
  p_tenant_id uuid,
  p_entry_type text,
  p_description text,
  p_category text DEFAULT 'Outros'::text,
  p_amount numeric DEFAULT 0,
  p_account_code text DEFAULT 'safe'::text,
  p_target_account_code text DEFAULT NULL::text,
  p_status text DEFAULT 'paid'::text,
  p_due_date date DEFAULT CURRENT_DATE,
  p_operator_name text DEFAULT 'Operador'::text,
  p_notes text DEFAULT ''::text,
  p_source_type text DEFAULT 'manual'::text,
  p_source_id uuid DEFAULT NULL::uuid,
  p_idempotency_key text DEFAULT NULL::text,
  p_account_id uuid DEFAULT NULL::uuid,
  p_target_account_id uuid DEFAULT NULL::uuid,
  p_payment_method text DEFAULT NULL::text,
  p_doc_number text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_existing public.financial_entries%ROWTYPE;
    v_inserted public.financial_entries%ROWTYPE;
    v_desc TEXT := NULLIF(TRIM(COALESCE(p_description, '')), '');
    v_cat TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_category, '')), ''), 'Outros');
    v_op TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_operator_name, '')), ''), 'Operador');
    v_notes TEXT := COALESCE(TRIM(COALESCE(p_notes, '')), '');
    v_amount NUMERIC(12,2) := ROUND(COALESCE(p_amount, 0), 2);
    v_status TEXT := COALESCE(NULLIF(TRIM(COALESCE(p_status, '')), ''), 'paid');
    v_source_type TEXT := NULLIF(TRIM(COALESCE(p_source_type, '')), '');
    v_idem TEXT := NULLIF(TRIM(COALESCE(p_idempotency_key, '')), '');
    v_pm TEXT := NULLIF(TRIM(COALESCE(p_payment_method, '')), '');
    v_doc TEXT := NULLIF(LEFT(TRIM(COALESCE(p_doc_number, '')), 60), '');
    v_src_acc_id UUID;
    v_tgt_acc_id UUID;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para registrar lançamentos nesta loja.';
    END IF;

    IF p_entry_type NOT IN ('income', 'expense', 'transfer') THEN
        RAISE EXCEPTION 'Tipo de lançamento inválido.';
    END IF;

    IF v_status NOT IN ('paid', 'pending') THEN
        RAISE EXCEPTION 'Status de lançamento inválido.';
    END IF;

    IF v_desc IS NULL THEN
        RAISE EXCEPTION 'Informe uma descrição para o lançamento.';
    END IF;

    IF v_amount <= 0 THEN
        RAISE EXCEPTION 'O valor do lançamento deve ser maior que zero.';
    END IF;

    IF p_account_code NOT IN ('drawer', 'safe', 'bank') THEN
        RAISE EXCEPTION 'Conta de origem inválida.';
    END IF;

    v_src_acc_id := public.resolve_financial_account_id(p_tenant_id, p_account_code, p_account_id);

    IF p_entry_type = 'transfer' THEN
        IF p_target_account_code IS NULL OR p_target_account_code NOT IN ('drawer', 'safe', 'bank') THEN
            RAISE EXCEPTION 'Informe a conta de destino da transferência.';
        END IF;

        v_tgt_acc_id := public.resolve_financial_account_id(p_tenant_id, p_target_account_code, p_target_account_id);

        IF p_account_code = p_target_account_code THEN
            IF p_account_code <> 'bank' OR v_src_acc_id IS NOT DISTINCT FROM v_tgt_acc_id THEN
                RAISE EXCEPTION 'A conta de origem e destino devem ser diferentes.';
            END IF;
        END IF;
        v_status := 'paid';
    END IF;

    PERFORM 1 FROM public.financial_accounts
    WHERE tenant_id = p_tenant_id
      AND id IN (v_src_acc_id, v_tgt_acc_id)
    FOR UPDATE;

    IF v_idem IS NOT NULL THEN
        SELECT * INTO v_existing
        FROM public.financial_entries
        WHERE tenant_id = p_tenant_id AND idempotency_key = v_idem
        LIMIT 1;
        IF v_existing.id IS NOT NULL THEN
            RETURN jsonb_build_object('entry', to_jsonb(v_existing), 'deduplicated', true);
        END IF;
    END IF;

    IF v_source_type IS NOT NULL AND p_source_id IS NOT NULL THEN
        SELECT * INTO v_existing
        FROM public.financial_entries
        WHERE tenant_id = p_tenant_id AND source_type = v_source_type AND source_id = p_source_id
        LIMIT 1;
        IF v_existing.id IS NOT NULL THEN
            RETURN jsonb_build_object('entry', to_jsonb(v_existing), 'deduplicated', true);
        END IF;
    END IF;

    BEGIN
        INSERT INTO public.financial_entries (
            tenant_id, entry_type, status, description, category, amount,
            account_code, account_id, target_account_code, target_account_id,
            due_date, paid_at, operator_name, notes, source_type, source_id, idempotency_key,
            payment_method, doc_number
        )
        VALUES (
            p_tenant_id,
            p_entry_type,
            v_status,
            v_desc,
            v_cat,
            v_amount,
            p_account_code,
            v_src_acc_id,
            CASE WHEN p_entry_type = 'transfer' THEN p_target_account_code ELSE NULL END,
            CASE WHEN p_entry_type = 'transfer' THEN v_tgt_acc_id ELSE NULL END,
            COALESCE(p_due_date, CURRENT_DATE),
            CASE WHEN v_status = 'paid' THEN NOW() ELSE NULL END,
            v_op,
            v_notes,
            COALESCE(v_source_type, 'manual'),
            p_source_id,
            v_idem,
            v_pm,
            v_doc
        )
        RETURNING * INTO v_inserted;
    EXCEPTION WHEN unique_violation THEN
        IF v_idem IS NOT NULL THEN
            SELECT * INTO v_existing
            FROM public.financial_entries
            WHERE tenant_id = p_tenant_id AND idempotency_key = v_idem
            LIMIT 1;
            IF v_existing.id IS NOT NULL THEN
                RETURN jsonb_build_object('entry', to_jsonb(v_existing), 'deduplicated', true);
            END IF;
        END IF;
        IF v_source_type IS NOT NULL AND p_source_id IS NOT NULL THEN
            SELECT * INTO v_existing
            FROM public.financial_entries
            WHERE tenant_id = p_tenant_id AND source_type = v_source_type AND source_id = p_source_id
            LIMIT 1;
            IF v_existing.id IS NOT NULL THEN
                RETURN jsonb_build_object('entry', to_jsonb(v_existing), 'deduplicated', true);
            END IF;
        END IF;
        RAISE;
    END;

    IF v_status = 'paid' THEN
        PERFORM public.apply_financial_entry_balance_effect(
            p_tenant_id,
            v_inserted.entry_type,
            v_inserted.amount,
            v_inserted.account_code,
            v_inserted.target_account_code,
            1,
            v_inserted.account_id,
            v_inserted.target_account_id
        );
    END IF;

    RETURN jsonb_build_object('entry', to_jsonb(v_inserted), 'deduplicated', false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_financial_entry_paid(
  p_tenant_id uuid,
  p_entry_id uuid,
  p_account_code text DEFAULT NULL::text,
  p_account_id uuid DEFAULT NULL::uuid,
  p_payment_method text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_entry public.financial_entries%ROWTYPE;
    v_account TEXT;
    v_acc_id UUID;
    v_pm TEXT := NULLIF(TRIM(COALESCE(p_payment_method, '')), '');
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado.';
    END IF;

    SELECT * INTO v_entry
    FROM public.financial_entries
    WHERE id = p_entry_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF v_entry.id IS NULL THEN
        RAISE EXCEPTION 'Lançamento não encontrado.';
    END IF;

    IF v_entry.status = 'paid' THEN
        RETURN jsonb_build_object('entry', to_jsonb(v_entry), 'already_paid', true);
    END IF;

    v_account := COALESCE(NULLIF(TRIM(COALESCE(p_account_code, '')), ''), v_entry.account_code);
    IF v_account NOT IN ('drawer', 'safe', 'bank') THEN
        RAISE EXCEPTION 'Conta inválida para baixa.';
    END IF;

    v_acc_id := public.resolve_financial_account_id(
        p_tenant_id,
        v_account,
        COALESCE(p_account_id, CASE WHEN v_account = v_entry.account_code THEN v_entry.account_id ELSE NULL END)
    );

    IF v_acc_id IS NOT NULL THEN
        PERFORM 1 FROM public.financial_accounts
        WHERE id = v_acc_id AND tenant_id = p_tenant_id
        FOR UPDATE;
    END IF;

    UPDATE public.financial_entries
    SET status = 'paid',
        account_code = v_account,
        account_id = v_acc_id,
        payment_method = COALESCE(v_pm, payment_method),
        paid_at = NOW(),
        updated_at = NOW()
    WHERE id = v_entry.id
    RETURNING * INTO v_entry;

    PERFORM public.apply_financial_entry_balance_effect(
        p_tenant_id,
        v_entry.entry_type,
        v_entry.amount,
        v_entry.account_code,
        v_entry.target_account_code,
        1,
        v_entry.account_id,
        v_entry.target_account_id
    );

    RETURN jsonb_build_object('entry', to_jsonb(v_entry), 'already_paid', false);
END;
$function$;
