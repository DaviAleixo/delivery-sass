-- ==============================================================================
-- Migration: App do Garçom — Identificação do garçom nos pedidos e comandas
-- ==============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS waiter_name text;

ALTER TABLE public.tenant_admins
  DROP CONSTRAINT IF EXISTS tenant_admins_role_check;

ALTER TABLE public.tenant_admins
  ADD CONSTRAINT tenant_admins_role_check
  CHECK (role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'staff'::text, 'garcom'::text]));

NOTIFY pgrst, 'reload schema';
