-- ==============================================================================
-- Migration: Correção de Liberação de Mesas e Trigger Guard de Sessão
-- Arquivo: supabase/migrations/20261130_fix_table_release_and_order_guard.sql
-- Projeto Alvo: jqwtnzdsaivbjudvjhld (Produção)
-- ==============================================================================
-- 1. Garante a coluna current_session_id em restaurant_tables para compatibilidade
-- 2. Corrige a trigger fn_orders_session_comanda_guard para NÃO barrar UPDATEs de liquidação
--    em pedidos existentes quando a mesa é liberada/fechada
-- 3. Atualiza close_table_session e release_table para fechar pedidos e desocupar mesa atomicamente
-- 4. Concede permissões e recarrega schema cache do PostgREST
-- ==============================================================================

-- 1. Garante coluna current_session_id em restaurant_tables
ALTER TABLE public.restaurant_tables
ADD COLUMN IF NOT EXISTS current_session_id UUID;

-- 2. Atualiza a trigger function fn_orders_session_comanda_guard
CREATE OR REPLACE FUNCTION public.fn_orders_session_comanda_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_session_status VARCHAR(20);
    v_comanda_status VARCHAR(20);
    v_comanda_session_id UUID;
    v_comanda_tenant_id UUID;
BEGIN
    -- Se for UPDATE e a sessão não foi alterada (mesmo table_session_id):
    -- Permite atualização de status, payment_status, cash_session_id, itens, etc. (liquidação e encerramento)
    IF TG_OP = 'UPDATE' AND OLD.table_session_id IS NOT DISTINCT FROM NEW.table_session_id THEN
        IF OLD.comanda_id IS DISTINCT FROM NEW.comanda_id AND NEW.comanda_id IS NOT NULL THEN
            SELECT table_session_id, tenant_id INTO v_comanda_session_id, v_comanda_tenant_id
            FROM public.table_comandas
            WHERE id = NEW.comanda_id;

            IF v_comanda_session_id <> NEW.table_session_id THEN
                RAISE EXCEPTION 'A comanda informada não pertence à sessão de mesa do pedido.';
            END IF;

            IF v_comanda_tenant_id <> NEW.tenant_id THEN
                RAISE EXCEPTION 'Violação de isolamento multi-tenant da comanda.';
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    -- Para novos pedidos (INSERT) ou transferência de sessão (UPDATE com table_session_id alterado):
    IF NEW.table_session_id IS NOT NULL THEN
        SELECT status INTO v_session_status
        FROM public.table_sessions
        WHERE id = NEW.table_session_id;

        IF v_session_status IS NULL OR v_session_status NOT IN ('open', 'bill_requested') THEN
            RAISE EXCEPTION 'Não é permitido lançar pedidos em uma sessão de mesa fechada ou inexistente.';
        END IF;

        IF NEW.comanda_id IS NOT NULL THEN
            SELECT status, table_session_id, tenant_id
            INTO v_comanda_status, v_comanda_session_id, v_comanda_tenant_id
            FROM public.table_comandas
            WHERE id = NEW.comanda_id;

            IF v_comanda_status IS NULL THEN
                RAISE EXCEPTION 'A comanda informada não existe.';
            END IF;

            IF v_comanda_status <> 'open' THEN
                RAISE EXCEPTION 'Não é permitido lançar pedidos em comanda encerrada ou cancelada.';
            END IF;

            IF v_comanda_session_id <> NEW.table_session_id THEN
                RAISE EXCEPTION 'A comanda informada não pertence à sessão de mesa do pedido.';
            END IF;

            IF v_comanda_tenant_id <> NEW.tenant_id THEN
                RAISE EXCEPTION 'Violação de isolamento multi-tenant da comanda.';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 3. Atualiza close_table_session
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
  v_subtotal NUMERIC := 0;
  v_total NUMERIC := 0;
  v_open_cash_session_id UUID;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para fechar mesa nesta loja.';
  END IF;

  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id AND tenant_id = p_tenant_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Sessão não encontrada'); END IF;

  SELECT id INTO v_open_cash_session_id
  FROM public.cash_sessions
  WHERE tenant_id = p_tenant_id AND status = 'open'
  LIMIT 1;

  SELECT COALESCE(SUM(total_amount), 0) INTO v_subtotal FROM public.orders WHERE table_session_id = p_session_id AND status != 'cancelado';
  v_total := GREATEST(0, v_subtotal + COALESCE(p_service_fee, 0) - COALESCE(p_discount, 0));

  -- Atualiza pedidos vinculados primeiro (liquidação)
  UPDATE public.orders
  SET payment_status = 'paid',
      status = 'entregue',
      cash_session_id = COALESCE(cash_session_id, v_open_cash_session_id),
      payment_method = COALESCE(payment_method, p_payment_method)
  WHERE table_session_id = p_session_id AND status != 'cancelado';

  -- Encerra a sessão
  UPDATE public.table_sessions
  SET subtotal = v_subtotal, service_fee = COALESCE(p_service_fee, 0), discount = COALESCE(p_discount, 0),
      total_amount = v_total, status = 'closed', closed_at = now(), payment_method = p_payment_method,
      payment_details = p_payment_details, updated_at = now()
  WHERE id = p_session_id;

  -- Libera a mesa física
  UPDATE public.restaurant_tables
  SET status = 'available', current_session_id = NULL, updated_at = now()
  WHERE id = v_session.table_id;

  RETURN jsonb_build_object('success', true, 'total_amount', v_total, 'cash_session_id', v_open_cash_session_id);
