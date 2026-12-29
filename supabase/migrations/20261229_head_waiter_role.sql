-- ==============================================================================
-- Migration: Cargo Garçom Chefe (garcom_chefe) com permissões granulares
-- ==============================================================================

ALTER TABLE public.tenant_admins
  DROP CONSTRAINT IF EXISTS tenant_admins_role_check;

ALTER TABLE public.tenant_admins
  ADD CONSTRAINT tenant_admins_role_check
  CHECK (
    role = ANY (
      ARRAY[
        'super_admin'::text,
        'admin'::text,
        'staff'::text,
        'garcom'::text,
        'garcom_chefe'::text
      ]
    )
  );

NOTIFY pgrst, 'reload schema';
