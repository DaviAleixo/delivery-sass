-- Guard close_cash_session against missing shift_closing_id FK (e.g. local/offline shift_closings ID)
CREATE OR REPLACE FUNCTION public.close_cash_session(
  p_tenant_id uuid,
  p_session_id uuid,
  p_expected_cash numeric,
  p_counted_cash numeric,
  p_difference numeric,
  p_justification text DEFAULT ''::text,
  p_closed_by text DEFAULT 'Operador Principal'::text,
  p_blind_closing boolean DEFAULT false,
  p_shift_closing_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_session public.cash_sessions%ROWTYPE;
    v_trimmed_just TEXT := COALESCE(TRIM(p_justification), '');
    v_closed_by TEXT := COALESCE(NULLIF(TRIM(p_closed_by), ''), 'Operador Principal');
    v_diff NUMERIC(10,2) := ROUND(COALESCE(p_counted_cash, 0) - COALESCE(p_expected_cash, 0), 2);
    v_shift_closing_id UUID := p_shift_closing_id;
BEGIN
    IF public.is_authorized_for_tenant(p_tenant_id) IS NOT TRUE THEN
        RAISE EXCEPTION 'Acesso negado: Sem permissão para fechar o caixa desta loja.';
    END IF;

    IF p_counted_cash IS NULL OR p_counted_cash < 0 THEN
        RAISE EXCEPTION 'Informe um valor contado na gaveta válido (maior ou igual a zero).';
    END IF;

    IF ABS(v_diff) >= 0.01 AND LENGTH(v_trimmed_just) = 0 THEN
        RAISE EXCEPTION 'Justificativa obrigatória quando houver sobra ou falta no fechamento.';
    END IF;

    IF v_shift_closing_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.shift_closings WHERE id = v_shift_closing_id
    ) THEN
        v_shift_closing_id := NULL;
    END IF;

    SELECT * INTO v_session
    FROM public.cash_sessions
    WHERE id = p_session_id AND tenant_id = p_tenant_id AND status = 'open'
    FOR UPDATE;

    IF v_session.id IS NULL THEN
        RAISE EXCEPTION 'Sessão de caixa aberta não encontrada ou já fechada.';
    END IF;

    UPDATE public.cash_sessions
    SET
        status = 'closed',
        closed_at = NOW(),
        closed_by = v_closed_by,
        expected_cash = ROUND(COALESCE(p_expected_cash, 0), 2),
        counted_cash = ROUND(p_counted_cash, 2),
        difference_amount = v_diff,
        justification = v_trimmed_just,
        blind_closing = COALESCE(p_blind_closing, v_session.blind_closing, false),
        shift_closing_id = v_shift_closing_id,
        updated_at = NOW()
    WHERE id = p_session_id
    RETURNING * INTO v_session;

    RETURN to_jsonb(v_session);
END;
$function$;
