-- Migration: 20261130_cashback_no_limit_and_expiration.sql
-- Description: 1. Suporta cashback_max_discount_percentage = 0 ou 100 como SEM LIMITE (100% de abatimento permitido)
--              2. Suporta cashback_validity_days <= 0 ou NULL como VITALÍCIO (sem expiração)
--              3. Atualiza process_order_cashback, get_customer_cashback_balance e create_public_order

-- 1. Atualizar get_customer_cashback_balance
CREATE OR REPLACE FUNCTION public.get_customer_cashback_balance(p_tenant_id uuid, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_phone TEXT := REGEXP_REPLACE(p_phone, '\D', '', 'g');
    v_wallet RECORD;
    v_tenant RECORD;
    v_is_expired BOOLEAN := FALSE;
    v_effective_balance NUMERIC := 0.00;
    v_days_left INTEGER := NULL;
    v_max_pct NUMERIC := 50.0;
BEGIN
    SELECT cashback_enabled, cashback_rate, cashback_validity_days, cashback_max_discount_percentage
    INTO v_tenant
    FROM public.tenants
    WHERE id = p_tenant_id;

    IF v_tenant.cashback_max_discount_percentage IS NULL OR v_tenant.cashback_max_discount_percentage <= 0 OR v_tenant.cashback_max_discount_percentage >= 100 THEN
        v_max_pct := 100.0;
    ELSE
        v_max_pct := v_tenant.cashback_max_discount_percentage;
    END IF;

    IF NOT FOUND OR v_tenant.cashback_enabled IS NOT TRUE THEN
        RETURN jsonb_build_object(
            'enabled', false,
            'balance', 0.00,
            'rate', COALESCE(v_tenant.cashback_rate, 5.0),
            'max_discount_percentage', v_max_pct,
            'validity_days', COALESCE(v_tenant.cashback_validity_days, 15)
        );
    END IF;

    IF v_clean_phone IS NULL OR length(v_clean_phone) < 8 THEN
        RETURN jsonb_build_object(
            'enabled', true,
            'balance', 0.00,
            'rate', v_tenant.cashback_rate,
            'max_discount_percentage', v_max_pct,
            'validity_days', COALESCE(v_tenant.cashback_validity_days, 15)
        );
    END IF;

    SELECT id, balance, expires_at, customer_name
    INTO v_wallet
    FROM public.customer_cashback_wallets
    WHERE tenant_id = p_tenant_id AND phone = v_clean_phone;

    IF FOUND THEN
        -- Verifica se o saldo expirou
        IF v_wallet.expires_at IS NOT NULL AND v_wallet.expires_at < NOW() THEN
            v_is_expired := TRUE;
            v_effective_balance := 0.00;
            v_days_left := 0;
        ELSE
            v_effective_balance := COALESCE(v_wallet.balance, 0.00);
            IF v_wallet.expires_at IS NOT NULL THEN
                v_days_left := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_wallet.expires_at - NOW())) / 86400.0)::INTEGER);
            ELSE
                v_days_left := NULL; -- Vitalício
            END IF;
        END IF;

        RETURN jsonb_build_object(
            'enabled', true,
            'balance', v_effective_balance,
            'expires_at', v_wallet.expires_at,
            'days_left', v_days_left,
            'is_expired', v_is_expired,
            'rate', v_tenant.cashback_rate,
            'max_discount_percentage', v_max_pct,
            'validity_days', v_tenant.cashback_validity_days,
            'customer_name', v_wallet.customer_name
        );
    ELSE
        RETURN jsonb_build_object(
            'enabled', true,
            'balance', 0.00,
            'expires_at', NULL,
            'days_left', NULL,
            'is_expired', false,
            'rate', v_tenant.cashback_rate,
            'max_discount_percentage', v_max_pct,
            'validity_days', v_tenant.cashback_validity_days
        );
    END IF;
END;
$function$;

