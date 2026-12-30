-- Fix COALESCE(p.origin, 0) type mismatch (p.origin is TEXT in products) in both stock report RPCs
CREATE OR REPLACE FUNCTION public.get_accounting_cmv_report(
  p_tenant_id UUID,
  p_start_date DATE DEFAULT (date_trunc('month', CURRENT_DATE))::DATE,
  p_end_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  product_id TEXT,
  product_name TEXT,
  sku TEXT,
  barcode TEXT,
  ncm TEXT,
  cest TEXT,
  cfop TEXT,
  csosn TEXT,
  origin INTEGER,
  unit TEXT,
  track_stock BOOLEAN,
  qty_sold NUMERIC,
  gross_revenue NUMERIC,
  unit_cost NUMERIC,
  total_cmv NUMERIC,
  gross_profit NUMERIC,
  margin_pct NUMERIC,
  current_stock_qty NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para esta loja.';
  END IF;

  RETURN QUERY
  WITH order_items_raw AS (
    SELECT
      o.id AS order_id,
      NULLIF(TRIM(COALESCE(item->>'product_id', item->>'id', '')), '') AS item_product_id,
      COALESCE(NULLIF(TRIM(item->>'name'), ''), NULLIF(TRIM(item->>'product_name'), ''), 'Produto sem nome') AS item_name,
      GREATEST(
        COALESCE(
          NULLIF(item->>'quantity', '')::NUMERIC,
          NULLIF(item->>'qty', '')::NUMERIC,
          1
        ),
        0
      ) AS item_qty,
      COALESCE(
        NULLIF(item->>'total', '')::NUMERIC,
        NULLIF(item->>'subtotal', '')::NUMERIC,
        (
          COALESCE(NULLIF(item->>'price', '')::NUMERIC, NULLIF(item->>'unit_price', '')::NUMERIC, 0)
          * GREATEST(
              COALESCE(
                NULLIF(item->>'quantity', '')::NUMERIC,
                NULLIF(item->>'qty', '')::NUMERIC,
                1
              ),
              0
            )
        )
      ) AS item_revenue
    FROM public.orders o
    CROSS JOIN LATERAL jsonb_array_elements(COALESCE(o.items, '[]'::jsonb)) AS item
    WHERE o.tenant_id = p_tenant_id
      AND COALESCE(o.items, '[]'::jsonb) <> '[]'::jsonb
      AND LOWER(COALESCE(o.status, '')) NOT IN ('cancelado', 'cancelled', 'recusado')
      AND (COALESCE(o.created_date, now()) AT TIME ZONE 'America/Sao_Paulo')::DATE
          BETWEEN COALESCE(p_start_date, (date_trunc('month', CURRENT_DATE))::DATE)
              AND COALESCE(p_end_date, CURRENT_DATE)
  ),
  sale_movements AS (
    SELECT
      sm.reference_id AS order_id,
      sm.product_id,
      SUM(ABS(sm.quantity)) AS moved_qty,
      SUM(ABS(sm.total_cost)) AS moved_cost
    FROM public.stock_movements sm
    WHERE sm.tenant_id = p_tenant_id
      AND sm.movement_type = 'sale'
      AND sm.reference_type = 'order_sale'
    GROUP BY sm.reference_id, sm.product_id
  ),
  recipe_unit_costs AS (
    SELECT
      rec.parent_product_id,
      SUM(rec.quantity * GREATEST(COALESCE(ing.cost_price, 0), 0)) AS recipe_cost
    FROM public.product_stock_recipes rec
    JOIN public.products ing
      ON ing.id = rec.ingredient_product_id
     AND ing.tenant_id = p_tenant_id
    WHERE rec.tenant_id = p_tenant_id
    GROUP BY rec.parent_product_id
  ),
  aggregated AS (
    SELECT
      COALESCE(r.item_product_id, 'sem-id:' || r.item_name) AS agg_product_id,
      MAX(COALESCE(p.name, r.item_name)) AS agg_name,
      ''::TEXT AS agg_sku,
      MAX(COALESCE(p.barcode, '')) AS agg_barcode,
      MAX(COALESCE(p.ncm, '')) AS agg_ncm,
      MAX(COALESCE(p.cest, '')) AS agg_cest,
      MAX(COALESCE(p.cfop, '')) AS agg_cfop,
      MAX(COALESCE(p.csosn, '')) AS agg_csosn,
      MAX(COALESCE(NULLIF(TRIM(p.origin::TEXT), ''), '0')::INTEGER) AS agg_origin,
      MAX(COALESCE(p.unit, 'UN')) AS agg_unit,
      BOOL_OR(COALESCE(p.track_stock, false)) AS agg_track_stock,
      MAX(COALESCE(p.stock_qty, 0)) AS agg_current_stock,
      MAX(COALESCE(NULLIF(p.cost_price, 0), rc.recipe_cost, 0)) AS fallback_unit_cost,
      SUM(r.item_qty) AS agg_qty_sold,
      SUM(r.item_revenue) AS agg_gross_revenue,
      SUM(
        CASE
          WHEN sm.moved_qty IS NOT NULL AND sm.moved_qty > 0
            THEN (sm.moved_cost / sm.moved_qty) * r.item_qty
          ELSE r.item_qty * GREATEST(COALESCE(NULLIF(p.cost_price, 0), rc.recipe_cost, 0), 0)
        END
      ) AS agg_total_cmv
    FROM order_items_raw r
    LEFT JOIN public.products p
      ON p.id = r.item_product_id
     AND p.tenant_id = p_tenant_id
    LEFT JOIN sale_movements sm
      ON sm.order_id = r.order_id::TEXT
     AND sm.product_id = r.item_product_id
    LEFT JOIN recipe_unit_costs rc
      ON rc.parent_product_id = r.item_product_id
    GROUP BY COALESCE(r.item_product_id, 'sem-id:' || r.item_name)
  )
  SELECT
    a.agg_product_id AS product_id,
    a.agg_name AS product_name,
    a.agg_sku AS sku,
    a.agg_barcode AS barcode,
    a.agg_ncm AS ncm,
    a.agg_cest AS cest,
    a.agg_cfop AS cfop,
    a.agg_csosn AS csosn,
    a.agg_origin AS origin,
    a.agg_unit AS unit,
    a.agg_track_stock AS track_stock,
    ROUND(a.agg_qty_sold, 4) AS qty_sold,
    ROUND(a.agg_gross_revenue, 2) AS gross_revenue,
    ROUND(
      CASE
        WHEN a.agg_qty_sold > 0 THEN a.agg_total_cmv / a.agg_qty_sold
        ELSE a.fallback_unit_cost
      END,
      4
    ) AS unit_cost,
    ROUND(a.agg_total_cmv, 2) AS total_cmv,
    ROUND(a.agg_gross_revenue - a.agg_total_cmv, 2) AS gross_profit,
    ROUND(
      CASE
        WHEN a.agg_gross_revenue > 0
          THEN ((a.agg_gross_revenue - a.agg_total_cmv) / a.agg_gross_revenue) * 100
        ELSE 0
      END,
      2
    ) AS margin_pct,
    ROUND(a.agg_current_stock, 4) AS current_stock_qty
  FROM aggregated a
  ORDER BY a.agg_gross_revenue DESC, a.agg_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_accounting_cmv_report(UUID, DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_accounting_cmv_report(UUID, DATE, DATE) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_stock_inventory_report(
  p_tenant_id UUID
)
RETURNS TABLE (
  product_id TEXT,
  product_name TEXT,
  sku TEXT,
  barcode TEXT,
  ncm TEXT,
  cest TEXT,
  cfop TEXT,
  csosn TEXT,
  origin INTEGER,
  unit TEXT,
  track_stock BOOLEAN,
  stock_qty NUMERIC,
  min_stock_qty NUMERIC,
  unit_cost NUMERIC,
  total_cost_value NUMERIC,
  sale_price NUMERIC,
  total_retail_value NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para esta loja.';
  END IF;

  RETURN QUERY
  SELECT
    p.id::TEXT AS product_id,
    p.name::TEXT AS product_name,
    ''::TEXT AS sku,
    COALESCE(p.barcode, '')::TEXT AS barcode,
    COALESCE(p.ncm, '')::TEXT AS ncm,
    COALESCE(p.cest, '')::TEXT AS cest,
    COALESCE(p.cfop, '')::TEXT AS cfop,
    COALESCE(p.csosn, '')::TEXT AS csosn,
    COALESCE(NULLIF(TRIM(p.origin::TEXT), ''), '0')::INTEGER AS origin,
    COALESCE(p.unit, 'UN')::TEXT AS unit,
    COALESCE(p.track_stock, false) AS track_stock,
    ROUND(COALESCE(p.stock_qty, 0), 4) AS stock_qty,
    ROUND(COALESCE(p.min_stock_qty, 0), 4) AS min_stock_qty,
    ROUND(GREATEST(COALESCE(p.cost_price, 0), 0), 4) AS unit_cost,
    ROUND(GREATEST(COALESCE(p.stock_qty, 0), 0) * GREATEST(COALESCE(p.cost_price, 0), 0), 2) AS total_cost_value,
    ROUND(GREATEST(COALESCE(p.price, 0), 0), 2) AS sale_price,
    ROUND(GREATEST(COALESCE(p.stock_qty, 0), 0) * GREATEST(COALESCE(p.price, 0), 0), 2) AS total_retail_value
  FROM public.products p
  WHERE p.tenant_id = p_tenant_id
  ORDER BY p.track_stock DESC, p.name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_stock_inventory_report(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_stock_inventory_report(UUID) TO authenticated, service_role;
