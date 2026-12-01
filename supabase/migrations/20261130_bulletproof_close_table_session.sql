-- ==============================================================================
-- Migration: 20261130_bulletproof_close_table_session.sql
-- Description: Torna public.close_table_session 100% atômica e definitiva para
--              evitar que mesas liberadas/recebidas voltem como ocupadas.
--
-- Correções:
-- 1. Atualiza TODOS os pedidos não cancelados da sessão OU vinculados pelo
--    número da mesa ainda em aberto (payment_status = 'paid', status = 'entregue',
--    payment_method real substituindo 'comanda_mesa'/'pagar_no_caixa').
-- 2. Fecha todas as comandas individuais abertas da sessão/mesa.
-- 3. Fecha a sessão alvo E eventuais sessões fantasmas ('open'/'bill_requested')
--    remanescentes na mesma mesa física.
-- 4. Libera a mesa física (status = 'available', current_session_id = NULL).
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.close_table_session(
    p_tenant_id uuid,
    p_session_id uuid,
    p_payment_method text DEFAULT 'money'::text,
    p_payment_details jsonb DEFAULT '[]'::jsonb,
    p_service_fee numeric DEFAULT 0,
    p_discount numeric DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_session RECORD;
    v_table_number TEXT;
    v_clean_num TEXT;
    v_subtotal NUMERIC := 0;
    v_total NUMERIC := 0;
    v_open_cash_session_id UUID;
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

    SELECT table_number INTO v_table_number
    FROM public.restaurant_tables
    WHERE id = v_session.table_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    v_clean_num := LOWER(REGEXP_REPLACE(TRIM(COALESCE(v_table_number, v_session.table_number, '')), '^Mesa\s*', '', 'i'));

    SELECT id INTO v_open_cash_session_id
    FROM public.cash_sessions
    WHERE tenant_id = p_tenant_id AND status = 'open'
    LIMIT 1;

    SELECT COALESCE(SUM(COALESCE(total_amount, total, 0)), 0)
    INTO v_subtotal
    FROM public.orders
    WHERE tenant_id = p_tenant_id
      AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')
      AND (
          table_session_id = p_session_id
          OR (
              COALESCE(payment_status, 'pending') <> 'paid'
              AND v_clean_num <> ''
              AND LOWER(REGEXP_REPLACE(TRIM(COALESCE(table_number, '')), '^Mesa\s*', '', 'i')) = v_clean_num
          )
      );

    v_total := GREATEST(0, v_subtotal + COALESCE(p_service_fee, 0) - COALESCE(p_discount, 0));

    -- 1. Quita e entrega todos os pedidos da sessão ou pendentes daquela mesa
    UPDATE public.orders
    SET payment_status = 'paid',
        status = 'entregue',
        delivered_at = COALESCE(delivered_at, now()),
        cash_session_id = COALESCE(cash_session_id, v_open_cash_session_id),
        payment_method = CASE
            WHEN payment_method IS NULL OR LOWER(TRIM(payment_method)) IN ('', 'comanda_mesa', 'pagar_no_caixa')
            THEN COALESCE(NULLIF(TRIM(p_payment_method), ''), 'dinheiro')
            ELSE payment_method
        END,
        updated_date = now()
    WHERE tenant_id = p_tenant_id
      AND LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')
      AND (
          table_session_id = p_session_id
          OR (
              COALESCE(payment_status, 'pending') <> 'paid'
              AND v_clean_num <> ''
              AND LOWER(REGEXP_REPLACE(TRIM(COALESCE(table_number, '')), '^Mesa\s*', '', 'i')) = v_clean_num
          )
      );

    -- 2. Encerra comandas individuais abertas desta sessão/mesa
    UPDATE public.table_comandas
    SET status = 'closed',
        closed_at = COALESCE(closed_at, now()),
        updated_at = now()
    WHERE tenant_id = p_tenant_id
      AND status = 'open'
      AND table_session_id IN (
          SELECT id FROM public.table_sessions
          WHERE tenant_id = p_tenant_id
            AND (id = p_session_id OR (table_id = v_session.table_id AND status IN ('open', 'bill_requested')))
      );

    -- 3. Encerra a sessão alvo e eventuais sessões fantasmas abertas da mesma mesa
    UPDATE public.table_sessions
    SET subtotal = v_subtotal,
        service_fee = COALESCE(p_service_fee, 0),
        discount = COALESCE(p_discount, 0),
        total_amount = v_total,
        status = 'closed',
        closed_at = now(),
        payment_method = p_payment_method,
        payment_details = p_payment_details,
        updated_at = now()
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    UPDATE public.table_sessions
    SET status = 'closed',
        closed_at = COALESCE(closed_at, now()),
        updated_at = now()
    WHERE tenant_id = p_tenant_id
      AND table_id = v_session.table_id
      AND id <> p_session_id
      AND status IN ('open', 'bill_requested');

    -- 4. Libera a mesa física definitivamente
    UPDATE public.restaurant_tables
    SET status = 'available',
        current_session_id = NULL,
        updated_at = now()
    WHERE id = v_session.table_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'total_amount', v_total,
        'cash_session_id', v_open_cash_session_id
    );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.close_table_session(uuid, uuid, text, jsonb, numeric, numeric) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
