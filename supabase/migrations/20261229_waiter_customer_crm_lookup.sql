-- ==============================================================================
-- Migration: Busca e Cadastro Rápido de Cliente no CRM por Loja (Salão & Garçom)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.lookup_store_customer_by_phone(
  p_tenant_id uuid,
  p_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_phone text := REGEXP_REPLACE(COALESCE(p_phone, ''), '\D', '', 'g');
  v_cust RECORD;
  v_order_name text;
  v_balance numeric := 0;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado aos clientes desta loja.';
  END IF;

  IF length(v_clean_phone) < 8 THEN
    RETURN jsonb_build_object('found', false, 'error', 'Informe um WhatsApp válido com DDD.');
  END IF;

  SELECT id, full_name, phone
  INTO v_cust
  FROM public.customers
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone
  ORDER BY created_date DESC
  LIMIT 1;

  SELECT
    CASE
      WHEN expires_at IS NOT NULL AND expires_at <= NOW() THEN 0
      ELSE COALESCE(balance, 0)
    END
  INTO v_balance
  FROM public.customer_cashback_wallets
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone
  LIMIT 1;

  IF v_cust.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'found', true,
      'customer', jsonb_build_object(
        'id', v_cust.id,
        'full_name', COALESCE(NULLIF(TRIM(v_cust.full_name), ''), 'Cliente'),
        'phone', v_cust.phone,
        'cashback_balance', COALESCE(v_balance, 0)
      )
    );
  END IF;

  -- Fallback: cliente já pediu na loja antes (está em orders) mesmo sem linha em customers
  SELECT customer_name
  INTO v_order_name
  FROM public.orders
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(customer_phone, ''), '\D', '', 'g') = v_clean_phone
    AND NULLIF(TRIM(customer_name), '') IS NOT NULL
  ORDER BY created_date DESC
  LIMIT 1;

  IF v_order_name IS NOT NULL OR COALESCE(v_balance, 0) > 0 THEN
    RETURN jsonb_build_object(
      'found', true,
      'customer', jsonb_build_object(
        'id', NULL,
        'full_name', COALESCE(NULLIF(TRIM(v_order_name), ''), 'Cliente'),
        'phone', v_clean_phone,
        'cashback_balance', COALESCE(v_balance, 0)
      )
    );
  END IF;

  RETURN jsonb_build_object('found', false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.register_store_customer_quick(
  p_tenant_id uuid,
  p_full_name text,
  p_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_phone text := REGEXP_REPLACE(COALESCE(p_phone, ''), '\D', '', 'g');
  v_name text := TRIM(COALESCE(p_full_name, ''));
  v_existing RECORD;
  v_order_exists text;
  v_new_id uuid;
  v_balance numeric := 0;
BEGIN
  IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso negado para cadastrar clientes nesta loja.';
  END IF;

  IF length(v_clean_phone) < 10 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Informe o WhatsApp completo com DDD (mínimo 10 dígitos).'
    );
  END IF;

  IF v_name = '' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Informe o nome do cliente para cadastrar.'
    );
  END IF;

  SELECT
    CASE
      WHEN expires_at IS NOT NULL AND expires_at <= NOW() THEN 0
      ELSE COALESCE(balance, 0)
    END
  INTO v_balance
  FROM public.customer_cashback_wallets
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone
  LIMIT 1;

  SELECT id, full_name, phone
  INTO v_existing
  FROM public.customers
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = v_clean_phone
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'already_exists', true,
      'message', 'Este WhatsApp já possui cadastro nesta loja.',
      'customer', jsonb_build_object(
        'id', v_existing.id,
        'full_name', COALESCE(NULLIF(TRIM(v_existing.full_name), ''), 'Cliente'),
        'phone', v_existing.phone,
        'cashback_balance', COALESCE(v_balance, 0)
      )
    );
  END IF;

  SELECT customer_name
  INTO v_order_exists
  FROM public.orders
  WHERE tenant_id = p_tenant_id
    AND REGEXP_REPLACE(COALESCE(customer_phone, ''), '\D', '', 'g') = v_clean_phone
  ORDER BY created_date DESC
  LIMIT 1;

  IF v_order_exists IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'already_exists', true,
      'message', 'Este WhatsApp já possui cadastro nesta loja.',
      'customer', jsonb_build_object(
        'id', NULL,
        'full_name', COALESCE(NULLIF(TRIM(v_order_exists), ''), v_name),
        'phone', v_clean_phone,
        'cashback_balance', COALESCE(v_balance, 0)
      )
    );
  END IF;

  INSERT INTO public.customers (tenant_id, phone, full_name)
  VALUES (p_tenant_id, v_clean_phone, v_name)
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object(
    'success', true,
    'already_exists', false,
    'customer', jsonb_build_object(
      'id', v_new_id,
      'full_name', v_name,
      'phone', v_clean_phone,
      'cashback_balance', COALESCE(v_balance, 0)
    )
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.lookup_store_customer_by_phone(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_store_customer_quick(uuid, text, text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
