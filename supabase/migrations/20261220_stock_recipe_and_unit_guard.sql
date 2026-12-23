-- Guarda de unidade no vinculo XML + Ficha Tecnica (Composicao/Receita) de Produtos
-- Aplicada em Homologacao (zecuwijuiqsaoeafonsv) na branch feat/estoque-cmv.

-- 1. Registrar unidade comercial do fornecedor (uCom) para alertar caso mude a embalagem no mesmo codigo
ALTER TABLE public.stock_supplier_mappings
  ADD COLUMN IF NOT EXISTS supplier_unit TEXT;

-- 2. Tabela de Ficha Tecnica (produto vendido -> insumos consumidos no estoque)
CREATE TABLE IF NOT EXISTS public.product_stock_recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  parent_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  ingredient_product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity NUMERIC(12,4) NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, parent_product_id, ingredient_product_id),
  CHECK (parent_product_id <> ingredient_product_id)
);

CREATE INDEX IF NOT EXISTS idx_product_stock_recipes_parent
  ON public.product_stock_recipes (tenant_id, parent_product_id);

ALTER TABLE public.product_stock_recipes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS product_stock_recipes_tenant_isolation ON public.product_stock_recipes;
CREATE POLICY product_stock_recipes_tenant_isolation
  ON public.product_stock_recipes
  FOR ALL
  TO authenticated
  USING (public.is_authorized_for_tenant(tenant_id) IS TRUE)
  WITH CHECK (public.is_authorized_for_tenant(tenant_id) IS TRUE);

-- 3. Atualiza trigger de baixa na venda para suportar baixa direta + baixa por Ficha Tecnica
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
  v_recipe RECORD;
  v_ing RECORD;
  v_ing_qty NUMERIC(12,4);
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

      -- 1a. Baixa direta se o proprio produto controla estoque
      SELECT id, name, cost_price, track_stock
        INTO v_prod
        FROM public.products
       WHERE id = v_prod_id
         AND tenant_id = NEW.tenant_id
       FOR UPDATE;

      IF FOUND AND v_prod.track_stock IS TRUE THEN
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

      -- 1b. Baixa por Ficha Tecnica (insumos vinculados ao produto vendido)
      FOR v_recipe IN
        SELECT ingredient_product_id, quantity
          FROM public.product_stock_recipes
         WHERE tenant_id = NEW.tenant_id
           AND parent_product_id = v_prod_id
      LOOP
        v_ing_qty := ROUND(v_qty * COALESCE(v_recipe.quantity, 0), 4);
        IF v_ing_qty <= 0 THEN
          CONTINUE;
        END IF;

        SELECT id, cost_price
          INTO v_ing
          FROM public.products
         WHERE id = v_recipe.ingredient_product_id
           AND tenant_id = NEW.tenant_id
           AND track_stock IS TRUE
         FOR UPDATE;

        IF FOUND THEN
          UPDATE public.products
             SET stock_qty = ROUND(COALESCE(stock_qty, 0) - v_ing_qty, 4),
                 updated_date = now()
           WHERE id = v_ing.id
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
            v_ing.id,
            'sale',
            -v_ing_qty,
            GREATEST(COALESCE(v_ing.cost_price, 0), 0),
            ROUND(v_ing_qty * GREATEST(COALESCE(v_ing.cost_price, 0), 0), 4),
            'order_sale',
            NEW.id::TEXT,
            'Ficha técnica (' || COALESCE(v_prod.name, v_prod_id) || ') pedido #' || COALESCE(NEW.order_number, RIGHT(NEW.id::TEXT, 6))
          );
        END IF;
      END LOOP;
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
  RAISE WARNING 'fn_orders_stock_deduction error: %', SQLERRM;
  RETURN NEW;
END;
$$;
