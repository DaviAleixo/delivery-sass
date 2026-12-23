-- Parte 2: RPCs de Entrada/Ajuste de Estoque + Link Financeiro + Baixa Automática na Venda (CMV)
-- Idempotente para Homologação (zecuwijuiqsaoeafonsv) e Produção (jqwtnzdsaivbjudvjhld)

CREATE OR REPLACE FUNCTION public.register_stock_entry(
  p_tenant_id UUID,
  p_product_id TEXT,
  p_quantity NUMERIC,
  p_unit_cost NUMERIC DEFAULT 0,
  p_conversion_factor NUMERIC DEFAULT 1,
  p_notes TEXT DEFAULT '',
  p_reference_type TEXT DEFAULT 'manual_entry',
  p_reference_id TEXT DEFAULT NULL,
  p_create_financial_entry BOOLEAN DEFAULT false,
  p_financial_status TEXT DEFAULT 'paid',
  p_account_code TEXT DEFAULT 'bank',
  p_due_date DATE DEFAULT CURRENT_DATE,
  p_operator_name TEXT DEFAULT NULL,
  p_update_cost BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod RECORD;
  v_factor NUMERIC(12,4);
  v_effective_qty NUMERIC(12,4);
  v_total_cost NUMERIC(12,4);
  v_effective_unit_cost NUMERIC(12,4);
  v_new_stock NUMERIC(12,4);
  v_movement_id UUID;
  v_fin_res JSONB := NULL;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para esta loja.';
  END IF;

  IF COALESCE(p_quantity, 0) <= 0 THEN
    RAISE EXCEPTION 'Quantidade de entrada deve ser maior que zero.';
  END IF;

  SELECT id, name, tenant_id, stock_qty, cost_price
    INTO v_prod
    FROM public.products
   WHERE id = p_product_id
     AND tenant_id = p_tenant_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado nesta loja.';
  END IF;

  v_factor := GREATEST(COALESCE(p_conversion_factor, 1), 0.0001);
  v_effective_qty := ROUND(p_quantity * v_factor, 4);
  v_total_cost := ROUND(p_quantity * GREATEST(COALESCE(p_unit_cost, 0), 0), 4);
  v_effective_unit_cost := CASE
    WHEN v_effective_qty > 0 THEN ROUND(v_total_cost / v_effective_qty, 4)
    ELSE 0
  END;
  v_new_stock := ROUND(COALESCE(v_prod.stock_qty, 0) + v_effective_qty, 4);

  UPDATE public.products
     SET track_stock = true,
         stock_qty = v_new_stock,
         cost_price = CASE
           WHEN p_update_cost AND v_effective_unit_cost > 0 THEN v_effective_unit_cost
           ELSE cost_price
         END,
         updated_date = now()
   WHERE id = v_prod.id
     AND tenant_id = p_tenant_id;

  INSERT INTO public.stock_movements (
    tenant_id,
    product_id,
    movement_type,
    quantity,
    unit_cost,
    total_cost,
    reference_type,
    reference_id,
    notes,
    created_by
  ) VALUES (
    p_tenant_id,
    v_prod.id,
    'entry',
    v_effective_qty,
    v_effective_unit_cost,
    v_total_cost,
    COALESCE(NULLIF(TRIM(p_reference_type), ''), 'manual_entry'),
    p_reference_id,
    COALESCE(p_notes, ''),
    auth.uid()
  )
  RETURNING id INTO v_movement_id;

  IF p_create_financial_entry IS TRUE AND v_total_cost > 0 THEN
    BEGIN
      v_fin_res := public.create_financial_entry(
        p_tenant_id := p_tenant_id,
        p_entry_type := 'expense',
        p_description := 'Compra de Estoque: ' || COALESCE(v_prod.name, 'Produto'),
        p_category := 'Fornecedores / Insumos',
        p_amount := ROUND(v_total_cost, 2),
        p_account_code := COALESCE(NULLIF(TRIM(p_account_code), ''), 'bank'),
        p_target_account_code := NULL,
        p_status := COALESCE(NULLIF(TRIM(p_financial_status), ''), 'paid'),
        p_due_date := COALESCE(p_due_date, CURRENT_DATE),
        p_operator_name := COALESCE(NULLIF(TRIM(p_operator_name), ''), 'Sistema'),
        p_notes := COALESCE(p_notes, ''),
        p_source_type := 'stock_entry',
        p_source_id := v_movement_id::TEXT,
        p_idempotency_key := 'stock_entry_' || v_movement_id::TEXT
      );
    EXCEPTION WHEN undefined_function THEN
      v_fin_res := NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'movement_id', v_movement_id,
    'product_id', v_prod.id,
    'effective_qty', v_effective_qty,
    'effective_unit_cost', v_effective_unit_cost,
    'total_cost', v_total_cost,
    'new_stock_qty', v_new_stock,
    'financial_entry', v_fin_res
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_stock_entry(UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, DATE, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_stock_entry(UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, DATE, TEXT, BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.register_stock_adjustment(
  p_tenant_id UUID,
  p_product_id TEXT,
  p_mode TEXT, -- 'loss' | 'set_balance'
  p_quantity NUMERIC,
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod RECORD;
  v_delta NUMERIC(12,4);
  v_new_stock NUMERIC(12,4);
  v_unit_cost NUMERIC(12,4);
  v_movement_type TEXT;
  v_movement_id UUID;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para esta loja.';
  END IF;

  SELECT id, tenant_id, stock_qty, cost_price
    INTO v_prod
    FROM public.products
   WHERE id = p_product_id
     AND tenant_id = p_tenant_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado nesta loja.';
  END IF;

  v_unit_cost := GREATEST(COALESCE(v_prod.cost_price, 0), 0);

  IF p_mode = 'loss' THEN
    IF COALESCE(p_quantity, 0) <= 0 THEN
      RAISE EXCEPTION 'Informe uma quantidade positiva para registrar perda/quebra.';
    END IF;
    v_delta := -ROUND(ABS(p_quantity), 4);
    v_new_stock := ROUND(COALESCE(v_prod.stock_qty, 0) + v_delta, 4);
    v_movement_type := 'loss';
  ELSE
    v_new_stock := ROUND(COALESCE(p_quantity, 0), 4);
    v_delta := ROUND(v_new_stock - COALESCE(v_prod.stock_qty, 0), 4);
    v_movement_type := 'adjustment';
  END IF;

  UPDATE public.products
     SET track_stock = true,
         stock_qty = v_new_stock,
         updated_date = now()
   WHERE id = v_prod.id
     AND tenant_id = p_tenant_id;

  INSERT INTO public.stock_movements (
    tenant_id,
    product_id,
    movement_type,
    quantity,
    unit_cost,
    total_cost,
    reference_type,
    notes,
    created_by
  ) VALUES (
    p_tenant_id,
    v_prod.id,
    v_movement_type,
    v_delta,
    v_unit_cost,
    ROUND(ABS(v_delta) * v_unit_cost, 4),
    CASE WHEN p_mode = 'loss' THEN 'manual_loss' ELSE 'manual_adjustment' END,
    COALESCE(p_notes, ''),
    auth.uid()
  )
  RETURNING id INTO v_movement_id;

  RETURN jsonb_build_object(
    'success', true,
    'movement_id', v_movement_id,
    'product_id', v_prod.id,
    'delta', v_delta,
    'new_stock_qty', v_new_stock
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_stock_adjustment(UUID, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_stock_adjustment(UUID, TEXT, TEXT, NUMERIC, TEXT) TO authenticated, service_role;

-- Trigger automática: baixa estoque na venda (para track_stock = true) e estorna se o pedido for cancelado
CREATE OR REPLACE FUNCTION public.fn_orders_stock_deduction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_prod_id TEXT;
  v_qty NUMERIC(12,4);
  v_prod RECORD;
  v_prev_mov RECORD;
BEGIN
  -- 1. Baixa automática ao criar pedido não cancelado (idempotente por order_id)
  IF NEW.status IS DISTINCT FROM 'cancelado'
     AND NEW.status IS DISTINCT FROM 'aguardando_pagamento'
     AND NEW.items IS NOT NULL
     AND jsonb_typeof(NEW.items) = 'array'
     AND NOT EXISTS (
       SELECT 1 FROM public.stock_movements
        WHERE reference_type = 'order_sale'
          AND reference_id = NEW.id::TEXT
     ) THEN
    FOR v_item IN SELECT value FROM jsonb_array_elements(NEW.items) LOOP
      v_prod_id := NULLIF(TRIM(COALESCE(v_item->>'product_id', v_item->>'id', '')), '');
      IF v_prod_id IS NULL THEN
        CONTINUE;
      END IF;

      v_qty := COALESCE(
        NULLIF(v_item->>'quantity', '')::NUMERIC,
        NULLIF(v_item->>'qty', '')::NUMERIC,
        1
      );
      IF v_qty <= 0 THEN
        CONTINUE;
      END IF;

      SELECT id, cost_price
        INTO v_prod
        FROM public.products
       WHERE id = v_prod_id
         AND tenant_id = NEW.tenant_id
         AND track_stock IS TRUE
       FOR UPDATE;

      IF FOUND THEN
        UPDATE public.products
           SET stock_qty = ROUND(COALESCE(stock_qty, 0) - v_qty, 4),
               updated_date = now()
         WHERE id = v_prod.id
           AND tenant_id = NEW.tenant_id;

        INSERT INTO public.stock_movements (
          tenant_id,
          product_id,
          movement_type,
          quantity,
          unit_cost,
          total_cost,
          reference_type,
          reference_id,
          notes
        ) VALUES (
          NEW.tenant_id,
          v_prod.id,
          'sale',
          -v_qty,
          GREATEST(COALESCE(v_prod.cost_price, 0), 0),
          ROUND(v_qty * GREATEST(COALESCE(v_prod.cost_price, 0), 0), 4),
          'order_sale',
          NEW.id::TEXT,
          'Baixa automática pedido #' || COALESCE(NEW.order_number, RIGHT(NEW.id::TEXT, 6))
        );
      END IF;
    END LOOP;
  END IF;

  -- 2. Estorno automático se um pedido que já baixou estoque for cancelado
  IF TG_OP = 'UPDATE'
     AND OLD.status IS DISTINCT FROM 'cancelado'
     AND NEW.status = 'cancelado'
     AND NOT EXISTS (
       SELECT 1 FROM public.stock_movements
        WHERE reference_type = 'order_cancel_return'
          AND reference_id = NEW.id::TEXT
     ) THEN
    FOR v_prev_mov IN
      SELECT product_id, ABS(quantity) AS qty, unit_cost
        FROM public.stock_movements
       WHERE tenant_id = NEW.tenant_id
         AND reference_type = 'order_sale'
         AND reference_id = NEW.id::TEXT
    LOOP
      UPDATE public.products
         SET stock_qty = ROUND(COALESCE(stock_qty, 0) + v_prev_mov.qty, 4),
             updated_date = now()
       WHERE id = v_prev_mov.product_id
         AND tenant_id = NEW.tenant_id;

      INSERT INTO public.stock_movements (
        tenant_id,
        product_id,
        movement_type,
        quantity,
        unit_cost,
        total_cost,
        reference_type,
        reference_id,
        notes
      ) VALUES (
        NEW.tenant_id,
        v_prev_mov.product_id,
        'adjustment',
        v_prev_mov.qty,
        v_prev_mov.unit_cost,
        ROUND(v_prev_mov.qty * v_prev_mov.unit_cost, 4),
        'order_cancel_return',
        NEW.id::TEXT,
        'Estorno cancelamento pedido #' || COALESCE(NEW.order_number, RIGHT(NEW.id::TEXT, 6))
      );
    END LOOP;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Nunca trava uma venda por falha secundária de estoque
  RAISE WARNING 'fn_orders_stock_deduction error: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_stock_deduction ON public.orders;
CREATE TRIGGER trg_orders_stock_deduction
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_orders_stock_deduction();
