-- Cierre de least privilege para `anon`: funciones SECURITY DEFINER que aún
-- conservaban EXECUTE vía PUBLIC (y, en el baseline, grants directos a anon).
--
-- La migración 20261222112029 revoca privilegios directos de anon, pero no el
-- privilegio implícito que PostgreSQL otorga a PUBLIC al crear una función.
-- `get_teacher_dashboard()` y `sync_tenant_to_jwt()` venían del baseline con
-- GRANT ALL a anon/PUBLIC; `teacher_get_public_makeup_exams(...)` se recreó sin
-- revocar PUBLIC en las migraciones de Inasistencias/Convivencia.
--
-- No se toca el acceso de `authenticated` ni `service_role`. Los triggers
-- siguen funcionando sin EXECUTE para PUBLIC/anon.

do $$
declare
  firma text;
  funcion regprocedure;
begin
  foreach firma in array array[
    'public.get_teacher_dashboard()',
    'public.sync_tenant_to_jwt()',
    'public.teacher_get_public_makeup_exams(integer,integer,text,uuid)'
  ] loop
    funcion := to_regprocedure(firma);
    if funcion is null then
      continue;
    end if;
    begin
      execute format('revoke execute on function %s from public, anon', funcion);
    exception when insufficient_privilege then
      raise notice 'Sin privilegio para revocar EXECUTE de % (requiere owner/superusuario)', funcion;
    end;
  end loop;
end;
$$;
