-- ==============================================================================
-- Migration: Cupom exclusivo para Primeira Compra (first_order_only)
-- ==============================================================================

ALTER TABLE public.coupons
ADD COLUMN IF NOT EXISTS first_order_only BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.check_customer_first_order(
  p_tenant_id uuid,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_phone text;
  v_clean_email text;
  v_has_previous boolean := false;
BEGIN
  v_clean_phone := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  IF length(v_clean_phone) > 11 AND left(v_clean_phone, 2) = '55' THEN
    v_clean_phone := substr(v_clean_phone, 3);
  END IF;

  v_clean_email := lower(trim(COALESCE(p_email, '')));

  IF v_clean_phone = '' AND v_clean_email = '' THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.tenant_id = p_tenant_id
      AND COALESCE(o.status, '') NOT IN ('cancelado', 'cancelled')
      AND (
        (v_clean_phone <> '' AND right(regexp_replace(COALESCE(o.customer_phone, ''), '\D', '', 'g'), 11) = right(v_clean_phone, 11))
        OR
        (v_clean_email <> '' AND lower(trim(COALESCE(o.user_email, o.customer_email, ''))) = v_clean_email)
      )
  ) INTO v_has_previous;

  RETURN NOT v_has_previous;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.check_customer_first_order(uuid, text, text) TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload schema';
