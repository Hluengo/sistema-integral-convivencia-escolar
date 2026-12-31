-- Least privilege para `anon` en el schema public.
--
-- Contexto (revisión 2026-12-18): el baseline y los privilegios por defecto
-- (`ALTER DEFAULT PRIVILEGES ... GRANT ALL ON TABLES TO anon`) hicieron que
-- tablas creadas después del baseline heredaran DML completo para `anon`
-- (hechos, incidentes, expediente_documents, plan_gestion, teachers, etc.).
-- RLS las protege, pero `anon` no necesita privilegios sobre tablas del
-- dominio: los flujos públicos usan RPC `SECURITY DEFINER` con grants propios.
--
-- Esta migración es idempotente y no toca los grants explícitos de
-- `authenticated` ni `service_role`. Tampoco revoca EXECUTE de `PUBLIC` en
-- funciones compartidas con Inasistencias: eso exige coordinación aparte.

-- 1) Revoca privilegios existentes de anon sobre tablas, secuencias y
--    funciones. Las funciones que conserven EXECUTE vía PUBLIC no son
--    SECURITY DEFINER y quedan cubiertas por RLS/grants de tablas.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- 2) Impide que objetos futuros creados por migraciones (rol postgres) vuelvan
--    a otorgar privilegios a anon por default ACL.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon;

-- 3) `supabase_admin` también conserva default ACL para anon en el remoto.
--    El rol de migraciones (postgres) no es miembro de supabase_admin, así que
--    se intenta y se deja constancia si no hay privilegio para cambiarlo.
DO $$
BEGIN
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
    REVOKE ALL ON TABLES FROM anon;
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
    REVOKE ALL ON SEQUENCES FROM anon;
  ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
    REVOKE ALL ON FUNCTIONS FROM anon;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Default ACL de supabase_admin para anon requiere un superusuario (supabase_admin/supabase dashboard).';
END;
$$;

-- Verificación esperada tras aplicar:
--   - 0 tablas/views/secuencias de public con privilegios para anon.
--   - 0 funciones SECURITY DEFINER ejecutables por anon.
--   - pg_default_acl de public sin entradas para anon creadas por postgres.
--   - La prueba de catálogo está en supabase/tests/anon_least_privilege.sql.
