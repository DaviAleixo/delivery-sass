-- Faxina automática de tabelas temporárias/efêmeras (sem impacto em pedidos, clientes ou RLS)
CREATE OR REPLACE FUNCTION public.cleanup_ephemeral_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_deleted_print_jobs integer := 0;
    v_deleted_otp_codes integer := 0;
BEGIN
    DELETE FROM public.print_jobs
    WHERE status IN ('printed', 'cancelled', 'failed')
      AND created_date < NOW() - INTERVAL '15 days';
    GET DIAGNOSTICS v_deleted_print_jobs = ROW_COUNT;

    DELETE FROM public.whatsapp_otp_codes
    WHERE created_at < NOW() - INTERVAL '2 days'
       OR expires_at < NOW() - INTERVAL '2 days';
    GET DIAGNOSTICS v_deleted_otp_codes = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'deleted_print_jobs', v_deleted_print_jobs,
        'deleted_otp_codes', v_deleted_otp_codes,
        'executed_at', NOW()
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_ephemeral_logs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_ephemeral_logs() TO service_role;
