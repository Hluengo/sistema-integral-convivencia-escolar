-- Prueba de catálogo: correcciones de advisors de performance/RLS.
-- Solo lectura; ejecutar después de aplicar todas las migraciones.
-- Falla si reaparecen FKs públicas sin índice de soporte, políticas con
-- auth.uid() directo en incidente_creation_requests o políticas permisivas
-- duplicadas en SELECT sobre teachers.
do $$
declare
  offenders text;
  policy_count integer;
begin
  if current_database() not like 'runbook_audit_%' then
    raise exception 'Prueba restringida a una base aislada del runbook';
  end if;

  select string_agg(c.conrelid::regclass::text || '.' || c.conname, ', '
                    order by c.conrelid::regclass::text, c.conname)
    into offenders
  from pg_constraint c
  where c.contype = 'f'
    and c.connamespace = 'public'::regnamespace
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and i.indisvalid
        and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] = c.conkey
    );
  assert offenders is null,
    format('FKs públicas sin índice de soporte: %s', offenders);

  select string_agg(policyname, ', ' order by policyname)
    into offenders
  from pg_policies
  where schemaname = 'public'
    and tablename = 'incidente_creation_requests'
    and (
      replace(coalesce(qual, ''), '(select auth.uid())', '') ~ 'auth\.uid\(\)'
      or replace(coalesce(with_check, ''), '(select auth.uid())', '') ~ 'auth\.uid\(\)'
    );
  assert offenders is null,
    format('Políticas de incidente_creation_requests con auth.uid() directo: %s', offenders);

  select count(*)
    into policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'teachers'
    and permissive = 'PERMISSIVE'
    and cmd in ('ALL', 'SELECT');
  assert policy_count = 1,
    format('Políticas permisivas SELECT/ALL en teachers: %s (esperado 1)', policy_count);

  select count(*)
    into policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename = 'teachers'
    and policyname in ('teachers_insert', 'teachers_update', 'teachers_delete');
  assert policy_count = 3,
    format('Políticas de escritura de teachers: %s (esperado 3)', policy_count);
end $$;

select 'advisory RLS/performance: 0 FKs públicas sin índice, 0 políticas con auth.uid() directo en incidente_creation_requests y 1 política SELECT/ALL en teachers' as resultado;
