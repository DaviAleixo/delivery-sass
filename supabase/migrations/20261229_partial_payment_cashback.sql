-- ==============================================================================
-- Migration: 20261229_partial_payment_cashback.sql
-- Description: Suporte a WhatsApp (CRM) e Cashback (resgate, acúmulo e estorno)
--              em pagamentos parciais de mesas, evitando duplicidade no
--              fechamento final da sessão.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.process_table_partial_cashback(
    p_tenant_id uuid,
    p_session_id uuid,
    p_table_number text DEFAULT '',
    p_payment_id text DEFAULT '',
    p_customer_phone text DEFAULT NULL,
    p_customer_name text DEFAULT 'Cliente Mesa',
    p_gross_amount numeric DEFAULT 0,
    p_use_cashback boolean DEFAULT false,
    p_cashback_amount numeric DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tenant RECORD;
  v_clean_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '\D', '', 'g');
  v_gross NUMERIC(10,2) := GREATEST(0, ROUND(COALESCE(p_gross_amount, 0), 2));
  v_wallet RECORD;
  v_wallet_id UUID;
  v_effective_max_cb_pct NUMERIC := 50.0;
  v_max_cb_allowed NUMERIC(10,2) := 0;
  v_cashback_discount NUMERIC(10,2) := 0;
  v_net_paid NUMERIC(10,2) := 0;
  v_cashback_earned NUMERIC(10,2) := 0;
  v_new_expires_at TIMESTAMPTZ := NULL;
  v_table_label TEXT := COALESCE(NULLIF(TRIM(p_table_number), ''), p_session_id::text);
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para processar cashback parcial nesta loja.';
  END IF;

  IF LENGTH(v_clean_phone) < 10 OR v_gross <= 0 THEN
    RETURN jsonb_build_object(
      'success', true,
      'cashback_discount', 0,
      'cashback_earned', 0,
      'net_paid', v_gross,
      'customer_phone', NULLIF(v_clean_phone, '')
    );
  END IF;

  SELECT cashback_enabled, cashback_rate, cashback_validity_days, cashback_max_discount_percentage
  INTO v_tenant
  FROM public.tenants
  WHERE id = p_tenant_id;

  IF NOT FOUND OR COALESCE(v_tenant.cashback_enabled, false) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'success', true,
      'cashback_discount', 0,
      'cashback_earned', 0,
      'net_paid', v_gross,
      'customer_phone', v_clean_phone
    );
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_tenant_id::text || ':cb:' || v_clean_phone));

  IF p_use_cashback IS TRUE OR COALESCE(p_cashback_amount, 0) > 0 THEN
    SELECT id, balance, expires_at
    INTO v_wallet
    FROM public.customer_cashback_wallets
    WHERE tenant_id = p_tenant_id AND phone = v_clean_phone
    FOR UPDATE;

    IF FOUND AND (v_wallet.expires_at IS NULL OR v_wallet.expires_at >= NOW()) AND v_wallet.balance > 0 THEN
      v_wallet_id := v_wallet.id;
      v_effective_max_cb_pct := CASE
        WHEN COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) <= 0
             OR COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) >= 100
        THEN 100.0
        ELSE v_tenant.cashback_max_discount_percentage
      END;

      v_max_cb_allowed := ROUND(v_gross * (v_effective_max_cb_pct / 100.0), 2);
      v_cashback_discount := LEAST(v_wallet.balance, v_max_cb_allowed);
      IF p_cashback_amount IS NOT NULL AND p_cashback_amount > 0 THEN
        v_cashback_discount := LEAST(v_cashback_discount, p_cashback_amount);
      END IF;
      v_cashback_discount := GREATEST(0, ROUND(v_cashback_discount, 2));
    END IF;
  END IF;

  v_net_paid := GREATEST(0, ROUND(v_gross - v_cashback_discount, 2));

  IF v_net_paid > 0 AND COALESCE(v_tenant.cashback_rate, 0) > 0 THEN
    v_cashback_earned := ROUND(v_net_paid * (v_tenant.cashback_rate / 100.0), 2);
  END IF;

  IF v_cashback_discount > 0 AND v_wallet_id IS NOT NULL THEN
    UPDATE public.customer_cashback_wallets
    SET balance = GREATEST(0, balance - v_cashback_discount),
        updated_at = NOW()
    WHERE id = v_wallet_id;

    INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
    VALUES (
      v_wallet_id,
      p_tenant_id,
      NULL,
      -v_cashback_discount,
      'debit',
      'Abatimento parcial na Mesa ' || v_table_label || COALESCE(' (' || NULLIF(TRIM(p_payment_id), '') || ')', '')
    );
  END IF;

  IF v_cashback_earned > 0 THEN
    IF v_tenant.cashback_validity_days IS NULL OR v_tenant.cashback_validity_days <= 0 THEN
      v_new_expires_at := NULL;
    ELSE
      v_new_expires_at := NOW() + (v_tenant.cashback_validity_days || ' days')::INTERVAL;
    END IF;

    INSERT INTO public.customer_cashback_wallets (tenant_id, phone, customer_name, balance, expires_at)
    VALUES (p_tenant_id, v_clean_phone, NULLIF(TRIM(p_customer_name), ''), v_cashback_earned, v_new_expires_at)
    ON CONFLICT (tenant_id, phone) DO UPDATE
    SET balance = (CASE WHEN customer_cashback_wallets.expires_at IS NOT NULL AND customer_cashback_wallets.expires_at < NOW() THEN 0 ELSE customer_cashback_wallets.balance END) + v_cashback_earned,
        expires_at = v_new_expires_at,
        customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), customer_cashback_wallets.customer_name),
        updated_at = NOW()
    RETURNING id INTO v_wallet_id;

    INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
    VALUES (
      v_wallet_id,
      p_tenant_id,
      NULL,
      v_cashback_earned,
      'credit',
      'Cashback ganho parcial na Mesa ' || v_table_label || COALESCE(' (' || NULLIF(TRIM(p_payment_id), '') || ')', '')
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'cashback_discount', v_cashback_discount,
    'cashback_earned', v_cashback_earned,
    'net_paid', v_net_paid,
    'customer_phone', v_clean_phone
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.revert_table_partial_cashback(
    p_tenant_id uuid,
    p_customer_phone text,
    p_cashback_discount numeric DEFAULT 0,
    p_cashback_earned numeric DEFAULT 0,
    p_table_number text DEFAULT '',
    p_payment_id text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_phone TEXT := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '\D', '', 'g');
  v_refund NUMERIC(10,2) := GREATEST(0, ROUND(COALESCE(p_cashback_discount, 0), 2));
  v_revoke NUMERIC(10,2) := GREATEST(0, ROUND(COALESCE(p_cashback_earned, 0), 2));
  v_wallet_id UUID;
  v_table_label TEXT := COALESCE(NULLIF(TRIM(p_table_number), ''), 'Mesa');
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para estornar cashback parcial nesta loja.';
  END IF;

  IF LENGTH(v_clean_phone) < 10 OR (v_refund <= 0 AND v_revoke <= 0) THEN
    RETURN jsonb_build_object('success', true, 'reverted', false);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_tenant_id::text || ':cb:' || v_clean_phone));

  SELECT id INTO v_wallet_id
  FROM public.customer_cashback_wallets
  WHERE tenant_id = p_tenant_id AND phone = v_clean_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'reverted', false);
  END IF;

  IF v_refund > 0 THEN
    UPDATE public.customer_cashback_wallets
    SET balance = balance + v_refund,
        updated_at = NOW()
    WHERE id = v_wallet_id;

    INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
    VALUES (
      v_wallet_id,
      p_tenant_id,
      NULL,
      v_refund,
      'credit',
      'Estorno de abatimento parcial na Mesa ' || v_table_label || COALESCE(' (' || NULLIF(TRIM(p_payment_id), '') || ')', '')
    );
  END IF;

  IF v_revoke > 0 THEN
    UPDATE public.customer_cashback_wallets
    SET balance = GREATEST(0, balance - v_revoke),
        updated_at = NOW()
    WHERE id = v_wallet_id;

    INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
    VALUES (
      v_wallet_id,
      p_tenant_id,
      NULL,
      -v_revoke,
      'debit',
      'Estorno de cashback ganho parcial na Mesa ' || v_table_label || COALESCE(' (' || NULLIF(TRIM(p_payment_id), '') || ')', '')
    );
  END IF;

  RETURN jsonb_build_object('success', true, 'reverted', true, 'refunded', v_refund, 'revoked', v_revoke);
