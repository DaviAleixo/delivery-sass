-- ==============================================================================
-- Migration: 20261201_pdv_cashback_support.sql
-- Description: Adiciona RPC segura `process_pdv_order_cashback` para permitir
--              que lojas que habilitarem `cashback_pdv_enabled` em Configurações
--              acumulem e abatam cashback no PDV Balcão para clientes com telefone.
-- ==============================================================================

ALTER TABLE public.tenants
    ADD COLUMN IF NOT EXISTS cashback_pdv_enabled boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.process_pdv_order_cashback(
    p_tenant_id uuid,
    p_order_id text,
    p_order_number text,
    p_customer_phone text,
    p_customer_name text DEFAULT 'Cliente Balcão',
    p_subtotal numeric DEFAULT 0,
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
    v_clean_phone text := REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '\D', '', 'g');
    v_subtotal numeric(10,2) := GREATEST(0, ROUND(COALESCE(p_subtotal, 0), 2));
    v_wallet RECORD;
    v_wallet_id uuid;
    v_effective_max_cb_pct numeric := 50.0;
    v_max_cb_allowed numeric(10,2) := 0;
    v_cashback_discount numeric(10,2) := 0;
    v_cashback_earned numeric(10,2) := 0;
    v_final_total numeric(10,2) := 0;
    v_new_expires_at timestamptz := NULL;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para processar cashback no PDV desta loja.';
    END IF;

    IF LENGTH(v_clean_phone) < 10 OR v_subtotal <= 0 THEN
        RETURN jsonb_build_object('success', false, 'reason', 'invalid_phone_or_subtotal');
    END IF;

    SELECT * INTO v_tenant FROM public.tenants WHERE id = p_tenant_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'reason', 'tenant_not_found');
    END IF;

    IF COALESCE(v_tenant.cashback_enabled, false) IS NOT TRUE
       OR (
           COALESCE(v_tenant.cashback_pdv_enabled, false) IS NOT TRUE
           AND COALESCE((v_tenant.payment_methods->>'cashback_pdv_enabled')::boolean, false) IS NOT TRUE
       ) THEN
        RETURN jsonb_build_object('success', false, 'reason', 'pdv_cashback_disabled');
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext(p_tenant_id::text || ':cb:' || v_clean_phone));

    IF p_use_cashback = true OR COALESCE(p_cashback_amount, 0) > 0 THEN
        SELECT id, balance, expires_at
        INTO v_wallet
        FROM public.customer_cashback_wallets
        WHERE tenant_id = p_tenant_id AND phone = v_clean_phone
        FOR UPDATE;

        IF FOUND AND (v_wallet.expires_at IS NULL OR v_wallet.expires_at >= now()) AND v_wallet.balance > 0 THEN
            v_wallet_id := v_wallet.id;
            v_effective_max_cb_pct := CASE
                WHEN COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) <= 0
                     OR COALESCE(v_tenant.cashback_max_discount_percentage, 50.0) >= 100
                THEN 100.0
                ELSE v_tenant.cashback_max_discount_percentage
            END;

            v_max_cb_allowed := ROUND(v_subtotal * (v_effective_max_cb_pct / 100.0), 2);
            v_cashback_discount := LEAST(v_wallet.balance, v_max_cb_allowed);
            IF p_cashback_amount IS NOT NULL AND p_cashback_amount > 0 THEN
                v_cashback_discount := LEAST(v_cashback_discount, p_cashback_amount);
            END IF;
            v_cashback_discount := GREATEST(0, ROUND(v_cashback_discount, 2));
        END IF;
    END IF;

    v_final_total := GREATEST(0, v_subtotal - v_cashback_discount);

    IF v_final_total > 0 AND COALESCE(v_tenant.cashback_rate, 0) > 0 THEN
        v_cashback_earned := ROUND(v_final_total * (v_tenant.cashback_rate / 100.0), 2);
    END IF;

    IF v_cashback_discount > 0 AND v_wallet_id IS NOT NULL THEN
        UPDATE public.customer_cashback_wallets
        SET balance = GREATEST(0, balance - v_cashback_discount), updated_at = NOW()
        WHERE id = v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
        VALUES (v_wallet_id, p_tenant_id, p_order_id, -v_cashback_discount, 'debit', 'Abatimento no PDV #' || COALESCE(NULLIF(TRIM(p_order_number), ''), p_order_id))
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING;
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
        VALUES (v_wallet_id, p_tenant_id, p_order_id, v_cashback_earned, 'credit', 'Cashback ganho no PDV #' || COALESCE(NULLIF(TRIM(p_order_number), ''), p_order_id))
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING;
    END IF;

    UPDATE public.orders
    SET cashback_discount = v_cashback_discount,
        cashback_earned = v_cashback_earned,
        total_amount = v_final_total,
        total = v_final_total
    WHERE id = p_order_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'cashback_discount', v_cashback_discount,
        'cashback_earned', v_cashback_earned,
        'final_total', v_final_total
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_pdv_order_cashback(uuid, text, text, text, text, numeric, boolean, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_pdv_order_cashback(uuid, text, text, text, text, numeric, boolean, numeric) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
