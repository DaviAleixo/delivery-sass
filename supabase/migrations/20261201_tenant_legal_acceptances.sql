-- ==============================================================================
-- Migration: 20261201_tenant_legal_acceptances.sql
-- Description: Cria tabela de auditoria de aceite contratual (Termos de Uso +
--              Anexo LGPD/DPA + Política de Privacidade) por loja no 1º login,
--              registrando tenant_id, user_id, versão, IP, user-agent e data/hora.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_legal_acceptances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id uuid NULL,
    accepted_by_name text NULL,
    accepted_by_username text NULL,
    accepted_by_role text NULL,
    terms_version text NOT NULL,
    privacy_version text NOT NULL DEFAULT '2026-12-01-v1',
    ip_address text NULL,
    user_agent text NULL,
    accepted_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_legal_acceptances_tenant_version
    ON public.tenant_legal_acceptances (tenant_id, terms_version);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_acceptances_tenant_accepted_at
    ON public.tenant_legal_acceptances (tenant_id, accepted_at DESC);

ALTER TABLE public.tenant_legal_acceptances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_legal_acceptances_select_authorized" ON public.tenant_legal_acceptances;
CREATE POLICY "tenant_legal_acceptances_select_authorized"
    ON public.tenant_legal_acceptances
    FOR SELECT
    TO authenticated
    USING (public.is_authorized_for_tenant(tenant_id));

-- 1. Consulta status de aceite da versão atual + histórico da loja
CREATE OR REPLACE FUNCTION public.get_tenant_legal_acceptance(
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
    v_current RECORD;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para consultar aceite contratual desta loja.';
    END IF;

    SELECT *
    INTO v_current
    FROM public.tenant_legal_acceptances
    WHERE tenant_id = p_tenant_id
      AND terms_version = COALESCE(NULLIF(TRIM(p_terms_version), ''), '2026-12-01-v1')
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'accepted', false,
            'acceptance', NULL
        );
    END IF;

    RETURN jsonb_build_object(
        'accepted', true,
        'acceptance', to_jsonb(v_current)
    );
END;
$function$;

-- 2. Registra aceite contratual com captura server-side de IP e User-Agent
CREATE OR REPLACE FUNCTION public.accept_tenant_legal_terms(
    p_tenant_id uuid,
    p_terms_version text DEFAULT '2026-12-01-v1',
    p_privacy_version text DEFAULT '2026-12-01-v1',
    p_accepted_by_name text DEFAULT NULL,
    p_accepted_by_username text DEFAULT NULL,
    p_accepted_by_role text DEFAULT NULL,
    p_user_agent text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_headers jsonb := '{}'::jsonb;
    v_ip text;
    v_ua text;
    v_version text;
    v_privacy text;
    v_row RECORD;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para registrar aceite contratual desta loja.';
    END IF;

    v_version := COALESCE(NULLIF(TRIM(p_terms_version), ''), '2026-12-01-v1');
    v_privacy := COALESCE(NULLIF(TRIM(p_privacy_version), ''), '2026-12-01-v1');

    BEGIN
        v_headers := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
    EXCEPTION WHEN OTHERS THEN
        v_headers := '{}'::jsonb;
    END;

    v_ip := COALESCE(
        NULLIF(TRIM(v_headers->>'cf-connecting-ip'), ''),
        NULLIF(TRIM(SPLIT_PART(COALESCE(v_headers->>'x-forwarded-for', ''), ',', 1)), ''),
        NULLIF(TRIM(v_headers->>'x-real-ip'), ''),
        'não identificado'
    );

    v_ua := COALESCE(
        NULLIF(TRIM(v_headers->>'user-agent'), ''),
        NULLIF(TRIM(p_user_agent), ''),
        'não identificado'
    );

    INSERT INTO public.tenant_legal_acceptances (
        tenant_id,
        user_id,
        accepted_by_name,
        accepted_by_username,
        accepted_by_role,
        terms_version,
        privacy_version,
        ip_address,
        user_agent,
        accepted_at
    )
    VALUES (
        p_tenant_id,
        auth.uid(),
        NULLIF(TRIM(p_accepted_by_name), ''),
        NULLIF(TRIM(p_accepted_by_username), ''),
        NULLIF(TRIM(p_accepted_by_role), ''),
        v_version,
        v_privacy,
        v_ip,
        v_ua,
        now()
    )
    ON CONFLICT (tenant_id, terms_version) DO NOTHING;

    SELECT *
    INTO v_row
    FROM public.tenant_legal_acceptances
    WHERE tenant_id = p_tenant_id
      AND terms_version = v_version
    LIMIT 1;

    RETURN jsonb_build_object(
        'success', true,
        'acceptance', to_jsonb(v_row)
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_tenant_legal_acceptance(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_tenant_legal_acceptance(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.accept_tenant_legal_terms(uuid, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_tenant_legal_terms(uuid, text, text, text, text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