END;
$function$;

-- 4. Atualiza release_table
CREATE OR REPLACE FUNCTION public.release_table(p_session_id uuid, p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_table_id UUID;
    v_pending_orders_count INT;
    v_comanda RECORD;
    v_consumed NUMERIC(10,2);
    v_paid NUMERIC(10,2);
    v_refunded NUMERIC(10,2);
    v_balance NUMERIC(10,2);
BEGIN
    IF NOT is_authorized_for_tenant(p_tenant_id) THEN
        RAISE EXCEPTION 'Acesso não autorizado para este tenant.';
    END IF;

    SELECT table_id INTO v_table_id
    FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    IF v_table_id IS NULL THEN
        RAISE EXCEPTION 'Sessão de mesa não encontrada.';
    END IF;

    -- Trava física e de sessão
    PERFORM id FROM public.restaurant_tables
    WHERE id = v_table_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    PERFORM id FROM public.table_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id
    FOR UPDATE;

    -- 1. Verifica pedidos em preparo no KDS
    SELECT count(*) INTO v_pending_orders_count
    FROM public.orders
    WHERE table_session_id = p_session_id
      AND tenant_id = p_tenant_id
      AND status IN ('pending', 'confirmed', 'preparing');

    IF v_pending_orders_count > 0 THEN
        RAISE EXCEPTION 'Não é possível liberar a mesa com % pedido(s) em preparo na cozinha/KDS.', v_pending_orders_count;
    END IF;

    -- 2. Fecha comandas abertas
    FOR v_comanda IN
        SELECT id, name, status
        FROM public.table_comandas
        WHERE table_session_id = p_session_id AND tenant_id = p_tenant_id
        ORDER BY id ASC
        FOR UPDATE
    LOOP
        SELECT COALESCE(SUM(total_amount), 0) INTO v_consumed
        FROM public.orders
        WHERE comanda_id = v_comanda.id AND status <> 'cancelled';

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
            SET status = 'closed', closed_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
            WHERE id = v_comanda.id;
        END IF;
    END LOOP;

    -- 3. Quita e entrega pedidos em aberto da sessão
    UPDATE public.orders
    SET payment_status = 'paid',
        status = 'entregue',
        payment_method = COALESCE(payment_method, 'liberacao_rapida')
    WHERE table_session_id = p_session_id
      AND status <> 'cancelado'
      AND payment_status <> 'paid';

    -- 4. Encerra a sessão da mesa e desocupa
    UPDATE public.table_sessions
    SET status = 'closed', closed_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
    WHERE id = p_session_id AND tenant_id = p_tenant_id;

    UPDATE public.restaurant_tables
    SET status = 'available', current_session_id = NULL, updated_at = timezone('utc'::text, now())
    WHERE id = v_table_id AND tenant_id = p_tenant_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Mesa liberada com sucesso.'
    );
END;
$function$;

-- 5. Concessão de permissões e recarga de schema cache
GRANT EXECUTE ON FUNCTION public.fn_orders_session_comanda_guard() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.release_table(uuid, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.close_table_session(uuid, uuid, text, jsonb, numeric, numeric) TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload schema';
