-- ==============================================================================
-- Migration: App do Garçom — Identificação do garçom nos pedidos e comandas
-- ==============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS waiter_name text;

ALTER TABLE public.tenant_admins
  DROP CONSTRAINT IF EXISTS tenant_admins_role_check;

ALTER TABLE public.tenant_admins
  ADD CONSTRAINT tenant_admins_role_check
  CHECK (role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'staff'::text, 'garcom'::text]));

CREATE OR REPLACE FUNCTION public.request_waiter_call(
  p_tenant_id uuid,
  p_table_number text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_clean_num text := regexp_replace(trim(COALESCE(p_table_number, '')), '^Mesa\s*', '', 'i');
  v_session_id uuid;
  v_details jsonb;
BEGIN
  IF p_tenant_id IS NULL OR v_clean_num = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Mesa inválida');
  END IF;

  SELECT id, COALESCE(payment_details, '{}'::jsonb)
  INTO v_session_id, v_details
  FROM public.table_sessions
  WHERE tenant_id = p_tenant_id
    AND status IN ('open', 'bill_requested')
    AND regexp_replace(trim(COALESCE(table_number, '')), '^Mesa\s*', '', 'i') = v_clean_num
  ORDER BY opened_at DESC
  LIMIT 1;

  IF v_session_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Nenhuma sessão aberta encontrada para esta mesa.');
  END IF;

  UPDATE public.table_sessions
  SET payment_details = v_details || jsonb_build_object('waiter_called_at', now()::text),
      updated_at = now()
  WHERE id = v_session_id;

  RETURN jsonb_build_object('success', true, 'session_id', v_session_id);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.request_waiter_call(uuid, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
