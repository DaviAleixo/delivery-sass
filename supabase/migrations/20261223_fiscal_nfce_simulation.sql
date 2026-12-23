-- Permite ambiente 'simulacao' em tenant_fiscal_configs para testes e demonstracao sem Certificado A1
ALTER TABLE public.tenant_fiscal_configs
  DROP CONSTRAINT IF EXISTS tenant_fiscal_configs_environment_check;

ALTER TABLE public.tenant_fiscal_configs
  ADD CONSTRAINT tenant_fiscal_configs_environment_check
  CHECK (environment IN ('simulacao', 'homologacao', 'producao'));
