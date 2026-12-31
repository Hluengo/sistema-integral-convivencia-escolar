-- Control compensatorio para el default ACL de `supabase_admin` en `public`.
--
-- `postgres` no es superusuario ni miembro de `supabase_admin`, por lo que
-- `alter default privileges for role supabase_admin ...` falla con 42501.
-- Ese default ACL sigue otorgando privilegios a `anon` sobre objetos futuros
-- creados por `supabase_admin` (tablas, secuencias y funciones).
--
-- Este event trigger revoca esa exposición inmediatamente después de cada
-- CREATE en `public`:
--   - tablas/vistas/secuencias nuevas: revoca todo a `anon`;
--   - funciones nuevas: revoca EXECUTE a `anon` (y también a PUBLIC cuando
--     la función pertenece a `supabase_admin`, que es el caso del default ACL
--     residual; las funciones propias de `postgres` conservan el PUBLIC
--     implícito de PostgreSQL para no romper helpers de RLS existentes).
--
-- Las concesiones explícitas posteriores (GRANT) siguen funcionando: el
-- trigger solo actúa sobre comandos CREATE.

create or replace function public.enforce_anon_least_privilege()
returns event_trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  obj record;
  v_relkind "char";
  v_owner text;
begin
  if tg_tag not in (
    'CREATE TABLE',
    'CREATE TABLE AS',
    'SELECT INTO',
    'CREATE SEQUENCE',
    'CREATE FUNCTION',
    'CREATE PROCEDURE',
    'CREATE VIEW',
    'CREATE MATERIALIZED VIEW',
    'CREATE FOREIGN TABLE'
  ) then
    return;
  end if;

  for obj in select * from pg_event_trigger_ddl_commands() loop
    if obj.schema_name is distinct from 'public' then
      continue;
    end if;

    if obj.classid = 'pg_catalog.pg_class'::regclass then
      select c.relkind into v_relkind from pg_class c where c.oid = obj.objid;
      if v_relkind in ('r', 'p', 'v', 'm', 'f') then
        execute format('revoke all on table %s from anon', obj.object_identity);
      elsif v_relkind = 'S' then
        execute format('revoke all on sequence %s from anon', obj.object_identity);
      end if;
    elsif obj.classid = 'pg_catalog.pg_proc'::regclass then
      select pg_get_userbyid(p.proowner)
        into v_owner
      from pg_proc p
      where p.oid = obj.objid;
      if v_owner = 'supabase_admin' then
        execute format(
          'revoke execute on routine %s from public, anon',
          obj.objid::regprocedure
        );
      else
        execute format(
          'revoke execute on routine %s from anon',
          obj.objid::regprocedure
        );
      end if;
    end if;
  end loop;
end;
$$;

drop event trigger if exists enforce_anon_least_privilege;
create event trigger enforce_anon_least_privilege
  on ddl_command_end
  execute function public.enforce_anon_least_privilege();
