-- Isolamento multi-tenant na consulta pública de pedidos do cliente (MyOrders / Menu)
CREATE OR REPLACE FUNCTION public.get_public_orders_by_tokens(
    p_tokens jsonb DEFAULT '[]'::jsonb,
    p_phone text DEFAULT NULL::text,
    p_order_ids text[] DEFAULT NULL::text[],
    p_tenant_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_result JSONB := '[]'::jsonb;
    v_clean_phone TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
BEGIN
    SELECT COALESCE(jsonb_agg(row_to_json(q) ORDER BY q.created_date DESC), '[]'::jsonb)
    INTO v_result
    FROM (
        SELECT DISTINCT ON (o.id)
            o.id, o.tenant_id, o.order_number, o.tracking_token, o.customer_name, o.customer_phone,
            o.delivery_address, o.customer_address, o.total, o.total_amount, o.subtotal, o.delivery_fee,
            o.discount, o.discount_amount, o.cashback_discount, o.cashback_earned,
            o.status, o.payment_status, o.payment_method, o.order_type, o.table_number,
            o.notes, o.items, o.created_date, o.updated_date, o.cancel_reason,
            o.card_brand, o.change_for
        FROM public.orders o
        LEFT JOIN jsonb_array_elements(
            CASE
                WHEN p_tokens IS NOT NULL AND jsonb_typeof(p_tokens) = 'array'
                THEN p_tokens
                ELSE '[]'::jsonb
            END
        ) tok
          ON o.id = tok->>'id' AND (tok->>'tracking_token' IS NULL OR o.tracking_token::text = tok->>'tracking_token')
        WHERE (p_tenant_id IS NULL OR o.tenant_id = p_tenant_id)
          AND (
               (tok->>'id' IS NOT NULL)
            OR (LENGTH(v_clean_phone) >= 8 AND regexp_replace(COALESCE(o.customer_phone, ''), '\D', '', 'g') = v_clean_phone)
            OR (p_order_ids IS NOT NULL AND o.id = ANY(p_order_ids))
          )
        ORDER BY o.id, o.created_date DESC
    ) q;

    RETURN v_result;
END;
$function$;
