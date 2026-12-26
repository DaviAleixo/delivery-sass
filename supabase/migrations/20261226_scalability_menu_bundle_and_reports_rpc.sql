-- ==============================================================================
-- Migration: Escalabilidade — Bundle único do Cardápio Público + Agregação de Relatórios
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_orders_tenant_created_desc
  ON public.orders (tenant_id, created_date DESC);

CREATE INDEX IF NOT EXISTS idx_products_tenant_available
  ON public.products (tenant_id, available);

CREATE OR REPLACE FUNCTION public.get_public_menu_bundle(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_slug text := lower(trim(COALESCE(p_slug, '')));
  v_tenant jsonb;
  v_tenant_id uuid;
BEGIN
  IF v_clean_slug = '' THEN
    RETURN NULL;
  END IF;

  IF v_clean_slug IN ('vrumm', 'vruum-burguer') THEN
    SELECT to_jsonb(tp), tp.id
    INTO v_tenant, v_tenant_id
    FROM public.tenants_public tp
    WHERE tp.slug IN ('vruum-burguer', 'vrumm')
       OR tp.id = 'a0000000-0000-0000-0000-000000000001'
    LIMIT 1;
  ELSE
    SELECT to_jsonb(tp), tp.id
    INTO v_tenant, v_tenant_id
    FROM public.tenants_public tp
    WHERE tp.slug = v_clean_slug
    LIMIT 1;
  END IF;

  IF v_tenant_id IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'tenant', v_tenant,
    'categories', COALESCE((
      SELECT jsonb_agg(c ORDER BY c.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, name, order_index, is_combo, created_date, type, pizza_sizes, sector_id
        FROM public.categories
        WHERE tenant_id = v_tenant_id
      ) c
    ), '[]'::jsonb),
    'products', COALESCE((
      SELECT jsonb_agg(p ORDER BY p.created_date DESC)
      FROM (
        SELECT id, tenant_id, name, description, price, category, category_id, image_url, available, popular, created_date, pizza_prices, sector_id
        FROM public.products
        WHERE tenant_id = v_tenant_id AND available = true
      ) p
    ), '[]'::jsonb),
    'product_additionals', COALESCE((
      SELECT jsonb_agg(pa)
      FROM (
        SELECT id, tenant_id, product_id, name, price, required, max_quantity, active
        FROM public.product_additionals
        WHERE tenant_id = v_tenant_id
      ) pa
    ), '[]'::jsonb),
    'complement_groups', COALESCE((
      SELECT jsonb_agg(cg ORDER BY cg.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, name, description, min_quantity, max_quantity, free_quantity, is_size_selector, required, active, order_index, is_pizza_crust
        FROM public.complement_groups
        WHERE tenant_id = v_tenant_id
      ) cg
    ), '[]'::jsonb),
    'complement_items', COALESCE((
      SELECT jsonb_agg(ci ORDER BY ci.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, group_id, name, description, price, max_quantity, image_url, active, order_index
        FROM public.complement_items
        WHERE tenant_id = v_tenant_id
      ) ci
    ), '[]'::jsonb),
    'product_complement_groups', COALESCE((
      SELECT jsonb_agg(pcg ORDER BY pcg.created_date DESC)
      FROM (
        SELECT id, tenant_id, product_id, group_id, order_index
        FROM public.product_complement_groups
        WHERE tenant_id = v_tenant_id
      ) pcg
    ), '[]'::jsonb),
    'banner_images', COALESCE((
      SELECT jsonb_agg(bi ORDER BY bi.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, title, image_url, order_index, active
        FROM public.banner_images
        WHERE tenant_id = v_tenant_id AND active = true
      ) bi
    ), '[]'::jsonb),
    'production_sectors', COALESCE((
      SELECT jsonb_agg(ps ORDER BY ps.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, name, slug, content_mode, operation_mode, allowed_channels, order_index, is_active
        FROM public.production_sectors
        WHERE tenant_id = v_tenant_id AND is_active = true
      ) ps
    ), '[]'::jsonb)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_tenant_reports_summary(
  p_tenant_id uuid,
  p_start_date timestamptz,
  p_end_date timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_valid_count bigint := 0;
  v_canceled_count bigint := 0;
  v_total_revenue numeric := 0;
  v_lost_revenue numeric := 0;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado aos relatórios desta loja.';
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE COALESCE(status, '') NOT IN ('cancelado', 'cancelled')),
    COUNT(*) FILTER (WHERE COALESCE(status, '') IN ('cancelado', 'cancelled')),
    COALESCE(SUM(COALESCE(total_amount, total, 0)) FILTER (WHERE COALESCE(status, '') NOT IN ('cancelado', 'cancelled')), 0),
    COALESCE(SUM(COALESCE(total_amount, total, 0)) FILTER (WHERE COALESCE(status, '') IN ('cancelado', 'cancelled')), 0)
  INTO v_valid_count, v_canceled_count, v_total_revenue, v_lost_revenue
  FROM public.orders
  WHERE tenant_id = p_tenant_id
    AND created_date >= p_start_date
    AND created_date <= p_end_date;

  RETURN jsonb_build_object(
    'valid_orders_count', v_valid_count,
    'canceled_orders_count', v_canceled_count,
    'total_revenue', v_total_revenue,
    'lost_revenue', v_lost_revenue,
    'avg_ticket', CASE WHEN v_valid_count > 0 THEN ROUND(v_total_revenue / v_valid_count, 2) ELSE 0 END
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_menu_bundle(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_tenant_reports_summary(uuid, timestamptz, timestamptz) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';