-- 2. Atualizar process_order_cashback para renovar validade e respeitar 0/100 como sem limite
CREATE OR REPLACE FUNCTION public.process_order_cashback(p_order_id text, p_action text DEFAULT 'all'::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_order RECORD;
    v_tenant RECORD;
    v_clean_phone TEXT;
    v_wallet RECORD;
    v_wallet_id UUID;
    v_validity_days INTEGER;
    v_new_expires_at TIMESTAMPTZ;
    v_discount_used NUMERIC := 0.00;
    v_earned_amount NUMERIC := 0.00;
    v_debited_now NUMERIC := 0.00;
    v_credited_now NUMERIC := 0.00;
    v_tx_inserted UUID;
    v_has_reversal BOOLEAN := FALSE;
BEGIN
    SELECT id, tenant_id, customer_phone, customer_name, total, total_amount, subtotal,
           cashback_discount, cashback_earned, status, payment_status, pix_refund_status
    INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Pedido não encontrado.');
    END IF;

    SELECT cashback_enabled, cashback_rate, cashback_validity_days, cashback_max_discount_percentage
    INTO v_tenant
    FROM public.tenants
    WHERE id = v_order.tenant_id;

    IF NOT FOUND OR v_tenant.cashback_enabled IS NOT TRUE THEN
        RETURN jsonb_build_object('success', true, 'message', 'Cashback desativado para esta loja.');
    END IF;

    v_clean_phone := REGEXP_REPLACE(COALESCE(v_order.customer_phone, ''), '\D', '', 'g');
    IF length(v_clean_phone) < 8 THEN
        RETURN jsonb_build_object('success', true, 'message', 'Telefone do cliente não elegível.');
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.customer_cashback_transactions
        WHERE order_id = v_order.id AND type = 'reversal'
    ) INTO v_has_reversal;

    IF LOWER(COALESCE(v_order.status, '')) IN ('cancelado', 'reembolsado')
       OR LOWER(COALESCE(v_order.pix_refund_status, '')) IN ('refunded', 'refund_pending')
       OR LOWER(COALESCE(v_order.payment_status, '')) = 'refunded'
       OR v_has_reversal THEN
        RETURN jsonb_build_object(
            'success', false,
            'blocked_by_cancellation_or_refund', true,
            'credited_now', 0.00,
            'debited_now', 0.00,
            'message', 'Pedido cancelado ou estornado não pode receber crédito de cashback.'
        );
    END IF;

    -- Suporte a Cashback Vitalício (Sem expiração quando <= 0 ou NULL)
    v_validity_days := v_tenant.cashback_validity_days;
    IF v_validity_days IS NULL OR v_validity_days <= 0 THEN
        v_new_expires_at := NULL;
    ELSE
        v_new_expires_at := NOW() + (v_validity_days || ' days')::INTERVAL;
    END IF;

    v_discount_used := COALESCE(v_order.cashback_discount, 0.00);
    v_earned_amount := COALESCE(v_order.cashback_earned, 0.00);

    INSERT INTO public.customer_cashback_wallets (
        tenant_id, phone, customer_name, balance, expires_at
    )
    VALUES (
        v_order.tenant_id, v_clean_phone, v_order.customer_name, 0.00, v_new_expires_at
    )
    ON CONFLICT (tenant_id, phone) DO UPDATE
    SET customer_name = COALESCE(EXCLUDED.customer_name, customer_cashback_wallets.customer_name),
        updated_at = NOW()
    RETURNING id INTO v_wallet_id;

    SELECT id, balance, expires_at
    INTO v_wallet
    FROM public.customer_cashback_wallets
    WHERE id = v_wallet_id
    FOR UPDATE;

    -- Zera saldo se expirou
    IF v_wallet.expires_at IS NOT NULL AND v_wallet.expires_at < NOW() AND COALESCE(v_wallet.balance, 0) > 0 THEN
        UPDATE public.customer_cashback_wallets
        SET balance = 0.00,
            updated_at = NOW()
        WHERE id = v_wallet_id;
    END IF;

    -- 1. Débito de cashback usado
    IF (p_action IN ('all', 'debit_only')) AND v_discount_used > 0 THEN
        v_tx_inserted := NULL;
        INSERT INTO public.customer_cashback_transactions (
            wallet_id, tenant_id, order_id, amount, type, description
        )
        VALUES (
            v_wallet_id, v_order.tenant_id, v_order.id, -v_discount_used, 'debit',
            'Abatimento no pedido #' || UPPER(SUBSTRING(v_order.id, 1, 6))
        )
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING
        RETURNING id INTO v_tx_inserted;

        IF v_tx_inserted IS NOT NULL THEN
            UPDATE public.customer_cashback_wallets
            SET balance = GREATEST(0, balance - v_discount_used),
                updated_at = NOW()
            WHERE id = v_wallet_id;
            v_debited_now := v_discount_used;
        END IF;
    END IF;

    -- 2. Crédito de cashback novo
    IF (p_action IN ('all', 'credit_only')) AND v_earned_amount > 0 THEN
        v_tx_inserted := NULL;
        INSERT INTO public.customer_cashback_transactions (
            wallet_id, tenant_id, order_id, amount, type, description
        )
        VALUES (
            v_wallet_id, v_order.tenant_id, v_order.id, v_earned_amount, 'credit',
            'Cashback ganho no pedido #' || UPPER(SUBSTRING(v_order.id, 1, 6))
        )
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING
        RETURNING id INTO v_tx_inserted;

        IF v_tx_inserted IS NOT NULL THEN
            UPDATE public.customer_cashback_wallets
            SET balance = balance + v_earned_amount,
                expires_at = v_new_expires_at,
                updated_at = NOW()
            WHERE id = v_wallet_id;
            v_credited_now := v_earned_amount;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'wallet_id', v_wallet_id,
        'discount_applied', v_discount_used,
        'cashback_earned', v_earned_amount,
        'debited_now', v_debited_now,
        'credited_now', v_credited_now,
        'expires_at', v_new_expires_at
    );