END;
$function$;

DROP FUNCTION IF EXISTS public.close_table_session(
  uuid, uuid, text, jsonb, numeric, numeric, text, text, boolean, numeric
);

CREATE OR REPLACE FUNCTION public.close_table_session(
    p_tenant_id uuid,
    p_session_id uuid,
    p_payment_method text DEFAULT 'money'::text,
    p_payment_details jsonb DEFAULT '[]'::jsonb,
    p_service_fee numeric DEFAULT 0,
    p_discount numeric DEFAULT 0,
    p_customer_phone text DEFAULT NULL,
    p_customer_name text DEFAULT NULL,
    p_use_cashback boolean DEFAULT false,
    p_cashback_amount numeric DEFAULT 0,
    p_cashback_base_amount numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_session RECORD;
  v_tenant RECORD;
  v_subtotal NUMERIC := 0;
  v_base_total NUMERIC := 0;
  v_prior_cb_discounts NUMERIC(10,2) := 0;
  v_cb_base NUMERIC(10,2) := 0;
  v_total NUMERIC := 0;
  v_open_cash_session_id UUID;
  v_clean_phone TEXT := '';
  v_resolved_name TEXT := '';
  v_wallet RECORD;
  v_wallet_id UUID;
  v_effective_max_cb_pct NUMERIC := 50.0;
  v_max_cb_allowed NUMERIC(10,2) := 0;
  v_cashback_discount NUMERIC(10,2) := 0;
  v_cashback_earned NUMERIC(10,2) := 0;
  v_new_expires_at TIMESTAMPTZ := NULL;
  v_final_payment_details JSONB := p_payment_details;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para fechar mesa nesta loja.';
  END IF;

  SELECT * INTO v_session
  FROM public.table_sessions
  WHERE id = p_session_id AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Sessão não encontrada');
  END IF;

  SELECT id INTO v_open_cash_session_id
  FROM public.cash_sessions
  WHERE tenant_id = p_tenant_id AND status = 'open'
  LIMIT 1;

  SELECT COALESCE(SUM(total_amount), 0)
  INTO v_subtotal
  FROM public.orders
  WHERE table_session_id = p_session_id AND status != 'cancelado';

  IF jsonb_typeof(p_payment_details) = 'object' AND jsonb_typeof(p_payment_details->'payments') = 'array' THEN
    SELECT COALESCE(SUM(COALESCE((elem->>'cashback_discount')::numeric, 0)), 0)
    INTO v_prior_cb_discounts
    FROM jsonb_array_elements(p_payment_details->'payments') AS elem;
  END IF;

  v_base_total := GREATEST(0, ROUND(v_subtotal + COALESCE(p_service_fee, 0) - COALESCE(p_discount, 0) - v_prior_cb_discounts, 2));
  v_cb_base := CASE
    WHEN p_cashback_base_amount IS NOT NULL THEN GREATEST(0, ROUND(p_cashback_base_amount, 2))
    ELSE v_base_total
  END;
  v_total := v_base_total;

  v_clean_phone := REGEXP_REPLACE(
    COALESCE(NULLIF(TRIM(p_customer_phone), ''), v_session.customer_phone, ''),
    '\D',
    '',
    'g'
  );
  v_resolved_name := COALESCE(NULLIF(TRIM(p_customer_name), ''), v_session.customer_name, 'Cliente Mesa');

  IF LENGTH(v_clean_phone) >= 10 AND v_cb_base > 0 THEN
    SELECT cashback_enabled, cashback_rate, cashback_validity_days, cashback_max_discount_percentage
    INTO v_tenant
    FROM public.tenants
    WHERE id = p_tenant_id;

    IF FOUND AND COALESCE(v_tenant.cashback_enabled, false) IS TRUE THEN
      PERFORM pg_advisory_xact_lock(hashtext(p_tenant_id::text || ':cb:' || v_clean_phone));

      IF p_use_cashback IS TRUE OR COALESCE(p_cashback_amount, 0) > 0 THEN
        SELECT id, balance, expires_at
        INTO v_wallet
        FROM public.customer_cashback_wallets
        WHERE tenant_id = p_tenant_id AND phone = v_clean_phone
        FOR UPDATE;

        IF FOUND AND (v_wallet.expires_at IS NULL OR v_wallet.expires_at >= NOW()) AND v_wallet.balance > 0 THEN
          v_wallet_id := v_wallet.id;
          v_effective_max_cb_pct := CASE
            WHEN COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) <= 0
                 OR COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) >= 100
            THEN 100.0
            ELSE v_tenant.cashback_max_discount_percentage
          END;

          v_max_cb_allowed := ROUND(v_cb_base * (v_effective_max_cb_pct / 100.0), 2);
          v_cashback_discount := LEAST(v_wallet.balance, v_max_cb_allowed);
          IF p_cashback_amount IS NOT NULL AND p_cashback_amount > 0 THEN
            v_cashback_discount := LEAST(v_cashback_discount, p_cashback_amount);
          END IF;
          v_cashback_discount := GREATEST(0, ROUND(v_cashback_discount, 2));
        END IF;
      END IF;

      v_total := GREATEST(0, ROUND(v_base_total - v_cashback_discount, 2));

      IF GREATEST(0, v_cb_base - v_cashback_discount) > 0 AND COALESCE(v_tenant.cashback_rate, 0) > 0 THEN
        v_cashback_earned := ROUND(GREATEST(0, v_cb_base - v_cashback_discount) * (v_tenant.cashback_rate / 100.0), 2);
      END IF;

      IF v_cashback_discount > 0 AND v_wallet_id IS NOT NULL THEN
        UPDATE public.customer_cashback_wallets
        SET balance = GREATEST(0, balance - v_cashback_discount),
            updated_at = NOW()
        WHERE id = v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
        VALUES (
          v_wallet_id,
          p_tenant_id,
          NULL,
          -v_cashback_discount,
          'debit',
          'Abatimento na Mesa ' || COALESCE(NULLIF(TRIM(v_session.table_number), ''), p_session_id::text)
        );
      END IF;

      IF v_cashback_earned > 0 THEN
        IF v_tenant.cashback_validity_days IS NULL OR v_tenant.cashback_validity_days <= 0 THEN
          v_new_expires_at := NULL;
        ELSE
          v_new_expires_at := NOW() + (v_tenant.cashback_validity_days || ' days')::INTERVAL;
        END IF;

        INSERT INTO public.customer_cashback_wallets (tenant_id, phone, customer_name, balance, expires_at)
        VALUES (p_tenant_id, v_clean_phone, NULLIF(TRIM(v_resolved_name), ''), v_cashback_earned, v_new_expires_at)
        ON CONFLICT (tenant_id, phone) DO UPDATE
        SET balance = (CASE WHEN customer_cashback_wallets.expires_at IS NOT NULL AND customer_cashback_wallets.expires_at < NOW() THEN 0 ELSE customer_cashback_wallets.balance END) + v_cashback_earned,
            expires_at = v_new_expires_at,
            customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), customer_cashback_wallets.customer_name),
            updated_at = NOW()
        RETURNING id INTO v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
        VALUES (
          v_wallet_id,
          p_tenant_id,
          NULL,
          v_cashback_earned,
          'credit',
          'Cashback ganho na Mesa ' || COALESCE(NULLIF(TRIM(v_session.table_number), ''), p_session_id::text)
        );
      END IF;
    END IF;
  END IF;

  IF jsonb_typeof(v_final_payment_details) = 'object' THEN
    v_final_payment_details := v_final_payment_details || jsonb_build_object(
      'customer_phone', NULLIF(v_clean_phone, ''),
      'cashback_discount', v_cashback_discount,
      'cashback_earned', v_cashback_earned
    );
  END IF;

  UPDATE public.orders
  SET payment_status = 'paid',
      status = 'entregue',
      cash_session_id = COALESCE(cash_session_id, v_open_cash_session_id),
      payment_method = COALESCE(payment_method, p_payment_method),
      customer_phone = COALESCE(NULLIF(TRIM(customer_phone), ''), NULLIF(v_clean_phone, ''))
  WHERE table_session_id = p_session_id AND status != 'cancelado';

  UPDATE public.table_sessions
  SET subtotal = v_subtotal,
      service_fee = COALESCE(p_service_fee, 0),
      discount = COALESCE(p_discount, 0) + v_prior_cb_discounts + v_cashback_discount,
      total_amount = v_total,
      status = 'closed',
      closed_at = NOW(),
      payment_method = p_payment_method,
      payment_details = v_final_payment_details,
      customer_phone = COALESCE(NULLIF(v_clean_phone, ''), customer_phone),
      customer_name = COALESCE(NULLIF(TRIM(p_customer_name), ''), customer_name),
      updated_at = NOW()
  WHERE id = p_session_id;

  UPDATE public.restaurant_tables
  SET status = 'available',
      current_session_id = NULL,
      updated_at = NOW()
  WHERE id = v_session.table_id;

  RETURN jsonb_build_object(
    'success', true,
    'total_amount', v_total,
    'cash_session_id', v_open_cash_session_id,
    'cashback_discount', v_cashback_discount,
    'cashback_earned', v_cashback_earned,
    'customer_phone', NULLIF(v_clean_phone, '')
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.process_table_partial_cashback(
  uuid, uuid, text, text, text, text, numeric, boolean, numeric
) TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.revert_table_partial_cashback(
  uuid, text, numeric, numeric, text, text
) TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.close_table_session(
  uuid, uuid, text, jsonb, numeric, numeric, text, text, boolean, numeric, numeric
) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
