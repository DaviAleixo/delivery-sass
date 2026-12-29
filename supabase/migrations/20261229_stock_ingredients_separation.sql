-- ==============================================================================
-- Migration: Separação de Insumos / Matéria-Prima (is_ingredient) dos Produtos de Venda
-- ==============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_ingredient BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_products_tenant_ingredient
  ON public.products (tenant_id, is_ingredient);

-- Atualiza get_public_menu_bundle para nunca expor insumos no cardápio público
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
        WHERE tenant_id = v_tenant_id
          AND available = true
          AND COALESCE(is_ingredient, false) = false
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
        SELECT id, tenant_id, group_id, name, price, active, order_index, pizza_crust_prices
        FROM public.complement_items
        WHERE tenant_id = v_tenant_id
      ) ci
    ), '[]'::jsonb),
    'product_complement_groups', COALESCE((
      SELECT jsonb_agg(pcg)
      FROM (
        SELECT id, tenant_id, product_id, group_id, order_index
        FROM public.product_complement_groups
        WHERE tenant_id = v_tenant_id
      ) pcg
    ), '[]'::jsonb),
    'banners', COALESCE((
      SELECT jsonb_agg(b ORDER BY b.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, title, subtitle, image_url, link_type, link_value, active, order_index
        FROM public.banners
        WHERE tenant_id = v_tenant_id AND active = true
      ) b
    ), '[]'::jsonb),
    'production_sectors', COALESCE((
      SELECT jsonb_agg(ps ORDER BY ps.order_index ASC NULLS LAST)
      FROM (
        SELECT id, tenant_id, name, color, printer_name, is_active, order_index
        FROM public.production_sectors
        WHERE tenant_id = v_tenant_id
      ) ps
    ), '[]'::jsonb)
  );
END;
$function$;

NOTIFY pgrst, 'reload schema';
