-- ==============================================================================
-- Migration: Conversão / Produção de Insumos (ex.: KG -> ml, KG -> UN)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.convert_stock_ingredient(
  p_tenant_id uuid,
  p_source_product_id text,
  p_source_qty numeric,
  p_target_product_id text,
  p_target_qty numeric,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_source RECORD;
  v_target RECORD;
  v_total_cost numeric(12,4);
  v_target_unit_cost numeric(12,4);
  v_old_target_qty numeric(12,4);
  v_new_target_qty numeric(12,4);
  v_final_target_cost numeric(12,4);
  v_note_suffix text := CASE WHEN NULLIF(trim(COALESCE(p_notes, '')), '') IS NOT NULL THEN ' (' || trim(p_notes) || ')' ELSE '' END;
BEGIN
  IF NOT (public.is_authorized_for_tenant(p_tenant_id) IS TRUE) THEN
    RAISE EXCEPTION 'Acesso negado para este restaurante.';
  END IF;

  IF p_source_qty IS NULL OR p_source_qty <= 0 THEN
    RAISE EXCEPTION 'Informe uma quantidade de origem maior que zero.';
  END IF;

  IF p_target_qty IS NULL OR p_target_qty <= 0 THEN
    RAISE EXCEPTION 'Informe uma quantidade produzida maior que zero.';
  END IF;

  IF COALESCE(p_source_product_id, '') = '' OR COALESCE(p_target_product_id, '') = '' THEN
    RAISE EXCEPTION 'Selecione o insumo de origem e o de destino.';
  END IF;

  IF p_source_product_id = p_target_product_id THEN
    RAISE EXCEPTION 'O insumo de origem e o de destino devem ser diferentes.';
  END IF;

  SELECT id, name, unit, stock_qty, cost_price
  INTO v_source
  FROM public.products
  WHERE id = p_source_product_id
    AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insumo de origem não encontrado.';
  END IF;

  SELECT id, name, unit, stock_qty, cost_price
  INTO v_target
  FROM public.products
  WHERE id = p_target_product_id
    AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insumo de destino não encontrado.';
  END IF;

  v_total_cost := ROUND(p_source_qty * GREATEST(COALESCE(v_source.cost_price, 0), 0), 4);
  v_target_unit_cost := ROUND(v_total_cost / p_target_qty, 4);

  v_old_target_qty := GREATEST(COALESCE(v_target.stock_qty, 0), 0);
  v_new_target_qty := ROUND(COALESCE(v_target.stock_qty, 0) + p_target_qty, 4);

  IF v_total_cost > 0 THEN
    IF v_old_target_qty > 0 AND COALESCE(v_target.cost_price, 0) > 0 THEN
      v_final_target_cost := ROUND(
        ((v_old_target_qty * v_target.cost_price) + v_total_cost) / (v_old_target_qty + p_target_qty),
        4
      );
    ELSE
      v_final_target_cost := v_target_unit_cost;
    END IF;
  ELSE
    v_final_target_cost := COALESCE(v_target.cost_price, 0);
  END IF;

  -- Baixa da origem
  UPDATE public.products
  SET stock_qty = ROUND(COALESCE(stock_qty, 0) - p_source_qty, 4),
      track_stock = true,
      updated_date = now()
  WHERE id = v_source.id
    AND tenant_id = p_tenant_id;

  -- Entrada no destino
  UPDATE public.products
  SET stock_qty = v_new_target_qty,
      cost_price = v_final_target_cost,
      track_stock = true,
      updated_date = now()
  WHERE id = v_target.id
    AND tenant_id = p_tenant_id;

  -- Movimentação de saída da origem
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
    p_tenant_id,
    v_source.id,
    'adjustment',
    -p_source_qty,
    GREATEST(COALESCE(v_source.cost_price, 0), 0),
    v_total_cost,
    'ingredient_conversion',
    v_target.id,
    'Conversão para ' || v_target.name || ' (+' || p_target_qty || ' ' || COALESCE(v_target.unit, 'UN') || ')' || v_note_suffix
  );

  -- Movimentação de entrada no destino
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
    p_tenant_id,
    v_target.id,
    'manual_entry',
    p_target_qty,
    v_target_unit_cost,
    v_total_cost,
    'ingredient_conversion',
    v_source.id,
    'Produzido de ' || v_source.name || ' (-' || p_source_qty || ' ' || COALESCE(v_source.unit, 'UN') || ')' || v_note_suffix
  );

  RETURN jsonb_build_object(
    'success', true,
    'total_cost', v_total_cost,
    'target_unit_cost', v_target_unit_cost,
    'final_target_cost', v_final_target_cost
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.convert_stock_ingredient(uuid, text, numeric, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_stock_ingredient(uuid, text, numeric, text, numeric, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
