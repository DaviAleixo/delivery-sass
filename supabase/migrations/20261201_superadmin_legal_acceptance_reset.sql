-- ==============================================================================
-- Migration: 20261201_superadmin_legal_acceptance_reset.sql
-- Description: Permite que o SuperAdmin consulte o status de aceite contratual
--              de qualquer loja e resete o aceite para exigir nova confirmação
--              no próximo login (útil após configurar a loja antes da entrega).
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.superadmin_get_tenant_legal_acceptance(
    p_tenant_id uuid,
    p_terms_version text DEFAULT '2026-12-01-v1'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_row RECORD;
BEGIN
    IF public.is_super_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: apenas SuperAdmin pode consultar aceite de outras lojas.';
    END IF;

    SELECT *
    INTO v_row
    FROM public.tenant_legal_acceptances
    WHERE tenant_id = p_tenant_id
      AND terms_version = COALESCE(NULLIF(TRIM(p_terms_version), ''), '2026-12-01-v1')
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('accepted', false, 'acceptance', NULL);
    END IF;

    RETURN jsonb_build_object('accepted', true, 'acceptance', to_jsonb(v_row));
END;
$function$;

CREATE OR REPLACE FUNCTION public.superadmin_reset_tenant_legal_acceptance(
    p_tenant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_deleted integer := 0;
BEGIN
    IF public.is_super_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: apenas SuperAdmin pode resetar aceite contratual.';
    END IF;

    DELETE FROM public.tenant_legal_acceptances
    WHERE tenant_id = p_tenant_id;

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    RETURN jsonb_build_object('success', true, 'deleted_count', v_deleted);
END;
$function$;

REVOKE ALL ON FUNCTION public.superadmin_get_tenant_legal_acceptance(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.superadmin_get_tenant_legal_acceptance(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.superadmin_reset_tenant_legal_acceptance(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.superadmin_reset_tenant_legal_acceptance(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
