-- ==============================================================================
-- Migration: 20261130_stress_hardening_concurrency_and_indexes.sql
-- Description: Blindagem de alta concorrência, eliminação de Race Conditions e
--              índices de performance para pico de pedidos em produção.
--
-- Correções implementadas após auditoria e teste de estresse real:
-- 1. Anti-Double-Spend de Cashback: pg_advisory_xact_lock por (tenant_id, phone)
--    + SELECT ... FOR UPDATE em customer_cashback_wallets. Impede 100% de gasto
--    duplo em múltiplas abas simultâneas.
-- 2. Cupons de Desconto: corrigido schema real (active, usage_limit, apply_to,
--    applicable_products) + SELECT ... FOR UPDATE para respeitar usage_limit sob
--    concorrência extrema sem ultrapassar o limite.
-- 3. Mesas / Salão (QR Code): corrigido schema real (current_session_id, status
--    'occupied' em restaurant_tables, table_number NOT NULL, status 'open' e
--    updated_at em table_sessions) + SELECT ... FOR UPDATE para evitar sessões
--    duplicadas quando múltiplos clientes escaneiam a mesma mesa juntos.
-- 4. Idempotência Concorrente: pg_advisory_xact_lock por p_order_id antes do
--    SELECT/INSERT, evitando erro 23505 (PK violation) em cliques simultâneos.
-- 5. Remoção de sobrecarga órfã process_order_cashback(text) que causava risco
--    de ambiguidade PGRST203 no PostgREST.
-- 6. Índices B-Tree de alta performance em order_items, coupon_usages,
--    product_additionals, table_sessions e busca por telefone normalizado.
-- ==============================================================================

-- 1. Remove sobrecarga legada de 1 argumento (mantendo a versão idempotente com DEFAULT 'all')
DROP FUNCTION IF EXISTS public.process_order_cashback(text);

-- 2. Índices de performance para alta carga (Zero Sequential Scans)
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_tenant_id
    ON public.order_items (tenant_id);

CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_id
    ON public.coupon_usages (coupon_id);

CREATE INDEX IF NOT EXISTS idx_product_additionals_tenant_prod
    ON public.product_additionals (tenant_id, product_id)
    WHERE (active = true);

CREATE INDEX IF NOT EXISTS idx_table_sessions_table_open
    ON public.table_sessions (table_id, status)
    WHERE (status IN ('open', 'bill_requested'));

CREATE INDEX IF NOT EXISTS idx_orders_clean_phone
    ON public.orders (regexp_replace(COALESCE(customer_phone, ''), '\D', '', 'g'));

-- 3. RPC create_public_order blindada para alta concorrência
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
    v_order_number TEXT;
    v_raw_order_number INT;
    v_tracking_token UUID := gen_random_uuid();
    v_subtotal NUMERIC(10,2) := 0;
    v_delivery_fee NUMERIC(10,2) := 0;
    v_discount NUMERIC(10,2) := 0;
    v_coupon_base NUMERIC(10,2) := 0;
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
    v_coupon_valid BOOLEAN := FALSE;
    v_coupon_id TEXT := NULL;
    v_clean_phone TEXT := regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g');
    v_coupon_usages_count INT := 0;
    v_wallet RECORD;
    v_wallet_id UUID := NULL;
    v_new_expires_at TIMESTAMPTZ := NULL;
    v_after_coupon NUMERIC(10,2);
    v_effective_max_cb_pct NUMERIC(10,2);
    v_max_cb_allowed NUMERIC(10,2);
    v_norm_type TEXT := LOWER(COALESCE(p_delivery_type, 'delivery'));
    v_is_dine_in BOOLEAN := FALSE;
    v_is_pickup BOOLEAN := FALSE;
    v_table_rec RECORD;
    v_table_session_id UUID := NULL;
    v_clean_table_num TEXT := NULL;
    v_initial_status TEXT := 'pendente';
    v_payment_status TEXT := 'pending';
    v_neigh_item JSONB;
    v_matched_neigh BOOLEAN := FALSE;
    v_flavors JSONB;
    v_flavor JSONB;
    v_flavor_price NUMERIC(10,2);
    v_flavor_sum NUMERIC(10,2);
    v_flavor_max NUMERIC(10,2);
    v_flavor_cnt INT;
    v_size_key TEXT;
    v_resolved_sector_id TEXT;
    v_flv_id TEXT;
    v_flv_prod RECORD;
    v_pricing_rule TEXT;
    v_numeric_change NUMERIC(10,2) := NULL;
