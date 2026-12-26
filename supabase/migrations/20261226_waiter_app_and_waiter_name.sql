-- ==============================================================================
-- Migration: App do Garçom — Identificação do garçom nos pedidos e comandas
-- ==============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS waiter_name text;

NOTIFY pgrst, 'reload schema';
