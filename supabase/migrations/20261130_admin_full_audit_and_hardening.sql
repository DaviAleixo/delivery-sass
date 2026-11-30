-- ==============================================================================
-- Migration: 20261130_admin_full_audit_and_hardening.sql
-- Description: Pacote completo de correção, sincronização de RPCs ausentes,
--              políticas RLS, integridade financeira e performance do Painel Admin.
--
-- Falhas corrigidas em Produção (jqwtnzdsaivbjudvjhld):
-- 1. production_sectors: estava com RLS ativo e ZERO policies (bloqueava 100%
--    de leitura/criação/edição de setores em Configurações, KDS e Produtos).
-- 2. print_jobs + 4 RPCs do Spooler Autônomo (generate_spooler_pairing_code,
--    spooler_pair, spooler_poll, spooler_ack) + trigger fn_orders_sync_print_jobs
--    estavam ausentes no banco de produção (erro 404 ao parear impressora).
-- 3. add_cash_movement estava ausente em produção (erro 404 ao registrar Sangria,
--    Suprimento ou Despesa na Gestão de Caixa).
-- 4. process_table_payment usava colunas inexistentes em cash_movements (reason,
--    payment_method, created_by), faltava 'extensions' no search_path para digest()
--    e filtrava 'cancelled' em inglês (cobrando itens 'cancelado' na comanda!).
-- 5. release_table e open_table_session corrigidos para português/inglês e vínculo
--    de current_session_id em restaurant_tables.
-- 6. update_tenant_settings corrigido para permitir desativar/limpar Frete Grátis
--    (free_delivery_threshold = NULL), mapear restaurant_name/restaurant_logo e
--    proteger casts numéricos contra strings vazias.
-- 7. get_sales_metrics (Dashboard) e get_financial_overview (Financeiro) corrigidos
--    para NUNCA somar pedidos cancelados ('cancelado') no faturamento/ticket médio
--    ou no saldo em dinheiro da gaveta.
-- 8. update_financial_account_name, get_customer_addresses, save_customer_address,
--    delete_customer_address, update_customer_name_by_phone, get_coupon_usage_count,
--    convert_pix_order_to_delivery e get_public_table_session implantados.
-- 9. Fechamento de policy anônima aberta em user_addresses + índices operacionais.
-- ==============================================================================