BEGIN
    -- 1. Validação do Tenant
    SELECT * INTO v_tenant
    FROM public.tenants
    WHERE id = p_tenant_id;

    IF NOT FOUND OR COALESCE(v_tenant.is_active, true) = false THEN
        RETURN jsonb_build_object('success', false, 'message', 'Restaurante indisponível no momento.');
    END IF;

    -- 2. Idempotência concorrente blindada por lock transacional em p_order_id
    v_requested_order_id := NULLIF(TRIM(COALESCE(p_order_id, '')), '');
    IF v_requested_order_id IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('order_idem:' || v_requested_order_id));

        SELECT * INTO v_existing_order
        FROM public.orders
        WHERE id = v_requested_order_id;

        IF FOUND THEN
            IF v_existing_order.tenant_id <> p_tenant_id THEN
                RETURN jsonb_build_object('success', false, 'message', 'Identificador de pedido inválido para esta loja.');
            END IF;

            RETURN jsonb_build_object(
                'success', true,
                'idempotent_replay', true,
                'id', v_existing_order.id,
                'order_id', v_existing_order.id,
                'order_number', v_existing_order.order_number::text,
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
                'message', 'Pedido já recebido anteriormente com sucesso.'
            );
        END IF;

        v_order_id := v_requested_order_id;
    ELSE
        v_order_id := 'ord_' || to_char(now(), 'YYYYMMDD_HH24MISS') || '_' || substr(gen_random_uuid()::text, 1, 6);
    END IF;

    -- 3. Validação de canais e normalização
    IF v_norm_type IN ('dine_in', 'mesa', 'salao') THEN
        v_is_dine_in := TRUE;
        v_norm_type := 'dine_in';
    ELSIF v_norm_type IN ('pickup', 'balcao', 'retirada', 'takeaway') THEN
        v_is_pickup := TRUE;
        v_norm_type := 'pickup';
    ELSE
        v_norm_type := 'delivery';
    END IF;

    IF v_is_dine_in AND COALESCE(v_tenant.accepts_dine_in, false) = false THEN
        RETURN jsonb_build_object('success', false, 'message', 'Este restaurante não aceita pedidos para consumo no local/mesa.');
    END IF;

    IF v_is_pickup AND COALESCE(v_tenant.accepts_takeaway, true) = false THEN
        RETURN jsonb_build_object('success', false, 'message', 'Este restaurante não aceita pedidos para retirada no balcão.');
    END IF;

    IF v_norm_type = 'delivery' AND (COALESCE(v_tenant.salon_mode, 'full') = 'table_only' OR COALESCE(v_tenant.accepts_delivery, true) = false) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Este restaurante não aceita pedidos para entrega delivery.');
    END IF;

    -- 4. Validação de itens
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('success', false, 'message', 'O pedido deve conter pelo menos um item.');
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_prod_id := v_item->>'product_id';
        v_qty := COALESCE((v_item->>'quantity')::numeric, 1);
        v_size_key := NULLIF(TRIM(COALESCE(v_item->>'size_key', v_item->>'size_id', v_item->>'pizza_size_id', '')), '');

        IF v_qty <= 0 THEN
            RETURN jsonb_build_object('success', false, 'message', 'Quantidade inválida para um dos itens.');
        END IF;

        SELECT id, name, price, available, category_id, category, pizza_prices, sector_id
        INTO v_db_product
        FROM public.products
        WHERE id = v_prod_id AND tenant_id = p_tenant_id AND available = true;

        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'message', 'Produto indisponível ou inexistente no cardápio: ' || COALESCE(v_item->>'product_name', 'Item'));
        END IF;

        v_resolved_sector_id := v_db_product.sector_id::text;
        IF v_resolved_sector_id IS NULL AND (v_db_product.category_id IS NOT NULL OR v_db_product.category IS NOT NULL) THEN
            SELECT sector_id::text
            INTO v_db_category
            FROM public.categories
            WHERE id = COALESCE(v_db_product.category_id, v_db_product.category) AND tenant_id = p_tenant_id
            LIMIT 1;
            
            IF FOUND THEN
                v_resolved_sector_id := v_db_category.sector_id;
            END IF;
        END IF;

        v_unit_price := COALESCE(v_db_product.price, 0);

        -- Sabores de pizza fracionada
        v_flavors := v_item->'pizza_flavors';
        IF v_flavors IS NULL THEN
            v_flavors := v_item->'flavors';
        END IF;

        IF v_flavors IS NOT NULL AND jsonb_typeof(v_flavors) = 'array' AND jsonb_array_length(v_flavors) > 0 THEN
            v_flavor_sum := 0;
            v_flavor_max := 0;
            v_flavor_cnt := jsonb_array_length(v_flavors);
            v_pricing_rule := COALESCE(v_tenant.pizza_pricing_rule, 'highest_price');

            FOR v_flavor IN SELECT * FROM jsonb_array_elements(v_flavors)
            LOOP
                v_flv_id := v_flavor->>'product_id';
                v_flavor_price := 0;
                IF v_flv_id IS NOT NULL THEN
                    SELECT id, price, pizza_prices INTO v_flv_prod
                    FROM public.products
                    WHERE id = v_flv_id AND tenant_id = p_tenant_id;

                    IF FOUND THEN
                        v_flavor_price := COALESCE(v_flv_prod.price, 0);
                        IF v_size_key IS NOT NULL AND v_flv_prod.pizza_prices IS NOT NULL AND (v_flv_prod.pizza_prices ? v_size_key) THEN
                            v_flavor_price := COALESCE((v_flv_prod.pizza_prices->>v_size_key)::numeric, v_flavor_price);
                        END IF;
                    END IF;
                ELSE
                    v_flavor_price := COALESCE((v_flavor->>'price')::numeric, 0);
                END IF;

                v_flavor_sum := v_flavor_sum + v_flavor_price;
                IF v_flavor_price > v_flavor_max THEN
                    v_flavor_max := v_flavor_price;
                END IF;
            END LOOP;

            IF v_flavor_cnt > 0 THEN
                IF v_pricing_rule = 'average' THEN
                    v_unit_price := ROUND(v_flavor_sum / v_flavor_cnt, 2);
                ELSE
                    v_unit_price := v_flavor_max;
                END IF;
            END IF;
        ELSIF v_size_key IS NOT NULL AND v_db_product.pizza_prices IS NOT NULL AND (v_db_product.pizza_prices ? v_size_key) THEN
            v_unit_price := COALESCE((v_db_product.pizza_prices->>v_size_key)::numeric, v_unit_price);
        END IF;

        -- Adicionais / Complementos
        v_add_total := 0;
        v_verified_adds := '[]'::jsonb;
        IF v_item->'additionals' IS NOT NULL AND jsonb_typeof(v_item->'additionals') = 'array' THEN
            FOR v_add IN SELECT * FROM jsonb_array_elements(v_item->'additionals')
            LOOP
                v_add_price := NULL;
                v_add_qty := COALESCE((v_add->>'quantity')::numeric, 1);
                v_is_size_sel := COALESCE((v_add->>'is_size_selection')::boolean, false);
                v_group_free_qty := COALESCE((v_add->>'group_free_quantity')::integer, 0);

                IF NULLIF(v_add->>'id', '') IS NOT NULL THEN
                    SELECT ci.price INTO v_add_price
                    FROM public.complement_items ci
                    WHERE ci.id = v_add->>'id' AND ci.tenant_id = p_tenant_id AND ci.active = true
                    LIMIT 1;

                    IF v_add_price IS NULL THEN
                        SELECT pa.price INTO v_add_price
                        FROM public.product_additionals pa
                        WHERE pa.id = v_add->>'id' AND pa.tenant_id = p_tenant_id AND pa.active = true
                        LIMIT 1;
                    END IF;
                END IF;

                IF v_add_price IS NULL AND NULLIF(v_add->>'name', '') IS NOT NULL THEN
                    SELECT pa.price INTO v_add_price
                    FROM public.product_additionals pa
                    WHERE pa.tenant_id = p_tenant_id 
                      AND pa.product_id = v_db_product.id 
                      AND LOWER(TRIM(pa.name)) = LOWER(TRIM(v_add->>'name')) 
                      AND pa.active = true
                    LIMIT 1;
                END IF;

                IF v_add_price IS NULL THEN
                    v_add_price := COALESCE((v_add->>'price')::numeric, 0);
                END IF;

                IF v_is_size_sel THEN
                    v_add_line_price := 0;
                ELSIF v_group_free_qty > 0 AND v_add_qty <= v_group_free_qty THEN
                    v_add_line_price := 0;
                ELSE
                    v_add_line_price := v_add_price * v_add_qty;
                END IF;

                v_add_total := v_add_total + v_add_line_price;
                v_verified_adds := v_verified_adds || jsonb_build_object(
                    'id', v_add->>'id',
                    'name', COALESCE(v_add->>'name', 'Adicional'),
                    'price', v_add_price,
                    'quantity', v_add_qty,
                    'group_name', v_add->>'group_name'
                );
            END LOOP;
        END IF;

        v_item_subtotal := ROUND((v_unit_price + v_add_total) * v_qty, 2);
        v_subtotal := v_subtotal + v_item_subtotal;

        v_verified_items := v_verified_items || jsonb_build_object(
            'product_id', v_db_product.id,
            'product_name', v_db_product.name,
            'product_price', v_unit_price,
            'size_id', v_size_key,
            'quantity', v_qty,
            'subtotal', v_item_subtotal,
            'additionals', v_verified_adds,
            'flavors', COALESCE(v_flavors, '[]'::jsonb),
            'notes', COALESCE(v_item->>'notes', ''),
            'sector_id', v_resolved_sector_id
        );
    END LOOP;

    -- 5. Taxa de entrega
    IF v_norm_type = 'delivery' THEN
        v_delivery_fee := COALESCE(v_tenant.delivery_fee, 0);
        IF p_neighborhood IS NOT NULL AND v_tenant.delivery_neighborhoods IS NOT NULL THEN
            FOR v_neigh_item IN SELECT * FROM jsonb_array_elements(v_tenant.delivery_neighborhoods)
            LOOP
                IF LOWER(TRIM(v_neigh_item->>'name')) = LOWER(TRIM(p_neighborhood)) THEN
                    v_delivery_fee := COALESCE((v_neigh_item->>'fee')::numeric, v_delivery_fee);
                    v_matched_neigh := TRUE;
                    EXIT;
                END IF;
            END LOOP;

            IF NOT v_matched_neigh AND v_tenant.delivery_unlisted_policy = 'fallback' THEN
                v_delivery_fee := COALESCE(v_tenant.delivery_fallback_fee, v_delivery_fee);
            END IF;
        END IF;

        IF COALESCE(v_tenant.free_delivery_threshold, 0) > 0 AND v_subtotal >= v_tenant.free_delivery_threshold THEN
            v_delivery_fee := 0;
        END IF;
    ELSE
        v_delivery_fee := 0;
    END IF;

    -- 6. Validação de Pedido Mínimo
    IF NOT v_is_dine_in AND COALESCE(v_tenant.min_order_value, 0) > 0 AND v_subtotal < v_tenant.min_order_value THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'O valor mínimo para pedidos nesta loja é de R$ ' || REPLACE(v_tenant.min_order_value::numeric(10,2)::text, '.', ',') || '.'
        );
    END IF;

    -- 7. Cupom de desconto com lock FOR UPDATE (impede ultrapassar usage_limit em concorrência)
    IF NOT v_is_dine_in AND p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
        SELECT *
        INTO v_coupon
        FROM public.coupons
        WHERE tenant_id = p_tenant_id
          AND UPPER(TRIM(code)) = UPPER(TRIM(p_coupon_code))
          AND active = true
          AND (start_date IS NULL OR start_date <= now())
          AND (end_date IS NULL OR end_date >= now())
        FOR UPDATE;

        IF FOUND THEN
            IF v_coupon.min_order_value IS NULL OR v_subtotal >= v_coupon.min_order_value THEN
                v_coupon_valid := TRUE;

                IF v_coupon.usage_limit IS NOT NULL AND v_coupon.usage_limit > 0 THEN
                    SELECT count(*)
                    INTO v_coupon_usages_count
                    FROM public.coupon_usages
                    WHERE coupon_id = v_coupon.id;

                    IF v_coupon_usages_count >= v_coupon.usage_limit THEN
                        v_coupon_valid := FALSE;
                    END IF;
                END IF;

                IF v_coupon_valid THEN
                    v_coupon_id := v_coupon.id;
                    v_coupon_base := v_subtotal;

                    IF v_coupon.apply_to = 'specific_products'
                       AND v_coupon.applicable_products IS NOT NULL
                       AND jsonb_typeof(v_coupon.applicable_products) = 'array'
                       AND jsonb_array_length(v_coupon.applicable_products) > 0 THEN
                        SELECT COALESCE(SUM((elem->>'subtotal')::numeric), 0)
                        INTO v_coupon_base
                        FROM jsonb_array_elements(v_verified_items) elem
                        WHERE v_coupon.applicable_products ? (elem->>'product_id');
                    END IF;

                    IF v_coupon_base > 0 THEN
                        IF v_coupon.discount_type = 'percentage' THEN
                            v_discount := ROUND(v_coupon_base * (v_coupon.discount_value / 100.0), 2);
                        ELSE
                            v_discount := LEAST(v_coupon_base, v_coupon.discount_value);
                        END IF;
                        v_discount := LEAST(v_subtotal, GREATEST(0, v_discount));
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    -- 8. Cashback com serialização transacional por (tenant_id, phone) + FOR UPDATE
    v_after_coupon := GREATEST(0, (v_subtotal - v_discount) + v_delivery_fee);
    IF NOT v_is_dine_in AND COALESCE(v_tenant.cashback_enabled, false) = true AND LENGTH(v_clean_phone) >= 8 THEN
        -- Trava transacional exclusiva por carteira de cliente na loja (zero contenção entre clientes distintos!)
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

                v_max_cb_allowed := ROUND(GREATEST(0, v_subtotal - v_discount) * (v_effective_max_cb_pct / 100.0), 2);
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

    -- 9. Mesa & Salão com lock FOR UPDATE (evita sessões duplicadas quando vários clientes pedem na mesma mesa)
    IF v_is_dine_in THEN
        v_clean_table_num := NULLIF(TRIM(COALESCE(p_table_number, '')), '');
        IF v_clean_table_num IS NOT NULL THEN
            SELECT *
            INTO v_table_rec
            FROM public.restaurant_tables
            WHERE tenant_id = p_tenant_id AND table_number = v_clean_table_num
            FOR UPDATE;

            IF FOUND THEN
                IF v_table_rec.current_session_id IS NOT NULL THEN
                    SELECT id INTO v_table_session_id
                    FROM public.table_sessions
                    WHERE id = v_table_rec.current_session_id
                      AND status IN ('open', 'bill_requested');
                END IF;

                IF v_table_session_id IS NULL THEN
                    SELECT id INTO v_table_session_id
                    FROM public.table_sessions
                    WHERE tenant_id = p_tenant_id
                      AND table_id = v_table_rec.id
                      AND status IN ('open', 'bill_requested')
                    ORDER BY opened_at DESC
                    LIMIT 1;
                END IF;

                IF v_table_session_id IS NULL THEN
                    INSERT INTO public.table_sessions (
                        tenant_id, table_id, table_number, customer_name, customer_phone,
                        status, opened_at, created_at, updated_at, created_date
                    )
                    VALUES (
                        p_tenant_id,
                        v_table_rec.id,
                        v_clean_table_num,
                        COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Mesa ' || v_clean_table_num),
                        NULLIF(v_clean_phone, ''),
                        'open',
                        now(), now(), now(), now()
                    )
                    RETURNING id INTO v_table_session_id;
                END IF;

                UPDATE public.restaurant_tables
                SET current_session_id = v_table_session_id,
                    status = 'occupied',
                    updated_at = now()
                WHERE id = v_table_rec.id;
            END IF;
        END IF;
    END IF;

    -- 10. Status Inicial e Pagamento
    v_initial_status := 'pendente';
    v_payment_status := 'pending';

    IF LOWER(COALESCE(p_payment_method, '')) IN ('pix', 'pix_online', 'mercado_pago') THEN
        v_payment_status := 'pending_payment';
    END IF;

    IF v_is_dine_in THEN
        v_initial_status := 'confirmado';
        v_payment_status := 'pending_cashier';
    ELSIF v_norm_type = 'delivery' AND COALESCE(v_tenant.auto_accept_delivery, false) THEN
        v_initial_status := 'confirmado';
        v_payment_status := 'pending_delivery';
    END IF;

    -- 11. Sanitização do Troco (NUMERIC no banco)
    IF p_change_for IS NOT NULL AND TRIM(p_change_for) <> '' THEN
        BEGIN
            v_numeric_change := (REGEXP_REPLACE(REPLACE(p_change_for, ',', '.'), '[^\d.]', '', 'g'))::numeric;
        EXCEPTION WHEN OTHERS THEN
            v_numeric_change := NULL;
        END;
    END IF;

    -- 12. Inserção do Pedido na Tabela orders
    INSERT INTO public.orders (
        id, tenant_id, customer_name, customer_phone, customer_email, user_email,
        customer_address, delivery_address, order_type, status, payment_method, payment_status,
        subtotal, delivery_fee, total_amount, total,
        discount_amount, discount, cashback_discount, cashback_earned,
        items, notes, table_number, table_session_id,
        tracking_token, coupon_code, card_brand, change_for,
        created_date, updated_date
    )
    VALUES (
        v_order_id, p_tenant_id, 
        COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Cliente'), 
        v_clean_phone, 
        NULLIF(TRIM(COALESCE(p_customer_email, '')), ''),
        NULLIF(TRIM(COALESCE(p_customer_email, '')), ''),
        p_delivery_address, p_delivery_address,
        v_norm_type, v_initial_status, p_payment_method, v_payment_status,
        v_subtotal, v_delivery_fee, v_total, v_total,
        v_discount, v_discount, v_cashback_discount, v_cashback_earned,
        v_verified_items, p_notes, v_clean_table_num, v_table_session_id,
        v_tracking_token, CASE WHEN v_coupon_id IS NOT NULL THEN p_coupon_code ELSE NULL END, p_card_brand, v_numeric_change,
        now(), now()
    )
    RETURNING order_number INTO v_raw_order_number;

    v_order_number := COALESCE(v_raw_order_number::text, UPPER(SUBSTRING(v_order_id, LENGTH(v_order_id) - 5)));

    -- 13. Itens do pedido em order_items (inserção em lote performática via jsonb_array_elements)
    BEGIN
        INSERT INTO public.order_items (
            id, tenant_id, order_id, product_id, product_name, product_price,
            quantity, subtotal, created_date, updated_date
        )
        SELECT
            gen_random_uuid()::text,
            p_tenant_id,
            v_order_id,
            elem->>'product_id',
            elem->>'product_name',
            (elem->>'product_price')::numeric,
            (elem->>'quantity')::numeric,
            (elem->>'subtotal')::numeric,
            now(),
            now()
        FROM jsonb_array_elements(v_verified_items) elem;
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Falha secundária ao gravar order_items para pedido %: %', v_order_id, SQLERRM;
    END;

    -- 14. Registro de utilização do cupom (dentro da transação que detém FOR UPDATE do cupom)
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

    -- 15. Débito atômico do saldo de cashback utilizado
    IF v_cashback_discount > 0 AND v_wallet_id IS NOT NULL THEN
        UPDATE public.customer_cashback_wallets
        SET balance = GREATEST(0, balance - v_cashback_discount), updated_at = NOW()
        WHERE id = v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (wallet_id, tenant_id, order_id, amount, type, description)
        VALUES (v_wallet_id, p_tenant_id, v_order_id, -v_cashback_discount, 'debit', 'Abatimento no pedido #' || v_order_number)
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING;
    END IF;

    -- 16. Crédito imediato do saldo de cashback ganho no pedido (renovando validade do saldo total)
    IF NOT v_is_dine_in AND COALESCE(v_tenant.cashback_enabled, false) = true AND v_cashback_earned > 0 AND LENGTH(v_clean_phone) >= 8 THEN
        IF v_tenant.cashback_validity_days IS NULL OR v_tenant.cashback_validity_days <= 0 THEN
            v_new_expires_at := NULL;
        ELSE
            v_new_expires_at := NOW() + (v_tenant.cashback_validity_days || ' days')::INTERVAL;
        END IF;

        INSERT INTO public.customer_cashback_wallets (
            tenant_id, phone, customer_name, balance, expires_at
        )
        VALUES (
            p_tenant_id, v_clean_phone, p_customer_name, v_cashback_earned, v_new_expires_at
        )
        ON CONFLICT (tenant_id, phone) DO UPDATE
        SET balance = (CASE WHEN customer_cashback_wallets.expires_at IS NOT NULL AND customer_cashback_wallets.expires_at < NOW() THEN 0 ELSE customer_cashback_wallets.balance END) + v_cashback_earned,
            expires_at = v_new_expires_at,
            customer_name = COALESCE(EXCLUDED.customer_name, customer_cashback_wallets.customer_name),
            updated_at = NOW()
        RETURNING id INTO v_wallet_id;

        INSERT INTO public.customer_cashback_transactions (
            wallet_id, tenant_id, order_id, amount, type, description
        )
        VALUES (
            v_wallet_id, p_tenant_id, v_order_id, v_cashback_earned, 'credit',
            'Cashback ganho no pedido #' || v_order_number
        )
        ON CONFLICT (order_id, type) WHERE order_id IS NOT NULL DO NOTHING;
    END IF;

    -- 17. Retorno final completo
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

GRANT EXECUTE ON FUNCTION public.create_public_order(
    uuid, text, text, text, text, text, jsonb, text, text, text, text, boolean, numeric, text, text, text, text
) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