END;
$function$;

-- 3. Atualizar create_public_order para tratar cashback_max_discount_percentage <= 0 ou >= 100 como 100% (sem limite)
CREATE OR REPLACE FUNCTION public.create_public_order(
    p_tenant_id uuid,
    p_customer_name text,
    p_customer_phone text,
    p_delivery_type text,
    p_delivery_address text,
    p_payment_method text,
    p_items jsonb,
    p_coupon_code text DEFAULT NULL::text,
    p_notes text DEFAULT NULL::text,
    p_table_number text DEFAULT NULL::text,
    p_neighborhood text DEFAULT NULL::text,
    p_use_cashback boolean DEFAULT false,
    p_cashback_amount numeric DEFAULT NULL::numeric,
    p_card_brand text DEFAULT NULL::text,
    p_change_for text DEFAULT NULL::text,
    p_customer_email text DEFAULT NULL::text,
    p_order_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_tenant RECORD;
    v_order_id TEXT;
    v_requested_order_id TEXT;
    v_existing_order RECORD;
    v_order_number INT;
    v_tracking_token UUID := gen_random_uuid();
    v_subtotal NUMERIC(10,2) := 0;
    v_delivery_fee NUMERIC(10,2) := 0;
    v_discount NUMERIC(10,2) := 0;
    v_cashback_discount NUMERIC(10,2) := 0;
    v_cashback_earned NUMERIC(10,2) := 0;
    v_total NUMERIC(10,2) := 0;
    v_item JSONB;
    v_prod_id TEXT;
    v_qty NUMERIC(10,2);
    v_db_product RECORD;
    v_db_category RECORD;
    v_unit_price NUMERIC(10,2);
    v_add_total NUMERIC(10,2);
    v_add JSONB;
    v_add_price NUMERIC(10,2);
    v_add_qty NUMERIC(10,2);
    v_add_line_price NUMERIC(10,2);
    v_is_size_sel BOOLEAN;
    v_group_free_qty INT;
    v_verified_adds JSONB;
    v_item_subtotal NUMERIC(10,2);
    v_verified_items JSONB := '[]'::jsonb;
    v_coupon RECORD;
    v_coupon_id TEXT := NULL;
    v_clean_phone TEXT := regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g');
    v_coupon_usages_count INT := 0;
    v_wallet RECORD;
    v_wallet_id UUID := NULL;
    v_after_coupon NUMERIC(10,2);
    v_max_cb_allowed NUMERIC(10,2);
    v_norm_type TEXT := LOWER(COALESCE(p_delivery_type, 'delivery'));
    v_is_dine_in BOOLEAN := FALSE;
    v_is_pickup BOOLEAN := FALSE;
    v_table_rec RECORD;
    v_table_session_id UUID := NULL;
    v_clean_table_num TEXT := NULL;
    v_initial_status TEXT := 'pendente';
    v_payment_status TEXT := 'pending_delivery';
    v_neigh_item JSONB;
    v_matched_neigh BOOLEAN := FALSE;
    v_flavors JSONB;
    v_flavor JSONB;
    v_flavor_price NUMERIC(10,2);
    v_flavor_sum NUMERIC(10,2);
    v_flavor_max NUMERIC(10,2);
    v_flavor_cnt INT;
    v_size_key TEXT;
    v_resolved_sector_id UUID;
    v_effective_max_cb_pct NUMERIC := 50.0;
BEGIN
    SELECT *
    INTO v_tenant
    FROM public.tenants
    WHERE id = p_tenant_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Loja não encontrada.');
    END IF;

    IF v_tenant.is_active IS NOT TRUE THEN
        RETURN jsonb_build_object('success', false, 'message', 'Esta loja está temporariamente desativada.');
    END IF;

    v_requested_order_id := NULLIF(TRIM(COALESCE(p_order_id, '')), '');
    IF v_requested_order_id IS NOT NULL THEN
        SELECT * INTO v_existing_order
        FROM public.orders
        WHERE id = v_requested_order_id AND tenant_id = p_tenant_id
        LIMIT 1;

        IF FOUND THEN
            RETURN jsonb_build_object(
                'success', true,
                'idempotent_replay', true,
                'id', v_existing_order.id,
                'order_id', v_existing_order.id,
                'order_number', v_existing_order.order_number,
                'tracking_token', v_existing_order.tracking_token,
                'total', v_existing_order.total,
                'total_amount', v_existing_order.total_amount,
                'subtotal', v_existing_order.subtotal,
                'delivery_fee', v_existing_order.delivery_fee,
                'discount', v_existing_order.discount,
                'cashback_discount', v_existing_order.cashback_discount,
                'cashback_earned', v_existing_order.cashback_earned,
                'status', v_existing_order.status,
                'payment_status', v_existing_order.payment_status,
                'table_session_id', v_existing_order.table_session_id,
                'items', v_existing_order.items,
                'created_date', v_existing_order.created_date,
                'message', 'Pedido recuperado com sucesso!'
            );
        END IF;
    END IF;

    v_is_dine_in := (v_norm_type = 'dine_in' OR v_norm_type = 'mesa' OR p_table_number IS NOT NULL AND TRIM(p_table_number) <> '');
    v_is_pickup := (v_norm_type = 'pickup' OR v_norm_type = 'takeaway' OR v_norm_type = 'balcao');

    IF v_is_dine_in THEN
        IF v_tenant.accepts_dine_in IS FALSE THEN
            RETURN jsonb_build_object('success', false, 'message', 'Atendimento no salão desativado para esta loja.');
        END IF;
        v_clean_table_num := REGEXP_REPLACE(COALESCE(p_table_number, ''), '\D', '', 'g');
        IF v_clean_table_num = '' THEN
            v_clean_table_num := NULLIF(TRIM(p_table_number), '');
        END IF;

        IF v_clean_table_num IS NOT NULL THEN
            SELECT * INTO v_table_rec
            FROM public.restaurant_tables
            WHERE tenant_id = p_tenant_id
              AND (
                table_number::text = v_clean_table_num
                OR REGEXP_REPLACE(table_number::text, '\D', '', 'g') = v_clean_table_num
              )
            LIMIT 1;

            IF FOUND THEN
                IF v_table_rec.status = 'occupied' AND v_table_rec.current_session_id IS NOT NULL THEN
                    v_table_session_id := v_table_rec.current_session_id;
                ELSE
                    SELECT id INTO v_table_session_id
                    FROM public.table_sessions
                    WHERE tenant_id = p_tenant_id AND table_id = v_table_rec.id AND status = 'open'
                    ORDER BY opened_at DESC LIMIT 1;

                    IF v_table_session_id IS NULL THEN
                        INSERT INTO public.table_sessions (tenant_id, table_id, status, opened_at)
                        VALUES (p_tenant_id, v_table_rec.id, 'open', now())
                        RETURNING id INTO v_table_session_id;

                        UPDATE public.restaurant_tables
                        SET status = 'occupied', current_session_id = v_table_session_id
                        WHERE id = v_table_rec.id;
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('success', false, 'message', 'Carrinho de compras está vazio.');
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_prod_id := v_item->>'product_id';
        v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::numeric, 1));
        v_size_key := COALESCE(v_item->>'size_id', v_item->>'pizza_size_id', NULL);

        SELECT * INTO v_db_product
        FROM public.products
        WHERE id = v_prod_id AND tenant_id = p_tenant_id AND is_active = true
        LIMIT 1;

        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'message', 'Produto indisponível ou inativo: ' || COALESCE(v_item->>'product_name', ''));
        END IF;

        SELECT * INTO v_db_category
        FROM public.categories
        WHERE id = v_db_product.category_id AND tenant_id = p_tenant_id
        LIMIT 1;

        v_unit_price := v_db_product.price;

        v_flavors := v_item->'pizza_flavors';
        IF v_flavors IS NOT NULL AND jsonb_typeof(v_flavors) = 'array' AND jsonb_array_length(v_flavors) > 0 THEN
            v_flavor_sum := 0;
            v_flavor_max := 0;
            v_flavor_cnt := jsonb_array_length(v_flavors);

            FOR v_flavor IN SELECT * FROM jsonb_array_elements(v_flavors) LOOP
                SELECT price, pizza_prices INTO v_flavor_price, v_item
                FROM public.products
                WHERE id = (v_flavor->>'id') AND tenant_id = p_tenant_id;

                IF v_size_key IS NOT NULL AND v_item IS NOT NULL AND (v_item ? v_size_key) THEN
                    v_flavor_price := COALESCE((v_item->>v_size_key)::numeric, v_flavor_price);
                END IF;

                v_flavor_price := COALESCE(v_flavor_price, 0);
                v_flavor_sum := v_flavor_sum + v_flavor_price;
                IF v_flavor_price > v_flavor_max THEN
                    v_flavor_max := v_flavor_price;
                END IF;
            END LOOP;

            IF COALESCE(v_tenant.pizza_pricing_rule, 'highest_price') = 'average' THEN
                v_unit_price := ROUND(v_flavor_sum / GREATEST(1, v_flavor_cnt), 2);
            ELSE
                v_unit_price := v_flavor_max;
            END IF;
        ELSIF v_size_key IS NOT NULL AND v_db_product.pizza_prices IS NOT NULL AND (v_db_product.pizza_prices ? v_size_key) THEN
            v_unit_price := COALESCE((v_db_product.pizza_prices->>v_size_key)::numeric, v_unit_price);
        END IF;

        v_add_total := 0;
        v_verified_adds := '[]'::jsonb;
        IF v_item->'additionals' IS NOT NULL AND jsonb_typeof(v_item->'additionals') = 'array' THEN
            FOR v_add IN SELECT * FROM jsonb_array_elements(v_item->'additionals') LOOP
                v_add_price := NULL;
                v_is_size_sel := FALSE;
                v_group_free_qty := 0;
                v_add_qty := GREATEST(1, COALESCE((v_add->>'quantity')::numeric, 1));

                IF COALESCE(v_add->>'id', '') LIKE 'cat_var_%' THEN
                    v_add_price := 0;
                    v_is_size_sel := TRUE;
                ELSIF NULLIF(v_add->>'id', '') IS NOT NULL THEN
                    SELECT ci.price, COALESCE(cg.is_size_selector, false), COALESCE(cg.free_quantity, 0)
                    INTO v_add_price, v_is_size_sel, v_group_free_qty
                    FROM public.complement_items ci
                    LEFT JOIN public.complement_groups cg ON cg.id = ci.group_id
                    WHERE ci.id = v_add->>'id' AND ci.tenant_id = p_tenant_id AND ci.active = true
                    LIMIT 1;
                END IF;

                IF v_add_price IS NULL AND NULLIF(v_add->>'name', '') IS NOT NULL THEN
                    SELECT ci.price, COALESCE(cg.is_size_selector, false), COALESCE(cg.free_quantity, 0)
                    INTO v_add_price, v_is_size_sel, v_group_free_qty
                    FROM public.complement_items ci
                    LEFT JOIN public.complement_groups cg ON cg.id = ci.group_id
                    WHERE ci.tenant_id = p_tenant_id AND LOWER(TRIM(ci.name)) = LOWER(TRIM(v_add->>'name')) AND ci.active = true
                    LIMIT 1;
                END IF;

                IF v_add_price IS NULL AND NULLIF(v_add->>'name', '') IS NOT NULL THEN
                    SELECT pa.price INTO v_add_price
                    FROM public.product_additionals pa
                    WHERE pa.tenant_id = p_tenant_id AND pa.product_id = v_db_product.id AND LOWER(TRIM(pa.name)) = LOWER(TRIM(v_add->>'name')) AND pa.active = true
                    LIMIT 1;
                END IF;

                v_add_price := GREATEST(0, COALESCE(v_add_price, 0));

                IF v_is_size_sel THEN
                    IF v_add_price > 0 THEN
                        v_unit_price := v_add_price;
                    END IF;
                    v_add_line_price := 0;
                ELSIF v_group_free_qty > 0 AND v_add ? 'price' THEN
                    v_add_line_price := LEAST(v_add_price * v_add_qty, GREATEST(0, COALESCE((v_add->>'price')::numeric, 0)));
                ELSE
                    v_add_line_price := v_add_price * v_add_qty;
                END IF;

                v_add_total := v_add_total + v_add_line_price;
                v_verified_adds := v_verified_adds || jsonb_build_object(
                    'id', v_add->>'id',
                    'name', COALESCE(v_add->>'name', 'Adicional'),
                    'price', v_add_line_price,
                    'quantity', v_add_qty
                );
            END LOOP;
        END IF;

        v_resolved_sector_id := COALESCE(v_db_product.sector_id, v_db_category.sector_id);
        v_item_subtotal := (v_unit_price * v_qty) + v_add_total;
        v_subtotal := v_subtotal + v_item_subtotal;

        v_verified_items := v_verified_items || jsonb_build_object(
            'product_id', v_db_product.id,
            'product_name', v_db_product.name,
            'product_price', v_unit_price,
            'quantity', v_qty,
            'subtotal', v_item_subtotal,
            'additionals', v_verified_adds,
            'notes', COALESCE(v_item->>'notes', ''),
            'sector_id', v_resolved_sector_id,
            'size_id', v_size_key,
            'pizza_flavors', COALESCE(v_flavors, '[]'::jsonb)
        );
    END LOOP;

    -- Taxa de entrega
    IF NOT v_is_dine_in AND NOT v_is_pickup THEN
        IF v_tenant.free_delivery_threshold IS NOT NULL AND v_tenant.free_delivery_threshold > 0 AND v_subtotal >= v_tenant.free_delivery_threshold THEN
            v_delivery_fee := 0;
        ELSIF COALESCE(v_tenant.delivery_fee_type, 'fixed') = 'neighborhood' AND NULLIF(TRIM(COALESCE(p_neighborhood, '')), '') IS NOT NULL THEN
            v_matched_neigh := FALSE;
            IF jsonb_typeof(v_tenant.delivery_neighborhoods) = 'array' THEN
                FOR v_neigh_item IN SELECT * FROM jsonb_array_elements(v_tenant.delivery_neighborhoods) LOOP
                    IF LOWER(TRIM(COALESCE(v_neigh_item->>'name', ''))) = LOWER(TRIM(p_neighborhood)) THEN
                        v_delivery_fee := GREATEST(0, COALESCE((v_neigh_item->>'fee')::numeric, 0));
                        v_matched_neigh := TRUE;
                        EXIT;
                    END IF;
                END LOOP;
            END IF;
            IF NOT v_matched_neigh THEN
                IF COALESCE(v_tenant.delivery_unlisted_policy, 'block') = 'block' THEN
                    RETURN jsonb_build_object('success', false, 'message', 'Bairro fora da área de entrega desta loja.');
                ELSE
                    v_delivery_fee := GREATEST(0, COALESCE(v_tenant.delivery_fallback_fee, v_tenant.delivery_fee, 0));
                END IF;
            END IF;
        ELSE
            v_delivery_fee := GREATEST(0, COALESCE(v_tenant.delivery_fee, 0));
        END IF;
    ELSE
        v_delivery_fee := 0;
    END IF;

    -- Cupom de desconto
    IF NOT v_is_dine_in AND p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
        SELECT * INTO v_coupon
        FROM public.coupons
        WHERE tenant_id = p_tenant_id
          AND LOWER(code) = LOWER(TRIM(p_coupon_code))
          AND active = true
          AND (start_date IS NULL OR start_date <= now())
          AND (end_date IS NULL OR end_date >= now())
        FOR UPDATE;

        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'message', 'Cupom inválido, expirado ou inativo.');
        END IF;

        v_coupon_id := v_coupon.id;

        IF v_coupon.usage_limit IS NOT NULL THEN
            SELECT COUNT(*) INTO v_coupon_usages_count
            FROM public.coupon_usages
            WHERE tenant_id = p_tenant_id AND coupon_id = v_coupon.id;

            IF v_coupon_usages_count >= v_coupon.usage_limit THEN
                RETURN jsonb_build_object('success', false, 'message', 'Este cupom atingiu o limite máximo de utilizações.');
            END IF;
        END IF;

        IF v_coupon.min_order_value IS NOT NULL AND (v_subtotal + v_delivery_fee) < v_coupon.min_order_value THEN
            RETURN jsonb_build_object('success', false, 'message', 'Pedido mínimo de R$ ' || v_coupon.min_order_value || ' necessário para este cupom.');
        END IF;

        IF v_coupon.discount_type = 'percentage' THEN
            v_discount := ROUND((v_subtotal * (v_coupon.discount_value / 100.0)), 2);
        ELSE
            v_discount := LEAST(v_coupon.discount_value, v_subtotal);
        END IF;
    END IF;

    IF NOT v_is_dine_in AND COALESCE(v_tenant.min_order_value, 0) > 0 AND (v_subtotal + v_delivery_fee - v_discount) < v_tenant.min_order_value THEN
        RETURN jsonb_build_object('success', false, 'message', 'Valor mínimo do pedido é R$ ' || v_tenant.min_order_value);
    END IF;

    -- Cashback: cálculo com suporte a sem limite (0 ou 100 => 100% de abatimento) e saldo vitalício (expires_at IS NULL)
    v_after_coupon := GREATEST(0, v_subtotal + v_delivery_fee - v_discount);
    IF NOT v_is_dine_in AND COALESCE(v_tenant.cashback_enabled, false) = true AND LENGTH(v_clean_phone) >= 8 THEN
        IF p_use_cashback = true OR COALESCE(p_cashback_amount, 0) > 0 THEN
            SELECT * INTO v_wallet
            FROM public.customer_cashback_wallets
            WHERE tenant_id = p_tenant_id AND phone = v_clean_phone
            FOR UPDATE;

            IF FOUND AND v_wallet.balance > 0 AND (v_wallet.expires_at IS NULL OR v_wallet.expires_at >= NOW()) THEN
                v_wallet_id := v_wallet.id;
                
                -- Se cashback_max_discount_percentage for 0, 100 ou NULL => sem limite (100% de abatimento)
                IF v_tenant.cashback_max_discount_percentage IS NULL 
                   OR v_tenant.cashback_max_discount_percentage <= 0 
                   OR v_tenant.cashback_max_discount_percentage >= 100 THEN
                    v_effective_max_cb_pct := 100.0;
                ELSE
                    v_effective_max_cb_pct := v_tenant.cashback_max_discount_percentage;
                END IF;

                v_max_cb_allowed := ROUND(v_after_coupon * (v_effective_max_cb_pct / 100.0), 2);
                v_cashback_discount := LEAST(v_wallet.balance, v_max_cb_allowed);
                IF p_cashback_amount IS NOT NULL AND p_cashback_amount > 0 THEN
                    v_cashback_discount := LEAST(v_cashback_discount, p_cashback_amount);
                END IF;
                v_cashback_discount := GREATEST(0, ROUND(v_cashback_discount, 2));
            END IF;
        END IF;

        v_total := GREATEST(0, v_after_coupon - v_cashback_discount);
        IF v_total > 0 AND COALESCE(v_tenant.cashback_rate, 0) > 0 THEN
            v_cashback_earned := ROUND(GREATEST(0, v_subtotal - v_discount - v_cashback_discount) * (v_tenant.cashback_rate / 100.0), 2);
        END IF;
    ELSE
        v_total := v_after_coupon;
    END IF;

    -- Lock atômico sequencial
    PERFORM pg_advisory_xact_lock(hashtext('order_num_' || p_tenant_id::text));
    SELECT COALESCE(MAX(order_number), 0) + 1
    INTO v_order_number
    FROM public.orders
    WHERE tenant_id = p_tenant_id;

    v_order_id := COALESCE(
        NULLIF(TRIM(p_order_id), ''),
        'ord_' || to_char(now(), 'YYYYMMDDHH24MISS') || '_' || substr(md5(random()::text), 1, 6)
    );

    IF v_is_dine_in THEN
        v_initial_status := 'confirmado';
        v_payment_status := 'pending_cashier';
    ELSIF v_norm_type = 'pickup' THEN
        v_initial_status := 'pendente';
        v_payment_status := 'pending_cashier';
    ELSIF COALESCE(v_tenant.auto_accept_delivery, false) = true AND NOT v_is_pickup THEN
        v_initial_status := 'confirmado';
        v_payment_status := 'pending_delivery';
    ELSE
        v_initial_status := 'pendente';
        v_payment_status := 'pending_delivery';
    END IF;

    INSERT INTO public.orders (
        id, tenant_id, order_number, tracking_token, customer_name, customer_phone, customer_email,
        customer_address, delivery_address, total_amount, total, subtotal, delivery_fee,
        discount_amount, discount, cashback_discount, cashback_earned,
        status, payment_status, payment_method, card_brand, change_for,
        order_type, table_number, table_session_id,
        notes, coupon_code, items, created_date, updated_date
    ) VALUES (
        v_order_id, p_tenant_id, v_order_number, v_tracking_token,
        COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Mesa ' || COALESCE(v_clean_table_num, 'Salão')),
        COALESCE(v_clean_phone, ''), NULLIF(TRIM(COALESCE(p_customer_email, '')), ''),
        p_delivery_address, p_delivery_address, v_total, v_total, v_subtotal, v_delivery_fee,
        v_discount, v_discount, v_cashback_discount, v_cashback_earned,
        v_initial_status, v_payment_status, p_payment_method, p_card_brand,
        CASE WHEN NULLIF(REGEXP_REPLACE(COALESCE(p_change_for, ''), '[^0-9.]', '', 'g'), '') IS NOT NULL
             THEN REGEXP_REPLACE(p_change_for, '[^0-9.]', '', 'g')::numeric
             ELSE NULL END,
        CASE WHEN v_is_dine_in THEN 'dine_in' WHEN v_is_pickup THEN 'pickup' ELSE 'delivery' END,
        CASE WHEN v_is_pickup THEN 'Balcão' WHEN v_is_dine_in THEN COALESCE('Mesa ' || v_clean_table_num, p_table_number) ELSE NULL END,
        v_table_session_id,
        p_notes, CASE WHEN v_discount > 0 THEN UPPER(TRIM(p_coupon_code)) ELSE NULL END,
        v_verified_items, now(), now()
    ) ON CONFLICT (id) DO NOTHING;

    FOR v_item IN SELECT * FROM jsonb_array_elements(v_verified_items)
    LOOP
        INSERT INTO public.order_items (
            id, tenant_id, order_id, product_id, product_name, product_price,
            quantity, subtotal, created_date, updated_date
        ) VALUES (
            gen_random_uuid()::text, p_tenant_id, v_order_id, v_item->>'product_id',
            v_item->>'product_name', (v_item->>'product_price')::numeric,
            (v_item->>'quantity')::numeric, (v_item->>'subtotal')::numeric, now(), now()
        );
    END LOOP;

    IF v_discount > 0 AND v_coupon_id IS NOT NULL THEN
        INSERT INTO public.coupon_usages (id, tenant_id, coupon_id, user_email, order_id, created_date, updated_date)
        VALUES (
            gen_random_uuid()::text,
            p_tenant_id,
            v_coupon_id,
            COALESCE(NULLIF(TRIM(p_customer_email), '') || ' ', '') || '[phone:' || COALESCE(v_clean_phone, 'guest') || ']',
            v_order_id,
            now(),
            now()
        );
    END IF;

    IF v_cashback_discount > 0 AND v_wallet_id IS NOT NULL THEN
        UPDATE public.customer_cashback_wallets
        SET balance = GREATEST(0, balance - v_cashback_discount), updated_at = NOW()
        WHERE id = v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
        VALUES (v_wallet_id, p_tenant_id, v_order_id, -v_cashback_discount, 'debit', 'Abatimento no pedido #' || UPPER(SUBSTRING(v_order_id, 1, 6)));
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', false,
        'id', v_order_id,
        'order_id', v_order_id,
        'order_number', v_order_number,
        'tracking_token', v_tracking_token,
        'total', v_total,
        'total_amount', v_total,
        'subtotal', v_subtotal,
        'delivery_fee', v_delivery_fee,
        'discount', v_discount,
        'cashback_discount', v_cashback_discount,
        'cashback_earned', v_cashback_earned,
        'status', v_initial_status,
        'payment_status', v_payment_status,
        'table_session_id', v_table_session_id,
        'items', v_verified_items,
        'created_date', now(),
        'message', 'Pedido criado com sucesso!'
    );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_customer_cashback_balance(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.process_order_cashback(text, text) TO authenticated, service_role, anon;
GRANT EXECUTE ON FUNCTION public.create_public_order(
    uuid, text, text, text, text, text, jsonb, text, text, text, text, boolean, numeric, text, text, text, text
) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
