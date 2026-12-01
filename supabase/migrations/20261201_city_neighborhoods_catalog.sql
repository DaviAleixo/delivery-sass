-- ==============================================================================
-- Migration: 20261201_city_neighborhoods_catalog.sql
-- Description: Cria catálogo persistente de bairros por cidade/UF no Supabase
--              (`public.city_neighborhoods`) com seed curado (sem "Amigo",
--              "Buena Vista" ou duplicatas) e RPCs para leitura e cache
--              compartilhado entre todas as lojas da plataforma.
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

    INSERT INTO public.city_neighborhoods (city_key, state_uf, city_name, neighborhoods, source, updated_at)
    VALUES (v_key, v_uf, v_name, p_neighborhoods, v_source, now())
    ON CONFLICT (city_key, state_uf) DO UPDATE
        SET neighborhoods = EXCLUDED.neighborhoods,
            city_name = EXCLUDED.city_name,
            source = EXCLUDED.source,
            updated_at = now()
        WHERE public.city_neighborhoods.source <> 'curated';

    RETURN jsonb_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_city_neighborhoods(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_city_neighborhoods(text, text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.save_city_neighborhoods(text, text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_city_neighborhoods(text, text, text, jsonb, text) TO authenticated, service_role;

-- Seed inicial curado (sem "Amigo", "Buena Vista" ou duplicatas)
INSERT INTO public.city_neighborhoods (city_key, state_uf, city_name, neighborhoods, source)
VALUES
(
    'conselheiro lafaiete',
    'MG',
    'Conselheiro Lafaiete',
    '[
      "Albertina", "Albinópolis", "Angélica", "Antônio Severino", "Arcádia",
      "Barreira", "Bela Vista", "Belavinha", "Cachoeira", "Campo Alegre",
      "Carijós", "Centro", "Chapada", "Cidade Satélite", "Copacabana", "Distrito Industrial",
      "Dom Silvério", "Fonte Grande", "Gagé", "Granja das Hortênsias", "Jardim Alvorada",
      "Jardim América", "Jardim Cachoeira", "Jardim do Sol", "Jardim Europa", "Morro da Mina",
      "Morro Vermelho", "Novo Horizonte", "Oscar Correia", "Padre Pedro", "Paulo VI",
      "Progresso", "Queluz", "Real de Queluz", "Recanto dos Colibris", "Residencial Aroeiras",
      "Residencial Topázio", "Sagrado Coração de Jesus", "Santa Cecília", "Santa Cruz",
      "Santa Efigênia", "Santa Luzia", "Santa Maria", "Santa Matilde", "Santa Rosa",
      "Santa Terezinha", "Santo Agostinho", "Santo Antônio", "São Benedito", "São Dimas",
      "São Geraldo", "São Gonçalo", "São João", "São José", "São Judas Tadeu", "São Lucas",
      "São Marcos", "São Sebastião", "Siderúrgico", "Sion", "Triângulo", "União",
      "Vila Imperial", "Vila Resende", "Vista Alegre"
    ]'::jsonb,
    'curated'
),
(
    'congonhas',
    'MG',
    'Congonhas',
    '[
      "Alvorada", "Basílica", "Boa Vista", "Campinho", "Centro", "Dom Oscar", "Eldorado",
      "Grand Park", "Ideal", "Jardim Profeta", "Lamartine", "Lobo Leite", "Matriz",
      "Nova Cidade", "Novo Cruzeiro", "Pascoal Vartuli", "Pires", "Praia", "Primavera",
      "Residencial Gualter", "Rosário", "Santa Mônica", "São Gonçalo", "Vila Andréas",
      "Vila São Vicente"
    ]'::jsonb,
    'curated'
),
(
    'ouro branco',
    'MG',
    'Ouro Branco',
    '[
      "Amália Rodrigues", "Belvedere", "Centro", "Coqueiros", "Inconfidentes", "Luzia Augusta",
      "Nossa Senhora da Conceição", "Novo Horizonte", "Pioneiros", "Primeiro de Maio",
      "São Francisco", "Siderurgia", "Soledade", "Tiradentes", "Vale do Sol"
    ]'::jsonb,
    'curated'
)
ON CONFLICT (city_key, state_uf) DO UPDATE
SET neighborhoods = EXCLUDED.neighborhoods,
    city_name = EXCLUDED.city_name,
    source = 'curated',
    updated_at = now();

NOTIFY pgrst, 'reload schema';
