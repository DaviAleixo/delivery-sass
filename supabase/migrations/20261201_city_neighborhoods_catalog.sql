-- ==============================================================================
-- Migration: 20261201_city_neighborhoods_catalog.sql
-- Description: Catálogo persistente de bairros por cidade/UF no Supabase
--              (`public.city_neighborhoods`) populado pela query universal do
--              Overpass/Nominatim com proteção para edições manuais.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.city_neighborhoods (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    city_key text NOT NULL,
    state_uf text NOT NULL DEFAULT 'MG',
    city_name text NOT NULL,
    neighborhoods jsonb NOT NULL DEFAULT '[]'::jsonb,
    source text NOT NULL DEFAULT 'overpass',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT city_neighborhoods_unique_city_uf UNIQUE (city_key, state_uf)
);

CREATE INDEX IF NOT EXISTS idx_city_neighborhoods_lookup
    ON public.city_neighborhoods (city_key, state_uf);

ALTER TABLE public.city_neighborhoods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "city_neighborhoods_select_public" ON public.city_neighborhoods;
CREATE POLICY "city_neighborhoods_select_public"
    ON public.city_neighborhoods
    FOR SELECT
    TO anon, authenticated
    USING (true);

CREATE OR REPLACE FUNCTION public.get_city_neighborhoods(
    p_city_key text,
    p_state_uf text DEFAULT 'MG'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_key text := LOWER(TRIM(COALESCE(p_city_key, '')));
    v_uf text := UPPER(COALESCE(NULLIF(TRIM(COALESCE(p_state_uf, '')), ''), 'MG'));
    v_row RECORD;
BEGIN
    IF v_key = '' THEN
        RETURN jsonb_build_object('found', false, 'neighborhoods', '[]'::jsonb);
    END IF;

    SELECT city_name, state_uf, neighborhoods, source, updated_at
    INTO v_row
    FROM public.city_neighborhoods
    WHERE city_key = v_key
      AND state_uf = v_uf
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('found', false, 'neighborhoods', '[]'::jsonb);
    END IF;

    RETURN jsonb_build_object(
        'found', true,
        'city_name', v_row.city_name,
        'state_uf', v_row.state_uf,
        'neighborhoods', COALESCE(v_row.neighborhoods, '[]'::jsonb),
        'source', v_row.source,
        'updated_at', v_row.updated_at
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_city_neighborhoods(
    p_city_key text,
    p_state_uf text,
    p_city_name text,
    p_neighborhoods jsonb,
    p_source text DEFAULT 'overpass'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_key text := LOWER(TRIM(COALESCE(p_city_key, '')));
    v_uf text := UPPER(COALESCE(NULLIF(TRIM(COALESCE(p_state_uf, '')), ''), 'MG'));
    v_name text := NULLIF(TRIM(COALESCE(p_city_name, '')), '');
    v_source text := CASE
        WHEN p_source IN ('curated', 'overpass', 'nominatim', 'manual') THEN p_source
        ELSE 'overpass'
    END;
BEGIN
    IF auth.role() NOT IN ('authenticated', 'service_role') AND public.is_super_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado para salvar catálogo de bairros.';
    END IF;

    IF v_key = '' OR v_name IS NULL OR jsonb_typeof(p_neighborhoods) <> 'array' OR jsonb_array_length(p_neighborhoods) = 0 THEN
        RETURN jsonb_build_object('success', false);
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.city_neighborhoods
        WHERE city_key = v_key
          AND state_uf = v_uf
    ) THEN
        UPDATE public.city_neighborhoods
        SET neighborhoods = p_neighborhoods,
            city_name = v_name,
            source = v_source,
            updated_at = now()
        WHERE city_key = v_key
          AND state_uf = v_uf
          AND source <> 'manual';
    ELSE
        INSERT INTO public.city_neighborhoods (city_key, state_uf, city_name, neighborhoods, source, updated_at)
        VALUES (v_key, v_uf, v_name, p_neighborhoods, v_source, now());
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_city_neighborhoods(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_city_neighborhoods(text, text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.save_city_neighborhoods(text, text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_city_neighborhoods(text, text, text, jsonb, text) TO authenticated, service_role;

-- Remove eventuais seeds estáticos antigos para que a query universal do Overpass
-- (filtrada por UF + município admin_level=8) popule todas as cidades de forma limpa.
DELETE FROM public.city_neighborhoods WHERE source = 'curated';

NOTIFY pgrst, 'reload schema';
