-- Corrige update_store_admin_user para resolver auth_user_id corretamente, provisionar usuários legados sem conta no Auth e validar autorização multi-tenant
CREATE OR REPLACE FUNCTION public.update_store_admin_user(
    p_user_id uuid,
    p_username text DEFAULT NULL::text,
    p_password text DEFAULT NULL::text,
    p_role text DEFAULT NULL::text,
    p_permissions jsonb DEFAULT NULL::jsonb,
    p_active boolean DEFAULT NULL::boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $function$
DECLARE
    v_hashed_pw TEXT;
    v_tenant_id UUID;
    v_tenant_slug TEXT;
    v_old_username TEXT;
    v_old_role TEXT;
    v_old_active BOOLEAN;
    v_target_username TEXT;
    v_target_role TEXT;
    v_target_active BOOLEAN;
    v_auth_user_id UUID;
    v_email TEXT;
BEGIN
    SELECT tenant_id, username, role, COALESCE(active, true)
    INTO v_tenant_id, v_old_username, v_old_role, v_old_active
    FROM public.admin_users
    WHERE id = p_user_id;

    IF v_tenant_id IS NULL THEN
        SELECT tenant_id, username, role, COALESCE(is_active, true), user_id
        INTO v_tenant_id, v_old_username, v_old_role, v_old_active, v_auth_user_id
        FROM public.tenant_admins
        WHERE user_id = p_user_id
        LIMIT 1;
    END IF;

    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Usuário administrativo não encontrado.';
    END IF;

    IF NOT public.is_authorized_for_tenant(v_tenant_id) THEN
        RAISE EXCEPTION 'Acesso negado para editar usuários desta loja.';
    END IF;

    SELECT slug INTO v_tenant_slug FROM public.tenants WHERE id = v_tenant_id;

    IF v_auth_user_id IS NULL THEN
        SELECT ta.user_id INTO v_auth_user_id
        FROM public.tenant_admins ta
        WHERE ta.tenant_id = v_tenant_id
          AND (
              ta.user_id = p_user_id
              OR LOWER(ta.username) = LOWER(TRIM(COALESCE(v_old_username, '')))
          )
        ORDER BY (ta.user_id = p_user_id) DESC
        LIMIT 1;
    END IF;

    v_target_username := LOWER(TRIM(COALESCE(NULLIF(TRIM(p_username), ''), v_old_username)));
    v_target_role := COALESCE(NULLIF(TRIM(p_role), ''), v_old_role, 'admin');
    v_target_active := COALESCE(p_active, v_old_active, true);

    IF p_password IS NOT NULL AND LENGTH(TRIM(p_password)) > 0 THEN
        IF LENGTH(TRIM(p_password)) < 4 THEN
            RAISE EXCEPTION 'A senha deve ter pelo menos 4 caracteres.';
        END IF;

        v_hashed_pw := extensions.crypt(TRIM(p_password), extensions.gen_salt('bf', 8));

        IF v_auth_user_id IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users WHERE id = v_auth_user_id) THEN
            UPDATE auth.users
            SET encrypted_password = v_hashed_pw,
                updated_at = now()
            WHERE id = v_auth_user_id;
        ELSE
            -- Provisiona usuário legado no Supabase Auth + tenant_admins para permitir login normalmente
            v_auth_user_id := COALESCE(
                CASE WHEN NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN p_user_id ELSE NULL END,
                gen_random_uuid()
            );
            v_email := v_target_username || '@' || LOWER(TRIM(COALESCE(v_tenant_slug, v_tenant_id::text))) || '.delivery.internal';

            INSERT INTO auth.users (
                instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                raw_app_meta_data, raw_user_meta_data,
                confirmation_token, recovery_token, email_change_token_new, email_change,
                phone_change, phone_change_token, email_change_token_current, reauthentication_token,
                email_change_confirm_status, is_sso_user, is_anonymous, created_at, updated_at
            ) VALUES (
                '00000000-0000-0000-0000-000000000000'::uuid,
                v_auth_user_id,
                'authenticated',
                'authenticated',
                v_email,
                v_hashed_pw,
                now(),
                '{"provider":"email","providers":["email"]}'::jsonb,
                jsonb_build_object('username', v_target_username, 'tenant_id', v_tenant_id, 'tenant_slug', v_tenant_slug, 'email_verified', true),
                '', '', '', '', '', '', '', '', 0, false, false, now(), now()
            );

            INSERT INTO auth.identities (
                id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
            ) VALUES (
                gen_random_uuid(),
                v_auth_user_id,
                jsonb_build_object('sub', v_auth_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
                'email',
                v_auth_user_id::text,
                now(),
                now(),
                now()
            );

            INSERT INTO public.tenant_admins (
                id, user_id, tenant_id, role, username, is_active, created_at, updated_at
            ) VALUES (
                gen_random_uuid(), v_auth_user_id, v_tenant_id, v_target_role, v_target_username, v_target_active, now(), now()
            );
        END IF;

        UPDATE public.admin_users
        SET password = v_hashed_pw,
            updated_date = now()
        WHERE id = p_user_id;
    END IF;

    IF v_auth_user_id IS NOT NULL THEN
        UPDATE public.tenant_admins
        SET username = v_target_username,
            role = v_target_role,
            is_active = v_target_active,
            updated_at = now()
        WHERE user_id = v_auth_user_id
          AND tenant_id = v_tenant_id;
    END IF;

    UPDATE public.admin_users
    SET username = v_target_username,
        role = v_target_role,
        active = v_target_active,
        permissions = COALESCE(p_permissions, permissions),
        updated_date = now()
    WHERE id = p_user_id;

    RETURN jsonb_build_object('success', true, 'auth_user_id', v_auth_user_id);
END;
$function$;
