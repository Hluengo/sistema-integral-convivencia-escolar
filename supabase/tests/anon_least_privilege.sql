-- Prueba de catálogo: least privilege de `anon` en el schema public.
-- Solo lectura; ejecutar después de aplicar todas las migraciones.
-- Falla si reaparecen grants anon sobre tablas/secuencias, RPC SECURITY
-- DEFINER ejecutables por anon, funciones sin search_path fijo o default ACL
-- para anon creadas por el rol de migraciones (postgres).
do $$
declare
  offenders text;
begin
  if current_database() not like 'runbook_audit_%' then
    raise exception 'Prueba restringida a una base aislada del runbook';
  end if;

  select string_agg(c.relname, ', ' order by c.relname) into offenders
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and case
      when c.relkind in ('r', 'p', 'v', 'm', 'f') then has_table_privilege(
        'anon',
        c.oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
      )
      else false
    end;
  assert offenders is null,
    format('Tablas públicas con privilegios para anon: %s', offenders);

  select string_agg(c.relname, ', ' order by c.relname) into offenders
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and case
      when c.relkind = 'S' then has_sequence_privilege(
        'anon',
        c.oid,
        'USAGE,SELECT,UPDATE'
      )
      else false
    end;
  assert offenders is null,
    format('Secuencias públicas con privilegios para anon: %s', offenders);

  select string_agg(p.oid::regprocedure::text, ', ' order by 1) into offenders
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and has_function_privilege('anon', p.oid, 'EXECUTE');
  assert offenders is null,
    format('RPC SECURITY DEFINER ejecutables por anon: %s', offenders);

  select string_agg(p.oid::regprocedure::text, ', ' order by 1) into offenders
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and (
      p.proconfig is null
      or not exists (
        select 1
        from unnest(p.proconfig) as cfg
        where cfg ilike 'search_path=%'
      )
    );
  assert offenders is null,
    format('Funciones SECURITY DEFINER sin search_path fijo: %s', offenders);

  select string_agg(
    pg_get_userbyid(d.defaclrole)::text || ':' || d.defaclobjtype::text,
    ', '
    order by 1
  ) into offenders
  from pg_default_acl d
  join pg_namespace n on n.oid = d.defaclnamespace
  cross join lateral aclexplode(d.defaclacl) as a
  join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public'
    and r.rolname = 'anon'
    and pg_get_userbyid(d.defaclrole) = 'postgres';
  assert offenders is null,
    format('Default ACL de postgres en public aún otorga a anon: %s', offenders);

  -- El default ACL de supabase_admin no puede editarse como postgres (42501);
  -- el event trigger compensatorio debe existir y estar habilitado.
  if not exists (
    select 1
    from pg_event_trigger
    where evtname = 'enforce_anon_least_privilege'
      and evtenabled in ('O', 'A')
  ) then
    raise exception 'Falta el event trigger enforce_anon_least_privilege habilitado';
  end if;
end $$;

select 'anon least privilege: 0 grants en tablas/secuencias, 0 SECURITY DEFINER ejecutable por anon, search_path fijo, default ACL de postgres saneado y event trigger compensatorio activo' as resultado;
