-- Lock atômico no banco para impedir impressão duplicada entre múltiplas abas, PCs ou dispositivos
CREATE OR REPLACE FUNCTION public.claim_print_job(
    p_tenant_id uuid,
    p_order_id text,
    p_sector_id uuid DEFAULT NULL,
    p_sector_key text DEFAULT 'general',
    p_sector_name text DEFAULT 'Geral',
    p_printer_name text DEFAULT NULL,
    p_printer_type text DEFAULT 'thermal_raw',
    p_paper_width text DEFAULT '80mm',
    p_content_mode text DEFAULT 'full_ticket',
    p_copies integer DEFAULT 1,
    p_items_payload jsonb DEFAULT '[]'::jsonb,
    p_force boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_job_id uuid;
    v_attempts integer;
BEGIN
    INSERT INTO public.print_jobs (
        tenant_id,
        order_id,
        sector_id,
        sector_key,
        sector_name,
        printer_name,
        printer_type,
        paper_width,
        content_mode,
        copies,
        items_payload,
        status,
        attempts,
        updated_date
    )
    VALUES (
        p_tenant_id,
        p_order_id,
        p_sector_id,
        COALESCE(NULLIF(p_sector_key, ''), 'general'),
        COALESCE(NULLIF(p_sector_name, ''), 'Geral'),
        p_printer_name,
        COALESCE(NULLIF(p_printer_type, ''), 'thermal_raw'),
        COALESCE(NULLIF(p_paper_width, ''), '80mm'),
        COALESCE(NULLIF(p_content_mode, ''), 'full_ticket'),
        GREATEST(1, LEAST(5, COALESCE(p_copies, 1))),
        COALESCE(p_items_payload, '[]'::jsonb),
        'printing',
        1,
        NOW()
    )
    ON CONFLICT (order_id, sector_key) DO UPDATE
    SET
        sector_id = EXCLUDED.sector_id,
        sector_name = EXCLUDED.sector_name,
        printer_name = EXCLUDED.printer_name,
        printer_type = EXCLUDED.printer_type,
        paper_width = EXCLUDED.paper_width,
        content_mode = EXCLUDED.content_mode,
        copies = EXCLUDED.copies,
        items_payload = EXCLUDED.items_payload,
        status = 'printing',
        attempts = COALESCE(public.print_jobs.attempts, 0) + 1,
        updated_date = NOW()
    WHERE p_force = true
       OR public.print_jobs.status IN ('pending', 'failed')
       OR (public.print_jobs.status = 'printing' AND public.print_jobs.updated_date < NOW() - INTERVAL '45 seconds')
    RETURNING id, attempts INTO v_job_id, v_attempts;

    IF v_job_id IS NULL THEN
        RETURN jsonb_build_object('claimed', false);
    END IF;

    RETURN jsonb_build_object(
        'claimed', true,
        'job_id', v_job_id,
        'attempts', v_attempts
    );
END;
$function$;
