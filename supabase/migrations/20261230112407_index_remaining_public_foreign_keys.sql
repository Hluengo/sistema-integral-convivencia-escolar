-- Índices de soporte para FKs públicas heredadas del baseline que no quedaron
-- cubiertas por 20261222123429_fix_advisor_rls_and_fk_indexes.sql.
--
-- La copia aislada del runbook (y una instalación nueva desde el repo) las
-- reporta como FKs sin índice de soporte. En producción pueden existir índices
-- equivalentes creados fuera de las migraciones; por eso cada índice se crea
-- solo si no hay ya un índice válido cuya primera columna sea la de la FK.
-- Así se evitan duplicados sin asumir que el estado remoto coincide.

do $$
declare
  item record;
  v_attnum int2;
  v_exists boolean;
begin
  for item in select * from (values
    ('causa_documents', 'causa_id', 'idx_causa_documents_causa_id'),
    ('coexistence_cases', 'curso_id', 'idx_coexistence_cases_curso_id'),
    ('disciplinary_annotations_detected', 'corrected_by', 'idx_disciplinary_annotations_detected_corrected_by'),
    ('disciplinary_process_files', 'uploaded_by', 'idx_disciplinary_process_files_uploaded_by'),
    ('disciplinary_processes', 'created_by', 'idx_disciplinary_processes_created_by'),
    ('document_analyses', 'confirmed_by', 'idx_document_analyses_confirmed_by'),
    ('document_analyses', 'file_id', 'idx_document_analyses_file_id'),
    ('gmail_imports', 'tenant_id', 'idx_gmail_imports_tenant_id'),
    ('instant_messages', 'course_id', 'idx_instant_messages_course_id'),
    ('instant_messages', 'created_by', 'idx_instant_messages_created_by'),
    ('institution_documents', 'archived_by', 'idx_institution_documents_archived_by'),
    ('institution_documents', 'uploaded_by', 'idx_institution_documents_uploaded_by'),
    ('institution_rule_versions', 'created_by', 'idx_institution_rule_versions_created_by'),
    ('institution_rule_versions', 'published_by', 'idx_institution_rule_versions_published_by'),
    ('institution_settings', 'updated_by', 'idx_institution_settings_updated_by'),
    ('membership_invitations', 'application_code', 'idx_membership_invitations_application_code'),
    ('notifications', 'user_id', 'idx_notifications_user_id'),
    ('report_history', 'created_by', 'idx_report_history_created_by')
  ) as t(table_name, column_name, index_name) loop
    if to_regclass(format('public.%I', item.table_name)) is null then
      raise notice 'Tabla % no existe; se omite %', item.table_name, item.index_name;
      continue;
    end if;

    select a.attnum
      into v_attnum
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = item.table_name
      and a.attname = item.column_name
      and not a.attisdropped;
    if v_attnum is null then
      raise notice 'Columna %.% no existe; se omite %',
        item.table_name, item.column_name, item.index_name;
      continue;
    end if;

    select exists (
      select 1
      from pg_index i
      join pg_class c on c.oid = i.indrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = item.table_name
        and i.indisvalid
        and (i.indkey::int2[])[0] = v_attnum
    ) into v_exists;

    if v_exists then
      raise notice 'FK %.% ya tiene índice de soporte; se omite %',
        item.table_name, item.column_name, item.index_name;
    else
      execute format(
        'create index if not exists %I on public.%I (%I)',
        item.index_name, item.table_name, item.column_name
      );
      raise notice 'Creado índice % para FK %.%',
        item.index_name, item.table_name, item.column_name;
    end if;
  end loop;
end;
$$;