-- ============================================================================
-- 0. CORREÇÃO CRÍTICA DE SEGURANÇA MULTI-TENANT (is_authorized_for_tenant)
--    Em funções SECURITY DEFINER pertencentes a 'postgres', current_user é
--    SEMPRE 'postgres', o que anulava a checagem anterior!
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_authorized_for_tenant(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT COALESCE(
        auth.role() = 'service_role'
        OR (
            session_user = 'postgres'
            AND COALESCE(NULLIF(current_setting('role', true), ''), 'none') IN ('none', 'postgres')
        )
        OR public.is_super_admin()
        OR (
            p_tenant_id IS NOT NULL
            AND public.get_auth_tenant_id() IS NOT NULL
            AND p_tenant_id = public.get_auth_tenant_id()
        ),
        FALSE
    );
$function$;

CREATE OR REPLACE FUNCTION public.update_tenant_payment_methods(p_tenant_id uuid, p_payment_methods jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para alterar formas de pagamento desta loja.';
    END IF;

    UPDATE public.tenants
    SET
        payment_methods = p_payment_methods,
        updated_date = NOW()
    WHERE id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'tenant_id', p_tenant_id,
        'payment_methods', p_payment_methods
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_tenant_delivery_drivers(p_tenant_id uuid, p_drivers jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para alterar entregadores desta loja.';
    END IF;

    UPDATE public.tenants
    SET delivery_drivers = p_drivers,
        updated_date = now()
    WHERE id = p_tenant_id
    RETURNING delivery_drivers INTO v_result;

    RETURN jsonb_build_object('success', true, 'delivery_drivers', v_result);
END;
$function$;

-- ============================================================================
-- 1. SETORES DE PRODUÇÃO (production_sectors) — CORREÇÃO DE RLS E CONSTRAINTS
-- ============================================================================
ALTER TABLE public.production_sectors
    DROP CONSTRAINT IF EXISTS production_sectors_content_mode_check;

ALTER TABLE public.production_sectors
    ADD CONSTRAINT production_sectors_content_mode_check
    CHECK (content_mode IN ('production_only', 'full_ticket', 'short_receipt'));

ALTER TABLE public.production_sectors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public select production_sectors" ON public.production_sectors;
CREATE POLICY "Public select production_sectors"
    ON public.production_sectors
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Admin insert own production_sectors" ON public.production_sectors;
CREATE POLICY "Admin insert own production_sectors"
    ON public.production_sectors
    FOR INSERT
    TO authenticated
    WITH CHECK (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Admin update own production_sectors" ON public.production_sectors;
CREATE POLICY "Admin update own production_sectors"
    ON public.production_sectors
    FOR UPDATE
    TO authenticated
    USING (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin())
    WITH CHECK (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Admin delete own production_sectors" ON public.production_sectors;
CREATE POLICY "Admin delete own production_sectors"
    ON public.production_sectors
    FOR DELETE
    TO authenticated
    USING (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Service role full production_sectors" ON public.production_sectors;
CREATE POLICY "Service role full production_sectors"
    ON public.production_sectors
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- 2. FILA DE IMPRESSÃO NA NUVEM (print_jobs) E RPCs DO SPOOLER DESKTOP
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.print_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    sector_id UUID REFERENCES public.production_sectors(id) ON DELETE SET NULL,
    sector_key TEXT NOT NULL,
    sector_name TEXT NOT NULL DEFAULT 'Geral',
    printer_name TEXT,
    printer_type TEXT NOT NULL DEFAULT 'thermal_raw' CHECK (printer_type IN ('thermal_raw', 'a4_browser')),
    paper_width TEXT NOT NULL DEFAULT '80mm' CHECK (paper_width IN ('80mm', '58mm', 'a4')),
    content_mode TEXT NOT NULL DEFAULT 'full_ticket' CHECK (content_mode IN ('production_only', 'full_ticket', 'short_receipt')),
    copies INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 1 AND copies <= 5),
    items_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'printing', 'printed', 'failed', 'cancelled')),
    attempts INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    printed_at TIMESTAMPTZ,
    updated_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_print_jobs_order_sector_key UNIQUE (order_id, sector_key)
);

CREATE INDEX IF NOT EXISTS idx_print_jobs_tenant_status
    ON public.print_jobs (tenant_id, status, created_date ASC);

CREATE INDEX IF NOT EXISTS idx_print_jobs_order_id
    ON public.print_jobs (order_id);

ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage own print_jobs" ON public.print_jobs;
CREATE POLICY "Admin manage own print_jobs"
    ON public.print_jobs
    FOR ALL
    TO authenticated
    USING (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin())
    WITH CHECK (tenant_id = public.get_auth_tenant_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Service role full print_jobs" ON public.print_jobs;
CREATE POLICY "Service role full print_jobs"
    ON public.print_jobs
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE public.print_jobs REPLICA IDENTITY FULL;
ALTER TABLE public.production_sectors REPLICA IDENTITY FULL;

DO $$
DECLARE
    v_tbl TEXT;
BEGIN
    FOREACH v_tbl IN ARRAY ARRAY['print_jobs', 'production_sectors'] LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
        EXCEPTION WHEN duplicate_object OR undefined_object THEN
            NULL;
        END;
    END LOOP;
END $$;

-- RPC: Gerar código de pareamento do Spooler Desktop (.exe)
CREATE OR REPLACE FUNCTION public.generate_spooler_pairing_code(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
    v_code TEXT;
    v_token TEXT;
    v_alphabet TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_part TEXT := '';
    v_i INT;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para parear esta loja.';
    END IF;

    FOR v_i IN 1..6 LOOP
        v_part := v_part || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    END LOOP;

    v_code := 'PM-' || substr(v_part, 1, 3) || '-' || substr(v_part, 4, 3);
    v_token := encode(extensions.gen_random_bytes(24), 'hex');

    UPDATE public.tenants
    SET
        spooler_pairing_code = v_code,
        spooler_station_token = v_token,
        updated_date = NOW()
    WHERE id = p_tenant_id;

    RETURN jsonb_build_object(
        'pairing_code', v_code,
        'station_token', v_token
    );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.generate_spooler_pairing_code(uuid) TO authenticated, service_role;

-- RPC: Parear Spooler Desktop com código de 6 caracteres
CREATE OR REPLACE FUNCTION public.spooler_pair(p_pairing_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_tenant RECORD;
    v_clean_code TEXT := upper(trim(COALESCE(p_pairing_code, '')));
BEGIN
    IF v_clean_code = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Código de pareamento obrigatório.');
    END IF;

    SELECT id, name, slug, spooler_station_token
    INTO v_tenant
    FROM public.tenants
    WHERE spooler_pairing_code = v_clean_code
      AND spooler_station_token IS NOT NULL
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Código de pareamento inválido.');
    END IF;

    UPDATE public.tenants
    SET spooler_last_seen_at = NOW()
    WHERE id = v_tenant.id;

    RETURN jsonb_build_object(
        'success', true,
        'stationToken', v_tenant.spooler_station_token,
        'tenantId', v_tenant.id,
        'tenantName', v_tenant.name,
        'tenantSlug', v_tenant.slug
    );
END;
$function$;

-- RPC: Consumir fila FIFO de impressão via FOR UPDATE SKIP LOCKED
CREATE OR REPLACE FUNCTION public.spooler_poll(p_station_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_tenant RECORD;
    v_jobs JSONB := '[]'::jsonb;
BEGIN
    IF COALESCE(trim(p_station_token), '') = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Token de estação ausente.');
    END IF;

    SELECT id, name, slug
    INTO v_tenant
    FROM public.tenants
    WHERE spooler_station_token = trim(p_station_token)
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Estação não autorizada ou desconectada.');
    END IF;

    UPDATE public.tenants
    SET spooler_last_seen_at = NOW()
    WHERE id = v_tenant.id;

    -- Recupera jobs travados em 'printing' há mais de 90s (máx 5 tentativas)
    UPDATE public.print_jobs
    SET status = 'pending', updated_date = NOW()
    WHERE tenant_id = v_tenant.id
      AND status = 'printing'
      AND updated_date < NOW() - INTERVAL '90 seconds'
      AND attempts < 5;

    WITH next_jobs AS (
        SELECT pj.id
        FROM public.print_jobs pj
        WHERE pj.tenant_id = v_tenant.id
          AND pj.status = 'pending'
          AND pj.printer_type <> 'a4_browser'
          AND pj.created_date >= NOW() - INTERVAL '12 hours'
        ORDER BY pj.created_date ASC
        LIMIT 10
        FOR UPDATE SKIP LOCKED
    ),
    claimed AS (
        UPDATE public.print_jobs pj
        SET
            status = 'printing',
            attempts = pj.attempts + 1,
            updated_date = NOW()
        FROM next_jobs nj
        WHERE pj.id = nj.id
        RETURNING pj.*
    )
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', c.id,
                'order_id', c.order_id,
                'sector_id', c.sector_id,
                'sector_key', c.sector_key,
                'sector_name', c.sector_name,
                'printer_name', c.printer_name,
                'printer_type', c.printer_type,
                'paper_width', c.paper_width,
                'content_mode', c.content_mode,
                'copies', c.copies,
                'items_payload', c.items_payload,
                'storeName', v_tenant.name,
                'order', to_jsonb(o.*)
            )
            ORDER BY c.created_date ASC
        ),
        '[]'::jsonb
    )
    INTO v_jobs
    FROM claimed c
    JOIN public.orders o ON o.id = c.order_id;

    RETURN jsonb_build_object(
        'success', true,
        'tenantName', v_tenant.name,
        'jobs', v_jobs
    );
END;
$function$;

-- RPC: Confirmar impressão (ACK) do Spooler Desktop
CREATE OR REPLACE FUNCTION public.spooler_ack(
    p_station_token text,
    p_job_id uuid,
    p_status text,
    p_error_message text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_tenant_id UUID;
    v_order_id TEXT;
    v_final_status TEXT := CASE WHEN p_status = 'printed' THEN 'printed' ELSE 'failed' END;
    v_all_done BOOLEAN := false;
BEGIN
    SELECT id INTO v_tenant_id
    FROM public.tenants
    WHERE spooler_station_token = trim(COALESCE(p_station_token, ''))
    LIMIT 1;

    IF v_tenant_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Estação não autorizada.');
    END IF;

    UPDATE public.print_jobs
    SET
        status = v_final_status,
        printed_at = CASE WHEN v_final_status = 'printed' THEN NOW() ELSE NULL END,
        error_message = p_error_message,
        updated_date = NOW()
    WHERE id = p_job_id
      AND tenant_id = v_tenant_id
    RETURNING order_id INTO v_order_id;

    IF v_order_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Job não encontrado.');
    END IF;

    IF v_final_status = 'printed' THEN
        SELECT NOT EXISTS (
            SELECT 1
            FROM public.print_jobs pj
            WHERE pj.order_id = v_order_id
              AND pj.status NOT IN ('printed', 'cancelled')
        ) INTO v_all_done;

        IF v_all_done THEN
            UPDATE public.orders
            SET
                print_status = 'printed',
                printed_at = NOW(),
                print_count = COALESCE(print_count, 0) + 1,
                updated_date = NOW()
            WHERE id = v_order_id;
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.spooler_pair(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.spooler_poll(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.spooler_ack(text, uuid, text, text) TO anon, authenticated, service_role;

-- Trigger automática de sincronização de print_jobs em public.orders
CREATE OR REPLACE FUNCTION public.fn_orders_sync_print_jobs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_status TEXT := COALESCE(lower(NEW.status), 'pendente');
    v_order_type TEXT := COALESCE(lower(NEW.order_type), '');
    v_table_num TEXT := COALESCE(lower(NEW.table_number), '');
    v_channel TEXT := 'delivery';
    v_has_active_sectors BOOLEAN := false;
    v_sector RECORD;
    v_items JSONB := COALESCE(NEW.items, '[]'::jsonb);
    v_sector_items JSONB;
    v_item JSONB;
    v_item_sector_id UUID;
    v_allowed JSONB;
BEGIN
    IF v_status IN ('cancelado', 'cancelled') THEN
        UPDATE public.print_jobs
        SET status = 'cancelled',
            error_message = COALESCE(error_message, 'Pedido cancelado antes da impressão'),
            updated_date = NOW()
        WHERE order_id = NEW.id
          AND status IN ('pending', 'printing');
        RETURN NEW;
    END IF;

    IF v_status IN ('aguardando_pagamento', 'entregue') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' AND COALESCE(NEW.print_status, 'pending') = 'printed' THEN
        RETURN NEW;
    END IF;

    IF v_order_type IN ('pickup', 'balcao', 'takeaway') OR v_table_num LIKE '%balc%' THEN
        v_channel := 'pickup';
    ELSIF v_order_type IN ('dine_in', 'mesa') OR (v_table_num <> '' AND v_table_num NOT LIKE '%balc%') THEN
        v_channel := 'dine_in';
    ELSE
        v_channel := 'delivery';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.production_sectors ps
        WHERE ps.tenant_id = NEW.tenant_id
          AND ps.is_active = true
          AND ps.operation_mode IN ('kds_and_print', 'print_only')
    ) INTO v_has_active_sectors;

    IF NOT v_has_active_sectors THEN
        INSERT INTO public.print_jobs (
            tenant_id, order_id, sector_id, sector_key, sector_name,
            printer_name, printer_type, paper_width, content_mode, copies,
            items_payload, status
        )
        VALUES (
            NEW.tenant_id, NEW.id, NULL, 'general', 'Geral',
            NULL, 'thermal_raw', '80mm', 'full_ticket', 1,
            v_items, 'pending'
        )
        ON CONFLICT (order_id, sector_key) DO NOTHING;

        RETURN NEW;
    END IF;

    FOR v_sector IN
        SELECT *
        FROM public.production_sectors ps
        WHERE ps.tenant_id = NEW.tenant_id
          AND ps.is_active = true
          AND ps.operation_mode IN ('kds_and_print', 'print_only')
        ORDER BY ps.order_index ASC, ps.created_date ASC
    LOOP
        v_allowed := COALESCE(v_sector.allowed_channels, '["delivery","pickup","dine_in"]'::jsonb);
        IF jsonb_typeof(v_allowed) = 'array' AND jsonb_array_length(v_allowed) > 0 THEN
            IF NOT (v_allowed ? v_channel) THEN
                CONTINUE;
            END IF;
        END IF;

        IF v_channel = 'delivery' AND COALESCE(v_sector.print_on_delivery, 'on_arrival') = 'on_accept' AND v_status = 'pendente' THEN
            CONTINUE;
        END IF;

        IF v_sector.content_mode IN ('full_ticket', 'short_receipt') THEN
            v_sector_items := v_items;
        ELSE
            v_sector_items := '[]'::jsonb;
            IF jsonb_typeof(v_items) = 'array' THEN
                FOR v_item IN SELECT * FROM jsonb_array_elements(v_items) LOOP
                    v_item_sector_id := NULL;
                    IF NULLIF(v_item->>'sector_id', '') IS NOT NULL THEN
                        BEGIN
                            v_item_sector_id := (v_item->>'sector_id')::uuid;
                        EXCEPTION WHEN OTHERS THEN
                            v_item_sector_id := NULL;
                        END;
                    END IF;

                    IF v_item_sector_id IS NULL AND NULLIF(v_item->>'product_id', '') IS NOT NULL THEN
                        SELECT COALESCE(p.sector_id, c.sector_id)
                        INTO v_item_sector_id
                        FROM public.products p
                        LEFT JOIN public.categories c ON c.id = COALESCE(NULLIF(v_item->>'category_id', ''), p.category_id, p.category)
                        WHERE p.id = v_item->>'product_id'
                        LIMIT 1;
                    END IF;

                    IF v_item_sector_id IS NULL AND NULLIF(v_item->>'category_id', '') IS NOT NULL THEN
                        SELECT c.sector_id INTO v_item_sector_id
                        FROM public.categories c
                        WHERE c.id = v_item->>'category_id'
                        LIMIT 1;
                    END IF;

                    IF v_item_sector_id = v_sector.id THEN
                        v_sector_items := v_sector_items || jsonb_build_array(v_item);
                    END IF;
                END LOOP;
            END IF;
        END IF;

        IF jsonb_typeof(v_sector_items) = 'array' AND jsonb_array_length(v_sector_items) > 0 THEN
            INSERT INTO public.print_jobs (
                tenant_id, order_id, sector_id, sector_key, sector_name,
                printer_name, printer_type, paper_width, content_mode, copies,
                items_payload, status
            )
            VALUES (
                NEW.tenant_id, NEW.id, v_sector.id, v_sector.id::text, v_sector.name,
                v_sector.printer_name, v_sector.printer_type, v_sector.paper_width, v_sector.content_mode,
                GREATEST(1, LEAST(5, COALESCE(v_sector.copies, 1))),
                v_sector_items, 'pending'
            )
            ON CONFLICT (order_id, sector_key) DO NOTHING;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_orders_sync_print_jobs ON public.orders;
CREATE TRIGGER trg_orders_sync_print_jobs
    AFTER INSERT OR UPDATE OF status
    ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_orders_sync_print_jobs();

-- ============================================================================
-- 3. GESTÃO DE CAIXA E FINANCEIRO (add_cash_movement, update_financial_account_name,
--    get_financial_overview e get_sales_metrics)
-- ============================================================================
ALTER TABLE public.cash_movements
    DROP CONSTRAINT IF EXISTS cash_movements_type_check;

ALTER TABLE public.cash_movements
    ADD CONSTRAINT cash_movements_type_check
    CHECK (type IN ('open', 'supply', 'bleed', 'expense', 'table_payment', 'order_payment'));

CREATE INDEX IF NOT EXISTS idx_cash_movements_session_id
    ON public.cash_movements (cash_session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_financial_entries_tenant_due
    ON public.financial_entries (tenant_id, due_date DESC);

CREATE OR REPLACE FUNCTION public.add_cash_movement(
    p_tenant_id uuid,
    p_session_id uuid,
    p_type text,
    p_title text,
    p_amount numeric,
    p_operator text DEFAULT 'Operador Principal'::text,
    p_category text DEFAULT NULL::text,
    p_notes text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_session_status TEXT;
    v_direction TEXT;
    v_movement public.cash_movements%ROWTYPE;
    v_operator TEXT := COALESCE(NULLIF(TRIM(p_operator), ''), 'Operador Principal');
    v_title TEXT := COALESCE(NULLIF(TRIM(p_title), ''), 'Movimentação de Caixa');
    v_category TEXT := COALESCE(NULLIF(TRIM(p_category), ''), 'Geral');
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para movimentar o caixa desta loja.';
    END IF;

    IF p_type NOT IN ('supply', 'bleed', 'expense') THEN
        RAISE EXCEPTION 'Tipo de movimentação inválido: %.', p_type;
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'O valor da movimentação deve ser maior que zero.';
    END IF;

    SELECT status INTO v_session_status
    FROM public.cash_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF v_session_status IS NULL OR v_session_status <> 'open' THEN
        RAISE EXCEPTION 'Nenhuma sessão de caixa aberta encontrada para registrar a movimentação.';
    END IF;

    v_direction := CASE WHEN p_type = 'supply' THEN 'in' ELSE 'out' END;

    INSERT INTO public.cash_movements (
        tenant_id, cash_session_id, type, title, category, amount, direction, operator_name, notes
    )
    VALUES (
        p_tenant_id, p_session_id, p_type, v_title, v_category, ROUND(p_amount, 2), v_direction, v_operator, COALESCE(TRIM(p_notes), '')
    )
    RETURNING * INTO v_movement;

    UPDATE public.cash_sessions
    SET updated_at = NOW()
    WHERE id = p_session_id;

    RETURN to_jsonb(v_movement);
END;
$function$;

REVOKE ALL ON FUNCTION public.add_cash_movement(uuid, uuid, text, text, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_cash_movement(uuid, uuid, text, text, numeric, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_financial_account_name(
    p_tenant_id uuid,
    p_code text,
    p_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_name TEXT := LEFT(TRIM(COALESCE(p_name, '')), 60);
    v_updated public.financial_accounts%ROWTYPE;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para editar contas desta loja.';
    END IF;

    IF p_code NOT IN ('safe', 'bank') THEN
        RAISE EXCEPTION 'Conta inválida para renomeação.';
    END IF;

    IF NULLIF(v_clean_name, '') IS NULL THEN
        RAISE EXCEPTION 'Informe um nome válido para a conta.';
    END IF;

    PERFORM public.ensure_tenant_financial_accounts(p_tenant_id);

    UPDATE public.financial_accounts
    SET name = v_clean_name,
        updated_at = NOW()
    WHERE tenant_id = p_tenant_id AND code = p_code
    RETURNING * INTO v_updated;

    RETURN jsonb_build_object('account', to_jsonb(v_updated));
END;
$function$;

REVOKE ALL ON FUNCTION public.update_financial_account_name(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_financial_account_name(uuid, text, text) TO authenticated, service_role;

-- Corrige get_financial_overview para excluir pedidos 'cancelado' (português) do saldo ao vivo da gaveta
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
                'account_kind', fa.account_kind
            )
            ORDER BY fa.is_default DESC, fa.created_at ASC
        ),
        '[]'::JSONB
    )
    INTO v_banks
    FROM public.financial_accounts fa
    WHERE fa.tenant_id = p_tenant_id AND fa.code = 'bank' AND fa.is_active = true;

    SELECT * INTO v_open_session
    FROM public.cash_sessions
    WHERE tenant_id = p_tenant_id AND status = 'open'
    ORDER BY opened_at DESC
    LIMIT 1;

    IF v_open_session.id IS NOT NULL THEN
        v_drawer_open := true;
        SELECT COALESCE(SUM(COALESCE(total_amount, total, 0)), 0) INTO v_cash_sales
        FROM public.orders
        WHERE tenant_id = p_tenant_id
          AND cash_session_id = v_open_session.id
          AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')
          AND (
            LOWER(COALESCE(payment_method, '')) LIKE '%dinheiro%'
            OR LOWER(COALESCE(payment_method, '')) IN ('cash', 'money')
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

-- Corrige get_sales_metrics para NUNCA somar pedidos cancelados no faturamento/ticket médio
CREATE OR REPLACE FUNCTION public.get_sales_metrics(
    p_tenant_id uuid,
    p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone,
    p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_start TIMESTAMPTZ := COALESCE(p_start_date, (NOW() AT TIME ZONE 'UTC' - INTERVAL '30 days'));
    v_end   TIMESTAMPTZ := COALESCE(p_end_date, NOW() AT TIME ZONE 'UTC');
    v_total_revenue NUMERIC(12,2) := 0;
    v_valid_orders  INT := 0;
    v_avg_ticket    NUMERIC(12,2) := 0;
    v_pending       INT := 0;
    v_confirmed     INT := 0;
    v_preparing     INT := 0;
    v_sent          INT := 0;
    v_delivered     INT := 0;
    v_cancelled     INT := 0;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Você não possui autorização para consultar relatórios deste restaurante.';
    END IF;

    SELECT 
        COALESCE(SUM(COALESCE(total, total_amount, 0)) FILTER (WHERE LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')), 0),
        COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')),
        COUNT(*) FILTER (WHERE status = 'pendente'),
        COUNT(*) FILTER (WHERE status = 'confirmado'),
        COUNT(*) FILTER (WHERE status = 'preparando'),
        COUNT(*) FILTER (WHERE status = 'enviado'),
        COUNT(*) FILTER (WHERE status = 'entregue'),
        COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) IN ('cancelado', 'cancelled'))
    INTO 
        v_total_revenue, v_valid_orders,
        v_pending, v_confirmed, v_preparing, v_sent, v_delivered, v_cancelled
    FROM public.orders
    WHERE tenant_id = p_tenant_id
      AND created_date >= v_start
      AND created_date <= v_end;

    IF v_valid_orders > 0 THEN
        v_avg_ticket := ROUND(v_total_revenue / v_valid_orders, 2);
    END IF;

    RETURN jsonb_build_object(
        'period_start',   v_start,
        'period_end',     v_end,
        'total_revenue',  v_total_revenue,
        'total_orders',   v_valid_orders,
        'average_ticket', v_avg_ticket,
        'by_status', jsonb_build_object(
            'pendente',   v_pending,
            'confirmado', v_confirmed,
            'preparando', v_preparing,
            'enviado',    v_sent,
            'entregue',   v_delivered,
            'cancelado',  v_cancelled
        )
    );
END;
$function$;

-- ============================================================================
-- 4. MESAS E SALÃO (open_table_session, create_table_comanda,
--    process_table_payment, release_table, get_public_table_session)
-- ============================================================================
ALTER TABLE public.table_sessions
    ALTER COLUMN payment_details SET DEFAULT '{}'::jsonb;

-- Evita crash 23502 em pedidos presenciais (PDV / Salão) quando o cliente não informa telefone
ALTER TABLE public.orders
    ALTER COLUMN customer_name SET DEFAULT 'Cliente'::text,
    ALTER COLUMN customer_phone SET DEFAULT ''::text,
    ALTER COLUMN customer_phone DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.create_table_comanda(
    p_session_id uuid,
    p_name character varying,
    p_tenant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_table_id UUID;
    v_session_status VARCHAR(20);
    v_comanda_name VARCHAR(100);
    v_count INT;
    v_new_comanda_id UUID;
    v_comandas_json JSONB;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso não autorizado para este tenant.';
    END IF;

    SELECT table_id, status INTO v_table_id, v_session_status
    FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    IF v_session_status IS NULL OR v_session_status NOT IN ('open', 'bill_requested') THEN
        RAISE EXCEPTION 'Sessão da mesa inválida ou não está aberta.';
    END IF;

    PERFORM id FROM public.restaurant_tables
    WHERE id = v_table_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    PERFORM id FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF p_name IS NULL OR trim(p_name) = '' THEN
        SELECT count(*) + 1 INTO v_count
        FROM public.table_comandas
        WHERE table_session_id = p_session_id AND tenant_id = p_tenant_id;

        v_comanda_name := 'Comanda ' || lpad(v_count::text, 2, '0');
    ELSE
        v_comanda_name := trim(p_name);
    END IF;

    INSERT INTO public.table_comandas (
        tenant_id, table_session_id, name, status
    ) VALUES (
        p_tenant_id, p_session_id, v_comanda_name, 'open'
    )
    RETURNING id INTO v_new_comanda_id;

    SELECT COALESCE(
        jsonb_agg(name ORDER BY created_at ASC),
        '[]'::jsonb
    )
    INTO v_comandas_json
    FROM public.table_comandas
    WHERE table_session_id = p_session_id
      AND tenant_id = p_tenant_id
      AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled');

    UPDATE public.table_sessions
    SET payment_details = jsonb_set(
        CASE
            WHEN payment_details IS NOT NULL AND jsonb_typeof(payment_details) = 'object'
            THEN payment_details
            ELSE '{}'::jsonb
        END,
        '{comandas}',
        v_comandas_json,
        true
    ),
    updated_at = now()
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'comanda_id', v_new_comanda_id,
        'name', v_comanda_name
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.open_table_session(
    p_tenant_id uuid,
    p_table_id uuid,
    p_customer_name text DEFAULT NULL::text,
    p_customer_phone text DEFAULT NULL::text,
    p_people_count integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_table RECORD;
    v_existing RECORD;
    v_session_id UUID;
    v_result JSONB;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para abrir mesa nesta loja.';
    END IF;

    SELECT * INTO v_table FROM public.restaurant_tables WHERE id = p_table_id AND tenant_id = p_tenant_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Mesa não encontrada'); END IF;

    SELECT * INTO v_existing FROM public.table_sessions WHERE table_id = p_table_id AND tenant_id = p_tenant_id AND status IN ('open', 'bill_requested') ORDER BY opened_at DESC LIMIT 1;
    IF FOUND THEN
        UPDATE public.restaurant_tables SET status = 'occupied', current_session_id = v_existing.id, updated_at = now() WHERE id = p_table_id;
        RETURN jsonb_build_object('success', true, 'already_open', true, 'session', to_jsonb(v_existing));
    END IF;

    INSERT INTO public.table_sessions (tenant_id, table_id, table_number, customer_name, customer_phone, people_count, status)
    VALUES (p_tenant_id, p_table_id, v_table.table_number, p_customer_name, p_customer_phone, p_people_count, 'open')
    RETURNING id INTO v_session_id;

    UPDATE public.restaurant_tables SET status = 'occupied', current_session_id = v_session_id, updated_at = now() WHERE id = p_table_id;
    SELECT to_jsonb(s.*) INTO v_result FROM public.table_sessions s WHERE s.id = v_session_id;
    RETURN jsonb_build_object('success', true, 'session', v_result);
END;
$function$;

CREATE OR REPLACE FUNCTION public.process_table_payment(
    p_session_id uuid,
    p_tenant_id uuid,
    p_amount numeric,
    p_payment_method character varying,
    p_allocations jsonb,
    p_idempotency_key character varying,
    p_paid_by_name character varying DEFAULT NULL::character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
    v_existing_payment RECORD;
    v_canonical_allocations TEXT;
    v_payload_hash CHAR(64);
    v_table_id UUID;
    v_cash_session_id UUID;
    v_target_comanda_ids UUID[];
    v_locked_count INT;
    v_expected_count INT;
    v_allocation_sum NUMERIC(10,2) := 0;
    v_item JSONB;
    v_comanda_id UUID;
    v_item_amount NUMERIC(10,2);
    v_consumed NUMERIC(10,2);
    v_paid NUMERIC(10,2);
    v_refunded NUMERIC(10,2);
    v_balance NUMERIC(10,2);
    v_payment_id UUID;
    v_legacy_payment_obj JSONB;
    v_existing_payments JSONB;
    v_alloc_result JSONB := '[]'::jsonb;
    v_comanda_status VARCHAR(20);
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso não autorizado para este tenant.';
    END IF;

    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'O valor do pagamento deve ser estritamente positivo.';
    END IF;

    IF p_allocations IS NULL OR jsonb_array_length(p_allocations) = 0 THEN
        RAISE EXCEPTION 'É obrigatório informar ao menos uma alocação de comanda.';
    END IF;

    SELECT string_agg(
        (elem->>'comanda_id') || ':' || to_char((elem->>'amount')::numeric(10,2), 'FM999999990.00'),
        '|' ORDER BY (elem->>'comanda_id') ASC
    )
    INTO v_canonical_allocations
    FROM jsonb_array_elements(p_allocations) AS elem;

    v_payload_hash := encode(
        extensions.digest(
            p_session_id::text || '|' ||
            to_char(p_amount, 'FM999999990.00') || '|' ||
            p_payment_method || '|' ||
            COALESCE(p_paid_by_name, '') || '|' ||
            v_canonical_allocations,
            'sha256'
        ),
        'hex'
    );

    SELECT id, idempotency_payload_hash, amount
    INTO v_existing_payment
    FROM public.table_payments
    WHERE tenant_id = p_tenant_id AND idempotency_key = p_idempotency_key;

    IF v_existing_payment.id IS NOT NULL THEN
        IF v_existing_payment.idempotency_payload_hash = v_payload_hash THEN
            RETURN jsonb_build_object(
                'success', true,
                'payment_id', v_existing_payment.id,
                'replayed', true,
                'message', 'Pagamento recuperado via idempotência.'
            );
        ELSE
            RAISE EXCEPTION 'Chave de idempotência reutilizada com dados de pagamento diferentes.';
        END IF;
    END IF;

    SELECT array_agg(DISTINCT (elem->>'comanda_id')::uuid)
    INTO v_target_comanda_ids
    FROM jsonb_array_elements(p_allocations) AS elem;

    v_expected_count := array_length(v_target_comanda_ids, 1);

    SELECT id INTO v_cash_session_id
    FROM public.cash_sessions
    WHERE tenant_id = p_tenant_id AND status = 'open'
    LIMIT 1
    FOR UPDATE;

    IF v_cash_session_id IS NULL THEN
        RAISE EXCEPTION 'Não existe caixa aberto para receber este pagamento no salão.';
    END IF;

    SELECT s.table_id INTO v_table_id
    FROM public.table_sessions s
    WHERE s.id = p_session_id AND s.tenant_id = p_tenant_id;

    IF v_table_id IS NULL THEN
        RAISE EXCEPTION 'Sessão de mesa não encontrada.';
    END IF;

    PERFORM id FROM public.restaurant_tables
    WHERE id = v_table_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    PERFORM id FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id AND status IN ('open', 'bill_requested')
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'A sessão de mesa informada não está aberta.';
    END IF;

    SELECT id, idempotency_payload_hash, amount
    INTO v_existing_payment
    FROM public.table_payments
    WHERE tenant_id = p_tenant_id AND idempotency_key = p_idempotency_key;

    IF v_existing_payment.id IS NOT NULL THEN
        IF v_existing_payment.idempotency_payload_hash = v_payload_hash THEN
            RETURN jsonb_build_object(
                'success', true,
                'payment_id', v_existing_payment.id,
                'replayed', true,
                'message', 'Pagamento recuperado via idempotência (concorrente).'
            );
        ELSE
            RAISE EXCEPTION 'Chave de idempotência reutilizada com dados diferentes.';
        END IF;
    END IF;

    PERFORM id FROM public.table_comandas
    WHERE id = ANY(v_target_comanda_ids)
      AND table_session_id = p_session_id
      AND tenant_id = p_tenant_id
    ORDER BY id ASC
    FOR UPDATE;

    GET DIAGNOSTICS v_locked_count = ROW_COUNT;

    IF v_locked_count <> v_expected_count THEN
        RAISE EXCEPTION 'Uma ou mais comandas são inválidas, fechadas ou de outra sessão.';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_allocations)
    LOOP
        v_item_amount := (v_item->>'amount')::numeric(10,2);
        IF v_item_amount <= 0 THEN
            RAISE EXCEPTION 'O valor alocado para cada comanda deve ser estritamente maior que zero.';
        END IF;
        v_allocation_sum := v_allocation_sum + v_item_amount;
    END LOOP;

    IF v_allocation_sum <> p_amount THEN
        RAISE EXCEPTION 'A soma das alocações (%) diverge do valor total recebido (%).', v_allocation_sum, p_amount;
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_allocations)
    LOOP
        v_comanda_id := (v_item->>'comanda_id')::uuid;
        v_item_amount := (v_item->>'amount')::numeric(10,2);

        SELECT status INTO v_comanda_status
        FROM public.table_comandas
        WHERE id = v_comanda_id;

        IF v_comanda_status <> 'open' THEN
            RAISE EXCEPTION 'A comanda % já se encontra fechada ou cancelada.', v_comanda_id;
        END IF;

        SELECT COALESCE(SUM(COALESCE(total_amount, total, 0)), 0)
        INTO v_consumed
        FROM public.orders
        WHERE comanda_id = v_comanda_id
          AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled');

        SELECT COALESCE(SUM(allocated_amount), 0)
        INTO v_paid
        FROM public.table_payment_allocations
        WHERE table_comanda_id = v_comanda_id;

        SELECT COALESCE(SUM(refunded_amount), 0)
        INTO v_refunded
        FROM public.table_payment_refund_allocations
        WHERE table_comanda_id = v_comanda_id;

        v_balance := v_consumed - (v_paid - v_refunded);

        IF v_item_amount > v_balance THEN
            RAISE EXCEPTION 'Valor de pagamento (%) excede o saldo devedor (%) da comanda %.',
                v_item_amount, v_balance, v_comanda_id;
        END IF;
    END LOOP;

    INSERT INTO public.table_payments (
        tenant_id, table_session_id, cash_session_id, amount,
        payment_method, idempotency_key, idempotency_payload_hash,
        paid_by_name, created_by
    ) VALUES (
        p_tenant_id, p_session_id, v_cash_session_id, p_amount,
        p_payment_method, p_idempotency_key, v_payload_hash,
        p_paid_by_name, auth.uid()
    )
    RETURNING id INTO v_payment_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_allocations)
    LOOP
        v_comanda_id := (v_item->>'comanda_id')::uuid;
        v_item_amount := (v_item->>'amount')::numeric(10,2);

        INSERT INTO public.table_payment_allocations (
            tenant_id, table_payment_id, table_comanda_id, table_session_id, allocated_amount
        ) VALUES (
            p_tenant_id, v_payment_id, v_comanda_id, p_session_id, v_item_amount
        );

        SELECT COALESCE(SUM(COALESCE(total_amount, total, 0)), 0) INTO v_consumed
        FROM public.orders
        WHERE comanda_id = v_comanda_id
          AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled');

        SELECT COALESCE(SUM(allocated_amount), 0) INTO v_paid
        FROM public.table_payment_allocations
        WHERE table_comanda_id = v_comanda_id;

        SELECT COALESCE(SUM(refunded_amount), 0) INTO v_refunded
        FROM public.table_payment_refund_allocations
        WHERE table_comanda_id = v_comanda_id;

        v_balance := v_consumed - (v_paid - v_refunded);

        IF v_balance = 0 THEN
            UPDATE public.table_comandas
            SET status = 'closed', closed_at = now(), updated_at = now()
            WHERE id = v_comanda_id;
        END IF;

        v_alloc_result := v_alloc_result || jsonb_build_object(
            'comanda_id', v_comanda_id,
            'allocated_amount', v_item_amount,
            'remaining_balance', v_balance
        );
    END LOOP;

    -- Registra movimentação auditável com as colunas REAIS de public.cash_movements
    INSERT INTO public.cash_movements (
        tenant_id, cash_session_id, type, title, category, amount, direction, operator_name, notes
    ) VALUES (
        p_tenant_id,
        v_cash_session_id,
        'table_payment',
        'Recebimento Salão Mesa - ' || COALESCE(NULLIF(TRIM(p_paid_by_name), ''), 'Cliente'),
        'Salão',
        ROUND(p_amount, 2),
        'in',
        COALESCE(NULLIF(TRIM(p_paid_by_name), ''), 'Operador'),
        'Método: ' || COALESCE(p_payment_method, 'dinheiro')
    );

    SELECT CASE
        WHEN jsonb_typeof(payment_details) = 'object' THEN COALESCE(payment_details->'payments', '[]'::jsonb)
        WHEN jsonb_typeof(payment_details) = 'array' THEN payment_details
        ELSE '[]'::jsonb
    END
    INTO v_existing_payments
    FROM public.table_sessions
    WHERE id = p_session_id;

    v_legacy_payment_obj := jsonb_build_object(
        'id', 'pay_' || replace(v_payment_id::text, '-', ''),
        'amount', p_amount,
        'method', p_payment_method,
        'customer_name', COALESCE(p_paid_by_name, 'Cliente'),
        'timestamp', to_char(timezone('utc'::text, now()), 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'payment_id', v_payment_id
    );

    UPDATE public.table_sessions
    SET payment_details = CASE
        WHEN jsonb_typeof(payment_details) = 'object' THEN jsonb_set(payment_details, '{payments}', v_existing_payments || v_legacy_payment_obj, true)
        ELSE v_existing_payments || v_legacy_payment_obj
    END,
    updated_at = now()
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'payment_id', v_payment_id,
        'amount', p_amount,
        'allocations', v_alloc_result
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_table(p_session_id uuid, p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_table_id UUID;
    v_preparing_orders_count INT;
    v_comanda RECORD;
    v_consumed NUMERIC(10,2);
    v_paid NUMERIC(10,2);
    v_refunded NUMERIC(10,2);
    v_balance NUMERIC(10,2);
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso não autorizado para este tenant.';
    END IF;

    SELECT table_id INTO v_table_id
    FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    IF v_table_id IS NULL THEN
        RAISE EXCEPTION 'Sessão de mesa não encontrada.';
    END IF;

    PERFORM id FROM public.restaurant_tables
    WHERE id = v_table_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    PERFORM id FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    SELECT count(*) INTO v_preparing_orders_count
    FROM public.orders
    WHERE table_session_id = p_session_id
      AND tenant_id = p_tenant_id
      AND LOWER(COALESCE(status, '')) IN ('preparando', 'preparing');

    IF v_preparing_orders_count > 0 THEN
        RAISE EXCEPTION 'Não é possível liberar a mesa com % pedido(s) em preparo na cozinha/KDS.', v_preparing_orders_count;
    END IF;

    FOR v_comanda IN
        SELECT id, name, status
        FROM public.table_comandas
        WHERE table_session_id = p_session_id AND tenant_id = p_tenant_id
        ORDER BY id ASC
        FOR UPDATE
    LOOP
        SELECT COALESCE(SUM(COALESCE(total_amount, total, 0)), 0) INTO v_consumed
        FROM public.orders
        WHERE comanda_id = v_comanda.id
          AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled');

        SELECT COALESCE(SUM(allocated_amount), 0) INTO v_paid
        FROM public.table_payment_allocations
        WHERE table_comanda_id = v_comanda.id;

        SELECT COALESCE(SUM(refunded_amount), 0) INTO v_refunded
        FROM public.table_payment_refund_allocations
        WHERE table_comanda_id = v_comanda.id;

        v_balance := v_consumed - (v_paid - v_refunded);

        IF v_balance > 0 THEN
            RAISE EXCEPTION 'A comanda "%" ainda possui saldo devedor de R$ % pendente.', v_comanda.name, v_balance;
        END IF;

        IF v_comanda.status = 'open' THEN
            UPDATE public.table_comandas
            SET status = 'closed', closed_at = now(), updated_at = now()
            WHERE id = v_comanda.id;
        END IF;
    END LOOP;

    UPDATE public.orders
    SET payment_status = 'paid',
        status = 'entregue',
        payment_method = COALESCE(payment_method, 'liberacao_rapida'),
        updated_date = now()
    WHERE table_session_id = p_session_id
      AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')
      AND payment_status <> 'paid';

    UPDATE public.table_sessions
    SET status = 'closed', closed_at = now(), updated_at = now()
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    UPDATE public.restaurant_tables
    SET status = 'available', current_session_id = NULL, updated_at = now()
    WHERE id = v_table_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Mesa liberada com sucesso.'
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_public_table_session(p_tenant_id uuid, p_table_number text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_num TEXT := REGEXP_REPLACE(TRIM(COALESCE(p_table_number, '')), '^Mesa\s*', '', 'i');
    v_session RECORD;
BEGIN
    SELECT id, table_id, table_number, status, opened_at, people_count, subtotal
    INTO v_session
    FROM public.table_sessions
    WHERE tenant_id = p_tenant_id
      AND LOWER(table_number) = LOWER(v_clean_num)
      AND status IN ('open', 'bill_requested')
    ORDER BY opened_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('found', false);
    END IF;

    RETURN jsonb_build_object('found', true, 'session', to_jsonb(v_session));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_table_session(uuid, text) TO anon, authenticated, service_role;

-- ============================================================================
-- 5. CONFIGURAÇÕES DA LOJA (update_tenant_settings) — SUPORTE A LIMPAR FRETE
--    GRÁTIS, ALIASES LEGADOS E CASTS NUMÉRICOS SEGUROS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_tenant_settings(p_tenant_id uuid, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_updated_tenant JSONB;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Você não possui permissão para alterar as configurações desta loja.';
    END IF;

    UPDATE public.tenants
    SET 
        name = COALESCE(NULLIF(TRIM(p_data->>'name'), ''), NULLIF(TRIM(p_data->>'restaurant_name'), ''), name),
        logo_url = CASE
            WHEN p_data ? 'logo_url' THEN p_data->>'logo_url'
            WHEN p_data ? 'restaurant_logo' THEN p_data->>'restaurant_logo'
            ELSE logo_url
        END,
        opening_time = COALESCE(NULLIF(p_data->>'opening_time', ''), opening_time),
        closing_time = COALESCE(NULLIF(p_data->>'closing_time', ''), closing_time),
        open_days = CASE WHEN p_data ? 'open_days' THEN p_data->'open_days' ELSE open_days END,
        delivery_time = CASE WHEN p_data ? 'delivery_time' THEN p_data->>'delivery_time' ELSE delivery_time END,
        salon_mode = CASE WHEN p_data ? 'salon_mode' THEN p_data->>'salon_mode' ELSE salon_mode END,
        auto_accept_delivery = CASE WHEN p_data ? 'auto_accept_delivery' THEN (p_data->>'auto_accept_delivery')::boolean ELSE auto_accept_delivery END,
        blind_cash_closing = CASE WHEN p_data ? 'blind_cash_closing' THEN (p_data->>'blind_cash_closing')::boolean ELSE blind_cash_closing END,
        business_day_cutoff_time = COALESCE(NULLIF(p_data->>'business_day_cutoff_time', ''), business_day_cutoff_time),
        kanban_show_dine_in = CASE WHEN p_data ? 'kanban_show_dine_in' THEN (p_data->>'kanban_show_dine_in')::boolean ELSE kanban_show_dine_in END,
        kanban_show_pos = CASE WHEN p_data ? 'kanban_show_pos' THEN (p_data->>'kanban_show_pos')::boolean ELSE kanban_show_pos END,
        kds_show_dine_in = CASE WHEN p_data ? 'kds_show_dine_in' THEN (p_data->>'kds_show_dine_in')::boolean ELSE kds_show_dine_in END,
        kds_show_pos = CASE WHEN p_data ? 'kds_show_pos' THEN (p_data->>'kds_show_pos')::boolean ELSE kds_show_pos END,
        cashback_enabled = CASE WHEN p_data ? 'cashback_enabled' THEN (p_data->>'cashback_enabled')::boolean ELSE cashback_enabled END,
        cashback_rate = CASE
            WHEN p_data ? 'cashback_rate' AND NULLIF(TRIM(p_data->>'cashback_rate'), '') IS NOT NULL
            THEN (p_data->>'cashback_rate')::numeric
            ELSE cashback_rate
        END,
        cashback_validity_days = CASE
            WHEN p_data ? 'cashback_validity_days' THEN COALESCE(NULLIF(TRIM(p_data->>'cashback_validity_days'), '')::integer, 0)
            ELSE cashback_validity_days
        END,
        cashback_max_discount_percentage = CASE
            WHEN p_data ? 'cashback_max_discount_percentage' THEN COALESCE(NULLIF(TRIM(p_data->>'cashback_max_discount_percentage'), '')::numeric, 0)
            ELSE cashback_max_discount_percentage
        END,
        manual_store_open = CASE 
            WHEN p_data ? 'manual_store_open' THEN 
                CASE WHEN (p_data->>'manual_store_open') IS NULL OR (p_data->>'manual_store_open') = '' THEN NULL ELSE (p_data->>'manual_store_open')::boolean END
            ELSE manual_store_open 
        END,
        manual_override_date = CASE 
            WHEN p_data ? 'manual_override_date' THEN 
                CASE WHEN (p_data->>'manual_override_date') IS NULL OR (p_data->>'manual_override_date') = '' THEN NULL ELSE p_data->>'manual_override_date' END
            ELSE manual_override_date 
        END,
        address = COALESCE(p_data->>'address', address),
        cep = CASE WHEN p_data ? 'cep' THEN p_data->>'cep' ELSE cep END,
        address_street = CASE WHEN p_data ? 'address_street' THEN p_data->>'address_street' ELSE address_street END,
        address_number = CASE WHEN p_data ? 'address_number' THEN p_data->>'address_number' ELSE address_number END,
        address_neighborhood = CASE WHEN p_data ? 'address_neighborhood' THEN p_data->>'address_neighborhood' ELSE address_neighborhood END,
        address_city = CASE WHEN p_data ? 'address_city' THEN p_data->>'address_city' ELSE address_city END,
        address_state = CASE WHEN p_data ? 'address_state' THEN p_data->>'address_state' ELSE address_state END,
        address_complement = CASE WHEN p_data ? 'address_complement' THEN p_data->>'address_complement' ELSE address_complement END,
        instagram = CASE WHEN p_data ? 'instagram' THEN p_data->>'instagram' ELSE instagram END,
        whatsapp = CASE WHEN p_data ? 'whatsapp' THEN p_data->>'whatsapp' ELSE whatsapp END,
        phone = COALESCE(p_data->>'phone', phone),
        email = COALESCE(p_data->>'email', email),
        delivery_fee = CASE WHEN p_data ? 'delivery_fee' THEN COALESCE(NULLIF(TRIM(p_data->>'delivery_fee'), '')::numeric, 0) ELSE delivery_fee END,
        min_order_value = CASE WHEN p_data ? 'min_order_value' THEN COALESCE(NULLIF(TRIM(p_data->>'min_order_value'), '')::numeric, 0) ELSE min_order_value END,
        delivery_fee_type = COALESCE(NULLIF(p_data->>'delivery_fee_type', ''), delivery_fee_type),
        delivery_neighborhoods = CASE WHEN p_data ? 'delivery_neighborhoods' THEN p_data->'delivery_neighborhoods' ELSE delivery_neighborhoods END,
        delivery_unlisted_policy = COALESCE(NULLIF(p_data->>'delivery_unlisted_policy', ''), delivery_unlisted_policy),
        delivery_fallback_fee = CASE WHEN p_data ? 'delivery_fallback_fee' THEN COALESCE(NULLIF(TRIM(p_data->>'delivery_fallback_fee'), '')::numeric, 0) ELSE delivery_fallback_fee END,
        free_delivery_threshold = CASE
            WHEN p_data ? 'free_delivery_threshold' THEN
                CASE
                    WHEN NULLIF(TRIM(COALESCE(p_data->>'free_delivery_threshold', '')), '') IS NULL THEN NULL
                    WHEN (p_data->>'free_delivery_threshold')::numeric <= 0 THEN NULL
                    ELSE (p_data->>'free_delivery_threshold')::numeric
                END
            ELSE free_delivery_threshold
        END,
        payment_methods = CASE WHEN p_data ? 'payment_methods' THEN p_data->'payment_methods' ELSE payment_methods END,
        accepts_delivery = CASE WHEN p_data ? 'accepts_delivery' THEN (p_data->>'accepts_delivery')::boolean ELSE accepts_delivery END,
        accepts_takeaway = CASE WHEN p_data ? 'accepts_takeaway' THEN (p_data->>'accepts_takeaway')::boolean ELSE accepts_takeaway END,
        accepts_dine_in = CASE WHEN p_data ? 'accepts_dine_in' THEN (p_data->>'accepts_dine_in')::boolean ELSE accepts_dine_in END,
        pizza_pricing_rule = COALESCE(NULLIF(p_data->>'pizza_pricing_rule', ''), pizza_pricing_rule),
        table_service_fee_enabled = CASE WHEN p_data ? 'table_service_fee_enabled' THEN (p_data->>'table_service_fee_enabled')::boolean ELSE table_service_fee_enabled END,
        table_service_fee_rate = CASE WHEN p_data ? 'table_service_fee_rate' AND NULLIF(TRIM(p_data->>'table_service_fee_rate'), '') IS NOT NULL THEN (p_data->>'table_service_fee_rate')::numeric ELSE table_service_fee_rate END,
        updated_date = NOW()
    WHERE id = p_tenant_id;

    SELECT to_jsonb(t.*) INTO v_updated_tenant FROM public.tenants t WHERE t.id = p_tenant_id;
    RETURN v_updated_tenant;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.update_tenant_settings(uuid, jsonb) TO authenticated, service_role;

-- ============================================================================
-- 6. RPCs DE ENDEREÇO, PERFIL DE CLIENTE, CONTAGEM DE CUPOM E CONVERSÃO PIX
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_user_addresses_tenant_phone
    ON public.user_addresses (tenant_id, (regexp_replace(COALESCE(user_phone, ''), '\D', '', 'g')));

DROP POLICY IF EXISTS "Allow manage addresses" ON public.user_addresses;

CREATE OR REPLACE FUNCTION public.get_customer_addresses(
    p_tenant_id uuid,
    p_phone text,
    p_customer_token text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
    v_rows JSONB := '[]'::jsonb;
BEGIN
    IF LENGTH(v_clean_phone) < 8 THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.is_default DESC, a.created_date DESC), '[]'::jsonb)
    INTO v_rows
    FROM public.user_addresses a
    WHERE a.tenant_id = p_tenant_id
      AND regexp_replace(COALESCE(a.user_phone, ''), '\D', '', 'g') = v_clean_phone;

    RETURN v_rows;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_customer_addresses(uuid, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.save_customer_address(
    p_tenant_id uuid,
    p_phone text,
    p_data jsonb,
    p_customer_token text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
    v_id TEXT := COALESCE(NULLIF(p_data->>'id', ''), gen_random_uuid()::text);
    v_saved JSONB;
BEGIN
    IF LENGTH(v_clean_phone) < 8 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Telefone inválido.');
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.user_addresses
        WHERE id = v_id
          AND tenant_id = p_tenant_id
          AND regexp_replace(COALESCE(user_phone, ''), '\D', '', 'g') = v_clean_phone
    ) THEN
        UPDATE public.user_addresses
        SET name = COALESCE(p_data->>'name', name),
            cep = COALESCE(p_data->>'cep', cep),
            street = COALESCE(p_data->>'street', street),
            number = COALESCE(p_data->>'number', number),
            complement = p_data->>'complement',
            neighborhood = COALESCE(p_data->>'neighborhood', neighborhood),
            city = COALESCE(p_data->>'city', city),
            state = COALESCE(p_data->>'state', state),
            reference = p_data->>'reference',
            is_default = COALESCE((p_data->>'is_default')::boolean, is_default),
            updated_date = NOW()
        WHERE id = v_id
        RETURNING to_jsonb(user_addresses.*) INTO v_saved;
    ELSE
        INSERT INTO public.user_addresses (
            id, tenant_id, user_phone, user_email, name, cep, street, number, complement, neighborhood, city, state, reference, is_default
        ) VALUES (
            v_id, p_tenant_id, v_clean_phone, p_data->>'user_email',
            COALESCE(p_data->>'name', 'Casa'), p_data->>'cep',
            COALESCE(p_data->>'street', ''), COALESCE(p_data->>'number', 'S/N'),
            p_data->>'complement', COALESCE(p_data->>'neighborhood', ''),
            COALESCE(p_data->>'city', ''), COALESCE(p_data->>'state', 'MG'),
            p_data->>'reference', COALESCE((p_data->>'is_default')::boolean, false)
        )
        RETURNING to_jsonb(user_addresses.*) INTO v_saved;
    END IF;

    RETURN jsonb_build_object('success', true, 'address', v_saved);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.save_customer_address(uuid, text, jsonb, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_customer_address(
    p_tenant_id uuid,
    p_phone text,
    p_address_id text,
    p_customer_token text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
BEGIN
    DELETE FROM public.user_addresses
    WHERE id = p_address_id
      AND tenant_id = p_tenant_id
      AND regexp_replace(COALESCE(user_phone, ''), '\D', '', 'g') = v_clean_phone;

    RETURN jsonb_build_object('success', true);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.delete_customer_address(uuid, text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_customer_name_by_phone(
    p_phone text,
    p_new_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
    v_clean_name TEXT := LEFT(TRIM(COALESCE(p_new_name, '')), 100);
BEGIN
    IF LENGTH(v_clean_phone) < 8 OR LENGTH(v_clean_name) < 2 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Dados inválidos.');
    END IF;

    UPDATE public.customers
    SET full_name = v_clean_name,
        updated_date = NOW()
    WHERE regexp_replace(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone;

    UPDATE public.customer_cashback_wallets
    SET customer_name = v_clean_name,
        updated_at = NOW()
    WHERE regexp_replace(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone;

    RETURN jsonb_build_object('success', true, 'full_name', v_clean_name);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.update_customer_name_by_phone(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_coupon_usage_count(
    p_tenant_id uuid,
    p_coupon_id text,
    p_phone text DEFAULT NULL::text
)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT COUNT(*)::integer
    FROM public.coupon_usages
    WHERE tenant_id = p_tenant_id
      AND coupon_id = p_coupon_id;
$function$;

GRANT EXECUTE ON FUNCTION public.get_coupon_usage_count(uuid, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.convert_pix_order_to_delivery(
    p_order_id text,
    p_tracking_token uuid,
    p_payment_method text DEFAULT 'card_delivery'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_order RECORD;
    v_next_status TEXT := 'pendente';
BEGIN
    SELECT o.*, t.auto_accept_delivery
    INTO v_order
    FROM public.orders o
    JOIN public.tenants t ON t.id = o.tenant_id
    WHERE o.id = p_order_id AND o.tracking_token = p_tracking_token
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Pedido não encontrado ou token inválido.');
    END IF;

    IF v_order.status NOT IN ('aguardando_pagamento', 'pendente') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Este pedido não pode mais alterar a forma de pagamento.');
    END IF;

    IF COALESCE(v_order.auto_accept_delivery, false) = true AND COALESCE(v_order.order_type, 'delivery') = 'delivery' THEN
        v_next_status := 'confirmado';
    END IF;

    UPDATE public.orders
    SET payment_method = p_payment_method,
        payment_status = 'pending_delivery',
        status = v_next_status,
        updated_date = NOW()
    WHERE id = p_order_id;

    RETURN jsonb_build_object('success', true, 'status', v_next_status, 'payment_status', 'pending_delivery');
END;
$function$;

GRANT EXECUTE ON FUNCTION public.convert_pix_order_to_delivery(text, uuid, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
